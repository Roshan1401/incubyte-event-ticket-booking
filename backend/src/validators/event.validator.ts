import {
  asRecord,
  isNonEmptyString,
  type ValidationErrors,
  type ValidationResult,
} from "./validation.js";

export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  ticketPrice: string;
  availableSeats: number;
}

export type EventUpdateInput = Partial<EventInput>;

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: Date;
  to?: Date;
  minPrice?: string;
  maxPrice?: string;
}

interface AddSeatsInput {
  seats: number;
}

const LIMITS = {
  eventCode: 60,
  name: 120,
  venue: 160,
  category: 60,
} as const;

const EVENT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const MAX_PG_INT = 2_147_483_647;

function parseMoney(value: unknown, allowZero: boolean): string | null {
  let raw: string;

  if (typeof value === "number" && Number.isFinite(value)) {
    raw = String(value);
  } else if (typeof value === "string") {
    raw = value.trim();
  } else {
    return null;
  }

  if (!MONEY_PATTERN.test(raw)) {
    return null;
  }

  const [whole, fraction = ""] = raw.split(".");

  // DECIMAL(10,2) allows at most 8 digits before the decimal point.
  if (whole.length > 8) {
    return null;
  }

  const normalized = `${whole}.${fraction.padEnd(2, "0")}`;

  if (!allowZero && Number(normalized) <= 0) {
    return null;
  }

  return normalized;
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value.trim());

  return Number.isNaN(date.getTime()) ? null : date;
}

function parseSeats(value: unknown): number | null {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > MAX_PG_INT
  ) {
    return null;
  }

  return value;
}

function validateCode(value: unknown, errors: ValidationErrors): string {
  const code = isNonEmptyString(value) ? value.trim() : "";

  if (!code) {
    errors.eventCode = "Event code is required";
  } else if (code.length > LIMITS.eventCode) {
    errors.eventCode = `Event code must be at most ${LIMITS.eventCode} characters`;
  } else if (!EVENT_CODE_PATTERN.test(code)) {
    errors.eventCode =
      "Event code may only contain letters, numbers, hyphens and underscores";
  }

  return code;
}

function validateText(
  value: unknown,
  field: "name" | "venue" | "category",
  label: string,
  errors: ValidationErrors,
): string {
  const text = isNonEmptyString(value) ? value.trim() : "";
  const max = LIMITS[field];

  if (!text) {
    errors[field] = `${label} is required`;
  } else if (text.length < 2 || text.length > max) {
    errors[field] = `${label} must be between 2 and ${max} characters`;
  }

  return text;
}

export function validateEventCreate(
  body: unknown,
): ValidationResult<EventInput> {
  const input = asRecord(body);
  const errors: ValidationErrors = {};

  const eventCode = validateCode(input.eventCode, errors);
  const name = validateText(input.name, "name", "Name", errors);
  const venue = validateText(input.venue, "venue", "Venue", errors);
  const category = validateText(input.category, "category", "Category", errors);

  const startsAt = parseDate(input.startsAt);
  if (!startsAt) {
    errors.startsAt = "Start date must be a valid date";
  }

  const ticketPrice = parseMoney(input.ticketPrice, false);
  if (!ticketPrice) {
    errors.ticketPrice = "Ticket price must be a positive amount with at most 2 decimals";
  }

  const availableSeats = parseSeats(input.availableSeats);
  if (availableSeats === null) {
    errors.availableSeats = "Available seats must be a non-negative integer";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    data: {
      eventCode,
      name,
      venue,
      category,
      startsAt: startsAt as Date,
      ticketPrice: ticketPrice as string,
      availableSeats: availableSeats as number,
    },
  };
}

export function validateEventUpdate(
  body: unknown,
): ValidationResult<EventUpdateInput> {
  const input = asRecord(body);
  const errors: ValidationErrors = {};
  const update: EventUpdateInput = {};

  if ("eventCode" in input) {
    update.eventCode = validateCode(input.eventCode, errors);
  }

  if ("name" in input) {
    update.name = validateText(input.name, "name", "Name", errors);
  }

  if ("venue" in input) {
    update.venue = validateText(input.venue, "venue", "Venue", errors);
  }

  if ("category" in input) {
    update.category = validateText(input.category, "category", "Category", errors);
  }

  if ("startsAt" in input) {
    const startsAt = parseDate(input.startsAt);
    if (!startsAt) {
      errors.startsAt = "Start date must be a valid date";
    } else {
      update.startsAt = startsAt;
    }
  }

  if ("ticketPrice" in input) {
    const ticketPrice = parseMoney(input.ticketPrice, false);
    if (!ticketPrice) {
      errors.ticketPrice =
        "Ticket price must be a positive amount with at most 2 decimals";
    } else {
      update.ticketPrice = ticketPrice;
    }
  }

  if ("availableSeats" in input) {
    const availableSeats = parseSeats(input.availableSeats);
    if (availableSeats === null) {
      errors.availableSeats = "Available seats must be a non-negative integer";
    } else {
      update.availableSeats = availableSeats;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  if (Object.keys(update).length === 0) {
    return {
      success: false,
      errors: { body: "At least one event field must be provided" },
    };
  }

  return { success: true, data: update };
}

export function validateAddSeats(
  body: unknown,
): ValidationResult<AddSeatsInput> {
  const input = asRecord(body);
  const seats = input.seats;

  if (
    typeof seats !== "number" ||
    !Number.isInteger(seats) ||
    seats <= 0 ||
    seats > MAX_PG_INT
  ) {
    return {
      success: false,
      errors: { seats: "Seats must be a positive integer" },
    };
  }

  return { success: true, data: { seats } };
}

function readQueryText(
  value: unknown,
  field: string,
  errors: ValidationErrors,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    errors[field] = `${field} must be a single text value`;
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function validateEventSearch(
  query: unknown,
): ValidationResult<EventSearchFilters> {
  const input = asRecord(query);
  const errors: ValidationErrors = {};
  const filters: EventSearchFilters = {};

  filters.name = readQueryText(input.name, "name", errors);
  filters.venue = readQueryText(input.venue, "venue", errors);
  filters.category = readQueryText(input.category, "category", errors);

  if (input.from !== undefined) {
    const from = typeof input.from === "string" ? parseDate(input.from) : null;
    if (!from) {
      errors.from = "from must be a valid date";
    } else {
      filters.from = from;
    }
  }

  if (input.to !== undefined) {
    const to = typeof input.to === "string" ? parseDate(input.to) : null;
    if (!to) {
      errors.to = "to must be a valid date";
    } else {
      filters.to = to;
    }
  }

  if (filters.from && filters.to && filters.from > filters.to) {
    errors.from = "from must be before or equal to to";
  }

  if (input.minPrice !== undefined) {
    const minPrice = parseMoney(input.minPrice, true);
    if (!minPrice) {
      errors.minPrice = "minPrice must be a non-negative amount";
    } else {
      filters.minPrice = minPrice;
    }
  }

  if (input.maxPrice !== undefined) {
    const maxPrice = parseMoney(input.maxPrice, true);
    if (!maxPrice) {
      errors.maxPrice = "maxPrice must be a non-negative amount";
    } else {
      filters.maxPrice = maxPrice;
    }
  }

  if (
    filters.minPrice &&
    filters.maxPrice &&
    Number(filters.minPrice) > Number(filters.maxPrice)
  ) {
    errors.minPrice = "minPrice must be less than or equal to maxPrice";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return { success: true, data: filters };
}
