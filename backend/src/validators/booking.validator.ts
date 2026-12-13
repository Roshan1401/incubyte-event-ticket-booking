import { asRecord, type ValidationResult } from "./validation.js";

export interface BookingInput {
  tickets: number;
}

export function validateBooking(
  body: unknown,
): ValidationResult<BookingInput> {
  const input = asRecord(body);
  const tickets = input.tickets;

  if (typeof tickets !== "number" || !Number.isInteger(tickets) || tickets < 1) {
    return {
      success: false,
      errors: { tickets: "Tickets must be a positive integer" },
    };
  }

  return { success: true, data: { tickets } };
}
