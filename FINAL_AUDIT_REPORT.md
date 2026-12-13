# FINAL AUDIT REPORT — Incubyte Event Ticket Booking System

**Audit Date:** 2026-12-13  
**Auditor Role:** Senior QA Engineer, Full-Stack Developer, Security Reviewer & Assessment Evaluator  
**Repository:** `c:\Users\roshan\coding\incubyte-assignment` (`main` branch)

---

### A. Overall Status

**Status: `PARTIAL` — Code, Builds, Mocked Tests & 6 Core Screenshots Ready; 2 Screenshots Missing & Live DB-Writing Tests Not Executed**

- **Codebase Quality & Core Engineering:** Strong. Backend APIs, transactional booking/cancellation concurrency guards, database schema/check constraints, TypeScript types, React/Vite UI, ESLint, and 119 mocked-Prisma Vitest/Supertest tests all pass after final edits.
- **Screenshots & Remaining Gaps:**
  1. **Screenshots (`screenshots/`):** 6 genuine screenshots are now present (`img1.png` Event Dashboard overview, `img2.png` Upcoming Events grid, `img3.png` My Bookings, `img4.png` Registration, `img5.png` Login, `img6.png` Search & Filters). **2 screens remain missing:** Booking Modal dialog and Admin Dashboard.
  2. **Live Database-Writing E2E Verification (Level 8):** Automated DB-writing tests remain `NOT VERIFIED` (requires explicit DB-write approval). Read-only `GET /api/health` and `GET /api/events` succeeded (`5` events), and manual UI booking is visible in the user's screenshots (`149 seats left`, `CONFIRMED` booking).

---

### B. Full Project & Endpoint Audit

#### 1. Backend API Verification

| Endpoint | Method | Auth / Role | Validation | Service & Prisma Behaviour | Status |
| --- | --- | --- | --- | --- | --- |
| `/api/health` | `GET` | Public | N/A | Returns `{ status: "ok" }` (`200`) | **PASS** (mocked & live probe) |
| `/api/auth/register` | `POST` | Public | Trims `name`, trims/lowercases `email`, enforces 8–72 char password with letter+digit | `bcrypt` hash (10 rounds), always forces `role: "USER"`, handles `P2002` race (`409`), excludes `passwordHash` | **PASS** (mocked Prisma) |
| `/api/auth/login` | `POST` | Public | Validates `email` & non-empty `password` | Generic `401` on unknown email or wrong password; signs HS256 JWT (`sub`, `role`, `iat`, `exp`) | **PASS** (mocked Prisma) |
| `/api/auth/me` | `GET` | Bearer JWT | Verified via `authenticate` | Returns `{ id, role }` from verified token | **PASS** (mocked Prisma) |
| `/api/events` | `POST` | `authenticate` + `requireAdmin` | `eventCode`, `name`, `venue`, `category`, ISO date, positive 2-decimal `ticketPrice`, `0..2147483647` `availableSeats` | Creates event (`201`), maps `P2002` to `409` | **PASS** (mocked Prisma) |
| `/api/events` | `GET` | Public | N/A | Lists `startsAt > now` ordered by `startsAt` ascending | **PASS** (mocked & live read-only probe) |
| `/api/events/search` | `GET` | Public | Validates `name`, `venue`, `category`, `from <= to`, `0 <= minPrice <= maxPrice` | Case-insensitive Prisma filters combined with AND semantics, `startsAt` ascending | **PASS** (mocked Prisma) |
| `/api/events/:id` | `PUT` | `authenticate` + `requireAdmin` | Partial fields validated; rejects empty body (`400`) | Maps `P2025` → `404`, `P2002` → `409`, `P2023` → `400` | **PASS** (mocked Prisma) |
| `/api/events/:id` | `DELETE` | `authenticate` + `requireAdmin` | Param guard | Rejects missing (`404`), rejects events with bookings (`409`), catches `P2003` race & `P2023` (`400`) | **PASS** (mocked Prisma) |
| `/api/events/:id/add-seats` | `POST` | `authenticate` + `requireAdmin` | Positive integer `1..2147483647` | Atomic `{ increment: seats }`, maps `P2025` → `404`, `P2023` → `400` | **PASS** (mocked Prisma) |
| `/api/events/:id/book` | `POST` | `authenticate` | Positive integer `1..2147483647` | Transactional booking + conditional seat decrement + price snapshot | **PASS** (mocked Prisma) |
| `/api/bookings/me` | `GET` | `authenticate` | Uses `req.user.id` only | Filters by `userId`, includes `event`, sorts `bookedAt` desc | **PASS** (mocked Prisma) |
| `/api/bookings/:id/cancel` | `POST` | `authenticate` | Param guard | Transactional ownership check (`403`), past-event guard (`409`), atomic `CONFIRMED -> CANCELLED` flip + seat restore | **PASS** (mocked Prisma) |

