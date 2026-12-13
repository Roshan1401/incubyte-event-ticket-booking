const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

const SESSION_KEY = "incubyte.session";

export class ApiError extends Error {
  constructor(message, status = 0, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function formatApiError(error) {
  if (!error) return "Something went wrong.";
  if (error.details && typeof error.details === "object") {
    const messages = Object.values(error.details).filter(
      (value) => typeof value === "string" && value.trim().length > 0,
    );
    if (messages.length > 0) {
      return messages.join(" ");
    }
  }
  return error.message || "Request failed.";
}

export function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

async function request(path, { method = "GET", body, auth = true } = {}) {
  const headers = {};
  const session = readSession();

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth && session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Unable to reach the server. Check that the API is running and try again.",
    );
  }

  const text = await response.text();
  let payload = null;

  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok || payload?.success === false) {
    throw new ApiError(
      payload?.error?.message || `Request failed with status ${response.status}`,
      response.status,
      payload?.error?.details,
    );
  }

  return payload?.data;
}

function toQuery(filters = {}) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      params.set(key, String(value).trim());
    }
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}

export const api = {
  register: (input) =>
    request("/auth/register", { method: "POST", body: input, auth: false }),

  login: (input) =>
    request("/auth/login", { method: "POST", body: input, auth: false }),

  me: () => request("/auth/me"),

  listEvents: () => request("/events", { auth: false }),

  searchEvents: (filters) =>
    request(`/events/search${toQuery(filters)}`, { auth: false }),

  createEvent: (input) => request("/events", { method: "POST", body: input }),

  updateEvent: (id, input) =>
    request(`/events/${id}`, { method: "PUT", body: input }),

  deleteEvent: (id) => request(`/events/${id}`, { method: "DELETE" }),

  addSeats: (id, seats) =>
    request(`/events/${id}/add-seats`, { method: "POST", body: { seats } }),

  book: (eventId, tickets) =>
    request(`/events/${eventId}/book`, { method: "POST", body: { tickets } }),

  myBookings: () => request("/bookings/me"),

  cancelBooking: (id) =>
    request(`/bookings/${id}/cancel`, { method: "POST" }),
};
