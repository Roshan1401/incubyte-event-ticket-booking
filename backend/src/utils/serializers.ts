type MoneyValue = string | number | { toString(): string };

export interface EventLike {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  ticketPrice: MoneyValue;
  availableSeats: number;
}

export interface BookingLike {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: MoneyValue;
  bookedAt: Date;
  status: string;
  event?: EventLike | null;
}

export function serializeEvent(event: EventLike) {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    ticketPrice: event.ticketPrice.toString(),
    availableSeats: event.availableSeats,
  };
}

export function serializeBooking(booking: BookingLike) {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: booking.totalPrice.toString(),
    bookedAt: booking.bookedAt.toISOString(),
    status: booking.status,
    event: booking.event ? serializeEvent(booking.event) : null,
  };
}
