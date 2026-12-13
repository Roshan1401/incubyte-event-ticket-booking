import type { Request, Response } from "express";
import { AppError } from "../errors/app-error.js";
import {
  bookEvent,
  cancelBooking,
  listUserBookings,
} from "../services/booking.service.js";
import { serializeBooking } from "../utils/serializers.js";
import { sendSuccess } from "../utils/response.js";
import { requireParam } from "../utils/request-params.js";
import { validateBooking } from "../validators/booking.validator.js";

function requireUserId(req: Request): string {
  // authenticate guarantees this; the guard keeps the type honest.
  if (!req.user) {
    throw new AppError(401, "Authentication required");
  }

  return req.user.id;
}

export async function bookEventHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const userId = requireUserId(req);
  const result = validateBooking(req.body);

  if (!result.success) {
    throw new AppError(400, "Validation failed", result.errors);
  }

  const booking = await bookEvent(
    requireParam(req.params.id, "event id"),
    userId,
    result.data.tickets,
  );

  sendSuccess(res, serializeBooking(booking), 201);
}

export async function listMyBookings(
  req: Request,
  res: Response,
): Promise<void> {
  const userId = requireUserId(req);
  const bookings = await listUserBookings(userId);

  sendSuccess(res, bookings.map(serializeBooking));
}

export async function cancelMyBooking(
  req: Request,
  res: Response,
): Promise<void> {
  const userId = requireUserId(req);
  const booking = await cancelBooking(
    requireParam(req.params.id, "booking id"),
    userId,
  );

  sendSuccess(res, serializeBooking(booking));
}
