import { getPrisma } from "../config/prisma.js";
import { AppError } from "../errors/app-error.js";
import { Prisma } from "../generated/prisma/client.js";
import { isInvalidIdError } from "../utils/prisma-errors.js";

const EVENT_NOT_FOUND_MESSAGE = "Event not found";
const BOOKING_NOT_FOUND_MESSAGE = "Booking not found";
const EVENT_STARTED_MESSAGE = "Event has already started";
const INSUFFICIENT_SEATS_MESSAGE = "Not enough available seats";

export async function bookEvent(
  eventId: string,
  userId: string,
  tickets: number,
  now: Date = new Date(),
) {
  try {
    return await getPrisma().$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });

      if (!event) {
        throw new AppError(404, EVENT_NOT_FOUND_MESSAGE);
      }

      if (event.startsAt <= now) {
        throw new AppError(409, EVENT_STARTED_MESSAGE);
      }

      // Snapshot the price at booking time. Later price changes must not alter
      // the amount the user agreed to pay.
      const totalPrice = new Prisma.Decimal(event.ticketPrice)
        .mul(tickets)
        .toFixed(2);

      // Atomic conditional decrement: the row is only updated when enough seats
      // remain, so concurrent requests can never oversell.
      const decrement = await tx.event.updateMany({
        where: { id: eventId, availableSeats: { gte: tickets } },
        data: { availableSeats: { decrement: tickets } },
      });

      if (decrement.count === 0) {
        throw new AppError(409, INSUFFICIENT_SEATS_MESSAGE);
      }

      // Created in the same transaction: if this insert fails, the decrement is
      // rolled back.
      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: "CONFIRMED",
        },
        include: { event: true },
      });
    });
  } catch (error) {
    if (isInvalidIdError(error)) {
      throw new AppError(400, "Invalid event id");
    }
    throw error;
  }
}

export async function listUserBookings(userId: string) {
  return getPrisma().booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { bookedAt: "desc" },
  });
}

export async function cancelBooking(
  bookingId: string,
  userId: string,
  now: Date = new Date(),
) {
  try {
    return await getPrisma().$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new AppError(404, BOOKING_NOT_FOUND_MESSAGE);
      }

      if (booking.userId !== userId) {
        throw new AppError(403, "You can only cancel your own bookings");
      }

      if (booking.status !== "CONFIRMED") {
        throw new AppError(409, "Booking is already cancelled");
      }

      if (booking.event.startsAt <= now) {
        throw new AppError(409, EVENT_STARTED_MESSAGE);
      }

      // Only the request that flips CONFIRMED -> CANCELLED restores seats. A
      // concurrent duplicate cancellation updates zero rows and stops here, so
      // seats can never be restored twice.
      const cancelled = await tx.booking.updateMany({
        where: { id: bookingId, status: "CONFIRMED" },
        data: { status: "CANCELLED" },
      });

      if (cancelled.count === 0) {
        throw new AppError(409, "Booking is already cancelled");
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { availableSeats: { increment: booking.tickets } },
      });

      return { ...booking, status: "CANCELLED" as const };
    });
  } catch (error) {
    if (isInvalidIdError(error)) {
      throw new AppError(400, "Invalid booking id");
    }
    throw error;
  }
}
