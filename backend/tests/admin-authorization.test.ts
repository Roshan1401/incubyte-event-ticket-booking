import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { signAccessToken } from "../src/utils/jwt.js";

process.env.JWT_SECRET = "test-secret-for-vitest";

vi.mock("../src/config/prisma.js", () => ({
  getPrisma: () => ({ user: {} }),
}));

const userToken = signAccessToken({ id: "user-1", role: "USER" });
const adminToken = signAccessToken({ id: "admin-1", role: "ADMIN" });

type Method = "post" | "put" | "delete";

const protectedRoutes: Array<{ method: Method; path: string }> = [
  { method: "post", path: "/api/events" },
  { method: "put", path: "/api/events/event-1" },
  { method: "delete", path: "/api/events/event-1" },
  { method: "post", path: "/api/events/event-1/add-seats" },
];

function call(method: Method, path: string, token?: string) {
  const agent = request(app);
  const response = agent[method](path);

  return token
    ? response.set("Authorization", `Bearer ${token}`)
    : response;
}

describe.each(protectedRoutes)(
  "$method $path",
  ({ method, path }) => {
    it("rejects an unauthenticated request with 401", async () => {
      const response = await call(method, path);

      expect(response.status).toBe(401);
      expect(response.body.error.message).toBe("Authentication required");
    });

    it("rejects an authenticated USER with 403", async () => {
      const response = await call(method, path, userToken);

      expect(response.status).toBe(403);
      expect(response.body.error.message).toBe("Admin access required");
    });

    it("lets an authenticated ADMIN through authorization", async () => {
      const response = await call(method, path, adminToken);

      expect(response.status).toBe(501);
      expect(response.body.error.message).toBe(
        "Event management is not implemented yet",
      );
    });
  },
);

describe("admin authorization edge cases", () => {
  it("rejects an invalid token with 401 before checking the role", async () => {
    const response = await call("post", "/api/events", "not-a-valid-token");

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Invalid or expired token");
  });
});
