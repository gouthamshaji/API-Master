# APIMaster — API Marketplace with Usage Metering

A mini RapidAPI-style platform. Admins list dummy APIs for sale, users purchase access and receive a call quota, and every API call is authenticated, quota-checked, logged, and decremented atomically.

---

## Setup

### 1. Start the database

The easiest way is Docker (no Postgres install needed):

```bash
docker compose up -d
```

Or use any local/cloud PostgreSQL instance and update `DATABASE_URL` accordingly.

### 2. Install dependencies & configure environment

```bash
npm install
```

**Mac/Linux:**
```bash
cp .env.example .env
```

**Windows:**
```powershell
copy .env.example .env
```

Then open `.env` and fill in your values (see below).

### 3. Apply schema, seed & run

```bash
npm run db:push          # apply schema to database
npm run db:seed          # create admin, users, APIs, subscriptions
npm run dev              # http://localhost:3000
```

### Environment Variables

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/apimaster?schema=public"
JWT_SECRET="replace-with-a-long-random-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NODE_ENV="development"
```

Generate a secure JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Seeded Credentials

| Role | Email | Password | URL |
|---|---|---|---|
| **Admin** | `admin@apimaster.com` | `Admin@123` | `/admin/login` |
| Demo User | `demo@apimaster.com` | `Demo@123` | `/login` |
| Test User | `test@apimaster.com` | `Test@123` | `/login` |

> Demo and test users have active subscriptions after seeding. Raw API keys are printed to console on `npm run db:seed` — copy them to test the metering endpoint directly.

---

## API Documentation

### Metering Endpoint (Core — 30% of evaluation)

```
POST /api/v1/invoke
```

**Headers:**
```
Authorization: Bearer amk_<64-hex-chars>
```
*or*
```
X-API-Key: amk_<64-hex-chars>
```

**Body:**
```json
{ "apiSlug": "weather-current" }
```

**Success (200):**
```json
{
  "success": true,
  "data": { ...mock response... },
  "meta": { "quotaConsumed": 1, "remainingQuota": 997, "responseTimeMs": 12 }
}
```

**Errors:**

| Code | Meaning |
|---|---|
| `401` | Invalid or inactive API key |
| `402` | No active subscription for this API |
| `429` | Quota exhausted |

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Register user |
| POST | `/api/auth/login` | — | Login (sets JWT cookie) |
| POST | `/api/auth/logout` | — | Clear session |
| GET | `/api/auth/me` | JWT | Current user |

### Marketplace

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/marketplace/apis` | — | Browse published APIs |
| GET | `/api/marketplace/apis/:slug` | — | API detail |
| GET | `/api/marketplace/categories` | — | All categories |

### User

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/subscriptions/subscribe` | JWT | Purchase API access |
| POST | `/api/subscriptions/:id/topup` | JWT | Buy more quota |
| GET | `/api/api-keys` | JWT | List API keys |
| POST | `/api/api-keys/generate` | JWT | Generate new key |
| DELETE | `/api/api-keys/:id` | JWT | Revoke key |
| GET | `/api/dashboard/stats` | JWT | Usage dashboard |
| GET | `/api/dashboard/logs` | JWT | Call history (paginated, filterable) |

### Admin

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/admin/stats` | Admin | Platform metrics |
| GET | `/api/admin/apis` | Admin | All APIs |
| POST | `/api/admin/apis` | Admin | Create API |
| PATCH | `/api/admin/apis/:id` | Admin | Update API |
| DELETE | `/api/admin/apis/:id` | Admin | Delete (blocked if subscribers exist) |
| POST | `/api/admin/apis/:id/archive` | Admin | Archive API safely |
| PATCH | `/api/admin/apis/:id/publish` | Admin | Publish / unpublish |
| GET | `/api/admin/apis/:id/analytics` | Admin | Per-API analytics |
| GET | `/api/admin/subscribers` | Admin | All subscriptions |
| POST | `/api/admin/subscribers/:id/adjust-quota` | Admin | Adjust quota with reason |
| PATCH | `/api/admin/subscribers/:id/suspend` | Admin | Suspend / reactivate |
| GET | `/api/admin/users` | Admin | All users |
| GET | `/api/admin/logs` | Admin | System-wide call logs |

