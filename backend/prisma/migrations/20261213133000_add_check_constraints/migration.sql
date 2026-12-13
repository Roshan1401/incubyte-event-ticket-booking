-- Add CHECK constraints for data integrity.
-- Prisma 7 schema does not support @@check, so these are applied via custom SQL.

ALTER TABLE "Event"
  ADD CONSTRAINT "Event_availableSeats_nonneg" CHECK ("availableSeats" >= 0),
  ADD CONSTRAINT "Event_ticketPrice_positive" CHECK ("ticketPrice" > 0);

ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_tickets_min_one" CHECK ("tickets" >= 1),
  ADD CONSTRAINT "Booking_totalPrice_nonneg" CHECK ("totalPrice" >= 0);
