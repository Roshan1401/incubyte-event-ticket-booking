import type { Request, Response } from "express";
import { AppError } from "../errors/app-error.js";
import {
  addSeats as addSeatsService,
  createEvent as createEventService,
  deleteEvent as deleteEventService,
  listUpcomingEvents,
  searchEvents as searchEventsService,
  updateEvent as updateEventService,
} from "../services/event.service.js";
import { serializeEvent } from "../utils/serializers.js";
import { sendSuccess } from "../utils/response.js";
import { requireParam } from "../utils/request-params.js";
import {
  validateAddSeats,
  validateEventCreate,
  validateEventSearch,
  validateEventUpdate,
} from "../validators/event.validator.js";

export async function createEvent(
  req: Request,
  res: Response,
): Promise<void> {
  const result = validateEventCreate(req.body);

  if (!result.success) {
    throw new AppError(400, "Validation failed", result.errors);
  }

  const event = await createEventService(result.data);

  sendSuccess(res, serializeEvent(event), 201);
}

export async function listEvents(
  _req: Request,
  res: Response,
): Promise<void> {
  const events = await listUpcomingEvents();

  sendSuccess(res, events.map(serializeEvent));
}

export async function searchEvents(
  req: Request,
  res: Response,
): Promise<void> {
  const result = validateEventSearch(req.query);

  if (!result.success) {
    throw new AppError(400, "Validation failed", result.errors);
  }

  const events = await searchEventsService(result.data);

  sendSuccess(res, events.map(serializeEvent));
}

export async function updateEvent(
  req: Request,
  res: Response,
): Promise<void> {
  const result = validateEventUpdate(req.body);

  if (!result.success) {
    throw new AppError(400, "Validation failed", result.errors);
  }

  const event = await updateEventService(
    requireParam(req.params.id, "event id"),
    result.data,
  );

  sendSuccess(res, serializeEvent(event));
}

export async function deleteEvent(
  req: Request,
  res: Response,
): Promise<void> {
  const eventId = requireParam(req.params.id, "event id");

  await deleteEventService(eventId);

  sendSuccess(res, { id: eventId });
}

export async function addSeats(
  req: Request,
  res: Response,
): Promise<void> {
  const result = validateAddSeats(req.body);

  if (!result.success) {
    throw new AppError(400, "Validation failed", result.errors);
  }

  const event = await addSeatsService(
    requireParam(req.params.id, "event id"),
    result.data.seats,
  );

  sendSuccess(res, serializeEvent(event));
}
