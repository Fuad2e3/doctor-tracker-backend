# Doctor Tracker — Backend API

## Description

Doctor Tracker Backend is a production-ready, RESTful Node.js and Express API powered by TypeScript and MongoDB that secures clinical administrative operations with JWT authentication, Zod schema validation, compound-indexed queries, and single-pass `$facet` aggregation pipelines for real-time healthcare analytics.

---

## Setup Guide

### Prerequisites
- **Node.js** `v20+` (verified on `v24.19.0`)
- **npm** `v10+`
- **MongoDB** `v6+` or `v7+` (local/VPS MongoDB instance or MongoDB Atlas URI)

### 1. Local Installation

```bash
git clone <your-backend-repo-url>
cd doctor-tracker-backend
npm install
```

Copy `.env.example` to `.env` and configure your environment variables:

```bash
cp .env.example .env
```

See [`.env.example`](.env.example) for all required environment variables:
- `PORT` — API server port (default `5000`)
- `NODE_ENV` — `development` | `production` | `test`
- `MONGODB_URI` — MongoDB connection string (e.g. `mongodb://127.0.0.1:27017/doctor_tracker`)
- `USE_MEMORY_DB` — Set `true` only for zero-config local preview without `mongod` installed
- `JWT_SECRET` — Strong secret string (`32+` characters in production)
- `JWT_EXPIRES_IN` — Token lifetime (default `7d`)
- `CORS_ORIGIN` — Allowed frontend origins (comma-separated, e.g. `http://localhost:3000`)

### 2. Seed Initial Data

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your `.env` (see [`.env.example`](.env.example)), then run the seed script to create your admin account along with 24 doctors and 140 patients:

```bash
npm run seed
```

> You can also create an admin account directly from the `/login` page (**Register**) without setting seed credentials in `.env`.

### 3. Run Locally

```bash
# Development (hot reload)
npm run dev

# Build & Production Start
npm run build
npm start

# Run Automated Integration Tests (Vitest + Supertest + MongoDB Memory Server)
npm test
```

### 4. VPS Deployment (PM2 + MongoDB + Nginx/Caddy)

1. Provision MongoDB locally on the VPS (bound strictly to `127.0.0.1:27017`) or run `docker compose up -d` using [`docker-compose.yml`](docker-compose.yml).
2. Build and launch via PM2 using [`ecosystem.config.cjs`](ecosystem.config.cjs):
   ```bash
   npm ci
   npm run build
   npm run seed
   pm2 start ecosystem.config.cjs
   pm2 save
   ```
3. Configure HTTPS reverse proxy using [`deploy/Caddyfile`](deploy/Caddyfile) or [`deploy/nginx-doctor-tracker.conf`](deploy/nginx-doctor-tracker.conf).

---

## System Architecture

```mermaid
flowchart LR
    Client["Next.js Frontend"] -- "HTTPS REST + Bearer JWT" --> Security["Helmet + CORS + Rate Limiter + Cookie Parser"]
    Security --> Router["Express API v1 Router (/api/v1)"]
    Router --> AuthMW["JWT Auth Guard & Zod Request Validator"]
    AuthMW --> Services["Domain Services (Auth, Doctors, Patients, Analytics)"]
    Services --> Mongo[("MongoDB (Indexed Collections: users, doctors, patients)")]
```

### Core REST Endpoints (`/api/v1`)

| Resource | Method & Path | Purpose |
| :--- | :--- | :--- |
| Health | `GET /health` | Server & database connectivity check |
| Auth | `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout` | JWT authentication & session inspection |
| Doctors | `GET /doctors`, `GET /doctors/meta`, `POST /doctors`, `GET/PATCH/DELETE /doctors/:id` | Indexed search, date/spec/hospital filtering, pagination & `$lookup` patient counts |
| Doctor Patients | `GET /doctors/:id/patients`, `POST /doctors/:id/patients`, `DELETE /doctors/:id/patients/:patientId` | Manage patients assigned to a specific doctor |
| Patients | `GET /patients`, `POST /patients`, `GET/PATCH/DELETE /patients/:id` | Dedicated patient management with condition, doctor, gender & date filters |
| Analytics | `GET /dashboard/analytics?range=7d\|30d\|90d\|1y\|all` | Single-pass `$facet` dashboard metrics & time-series trends |

---

## Technical Decisions

### 1. MongoDB Compound Indexing & Single-Pass `$facet` Analytics
Instead of firing separate sequential `countDocuments`, `group`, and per-doctor `find` queries (which creates N+1 round-trips as data grows), the Doctors list and Dashboard Analytics endpoints leverage MongoDB aggregation `$facet` pipelines paired with compound indexes (`{ doctorId: 1, createdAt: -1 }`, `{ condition: 1, createdAt: -1 }`, `{ specialization: 1, createdAt: -1 }`, and `{ visitDate: -1 }`). For paginated doctor listings, sorting and `$skip`/`$limit` run *before* the `$lookup` patient-count join so MongoDB joins only the current page's documents.

### 2. Layered Express Architecture with Zod Validation & Serverless-Safe Connection Caching
All route handlers delegate validation to a declarative Zod middleware (`validate({ body, query, params })`) and business logic to pure service functions, while Mongoose errors (`CastError`, `ValidationError`, duplicate key `11000`) are normalized in a single centralized error middleware. Additionally, `src/config/db.ts` caches the active Mongoose connection across invocations and separates `src/app.ts` from `src/server.ts`, allowing identical execution on a traditional VPS (`PM2`/`Docker`), local development, and serverless environments (`api/index.ts`).

---

## Visual Evidence

The backend powers the Next.js Admin Portal across Desktop and Mobile viewports:

### Desktop Views (`1440×900`)
- **Dashboard Analytics:** ![Dashboard Desktop](docs/screenshots/dashboard-desktop.png)
- **Doctors Management & Assigned Patients Drawer:** ![Doctors Drawer Desktop](docs/screenshots/doctors-drawer-desktop.png)
- **Dedicated Patients Management (Dark Mode):** ![Patients Desktop Dark](docs/screenshots/patients-desktop-dark.png)

### Mobile Views (`390×844`)
- **Mobile Dashboard & Doctors Cards:**
  ![Dashboard Mobile](docs/screenshots/dashboard-mobile.png)
  ![Doctors Mobile](docs/screenshots/doctors-mobile.png)
