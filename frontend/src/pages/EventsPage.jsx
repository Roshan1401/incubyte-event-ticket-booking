import { useEffect, useState } from "react";
import { useAuth } from "../context/auth-context.js";
import { api, formatApiError } from "../lib/api.js";
import Alert from "../components/Alert.jsx";
import BookingModal from "../components/BookingModal.jsx";
import EventCard from "../components/EventCard.jsx";
import EventFilters from "../components/EventFilters.jsx";

const EMPTY_FILTERS = {
  name: "",
  venue: "",
  category: "",
  from: "",
  to: "",
  minPrice: "",
  maxPrice: "",
};

function buildFilters(draft) {
  const filters = {};

  if (draft.name.trim()) filters.name = draft.name.trim();
  if (draft.venue.trim()) filters.venue = draft.venue.trim();
  if (draft.category.trim()) filters.category = draft.category.trim();
  if (draft.from) {
    filters.from = new Date(`${draft.from}T00:00:00.000`).toISOString();
  }
  if (draft.to) {
    filters.to = new Date(`${draft.to}T23:59:59.999`).toISOString();
  }
  if (draft.minPrice !== "") filters.minPrice = draft.minPrice;
  if (draft.maxPrice !== "") filters.maxPrice = draft.maxPrice;

  return filters;
}

export default function EventsPage({ onNavigate }) {
  const { isAuthenticated } = useAuth();
  const [events, setEvents] = useState([]);
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [bookingEvent, setBookingEvent] = useState(null);

  useEffect(() => {
    let cancelled = false;

    (appliedFilters
      ? api.searchEvents(appliedFilters)
      : api.listEvents()
    )
      .then((data) => {
        if (cancelled) return;
        setEvents(data);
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
  }, [appliedFilters, reloadKey]);

  function refresh() {
    setLoading(true);
    setError("");
    setReloadKey((current) => current + 1);
  }

  function applyFilters() {
    const filters = buildFilters(draft);
    const hasFilters = Object.keys(filters).length > 0;
    setAppliedFilters(hasFilters ? filters : null);
    setLoading(true);
    setError("");
    setReloadKey((current) => current + 1);
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS);
    setAppliedFilters(null);
    setLoading(true);
    setError("");
    setReloadKey((current) => current + 1);
  }

  function handleBook(event) {
    if (!isAuthenticated) {
      onNavigate("login");
      return;
    }

    setBookingEvent(event);
  }

  function handleBooked() {
    refresh();
  }

  const totalSeats = events.reduce(
    (sum, event) => sum + Number(event.availableSeats ?? 0),
    0,
  );

  return (
    <div>
      <section className="mx-auto w-full max-w-6xl px-4 pb-6 pt-10 sm:px-6 sm:pt-14">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Live event listings
          </span>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl">
            Find your next great night out.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
            Browse upcoming concerts, theatre, comedy and more. Reserve your
            seats in seconds — availability is always confirmed by the server.
          </p>
        </div>

        <dl className="mt-8 grid max-w-lg grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <dt className="text-xs uppercase tracking-wide text-slate-500">
              Events on sale
            </dt>
            <dd className="mt-1 text-2xl font-semibold text-slate-900">
              {loading ? "—" : events.length}
            </dd>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <dt className="text-xs uppercase tracking-wide text-slate-500">
              Seats available
            </dt>
            <dd className="mt-1 text-2xl font-semibold text-slate-900">
              {loading ? "—" : totalSeats}
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-label="Search and filter events"
        className="mx-auto w-full max-w-6xl px-4 sm:px-6"
      >
        <EventFilters
          draft={draft}
          onChange={setDraft}
          onApply={applyFilters}
          onClear={clearFilters}
          busy={loading}
        />
      </section>

      <section
        aria-label="Events"
        className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6"
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              {appliedFilters ? "Search results" : "Upcoming events"}
            </h2>
            <p className="text-sm text-slate-500">
              {loading
                ? "Loading events…"
                : `${events.length} ${events.length === 1 ? "event" : "events"} found`}
            </p>
          </div>
          {appliedFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-medium text-indigo-700 underline-offset-4 hover:underline"
            >
              Back to all upcoming events
            </button>
          ) : null}
        </div>

        {error ? (
          <div className="space-y-3">
            <Alert variant="error">{error}</Alert>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={refresh}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Try again
              </button>
              {appliedFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {!error && loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : null}

        {!error && !loading && events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
            <p className="text-lg font-semibold text-slate-800">
              {appliedFilters
                ? "No events match those filters"
                : "No upcoming events yet"}
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {appliedFilters
                ? "Try widening the date or price range, or clear the filters to see everything on sale."
                : "New events will appear here as soon as they are published. Check back soon."}
            </p>
            {appliedFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : null}

        {!error && !loading && events.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={handleBook} />
            ))}
          </div>
        ) : null}
      </section>

      {bookingEvent ? (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onBooked={handleBooked}
        />
      ) : null}
    </div>
  );
}
