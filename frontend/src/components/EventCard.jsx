import { formatDateTime, formatMoney, hasStarted } from "../lib/format.js";

export default function EventCard({ event, onBook }) {
  const started = hasStarted(event.startsAt);
  const soldOut = event.availableSeats <= 0;
  const bookable = !started && !soldOut;

  return (
    <article className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
          {event.category}
        </span>
        <span className="font-mono text-[11px] text-slate-400">
          {event.eventCode}
        </span>
      </div>

      <h3 className="mt-3 text-lg font-semibold leading-snug tracking-tight text-slate-900">
        {event.name}
      </h3>

      <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
        <div className="flex items-start gap-2">
          <dt className="sr-only">Venue</dt>
          <span aria-hidden="true" className="text-slate-400">
            📍
          </span>
          <dd>{event.venue}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="sr-only">Date and time</dt>
          <span aria-hidden="true" className="text-slate-400">
            🗓️
          </span>
          <dd>{formatDateTime(event.startsAt)}</dd>
        </div>
      </dl>

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-400">From</p>
          <p className="text-xl font-semibold tracking-tight text-slate-900">
            {formatMoney(event.ticketPrice)}
          </p>
        </div>
        <p
          className={`text-sm font-medium ${
            soldOut
              ? "text-rose-600"
              : event.availableSeats <= 10
                ? "text-amber-600"
                : "text-emerald-600"
          }`}
        >
          {soldOut ? "No seats left" : `${event.availableSeats} seats left`}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onBook(event)}
        disabled={!bookable}
        className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
      >
        {started ? "Event started" : soldOut ? "Sold out" : "Book tickets"}
      </button>
    </article>
  );
}
