import { useEffect, useState } from "react";
import { api, formatApiError } from "../lib/api.js";
import { formatDateTime, formatMoney, hasStarted } from "../lib/format.js";
import Alert from "../components/Alert.jsx";

const STATUS_STYLES = {
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function BookingsPage({ onNavigate }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api
      .myBookings()
      .then((data) => {
        if (cancelled) return;
        setBookings(data);
        setError("");
      })
      .catch((requestError) => {
        if (!cancelled) setError(formatApiError(requestError));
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

  async function handleCancel(booking) {
    setCancellingId(booking.id);
    setError("");
    setNotice("");

    try {
      await api.cancelBooking(booking.id);
      setNotice(
        `Booking for ${booking.event?.name ?? "this event"} cancelled. Seats have been returned.`,
      );
      setConfirmingId(null);
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(formatApiError(requestError));
    } finally {
      setCancellingId(null);
    }
  }

  const confirmedCount = bookings.filter(
    (booking) => booking.status === "CONFIRMED",
  ).length;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
            Your tickets
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            My bookings
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {loading
              ? "Loading your booking history…"
              : `${bookings.length} ${bookings.length === 1 ? "booking" : "bookings"} · ${confirmedCount} confirmed`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("events")}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Browse events
        </button>
      </header>

      <div className="mt-6 space-y-3">
        {error ? (
          <Alert variant="error">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={refresh}
                className="font-semibold underline underline-offset-4"
              >
                Retry
              </button>
            </div>
          </Alert>
        ) : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}
      </div>

      {!error && loading ? (
        <div className="mt-6 space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : null}

      {!error && !loading && bookings.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-14 text-center">
          <p className="text-lg font-semibold text-slate-800">
            You have no bookings yet
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Once you reserve seats, your tickets and totals will appear here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("events")}
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Find an event
          </button>
        </div>
      ) : null}

      {!error && !loading && bookings.length > 0 ? (
        <ul className="mt-6 space-y-3">
          {bookings.map((booking) => {
            const event = booking.event;
            const started = event ? hasStarted(event.startsAt) : true;
            const confirmed = booking.status === "CONFIRMED";
            const cancellable = confirmed && !started;
            const confirming = confirmingId === booking.id;
            const statusStyle =
              STATUS_STYLES[booking.status] ?? STATUS_STYLES.CANCELLED;

            return (
              <li
                key={booking.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                        {event?.name ?? "Event unavailable"}
                      </h2>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyle}`}
                      >
                        {booking.status}
                      </span>
                    </div>
                    {event ? (
                      <p className="mt-1 text-sm text-slate-600">
                        {event.venue} · {formatDateTime(event.startsAt)}
                      </p>
                    ) : null}
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      Booking {booking.id}
                    </p>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm sm:text-right">
                    <dt className="text-slate-500">Tickets</dt>
                    <dd className="font-medium text-slate-900">
                      {booking.tickets}
                    </dd>
                    <dt className="text-slate-500">Total paid</dt>
                    <dd className="font-semibold text-slate-900">
                      {formatMoney(booking.totalPrice)}
                    </dd>
                    <dt className="text-slate-500">Booked</dt>
                    <dd className="text-slate-700">
                      {formatDateTime(booking.bookedAt)}
                    </dd>
                  </dl>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  {started && confirmed ? (
                    <p className="mr-auto text-xs text-slate-500">
                      This event has started, so this booking can no longer be
                      cancelled.
                    </p>
                  ) : null}

                  {confirming ? (
                    <>
                      <p className="mr-auto text-sm text-slate-700">
                        Cancel this booking and release {booking.tickets}{" "}
                        {booking.tickets === 1 ? "seat" : "seats"}?
                      </p>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        Keep booking
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(booking)}
                        disabled={cancellingId === booking.id}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-rose-300"
                      >
                        {cancellingId === booking.id
                          ? "Cancelling…"
                          : "Yes, cancel"}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingId(booking.id)}
                      disabled={!cancellable}
                      title={
                        cancellable
                          ? undefined
                          : confirmed
                            ? "The event has already started"
                            : "This booking is already cancelled"
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-transparent"
                    >
                      Cancel booking
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
