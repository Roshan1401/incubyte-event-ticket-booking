# Backend — Incubyte Event Ticket Booking System

Node.js + TypeScript + Express + PostgreSQL + Prisma 7 backend.

## Level 2: Database design, integrity, and seed data

### Environment variables

Copy `.env.example` to `.env` and fill in local values. Never commit `.env`.

| Variable         | Purpose                                                        |
| ---------------- | -------------------------------------------------------------- |
| `PORT`           | HTTP port for the Express server (e.g. `5000`)                 |
| `DATABASE_URL`   | PostgreSQL connection string for the `incubyte_db` database    |
| `JWT_SECRET`     | Secret used to sign JWTs                                       |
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
