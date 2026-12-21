# ReSource — Shared API Contract

This document defines the shared API contract for **ReSource** (Construction Material Exchange Platform) so the backend (Minhaz), frontend (Mohian), and marketplace features (Sudipta) integrate cleanly without mismatches.

> **Repository Inspection Status**
> - **Backend branch (`feature/minhaz-backend`):** Contains the Express + MySQL 8.0 skeleton under `backend/`. Currently implemented endpoint: `GET /api/health` only ([healthRoutes.js](backend/src/routes/healthRoutes.js)).
> - **Frontend branch (`origin/frontend/mohian`):** Frontend files exist on `origin/frontend/mohian` (not checked out in this working tree). The confirmed requirements in Sections 2, 4, 5, 6, and 7 reflect frontend expectations (`api.js`, `ListingFormPage.jsx`, registration/profile requests).
> - **Future marketplace endpoints:** Listed separately under [Section 9](#9-proposed-future-endpoints-not-yet-confirmed) and are **proposed only**.

---

## 1. Base URL & General Conventions

- **Local Base URL:** `http://localhost:5000` (configurable via `PORT` in `backend/.env`)
- **API Prefix:** `/api`
- **Content-Type:** `application/json`
- **Database:** MySQL 8.0 (parameterized SQL queries only)
- **CORS:** Configured via `CORS_ORIGIN` (default: `http://localhost:5173`)

### Field-Casing Note
- **Request bodies** use `camelCase` (`displayName`, `avatarUrl`, `isFree`).
- **Listing responses** must support `snake_case` database-facing fields `is_free` and `seller_name` alongside `id`, `title`, `description`, `category`, `quantity`, `unit`, `condition`, `price`, and `address`.

---

## 2. Authentication Rules (Confirmed Frontend Requirements)

- **Provider:** Firebase Authentication (the frontend signs in with Firebase and obtains a Firebase ID token).
- **Header Format (for protected endpoints):**
  ```http
  Authorization: Bearer <firebase_id_token>
  ```
- **Verification & Identity Rules:**
  - The backend **must verify** the Firebase ID token using Firebase Admin SDK before executing any protected route.
  - User identity (`firebase_uid` and `email`) **must come strictly from the verified Firebase token**.
  - The backend **must never accept or trust** a client-supplied `firebaseUid`, `firebase_uid`, `userId`, or `email` as the authenticated identity.
- **Auth Failure Responses:**
  - Missing or malformed `Authorization` header -> `401 Unauthorized`
  - Expired, revoked, or invalid Firebase ID token -> `401 Unauthorized`

---

## 3. Currently Implemented Backend Endpoint

### `GET /api/health`
- **Status:** Implemented on `feature/minhaz-backend`
- **Auth:** Public (none required)
- **Description:** Returns server liveness and current MySQL connectivity status.

**Response `200 OK`:**
```json
{
  "status": "ok",
  "service": "resource-backend",
  "database": "connected",
  "timestamp": "2026-12-21T14:00:00.000Z"
}
```
*(If MySQL is unreachable, `database` returns `"disconnected"`.)*

---

## 4. Profile APIs (Confirmed Frontend Requirements)

### 4.1 `GET /api/profiles/me`
- **Status:** Confirmed frontend requirement (not yet implemented on backend)
- **Auth:** Required (`Authorization: Bearer <firebase_id_token>`)
- **Description:** Returns the authenticated user's profile.

**Response `200 OK`:**
```json
{
  "id": 1,
  "displayName": "Rahim Uddin",
  "email": "rahim@example.com",
  "phone": "+8801700000000",
  "avatarUrl": "https://example.com/avatar.jpg",
  "role": "both"
}
```

**Error Responses:**
- `401 Unauthorized` — Missing or invalid Firebase ID token
- `404 Not Found` — Authenticated user has not created a profile yet

---

### 4.2 `PATCH /api/profiles/me`
- **Status:** Confirmed frontend requirement (not yet implemented on backend)
- **Auth:** Required (`Authorization: Bearer <firebase_id_token>`)
- **Description:** Creates the authenticated user's profile if it does not exist yet (initial profile creation / upsert), or updates existing fields on subsequent calls.

> **Email Handling:** The frontend registration and profile update requests do **not** send `email`. Obtain `email` strictly from the verified Firebase ID token and never trust a client-provided `email` as the authenticated identity.

**Supported Request Body Fields:**
| Field | Type | Notes |
|---|---|---|
| `displayName` | `string` | User's public display name |
| `phone` | `string` | Phone number for buyer-seller coordination |
| `avatarUrl` | `string \| null` | URL to profile avatar image |
| `role` | `string` | One of `"buyer"`, `"seller"`, `"both"` |

**Request Body Example (initial profile creation):**
```json
{
  "displayName": "Rahim Uddin",
  "phone": "+8801700000000",
  "avatarUrl": "https://example.com/avatar.jpg",
  "role": "both"
}
```

**Request Body Example (partial update):**
```json
{
  "phone": "+8801800000000",
  "role": "seller"
}
```

**Response `200 OK` (updated) / `201 Created` (initial creation):**
```json
{
  "id": 1,
  "displayName": "Rahim Uddin",
  "email": "rahim@example.com",
  "phone": "+8801700000000",
  "avatarUrl": "https://example.com/avatar.jpg",
  "role": "seller"
}
```

**Error Responses:**
- `400 Bad Request` — Validation error (invalid role, invalid URL format, etc.)
- `401 Unauthorized` — Missing or invalid Firebase ID token

---

## 5. Listing APIs (Confirmed Frontend Requirements)

### 5.1 `GET /api/listings` and `GET /api/listings?q=search`
- **Status:** Confirmed frontend requirement (not yet implemented on backend)
- **Auth:** Public (no token required to browse listings)
- **Query Parameters:**
  - `q` *(optional)* — Search term to filter listings (e.g., `GET /api/listings?q=cement`). Must use parameterized SQL `LIKE` queries (never string concatenation).
- **Description:** Returns available construction material listings.

**Response `200 OK`:**
```json
[
  {
    "id": 101,
    "title": "Surplus Portland Cement Bags",
    "description": "Unopened 50 kg bags stored indoors after slab work.",
    "category": "Cement",
    "quantity": 12,
    "unit": "bag",
    "condition": "New",
    "price": 450,
    "is_free": false,
    "address": "Agrabad, Chattogram",
    "seller_name": "Rahim Uddin"
  }
]
```

> **Optional Field Note:** The `address` field is optional and may be returned as either `null` or an empty string (`""`) when the seller does not provide an address.

---

### 5.2 `GET /api/listings/:id`
- **Status:** Confirmed frontend requirement (not yet implemented on backend)
- **Auth:** Public
- **Path Parameters:**
  - `id` — Listing ID (positive integer)
- **Description:** Returns full details for a single material listing.

**Response `200 OK`:**
```json
{
  "id": 101,
  "title": "Surplus Portland Cement Bags",
  "description": "Unopened 50 kg bags stored indoors after slab work.",
  "category": "Cement",
  "quantity": 12,
  "unit": "bag",
  "condition": "New",
  "price": 450,
  "is_free": false,
  "address": "Agrabad, Chattogram",
  "seller_name": "Rahim Uddin"
}
```

> **Optional Field Note:** The `address` field is optional and may be returned as either `null` or an empty string (`""`) when the seller does not provide an address.

**Error Responses:**
- `400 Bad Request` — Invalid listing `id` format
- `404 Not Found` — Listing does not exist

---

### 5.3 `POST /api/listings`
- **Status:** Confirmed frontend requirement (not yet implemented on backend)
- **Auth:** Required (`Authorization: Bearer <firebase_id_token>`)
- **Description:** Creates a new material listing owned by the authenticated user.

**Request Body Fields:**
| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `title` | `string` | Yes | Non-empty trimmed string, maximum `160` characters |
| `description` | `string` | Yes | Non-empty trimmed string, maximum `5000` characters |
| `category` | `string` | Yes | Must match one of the exact frontend options below |
| `quantity` | `number` | Yes | Positive decimal, minimum `0.001` |
| `unit` | `string` | Yes | Non-empty trimmed string (e.g., `"bag"`, `"piece"`, `"kg"`) |
| `condition` | `string` | Yes | Must match one of the exact frontend options below |
| `price` | `number` | Conditional | Non-negative decimal (`>= 0`); must be `0` when `isFree` is `true` |
| `isFree` | `boolean` | Yes | `true` or `false` |
| `address` | `string` | No | Optional (`ListingFormPage.jsx` does not require it); maximum `500` characters |

**Allowed `category` Values (exact frontend options):**
- `Bricks`
- `Cement`
- `Steel`
- `Timber`
- `Tiles`
- `Sand`
- `Aggregate`
- `Doors and windows`
- `Other`

**Allowed `condition` Values (exact frontend options):**
- `New`
- `Like new`
- `Good`
- `Used`
- `Needs repair`

**Request Body Example:**
```json
{
  "title": "Surplus Portland Cement Bags",
  "description": "Unopened 50 kg bags stored indoors after slab work.",
  "category": "Cement",
  "quantity": 12,
  "unit": "bag",
  "condition": "New",
  "price": 450,
  "isFree": false,
  "address": "Agrabad, Chattogram"
}
```

**Response `201 Created`:**
```json
{
  "id": 101,
  "title": "Surplus Portland Cement Bags",
  "description": "Unopened 50 kg bags stored indoors after slab work.",
  "category": "Cement",
  "quantity": 12,
  "unit": "bag",
  "condition": "New",
  "price": 450,
  "is_free": false,
  "address": "Agrabad, Chattogram",
  "seller_name": "Rahim Uddin"
}
```

**Error Responses:**
- `400 Bad Request` — Validation error (missing required field, invalid category/condition, out-of-range length/value, etc.)
- `401 Unauthorized` — Missing or invalid Firebase ID token
- `403 Forbidden` — Authenticated user role is `"buyer"` only (not `"seller"` or `"both"`), or user has not created a profile yet

---

## 6. Standard Error Response Format (Frontend Compatibility)

The frontend `api.js` reads `payload.error.message`. All backend error responses should follow this structure:

```json
{
  "error": {
    "message": "Human-readable error message",
    "code": "ERROR_CODE"
  }
}
```

For validation errors (`400 Bad Request`), optional `details` may be included inside `error`:

```json
{
  "error": {
    "message": "Validation failed",
    "code": "VALIDATION_ERROR",
    "details": [
      { "field": "role", "message": "Role must be one of: buyer, seller, both" }
    ]
  }
}
```

> **Compatibility Action Item (Backend Follow-Up):**
> The existing centralized error handler in [backend/src/middleware/errorHandler.js](backend/src/middleware/errorHandler.js) currently returns `{ "error": "Human-readable error message" }` (a string instead of an object). It **must be checked and updated later** so every error response returns `{ "error": { "message": "...", "code": "..." } }` to match `api.js`.

- In `development` mode (`NODE_ENV=development`), `stack` may be included for debugging only. `stack` must **never** be returned in production.
- Never expose database credentials, SQL strings, Firebase secrets, or internal host details in error responses.

### Standard HTTP Status Codes
| Code | Meaning | Example `error.code` |
|---|---|---|
| `200` | Request succeeded | — |
| `201` | Resource created | — |
| `400` | Invalid request body, query param, or path param | `VALIDATION_ERROR`, `BAD_REQUEST` |
| `401` | Missing, invalid, or expired Firebase ID token | `UNAUTHORIZED` |
| `403` | Authenticated, but not authorized to perform this action | `FORBIDDEN` |
| `404` | Resource or route not found | `NOT_FOUND` |
| `500` | Unexpected internal server error | `INTERNAL_ERROR` |

---

## 7. Validation, Ownership & Authorization Rules

### Profile Validation
- `role` must be strictly one of: `"buyer"`, `"seller"`, `"both"`.
- `displayName`, if provided, must be a non-empty trimmed string.
- `email` is **not** sent by frontend registration/profile update requests and must be obtained from the verified Firebase ID token. Never trust a client-provided `email` as the authenticated identity.
- `phone`, if provided, must be a valid string with reasonable length.
- `avatarUrl`, if provided and not `null`, must be a valid `http://` or `https://` URL.

### Listing Validation
- `title`: required, non-empty trimmed string, maximum `160` characters.
- `description`: required, non-empty trimmed string, maximum `5000` characters.
- `category`: required, must be one of: `Bricks`, `Cement`, `Steel`, `Timber`, `Tiles`, `Sand`, `Aggregate`, `Doors and windows`, `Other`.
- `condition`: required, must be one of: `New`, `Like new`, `Good`, `Used`, `Needs repair`.
- `quantity`: required, positive decimal, minimum `0.001`.
- `unit`: required, non-empty trimmed string.
- `isFree`: required, boolean (`true` or `false`).
- `price`: non-negative decimal (`>= 0`). If `isFree` is `true`, `price` **must be `0`**.
- `address`: **optional**; if provided, maximum `500` characters.
- Search query `q`: must be passed via parameterized SQL placeholders (`?`), never interpolated into SQL.

### Ownership & Authorization
- **Profiles:** Users may read and update **only their own** profile via `/api/profiles/me`. Identity comes exclusively from the verified Firebase token.
- **Creating listings (`POST /api/listings`):** Requires a verified Firebase token and a user profile whose `role` is `"seller"` or `"both"`. The seller ownership record is set server-side from the authenticated user—never from a client-supplied `sellerId` or `firebaseUid`.
- **Future mutations (edit/delete listing, accept/reject request):** Must verify on the server that the authenticated user owns the target listing or request (`403 Forbidden` otherwise).

---

## 8. Business Rules (Confirmed from `AGENTS.md`)

- **No online payment** — no payment gateway, checkout, or card/wallet APIs.
- **No middleman** — direct buyer-to-seller exchange.
- **In-person purchase** — buyers visit sellers directly to inspect and purchase materials.
- **Nearby discovery defaults to `1 km`** radius.
- Planned marketplace capabilities: **buyer requests**, **seller decisions**, **price negotiation**, **reviews**, and **messaging**.

---

## 9. Proposed Future Endpoints (Not Yet Confirmed)

The endpoints below are **proposals only** for future coordination with Mohian and Sudipta. They are **clearly separate** from the confirmed frontend requirements in Sections 2, 4, 5, 6, and 7 and may change before implementation:

| Feature | Proposed Endpoint(s) | Auth | Notes |
|---|---|---|---|
| Edit / Delete Listing | `PATCH /api/listings/:id`, `DELETE /api/listings/:id` | Required (owner) | Only listing owner may modify or delete |
| Nearby Discovery | `GET /api/listings/nearby?lat=...&lng=...&radiusKm=1` | Public | Defaults to `radiusKm=1` (`1 km`) |
| Buyer Requests | `POST /api/listings/:id/requests`, `GET /api/requests/mine` | Required | Buyer submits request / views own requests |
| Seller Decisions | `GET /api/requests/incoming`, `PATCH /api/requests/:id/decision` | Required (seller) | Accept or reject buyer requests |
| Price Negotiation | `PATCH /api/requests/:id/offer` | Required (buyer/seller) | Proposed offer / counter-offer flow |
| Reviews & Ratings | `POST /api/listings/:id/reviews`, `GET /api/listings/:id/reviews` | POST required / GET public | Post-visit rating and review |
| Messaging | `GET /api/messages/:conversationId`, `POST /api/messages` | Required (participant) | Direct buyer-seller messaging |
