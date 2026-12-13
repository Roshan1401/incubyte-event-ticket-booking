import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { signAccessToken } from "../src/utils/jwt.js";

process.env.JWT_SECRET = "test-secret-for-vitest";

const prisma = vi.hoisted(() => ({
  event: {
    create: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
    delete: vi.fn(),
  },
  booking: {
    count: vi.fn(),
  },
}));

vi.mock("../src/config/prisma.js", () => ({
  getPrisma: () => prisma,
}));

const eventRecord = {
  id: "evt-1",
  eventCode: "EVT-100",
  name: "City Symphony",
  venue: "Grand Hall",
  category: "Music",
  startsAt: new Date("2027-05-01T18:00:00.000Z"),
  ticketPrice: "800.00",
  availableSeats: 100,
};

const validBody = {
  eventCode: "EVT-100",
  name: "City Symphony",
  venue: "Grand Hall",
  category: "Music",
  startsAt: "2027-05-01T18:00:00.000Z",
  ticketPrice: 800,
  availableSeats: 100,
};

const userToken = signAccessToken({ id: "user-1", role: "USER" });
const adminToken = signAccessToken({ id: "admin-1", role: "ADMIN" });

type Method = "post" | "put" | "delete";

interface AdminRequest {
  method: Method;
  path: string;
  body?: unknown;
  expectedStatus: number;
}

const adminRequests: AdminRequest[] = [
  {
    method: "post",
    path: "/api/events",
    body: validBody,
    expectedStatus: 201,
  },
  {
    method: "put",
    path: "/api/events/evt-1",
    body: { name: "Updated Symphony" },
    expectedStatus: 200,
  },
  {
    method: "delete",
    path: "/api/events/evt-1",
    expectedStatus: 200,
  },
  {
    method: "post",
    path: "/api/events/evt-1/add-seats",
    body: { seats: 5 },
    expectedStatus: 200,
  },
];

function call(
  method: Method,
  path: string,
  token?: string,
  body?: unknown,
) {
  const agent = request(app);
  let response = agent[method](path);

  if (token) {
    response = response.set("Authorization", `Bearer ${token}`);
  }

  return body === undefined ? response : response.send(body as object);
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.event.create.mockResolvedValue(eventRecord);
  prisma.event.update.mockResolvedValue(eventRecord);
  prisma.event.findUnique.mockResolvedValue({ id: "evt-1" });
  prisma.event.delete.mockResolvedValue(eventRecord);
  prisma.booking.count.mockResolvedValue(0);
});

describe.each(adminRequests)(
  "$method $path",
  ({ method, path, body, expectedStatus }) => {
    it("rejects an unauthenticated request with 401", async () => {
      const response = await call(method, path, undefined, body);

      expect(response.status).toBe(401);
      expect(response.body.error.message).toBe("Authentication required");
    });

    it("rejects an authenticated USER with 403", async () => {
      const response = await call(method, path, userToken, body);

      expect(response.status).toBe(403);
      expect(response.body.error.message).toBe("Admin access required");
    });

    it("lets an authenticated ADMIN pass authorization", async () => {
      const response = await call(method, path, adminToken, body);

      expect(response.status).toBe(expectedStatus);
      expect([401, 403]).not.toContain(response.status);
    });
  },
);

describe("admin authorization edge cases", () => {
  it("rejects an invalid token with 401 before checking the role", async () => {
    const response = await call(
      "post",
      "/api/events",
      "not-a-valid-token",
      validBody,
    );

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Invalid or expired token");
  });
});
