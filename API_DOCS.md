# CRM Backend API Documentation

| | |
| --- | --- |
| Base URL (local) | `http://localhost:4000/api/v1` |
| Swagger (when enabled) | `http://localhost:4000/api/docs` |
| Format | JSON, `snake_case` keys in requests and responses |
| Total endpoints | 59 |

All paths below come after the base URL. Example: `POST /auth/login` is `http://localhost:4000/api/v1/auth/login`.

## Contents

1. [Common rules](#1-common-rules)
2. [Auth](#2-auth)
3. [Invites](#3-invites)
4. [Workspace and linked accounts](#4-workspace-and-linked-accounts)
5. [Admin: dealerships](#5-admin-dealerships)
6. [Admin: super admins](#6-admin-super-admins)
7. [Admin: read-only view](#7-admin-read-only-view)
8. [Cities and system roles](#8-cities-and-system-roles)
9. [Leads](#9-leads)
10. [Opportunities](#10-opportunities)
11. [Customers](#11-customers)
12. [Inventory](#12-inventory)
13. [Import](#13-import)
14. [Settings: team members](#14-settings-team-members)
15. [Settings: teams](#15-settings-teams)
16. [Settings: roles](#16-settings-roles)
17. [Partner API](#17-partner-api)
18. [Allowed values](#18-allowed-values)

---

## 1. Common rules

### Headers

| Header | When |
| --- | --- |
| `Authorization: Bearer <access_token>` | Every endpoint, except those marked **Public** |
| `Content-Type: application/json` | Requests with a JSON payload |
| `Content-Type: multipart/form-data` | Logo upload and import preview only |

### Tokens

- The access token lasts 15 minutes (`expires_in: 900`). Login returns it in the response.
- The refresh token is an HttpOnly cookie named `refresh_token`. JavaScript cannot read it, so send requests to `/auth/*` with credentials on (`credentials: "include"` in fetch, `withCredentials: true` in axios).
- On `401 TOKEN_EXPIRED`, call `POST /auth/refresh` and repeat the request with the new token.
- On `401 SESSION_ENDED` or `AUTH_INVALID`, send the user to the login page.
- Linking or switching an account, and starting or ending a read-only view, return a **new access token**. Replace the old one.

### Success response

```json
{ "success": true, "data": {}, "message": "Created successfully" }
```

`message` is present only on some endpoints. The response examples below show only the content of `data`.

### List response (`data`)

```json
{ "items": [], "page": 1, "limit": 20, "total": 0, "total_pages": 0 }
```

Paginated lists take `?page=1&limit=20`. The highest `limit` is 100.

### Error response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Invalid input",
    "details": { "email": ["Invalid email address"] }
  }
}
```

`details` is optional. It is either an object of field errors or one sentence.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `VALIDATION_FAILED` | Wrong or missing field, or an unknown field in the payload |
| 400 | `OTP_INVALID` | Wrong OTP |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 401 | `AUTH_INVALID` | No token, a wrong token or a logged-out device |
| 401 | `TOKEN_EXPIRED` | Access token expired: refresh it |
| 401 | `SESSION_ENDED` | Member was disabled or got another role; the reason is in `details` |
| 403 | `FORBIDDEN` | Missing permission, or a change in a read-only view |
| 403 | `ACCOUNT_INACTIVE` | The user is not active |
| 403 | `TENANT_SUSPENDED` | The dealership is suspended |
| 404 | `NOT_FOUND` | Record not found, or outside the user's locations |
| 409 | `ALREADY_EXISTS` | Duplicate name or email |
| 409 | `INVALID_STATE` | Not possible in the current state |
| 409 | `LINK_REAUTH_REQUIRED` | The linked account's password changed: link it again |
| 413 | `PAYLOAD_TOO_LARGE` | Partner payload over 100 KB |
| 422 | `OTP_EXPIRED` | OTP expired or too many tries |
| 422 | `LINK_EXPIRED` | Invite or import file is used, unknown or expired |
| 429 | `RATE_LIMITED` | Over 60 partner calls a minute for one API key |
| 500 | `INTERNAL_ERROR` | Server error |

### Payload rules

- Unknown fields in a JSON payload are refused with 400.
- "Required, can be null" means the key must be sent, even when the value is `null`.
- Ids are UUIDs. Dates are ISO 8601, for example `2026-12-30T15:00:00Z`.
- The dealership comes from the token. Never send it in the payload (except when starting a read-only view).

---

## 2. Auth

### 2.1 Create the first super admin

`POST /auth/signup` · **Public** · 201

Works only while there is no super admin; afterwards it returns 409.

**Payload**

```json
{ "name": "Alex Admin", "email": "admin@example.com", "password": "Secret123" }
```

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `name` | string | Yes | 1–120 characters |
| `email` | string | Yes | Valid email |
| `password` | string | Yes | At least 8 characters, at most 72 bytes |

**Response**

```json
{ "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "name": "Alex Admin", "email": "admin@example.com", "created_at": "2026-12-28T10:00:00.000Z" }
```

### 2.2 Log in

`POST /auth/login` · **Public** · 200

Also sets the `refresh_token` cookie. A super admin lands in the Master Panel, everyone else in their last used dealership.

**Payload**

```json
{ "email": "owner@example.com", "password": "Secret123" }
```

**Response**

```json
{ "access_token": "eyJhbGciOi...", "expires_in": 900 }
```

**Errors:** 401 `INVALID_CREDENTIALS`, 403 `ACCOUNT_INACTIVE`, 403 `TENANT_SUSPENDED`

### 2.3 Refresh the access token

`POST /auth/refresh` · **Public** (needs the `refresh_token` cookie) · 200

**Payload:** none. **Response:** same as login. The cookie is replaced on every call.

### 2.4 Log out

`POST /auth/logout` · **Public** (uses the `refresh_token` cookie) · 200

**Payload:** none. **Response:** `null`

### 2.5 Current user

`GET /auth/me` · Any logged-in user · 200

**Response**

```json
{
  "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
  "email": "owner@example.com",
  "name": "Olivia Owner",
  "role_key": "OWNER",
  "tenant": { "id": "7a1c9d2e-4b3f-4e5a-8c6d-2b3c4d5e6f70", "name": "City Motors", "status": "ACTIVE" },
  "is_read_only": false
}
```

`tenant` is `null` in the Master Panel. `is_read_only` is `true` in a super admin's read-only view.

### 2.6 Forgot password (step 1)

`POST /auth/forgot-password` · **Public** · 200

Emails a 6-digit OTP, valid for 10 minutes. The answer is the same for an unknown email. Call it again for a new OTP (at most 5 an hour).

**Payload**

```json
{ "email": "owner@example.com" }
```

**Response**

```json
{ "token": "q1w2e3r4..." }
```

Keep `token` for step 2.

### 2.7 Reset password (step 2)

`POST /auth/reset-password` · **Public** · 200

Logs the user out on all devices.

**Payload**

```json
{ "token": "q1w2e3r4...", "otp": "123456", "password": "NewSecret123" }
```

**Response:** `null`

**Errors:** 400 `OTP_INVALID`, 422 `OTP_EXPIRED` (expired or 5 tries used)

### 2.8 Change password

`POST /auth/change-password` · Any logged-in user · 200

Logs out the other devices. Refused (403) while working in a linked account.

**Payload**

```json
{ "current_password": "Secret123", "new_password": "NewSecret123" }
```

**Response:** `null`

---

## 3. Invites

### 3.1 Read an invite

`GET /auth/invites/:token` · **Public** · 200

**Response**

```json
{ "tenant_name": "City Motors", "name": "Olivia Owner", "email": "owner@example.com", "has_account": false }
```

`tenant_name` is `null` for a super admin invite. **Errors:** 422 `LINK_EXPIRED`

### 3.2 Accept an invite

`POST /auth/accept-invite` · **Public** · 200

**Payload**

```json
{ "token": "invite-token-from-the-link", "password": "Secret123", "confirm_password": "Secret123" }
```

Send `password` and `confirm_password` only when `has_account` is `false`. Otherwise send only `token`.

**Response:** `null`. The user is not logged in: send them to the login page.

---

## 4. Workspace and linked accounts

### 4.1 My locations

`GET /auth/workspace` · Any logged-in user · 200

**Response**

```json
{ "locations": [{ "id": "b4d5e6f7-1a2b-4c3d-9e8f-3c4d5e6f7081", "name": "Main Store" }] }
```

Use these ids as `store_id`.

### 4.2 List linked accounts

`GET /auth/accounts` · Permission `dealership.manage` in the user's own dealership · 200

**Response**

```json
{
  "origin": {
    "user_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
    "email": "owner@example.com",
    "dealer_id": "7a1c9d2e-4b3f-4e5a-8c6d-2b3c4d5e6f70",
    "tenant_name": "City Motors",
    "location_name": "Main Store",
    "role_name": "Owner"
  },
  "links": [
    {
      "user_id": "c5e6f708-2b3c-4d4e-8f90-4d5e6f708192",
      "email": "second@example.com",
      "dealer_id": "d6f70819-3c4d-4e5f-9a01-5e6f708192a3",
      "tenant_name": "North Motors",
      "location_name": "North Store",
      "role_name": "Owner",
      "status": "active"
    }
  ]
}
```

`status` is `active` or `reauth_required` (the password of that account changed: link it again).

### 4.3 Link another account

`POST /auth/accounts/link` · Permission `dealership.manage` in the user's own dealership · 200

Moves the device into the linked account right away.

**Payload**

```json
{ "email": "second@example.com", "password": "Secret123" }
```

**Response:** a new token

```json
{ "access_token": "eyJhbGciOi...", "expires_in": 900 }
```

### 4.4 Switch account

`POST /auth/accounts/switch` · Permission `dealership.manage` in the user's own dealership · 200

**Payload**

```json
{ "user_id": "c5e6f708-2b3c-4d4e-8f90-4d5e6f708192" }
```

`user_id` is a linked account, or the `origin` user id to go back. **Response:** a new token, as in 4.3.

**Errors:** 409 `LINK_REAUTH_REQUIRED`, 403 `TENANT_SUSPENDED`

---

## 5. Admin: dealerships

For super admins. Reading needs `tenants.view`; changes need `tenants.manage`.

**Dealership object** (called *Dealership* below)

```json
{
  "id": "7a1c9d2e-4b3f-4e5a-8c6d-2b3c4d5e6f70",
  "name": "City Motors",
  "status": "INVITED",
  "owner": { "name": "Olivia Owner", "email": "owner@example.com", "phone": "+1 416 555 0199" },
  "logo_url": null,
  "location": { "id": "b4d5e6f7-1a2b-4c3d-9e8f-3c4d5e6f7081", "name": "Main Store", "city": "Toronto", "status": "ACTIVE" },
  "created_at": "2026-12-28T10:00:00.000Z"
}
```

### 5.1 List dealerships

`GET /admin/tenants` · Permission `tenants.view` · 200

| Query | Type | Notes |
| --- | --- | --- |
| `search` | string | Dealership name, owner name, email or phone |
| `status` | enum | `INVITED`, `ACTIVE`, `SUSPENDED` |
| `page`, `limit` | number | Default 1 and 20 |

**Response:** paginated list of *Dealership*, newest first

### 5.2 Get one dealership

`GET /admin/tenants/:id` · Permission `tenants.view` · 200

**Response:** *Dealership*

### 5.3 Create a dealership

`POST /admin/tenants` · Permission `tenants.manage` · 201

Creates the dealership with its location and emails an invite to the owner (valid for 72 hours).

**Payload**

```json
{
  "name": "City Motors",
  "owner": { "name": "Olivia Owner", "email": "owner@example.com", "phone": "+1 416 555 0199" },
  "logo_url": null,
  "location": { "name": "Main Store", "city": "Toronto" }
}
```

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `name` | string | Yes | Unique, 1–120 characters |
| `owner.name` | string | Yes | 1–120 characters |
| `owner.email` | string | Yes | Must not already be a login |
| `owner.phone` | string | Yes | 1–20 characters |
| `logo_url` | string | Required, can be null | URL returned by 5.4 |
| `location.name` | string | Yes | 1–120 characters |
| `location.city` | string | Yes | From `GET /cities`, or a new city |

**Response**

```json
{ "tenant": { "id": "7a1c9d2e-4b3f-4e5a-8c6d-2b3c4d5e6f70", "name": "City Motors" }, "email_sent": true }
```

`tenant` is the full *Dealership* (shortened here). When `email_sent` is `false`, the dealership is saved; send the invite again with 5.8.

**Errors:** 409 `ALREADY_EXISTS` (name or owner email)

### 5.4 Upload a logo

`POST /admin/tenants/logo` · Permission `tenants.manage` · 201 · `multipart/form-data`

| Form field | Type | Rules |
| --- | --- | --- |
| `file` | file | PNG, JPG or WebP, up to 2 MB |

**Response**

```json
{ "logo_url": "http://localhost:4000/uploads/logos/1f0e2d3c.png" }
```

### 5.5 Update a dealership

`PATCH /admin/tenants/:id` · Permission `tenants.manage` · 200

**Payload:** the full payload of 5.3 (not only the changed fields). While the owner has not accepted, a new `owner.email` gets a new invite.

**Response:** *Dealership*

### 5.6 Suspend or activate

`PATCH /admin/tenants/:id/status` · Permission `tenants.manage` · 200

**Payload**

```json
{ "status": "SUSPENDED" }
```

`status`: `ACTIVE` or `SUSPENDED`. **Response:** *Dealership*. **Errors:** 409 while the owner has not accepted the invite

### 5.7 Delete a dealership

`DELETE /admin/tenants/:id` · Permission `tenants.manage` · 200

Soft delete; the name can be used again. **Payload:** none. **Response:** `null`

### 5.8 Resend the owner invite

`POST /admin/tenants/:id/resend-invite` · Permission `tenants.manage` · 200

Older links stop working. **Payload:** none.

**Response**

```json
{ "email_sent": true }
```

**Errors:** 409 when the invite is already accepted

---

## 6. Admin: super admins

**Super admin object**

```json
{
  "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
  "name": "Alex Admin",
  "email": "admin@example.com",
  "status": "ACTIVE",
  "last_login_at": "2026-12-28T10:00:00.000Z",
  "created_at": "2026-12-20T10:00:00.000Z"
}
```

`status`: `INVITED`, `ACTIVE`, `INACTIVE`

### 6.1 List super admins

`GET /admin/users` · Permission `platform-users.view` · 200

**Query:** `search` (name or email), `page`, `limit`. **Response:** paginated list of super admins, newest first

### 6.2 Invite a super admin

`POST /admin/users` · Permission `platform-users.manage` · 201

**Payload**

```json
{ "name": "Sam Support", "email": "sam@example.com" }
```

**Response:** the super admin object. **Errors:** 409 `ALREADY_EXISTS`

### 6.3 Activate or deactivate

`PATCH /admin/users/:id/status` · Permission `platform-users.manage` · 200

**Payload**

```json
{ "status": "INACTIVE" }
```

`status`: `ACTIVE` or `INACTIVE`. **Response:** the super admin object. **Errors:** 409 for your own account or the last active super admin

### 6.4 Resend an invite

`POST /admin/users/:id/resend-invite` · Permission `platform-users.manage` · 200

**Payload:** none. **Response:** `{ "email_sent": true }`. **Errors:** 409 when the user is not `INVITED`

---

## 7. Admin: read-only view

A super admin can look at a dealership without changing anything. Changes in this mode return 403.

### 7.1 Start a view

`POST /admin/view-sessions` · Permission `tenants.view` · 201

**Payload**

```json
{ "dealer_id": "7a1c9d2e-4b3f-4e5a-8c6d-2b3c4d5e6f70" }
```

**Response:** a new token for the dealership

```json
{ "access_token": "eyJhbGciOi...", "expires_in": 900 }
```

### 7.2 End the view

`DELETE /admin/view-sessions/current` · A super admin inside a view · 200

**Payload:** none. **Response:** a new Master Panel token, as in 7.1. **Errors:** 409 when no view is open

---

## 8. Cities and system roles

### 8.1 List cities

`GET /cities` · Any logged-in user · 200

**Response**

```json
[{ "id": "e7081920-4d5e-4f60-8b12-6f708192a3b4", "name": "Toronto" }]
```

### 8.2 List system roles

`GET /roles` · Permission `roles.view` · 200

**Response**

```json
[
  {
    "id": "f8192031-5e6f-4071-9c23-708192a3b4c5",
    "key": "SALES",
    "name": "Sales",
    "level": "TENANT",
    "is_locked": false,
    "permissions": ["leads.view", "leads.create", "leads.update"]
  }
]
```

For a dealership's own roles, use [Settings: roles](#16-settings-roles).

---

## 9. Leads

Users see only leads of their own locations.

**Lead row object**

```json
{
  "id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
  "name": "John Smith",
  "phone": "+1 416 555 0123",
  "email": "john@example.com",
  "contact_channels": ["call", "sms", "email"],
  "owner": { "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "name": "Sara Sales", "title": "Sales" },
  "source": "website",
  "campaign": null,
  "status_code": "open",
  "purchase_type": "finance",
  "journey_stage": "created",
  "vehicles": ["2024 Honda Civic EX"],
  "appointment": { "starts_at": "2026-12-30T15:00:00.000Z", "purpose": "Test drive", "is_confirmed": false },
  "next_action": {
    "type": "call",
    "title": "Call to confirm appointment",
    "due_at": "2026-12-29T15:00:00.000Z",
    "is_overdue": false,
    "for_appointment": true
  },
  "last_activity": { "channel": "call", "at": "2026-12-28T10:00:00.000Z" },
  "is_unread": false
}
```

`owner`, `campaign`, `appointment`, `next_action` and `last_activity` can be `null`.

### 9.1 Create a lead

`POST /leads` · Permission `leads.create` · 201

A customer with the same phone (last 10 digits) or email is reused.

**Payload**

```json
{
  "customer_id": null,
  "first_name": "John",
  "last_name": "Smith",
  "phone": "+1 416 555 0123",
  "email": "john@example.com",
  "source": "website",
  "campaign": "",
  "owner_id": null,
  "journey_stage": "created",
  "purchase_type": "finance",
  "vehicles": [{ "inventory_vehicle_id": "b2c3d4e5-7081-4293-9e45-92a3b4c5d6e7", "is_primary": true }],
  "note": "Wants a test drive this week",
  "store_id": "b4d5e6f7-1a2b-4c3d-9e8f-3c4d5e6f7081",
  "bdc_agent_id": null,
  "profile": {
    "customer_kind": "retail",
    "budget_min": 20000,
    "budget_max": 30000,
    "payment_goal": 450,
    "max_down_payment": 3000,
    "purchase_timeframe": "this_month"
  },
  "trade_in": { "vehicle": "2018 Toyota Corolla", "trade_value": 9000, "payoff_amount": 2000 }
}
```

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `customer_id` | uuid | Required, can be null | Picks an existing customer |
| `first_name` | string | Yes | 1–120 characters |
| `last_name` | string | Yes, can be `""` | Up to 120 characters |
| `phone` | string | Yes, can be `""` | At least 10 digits. A phone or an email is needed |
| `email` | string | Yes, can be `""` | Valid email |
| `source` | enum | Yes | See [Allowed values](#18-allowed-values) |
| `campaign` | string | Yes, can be `""` | Up to 120 characters |
| `owner_id` | uuid | Required, can be null | An active member |
| `journey_stage` | enum | Yes | Any stage except `sold` |
| `purchase_type` | enum | Yes | `finance`, `lease`, `cash` |
| `vehicles` | array | Yes, can be `[]` | Up to 10, at most one primary |
| `note` | string | Yes, can be `""` | Up to 2000 characters; saved as the pinned note |
| `store_id` | uuid | Only with more than one location | One of the user's locations |
| `bdc_agent_id` | uuid | No | An active member, or null |
| `profile` | object | No | When sent, all six keys are needed; all but `customer_kind` can be null |
| `trade_in` | object | No | When sent, all three keys are needed; can be null |

Amounts are whole numbers from 0 to 10,000,000.

**Response:** the lead row object plus `"is_existing_customer": false`

### 9.2 List leads

`GET /leads` · Permission `leads.view` · 200

| Query | Type | Notes |
| --- | --- | --- |
| `tab` | enum | `all` (default), `mine`, `unread`, `appointments_today`, `in_showroom`, `be_back` |
| `status_code` | enum | Junk leads are hidden unless `status_code=junk` |
| `owner` | uuid | Owner's user id |
| `source` | enum | Lead source |
| `purchase_type` | enum | `finance`, `lease`, `cash` |
| `journey` | enum | Journey stage |
| `follow_up` | enum | `overdue`, `no_next_action`, `missed_appointment` |
| `inventory_vehicle_id` | uuid | Leads that want this vehicle |
| `store_id` | uuid | One location |
| `sort` | enum | `name`, `owner`, `journey`; put `-` in front for descending. Default: newest first |
| `page`, `limit` | number | Default 1 and **100** |

**Response:** paginated list of lead rows

### 9.3 Lead stats

`GET /leads/stats` · Permission `leads.view` · 200

**Query:** `store_id` (optional)

**Response**

```json
{
  "total": 120,
  "mine": 14,
  "unread": 6,
  "untouched": 3,
  "sold_month_to_date": 9,
  "appointments_today": 4,
  "in_showroom": 1,
  "be_back": 2,
  "owners": [{ "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "name": "Sara Sales", "title": "Sales" }]
}
```

`owners` are the active members, for the owner filter and the "Assigned to" list.

### 9.4 Get one lead

`GET /leads/:id` · Permission `leads.view` · 200

**Response:** every field of the lead row, with a different `vehicles` and these extra fields

```json
{
  "id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
  "conversation_id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
  "dealership": "City Motors",
  "customer_id": "c3d4e5f6-8192-43a4-8f56-a3b4c5d6e7f8",
  "bdc_agent": null,
  "vehicles": [{ "name": "2024 Honda Civic EX", "is_primary": true, "inventory": null, "quotes_count": 0 }],
  "pinned_note": { "body": "Wants a test drive", "author": "Sara Sales", "at": "2026-12-28T10:00:00.000Z" },
  "extra_details": [],
  "inquiries_count": 0,
  "tasks_count": 0,
  "notes_count": 1,
  "delivery_stage": null,
  "is_in_showroom": false,
  "log": [
    { "id": "d4e5f607-92a3-44b5-9067-b4c5d6e7f809", "type": "status", "author": "Sara Sales", "at": "2026-12-28T10:00:00.000Z", "from": null, "status": "open" }
  ],
  "engagement": "no_response",
  "last_contact_at": null,
  "is_flagged": false,
  "profile": {
    "customer_kind": "retail",
    "budget_min": 20000,
    "budget_max": 30000,
    "payment_goal": 450,
    "max_down_payment": 3000,
    "purchase_timeframe": "this_month"
  },
  "credit": null,
  "trade_in": { "vehicle": "2018 Toyota Corolla", "trade_value": 9000, "payoff_amount": 2000, "is_agreed": false },
  "requested_items": [{ "document_type": "drivers_license", "status": "missing" }]
}
```

- `vehicles[].inventory` is the inventory row (see section 12), or `null` when the vehicle is gone.
- `engagement`: `engaged`, `cooling`, `cold`, `no_response`.
- `log` is oldest first. Besides the common fields, an entry has: `from` and `status` (type `status`), `stage` (`journey`), `event` and `detail` (`event`), `assignees` (`assigned`).
- `inquiries_count`, `tasks_count`, `quotes_count`, `delivery_stage` and `credit` are placeholders for now.

### 9.5 Update a lead

`PATCH /leads/:id` · Permission `leads.update` · 200

One endpoint for every change. Send at least one field, in any mix. With only `showroom.manage`, a user may send just `appointment`, `appointment_status` and `showroom`.

| Field | Type | Notes |
| --- | --- | --- |
| `store_id`, `source`, `campaign`, `owner_id`, `bdc_agent_id`, `purchase_type`, `vehicles`, `profile`, `trade_in`, `note` | as in 9.1 | `vehicles` replaces the whole list; `trade_in: null` removes it; `note: ""` unpins the note |
| `is_trade_agreed` | boolean | The customer agrees to the trade value; the lead needs a trade-in |
| `is_flagged` | boolean | Marks the lead as hot |
| `journey_stage` | enum | Any stage except `sold`; `appointment` needs a booked appointment |
| `status_code` | enum | `open`, `working`, `nurture`, `lost`, `junk`, `sold` |
| `status_reason` | string | Up to 500 characters; saved when the lead becomes lost or junk |
| `next_action` | object or null | `type` (`call`, `message`, `email`, `task`), `title` (1–200), `due_at` |
| `next_action_done` | boolean | Marks the current next action as done |
| `appointment` | object | `starts_at`, `purpose` (1–200). Books or moves the appointment |
| `appointment_status` | enum | `confirmed`, `no_show`, `cancelled`. Not together with `appointment` |
| `showroom` | object | Check-in or check-out, see below |
| `requested_items` | array | `document_type` and `status` (`requested`, `received`, `missing`); each document once |

**Payload: edit the lead**

```json
{ "owner_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "purchase_type": "lease", "note": "Prefers a call after 5 pm" }
```

**Payload: move the stage**

```json
{ "journey_stage": "contacted" }
```

**Payload: set the next action**

```json
{ "next_action": { "type": "call", "title": "Follow up on price", "due_at": "2026-12-30T15:00:00Z" } }
```

**Payload: finish the next action**

```json
{ "next_action_done": true }
```

**Payload: book or move an appointment**

```json
{ "appointment": { "starts_at": "2026-12-30T15:00:00Z", "purpose": "Test drive" } }
```

**Payload: confirm the appointment**

```json
{ "appointment_status": "confirmed" }
```

**Payload: showroom check-in**

```json
{ "showroom": { "action": "check_in" } }
```

**Payload: showroom check-out**

```json
{
  "showroom": {
    "action": "check_out",
    "had_test_drive": true,
    "got_numbers": false,
    "call_back_at": "2026-12-31T15:00:00Z"
  }
}
```

**Payload: request documents (sent in one email)**

```json
{
  "requested_items": [
    { "document_type": "drivers_license", "status": "requested" },
    { "document_type": "insurance", "status": "requested" }
  ]
}
```

**Payload: mark as lost**

```json
{ "status_code": "lost", "status_reason": "Bought from another dealer" }
```

**Payload: mark as sold**

```json
{ "status_code": "sold" }
```

**Response:** the full lead (as in 9.4) plus `email_sent`: `true`, `false`, or `null` when no document was requested

**Errors**

- 409 when the lead is sold: it can never change again.
- 409 for `journey_stage`, `next_action`, `next_action_done`, `appointment`, `appointment_status`, `showroom` or `requested_items` on a lost or junk lead, unless the same payload reopens it with `status_code`.
- 409 when someone else changed the lead at the same moment: reload and try again.

---

## 10. Opportunities

### 10.1 Opportunities board

`GET /opportunities` · Permission `leads.view` (`view=all` also needs `leads.viewAll`) · 200

| Query | Type | Notes |
| --- | --- | --- |
| `view` | enum | `mine` (default) or `all` |
| `owner` | uuid | Owner's user id |
| `source` | enum | Lead source |
| `vehicle` | string | Part of a vehicle name, up to 80 characters |
| `min_days` | number | At least this many days in the stage, 0–365 |
| `store_id` | uuid | One location |

**Response**

```json
{
  "stages": [
    { "stage": "new", "count": 5 },
    { "stage": "contacted", "count": 3 },
    { "stage": "appointment", "count": 2 },
    { "stage": "visit", "count": 1 },
    { "stage": "numbers", "count": 1 }
  ],
  "items": [
    {
      "lead_id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
      "name": "John Smith",
      "vehicle": "2024 Honda Civic EX",
      "more_vehicles": 0,
      "source": "website",
      "stage": "new",
      "owner": { "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "name": "Sara Sales", "title": "Sales" },
      "days_in_stage": 2,
      "is_hot": false,
      "next_action": null,
      "appointment": null,
      "quote_total": null
    }
  ],
  "tabs": { "mine": 12, "all": 40, "lost": 8 }
}
```

`items` holds at most 1000 cards. `tabs.all` is `null` without `leads.viewAll`. To move a card, call `PATCH /leads/:id` with `journey_stage`.

### 10.2 Lost opportunities

`GET /opportunities/lost` · Permission `leads.view` · 200

**Query:** `store_id` (optional). Returns lost and junk leads, latest first, at most 500.

**Response**

```json
[
  {
    "lead_id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
    "name": "John Smith",
    "vehicle": "2024 Honda Civic EX",
    "status_code": "lost",
    "reason": "Bought from another dealer",
    "lost_at": "2026-12-28T10:00:00.000Z",
    "owner": null
  }
]
```

---

## 11. Customers

### 11.1 List customers

`GET /customers` · Permission `leads.view` · 200

| Query | Type | Notes |
| --- | --- | --- |
| `filter` | enum | `all` (default), `open_lead`, `no_open_lead`, `new_this_month` |
| `sort` | enum | `last_activity` (default), `name`, `since` |
| `page`, `limit` | number | Default 1 and 20 |

**Response**

```json
{
  "items": [
    {
      "id": "c3d4e5f6-8192-43a4-8f56-a3b4c5d6e7f8",
      "name": "John Smith",
      "phone": "+1 416 555 0123",
      "email": "john@example.com",
      "leads_count": 2,
      "open_leads_count": 1,
      "last_activity_at": "2026-12-28T10:00:00.000Z",
      "created_at": "2026-12-01T10:00:00.000Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "total_pages": 1,
  "counts": { "all": 1, "open_lead": 1, "no_open_lead": 0, "new_this_month": 1 }
}
```

### 11.2 Get one customer

`GET /customers/:id` · Permission `leads.view` · 200

**Response:** the customer fields above plus `leads`, newest first

```json
{
  "id": "c3d4e5f6-8192-43a4-8f56-a3b4c5d6e7f8",
  "name": "John Smith",
  "leads": [
    {
      "id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
      "status_code": "open",
      "journey_stage": "created",
      "source": "website",
      "vehicle": "2024 Honda Civic EX",
      "owner": null,
      "created_at": "2026-12-28T10:00:00.000Z"
    }
  ]
}
```

---

## 12. Inventory

**Vehicle row object**

```json
{
  "id": "b2c3d4e5-7081-4293-9e45-92a3b4c5d6e7",
  "stock_number": "A1001",
  "vin": "2HGFE2F50RH000001",
  "year": 2024,
  "make": "Honda",
  "model": "Civic",
  "trim": "EX",
  "exterior_colour": "Blue",
  "condition": "used",
  "odometer_km": 12000,
  "advertised_price": 28900,
  "image_url": null,
  "availability": "in_stock",
  "created_at": "2026-12-01T10:00:00.000Z",
  "updated_at": "2026-12-20T10:00:00.000Z",
  "stocked_at": "2026-12-01",
  "days_in_stock": 27,
  "lead_count": 3
}
```

### 12.1 List vehicles

`GET /inventory` · Permission `leads.view` · 200

| Query | Type | Notes |
| --- | --- | --- |
| `search` | string | Stock number, VIN, year, make, model, trim |
| `availability` | enum | `in_stock`, `in_transit`, `sold` |
| `is_available` | boolean | `true` = in stock or in transit, `false` = sold |
| `condition` | enum | `new`, `used` |
| `make` | string | Exact make, upper or lower case |
| `min_days`, `max_days` | number | Days in stock |
| `min_price`, `max_price` | number | Advertised price |
| `min_km`, `max_km` | number | Odometer |
| `sort` | enum | `days_in_stock`, `advertised_price`, `odometer_km`, `year`, `created_at`, `updated_at`; put `-` in front for descending. Default: newest first |
| `page`, `limit` | number | Default 1 and 20 |

**Response:** paginated list of vehicle rows

### 12.2 Get one vehicle

`GET /inventory/:id` · Permission `leads.view` · 200

**Response:** the vehicle row plus these fields

```json
{
  "photos": [],
  "leads": [
    {
      "id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
      "name": "John Smith",
      "status_code": "open",
      "journey_stage": "created",
      "owner": null,
      "last_activity_at": null
    }
  ],
  "timeline": [{ "id": "added", "at": "2026-12-01T10:00:00.000Z", "kind": "synced", "text": "Added from the DMS" }],
  "extra_details": [{ "key": "engine", "value": "2.0L" }],
  "spec": null,
  "pricing": null,
  "disclosures": null,
  "checks": null,
  "carfax_url": null
}
```

`timeline[].kind`: `synced`, `lead`, `sold`. The last five fields are always `null` for now.

---

## 13. Import

Three steps: preview the file, check it again with your own mapping (optional), then import.

Permission by `type`: `leads` and `customers` need `leads.create`; `inventory` needs `integrations.manage`.

### 13.1 Upload and preview

`POST /imports/preview` · Permission by `type` · 200 · `multipart/form-data`

| Form field | Type | Rules |
| --- | --- | --- |
| `type` | text | `leads`, `customers` or `inventory`. **Must come before `file`** |
| `file` | file | CSV with a header row, up to 5 MB and 5000 rows |

Nothing is saved to the CRM. The file is kept for 24 hours.

**Response**

```json
{
  "file_id": "e5f60718-a3b4-45c6-8178-c5d6e7f8091a",
  "file_name": "leads.csv",
  "type": "leads",
  "columns": [{ "source": "Name", "sample": "John Smith", "field": "full_name" }],
  "rows": [{ "row": 2, "values": { "full_name": "John Smith" }, "result": "error", "message": "Add a phone or an email" }],
  "counts": { "new": 0, "update": 0, "skip": 0, "error": 1 },
  "total_rows": 1,
  "errors": [{ "row": 2, "message": "Add a phone or an email" }]
}
```

`rows` holds the first 50 rows; `counts` and `errors` cover all rows.

### 13.2 Check again with a mapping

`POST /imports/validate` · Permission by `type` · 200

**Payload**

```json
{
  "type": "leads",
  "file_id": "e5f60718-a3b4-45c6-8178-c5d6e7f8091a",
  "mapping": [
    { "source": "Name", "field": "full_name" },
    { "source": "Mobile", "field": "phone" },
    { "source": "Internal ID", "field": "skip" }
  ]
}
```

`source` is the column heading. `field` is one of the fields below, or `skip`. A field can be used once.

| Type | Fields |
| --- | --- |
| `leads` | `full_name`, `first_name`, `last_name`, `phone`, `email`, `source`, `purchase_type`, `vehicle`, `notes` |
| `customers` | `full_name`, `first_name`, `last_name`, `phone`, `email` |
| `inventory` | `stock_number`, `vin`, `year`, `make`, `model`, `trim`, `model_trim`, `exterior_colour`, `condition`, `odometer_km`, `advertised_price`, `availability`, `location` |

**Response:** same as 13.1

### 13.3 Run the import

`POST /imports` · Permission by `type` · 200

**Payload**

```json
{
  "type": "leads",
  "file_id": "e5f60718-a3b4-45c6-8178-c5d6e7f8091a",
  "mapping": [
    { "source": "Name", "field": "full_name" },
    { "source": "Mobile", "field": "phone" }
  ],
  "store_id": "b4d5e6f7-1a2b-4c3d-9e8f-3c4d5e6f7081"
}
```

`store_id` is for leads only, and required when the user has more than one location.

**Response**

```json
{ "created": 40, "updated": 5, "skipped": 2, "failed": 1, "errors": [{ "row": 9, "message": "Phone needs at least 10 digits" }] }
```

**Errors:** 422 `LINK_EXPIRED` when the file is already imported, expired or of another type

---

## 14. Settings: team members

All endpoints need `users.invite`. `:id` is the **user id**.

**Member object**

```json
{
  "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
  "name": "Sara Sales",
  "email": "sara@example.com",
  "role_id": "f8192031-5e6f-4071-9c23-708192a3b4c5",
  "role_name": "Sales",
  "is_locked": false,
  "team_ids": ["f6071829-b4c5-46d7-9289-d6e7f8091a2b"],
  "status": "invited",
  "last_active_at": null,
  "open_leads_count": 0,
  "invite": { "sent_at": "2026-12-28T10:00:00.000Z", "expires_at": "2026-12-31T10:00:00.000Z" }
}
```

`status`: `active`, `invited`, `disabled`. `invite` is `null` unless the member is invited.

### 14.1 List members, roles and teams

`GET /settings/team` · Permission `users.invite` · 200

**Response**

```json
{
  "members": [],
  "roles": [{ "id": "f8192031-5e6f-4071-9c23-708192a3b4c5", "name": "Sales" }],
  "teams": [{ "id": "f6071829-b4c5-46d7-9289-d6e7f8091a2b", "name": "Floor team", "lead_user_id": null }]
}
```

`members` is a list of member objects. `roles` are the roles you may give.

### 14.2 Invite a member

`POST /settings/team/invites` · Permission `users.invite` · 201

**Payload**

```json
{
  "name": "Sara Sales",
  "email": "sara@example.com",
  "role_id": "f8192031-5e6f-4071-9c23-708192a3b4c5",
  "team_ids": ["f6071829-b4c5-46d7-9289-d6e7f8091a2b"]
}
```

`team_ids` is optional. **Response:** member object. **Errors:** 409 when the email is already on the team

### 14.3 Change role or teams

`PATCH /settings/team/:id` · Permission `users.invite` · 200

Send one or both fields. A new role signs the member out.

**Payload**

```json
{ "role_id": "f8192031-5e6f-4071-9c23-708192a3b4c5", "team_ids": [] }
```

**Response:** member object. **Errors:** 409 when changing the role of the Owner

### 14.4 Resend an invite

`POST /settings/team/:id/resend` · Permission `users.invite` · 200

**Payload:** none. **Response:** member object. **Errors:** 409 when the member already joined

### 14.5 Disable a member

`POST /settings/team/:id/disable` · Permission `users.invite` · 200

Signs the member out at once.

**Payload**

```json
{ "reassign_to_id": "c5e6f708-2b3c-4d4e-8f90-4d5e6f708192" }
```

`reassign_to_id` is required, can be null. With an id, the member's open leads move to that person first.

**Response:** member object. **Errors:** 409 for yourself, the Owner or a member already disabled

### 14.6 Enable a member

`POST /settings/team/:id/enable` · Permission `users.invite` · 200

**Payload:** none. **Response:** member object. **Errors:** 409 when the member is not disabled

### 14.7 Cancel an invite

`DELETE /settings/team/:id/invite` · Permission `users.invite` · 200

**Payload:** none. **Response:** `null`. **Errors:** 409 when the member already joined

### 14.8 Reassign open leads

`POST /settings/team/:id/reassign-leads` · Permission `users.invite` · 200

**Payload**

```json
{ "to_user_id": "c5e6f708-2b3c-4d4e-8f90-4d5e6f708192" }
```

**Response**

```json
{ "moved": 7 }
```

---

## 15. Settings: teams

### 15.1 Create a team

`POST /settings/teams` · Permission `users.invite` · 201

**Payload**

```json
{
  "name": "Floor team",
  "lead_user_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
  "member_ids": ["3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "c5e6f708-2b3c-4d4e-8f90-4d5e6f708192"]
}
```

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `name` | string | Yes | Unique, 1–40 characters |
| `lead_user_id` | uuid | Required, can be null | Must be in `member_ids` |
| `member_ids` | uuid[] | Yes, can be `[]` | Active or invited members, up to 500 |

**Response**

```json
{ "id": "f6071829-b4c5-46d7-9289-d6e7f8091a2b", "name": "Floor team", "lead_user_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f" }
```

**Errors:** 409 when the name is used

### 15.2 Update a team

`PATCH /settings/teams/:id` · Permission `users.invite` · 200

**Payload:** the full payload of 15.1; `member_ids` replaces all members. **Response:** same as 15.1

---

## 16. Settings: roles

All endpoints need `roles.manage`.

### 16.1 List the dealership's roles

`GET /settings/roles` · Permission `roles.manage` · 200

**Response**

```json
[
  {
    "id": "f8192031-5e6f-4071-9c23-708192a3b4c5",
    "name": "Sales",
    "is_custom": false,
    "is_locked": false,
    "permissions": ["leads.view", "leads.create", "leads.update"]
  }
]
```

### 16.2 Create a role

`POST /settings/roles` · Permission `roles.manage` · 201

**Payload**

```json
{ "name": "Junior Sales", "permissions": ["leads.view", "leads.create"] }
```

`name` is unique, 1–40 characters. `permissions` takes the names in [Allowed values](#18-allowed-values).

**Response:** a role object, as in 16.1. **Errors:** 409 when the name is used

### 16.3 Update a role

`PATCH /settings/roles/:id` · Permission `roles.manage` · 200

**Payload:** the full payload of 16.2; `permissions` replaces the whole list. **Response:** a role object

The first edit of a default role creates the dealership's own copy with a **new id**, so use the id from the response. **Errors:** 409 for the locked Owner role

---

## 17. Partner API

For outside systems such as a DMS.

### 17.1 Generate an API key

`POST /integrations/generate-key` · Permission `integrations.manage` (login token) · 201

**Payload**

```json
{ "name": "DMS production", "scopes": ["inventory"], "expires_in_days": 365 }
```

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `name` | string | Yes | 1–80 characters |
| `scopes` | enum[] | Yes | At least one of `leads`, `customers`, `inventory`, `deals` |
| `expires_in_days` | number | Required, can be null | `90`, `365`, or `null` (never expires) |

**Response**

```json
{
  "key": "pk_xxxxxxxxxxxxxxxx",
  "id": "0718293a-c5d6-47e8-839a-e7f8091a2b3c",
  "name": "DMS production",
  "prefix": "pk_xxxxxxxxxxx",
  "last_four": "xxxx",
  "scopes": ["inventory"],
  "created_at": "2026-12-28T10:00:00.000Z",
  "last_used_at": null,
  "expires_at": "2027-12-28T10:00:00.000Z",
  "created_by": { "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "name": "Olivia Owner", "title": "Owner" },
  "status": "active"
}
```

`key` is shown **only once**. Save it safely.

### 17.2 Send inventory

`POST /partner/inventory` · **API key** with scope `inventory` · 200

| Header | Value |
| --- | --- |
| `Authorization` | `Bearer pk_...` (the API key, not a login token) |
| `Idempotency-Key` | Optional. A retry with the same key gets the earlier answer and changes nothing |

**Payload:** 1 to 500 vehicles, up to 100 KB, as a list or a list under one key

```json
{
  "vehicles": [
    {
      "stock_number": "A1001",
      "vin": "2HGFE2F50RH000001",
      "year": 2024,
      "make": "Honda",
      "model": "Civic",
      "trim": "EX",
      "exterior_colour": "Blue",
      "condition": "used",
      "odometer_km": 12000,
      "advertised_price": 28900,
      "availability": "in_stock",
      "engine": "2.0L"
    }
  ]
}
```

- Vehicles are matched by stock number, then VIN. One without either is skipped.
- A new vehicle needs `year`, `make` and `model`.
- Common other names work too, for example `price`, `mileage`, `color`, `status`. Upper case, `_` and `-` are ignored.
- Unknown fields, such as `engine` here, are kept as `extra_details`.

**Response**

```json
{ "created": 1, "updated": 0, "sold": 0, "skipped": 0 }
```

**Errors:** 401 wrong, revoked or expired key; 403 missing scope or suspended dealership; 413 over 100 KB; 429 over 60 calls a minute

---

## 18. Allowed values

| Name | Values |
| --- | --- |
| Lead `status_code` | `open`, `working`, `nurture`, `sold`, `lost`, `junk` |
| Lead `source` | `meta_ads`, `website`, `google_ads`, `walk_in`, `phone_up`, `referral` |
| `purchase_type` | `finance`, `lease`, `cash` |
| `journey_stage` | `created`, `contacted`, `appointment`, `visit`, `test_drive`, `numbers`, `sold` |
| `customer_kind` | `retail` |
| `purchase_timeframe` | `this_week`, `this_month`, `three_months`, `browsing` |
| `next_action.type` | `call`, `message`, `email`, `task` |
| `document_type` | `drivers_license`, `insurance`, `proof_of_income`, `trade_payoff` |
| Document `status` | `received`, `requested`, `missing` |
| Vehicle `availability` | `in_stock`, `in_transit`, `sold` |
| Vehicle `condition` | `new`, `used` |
| API key `scopes` | `leads`, `customers`, `inventory`, `deals` |

**Permissions a dealership role can have**

`dashboard.view`, `leads.view`, `leads.viewAll`, `leads.create`, `leads.update`, `leads.delete`, `leads.assign`, `leads.markSold`, `opportunities.view`, `deals.view`, `customers.view`, `inventory.view`, `appointments.view`, `appointments.book`, `showroom.manage`, `tasks.view`, `bdcQueue.view`, `bdcQueue.work`, `conversations.view`, `teamChat.view`, `reports.view`, `reports.team`, `integrations.manage`, `users.invite`, `roles.manage`, `roles.view`, `dealership.manage`
