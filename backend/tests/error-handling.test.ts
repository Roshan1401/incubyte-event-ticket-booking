import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import { errorHandler } from "../src/middleware/error.middleware.js";
import { AppError } from "../src/errors/app-error.js";

function createTestApp() {
  const app = express();

  app.get("/boom", () => {
    throw new Error("unexpected failure");
  });

  app.get("/teapot", () => {
    throw new AppError(418, "I am a teapot");
  });

  app.use(errorHandler);
  return app;
}

describe("central error handler", () => {
  it("returns 500 for unexpected errors without leaking details", async () => {
    const response = await request(createTestApp()).get("/boom");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      error: { message: "Internal server error" },
    });
  });

  it("uses the status and message of AppError instances", async () => {
    const response = await request(createTestApp()).get("/teapot");

    expect(response.status).toBe(418);
    expect(response.body).toEqual({
      success: false,
      error: { message: "I am a teapot" },
    });
  });
});
