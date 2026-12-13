import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { signAccessToken } from "../src/utils/jwt.js";

process.env.JWT_SECRET = "test-secret-for-vitest";

const FIXED_NOW = new Date("2027-01-15T12:00:00.000Z");
const FUTURE_START = new Date("2027-01-18T12:00:00.000Z");
const PAST_START = new Date("2027-01-15T11:00:00.000Z");

const db = vi.hoisted(() => {
  const events = new Map<string, any>();
  const bookings = new Map<string, any>();
  let nextBookingId = 1;
  let bookingCreateFails = false;
  let cancelRaceLoser = false;
  let rejectInvalidId = false;
  let txQueue: Promise<unknown> = Promise.resolve();

  const attachEvent = (booking: any) => ({
    ...booking,
    event: events.has(booking.eventId)
      ? { ...events.get(booking.eventId) }
      : null,
  });

  const client = {
    event: {
      findUnique: async ({ where }: any) => {
        if (rejectInvalidId) {
          rejectInvalidId = false;
          throw Object.assign(new Error("invalid uuid"), { code: "P2023" });
        }
        const event = events.get(where.id);
        return event ? { ...event } : null;
      },
      updateMany: async ({ where, data }: any) => {
        const event = events.get(where.id);
        if (!event) return { count: 0 };

        const minSeats = where.availableSeats?.gte;
        if (typeof minSeats === "number" && event.availableSeats < minSeats) {
          return { count: 0 };
        }

        const decrement = data.availableSeats?.decrement;
        if (typeof decrement === "number") {
          event.availableSeats -= decrement;
        }
        return { count: 1 };
      },
      update: async ({ where, data }: any) => {
        const event = events.get(where.id);
        if (!event) {
          throw Object.assign(new Error("missing"), { code: "P2025" });
        }
        const increment = data.availableSeats?.increment;
        if (typeof increment === "number") {
          event.availableSeats += increment;
        }
        return { ...event };
      },
    },
    booking: {
      findUnique: async ({ where }: any) => {
        if (rejectInvalidId) {
          rejectInvalidId = false;
          throw Object.assign(new Error("invalid uuid"), { code: "P2023" });
        }
        const booking = bookings.get(where.id);
        return booking ? attachEvent(booking) : null;
      },
      create: async ({ data }: any) => {
        if (bookingCreateFails) {
          throw new Error("simulated booking insert failure");
        }
        const booking = {
          id: `booking-${nextBookingId++}`,
          bookedAt: new Date(),
          ...data,
        };
        bookings.set(booking.id, booking);
        return attachEvent(booking);
      },
      updateMany: async ({ where, data }: any) => {
        const booking = bookings.get(where.id);
        if (!booking) return { count: 0 };

        if (cancelRaceLoser) {
          cancelRaceLoser = false;
          return { count: 0 };
        }

        if (where.status && booking.status !== where.status) {
          return { count: 0 };
        }

        booking.status = data.status;
        return { count: 1 };
      },
      findMany: async ({ where, orderBy }: any) => {
        const result = [...bookings.values()].filter(
          (booking) => booking.userId === where.userId,
        );
        result.sort((a, b) => {
          const diff = a.bookedAt.getTime() - b.bookedAt.getTime();
          return orderBy?.bookedAt === "desc" ? -diff : diff;
        });
        return result.map(attachEvent);
      },
    },
  };

  const prisma = {
    ...client,
    // Mirrors PostgreSQL transaction & row-lock semantics: serialized execution
    // and full snapshot rollback on any thrown error.
    $transaction: (fn: any) => {
      const run = txQueue.then(async () => {
        const eventSnapshot = [...events.entries()].map(([key, value]) => [
          key,
          { ...value },
        ]);
        const bookingSnapshot = [...bookings.entries()].map(([key, value]) => [
          key,
          { ...value },
        ]);
        const snapshotNextId = nextBookingId;

        try {
          return await fn(client);
        } catch (error) {
          events.clear();
          bookings.clear();
          for (const [key, value] of eventSnapshot) events.set(key, value);
          for (const [key, value] of bookingSnapshot) bookings.set(key, value);
          nextBookingId = snapshotNextId;
          throw error;
        }
      });

      txQueue = run.catch(() => undefined);
      return run;
    },
  };

  return {
    prisma,
    events,
    bookings,
    reset() {
      events.clear();
      bookings.clear();
      nextBookingId = 1;
      bookingCreateFails = false;
      cancelRaceLoser = false;
      rejectInvalidId = false;
      txQueue = Promise.resolve();
    },
    failNextBookingCreate() {
      bookingCreateFails = true;
    },
    loseNextCancelRace() {
      cancelRaceLoser = true;
    },
    failNextInvalidId() {
      rejectInvalidId = true;
    },
    seedEvent(overrides: any = {}) {
      const event = {
        id: "evt-1",
        eventCode: "EVT-1",
        name: "City Symphony",
        venue: "Grand Hall",
        category: "Music",
        startsAt: new Date("2027-01-18T12:00:00.000Z"),
        ticketPrice: "800.00",
        availableSeats: 10,
        ...overrides,
      };
      events.set(event.id, event);
      return event;
    },
    seedBooking(overrides: any = {}) {
      const booking = {
        id: `booking-${nextBookingId++}`,
        userId: "user-1",
        eventId: "evt-1",
        tickets: 1,
        totalPrice: "800.00",
        bookedAt: new Date(),
        status: "CONFIRMED",
        ...overrides,
      };
      bookings.set(booking.id, booking);
      return booking;
    },
  };
});

