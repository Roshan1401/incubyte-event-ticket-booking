# Incubyte Event Ticket Booking System

A full-stack event discovery, ticket booking, and event administration platform built with **Node.js**, **TypeScript**, **Express 5**, **PostgreSQL**, **Prisma 7**, **React 19**, **Vite**, and **Tailwind CSS 4**.

---

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture and Folder Structure](#architecture-and-folder-structure)
- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [Backend Setup](#backend-setup)
- [Database Migration and Seed Instructions](#database-migration-and-seed-instructions)
- [Frontend Setup](#frontend-setup)
- [API Endpoint Documentation](#api-endpoint-documentation)
- [Architecture and Business Rules](#architecture-and-business-rules)
- [Testing and Verification](#testing-and-verification)
- [Screenshots](#screenshots)
- [Known Limitations](#known-limitations)
- [My AI Usage](#my-ai-usage)

---

## Features

- **User Authentication & Role-Based Access Control:** Secure registration (`bcryptjs` hashing, forced `USER` role), JWT login (`HS256`), and backend-enforced `ADMIN` authorization.
- **Event Discovery & Search:** Public upcoming events listing sorted chronologically, plus multi-criteria filtering by event name, venue, category, date range, and price range.
- **Transactional Ticket Booking:** Atomic seat decrement inside Prisma transactions with historical `totalPrice` snapshots and overbooking protection.
- **Booking History & Safe Cancellation:** Users view their own bookings newest-first and can cancel upcoming `CONFIRMED` bookings, restoring seats exactly once.
- **Admin Event Management:** Administrators can create, edit, and safely delete events (preventing deletion when bookings exist) and add seat inventory.
- **Responsive React Frontend:** Clean desktop and mobile interface with client/server validation feedback, loading skeletons, empty states, and inline confirmation dialogs.

---

## Technology Stack

- **Backend:** Node.js, TypeScript (`7.0.2`), Express (`5.3.0`), Prisma ORM (`7.10.1`) with `@prisma/adapter-pg`, `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv`
- **Database:** PostgreSQL with Prisma migrations and SQL `CHECK` constraints
- **Testing:** Vitest (`5.1.2`), Supertest (`7.3.2`)
- **Frontend:** React (`19.3.1`), Vite (`8.4.0`), Tailwind CSS (`4.3.5`), ESLint (`10.15.0`)

---

## Architecture and Folder Structure

```text
incubyte-assignment/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   │   ├── 20261213132727_init/
│   │   │   └── 20261213133000_add_check_constraints/
│   │   └── schema.prisma
│   ├── scripts/
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/          # Lazy Prisma client setup with @prisma/adapter-pg
│   │   ├── controllers/     # Thin HTTP handlers (validate, call service, serialize)
│   │   ├── errors/          # AppError class
│   │   ├── middleware/      # authenticate, requireAdmin, notFoundHandler, errorHandler
│   │   ├── routes/          # Express routers (/api, /api/auth, /api/events, /api/bookings)
│   │   ├── services/        # Business rules, Prisma transactions, concurrency guards
│   │   ├── types/           # Express Request augmentation
│   │   ├── utils/           # JWT, response envelope, serializers, Prisma error helpers
│   │   ├── validators/      # Input & query validation
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/               # Supertest + Vitest suites (mocked Prisma)
│   ├── prisma7.config.ts
│   ├── test-report.txt
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Navbar, Alert, EventCard, EventFilters, BookingModal, AdminEventForm
│   │   ├── context/         # AuthContext & useAuth hook
│   │   ├── lib/             # API client (api.js) & formatting helpers (format.js)
│   │   ├── pages/           # EventsPage, LoginPage, RegisterPage, BookingsPage, AdminPage
│   │   ├── App.jsx
│   │   └── index.css
│   └── package.json
├── prompts/                 # Available AI usage & prompt records
├── screenshots/             # Genuine UI screenshots from the running application
├── FINAL_AUDIT_REPORT.md
├── FINAL_SUBMISSION_CHECKLIST.md
└── README.md
```

---

## Prerequisites

- **Node.js** (v20+ recommended) and **npm**
- **PostgreSQL** (running locally or accessible via `DATABASE_URL`)

---

## Environment Variables

Copy the `.env.example` templates before running the applications. **Never commit `.env` files.**

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

| Variable | Description | Example / Default |
| --- | --- | --- |
| `PORT` | Port for the Express server | `5000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://USER:PASSWORD@localhost:5432/incubyte_db` |
| `JWT_SECRET` | Secret used to sign and verify HS256 JWT tokens | Long random string |
| `JWT_EXPIRES_IN` | Token lifetime accepted by `jsonwebtoken` | `1h` |
| `FRONTEND_ORIGIN` | Allowed CORS origin for the React frontend | `http://localhost:5173` |
| `ADMIN_EMAIL` | Email for the seeded development admin (seed only) | `admin@example.com` |
| `ADMIN_PASSWORD` | Password for the seeded development admin (seed only) | Strong local password |

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

| Variable | Description | Example / Default |
| --- | --- | --- |
| `VITE_API_URL` | Base URL for the backend REST API | `http://localhost:5000/api` |

---

## Backend Setup

```bash
cd backend
npm install
npx prisma generate
npm run dev
```

Available backend scripts (`backend/package.json`):

- `npm run dev` — Start development server with `tsx watch src/server.ts`
- `npm run build` — Compile TypeScript to `dist/` (`tsc`)
- `npm start` — Run compiled production server (`node dist/server.js`)
- `npm test` — Run all Vitest suites once (`vitest run`)
- `npm run test:watch` — Run Vitest in watch mode (`vitest`)
- `npm run seed` — Run the idempotent seed script (`tsx scripts/seed.ts`)

---

## Database Migration and Seed Instructions

Ensure PostgreSQL is running and `backend/.env` has a valid `DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.

```bash
cd backend

# Validate Prisma schema
npx prisma validate --config prisma7.config.ts

# Generate Prisma Client into src/generated/prisma
npx prisma generate --config prisma7.config.ts

# Apply existing migrations to PostgreSQL
npx prisma migrate deploy --config prisma7.config.ts

# Seed deterministic future events and the development admin user
npm run seed
```

### What `npm run seed` creates

- Upserts 5 deterministic future events (`EVT-2027-MUSIC-01`, `EVT-2027-THEATER-02`, `EVT-2027-CONFERENCE-03`, `EVT-2027-SPORTS-04`, `EVT-2027-COMEDY-05`) by unique `eventCode`.
- Creates one `ADMIN` user using `ADMIN_EMAIL` and `ADMIN_PASSWORD` only if that email does not already exist (never overwrites an existing user and never prints credentials).

---

## Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Available frontend scripts (`frontend/package.json`):

- `npm run dev` — Start Vite dev server (default `http://localhost:5173`)
- `npm run build` — Build production bundle to `frontend/dist` (`vite build`)
- `npm run lint` — Run ESLint across `frontend/` (`eslint .`)
- `npm run preview` — Preview the production build locally (`vite preview`)

---

## API Endpoint Documentation

All responses use a consistent JSON envelope:

```json
// Success
{ "success": true, "data": ... }

// Error
{ "success": false, "error": { "message": "...", "details": { ... } } }
```

### Health & Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ status: "ok" }` (`200`) |
| `POST` | `/api/auth/register` | Public | Registers a `USER` account (`201`). Always enforces `role: "USER"` and hashes password with bcrypt (10 rounds). |
| `POST` | `/api/auth/login` | Public | Verifies credentials and returns `{ token, user }` (`200`). |
| `GET` | `/api/auth/me` | Bearer JWT | Returns `{ id, role }` extracted from the verified JWT (`200`). |

### Events

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Public | Lists upcoming events (`startsAt > now`) ordered by `startsAt` ascending. |
| `GET` | `/api/events/search` | Public | Filters events using `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` (AND semantics, sorted by `startsAt` ascending). |
| `POST` | `/api/events` | Admin JWT | Creates a new event (`201`). Returns `409` on duplicate `eventCode`. |
| `PUT` | `/api/events/:id` | Admin JWT | Partially updates an event (`200`). Returns `400` on invalid UUID, `404` if missing, `409` on duplicate `eventCode`. |
| `DELETE` | `/api/events/:id` | Admin JWT | Safely deletes an event (`200`). Refuses deletion (`409`) if the event has existing bookings. |
| `POST` | `/api/events/:id/add-seats` | Admin JWT | Adds a positive integer `seats` count (`1..2147483647`) to `availableSeats` (`200`). |

### Bookings

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Bearer JWT | Books `tickets` (positive integer `1..2147483647`) for the authenticated user (`201`). |
| `GET` | `/api/bookings/me` | Bearer JWT | Lists the authenticated user's booking history newest first (`bookedAt` desc) with nested event summary. |
| `POST` | `/api/bookings/:id/cancel` | Bearer JWT | Cancels the booking owner's `CONFIRMED` booking before `startsAt` and restores seats (`200`). |

---

## Architecture and Business Rules

### Layered Backend Architecture

- **Routes** (`src/routes/`): Bind endpoints and apply `authenticate` and `requireAdmin` middleware.
- **Validators** (`src/validators/`): Perform strict input parsing/validation (type checks, `INT4` bounds, decimal formatting, date ranges) before calling services.
- **Controllers** (`src/controllers/`): Thin HTTP adapters that read validated inputs, extract authenticated user identity from `req.user` (never from request body/query), call services, and serialize responses.
- **Services** (`src/services/`): Contain all domain logic, database transactions, and Prisma error mapping (`P2002` → `409`, `P2025` → `404`, `P2003` → `409`, `P2023` → `400`).

### Authentication and Authorisation

- **Password Security:** Passwords are hashed using `bcryptjs` (10 rounds). `passwordHash` is never returned in API responses (`publicUserSelect` omits it).
- **Registration Guard:** Public registration (`/api/auth/register`) strips any client-supplied role and always creates `role: "USER"`. Admin accounts are provisioned solely through the controlled seed script.
- **JWT Verification:** `authenticate` middleware parses the `Authorization: Bearer <token>` header, verifies signature and expiry with `JWT_SECRET`, rejects missing/malformed/expired tokens with `401`, and populates `req.user = { id, role }`.
- **Admin Authorisation:** `requireAdmin` runs after `authenticate` and rejects any non-`ADMIN` identity with `403 Admin access required`.

### Booking Concurrency & Transaction Strategy

1. `bookEvent` executes inside `prisma.$transaction(async (tx) => ...)`.
2. Verifies the event exists (`404` otherwise) and `event.startsAt > now` (`409` if already started).
3. Computes `totalPrice = Decimal(event.ticketPrice).mul(tickets).toFixed(2)` and stores it as a historical snapshot on `Booking` so later price updates never alter past bookings.
4. Executes an atomic conditional update:
   ```ts
   tx.event.updateMany({
     where: { id: eventId, availableSeats: { gte: tickets } },
     data: { availableSeats: { decrement: tickets } },
   });
   ```
   In PostgreSQL `READ COMMITTED`, concurrent updates on the same `Event` row serialize on the row lock and re-evaluate `availableSeats >= tickets`. If `count === 0`, the transaction aborts with `409 Not enough available seats`.
5. Creates the `Booking` inside the same transaction; if booking creation fails, PostgreSQL rolls back the seat decrement automatically.
6. Database-level `CHECK` constraints (`Event_availableSeats_nonneg`, `Event_ticketPrice_positive`, `Booking_tickets_min_one`, `Booking_totalPrice_nonneg`) provide a final defense-in-depth invariant.

### Cancellation and Inventory Restoration

1. `cancelBooking` executes inside `prisma.$transaction(async (tx) => ...)`.
2. Verifies booking exists (`404`), `booking.userId === userId` (`403` for non-owners), `booking.status === "CONFIRMED"` (`409` if already cancelled), and `booking.event.startsAt > now` (`409` if event started).
3. Executes an atomic conditional state transition:
   ```ts
   tx.booking.updateMany({
     where: { id: bookingId, status: "CONFIRMED" },
     data: { status: "CANCELLED" },
   });
   ```
   Only the single transaction that wins the `CONFIRMED -> CANCELLED` transition (`count === 1`) increments `Event.availableSeats` by `booking.tickets`. Any concurrent duplicate cancellation gets `count === 0` and throws `409` without restoring seats a second time.

---

## Testing and Verification

- **Backend automated suite:** Vitest + Supertest (`backend/tests/*.test.ts`) using an in-memory mocked Prisma client (`vi.mock("../src/config/prisma.js")`) with transaction snapshot/rollback and concurrency serialization simulation. See [backend/test-report.txt](backend/test-report.txt) for exact verbatim output (**7 test files, 119 passed, 0 failed, 0 skipped**).
- **Type checking, Prisma validation, lint & builds:** Verified with `npx prisma validate --config prisma7.config.ts`, `npx tsc --noEmit`, `npm run build` in `backend/`, and `npm run lint` + `npm run build` in `frontend/`.

---

## Screenshots

The `screenshots/` directory contains genuine captures from the live running application:

### Event Dashboard Overview & Filters
![Event Dashboard Overview](screenshots/img1.png)

### Upcoming Events Grid
![Upcoming Events Grid](screenshots/img2.png)

### Search and Filters
![Search and Filters](screenshots/img6.png)

### My Bookings
![My Bookings](screenshots/img3.png)

### User Registration
![Registration Page](screenshots/img4.png)

### User Login
![Login Page](screenshots/img5.png)

> Note: Screenshots for the **Booking Modal** dialog and **Admin Dashboard** are not yet present in `screenshots/`.

---

## Known Limitations

- **Mocked Prisma in automated tests:** All backend Vitest suites mock `src/config/prisma.js`. Real PostgreSQL row locking, `CHECK` constraint rejections, and migrations are implemented in code/SQL but were not executed by the automated unit test suite.
- **Unverified live DB-writing E2E test suite:** A read-only probe against local PostgreSQL (`GET /api/health` and `GET /api/events`) succeeded (`5` events), and manual UI usage is evidenced in the captured screenshots (`149 seats left`, `CONFIRMED` booking), while automated live DB-writing integration tests were not run without explicit approval.
- **Client-side hash routing:** The React SPA uses React state synced with `window.location.hash` (`#events`, `#bookings`, `#admin`, `#login`, `#register`) rather than a full router library.
- **No pagination on event/booking lists:** `GET /api/events`, `GET /api/events/search`, and `GET /api/bookings/me` return full result arrays; large datasets would benefit from cursor/offset pagination.
- **Missing screenshots:** Booking Modal and Admin Dashboard screenshots are not yet included in `screenshots/`.

---

## My AI Usage

This project was built across two AI coding sessions as part of the assessment workflow:

1. **Initial Implementation (OpenCode — Levels 1–7 foundation):**
   - Set up the repository structure, PostgreSQL + Prisma 7 schema and migrations (`init`, `add_check_constraints`), idempotent seed script, Express 5 foundation, registration/login/JWT/admin middleware, Level 4–5 event/booking/cancellation services and validators, initial 110 Vitest/Supertest tests, and initial React + Vite + Tailwind frontend pages and components.
   - OpenCode reached its message limit before completing Level 7 verification, Level 8 integration checks, and Level 9 submission deliverables.
2. **Project Handover, Audit & Submission Preparation (Antigravity):**
   - Audited all existing backend, migration, test, and frontend files without overwriting valid work.
   - Hardened `P2023` invalid UUID error handling across event and booking services (`prisma-errors.ts`, `event.service.ts`, `booking.service.ts`), deduplicated `isUniqueConstraintError` in `auth.service.ts`, added PostgreSQL `INT4` bounds (`MAX_PG_INT = 2_147_483_647`) in validators, disabled `x-powered-by` and normalized CORS origin in `app.ts`, and expanded `events.test.ts` and `bookings.test.ts` to 119 tests with deterministic `Date` timers and concurrent `Promise.all` booking/cancellation tests.
   - Improved frontend UX: detailed search/booking/admin error formatting (`formatApiError`), UTC-safe date filter bounds (`toISOString()`), inline delete confirmation and `Add seats` input reset fix in `AdminPage.jsx`, `"Clear filters"` recovery on error in `EventsPage.jsx`, and URL hash navigation sync in `App.jsx`.
   - Verified genuine screenshots in `screenshots/`, regenerated `backend/test-report.txt`, authored root `README.md`, `FINAL_AUDIT_REPORT.md`, `FINAL_SUBMISSION_CHECKLIST.md`, and preserved available AI records in `prompts/` without fabricating missing transcripts or unexecuted results.
