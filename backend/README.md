# Backend — Incubyte Event Ticket Booking System

Node.js + TypeScript + Express + PostgreSQL + Prisma 7 backend.

## Level 2: Database design, integrity, and seed data

### Environment variables

Copy `.env.example` to `.env` and fill in local values. Never commit `.env`.

| Variable         | Purpose                                                        |
| ---------------- | -------------------------------------------------------------- |
| `PORT`           | HTTP port for the Express server (e.g. `5000`)                 |
| `DATABASE_URL`   | PostgreSQL connection string for the `incubyte_db` database    |
| `JWT_SECRET`     | Secret used to sign and verify JWTs                            |
| `JWT_EXPIRES_IN` | Token lifetime understood by `jsonwebtoken` (default `1h`)     |
| `FRONTEND_ORIGIN`| Allowed CORS origin for the frontend (default `http://localhost:5173`) |
| `ADMIN_EMAIL`    | Email for the local development admin (seed only)              |
| `ADMIN_PASSWORD` | Password for the local development admin (seed only)           |

`.env.example` contains placeholders only. Real values stay in your local `.env`.

### Prisma 7 configuration

- Prisma CLI and Client are pinned to the same major/minor (**7.10.1**).
- `prisma/prisma7.config.ts` is the Prisma 7 programmatic config. It loads `.env`
  (via `dotenv/config`) and supplies the datasource URL from `DATABASE_URL`, so
  no credentials live in `schema.prisma`.
- In Prisma 7 a **driver adapter** is required for the JavaScript client to
  connect directly to PostgreSQL. This project uses `@prisma/adapter-pg`.
- The generated client is emitted to `src/generated/prisma` (git-ignored). Import
  it from there rather than `@prisma/client`:

```ts
import "dotenv/config";
import { PrismaClient } from "./generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
```

### Common commands (run from `backend/`)

```bash
# Validate the schema (no database required)
npx prisma validate

# Generate Prisma Client after schema changes
npx prisma generate

# Create + apply a migration in development
npx prisma migrate dev --name <migration_name>

# Apply existing migrations (e.g. in CI/production)
npx prisma migrate deploy

# Seed development data (events + development admin)
npm run seed
```

> Check constraints (`availableSeats >= 0`, `ticketPrice > 0`, `tickets >= 1`,
> `totalPrice >= 0`) are not expressible in the Prisma 7 schema, so they live in
> the custom SQL migration `prisma/migrations/*_add_check_constraints/`.

### Development admin

The admin is created **only** by the controlled seed process — never by public
registration. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then run:

```bash
npm run seed
```

The seed hashes the password with `bcryptjs` before storing it and never logs
credentials. It is idempotent:

- Events use deterministic `eventCode`s and are upserted (no duplicates).
- The admin is created only if the email does not already exist; an existing
  user is never modified (role/password are left untouched).

These are local development credentials only — choose your own strong values.

### Data model notes

- `User`, `Event`, `Booking` use UUID primary keys.
- Money uses PostgreSQL `DECIMAL(10,2)` (not floating point).
- `Booking.totalPrice` stores the actual total **at booking time** and must not
  be recomputed from the current `Event.ticketPrice` when the price changes.
- Enums (`UserRole`, `BookingStatus`) are database-backed PostgreSQL enums.
- Indexes: `Event.startsAt`, `Event.category`, `Booking.userId`,
  `Booking.eventId`. `User.email` and `Event.eventCode` are unique (their unique
  indexes are created by the unique constraints).

## Level 3: Backend foundation and authentication

### API endpoints

| Method | Path                     | Access        | Purpose                                 |
| ------ | ------------------------ | ------------- | --------------------------------------- |
| GET    | `/api/health`            | Public        | Liveness check                          |
| POST   | `/api/auth/register`     | Public        | Create a `USER` account                 |
| POST   | `/api/auth/login`        | Public        | Exchange credentials for a JWT          |
| GET    | `/api/auth/me`           | Authenticated | Return the identity from the token      |
| POST   | `/api/events`            | Admin         | Placeholder — event management later    |
| PUT    | `/api/events/:id`        | Admin         | Placeholder — event management later    |
| DELETE | `/api/events/:id`        | Admin         | Placeholder — event management later    |
| POST   | `/api/events/:id/add-seats` | Admin      | Placeholder — event management later    |

All responses use a consistent shape:

```jsonc
// success
{ "success": true, "data": { } }
// error
{ "success": false, "error": { "message": "…", "details": { } } }
```

### Registration rules

- `name` and `email` are trimmed; the email is lowercased before storage.
- Email must be valid; passwords must be 8–72 characters with at least one
  letter and one digit.
- Passwords are hashed with `bcryptjs` (10 rounds); plaintext is never stored.
- Public registration always assigns `role: "USER"`; any client-supplied role is
  ignored.
- `passwordHash` is never selected into an API response.
- Duplicate emails return `409`, including when two requests race (Prisma
  `P2002` from the unique constraint is translated to the same 409).

### JWT authentication

- **Structure:** a standard `header.payload.signature` JWT signed with
  `HS256`.
- **Claims:** `sub` (user id) and `role` (`USER` | `ADMIN`), plus the standard
  `iat`/`exp` timestamps. No other user data is embedded.
- **Expiry:** taken from `JWT_EXPIRES_IN` (default `1h`), resolved by
  `jsonwebtoken` (e.g. `15m`, `1h`, `7d`).
- **Secret handling:** `JWT_SECRET` is read from the environment only, never
  hardcoded. A missing secret fails on the first signing/verification attempt.
- **Middleware:** `authenticate` reads the `Authorization: Bearer <token>`
  header, verifies the signature and expiry, rejects missing/malformed/invalid/
  expired tokens with `401`, and populates `req.user` with `{ id, role }`. The
  identity is always derived from the verified token, never from the request
  body. TypeScript sees `req.user` through
  `src/types/express.d.ts`.

### Role-based authorization

`requireAdmin` runs **after** `authenticate` and checks `req.user.role`:

- no/invalid token → `401`
- valid token but role `USER` → `403`
- role `ADMIN` → request proceeds

Frontend UI state is never treated as security; the API enforces the role.

