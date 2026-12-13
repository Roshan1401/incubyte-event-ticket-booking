import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { hash } from "bcryptjs";
import jwt, { type JwtPayload } from "jsonwebtoken";
import app from "../src/app.js";

const SECRET = "test-secret-for-vitest";
process.env.JWT_SECRET = SECRET;
process.env.JWT_EXPIRES_IN = "1h";

type StoredUser = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: "USER" | "ADMIN";
  createdAt: Date;
};

const db = vi.hoisted(() => {
  const users = new Map<string, StoredUser>();

  const findUnique = vi.fn(
    async ({ where }: { where: { email: string } }) =>
      users.get(where.email) ?? null,
  );

  return {
    users,
    findUnique,
    reset() {
      users.clear();
      findUnique.mockClear();
    },
  };
});

vi.mock("../src/config/prisma.js", () => ({
  getPrisma: () => ({
    user: {
      findUnique: db.findUnique,
    },
  }),
}));

const password = "secret123";
let passwordHash = "";

beforeAll(async () => {
  passwordHash = await hash(password, 10);
});

beforeEach(() => {
  db.reset();
  db.users.set("ada@example.com", {
    id: "user-1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    passwordHash,
    role: "USER",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  });
});

describe("POST /api/auth/login", () => {
  it("logs a user in and returns a token", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(typeof response.body.data.token).toBe("string");
    expect(response.body.data.user).toMatchObject({
      id: "user-1",
      email: "ada@example.com",
      role: "USER",
    });
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it("normalises the email before looking the user up", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "  ADA@Example.COM ", password });

    expect(response.status).toBe(200);
    expect(db.findUnique).toHaveBeenCalledWith({
      where: { email: "ada@example.com" },
    });
  });

  it("rejects an incorrect password with a generic error", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password: "wrong-password" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      success: false,
      error: { message: "Invalid email or password" },
    });
  });

  it("rejects an unknown email with the same generic error", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      success: false,
      error: { message: "Invalid email or password" },
    });
  });

  it("rejects a request with missing credentials", async () => {
    const response = await request(app).post("/api/auth/login").send({});

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Validation failed");
    expect(Object.keys(response.body.error.details).sort()).toEqual([
      "email",
      "password",
    ]);
  });

  it("issues a token containing only the id, role and standard claims", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password });

    const payload = jwt.decode(response.body.data.token) as JwtPayload;

    expect(payload.sub).toBe("user-1");
    expect(payload.role).toBe("USER");
    expect(typeof payload.iat).toBe("number");
    expect(typeof payload.exp).toBe("number");
    expect(payload.exp).toBeGreaterThan(payload.iat!);
    expect(payload).not.toHaveProperty("email");
    expect(payload).not.toHaveProperty("passwordHash");
  });
});

describe("GET /api/auth/me (authenticate middleware)", () => {
  const path = "/api/auth/me";

  it("rejects a request without a token", async () => {
    const response = await request(app).get(path);

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Authentication required");
  });

  it("rejects a malformed authorization header", async () => {
    const response = await request(app)
      .get(path)
      .set("Authorization", "Bearer not-a-jwt");

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Invalid or expired token");
  });

  it("rejects a token signed with a different secret", async () => {
    const token = jwt.sign({ sub: "user-1", role: "USER" }, "another-secret");

    const response = await request(app)
      .get(path)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Invalid or expired token");
  });

  it("rejects an expired token", async () => {
    const token = jwt.sign({ sub: "user-1", role: "USER" }, SECRET, {
      expiresIn: "-10s",
    });

    const response = await request(app)
      .get(path)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Invalid or expired token");
  });

  it("accepts a valid token and exposes the authenticated identity", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password });

    const response = await request(app)
      .get(path)
      .set("Authorization", `Bearer ${login.body.data.token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { id: "user-1", role: "USER" },
    });
  });
});
