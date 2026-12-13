import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { signAccessToken } from "../src/utils/jwt.js";

process.env.JWT_SECRET = "test-secret-for-vitest";

const db = vi.hoisted(() => ({
  event: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  booking: {
    count: vi.fn(),
  },
}));

vi.mock("../src/config/prisma.js", () => ({
  getPrisma: () => db,
}));

const future = new Date("2027-05-01T18:00:00.000Z");

const eventRecord = {
  id: "evt-1",
  eventCode: "EVT-100",
  name: "City Symphony",
  venue: "Grand Hall",
  category: "Music",
  startsAt: future,
  ticketPrice: "800.00",
  availableSeats: 100,
};

const validPayload = {
  eventCode: "EVT-100",
  name: "City Symphony",
  venue: "Grand Hall",
  category: "Music",
  startsAt: future.toISOString(),
  ticketPrice: 800,
  availableSeats: 100,
};

const adminToken = signAccessToken({ id: "admin-1", role: "ADMIN" });

function asAdmin(method: "post" | "put" | "delete", path: string, body?: unknown) {
  const agent = request(app);
  let response = agent[method](path).set(
    "Authorization",
    `Bearer ${adminToken}`,
  );

  if (body !== undefined) {
    response = response.send(body as object);
  }

  return response;
}

beforeEach(() => {
  vi.clearAllMocks();
  db.event.create.mockResolvedValue(eventRecord);
  db.event.findMany.mockResolvedValue([eventRecord]);
  db.event.findUnique.mockResolvedValue({ id: "evt-1" });
  db.event.update.mockResolvedValue(eventRecord);
  db.event.delete.mockResolvedValue(eventRecord);
  db.booking.count.mockResolvedValue(0);
});

describe("POST /api/events (create)", () => {
  it("creates an event as an admin and normalises the price", async () => {
    const response = await asAdmin("post", "/api/events", validPayload);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual({
      id: "evt-1",
      eventCode: "EVT-100",
      name: "City Symphony",
      venue: "Grand Hall",
      category: "Music",
      startsAt: future.toISOString(),
      ticketPrice: "800.00",
      availableSeats: 100,
    });
    expect(db.event.create).toHaveBeenCalledWith({
      data: {
        eventCode: "EVT-100",
        name: "City Symphony",
        venue: "Grand Hall",
        category: "Music",
        startsAt: expect.any(Date),
        ticketPrice: "800.00",
        availableSeats: 100,
      },
    });
  });

  it("rejects a request with missing required fields", async () => {
    const response = await asAdmin("post", "/api/events", {});

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Validation failed");
    expect(Object.keys(response.body.error.details).sort()).toEqual([
      "availableSeats",
      "category",
      "eventCode",
      "name",
      "startsAt",
      "ticketPrice",
      "venue",
    ]);
  });

  it.each(["not-a-date", "2027-13-45", 12345])(
    "rejects an invalid start date (%s)",
    async (startsAt) => {
      const response = await asAdmin("post", "/api/events", {
        ...validPayload,
        startsAt,
      });

      expect(response.status).toBe(400);
      expect(response.body.error.details.startsAt).toBeDefined();
    },
  );

  it.each([0, -5, "abc", ""])(
    "rejects a non-positive or invalid price (%s)",
    async (ticketPrice) => {
      const response = await asAdmin("post", "/api/events", {
        ...validPayload,
        ticketPrice,
      });

      expect(response.status).toBe(400);
      expect(response.body.error.details.ticketPrice).toBeDefined();
    },
  );

  it.each([-1, 1.5, "10", null, 2_147_483_648])(
    "rejects invalid seat counts (%s)",
    async (availableSeats) => {
      const response = await asAdmin("post", "/api/events", {
        ...validPayload,
        availableSeats,
      });

      expect(response.status).toBe(400);
      expect(response.body.error.details.availableSeats).toBeDefined();
    },
  );

  it("rejects a duplicate event code with 409", async () => {
    db.event.create.mockRejectedValueOnce(
      Object.assign(new Error("duplicate"), { code: "P2002" }),
    );

    const response = await asAdmin("post", "/api/events", validPayload);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe(
      "An event with this event code already exists",
    );
  });
});

