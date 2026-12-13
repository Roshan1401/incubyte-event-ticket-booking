import { useEffect, useMemo, useState } from "react";
import { api, formatApiError } from "../lib/api.js";
import { formatMoney } from "../lib/format.js";
import Alert from "./Alert.jsx";

export default function BookingModal({ event, onClose, onBooked }) {
  const [tickets, setTickets] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(null);

  const quantity = Number(tickets);
  const validQuantity =
    Number.isInteger(quantity) && quantity >= 1 && quantity <= event.availableSeats;

  const estimatedTotal = useMemo(() => {
    const base = Number(event.ticketPrice);
    return Number.isFinite(base) && Number.isFinite(quantity) && quantity > 0
      ? base * quantity
      : 0;
  }, [event.ticketPrice, quantity]);

  useEffect(() => {
    function handleKey(event_) {
      if (event_.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    setError("");

    if (!validQuantity) {
      setError(
        event.availableSeats <= 0
          ? "This event is sold out."
          : `Choose between 1 and ${event.availableSeats} tickets.`,
      );
      return;
    }

    setSubmitting(true);

    try {
      const created = await api.book(event.id, quantity);
      setBooking(created);
      onBooked(created);
    } catch (requestError) {
      setError(formatApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="booking-title"
              className="text-lg font-semibold tracking-tight text-slate-900"
            >
              {booking ? "Booking confirmed" : "Book tickets"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        {booking ? (
          <div className="mt-5 space-y-4">
            <Alert variant="success">
              Reserved {booking.tickets}{" "}
              {booking.tickets === 1 ? "ticket" : "tickets"} for{" "}
              <strong>{formatMoney(booking.totalPrice)}</strong>.
            </Alert>
            <dl className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Booking reference</dt>
                <dd className="font-mono text-xs text-slate-700">{booking.id}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Status</dt>
                <dd className="font-medium text-emerald-700">{booking.status}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Total paid</dt>
                <dd className="font-semibold text-slate-900">
                  {formatMoney(booking.totalPrice)}
                </dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error ? <Alert variant="error">{error}</Alert> : null}

            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-3 text-slate-600">
                <span>Price per ticket</span>
                <span className="font-medium text-slate-900">
                  {formatMoney(event.ticketPrice)}
                </span>
              </div>
              <div className="mt-1 flex justify-between gap-3 text-slate-600">
                <span>Seats available</span>
                <span className="font-medium text-slate-900">
                  {event.availableSeats}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="ticket-quantity"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Number of tickets
              </label>
              <input
                id="ticket-quantity"
                type="number"
                min="1"
                max={event.availableSeats}
                step="1"
                value={tickets}
                autoFocus
                onChange={(changeEvent) => setTickets(changeEvent.target.value)}
                aria-invalid={!validQuantity}
                aria-describedby="ticket-help"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              <p id="ticket-help" className="mt-1 text-xs text-slate-500">
                Enter a whole number between 1 and {event.availableSeats}.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3">
              <span className="text-sm font-medium text-indigo-900">
                Estimated total
              </span>
              <span className="text-lg font-semibold text-indigo-900">
                {formatMoney(estimatedTotal)}
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !validQuantity}
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                {submitting ? "Booking…" : "Confirm booking"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
