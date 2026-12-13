import { Router } from "express";
import {
  addSeats,
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent,
} from "../controllers/event.controller.js";
import { bookEventHandler } from "../controllers/booking.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/require-admin.middleware.js";

const eventRouter = Router();

// Public discovery. /search is registered before any dynamic segment.
eventRouter.get("/", listEvents);
eventRouter.get("/search", searchEvents);

// Admin event management.
eventRouter.post("/", authenticate, requireAdmin, createEvent);
eventRouter.put("/:id", authenticate, requireAdmin, updateEvent);
eventRouter.delete("/:id", authenticate, requireAdmin, deleteEvent);
eventRouter.post("/:id/add-seats", authenticate, requireAdmin, addSeats);

// Any authenticated user can book.
eventRouter.post("/:id/book", authenticate, bookEventHandler);

export default eventRouter;
