import { asRecord, type ValidationResult } from "./validation.js";

export interface BookingInput {
  tickets: number;
}

const MAX_PG_INT = 2_147_483_647;

export function validateBooking(
  body: unknown,
): ValidationResult<BookingInput> {
  const input = asRecord(body);
  const tickets = input.tickets;

  if (
    typeof tickets !== "number" ||
    !Number.isInteger(tickets) ||
    tickets < 1 ||
    tickets > MAX_PG_INT
  ) {
    return {
      success: false,
      errors: { tickets: "Tickets must be a positive integer" },
    };
  }

  return { success: true, data: { tickets } };
}
