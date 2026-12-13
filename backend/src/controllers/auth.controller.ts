import type { Request, Response } from "express";
import { AppError } from "../errors/app-error.js";
import { authenticateUser, registerUser } from "../services/auth.service.js";
import {
  validateLogin,
  validateRegistration,
} from "../validators/auth.validator.js";
import { signAccessToken } from "../utils/jwt.js";
import { sendSuccess } from "../utils/response.js";

export async function register(req: Request, res: Response): Promise<void> {
  const result = validateRegistration(req.body);

  if (!result.success) {
    throw new AppError(400, "Validation failed", result.errors);
  }

  const user = await registerUser(result.data);

  sendSuccess(res, user, 201);
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = validateLogin(req.body);

  if (!result.success) {
    throw new AppError(400, "Validation failed", result.errors);
  }

  const user = await authenticateUser(result.data);
  const token = signAccessToken({ id: user.id, role: user.role });

  sendSuccess(res, { token, user });
}

export function me(req: Request, res: Response): void {
  // authenticate has already verified the token and populated req.user.
  sendSuccess(res, req.user);
}
