import { useState } from "react";
import { toDateTimeLocal } from "../lib/format.js";
import Alert from "./Alert.jsx";

const EMPTY = {
  eventCode: "",
  name: "",
  venue: "",
  category: "",
  startsAt: "",
  ticketPrice: "",
  availableSeats: "",
};

function fromEvent(event) {
  if (!event) return EMPTY;

  return {
    eventCode: event.eventCode ?? "",
    name: event.name ?? "",
    venue: event.venue ?? "",
    category: event.category ?? "",
    startsAt: toDateTimeLocal(event.startsAt),
    ticketPrice: String(event.ticketPrice ?? ""),
    availableSeats: String(event.availableSeats ?? ""),
  };
}

const FIELDS = [
  { name: "eventCode", label: "Event code", type: "text", placeholder: "EVT-2027-MUSIC-06" },
  { name: "name", label: "Event name", type: "text", placeholder: "City Symphony Orchestra" },
  { name: "venue", label: "Venue", type: "text", placeholder: "Grand Concert Hall" },
  { name: "category", label: "Category", type: "text", placeholder: "Music" },
];

export default function AdminEventForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  busy,
  serverError,
  fieldErrors,
}) {
  const [form, setForm] = useState(() => fromEvent(initial));

  function update(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    onSubmit({
      ...form,
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      startsAt: form.startsAt
        ? new Date(form.startsAt).toISOString()
        : "",
      ticketPrice: form.ticketPrice === "" ? "" : Number(form.ticketPrice),
      availableSeats:
        form.availableSeats === "" ? "" : Number(form.availableSeats),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {serverError ? <Alert variant="error">{serverError}</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={`event-${field.name}`}
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              {field.label}
            </label>
            <input
              id={`event-${field.name}`}
              type={field.type}
              required
              placeholder={field.placeholder}
              value={form[field.name]}
              onChange={(event) => update(field.name, event.target.value)}
              aria-invalid={Boolean(fieldErrors?.[field.name])}
              aria-describedby={
                fieldErrors?.[field.name]
                  ? `event-${field.name}-error`
                  : undefined
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {fieldErrors?.[field.name] ? (
              <p
                id={`event-${field.name}-error`}
                className="mt-1 text-xs text-rose-600"
              >
                {fieldErrors[field.name]}
              </p>
            ) : null}
          </div>
        ))}

        <div>
          <label
            htmlFor="event-startsAt"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Starts at
          </label>
          <input
            id="event-startsAt"
            type="datetime-local"
            required
            value={form.startsAt}
            onChange={(event) => update("startsAt", event.target.value)}
            aria-invalid={Boolean(fieldErrors?.startsAt)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          {fieldErrors?.startsAt ? (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.startsAt}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="event-ticketPrice"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Ticket price
          </label>
          <input
            id="event-ticketPrice"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={form.ticketPrice}
            onChange={(event) => update("ticketPrice", event.target.value)}
            aria-invalid={Boolean(fieldErrors?.ticketPrice)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          {fieldErrors?.ticketPrice ? (
            <p className="mt-1 text-xs text-rose-600">
              {fieldErrors.ticketPrice}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="event-availableSeats"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Available seats
          </label>
          <input
            id="event-availableSeats"
            type="number"
            min="0"
            step="1"
            required
            value={form.availableSeats}
            onChange={(event) => update("availableSeats", event.target.value)}
            aria-invalid={Boolean(fieldErrors?.availableSeats)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          {fieldErrors?.availableSeats ? (
            <p className="mt-1 text-xs text-rose-600">
              {fieldErrors.availableSeats}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Cancel edit
          </button>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {busy ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
