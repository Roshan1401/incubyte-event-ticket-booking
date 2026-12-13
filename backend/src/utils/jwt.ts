import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import { AppError } from "../errors/app-error.js";
import type { UserRole } from "../generated/prisma/enums.js";

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
}

const DEFAULT_EXPIRY = "1h";

// Read lazily so a missing secret fails on the first auth operation instead of
// at import time, and so tests can set the variable themselves.
function getSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }

  return secret;
}

export function signAccessToken(user: AuthenticatedUser): string {
  const expiresIn = process.env.JWT_EXPIRES_IN ?? DEFAULT_EXPIRY;

  return jwt.sign({ sub: user.id, role: user.role }, getSecret(), {
    expiresIn: expiresIn as SignOptions["expiresIn"],
  });
}

export function verifyAccessToken(token: string): AuthenticatedUser {
  let payload: string | JwtPayload;

  try {
    payload = jwt.verify(token, getSecret());
  } catch {
    // Covers malformed, tampered, and expired tokens with one generic error.
    throw new AppError(401, "Invalid or expired token");
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    (payload.role !== "USER" && payload.role !== "ADMIN")
  ) {
    throw new AppError(401, "Invalid or expired token");
  }

  return { id: payload.sub, role: payload.role };
}