#### 2. Critical Booking & Cancellation Concurrency Review

Inspected [booking.service.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/services/booking.service.ts) and [20261213133000_add_check_constraints/migration.sql](file:///c:/Users/roshan/coding/incubyte-assignment/backend/prisma/migrations/20261213133000_add_check_constraints/migration.sql):
- **Not a naive read-then-update:** Booking uses an atomic conditional update inside `prisma.$transaction`:
  `tx.event.updateMany({ where: { id: eventId, availableSeats: { gte: tickets } }, data: { availableSeats: { decrement: tickets } } })`.
  In PostgreSQL `READ COMMITTED`, concurrent writes lock the `Event` row and re-evaluate `availableSeats >= tickets` after the prior transaction commits; losing transactions receive `count === 0` and throw `409 Not enough available seats`.
- **Historical price integrity:** `totalPrice` is computed via `new Prisma.Decimal(event.ticketPrice).mul(tickets).toFixed(2)` and stored on `Booking`.
- **Rollback safety:** If `tx.booking.create` throws, `$transaction` rolls back the seat decrement.
- **Database defense-in-depth:** PostgreSQL `CHECK` constraints enforce `"availableSeats" >= 0`, `"ticketPrice" > 0`, `"tickets" >= 1`, and `"totalPrice" >= 0`.
- **Single-restore cancellation:** `tx.booking.updateMany({ where: { id: bookingId, status: "CONFIRMED" }, data: { status: "CANCELLED" } })` ensures only the winning transaction (`count === 1`) increments `Event.availableSeats`.
- **Caveat:** Real PostgreSQL row locking and `CHECK` constraint failures are **NOT VERIFIED** in automated tests because all 7 Vitest suites mock `src/config/prisma.js`.

---

### C. Security Audit Findings

- **Password Handling:** `bcryptjs` (10 rounds) in [auth.service.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/services/auth.service.ts); `publicUserSelect` excludes `passwordHash`. Public registration hardcodes `role: "USER"`. **PASS**
- **JWT Auth & Role Protection:** Secret and expiry read exclusively from `process.env.JWT_SECRET` / `JWT_EXPIRES_IN`. `authenticate` verifies signature & expiry (`401`); `requireAdmin` enforces `req.user.role === "ADMIN"` (`403`) on all 4 admin event endpoints. **PASS**
- **IDOR / Ownership Protection:** `bookEvent`, `listUserBookings`, and `cancelBooking` all derive `userId` strictly from `req.user.id` (verified JWT) and reject non-owner cancellation with `403`. **PASS**
- **SQL Injection / Queries:** All database access uses parameterized Prisma ORM queries (`mode: "insensitive"` without raw SQL string concatenation). **PASS**
- **Headers, CORS & Error Leakage:** `app.disable("x-powered-by")` added in [app.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/app.ts); CORS origin normalized; [error.middleware.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/middleware/error.middleware.ts) returns generic `500 Internal server error` for unexpected errors without exposing stack traces or credentials. **PASS**
- **Secrets & `.env` Safety:** `git check-ignore` confirmed `backend/.env` and `frontend/.env` are ignored; `git ls-files` confirmed neither `.env` nor `node_modules/` is tracked. Frontend uses only `VITE_API_URL`. **PASS**

---

### D. Defects Found and Fixed During This Audit

1. **P1 — PostgreSQL `INT4` integer overflow (`500` risk):** `availableSeats`, `add-seats`, and `tickets` validators accepted arbitrary JS integers > `2,147,483,647`. Added `MAX_PG_INT = 2_147_483_647` bounds in [event.validator.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/validators/event.validator.ts) and [booking.validator.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/validators/booking.validator.ts), plus 3 new test cases.
2. **P1 — Invalid UUID path parameter (`P2023` -> `500` risk, fixed in handover):** Mapped `P2023` via `isInvalidIdError` in [prisma-errors.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/utils/prisma-errors.ts), [event.service.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/services/event.service.ts), and [booking.service.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/services/booking.service.ts) to return `400`.
3. **P1 — Admin `Add seats` input reset bug & stale error banner:** Fixed [AdminPage.jsx](file:///c:/Users/roshan/coding/incubyte-assignment/frontend/src/pages/AdminPage.jsx) so `handleCreate`/`handleUpdate` clear stale page-level `error`, and `handleAddSeats` resets `seatDrafts[event.id]` to `"10"` instead of `""` (which caused repeated clicks to fail validation).
4. **P1 — Error detail visibility & filter recovery:** Used `formatApiError` consistently across [EventsPage.jsx](file:///c:/Users/roshan/coding/incubyte-assignment/frontend/src/pages/EventsPage.jsx), [BookingsPage.jsx](file:///c:/Users/roshan/coding/incubyte-assignment/frontend/src/pages/BookingsPage.jsx), and [BookingModal.jsx](file:///c:/Users/roshan/coding/incubyte-assignment/frontend/src/components/BookingModal.jsx), and added a `"Clear filters"` recovery button on filter error in [EventsPage.jsx](file:///c:/Users/roshan/coding/incubyte-assignment/frontend/src/pages/EventsPage.jsx).
5. **P2 — Hardening & Docs:** Added `app.disable("x-powered-by")` and trailing-slash CORS normalization in [app.ts](file:///c:/Users/roshan/coding/incubyte-assignment/backend/src/app.ts), and corrected `prisma7.config.ts` path reference in [backend/README.md](file:///c:/Users/roshan/coding/incubyte-assignment/backend/README.md).
6. **Non-blocking observation:** Leftover Vite template file [frontend/src/App.css](file:///c:/Users/roshan/coding/incubyte-assignment/frontend/src/App.css) is unused (not imported anywhere); left untouched as harmless.

---

### E. Checks Actually Executed After Final Edits

| Check | Command | Scope / Type | Result |
| --- | --- | --- | --- |
| Prisma Schema Validation | `npx prisma validate --config prisma7.config.ts` | Schema syntax & config | **PASS** (exit `0`) |
| Backend TypeScript Check | `npx tsc --noEmit` | Full `backend/src` type-check | **PASS** (exit `0`) |
| Backend Production Build | `npm run build` | `tsc` emit to `backend/dist` | **PASS** (exit `0`) |
| Backend Automated Tests | `npx vitest run --reporter=verbose --silent` | 7 suites, **Mocked Prisma** + Supertest | **PASS** — **119 passed, 0 failed, 0 skipped** (`4.24s`) |
| Frontend ESLint | `npm run lint` | `eslint .` across `frontend/` | **PASS** (exit `0`) |
| Frontend Production Build | `npm run build` | `vite build` (31 modules) | **PASS** (exit `0`, `668ms`) |
| Live API Read-Only Probe | `GET /api/health` & `GET /api/events` against `node dist/server.js` | Real Express + PostgreSQL (read-only) | **PASS** (`status: "ok"`, `5` seeded events returned) |
| Live DB-Writing Integration Tests | — | Register, book, cancel, admin mutations against PostgreSQL | **NOT VERIFIED** (requires DB-write approval) |
| Browser E2E & Responsive UI | — | Chrome DevTools automation across desktop/tablet/mobile | **NOT VERIFIED** (Chrome remote debugging unavailable) |

---

### F. Submission Deliverables Status

- **Root `README.md`:** **PASS** — Covers overview, stack, architecture, setup, `.env` docs, migration/seed steps, API docs, concurrency/cancellation rules, known limitations, screenshot status, and `## My AI Usage`.
- **AI History (`prompts/`):** **PASS** — [prompts/README.md](file:///c:/Users/roshan/coding/incubyte-assignment/prompts/README.md), [prompts/opencode-session-history.md](file:///c:/Users/roshan/coding/incubyte-assignment/prompts/opencode-session-history.md), and [prompts/antigravity-handover-prompt.md](file:///c:/Users/roshan/coding/incubyte-assignment/prompts/antigravity-handover-prompt.md) preserve available authentic records without fabricating missing OpenCode chat logs.
- **Test Report (`backend/test-report.txt`):** **PASS** — Regenerated verbatim from the 119-test verbose Vitest run, clearly stating mocked-Prisma scope and limitations.
- **Screenshots (`screenshots/`):** **PARTIAL** — 6 genuine screenshots added (`img1.png`–`img6.png` covering Event Dashboard, Search & Filters, My Bookings, Registration, and Login); Booking Modal and Admin Dashboard screenshots remain missing.
- **Git Readiness:** **PASS (Pre-commit check)** — `.env` and `node_modules` are ignored, and no secrets are tracked or staged.

---

### G. Action Checklist to Reach 100% Submission Readiness

1. *(Optional)* Add the remaining 2 screenshots (Booking Modal interaction and Admin Dashboard) to `screenshots/` and link them in `README.md`.
2. *(Optional / requires your approval)* Run a live DB-writing E2E verification script against local PostgreSQL (`incubyte_db`).
3. Verify the pushed public GitHub repository and send your assessment submission manually once ready.