describe("GET /api/events (upcoming)", () => {
  it("returns upcoming events sorted by start date", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].ticketPrice).toBe("800.00");

    const args = db.event.findMany.mock.calls[0][0];
    expect(args.orderBy).toEqual({ startsAt: "asc" });
    expect(args.where.startsAt.gt).toBeInstanceOf(Date);
  });

  it("queries only events that start in the future", async () => {
    const before = Date.now();

    await request(app).get("/api/events");

    const args = db.event.findMany.mock.calls[0][0];
    expect(args.where.startsAt.gt.getTime()).toBeGreaterThanOrEqual(before);
    expect(args.where.startsAt.gt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("returns an empty array when no upcoming events exist", async () => {
    db.event.findMany.mockResolvedValueOnce([]);

    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });
});

describe("GET /api/events/search", () => {
  it.each([
    ["name=rock", (where: any) => where.name],
    ["venue=hall", (where: any) => where.venue],
  ])("applies case-insensitive text filter %s", async (query, read) => {
    const response = await request(app).get(`/api/events/search?${query}`);

    expect(response.status).toBe(200);
    const where = db.event.findMany.mock.calls[0][0].where;
    expect(read(where)).toMatchObject({ mode: "insensitive" });
    expect(read(where).contains).toBeDefined();
  });

  it("applies a case-insensitive category filter", async () => {
    await request(app).get("/api/events/search?category=music");

    const where = db.event.findMany.mock.calls[0][0].where;
    expect(where.category).toEqual({ equals: "music", mode: "insensitive" });
  });

  it("applies a from date filter", async () => {
    await request(app).get("/api/events/search?from=2027-01-01T00:00:00.000Z");

    const where = db.event.findMany.mock.calls[0][0].where;
    expect(where.startsAt.gte).toBeInstanceOf(Date);
    expect(where.startsAt.lte).toBeUndefined();
  });

  it("applies a to date filter", async () => {
    await request(app).get("/api/events/search?to=2027-12-31T00:00:00.000Z");

    const where = db.event.findMany.mock.calls[0][0].where;
    expect(where.startsAt.lte).toBeInstanceOf(Date);
    expect(where.startsAt.gte).toBeUndefined();
  });

  it("applies price range filters", async () => {
    await request(app).get(
      "/api/events/search?minPrice=100&maxPrice=500",
    );

    const where = db.event.findMany.mock.calls[0][0].where;
    expect(where.ticketPrice).toEqual({ gte: "100.00", lte: "500.00" });
  });

  it("combines all supplied filters with AND semantics", async () => {
    await request(app).get(
      "/api/events/search?name=rock&venue=hall&category=music" +
        "&from=2027-01-01T00:00:00.000Z&to=2027-12-31T00:00:00.000Z" +
        "&minPrice=100&maxPrice=500",
    );

    const where = db.event.findMany.mock.calls[0][0].where;
    expect(where.name.contains).toBe("rock");
    expect(where.venue.contains).toBe("hall");
    expect(where.category.equals).toBe("music");
    expect(where.startsAt.gte).toBeInstanceOf(Date);
    expect(where.startsAt.lte).toBeInstanceOf(Date);
    expect(where.ticketPrice).toEqual({ gte: "100.00", lte: "500.00" });
  });

  it("rejects a malformed date", async () => {
    const response = await request(app).get(
      "/api/events/search?from=not-a-date",
    );

    expect(response.status).toBe(400);
    expect(response.body.error.details.from).toBeDefined();
  });

  it("rejects a reversed date range", async () => {
    const response = await request(app).get(
      "/api/events/search?from=2027-12-31&to=2027-01-01",
    );

    expect(response.status).toBe(400);
    expect(response.body.error.details.from).toBeDefined();
  });

  it("rejects malformed prices and reversed price ranges", async () => {
    const malformed = await request(app).get(
      "/api/events/search?minPrice=cheap",
    );
    const reversed = await request(app).get(
      "/api/events/search?minPrice=500&maxPrice=100",
    );

    expect(malformed.status).toBe(400);
    expect(malformed.body.error.details.minPrice).toBeDefined();
    expect(reversed.status).toBe(400);
    expect(reversed.body.error.details.minPrice).toBeDefined();
  });

  it("returns an empty array when nothing matches", async () => {
    db.event.findMany.mockResolvedValueOnce([]);

    const response = await request(app).get("/api/events/search?name=nothing");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });
});

describe("PUT /api/events/:id (update)", () => {
  it("updates an event as an admin", async () => {
    const response = await asAdmin("put", "/api/events/evt-1", {
      name: "Updated Symphony",
      ticketPrice: 950.5,
    });

    expect(response.status).toBe(200);
    expect(db.event.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: { name: "Updated Symphony", ticketPrice: "950.50" },
    });
  });

  it("returns 404 for a missing event", async () => {
    db.event.update.mockRejectedValueOnce(
      Object.assign(new Error("missing"), { code: "P2025" }),
    );

    const response = await asAdmin("put", "/api/events/evt-1", {
      name: "Updated Symphony",
    });

    expect(response.status).toBe(404);
    expect(response.body.error.message).toBe("Event not found");
  });

  it("rejects a duplicate event code with 409", async () => {
    db.event.update.mockRejectedValueOnce(
      Object.assign(new Error("duplicate"), { code: "P2002" }),
    );

    const response = await asAdmin("put", "/api/events/evt-1", {
      eventCode: "EVT-OTHER",
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe(
      "An event with this event code already exists",
    );
  });

  it("rejects an update without any event fields", async () => {
    const response = await asAdmin("put", "/api/events/evt-1", {});

    expect(response.status).toBe(400);
    expect(response.body.error.details.body).toBeDefined();
  });

  it("returns 400 for an invalid event id format (P2023)", async () => {
    db.event.update.mockRejectedValueOnce(
      Object.assign(new Error("invalid uuid"), { code: "P2023" }),
    );

    const response = await asAdmin("put", "/api/events/not-a-uuid", {
      name: "Updated Symphony",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Invalid event id");
  });
});

describe("DELETE /api/events/:id", () => {
  it("deletes an event that has no bookings", async () => {
    const response = await asAdmin("delete", "/api/events/evt-1");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ id: "evt-1" });
    expect(db.event.delete).toHaveBeenCalledWith({ where: { id: "evt-1" } });
  });

  it("refuses to delete an event that has bookings", async () => {
    db.booking.count.mockResolvedValueOnce(3);

    const response = await asAdmin("delete", "/api/events/evt-1");

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe(
      "Cannot delete an event that has bookings",
    );
    expect(db.event.delete).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing event", async () => {
    db.event.findUnique.mockResolvedValueOnce(null);

    const response = await asAdmin("delete", "/api/events/missing");

    expect(response.status).toBe(404);
    expect(db.event.delete).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid event id format (P2023)", async () => {
    db.event.findUnique.mockRejectedValueOnce(
      Object.assign(new Error("invalid uuid"), { code: "P2023" }),
    );

    const response = await asAdmin("delete", "/api/events/not-a-uuid");

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Invalid event id");
    expect(db.event.delete).not.toHaveBeenCalled();
  });
});

describe("POST /api/events/:id/add-seats", () => {
  it("adds seats and returns the updated availability", async () => {
    db.event.update.mockResolvedValueOnce({
      ...eventRecord,
      availableSeats: 150,
    });

    const response = await asAdmin(
      "post",
      "/api/events/evt-1/add-seats",
      { seats: 50 },
    );

    expect(response.status).toBe(200);
    expect(response.body.data.availableSeats).toBe(150);
    expect(db.event.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: { availableSeats: { increment: 50 } },
    });
  });

  it.each([0, -1, 1.5, "5", null, 2_147_483_648])(
    "rejects an invalid seat amount (%s)",
    async (seats) => {
      const response = await asAdmin(
        "post",
        "/api/events/evt-1/add-seats",
        { seats },
      );

      expect(response.status).toBe(400);
      expect(response.body.error.details.seats).toBeDefined();
      expect(db.event.update).not.toHaveBeenCalled();
    },
  );

  it("returns 404 for a missing event", async () => {
    db.event.update.mockRejectedValueOnce(
      Object.assign(new Error("missing"), { code: "P2025" }),
    );

    const response = await asAdmin(
      "post",
      "/api/events/missing/add-seats",
      { seats: 5 },
    );

    expect(response.status).toBe(404);
  });

  it("returns 400 for an invalid event id format (P2023)", async () => {
    db.event.update.mockRejectedValueOnce(
      Object.assign(new Error("invalid uuid"), { code: "P2023" }),
    );

    const response = await asAdmin(
      "post",
      "/api/events/not-a-uuid/add-seats",
      { seats: 5 },
    );

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Invalid event id");
  });
});