vi.mock("../src/config/prisma.js", () => ({
  getPrisma: () => db.prisma,
}));

let userOne = "";
let userTwo = "";

function book(eventId: string, tickets: unknown, token = userOne) {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });
}

function cancel(bookingId: string, token = userOne) {
  return request(app)
    .post(`/api/bookings/${bookingId}/cancel`)
    .set("Authorization", `Bearer ${token}`);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(FIXED_NOW);
  userOne = signAccessToken({ id: "user-1", role: "USER" });
  userTwo = signAccessToken({ id: "user-2", role: "USER" });
  db.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("POST /api/events/:id/book", () => {
  it("books one ticket, stores a price snapshot and decrements seats", async () => {
    db.seedEvent({ availableSeats: 10 });

    const response = await book("evt-1", 1);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      userId: "user-1",
      eventId: "evt-1",
      tickets: 1,
      totalPrice: "800.00",
      status: "CONFIRMED",
    });
    expect(response.body.data.bookedAt).toBeDefined();
    expect(db.events.get("evt-1")?.availableSeats).toBe(9);
  });

  it("books multiple tickets and multiplies the stored total", async () => {
    db.seedEvent({ availableSeats: 10, ticketPrice: "450.50" });

    const response = await book("evt-1", 3);

    expect(response.status).toBe(201);
    expect(response.body.data.totalPrice).toBe("1351.50");
    expect(db.events.get("evt-1")?.availableSeats).toBe(7);
  });

  it("uses the authenticated user id, not a client-supplied one", async () => {
    db.seedEvent();

    const response = await request(app)
      .post("/api/events/evt-1/book")
      .set("Authorization", `Bearer ${userOne}`)
      .send({ tickets: 1, userId: "attacker" });

    expect(response.status).toBe(201);
    expect(response.body.data.userId).toBe("user-1");
    expect([...db.bookings.values()][0].userId).toBe("user-1");
  });

  it.each([0, -1, 1.5, "2", null, 2_147_483_648])(
    "rejects an invalid ticket quantity (%s)",
    async (tickets) => {
      db.seedEvent({ availableSeats: 10 });

      const response = await book("evt-1", tickets);

      expect(response.status).toBe(400);
      expect(response.body.error.details.tickets).toBeDefined();
      expect(db.events.get("evt-1")?.availableSeats).toBe(10);
      expect(db.bookings.size).toBe(0);
    },
  );

  it("rejects a booking for more seats than remain", async () => {
    db.seedEvent({ availableSeats: 2 });

    const response = await book("evt-1", 3);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe("Not enough available seats");
    expect(db.events.get("evt-1")?.availableSeats).toBe(2);
    expect(db.bookings.size).toBe(0);
  });

  it("returns 404 for a missing event", async () => {
    const response = await book("missing", 1);

    expect(response.status).toBe(404);
    expect(response.body.error.message).toBe("Event not found");
  });

  it("rejects a booking for an event that already started", async () => {
    db.seedEvent({
      availableSeats: 10,
      startsAt: PAST_START,
    });

    const response = await book("evt-1", 1);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe("Event has already started");
    expect(db.events.get("evt-1")?.availableSeats).toBe(10);
  });

  it("returns 400 for an invalid event id format (P2023)", async () => {
    db.failNextInvalidId();

    const response = await book("not-a-uuid", 1);

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Invalid event id");
    expect(db.bookings.size).toBe(0);
  });

  it("allows booking exactly the remaining seats", async () => {
    db.seedEvent({ availableSeats: 4 });

    const response = await book("evt-1", 4);

    expect(response.status).toBe(201);
    expect(db.events.get("evt-1")?.availableSeats).toBe(0);
  });

  it("rolls back the seat decrement when booking creation fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    db.seedEvent({ availableSeats: 5 });
    db.failNextBookingCreate();

    const response = await book("evt-1", 2);

    expect(response.status).toBe(500);
    expect(db.events.get("evt-1")?.availableSeats).toBe(5);
    expect(db.bookings.size).toBe(0);
    consoleError.mockRestore();
  });

  it("prevents overselling across competing bookings", async () => {
    db.seedEvent({ availableSeats: 3 });

    const [first, second] = await Promise.all([
      book("evt-1", 2, userOne),
      book("evt-1", 2, userTwo),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    expect(db.events.get("evt-1")?.availableSeats).toBe(1);
    expect(db.bookings.size).toBe(1);
  });

  it("rejects an unauthenticated booking", async () => {
    db.seedEvent();

    const response = await request(app)
      .post("/api/events/evt-1/book")
      .send({ tickets: 1 });

    expect(response.status).toBe(401);
    expect(db.bookings.size).toBe(0);
  });
});

