# EN2H Booking Platform API

A production-quality REST API for managing bookable **services** and **customer bookings**, built for the EN2H Software Engineer Intern (NestJS) technical assignment.

Built with **NestJS 11 + TypeScript + PostgreSQL + TypeORM**, with JWT authentication, Swagger docs, Docker support, and a full unit + e2e test suite.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [Installation Steps](#installation-steps)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [Running Migrations](#running-migrations)
- [API Documentation](#api-documentation)
- [Running Tests](#running-tests)
- [Business Rules Implemented](#business-rules-implemented)
- [Project Structure](#project-structure)
- [Assumptions Made](#assumptions-made)
- [Future Improvements](#future-improvements)

---

## Project Overview

The API lets a business:

1. **Authenticate staff** via JWT (register/login/refresh/logout).
2. **Manage a catalog of services** they offer (title, description, duration, price, active status).
3. **Accept and manage customer bookings** against those services — with duplicate-slot prevention, past-date rejection, and full status lifecycle management (`PENDING → CONFIRMED → COMPLETED`, or `→ CANCELLED`).

Customers can browse services and create a booking **without an account** — staff authenticate to manage the service catalog and the bookings pipeline.

## Tech Stack

| Concern              | Choice                                   |
|-----------------------|-------------------------------------------|
| Framework              | NestJS 11 (TypeScript)                   |
| Database                | PostgreSQL 16                            |
| ORM                       | TypeORM (migration-based, no auto-sync in prod) |
| Auth                       | JWT (access + refresh tokens), Passport, bcrypt |
| Validation                | class-validator / class-transformer      |
| API Docs                  | Swagger (OpenAPI 3) + generated Postman collection |
| Rate limiting              | @nestjs/throttler                        |
| Health checks              | @nestjs/terminus                         |
| Testing                    | Jest (unit) + Supertest (e2e)            |
| Containerization            | Docker + Docker Compose                  |

## Installation Steps

**Prerequisites:** Node.js 20+, npm, PostgreSQL 16 (or Docker).

```bash
git clone <your-repo-url>
cd en2h-booking-api
npm install
cp .env.example .env   # then edit the values described below
```

## Environment Variables

All variables are documented in [`.env.example`](./.env.example). Copy it to `.env` and fill in real values before running the app.

| Variable | Description | Default |
|---|---|---|
| `NODE_ENV` | `development` \| `production` \| `test` | `development` |
| `PORT` | Port the HTTP server listens on | `3000` |
| `API_PREFIX` | Global route prefix | `api/v1` |
| `DB_HOST` / `DB_PORT` | PostgreSQL host/port | `localhost` / `5432` |
| `DB_USERNAME` / `DB_PASSWORD` / `DB_NAME` | PostgreSQL credentials | `postgres` / `postgres` / `en2h_booking_db` |
| `DB_SYNCHRONIZE` | Auto-sync schema (dev convenience only — **never** in prod) | `false` |
| `JWT_ACCESS_SECRET` / `JWT_ACCESS_EXPIRES_IN` | Access token signing secret + TTL | — / `15m` |
| `JWT_REFRESH_SECRET` / `JWT_REFRESH_EXPIRES_IN` | Refresh token signing secret + TTL | — / `7d` |
| `THROTTLE_TTL` / `THROTTLE_LIMIT` | Rate-limit window (s) and request cap | `60` / `100` |

The app **fails fast on boot** (see `src/config/env.validation.ts`) if a required variable is missing or malformed, rather than surfacing confusing runtime errors later.

## Database Setup

### Option A — Local PostgreSQL

```bash
createdb en2h_booking_db
# update DB_* values in .env to match your local Postgres credentials
npm run migration:run
```

### Option B — Docker (recommended, zero local setup)

```bash
docker compose up -d postgres
npm run migration:run     # run once against the containerized DB
```

## Running the Application

```bash
# development (watch mode)
npm run start:dev

# production build
npm run build
npm run start:prod
```

Or fully containerized:

```bash
docker compose up --build
# then, in another shell, run migrations against the running container's DB:
npm run migration:run
```

The API will be available at `http://localhost:3000/api/v1`.

Optionally seed demo data (an admin user + 3 sample services) for quick manual testing:

```bash
npm run seed
# -> admin@entwoh.com / Admin@123
```

## Running Migrations

Migrations are the source of truth for schema changes — `synchronize` is **off** by default, including in this repo's default `.env.example`.

```bash
npm run migration:run              # apply all pending migrations
npm run migration:revert           # roll back the last migration
npm run migration:generate -- src/database/migrations/SomeChange   # generate a new one from entity changes
```

The initial schema migration lives at `src/database/migrations/*-InitSchema.ts` and was generated from, and verified against, a real PostgreSQL 16 instance (created tables, verified `migration:run` + `migration:revert` both apply and roll back cleanly).

## API Documentation

- **Swagger UI (interactive):** `http://localhost:3000/docs` once the app is running. Includes a "Bearer" auth button — paste in an access token to test protected routes directly from the browser.
- **Raw OpenAPI JSON:** `http://localhost:3000/docs-json`, also exported at [`docs/openapi.json`](./docs/openapi.json).
- **Postman collection:** [`docs/postman_collection.json`](./docs/postman_collection.json) — generated directly from the OpenAPI spec, import it into Postman and set a `baseUrl` variable to `http://localhost:3000/api/v1`.

### Endpoint summary

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Create a staff account |
| POST | `/auth/login` | Public | Log in, receive access + refresh tokens |
| POST | `/auth/refresh` | Public (valid refresh token) | Exchange a refresh token for a new pair |
| POST | `/auth/logout` | 🔒 | Invalidate the stored refresh token |
| POST | `/services` | 🔒 | Create a service |
| GET | `/services` | Public | List services (paginated, filter by `isActive`) |
| GET | `/services/:id` | Public | Get a single service |
| PATCH | `/services/:id` | 🔒 | Update a service |
| DELETE | `/services/:id` | 🔒 | Delete a service |
| POST | `/bookings` | Public | Create a booking |
| GET | `/bookings` | 🔒 | List bookings (paginated, search, filter by status/service) |
| GET | `/bookings/:id` | 🔒 | Get a single booking |
| PATCH | `/bookings/:id/status` | 🔒 | Update booking status |
| PATCH | `/bookings/:id/cancel` | 🔒 | Cancel a booking |
| GET | `/health` | Public | Liveness + DB connectivity check |

All responses use a consistent envelope: `{ success, statusCode, data }` on success, `{ success: false, statusCode, message, error, path, timestamp }` on error.

## Running Tests

```bash
npm run test            # unit tests (Jest) — 20 tests across auth/services/bookings
npm run test:cov        # unit tests with coverage report
npm run test:e2e        # end-to-end tests (Supertest) against a real Postgres DB — 8 tests
```

Unit tests mock the TypeORM repositories and focus on business logic (duplicate-booking rejection, past-date rejection, the cancelled→completed guard, inactive-service rejection, auth flows). The e2e suite spins up the whole Nest app and drives it through HTTP: register → create service → create booking → duplicate/past-date rejection.

## Business Rules Implemented

| Rule | Where |
|---|---|
| A booking must belong to an existing service | `BookingsService.create` → 404 if missing |
| Booking dates cannot be in the past | Custom `@IsNotPastDate()` validator on `CreateBookingDto.bookingDate` |
| Cancelled bookings cannot be marked as completed | `BookingsService.updateStatus` → 400 |
| Only authenticated users can manage services | `JwtAuthGuard` on create/update/delete in `ServicesController` |
| Customers can create bookings without authentication | `POST /bookings` has no guard |
| Prevent duplicate bookings for the same service, date, and time *(bonus)* | Checked in `BookingsService.create`, **and** enforced at the database level with a partial unique index (`service_id, booking_date, booking_time WHERE status <> 'CANCELLED'`) so it holds even under concurrent requests |

## Project Structure

```
src/
├── common/                 # cross-cutting concerns shared by every module
│   ├── dto/                 # PaginationQueryDto, PaginatedResponseDto
│   ├── filters/              # GlobalExceptionFilter -> consistent error shape
│   └── interceptors/         # TransformInterceptor -> consistent success envelope
├── config/                 # typed configuration, env validation, TypeORM data source
├── database/
│   ├── migrations/           # versioned schema changes (source of truth)
│   └── seeds/                 # optional demo-data seed script
├── modules/
│   ├── auth/                 # register/login/refresh/logout, JWT strategy & guard
│   ├── services/               # service catalog CRUD
│   ├── bookings/                # booking lifecycle + all business rules
│   └── health/                   # /health liveness + DB check
├── app.module.ts
└── main.ts                    # global pipes/filters/interceptors, Swagger, Helmet
test/
└── booking-flow.e2e-spec.ts   # full auth -> service -> booking e2e flow
docs/
├── openapi.json                # exported OpenAPI 3 spec
└── postman_collection.json     # ready-to-import Postman collection
```

Each feature module follows the same shape: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`, `entities/` — standard NestJS convention, so any of the three modules can be read in isolation.

## Assumptions Made

Since a few details were left to engineering judgment, here's what I assumed and why:

- **`BookingStatus.COMPLETED`:** the spec's business rule *"Cancelled bookings cannot be marked as completed"* implies a `COMPLETED` status, but the documented enum only listed `PENDING / CONFIRMED / CANCELLED`. I added `COMPLETED` to give the lifecycle a real terminal "fulfilled" state and make that rule meaningfully enforceable — otherwise it would be dead code.
- **Read endpoints on `Services` are public, writes are protected.** The spec says "only authenticated users can manage services" — I read "manage" as create/update/delete, and kept listing/viewing public since customers need to browse the catalog before booking (which is itself explicitly public).
- **`Bookings` list/detail/status-update/cancel are staff-only**, while creation is public — this mirrors the explicit "customers can create bookings without authentication" rule; nothing in the spec suggested customers should be able to list all bookings.
- **Duplicate-booking prevention excludes cancelled bookings** — a cancelled slot should be re-bookable, otherwise a single cancellation would permanently block that time slot.
- **PostgreSQL was chosen** (the assignment's preferred option over SQLite) for realistic constraint/index behavior (e.g., the partial unique index used for duplicate prevention) and because it's the closer match to a production deployment.
- **Refresh tokens are stored hashed** (bcrypt) per-user and invalidated on logout, rather than using a stateless-only refresh flow, so a compromised refresh token can be revoked.

## Future Improvements

Given more time, I'd add:

- Role-based access control (e.g., `ADMIN` vs `STAFF`) instead of a single authenticated-user tier.
- Idempotency keys on `POST /bookings` to make client retries fully safe.
- A notification hook (email/SMS) on booking status changes.
- Soft deletes for services (so historical bookings keep a readable service reference after a service is "deleted").
- CI pipeline (GitHub Actions) running lint + unit + e2e tests against a service-container Postgres on every PR.
