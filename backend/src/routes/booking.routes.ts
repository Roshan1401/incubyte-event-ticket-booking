import { Router } from "express";
import {
  cancelMyBooking,
  listMyBookings,
} from "../controllers/booking.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const bookingRouter = Router();

bookingRouter.get("/me", authenticate, listMyBookings);
bookingRouter.post("/:id/cancel", authenticate, cancelMyBooking);

export default bookingRouter;
