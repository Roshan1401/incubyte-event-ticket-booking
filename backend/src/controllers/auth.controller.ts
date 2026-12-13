import type { Request, Response } from "express";
import { AppError } from "../errors/app-error.js";
import { registerUser } from "../services/auth.service.js";
import { validateRegistration } from "../validators/auth.validator.js";
import { sendSuccess } from "../utils/response.js";

export async function register(req: Request, res: Response): Promise<void> {
  const result = validateRegistration(req.body);

  if (!result.success) {
    throw new AppError(400, "Validation failed", result.errors);
  }

  const user = await registerUser(result.data);

  sendSuccess(res, user, 201);
}
