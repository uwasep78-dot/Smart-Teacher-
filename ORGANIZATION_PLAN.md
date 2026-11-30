# Organization Plan

**Smart Teacher Attendance Management System**

> Repository layout, coding conventions, API standards, Git workflow, and release practices for the full-stack attendance system.

---

## Table of Contents

- [Repository Structure](#repository-structure)
- [Backend Organization](#backend-organization)
- [Frontend Organization](#frontend-organization)
- [Naming Conventions](#naming-conventions)
- [API Conventions](#api-conventions)
- [Git Workflow](#git-workflow)
- [Coding Standards](#coding-standards)
- [Testing Strategy](#testing-strategy)
- [Environment & Configuration](#environment--configuration)
- [Error Handling & Logging](#error-handling--logging)
- [Documentation](#documentation)
- [CI/CD & Deployment](#cicd--deployment)

---

<a id="repository-structure"></a>

## Repository Structure

```
smart-teacher-attendance/
├── backend/                   # Node.js + Express API
│   ├── config/                # DB connection, env-backed config
│   ├── controllers/           # Request handlers (thin, delegate to services)
│   ├── middleware/            # auth, validation, rate limiting, audit logging
│   ├── models/                # Mongoose schemas + indexes
│   ├── routes/                # Express route definitions
│   ├── services/              # Business logic (reserved — future home)
│   ├── utils/                 # Pure helpers (attendance calc, notifications)
│   ├── scripts/               # Seed, migrations, one-off ops
│   ├── server.js              # App entry
│   ├── demo-server.js         # Offline demo mode
│   ├── .env / .env.example    # Environment variables
│   └── package.json
├── frontend/                  # React 18 + Tailwind SPA
│   ├── public/
│   ├── src/
│   │   ├── App.js             # Route registry + guards
│   │   ├── index.js           # ReactDOM root + providers
│   │   ├── index.css          # Tailwind directives + component layer
│   │   ├── components/        # Shared UI components
│   │   ├── context/           # React Context providers (Auth, Install)
│   │   ├── hooks/             # Custom hooks (reserved)
│   │   ├── layouts/           # Layout shells
│   │   ├── pages/             # Route pages (+ auth/ subfolder)
│   │   ├── routes/            # Route configs (reserved)
│   │   └── services/          # API client modules
│   ├── tailwind.config.js     # Design tokens
│   ├── postcss.config.js
│   ├── .env / .env.example
│   └── package.json
├── .env.example               # Root example
├── .gitignore
├── README.md
├── DESIGN_SYSTEM.md           # Visual design system
└── ORGANIZATION_PLAN.md       # This document
```

> **Rule:** Keep backend and frontend as separate deployable packages under one repo. Do not introduce a top-level `packages/` folder until a genuine cross-package need arises.

---

<a id="backend-organization"></a>

## Backend Organization

### Directory Responsibilities

| Directory | Contents |
|-----------|----------|
| `config/` | `db.js` (Mongoose connection). Add `config/env.js` for validated env loading if needed. |
| `controllers/` | One file per resource (`authController.js`, `teacherController.js`, …). Thin layer: validate input, call model/service, return JSON. No business logic. |
| `middleware/` | Cross-cutting concerns: `auth.js`, `validation.js`, `rateLimiter.js`, `auditLog.js`. |
| `models/` | Mongoose schemas + static indexes. `models/index.js` re-exports all models. |
| `routes/` | One file per resource, mounts controllers, applies middleware. Prefix all routes with `/api`. |
| `services/` | Reserved for business logic (QR token generation, email/SMS, reports, Socket.IO broadcasting). Move logic out of controllers here as it grows. |
| `utils/` | Pure helpers (`utils/attendance.js` status calculation, `utils/notify.js`). |
| `scripts/` | Seed (`seed.js`), migrations, admin one-offs. Not part of the running app. |

### Controller Conventions

- **Named exports:** `exports.create = async (req, res) => { … }`
- **Response shape (all endpoints):**

```json
{
  "success": true,
  "message": "Human readable outcome",
  "data": { … } | [ … ] | null,
  "meta": { "page": 1, "limit": 20, "total": 100 }
}
```

`meta` appears only on list responses.

- **Errors:** always `{ success: false, message: "…" }` with appropriate HTTP status.
- **Audit logging:** every mutating endpoint writes an `AuditLog` entry (user, action, resource, resourceId, ipAddress, userAgent).
- **Secrets:** never log tokens, passwords, or secrets.

### Route Conventions

- **Resource routes:** `GET /api/:resource`, `GET /api/:resource/:id`, `POST /api/:resource`, `PUT /api/:resource/:id`, `DELETE /api/:resource/:id`
- **Custom actions:** sub-routes such as `PUT /api/teachers/:id/approve`, `POST /api/sessions/start`
- **Auth:** `authenticate` on all routes except public auth and optional endpoints; `authorize('admin', …)` for role-gated routes
- **Rate limiting:** apply `rateLimiter.js` on auth endpoints

### Model Conventions

- Schema fields: `required`, `trim`, `maxlength`, `match`, `enum`, `default`, `unique`, `index`
- Timestamps: `{ timestamps: true }` on all entity models
- Indexes declared explicitly at schema level (`schema.index({ department: 1 })`)
- Password hashing in model `pre('save')` hook (`bcryptjs`, 12 rounds); `comparePassword` instance method
- `toJSON` strips `password` and `refreshToken`

---

<a id="frontend-organization"></a>

## Frontend Organization

### Directory Responsibilities

| Directory | Contents |
|-----------|----------|
| `App.js` | Route registry, `ProtectedRoute` / `PublicRoute` guards, `InstallationGate` |
| `index.js` | `ReactDOM.render` wrapped in `AuthProvider` |
| `index.css` | Tailwind layers + shared component CSS (`.btn`, `.card`, `.table`, …) |
| `components/` | Shared UI components (`InstallApp`, `LiveQrPanel`, `PushNotifications`) |
| `context/` | React Context providers (`AuthContext`, `InstallContext`) |
| `hooks/` | Custom hooks (reserved — `useTeachers.js`, `useAttendance.js`, …) |
| `layouts/` | Shell components (`Layout.js` with sidebar, header, user menu) |
| `pages/` | Route pages; `pages/auth/` holds login / password-reset pages |
| `routes/` | Route configs (reserved — extract route metadata here as the app grows) |
| `services/` | Axios instance + API resource modules (`api.js`); `geo.js`, `offlineQueue.js` |

### Page Conventions

- **Default export:** `export default function PageName() { … }`
- **Lazy-loaded** in `App.js` with `Suspense` fallback
- **Data fetching** via `services/api.js` resource objects; no raw `axios` inside pages
- **Loading:** inline spinner or full-page fallback — never blank screens
- **Error:** inline error banner per DESIGN_SYSTEM.md
- **Role checks:** via `ProtectedRoute allowedRoles={[]}` in `App.js`, not duplicated inside pages

### Context & Hooks Conventions

- One provider per domain (`AuthProvider`). Hook `useAuth()` throws if used outside provider.
- Custom hooks in `hooks/` return `{ data, loading, error, mutate }` shape.

---

<a id="naming-conventions"></a>

## Naming Conventions

| Item | Convention | Example |
|------|-----------|---------|
| Files (components / pages) | PascalCase | `Dashboard.js`, `LiveQrPanel.js` |
| Files (services / utils) | camelCase | `api.js`, `attendance.js` |
| Folders | lowercase plural | `controllers/`, `routes/`, `pages/` |
| React components | PascalCase | `function TeacherDetail()` |
| Hooks | `use…` camelCase | `useAuth`, `useTeachers` |
| Context | `…Context` + `…Provider` | `AuthContext`, `AuthProvider` |
| API resource objects | `…API` camelCase keys | `teacherAPI.getAll()` |
| Models | PascalCase singular | `Teacher`, `AttendanceRecord` |
| Controllers | camelCase file, named exports | `exports.register` |
| Routes | camelCase file | `teacherRoutes.js` |
| Middleware | camelCase named exports | `authenticate`, `authorize` |
| API routes | kebab-case paths, plural resources | `/api/leave-requests`, `/api/school-settings` |
| DB collections | model name (Mongoose pluralizes) | `teachers`, `attendancerecords` |
| Env variables | SCREAMING_SNAKE_CASE | `JWT_SECRET`, `QR_REFRESH_INTERVAL` |
| CSS classes (custom) | kebab-case | `.btn-primary`, `.stat-card` |

> Avoid abbreviations unless universally understood (`id`, `api`, `url`, `qr`).

---

<a id="api-conventions"></a>

## API Conventions

| Area | Convention |
|------|------------|
| **Base URL** | `/api` (frontend `API_BASE_URL` defaults to `http://localhost:5000/api`) |
| **Auth** | Bearer access token in `Authorization` header; refresh via `/api/auth/refresh`; HttpOnly cookies supported |
| **Timestamps** | ISO-8601 strings in responses; dates stored as MongoDB `Date` |
| **Status enums** | Teachers: `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `SUSPENDED` · Attendance: `PRESENT`, `LATE`, `ABSENT` · Sessions: `MORNING`, `AFTERNOON` |
| **Pagination** | Query params `page`, `limit`; response `meta.page`, `meta.limit`, `meta.total` |
| **Filtering** | Query params match model field names (`?department=...&status=...`) |
| **Error codes** | 400 validation · 401 unauthenticated · 403 forbidden · 404 not found · 409 conflict · 429 rate-limited · 500 server error |
| **Idempotency** | `POST /attendance/scan` validated against single-use QR tokens to prevent replay |

---

<a id="git-workflow"></a>

## Git Workflow

### Branching

| Branch | Purpose |
|--------|---------|
| `main` | Production-ready code |
| `develop` | Integration branch |
| `feature/<short-description>` | Feature work |

- Protect `main` and `develop` — no direct pushes.
- Pull requests required for `main` / `develop`; at least one review before merge.

### Commit Style (Conventional Commits)

```
type(scope): short description

feat(auth): add refresh-token rotation
fix(attendance): correct late-status boundary calculation
docs(readme): document QR refresh interval env var
```

**Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `ci`.

- Squash feature branch commits on merge to `develop`.
- Merge `develop` → `main` via release PR for deployments.
- Tag releases: `v1.0.0`, `v1.0.1`, …

---

<a id="coding-standards"></a>

## Coding Standards

### Frontend

- ESLint `react-app` config; Prettier (2 spaces, double quotes, trailing commas es5, print width 100)
- No inline styles; use Tailwind utilities or `@layer components` in `index.css`
- Functional components + hooks only — no class components
- PropTypes or runtime checks for component props (project is JS, not TS)
- Keys on lists: stable IDs (`record._id`, `item.name`) — never array index
- Event handlers named `handle<Event>` (`handleLogout`, `handleSubmit`)

### Backend

- CommonJS (`require` / `module.exports`) — no ESM unless the whole package migrates
- `async/await` with `try/catch` — no raw Promise chains in controllers
- Input validation via `express-validator` in route definitions, not inside controllers
- `const` by default; `let` only for reassignment; never `var`
- Error messages user-facing and generic ("Login failed"); detailed errors logged server-side only

### Both

- No committed secrets: `.env` is gitignored; `.env.example` holds keys only, not values
- Console logs removed from production-bound code (backend `console.error` acceptable for errors)

---

<a id="testing-strategy"></a>

## Testing Strategy

| Layer | Status | Target |
|-------|--------|--------|
| Backend | To be added | `jest` + `supertest` — controllers and `utils/attendance.js` first |
| Frontend | Available | `react-scripts test` (Jest) — shared `components/` and context behavior |

- **Coverage goal:** ≥ 80% on backend utils and controllers
- **Critical paths that must be tested:** auth login, QR scan validation, attendance status calculation
- Run tests pre-merge via CI — no deploy on failing tests

---

<a id="environment--configuration"></a>

## Environment & Configuration

### Backend `.env`

`PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN`, `FRONTEND_URL`, `QR_REFRESH_INTERVAL`

### Frontend `.env`

`REACT_APP_API_URL`

- `.env.example` committed with key names only; real `.env` never committed.
- Production: `NODE_ENV=production` enables secure/sameSite cookies and disables debug token leakage.

---

<a id="error-handling--logging"></a>

## Error Handling & Logging

### Backend

- Central `try/catch` in every controller; `console.error` for unexpected errors.
- `AuditLog` for security-relevant events: login, logout, register, approve, reject, scan, password change.
- Never expose stack traces or DB errors to the client.

### Frontend

- API interceptors handle 401 token refresh and redirect to `/login` on refresh failure.
- Page-level `error` state rendered as inline error banner.
- Offline banner via `navigator.onLine` + `offlineQueue.js`.

---

<a id="documentation"></a>

## Documentation

| Document | Purpose |
|----------|---------|
| `README.md` | Overview, features, stack, project structure, getting started, env vars, API endpoints, security, QR flow, license |
| `DESIGN_SYSTEM.md` | Tokens, components, patterns, accessibility |
| `ORGANIZATION_PLAN.md` | This document — repo structure, conventions, workflow |

- Inline comments: sparing; only for non-obvious business logic (attendance status boundaries, QR token validation).
- API changes must be reflected in `README.md` API Endpoints section.

---

<a id="cicd--deployment"></a>

## CI/CD & Deployment

- **CI (suggested):** install dependencies in `backend/` and `frontend/`, run ESLint/Prettier check, run test suites, build frontend (`npm run build`), lint backend.
- **Deployment:** backend to Node host with MongoDB; frontend build served statically or via the preview server.
- Build artifacts (`frontend/build/`, `backend/dist/`) are gitignored.
- Environment variables injected at deploy time — never baked into images.

---
