import type { RequestHandler } from "express";
import { AppError } from "../errors/app-error.js";

// Kept separate from authentication on purpose: it only checks the already
// verified role, and never trusts a role supplied by the client.
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new AppError(401, "Authentication required"));
    return;
  }

  if (req.user.role !== "ADMIN") {
    next(new AppError(403, "Admin access required"));
    return;
  }

  next();
};
