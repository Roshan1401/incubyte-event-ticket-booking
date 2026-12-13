import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { compare } from "bcryptjs";
import app from "../src/app.js";

type StoredUser = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: Date;
};

// In-memory stand-in for prisma.user. It reproduces the only behaviour the auth
// service depends on: lookup by email, and create-with-unique-email semantics.
const db = vi.hoisted(() => {
  const users = new Map<string, StoredUser>();
  let nextId = 1;

  const findUnique = vi.fn(async ({ where }: { where: { email: string } }) => {
    const user = users.get(where.email);
    return user ? { ...user } : null;
  });

  const create = vi.fn(
    async ({
      data,
    }: {
      data: { name: string; email: string; passwordHash: string; role: string };
    }) => {
      if (users.has(data.email)) {
        const error = Object.assign(
          new Error("Unique constraint failed on the fields: (`email`)"),
          { code: "P2002" },
        );
        throw error;
      }

      const user: StoredUser = {
        id: `user-${nextId++}`,
        createdAt: new Date(),
        ...data,
      };
      users.set(user.email, user);

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      };
    },
  );

  return {
    users,
    findUnique,
    create,
    reset() {
      users.clear();
      nextId = 1;
      findUnique.mockClear();
      create.mockClear();
    },
  };
});

vi.mock("../src/config/prisma.js", () => ({
  getPrisma: () => ({
    user: {
      findUnique: db.findUnique,
      create: db.create,
    },
  }),
}));

const validPayload = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  password: "secret123",
};

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    db.reset();
  });

  it("registers a user successfully", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validPayload);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(typeof response.body.data.id).toBe("string");
    expect(response.body.data).toMatchObject({
      name: "Ada Lovelace",
      email: "ada@example.com",
      role: "USER",
    });
  });

  it("trims the name and normalises the email to lowercase", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "  Ada Lovelace  ",
        email: "  ADA@Example.COM ",
        password: "secret123",
      });

    expect(response.status).toBe(201);
    expect(response.body.data.name).toBe("Ada Lovelace");
    expect(response.body.data.email).toBe("ada@example.com");
  });

  it("rejects a request with missing required fields", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.message).toBe("Validation failed");
    expect(Object.keys(response.body.error.details).sort()).toEqual([
      "email",
      "name",
      "password",
    ]);
  });

  it("rejects an invalid email address", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validPayload, email: "not-an-email" });

    expect(response.status).toBe(400);
    expect(response.body.error.details.email).toBeDefined();
  });

  it("rejects an empty password", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validPayload, password: "" });

    expect(response.status).toBe(400);
    expect(response.body.error.details.password).toBeDefined();
  });

  it("rejects a weak password", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validPayload, password: "onlyletters" });

    expect(response.status).toBe(400);
    expect(response.body.error.details.password).toContain(
      "8-72 characters",
    );
  });

  it("rejects a duplicate email without creating another user", async () => {
    db.users.set("ada@example.com", {
      id: "existing-user",
      name: "Ada Lovelace",
      email: "ada@example.com",
      passwordHash: "already-hashed",
      role: "USER",
      createdAt: new Date(),
    });

    const response = await request(app)
      .post("/api/auth/register")
      .send(validPayload);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      success: false,
      error: { message: "An account with this email already exists" },
    });
    expect(db.create).not.toHaveBeenCalled();
  });

  it("handles a duplicate-registration race through the unique constraint", async () => {
    // Pretend the pre-check missed the existing row, then let create hit the
    // database's unique constraint (simulated with a P2002 error).
    db.users.set("ada@example.com", {
      id: "existing-user",
      name: "Ada Lovelace",
      email: "ada@example.com",
      passwordHash: "already-hashed",
      role: "USER",
      createdAt: new Date(),
    });
    db.findUnique.mockResolvedValueOnce(null);

    const response = await request(app)
      .post("/api/auth/register")
      .send(validPayload);

    expect(response.status).toBe(409);
    expect(db.create).toHaveBeenCalledTimes(1);
    expect(db.users.size).toBe(1);
  });

  it("ignores a client-supplied role and always assigns USER", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validPayload, role: "ADMIN" });

    expect(response.status).toBe(201);
    expect(response.body.data.role).toBe("USER");
    expect(db.users.get("ada@example.com")?.role).toBe("USER");
  });

  it("stores a bcrypt hash instead of the plaintext password", async () => {
    await request(app).post("/api/auth/register").send(validPayload);

    const stored = db.users.get("ada@example.com");

    expect(stored).toBeDefined();
    expect(stored?.passwordHash).not.toBe("secret123");
    expect(stored?.passwordHash.startsWith("$2")).toBe(true);
    expect(await compare("secret123", stored!.passwordHash)).toBe(true);
  });

  it("never includes passwordHash in the response", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validPayload);

    const serialised = JSON.stringify(response.body);

    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(serialised).not.toContain("passwordHash");
    expect(serialised).not.toContain(storedPasswordHash());
  });
});

function storedPasswordHash(): string {
  return db.users.get("ada@example.com")?.passwordHash ?? "never-matches";
}
