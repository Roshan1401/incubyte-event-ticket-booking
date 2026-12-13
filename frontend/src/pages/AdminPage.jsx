import { useEffect, useState } from "react";
import { api, formatApiError } from "../lib/api.js";
import { formatDateTime, formatMoney } from "../lib/format.js";
import AdminEventForm from "../components/AdminEventForm.jsx";
import Alert from "../components/Alert.jsx";

export default function AdminPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editing, setEditing] = useState(null);
  const [formVersion, setFormVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [seatDrafts, setSeatDrafts] = useState({});
  const [addingSeatsId, setAddingSeatsId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api
      .searchEvents({})
      .then((data) => {
        if (cancelled) return;
        setEvents(data);
        setError("");
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function refresh() {
    setLoading(true);
    setError("");
    setReloadKey((current) => current + 1);
  }

  function resetForm() {
    setEditing(null);
    setFormError("");
    setFieldErrors({});
    setFormVersion((current) => current + 1);
  }

  function handleFieldError(requestError) {
    setFormError(requestError.message);
    setFieldErrors(
      requestError.details && typeof requestError.details === "object"
        ? requestError.details
        : {},
    );
  }

  async function handleCreate(payload) {
    setSaving(true);
    setError("");
    setFormError("");
    setFieldErrors({});
    setNotice("");

    try {
      const created = await api.createEvent(payload);
      setNotice(`Created “${created.name}” (${created.eventCode}).`);
      resetForm();
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      handleFieldError(requestError);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(payload) {
    if (!editing) return;

    setSaving(true);
    setError("");
    setFormError("");
    setFieldErrors({});
    setNotice("");

    try {
      const updated = await api.updateEvent(editing.id, payload);
      setNotice(`Saved changes to “${updated.name}”.`);
      resetForm();
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      handleFieldError(requestError);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(event) {
    setDeletingId(event.id);
    setError("");
    setNotice("");

    try {
      await api.deleteEvent(event.id);
      setNotice(`Deleted “${event.name}”.`);
      setConfirmDeleteId(null);
      if (editing?.id === event.id) resetForm();
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(formatApiError(requestError));
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAddSeats(event) {
    const draft = seatDrafts[event.id] ?? "10";
    const seats = Number(draft);
    setError("");
    setNotice("");

    if (!Number.isInteger(seats) || seats < 1) {
      setError("Seats to add must be a positive whole number.");
      return;
    }

    setAddingSeatsId(event.id);

    try {
      const updated = await api.addSeats(event.id, seats);
      setNotice(
        `Added ${seats} ${seats === 1 ? "seat" : "seats"} to “${updated.name}” — now ${updated.availableSeats} available.`,
      );
      setSeatDrafts((current) => ({ ...current, [event.id]: "10" }));
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAddingSeatsId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Event management
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Create and edit events, add seats to existing inventory, or remove
          events that have no bookings. The backend enforces admin permissions
          on every request.
        </p>
      </header>

      <div className="mt-6 space-y-3">
        {error ? <Alert variant="error">{error}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
        <section
          aria-labelledby="event-form-title"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2
            id="event-form-title"
            className="text-lg font-semibold tracking-tight text-slate-900"
          >
            {editing ? `Edit “${editing.name}”` : "Create an event"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {editing
              ? "Update any field and save. Event codes must stay unique."
              : "All fields are required. Prices accept up to two decimals."}
          </p>

          <div className="mt-5">
            <AdminEventForm
              key={`${editing?.id ?? "new"}-${formVersion}`}
              initial={editing}
              submitLabel={editing ? "Save changes" : "Create event"}
              onSubmit={editing ? handleUpdate : handleCreate}
              onCancel={editing ? resetForm : undefined}
              busy={saving}
              serverError={formError}
              fieldErrors={fieldErrors}
            />
          </div>
        </section>

        <section aria-labelledby="event-list-title">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="event-list-title"
                className="text-lg font-semibold tracking-tight text-slate-900"
              >
                All events
              </h2>
              <p className="text-sm text-slate-500">
                {loading
                  ? "Loading events…"
                  : `${events.length} ${events.length === 1 ? "event" : "events"} total`}
              </p>
            </div>
            <button
              type="button"
              onClick={refresh}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>

          {!error && loading ? (
            <div className="mt-4 space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : null}

          {!error && !loading && events.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
              <p className="text-base font-semibold text-slate-800">
                No events yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Use the form to publish your first event.
              </p>
            </div>
          ) : null}

          {!error && !loading && events.length > 0 ? (
            <ul className="mt-4 space-y-3">
              {events.map((event) => {
                const draft = seatDrafts[event.id] ?? "10";
                const busyAdding = addingSeatsId === event.id;

                return (
                  <li
                    key={event.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold tracking-tight text-slate-900">
                            {event.name}
                          </h3>
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                            {event.category}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">
                          {event.venue} · {formatDateTime(event.startsAt)}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          <span className="font-mono text-xs">
                            {event.eventCode}
                          </span>{" "}
                          · {formatMoney(event.ticketPrice)} per ticket ·{" "}
                          <span
                            className={
                              event.availableSeats === 0
                                ? "font-medium text-rose-600"
                                : "font-medium text-slate-700"
                            }
                          >
                            {event.availableSeats} seats available
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(event);
                            setConfirmDeleteId(null);
                            setFormError("");
                            setFieldErrors({});
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        {confirmDeleteId === event.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(event)}
                              disabled={deletingId === event.id}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-rose-300"
                            >
                              {deletingId === event.id
                                ? "Deleting…"
                                : "Confirm delete"}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(event.id)}
                            disabled={deletingId === event.id}
                            className="rounded-lg border border-rose-200 px-3 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    <form
                      onSubmit={(submitEvent) => {
                        submitEvent.preventDefault();
                        handleAddSeats(event);
                      }}
                      className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4"
                    >
                      <div>
                        <label
                          htmlFor={`seats-${event.id}`}
                          className="mb-1 block text-xs font-medium text-slate-600"
                        >
                          Add seats
                        </label>
                        <input
                          id={`seats-${event.id}`}
                          type="number"
                          min="1"
                          step="1"
                          value={draft}
                          onChange={(changeEvent) =>
                            setSeatDrafts((current) => ({
                              ...current,
                              [event.id]: changeEvent.target.value,
                            }))
                          }
                          className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busyAdding}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                      >
                        {busyAdding ? "Adding…" : "Add seats"}
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </section>
      </div>
    </div>
  );
}