describe("GET /api/bookings/me", () => {
  it("returns an empty history when the user has no bookings", async () => {
    db.seedEvent();

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userOne}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  it("returns only the authenticated user's bookings", async () => {
    db.seedEvent();
    db.seedBooking({ id: "b-1", userId: "user-1" });
    db.seedBooking({ id: "b-2", userId: "user-2" });

    const response = await request(app)
      .get("/api/bookings/me?userId=user-2")
      .set("Authorization", `Bearer ${userOne}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe("b-1");
    expect(response.body.data[0].userId).toBe("user-1");
  });

  it("sorts bookings newest first and includes the event summary", async () => {
    db.seedEvent({ name: "City Symphony", venue: "Grand Hall" });
    db.seedBooking({
      id: "older",
      bookedAt: new Date("2027-01-01T10:00:00.000Z"),
    });
    db.seedBooking({
      id: "newer",
      bookedAt: new Date("2027-02-01T10:00:00.000Z"),
    });

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userOne}`);

    expect(response.status).toBe(200);
    expect(response.body.data.map((b: any) => b.id)).toEqual([
      "newer",
      "older",
    ]);
    expect(response.body.data[0].event).toMatchObject({
      name: "City Symphony",
      venue: "Grand Hall",
      ticketPrice: "800.00",
    });
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it("keeps the historical total price after the event price changes", async () => {
    db.seedEvent({ ticketPrice: "800.00" });
    await book("evt-1", 2);

    db.events.get("evt-1")!.ticketPrice = "500.00";

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userOne}`);

    expect(response.body.data[0].totalPrice).toBe("1600.00");
    expect(response.body.data[0].event.ticketPrice).toBe("500.00");
  });

  it("rejects an unauthenticated history request", async () => {
    const response = await request(app).get("/api/bookings/me");

    expect(response.status).toBe(401);
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  it("cancels the owner's booking and restores the seats", async () => {
    db.seedEvent({ availableSeats: 10 });
    const booking = await book("evt-1", 2);

    const response = await cancel(booking.body.data.id);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("CANCELLED");
    expect(db.events.get("evt-1")?.availableSeats).toBe(10);
  });

  it("forbids another user from cancelling the booking", async () => {
    db.seedEvent({ availableSeats: 10 });
    const booking = await book("evt-1", 2);

    const response = await cancel(booking.body.data.id, userTwo);

    expect(response.status).toBe(403);
    expect(response.body.error.message).toBe(
      "You can only cancel your own bookings",
    );
    expect(db.bookings.get(booking.body.data.id)?.status).toBe("CONFIRMED");
    expect(db.events.get("evt-1")?.availableSeats).toBe(8);
  });

  it("rejects cancelling an already cancelled booking", async () => {
    db.seedEvent({ availableSeats: 10 });
    const booking = await book("evt-1", 2);
    await cancel(booking.body.data.id);

    const response = await cancel(booking.body.data.id);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe("Booking is already cancelled");
    expect(db.events.get("evt-1")?.availableSeats).toBe(10);
  });

  it("rejects cancellation after the event has started", async () => {
    db.seedEvent({ availableSeats: 10 });
    const booking = await book("evt-1", 2);

    db.events.get("evt-1")!.startsAt = PAST_START;

    const response = await cancel(booking.body.data.id);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe("Event has already started");
    expect(db.bookings.get(booking.body.data.id)?.status).toBe("CONFIRMED");
    expect(db.events.get("evt-1")?.availableSeats).toBe(8);
  });

  it("restores seats exactly once on concurrent cancellation requests", async () => {
    db.seedEvent({ availableSeats: 10 });
    const booking = await book("evt-1", 3);

    const [first, second] = await Promise.all([
      cancel(booking.body.data.id),
      cancel(booking.body.data.id),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);
    expect(db.events.get("evt-1")?.availableSeats).toBe(10);
  });

  it("returns 400 for an invalid booking id format (P2023)", async () => {
    db.failNextInvalidId();

    const response = await cancel("not-a-uuid");

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Invalid booking id");
  });

  it("restores seats exactly once on repeated cancellation", async () => {
    db.seedEvent({ availableSeats: 10 });
    const booking = await book("evt-1", 3);

    await cancel(booking.body.data.id);
    const second = await cancel(booking.body.data.id);

    expect(second.status).toBe(409);
    expect(db.events.get("evt-1")?.availableSeats).toBe(10);
  });

  it("does not restore seats when the conditional status update loses a race", async () => {
    db.seedEvent({ availableSeats: 8 });
    db.seedBooking({ id: "race", userId: "user-1", tickets: 2 });
    db.loseNextCancelRace();

    const response = await cancel("race");

    expect(response.status).toBe(409);
    expect(db.events.get("evt-1")?.availableSeats).toBe(8);
    expect(db.bookings.get("race")?.status).toBe("CONFIRMED");
  });

  it("returns 404 for a missing booking", async () => {
    const response = await cancel("does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body.error.message).toBe("Booking not found");
  });

  it("rejects an unauthenticated cancellation", async () => {
    db.seedEvent();
    db.seedBooking({ id: "b-1" });

    const response = await request(app).post("/api/bookings/b-1/cancel");

    expect(response.status).toBe(401);
  });
});