---

## How Key Things Work (for Evaluation)

### Metering Engine
- API key extracted from `Authorization: Bearer` or `X-API-Key` header
- Key format validated (`amk_` + 64 hex chars)
- SHA-256 hash of key looked up in DB — raw key never stored
- Subscription checked for `ACTIVE` status
- Quota checked (`remainingQuota > 0`)
- Decrement + log written inside a **single Prisma transaction** — concurrent requests cannot over-decrement
- Every call logged: timestamp, userId, apiId, status, statusCode, responseTimeMs, IP address

### Security
- Passwords hashed with `bcryptjs` (10 rounds) — never stored in plain text
- JWTs stored in `httpOnly` cookies — not accessible to JavaScript
- Raw API keys shown **once** at generation, never stored — only SHA-256 hash persisted
- API keys displayed masked in UI (`amk_xxxx...xxxx`)
- Admin routes protected by role check (`role === 'ADMIN'`) in both proxy middleware and route handlers
- Admin login is separate from user login — no public admin registration

### Database Schema
- Soft-delete (`deletedAt`) on all major models: `Api`, `Subscription`, `ApiKey`
- `AdminAction` table records every admin operation with action type, target, reason, and timestamp (full audit trail)
- `QuotaTransaction` table records every quota change for complete history
- Indexes on: `email`, `role`, `slug`, `status`, `createdAt`, `keyHash`, `remainingQuota`

### Admin & User Flows
- **User flow:** Register → Browse marketplace → Purchase API (mock payment) → Get API key → Test in playground → View call logs with CSV export
- **Admin flow:** Login → Dashboard (metrics, revenue, top APIs/users) → Create/publish APIs → Manage subscribers → Adjust quotas → View system-wide logs → API analytics

### Stretch Features
| Feature | Status |
|---|---|
| Export call logs as CSV | ✅ User logs page |
| Soft-delete on all models | ✅ |
| Admin audit trail (`AdminAction` table) | ✅ |
| Quota top-up flow | ✅ `POST /api/subscriptions/:id/topup` |
| Rate limiting (Redis/in-memory) | ❌ |
| Auto-generated API docs (Swagger) | ❌ |
| Email notifications at 90% quota | ❌ |
| Real payment gateway (Stripe/Razorpay) | ❌ |

---

## Running Tests

```bash
npm test                 # unit tests (Jest + React Testing Library)
npm run test:coverage    # with coverage report
npm run test:e2e         # Playwright E2E tests (requires dev server running)
```

---

## AI Tools Note

**Tools used:** This project was built entirely using [Cursor](https://cursor.com) with **Claude Sonnet** as the AI coding assistant — covering schema design, API routes, UI components, the metering engine, testing, and debugging.

**Hardest part to get right:** The metering engine's atomic quota decrement. The first version had a race condition — concurrent requests from the same key could read identical quota values and both decrement, allowing over-consumption. The fix was restructuring the decrement into a single Prisma transaction that locks the subscription row, checks quota, decrements, and writes the log atomically with no gap for a competing request. A secondary challenge was adapting to Prisma 7's breaking changes: the ORM now requires a mandatory driver adapter (`@prisma/adapter-pg`), the datasource URL was removed from `schema.prisma`, and `$transaction` array syntax behaved differently in route handlers versus standalone scripts — all of which required significant rework of the database layer.

**What I'd improve:** Redis-based rate limiting (max N calls/sec per API key) to prevent abuse at the gateway level; real Stripe test-mode payment integration to make the purchase flow production-credible; and auto-generated OpenAPI/Swagger documentation pages per API so the platform feels like a genuine developer marketplace.
