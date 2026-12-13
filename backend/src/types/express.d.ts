import type { AuthenticatedUser } from "../utils/jwt.js";

declare global {
  namespace Express {
    interface Request {
      // Populated by the authenticate middleware after token verification.
      user?: AuthenticatedUser;
    }
  }
}

export {};
