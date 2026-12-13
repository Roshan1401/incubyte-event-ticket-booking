import { getPrisma } from "../config/prisma.js";
import { AppError } from "../errors/app-error.js";
import { Prisma } from "../generated/prisma/client.js";
import {
  isForeignKeyConstraintError,
  isInvalidIdError,
  isRecordNotFoundError,
  isUniqueConstraintError,
} from "../utils/prisma-errors.js";
import type {
  EventInput,
  EventSearchFilters,
  EventUpdateInput,
} from "../validators/event.validator.js";

const DUPLICATE_CODE_MESSAGE = "An event with this event code already exists";
const EVENT_NOT_FOUND_MESSAGE = "Event not found";
const EVENT_HAS_BOOKINGS_MESSAGE = "Cannot delete an event that has bookings";
const INVALID_EVENT_ID_MESSAGE = "Invalid event id";

function mapEventMutationError(error: unknown): never {
  if (isInvalidIdError(error)) {
    throw new AppError(400, INVALID_EVENT_ID_MESSAGE);
  }
  if (isRecordNotFoundError(error)) {
    throw new AppError(404, EVENT_NOT_FOUND_MESSAGE);
  }
  if (isUniqueConstraintError(error)) {
    throw new AppError(409, DUPLICATE_CODE_MESSAGE);
  }
  if (isForeignKeyConstraintError(error)) {
    throw new AppError(409, EVENT_HAS_BOOKINGS_MESSAGE);
  }
  throw error;
}

export async function createEvent(input: EventInput) {
  try {
    return await getPrisma().event.create({ data: input });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new AppError(409, DUPLICATE_CODE_MESSAGE);
    }
    throw error;
  }
}

export async function listUpcomingEvents(now: Date = new Date()) {
  return getPrisma().event.findMany({
    where: { startsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
  });
}

export async function searchEvents(filters: EventSearchFilters) {
  const where: Prisma.EventWhereInput = {};

  if (filters.name) {
    // Case-insensitive matching is delegated to PostgreSQL via Prisma's mode,
    // so no user input is ever concatenated into SQL.
    where.name = { contains: filters.name, mode: "insensitive" };
  }

  if (filters.venue) {
    where.venue = { contains: filters.venue, mode: "insensitive" };
  }

  if (filters.category) {
    where.category = { equals: filters.category, mode: "insensitive" };
  }

  if (filters.from || filters.to) {
    where.startsAt = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }

  if (filters.minPrice || filters.maxPrice) {
    where.ticketPrice = {
      ...(filters.minPrice ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice ? { lte: filters.maxPrice } : {}),
    };
  }

  return getPrisma().event.findMany({
    where,
    orderBy: { startsAt: "asc" },
  });
}

export async function updateEvent(id: string, input: EventUpdateInput) {
  try {
    return await getPrisma().event.update({ where: { id }, data: input });
  } catch (error) {
    mapEventMutationError(error);
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const prisma = getPrisma();

  try {
    const existing = await prisma.event.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new AppError(404, EVENT_NOT_FOUND_MESSAGE);
    }

    // Safe deletion policy: keep events that already have bookings.
    const bookingCount = await prisma.booking.count({ where: { eventId: id } });

    if (bookingCount > 0) {
      throw new AppError(409, EVENT_HAS_BOOKINGS_MESSAGE);
    }

    await prisma.event.delete({ where: { id } });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    mapEventMutationError(error);
  }
}

export async function addSeats(id: string, seats: number) {
  try {
    return await getPrisma().event.update({
      where: { id },
      data: { availableSeats: { increment: seats } },
    });
  } catch (error) {
    mapEventMutationError(error);
  }
}
