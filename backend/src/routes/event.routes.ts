import { Router } from "express";
import { AppError } from "../errors/app-error.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/require-admin.middleware.js";

// Event management business logic belongs to a later roadmap stage. These
// placeholders exist only so the admin authorization chain can be exercised.
function notImplemented(): never {
  throw new AppError(501, "Event management is not implemented yet");
}

const eventRouter = Router();

eventRouter.post("/", authenticate, requireAdmin, notImplemented);
eventRouter.put("/:id", authenticate, requireAdmin, notImplemented);
eventRouter.delete("/:id", authenticate, requireAdmin, notImplemented);
eventRouter.post("/:id/add-seats", authenticate, requireAdmin, notImplemented);

export default eventRouter;
