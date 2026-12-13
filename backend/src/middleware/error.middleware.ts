import type { ErrorRequestHandler } from "express";
import { AppError } from "../errors/app-error.js";
import { sendError } from "../utils/response.js";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message, err.details);
    return;
  }

  // body-parser raises a SyntaxError with a `body` property for malformed JSON.
  if (err instanceof SyntaxError && "body" in err) {
    sendError(res, 400, "Invalid JSON payload");
    return;
  }

  console.error("Unexpected error:", err);
  sendError(res, 500, "Internal server error");
};
