# CRM Backend API Documentation

|                        |                                                   |
| ---------------------- | ------------------------------------------------- |
| Base URL (local)       | `http://localhost:4000/api/v1`                    |
| Swagger (when enabled) | `http://localhost:4000/api/docs`                  |
| Format                 | JSON, `snake_case` keys in requests and responses |
| Total endpoints        | 138                                               |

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
18. [Lead summary](#18-lead-summary)
19. [Vehicles of interest and test drives](#19-vehicles-of-interest-and-test-drives)
20. [Tasks](#20-tasks)
21. [Appointments](#21-appointments)
22. [Conversation](#22-conversation)
23. [Inquiries, preferences and requested items](#23-inquiries-preferences-and-requested-items)
24. [Notes, activity and files](#24-notes-activity-and-files)
25. [Credit application](#25-credit-application)
26. [Appraisals](#26-appraisals)
27. [Worksheets and quotes](#27-worksheets-and-quotes)
28. [Receipts](#28-receipts)
29. [Allowed values](#29-allowed-values)

---

## 1. Common rules

### Headers

| Header                                 | When                                           |
| -------------------------------------- | ---------------------------------------------- |
| `Authorization: Bearer <access_token>` | Every endpoint, except those marked **Public** |
| `Content-Type: application/json`       | Requests with a JSON payload                   |
| `Content-Type: multipart/form-data`    | Logo upload and import preview only            |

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

| Status | Code                   | Meaning                                                             |
| ------ | ---------------------- | ------------------------------------------------------------------- |
| 400    | `VALIDATION_FAILED`    | Wrong or missing field, or an unknown field in the payload          |
| 400    | `OTP_INVALID`          | Wrong OTP                                                           |
| 401    | `INVALID_CREDENTIALS`  | Wrong email or password                                             |
| 401    | `AUTH_INVALID`         | No token, a wrong token or a logged-out device                      |
| 401    | `TOKEN_EXPIRED`        | Access token expired: refresh it                                    |
| 401    | `SESSION_ENDED`        | Member was disabled or got another role; the reason is in `details` |
| 403    | `FORBIDDEN`            | Missing permission, or a change in a read-only view                 |
| 403    | `ACCOUNT_INACTIVE`     | The user is not active                                              |
| 403    | `TENANT_SUSPENDED`     | The dealership is deactivated                                       |
| 404    | `NOT_FOUND`            | Record not found, or outside the user's locations                   |
| 409    | `ALREADY_EXISTS`       | Duplicate name or email                                             |
| 409    | `INVALID_STATE`        | Not possible in the current state                                   |
| 409    | `LINK_REAUTH_REQUIRED` | The linked account's password changed: link it again                |
| 413    | `PAYLOAD_TOO_LARGE`    | Partner payload over 5 MB                                           |
| 422    | `OTP_EXPIRED`          | OTP expired or too many tries                                       |
| 422    | `LINK_EXPIRED`         | Invite or import file is used, unknown or expired                   |
| 429    | `RATE_LIMITED`         | Over 60 partner calls a minute for one API key                      |
| 500    | `INTERNAL_ERROR`       | Server error                                                        |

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

| Field      | Type   | Required | Rules                                   |
| ---------- | ------ | -------- | --------------------------------------- |
| `name`     | string | Yes      | 1–120 characters                        |
| `email`    | string | Yes      | Valid email                             |
| `password` | string | Yes      | At least 8 characters, at most 72 bytes |

**Response**

```json
{
  "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
  "name": "Alex Admin",
  "email": "admin@example.com",
  "created_at": "2026-12-28T10:00:00.000Z"
}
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
  "role_name": "Owner",
  "permissions": ["leads.view", "leads.create", "leads.update"],
  "tenant": {
    "id": "7a1c9d2e-4b3f-4e5a-8c6d-2b3c4d5e6f70",
    "name": "City Motors",
    "status": "ACTIVE"
  },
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
{ "token": "q1w2e3r4...", "expires_in": 600 }
```

Keep `token` for the next steps. `expires_in` is in seconds.

### 2.7 Check the OTP

`POST /auth/verify-reset-code` · **Public** · 200

Checks the OTP before asking for the new password. The OTP stays valid for 2.8.

**Payload**

```json
{ "token": "q1w2e3r4...", "otp": "123456" }
```

**Response:** `null`

**Errors:** 400 `OTP_INVALID`, 422 `OTP_EXPIRED` (expired or 5 tries used)

### 2.8 Reset password (step 2)

`POST /auth/reset-password` · **Public** · 200

Logs the user out on all devices.

**Payload**

```json
{ "token": "q1w2e3r4...", "otp": "123456", "password": "NewSecret123" }
```

**Response:** `null`

**Errors:** 400 `OTP_INVALID`, 422 `OTP_EXPIRED` (expired or 5 tries used)

### 2.9 Change password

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
{
  "tenant_name": "City Motors",
  "name": "Olivia Owner",
  "email": "owner@example.com",
  "has_account": false
}
```

`tenant_name` is `null` for a super admin invite. **Errors:** 409 `INVITE_USED` (already accepted), 422 `LINK_EXPIRED`

### 3.2 Accept an invite

`POST /auth/accept-invite` · **Public** · 200

The link is enough, no OTP. Makes the dealership (or the super admin) `ACTIVE` and logs the user in. Also sets the `refresh_token` cookie.

**Payload**

```json
{
  "token": "invite-token-from-the-link",
  "password": "Secret123",
  "confirm_password": "Secret123"
}
```

Send `password` and `confirm_password` only when `has_account` is `false`.

**Response**

```json
{ "access_token": "eyJhbGciOi...", "expires_in": 900 }
```

**Errors:** 400 (password missing, or the two differ), 409 `INVITE_USED`, 422 `LINK_EXPIRED`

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

**Dealership object** (called _Dealership_ below)

```json
{
  "id": "7a1c9d2e-4b3f-4e5a-8c6d-2b3c4d5e6f70",
  "name": "City Motors",
  "status": "INVITED",
  "owner": { "name": "Olivia Owner", "email": "owner@example.com", "phone": "+1 416 555 0199" },
  "logo_url": null,
  "location": {
    "id": "b4d5e6f7-1a2b-4c3d-9e8f-3c4d5e6f7081",
    "name": "Main Store",
    "street_address": "100 King Street West",
    "city": "Toronto",
    "country": "Canada",
    "postal_code": "M5X 1A9",
    "status": "ACTIVE"
  },
  "users_count": 1,
  "dms_status": "not_connected",
  "created_at": "2026-12-28T10:00:00.000Z"
}
```

`dms_status` is always `not_connected` until a DMS is integrated. `street_address`, `country` and `postal_code` are `null` for a dealership saved before these fields were added, until it is edited.

### 5.1 List dealerships

`GET /admin/tenants` · Permission `tenants.view` · 200

| Query           | Type   | Notes                                          |
| --------------- | ------ | ---------------------------------------------- |
| `search`        | string | Dealership name, owner name, email or phone    |
| `status`        | enum   | `INVITED`, `ACTIVE`, `SUSPENDED` (deactivated) |
| `page`, `limit` | number | Default 1 and 20                               |

**Response:** paginated list of _Dealership_, newest first

### 5.2 Get one dealership

`GET /admin/tenants/:id` · Permission `tenants.view` · 200

**Response:** _Dealership_

### 5.3 Create a dealership

`POST /admin/tenants` · Permission `tenants.manage` · 201

Creates the dealership with its location and emails an invite to the owner (valid for 72 hours).

**Payload**

```json
{
  "name": "City Motors",
  "owner": { "name": "Olivia Owner", "email": "owner@example.com", "phone": "+1 416 555 0199" },
  "logo_url": null,
  "location": {
    "name": "Main Store",
    "street_address": "100 King Street West",
    "city": "Toronto",
    "country": "Canada",
    "postal_code": "M5X 1A9"
  },
  "send_invite": true
}
```

| Field                     | Type    | Required              | Rules                                                                |
| ------------------------- | ------- | --------------------- | -------------------------------------------------------------------- |
| `name`                    | string  | Yes                   | Unique, 1–120 characters                                             |
| `owner.name`              | string  | Yes                   | 1–120 characters                                                     |
| `owner.email`             | string  | Yes                   | Must not already be a login                                          |
| `owner.phone`             | string  | Yes                   | 1–20 characters                                                      |
| `logo_url`                | string  | Required, can be null | URL returned by 5.4                                                  |
| `location.name`           | string  | Yes                   | 1–120 characters                                                     |
| `location.street_address` | string  | Yes                   | 1–120 characters                                                     |
| `location.city`           | string  | Yes                   | From `GET /cities`, or a new city                                    |
| `location.country`        | string  | Yes                   | 1–120 characters, no default                                         |
| `location.postal_code`    | string  | Yes                   | 3–12 letters and digits, spaces or dashes between; saved in capitals |
| `send_invite`             | boolean | No, default `true`    | Only on create. `false`: no email, active at once                    |

**Response**

```json
{
  "tenant": { "id": "7a1c9d2e-4b3f-4e5a-8c6d-2b3c4d5e6f70", "name": "City Motors" },
  "email_sent": true,
  "initial_password": null
}
```

`tenant` is the full _Dealership_ (shortened here). When `email_sent` is `false`, the dealership is saved; send the invite again with 5.7.

With `send_invite: false` the dealership is `ACTIVE`, `email_sent` is `null` and the owner logs in at once with `initial_password` (`OWNER_PASSWORD` in `.env`).

**Errors:** 409 `ALREADY_EXISTS` (name or owner email), 409 `INVALID_STATE` (`send_invite: false` while `OWNER_PASSWORD` is not set)

### 5.4 Upload a logo

`POST /admin/tenants/logo` · Permission `tenants.manage` · 201 · `multipart/form-data`

| Form field | Type | Rules                        |
| ---------- | ---- | ---------------------------- |
| `file`     | file | PNG, JPG or WebP, up to 2 MB |

**Response**

```json
{ "logo_url": "http://localhost:4000/uploads/logos/1f0e2d3c.png" }
```

### 5.5 Update a dealership

`PATCH /admin/tenants/:id` · Permission `tenants.manage` · 200

**Payload:** the full payload of 5.3 without `send_invite` (not only the changed fields). While the owner has not accepted, a new `owner.email` gets a new invite.

**Response:** _Dealership_

### 5.6 Deactivate, activate or delete

`PATCH /admin/tenants/:id/status` · Permission `tenants.manage` · 200

**Payload**

```json
{ "action": "deactivate" }
```

| `action`     | Works while the dealership is | What happens                                                          | Response     |
| ------------ | ----------------------------- | --------------------------------------------------------------------- | ------------ |
| `deactivate` | active                        | `status` becomes `SUSPENDED`; its users cannot log in, all data stays | _Dealership_ |
| `activate`   | deactivated                   | `status` becomes `ACTIVE`; its users can log in again                 | _Dealership_ |
| `delete`     | in any status                 | **Hard delete**, cannot be undone (see below)                         | `null`       |

`delete` removes the dealership with its location, team, roles, leads, customers, vehicles, notes, appointments, credit applications, uploaded files and API keys. The logins of its people are deleted too, so the name and the emails can be used again; a person who also belongs to another dealership keeps the login. The audit log keeps who deleted it and when.

**Errors:** 409 `INVALID_STATE` (`deactivate` or `activate` while the owner has not accepted the invite), 404 `NOT_FOUND`

### 5.7 Resend the owner invite

`POST /admin/tenants/:id/resend-invite` · Permission `tenants.manage` · 200

Older links stop working. **Payload:** none.

**Response**

```json
{ "email_sent": true }
```

**Errors:** 409 when the invite is already accepted

### 5.8 Dealership counts

`GET /admin/tenants/stats` · Permission `tenants.view` · 200

**Response**

```json
{ "total": 14, "active": 12, "invited": 2, "suspended": 0 }
```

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
  "lead_number": "L-1001",
  "name": "John Smith",
  "phone": "+1 416 555 0123",
  "email": "john@example.com",
  "contact_channels": ["call", "sms", "email"],
  "owner": { "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "name": "Sara Sales", "title": "Sales" },
  "source_id": "website",
  "campaign_id": null,
  "status_code": "not_contacted",
  "purchase_type": "finance",
  "journey_stage": "appointment",
  "journey": [
    { "code": "created", "label": "Created", "state": "done", "is_manual": false },
    { "code": "contacted", "label": "Contacted", "state": "skipped", "is_manual": false },
    { "code": "appointment", "label": "Appt.", "state": "done", "is_manual": false },
    { "code": "visit", "label": "Visit", "state": "pending", "is_manual": false }
  ],
  "vehicles": ["2024 Honda Civic EX"],
  "appointment": {
    "starts_at": "2026-12-30T15:00:00.000Z",
    "purpose": "Test drive",
    "is_confirmed": false
  },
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

`owner`, `campaign_id`, `purchase_type`, `appointment`, `next_action` and `last_activity` can be `null`. `owner` is the salesperson; 9.4 also has the BDC agents in `bdc`.

`journey` has every step of the dealership in order (the example shows four). Show the `label`; the steps come from the database, so a dealership can have more than seven.

| `state`   | Meaning                                                           |
| --------- | ----------------------------------------------------------------- |
| `done`    | The work really happened                                          |
| `skipped` | A later step is done and this one is not. Show a dash, not a tick |
| `pending` | Not yet                                                           |

The work ticks a built-in step: `created` (the lead is made), `contacted` (a call, message or email), `appointment` (booked; a cancelled appointment or a no-show takes the tick away until it is booked again), `visit` (check-in or a test drive; a visit without a booking ticks `appointment` too), `test_drive`, `numbers` (a quote or price) and `sold`. `is_manual: true` marks a step the dealership added; a user ticks it with `journey_step` in [9.5](#95-update-a-lead). `journey_stage` is the code of the furthest step reached.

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
  "source_id": "website",
  "subsource_id": null,
  "campaign_id": null,
  "owner_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
  "bdc_ids": ["c5e6f708-2b3c-4d4e-8f90-4d5e6f708192"],
  "lead_type": "retail",
  "purchase_type": "finance",
  "vehicles": [
    { "inventory_vehicle_id": "b2c3d4e5-7081-4293-9e45-92a3b4c5d6e7", "is_primary": true }
  ],
  "note": "Wants a test drive this week",
  "store_id": "b4d5e6f7-1a2b-4c3d-9e8f-3c4d5e6f7081",
  "profile": {
    "budget_min": 20000,
    "budget_max": 30000,
    "payment_goal": 450,
    "max_down_payment": 3000,
    "purchase_timeframe": "this_month"
  },
  "trade_in": { "vehicle": "2018 Toyota Corolla", "trade_value": 9000, "payoff_amount": 2000 }
}
```

| Field           | Type          | Required                         | Rules                                                        |
| --------------- | ------------- | -------------------------------- | ------------------------------------------------------------ |
| `customer_id`   | uuid          | Required, can be null            | Picks an existing customer                                   |
| `first_name`    | string        | Yes                              | 1–120 characters                                             |
| `last_name`     | string        | Yes, can be `""`                 | Up to 120 characters                                         |
| `phone`         | string        | Yes, can be `""`                 | At least 10 digits. A phone or an email is needed            |
| `email`         | string        | Yes, can be `""`                 | Valid email                                                  |
| `source_id`     | string        | Yes                              | A `lead_source` code of [9.7](#97-lists-of-the-lead-screens) |
| `campaign_id`   | string        | No, default null                 | A `campaign` code of 9.7 that belongs to `source_id`         |
| `owner_id`      | uuid          | No, can be null                  | The salesperson; without it the user who creates the lead    |
| `bdc_ids`       | list of uuids | No, default `[]`                 | The BDC agents: active members                               |
| `purchase_type` | string        | Required, can be null            | `cash`, `finance`, `undecided`                               |
| `vehicles`      | array         | Yes, can be `[]`                 | Up to 10, at most one primary                                |
| `note`          | string        | Yes, can be `""`                 | Up to 2000 characters; saved as the pinned note              |
| `store_id`      | uuid          | Only with more than one location | One of the user's locations                                  |
| `profile`       | object        | No                               | When sent, all five keys are needed; each can be null        |
| `trade_in`      | object        | No                               | When sent, all three keys are needed; can be null            |

**More optional fields**, also accepted by 9.5

| Field                                | Values                                                                                          |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `status_code`                        | Start status, default `not_contacted`. Any status except `sold` (create; 9.5 has its own rules) |
| `mobile`                             | string, up to 20 characters (create only)                                                       |
| `preferred_channel`                  | `email`, `sms`, `phone`, `whatsapp`, `no_preference` (create only)                              |
| `language_code`                      | A `language` code of 9.7 (create only)                                                          |
| `email_opt_out`, `sms_opt_out`       | boolean (create only)                                                                           |
| `subsource_id`                       | A `lead_subsource` code of 9.7 that belongs to `source_id`                                      |
| `lead_type`                          | `retail`, `wholesale`, `only_sell`, `other`                                                     |
| `finance_advisor_id`                 | uuid                                                                                            |
| `payment_frequency`                  | `weekly`, `bi_weekly`, `monthly`. Needed when `profile.payment_goal` is set                     |
| `max_biweekly_budget`                | number                                                                                          |
| `has_trade`                          | `yes`, `no`, `undecided`. `yes` opens the first Trade appraisal                                 |
| `cosigner_available`                 | `yes`, `no`, `undecided`                                                                        |
| `store_visit_date`, `be_back_at`     | date; date and time                                                                             |
| `social_lead_id`, `original_message` | string (create only)                                                                            |

Amounts are whole numbers from 0 to 10,000,000.

**Response:** the lead row object plus `"is_existing_customer": false`

When the customer is already saved, `mobile`, `preferred_channel`, `language_code` and the opt-outs change only what is sent, and `false` never opts a customer in again; use 11.3 for that.

**Errors**

- 400 `This choice is not in the list of your dealership; add it first` when `source_id`, `subsource_id` or `campaign_id` is not in the list of 9.7.
- 400 when `subsource_id` or `campaign_id` belongs to another source.

### 9.2 List leads

`GET /leads` · Permission `leads.view` · 200

| Query                  | Type   | Notes                                                                                                                                |
| ---------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `tab`                  | enum   | `all` (default), `mine` (leads where the user is the owner or a BDC agent), `unread`, `appointments_today`, `in_showroom`, `be_back` |
| `status_code`          | enum   | Junk leads are hidden unless `status_code=junk_lead`                                                                                 |
| `owner`                | uuid   | User id of the owner or a BDC agent                                                                                                  |
| `source_id`            | string | A `lead_source` code of 9.7                                                                                                          |
| `purchase_type`        | string | `cash`, `finance`, `undecided`                                                                                                       |
| `journey`              | string | A `journey_stage` code of 9.7: the furthest step reached                                                                             |
| `follow_up`            | enum   | `overdue`, `no_next_action`, `missed_appointment`                                                                                    |
| `inventory_vehicle_id` | uuid   | Leads that want this vehicle                                                                                                         |
| `store_id`             | uuid   | One location                                                                                                                         |
| `sort`                 | enum   | `name`, `owner`, `journey`; put `-` in front for descending. Default: newest first                                                   |
| `page`, `limit`        | number | Default 1 and **100**                                                                                                                |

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
  "owners": [
    { "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "name": "Sara Sales", "title": "Sales" }
  ]
}
```

`owners` are the active members, for the owner filter and the people of a lead.

### 9.4 Get one lead

`GET /leads/:id` · Permission `leads.view` · 200

**Response:** every field of the lead row, with a different `vehicles` and these extra fields

```json
{
  "id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
  "conversation_id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
  "dealership": "City Motors",
  "customer_id": "c3d4e5f6-8192-43a4-8f56-a3b4c5d6e7f8",
  "customer": {
    "first_name": "John",
    "last_name": "Smith",
    "phone": "+1 416 555 0123",
    "mobile": null,
    "email": "john@example.com",
    "preferred_channel": "sms",
    "language_code": "en",
    "email_opt_out": false,
    "sms_opt_out": false,
    "row_version": 1
  },
  "owner_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
  "bdc": [{ "id": "c5e6f708-2b3c-4d4e-8f90-4d5e6f708192", "name": "Bea Brown", "title": "BDC" }],
  "vehicles": [
    {
      "vehicle_interest_id": "c6d7e8f9-7081-4293-9e45-92a3b4c5d6e8",
      "status": "interested",
      "name": "2024 Honda Civic EX",
      "is_primary": true,
      "inventory": null,
      "quotes_count": 0
    }
  ],
  "pinned_note": {
    "body": "Wants a test drive",
    "author": "Sara Sales",
    "at": "2026-12-28T10:00:00.000Z"
  },
  "extra_details": [],
  "fields": {
    "subsource_id": null,
    "bdc_ids": ["c5e6f708-2b3c-4d4e-8f90-4d5e6f708192"],
    "lead_type": "retail",
    "finance_advisor_id": null,
    "payment_frequency": "bi_weekly",
    "max_biweekly_budget": null,
    "has_trade": "yes",
    "cosigner_available": null,
    "store_visit_date": null,
    "be_back_at": null,
    "conversation_state": "open",
    "social_lead_id": null,
    "original_message": null
  },
  "milestones": {
    "created_at": "2026-12-28T10:00:00.000Z",
    "first_contact_at": null,
    "first_booking_at": null,
    "first_visit_at": null,
    "first_drive_at": null,
    "first_quote_at": null,
    "sold_at": null
  },
  "next_task_id": null,
  "next_appointment_id": "a7b8c9d0-6f70-4182-8d34-8192a3b4c5d6",
  "next_appointment": {
    "id": "a7b8c9d0-6f70-4182-8d34-8192a3b4c5d6",
    "appointment_type": "test_drive",
    "starts_at": "2026-12-30T15:00:00.000Z",
    "ends_at": "2026-12-30T15:30:00.000Z",
    "host": { "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f", "name": "Sara Sales", "title": "Sales" }
  },
  "pinned_note_id": "e5f60718-a3b4-45c6-9178-c5d6e7f8091a",
  "latest_quote_ids": [],
  "tab_counts": { "inquiries": 0, "appraisals": 0, "vehicles": 1, "tasks": 0, "notes": 1 },
  "delivery_stage": null,
  "is_in_showroom": false,
  "last_appointment": {
    "starts_at": "2026-12-27T15:00:00.000Z",
    "purpose": "Test drive",
    "status": "cancelled"
  },
  "log": [
    {
      "id": "d4e5f607-92a3-44b5-9067-b4c5d6e7f809",
      "type": "status",
      "author": "Sara Sales",
      "at": "2026-12-28T10:00:00.000Z",
      "from": null,
      "status": "not_contacted"
    }
  ],
  "engagement": "no_contact",
  "last_contact_at": null,
  "is_flagged": false,
  "profile": {
    "budget_min": 20000,
    "budget_max": 30000,
    "payment_goal": 450,
    "max_down_payment": 3000,
    "purchase_timeframe": "this_month"
  },
  "credit": { "id": "f1a2b3c4-8192-43a4-8f56-a3b4c5d6e7f8", "status": "draft" },
  "trade_in": {
    "vehicle": "2018 Toyota Corolla",
    "trade_value": 9000,
    "payoff_amount": 2000,
    "is_agreed": false
  },
  "requested_items": [
    {
      "id": null,
      "document_type": "drivers_license",
      "label": "Driver's license",
      "status": "missing",
      "due_on": null,
      "reason": null
    }
  ]
}
```

- `customer` has the saved contact fields; send its `row_version` with 11.3. The `phone` of the lead is the mobile when there is no phone.
- `next_appointment` is the open appointment, or `null`. Its `host` and `ends_at` can be `null`.

- `vehicles[].inventory` is the inventory row (see section 12), or `null` when the vehicle is gone.
- `last_appointment` is the appointment changed last, also a cancelled or missed one: `starts_at`, `purpose`, `status`; `null` when the lead never had one. `appointment` has only an open one.
- `owner` is the salesperson and `bdc` the BDC agents. `title` is the role.
- `latest_quote_ids` has `vehicle_interest_id` and `worksheet_version_id` for each vehicle with a quote.
- `requested_items` has the default documents of the dealership and every other one asked for on this lead; `trade_payoff` only with a trade-in. `status` is a `requested_item_status` of 9.7, or `missing` when it was never asked for; `id` is then `null`. Change one with [23.9](#239-update-a-requested-item).
- `engagement` is worked out by the backend: `no_contact` (nobody tried yet), `attempted` (tried, no answer), `engaged` (the customer answered).
- `log` is oldest first. Besides the common fields, an entry has: `from` and `status` (type `status`), `stage` (`journey`), `event` and `detail` (`event`), `assignees` (`assigned`).
- `credit` is `null` until a credit application is started (section 25).
- `delivery_stage` is a placeholder for now.

### 9.5 Update a lead

`PATCH /leads/:id` · Permission `leads.update` · 200

One endpoint for every change. Send at least one field, in any mix. With only `showroom.manage`, a user may send just `appointment`, `appointment_status` and `showroom`.

| Field                                                                                                                     | Type           | Notes                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `store_id`, `source_id`, `campaign_id`, `owner_id`, `bdc_ids`, `purchase_type`, `vehicles`, `profile`, `trade_in`, `note` | as in 9.1      | `owner_id` cannot be null here; `bdc_ids` and `vehicles` replace the whole list; `trade_in: null` removes it; `note: ""` unpins the note  |
| `is_trade_agreed`                                                                                                         | boolean        | The customer agrees to the trade value; the lead needs a trade-in                                                                         |
| `is_flagged`                                                                                                              | boolean        | Marks the lead as hot                                                                                                                     |
| `journey_step`                                                                                                            | object         | `code` and `is_done`: ticks a step the dealership added, or takes the tick away. Built-in steps are ticked by the work                    |
| `status_code`                                                                                                             | enum           | See [Allowed values](#29-allowed-values)                                                                                                  |
| `conversation_state`                                                                                                      | enum           | `open`, `closed`                                                                                                                          |
| `status_reason`                                                                                                           | string         | Up to 500 characters; saved with `bought_elsewhere` or `junk_lead`                                                                        |
| The optional fields of 9.1                                                                                                |                | All except the ones marked "create only". Change the contact fields of the customer with [11.3](#113-update-a-customer)                   |
| `next_action`                                                                                                             | object or null | `type` (`call`, `message`, `email`, `task`), `title` (1–200), `due_at`                                                                    |
| `next_action_done`                                                                                                        | boolean        | Marks the current next action as done                                                                                                     |
| `appointment`                                                                                                             | object         | Books or moves the appointment, see below                                                                                                 |
| `appointment_status`                                                                                                      | enum           | `confirmed`, `no_show`, `cancelled`. Not together with `appointment`                                                                      |
| `showroom`                                                                                                                | object         | Check-in or check-out, see below                                                                                                          |
| `requested_items`                                                                                                         | array          | `document_type` (a code of 9.7), `status` (`requested`, `received`, `missing`) and optional `due_on` (date); up to 50, each document once |

**Payload: edit the lead**

```json
{
  "owner_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
  "purchase_type": "finance",
  "note": "Prefers a call after 5 pm"
}
```

**Payload: tick a step the dealership added** (`false` takes the tick away)

```json
{ "journey_step": { "code": "deposit", "is_done": true } }
```

**Payload: set the next action**

```json
{
  "next_action": { "type": "call", "title": "Follow up on price", "due_at": "2026-12-30T15:00:00Z" }
}
```

**Payload: finish the next action**

```json
{ "next_action_done": true }
```

**Payload: book or move an appointment**

```json
{
  "appointment": {
    "starts_at": "2026-12-30T15:00:00Z",
    "ends_at": "2026-12-30T15:30:00Z",
    "appointment_type": "test_drive",
    "purpose": "Test drive",
    "host_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f"
  }
}
```

| Field              | Required                   | Rules                                                                                 |
| ------------------ | -------------------------- | ------------------------------------------------------------------------------------- |
| `starts_at`        | Yes                        | date and time                                                                         |
| `appointment_type` | This or `purpose`          | An `appointment_type` code of 9.7; without it, worked out from the words of `purpose` |
| `purpose`          | This or `appointment_type` | 1–200 characters; default the name of the type                                        |
| `ends_at`          | No                         | After `starts_at`. When an appointment is moved without it, the old end is cleared    |
| `host_id`          | No                         | A member of the dealership. When an appointment is moved without it, the host stays   |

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
    { "document_type": "drivers_license", "status": "requested", "due_on": "2027-01-05" },
    { "document_type": "insurance", "status": "requested" }
  ]
}
```

**Payload: mark as lost**

```json
{ "status_code": "bought_elsewhere", "status_reason": "Bought from another dealer" }
```

**Payload: mark as sold**

```json
{ "status_code": "sold" }
```

**Test drives:** at check-out, `had_test_drive: true` marks the booked drives of this visit as completed; `false` cancels them. Moving, cancelling or a no-show of the appointment does the same to its booked drives. `sold` cancels every booked drive.

**Response:** the full lead (as in 9.4) plus `email_sent`: `true`, `false`, or `null` when no document was requested

**Errors**

- 400 when `source_id`, `subsource_id`, `campaign_id` or a `document_type` is not in the lists of 9.7.
- 409 when the lead is sold: it can never change again.
- 400 when `purchase_type` or the code of `journey_step` is not in the lists of 9.7, or when `journey_stage` is sent: the stage cannot be set by hand.
- 409 `This step is ticked by the work itself` when `journey_step` names a built-in step.
- 409 for `journey_step`, `next_action`, `next_action_done`, `appointment`, `appointment_status`, `showroom` or `requested_items` on a closed lead, unless the same payload reopens it with `status_code`.
- 409 when someone else changed the lead at the same moment: reload and try again.
- 409 when `vehicles` leaves out a vehicle that already has a test drive, quote or other record.

`next_action` is saved as a task (section 20) and `appointment` as an appointment (section 21); use those endpoints when a lead has more than one.

### 9.6 List lead statuses

`GET /leads/statuses` · Any logged-in user · 200

The names and choices of `status_code`, in the order to show them. All 19 statuses are in the list; the example shows two.

**Response**

```json
[
  { "code": "not_contacted", "label": "Not Contacted", "is_open": true },
  { "code": "sold", "label": "Sold", "is_open": false }
]
```

`is_open` is `false` for the ones that close the lead: `junk_lead`, `bought_elsewhere`, `sold` and `acquired`.

### 9.7 Lists of the lead screens

`GET /leads/options` · Any logged-in user of a dealership · 200

Every dropdown of the lead screens in one call. No query and no payload.

**Response** (the example shows three lists)

```json
{
  "lead_source": [
    { "code": "walk_in", "label": "Walk-in" },
    { "code": "radio_ad", "label": "Radio Ad" }
  ],
  "lead_subsource": [{ "code": "facebook", "label": "Facebook", "parent_code": "meta_ads" }],
  "purchase_type": [
    { "code": "cash", "label": "Cash" },
    { "code": "finance", "label": "Finance" },
    { "code": "undecided", "label": "Undecided" }
  ]
}
```

Send the `code` in payloads and show the `label`.

`lead_subsource`, `campaign` and `vehicle_model` also have `parent_code`: the lead source or make the entry belongs to. Show it only for that one; `null` means it fits every one.

| Lists                                                                                                                                                                                                      | Notes                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `lead_source`, `lead_subsource`, `campaign`, `inquiry_type`, `lost_reason`, `junk_reason`, `document_type`, `vehicle_make`, `vehicle_model`, `vehicle_feature`, `product`                                  | Belong to the dealership, which adds entries with 9.8      |
| `journey_stage`                                                                                                                                                                                            | Belongs to the dealership; steps are added in the database |
| `lead_type`, `purchase_type`, `yes_no`                                                                                                                                                                     | Fixed; lead                                                |
| `timeframe`, `payment_frequency`                                                                                                                                                                           | Fixed; lead                                                |
| `preferred_channel`, `language`                                                                                                                                                                            | Fixed; customer                                            |
| `task_type`, `appointment_type`, `requested_item_status`                                                                                                                                                   | Fixed; tasks, appointments and requested items             |
| `body_style`, `availability`                                                                                                                                                                               | Fixed; inventory and preferred vehicles                    |
| `vehicle_status`, `interest_level`, `product_category`, `tax_code`, `terms_source`, `installment_frequency`                                                                                                | Fixed; vehicles of interest and worksheets                 |
| `credit_status`, `credit_condition`, `co_applicant_role`, `relationship`, `marital_status`, `housing_status`, `employment_type`, `employment_period`, `province`, `receipt_kind`, `receipt_status`         | Fixed; credit application and receipts                     |
| `appraisal_status`, `appraisal_type`, `transmission`, `drivetrain`, `fuel_type`, `vehicle_condition`, `accident_history`, `ownership_status`, `offer_stage`, `offer_response`, `lien_status`, `photo_view` | Fixed; appraisals                                          |

A new dealership starts with these entries:

| List              | Entries                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| `lead_source`     | `website`, `meta_ads`, `google_ads`, `autotrader`, `cargurus`, `referral`, `walk_in`, `phone_up`, `other` |
| `vehicle_feature` | `leather`, `sunroof`, `navigation`, `winter_tires`, `tow_package`                                         |
| `inquiry_type`    | `availability`, `price`, `finance`, `trade`, `only_sell`, `test_drive`, `general`                         |
| `lost_reason`     | `bought_elsewhere`, `price_too_high`, `not_interested_anymore`, `no_response`, `other`                    |
| `junk_reason`     | `spam`, `wrong_number_or_email`, `test_lead`, `duplicate`                                                 |
| `document_type`   | `drivers_license`, `insurance`, `proof_of_income`, `trade_payoff`                                         |

`journey_stage` starts with the seven built-in steps.

For `lost_reason` and `junk_reason`, send the label as `status_reason` in 9.5.

**New journey steps** are added in the database for now, not with 9.8:

- Journey step: a row in `journey_steps` with `dealer_id`, `code` and `label`. `position` sets its place (built-in steps are 10 to 70); without it the step comes just before Sold.
- To rename, change the `label`. The seven built-in steps cannot be deleted, nor a step that leads have reached.

### 9.8 Add an entry to a list

`POST /leads/options` · Permission `leads.create` or `leads.update` · 201

The whole dealership sees the new entry at once.

**Payload**

```json
{ "kind": "lead_source", "label": "Radio Ad" }
```

**Payload: a subsource of one source**

```json
{ "kind": "lead_subsource", "label": "Facebook", "parent_code": "meta_ads" }
```

| Field         | Type   | Required | Rules                                                                                                                                                  |
| ------------- | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `kind`        | enum   | Yes      | The lists of 9.7 that belong to the dealership, except `journey_stage`                                                                                 |
| `label`       | string | Yes      | Up to 60 characters, with at least one letter or digit                                                                                                 |
| `parent_code` | string | No       | Only for `lead_subsource` and `campaign` (a `lead_source` code) and `vehicle_model` (a `vehicle_make` code). Without it the entry belongs to every one |

**Response**

```json
{
  "kind": "lead_source",
  "code": "radio_ad",
  "label": "Radio Ad",
  "parent_code": null,
  "is_new": true
}
```

A name that differs only in case, spaces or punctuation (`walk in`, `WALK-IN`) is not added again: the saved entry comes back with `"is_new": false`. The same name under another source or make is a new entry with its own code, such as `google_ads_facebook`.

**Errors:** 400 when the list already has 300 entries

---

## 10. Opportunities

### 10.1 Opportunities board

`GET /opportunities` · Permission `leads.view` (`view=all` also needs `leads.viewAll`) · 200

| Query       | Type   | Notes                                                                       |
| ----------- | ------ | --------------------------------------------------------------------------- |
| `view`      | enum   | `mine` (default; leads where the user is the owner or a BDC agent) or `all` |
| `owner`     | uuid   | User id of the owner or a BDC agent                                         |
| `source_id` | string | A `lead_source` code of 9.7                                                 |
| `vehicle`   | string | Part of a vehicle name, up to 80 characters                                 |
| `min_days`  | number | At least this many days in the stage, 0–365                                 |
| `store_id`  | uuid   | One location                                                                |

**Response**

```json
{
  "stages": [
    { "stage": "created", "label": "Created", "is_manual": false, "count": 5 },
    { "stage": "contacted", "label": "Contacted", "is_manual": false, "count": 3 },
    { "stage": "appointment", "label": "Appt.", "is_manual": false, "count": 2 },
    { "stage": "visit", "label": "Visit / Test Drive", "is_manual": false, "count": 1 },
    { "stage": "numbers", "label": "Numbers", "is_manual": false, "count": 1 }
  ],
  "items": [
    {
      "lead_id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
      "name": "John Smith",
      "vehicle": "2024 Honda Civic EX",
      "more_vehicles": 0,
      "source_id": "website",
      "stage": "created",
      "owner": {
        "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
        "name": "Sara Sales",
        "title": "Sales"
      },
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

`items` holds at most 1000 cards. `tabs.all` is `null` without `leads.viewAll`. `stages` are the columns: one for each journey step of the dealership in its order, with Visit and Test Drive in one column and no column for Sold. A card moves when the work is done (book, check in, quote); only a column with `is_manual: true` takes a card by hand, with `journey_step` in 9.5.

### 10.2 Lost opportunities

`GET /opportunities/lost` · Permission `leads.view` · 200

**Query:** `store_id` (optional). Returns `bought_elsewhere` and `junk_lead` leads, latest first, at most 500.

**Response**

```json
[
  {
    "lead_id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
    "name": "John Smith",
    "vehicle": "2024 Honda Civic EX",
    "status_code": "bought_elsewhere",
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

| Query           | Type   | Notes                                                          |
| --------------- | ------ | -------------------------------------------------------------- |
| `filter`        | enum   | `all` (default), `open_lead`, `no_open_lead`, `new_this_month` |
| `sort`          | enum   | `last_activity` (default), `name`, `since`                     |
| `page`, `limit` | number | Default 1 and 20                                               |

**Response**

```json
{
  "items": [
    {
      "id": "c3d4e5f6-8192-43a4-8f56-a3b4c5d6e7f8",
      "name": "John Smith",
      "first_name": "John",
      "last_name": "Smith",
      "mobile": "",
      "preferred_channel": null,
      "language_code": null,
      "email_opt_out": false,
      "sms_opt_out": false,
      "row_version": 1,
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
      "status_code": "not_contacted",
      "journey_stage": "created",
      "source_id": "website",
      "vehicle": "2024 Honda Civic EX",
      "owner": null,
      "created_at": "2026-12-28T10:00:00.000Z"
    }
  ]
}
```

### 11.3 Update a customer

`PATCH /customers/:id` · Permission `leads.update` · 200

**Payload**

```json
{ "preferred_channel": "sms", "language_code": "fr", "sms_opt_out": false }
```

| Field                          | Values                                               | Rules                                                |
| ------------------------------ | ---------------------------------------------------- | ---------------------------------------------------- |
| `first_name`, `last_name`      | string                                               | up to 100 characters                                 |
| `phone`, `mobile`              | string                                               | can be null; at least 10 digits                      |
| `email`                        | email                                                | can be `""`                                          |
| `preferred_channel`            | `email`, `sms`, `phone`, `whatsapp`, `no_preference` | can be null                                          |
| `language_code`                | string                                               | can be null; up to 10 characters                     |
| `email_opt_out`, `sms_opt_out` | boolean                                              | Applies to every lead of the customer                |
| `row_version`                  | integer                                              | Optional; 409 when someone else changed the customer |

**Response:** the customer of 11.2

### 11.4 Contact preference history

`GET /customers/:id/contact-preferences` · Permission `leads.view` · 200

**Response** (the latest first)

```json
[
  {
    "id": "35c4e923-9d6b-4569-a633-93674859ec14",
    "channel": "sms",
    "preference": "opted_out",
    "effective_at": "2026-12-28T12:22:00.000Z",
    "evidence_ref": "STOP"
  }
]
```

### 11.5 Record an opt-in or opt-out

`POST /customers/:id/contact-preferences` · Permission `leads.update` · 201

**Payload**

```json
{ "channel": "sms", "preference": "opted_out", "evidence_ref": "STOP" }
```

`channel`: `email`, `sms`, `phone`, `whatsapp`. `preference`: `unknown`, `opted_in`, `opted_out`. `effective_at` is optional. The latest one of a channel applies.

**Response:** the list of 11.4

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
  "body_style": "sedan",
  "interior_colour": "Black",
  "seats": 5,
  "transmission": "automatic",
  "drivetrain": "fwd",
  "fuel_type": "gasoline",
  "sub_status": "Available For Sale",
  "website_url": null,
  "photos": [],
  "created_at": "2026-12-01T10:00:00.000Z",
  "updated_at": "2026-12-20T10:00:00.000Z",
  "stocked_at": "2026-12-01",
  "days_in_stock": 27,
  "lead_count": 3
}
```

`stocked_at` is the stock date the DMS sent, or the day the vehicle was added. `days_in_stock` counts from it. `odometer_km` is `null` when nobody sent it.

### 12.1 List vehicles

`GET /inventory` · Permission `leads.view` · 200

| Query                    | Type    | Notes                                                                                                                                                                                                    |
| ------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search`                 | string  | Stock number, VIN, year, make, model, trim                                                                                                                                                               |
| `availability`           | enum    | `in_stock`, `in_transit`, `reserved`, `sold`, `unavailable`                                                                                                                                              |
| `is_available`           | boolean | `true` = not sold, `false` = sold                                                                                                                                                                        |
| `condition`              | enum    | `new`, `used`                                                                                                                                                                                            |
| `make`                   | string  | Exact make, upper or lower case                                                                                                                                                                          |
| `min_days`, `max_days`   | number  | Days in stock                                                                                                                                                                                            |
| `min_price`, `max_price` | number  | Advertised price                                                                                                                                                                                         |
| `min_km`, `max_km`       | number  | Odometer                                                                                                                                                                                                 |
| `sort`                   | enum    | `days_in_stock`, `advertised_price`, `odometer_km`, `year`, `created_at`, `updated_at`; put `-` in front for descending. Default: newest first. Vehicles without an odometer come last for `odometer_km` |
| `page`, `limit`          | number  | Default 1 and 20                                                                                                                                                                                         |

**Response:** paginated list of vehicle rows

### 12.2 Inventory counts

`GET /inventory/summary` · Permission `leads.view` · 200

The numbers above the inventory list. No query and no payload.

**Response**

```json
{
  "total": 120,
  "in_stock": 90,
  "in_transit": 12,
  "sold_not_delivered": 15,
  "over60": 20,
  "over90": 8,
  "is_connected": true
}
```

- `total` counts every vehicle, also `reserved` and `unavailable`.
- `sold_not_delivered` counts the vehicles with the status `sold`.
- `over60` and `over90` count vehicles in stock for at least 60 and 90 days; `over90` is part of `over60`.
- `is_connected` is `false` while the dealership has no vehicle.

### 12.3 Get one vehicle

`GET /inventory/:id` · Permission `leads.view` · 200

**Response:** the vehicle row plus these fields

```json
{
  "photos": [],
  "leads": [
    {
      "id": "a1b2c3d4-6f70-4182-8d34-8192a3b4c5d6",
      "name": "John Smith",
      "status_code": "not_contacted",
      "journey_stage": "created",
      "journey_label": "Created",
      "owner": null,
      "last_activity_at": null
    }
  ],
  "timeline": [
    {
      "id": "added",
      "at": "2026-12-01T10:00:00.000Z",
      "kind": "synced",
      "text": "Added from the DMS"
    }
  ],
  "extra_details": [{ "key": "interest_rate", "value": "8.99" }],
  "description": "One owner, no accidents",
  "features": ["ABS", "Sunroof"],
  "spec": {
    "vehicle_type": "Used",
    "body_style": "sedan",
    "doors": 4,
    "displacement": 2,
    "cylinders": 4,
    "seats": 5,
    "fuel_type": "gasoline",
    "engine": "2.0L I4",
    "transmission": "automatic",
    "drivetrain": "fwd",
    "interior_colour": "Black",
    "location": "Main Store"
  },
  "pricing": {
    "special_price": null,
    "is_price_hidden": false,
    "has_financing": true,
    "has_financing_special": false
  },
  "disclosures": null,
  "checks": null,
  "carfax_url": null
}
```

`timeline[].kind`: `synced`, `lead`, `sold`. A part of `spec` the DMS did not send is `null`; `pricing` is `null` when it sent nothing about it. `disclosures` and `checks` are always `null` for now.

---

## 13. Import

Three steps: preview the file, check it again with your own mapping (optional), then import.

Permission by `type`: `leads` and `customers` need `leads.create`; `inventory` needs `integrations.manage`.

### 13.1 Upload and preview

`POST /imports/preview` · Permission by `type` · 200 · `multipart/form-data`

| Form field | Type | Rules                                                            |
| ---------- | ---- | ---------------------------------------------------------------- |
| `type`     | text | `leads`, `customers` or `inventory`. **Must come before `file`** |
| `file`     | file | CSV with a header row, up to 5 MB and 5000 rows                  |

Nothing is saved to the CRM. The file is kept for 24 hours.

**Response**

```json
{
  "file_id": "e5f60718-a3b4-45c6-8178-c5d6e7f8091a",
  "file_name": "leads.csv",
  "type": "leads",
  "columns": [{ "source": "Name", "sample": "John Smith", "field": "full_name" }],
  "rows": [
    {
      "row": 2,
      "values": { "full_name": "John Smith" },
      "result": "error",
      "message": "Add a phone or an email"
    }
  ],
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

| Type        | Fields                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `leads`     | `full_name`, `first_name`, `last_name`, `phone`, `email`, `source`, `purchase_type`, `vehicle`, `notes`                                                                                                                                                                                                                                                                                        |
| `customers` | `full_name`, `first_name`, `last_name`, `phone`, `email`                                                                                                                                                                                                                                                                                                                                       |
| `inventory` | `stock_number`, `vin`, `year`, `make`, `model`, `trim`, `model_trim`, `exterior_colour`, `condition`, `odometer_km`, `advertised_price`, `availability`, `location`, `interior_colour`, `body_style`, `seats`, `transmission`, `drivetrain`, `fuel_type`, `engine`, `doors`, `displacement`, `odometer_unit`, `stock_date`, `sub_status`, `special_price`, `photos`, `description`, `features` |

In a leads file, `source` is matched with the list of the dealership, then with common names such as Facebook or Google Ads; an empty or unknown one becomes `website`. `purchase_type` is matched with `cash`, `finance` and `undecided`; an empty or unknown one is saved as null.

**Repeated rows:** a vehicle is the same by stock number or VIN, a person by phone or email. In one file only the last row counts; the others get `result: "skip"` with the message "Same as row 5; only the last one is used". A row that matches a saved record updates it with the latest values and never makes a second one; empty cells keep what is saved.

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
{
  "created": 40,
  "updated": 5,
  "skipped": 2,
  "failed": 1,
  "errors": [{ "row": 9, "message": "Phone needs at least 10 digits" }]
}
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
  "teams": [
    { "id": "f6071829-b4c5-46d7-9289-d6e7f8091a2b", "name": "Floor team", "lead_user_id": null }
  ]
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

The new person takes the place of the old one in the team of every open lead, also where the old one was not the main person.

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

| Field          | Type   | Required              | Rules                                |
| -------------- | ------ | --------------------- | ------------------------------------ |
| `name`         | string | Yes                   | Unique, 1–40 characters              |
| `lead_user_id` | uuid   | Required, can be null | Must be in `member_ids`              |
| `member_ids`   | uuid[] | Yes, can be `[]`      | Active or invited members, up to 500 |

**Response**

```json
{
  "id": "f6071829-b4c5-46d7-9289-d6e7f8091a2b",
  "name": "Floor team",
  "lead_user_id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f"
}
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

`name` is unique, 1–40 characters. `permissions` takes the names in [Allowed values](#29-allowed-values).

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

| Field             | Type   | Required              | Rules                                                                      |
| ----------------- | ------ | --------------------- | -------------------------------------------------------------------------- |
| `name`            | string | Yes                   | 1–80 characters                                                            |
| `scopes`          | enum[] | Yes                   | At least one of `leads`, `customers`, `inventory`, `deals`                 |
| `expires_in_days` | number | Required, can be null | `90`, `365`, or `null` (never expires)                                     |
| `source_id`       | UUID   | No                    | A new key for an inventory source that exists (17.3), so its mapping stays |

**Response**

```json
{
  "key": "pk_xxxxxxxxxxxxxxxx",
  "id": "0718293a-c5d6-47e8-839a-e7f8091a2b3c",
  "name": "DMS production",
  "prefix": "pk_xxxxxxxxxxx",
  "last_four": "xxxx",
  "scopes": ["inventory"],
  "source_id": null,
  "created_at": "2026-12-28T10:00:00.000Z",
  "last_used_at": null,
  "expires_at": "2027-12-28T10:00:00.000Z",
  "created_by": {
    "id": "3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f",
    "name": "Olivia Owner",
    "title": "Owner"
  },
  "status": "active"
}
```

`key` is shown **only once**. Save it safely.

### 17.2 Send inventory

`POST /partner/inventory` · **API key** with scope `inventory` · 200

| Header            | Value                                                                           |
| ----------------- | ------------------------------------------------------------------------------- |
| `Authorization`   | `Bearer pk_...` (the API key, not a login token)                                |
| `Idempotency-Key` | Optional. A retry with the same key gets the earlier answer and changes nothing |

**Payload:** 1 to 500 vehicles, up to 5 MB, in the partner's own JSON: a list, a list inside a wrapper, or one vehicle. Both of these work:

```json
{
  "vehicles": [
    {
      "stock_number": "A1001",
      "vin": "2HGFE2F50RH000001",
      "year": 2024,
      "make": "Honda",
      "model": "Civic",
      "odometer_km": 12000,
      "advertised_price": 28900,
      "availability": "in_stock"
    }
  ]
}
```

```json
{
  "header": "All Inventory",
  "inventory": [
    {
      "inventory_id": "90",
      "stock_no": "UT013750",
      "vin": "JTEABFAJ4S5013750",
      "stock_date": "2026-10-02",
      "status": "Instock",
      "vehicle_type": "Used",
      "year": "2025",
      "make": "Toyota",
      "model": "Land Cruiser",
      "passengers": "5 Seater",
      "odometer": "25077",
      "km_miles": "KM",
      "price": "78995.00",
      "image_urls": "https://example.com/1.jpg; https://example.com/2.jpg",
      "updated_at": "2026-10-02 07:31:06"
    }
  ]
}
```

- The complete JSON of each vehicle is kept as it came, also when it cannot be used yet.
- Fields are found by their common names, also inside nested objects; upper case, spaces, `_` and `-` are ignored. Names nobody knows are set once in the mapping of the source (17.4).
- A vehicle is matched by the partner's own id, then stock number, then VIN. A new one needs `year`, `make` and `model`.
- Fields sent change the vehicle; missing ones stay. When `updated_at` is sent, an older copy never replaces a newer one.
- Miles are converted to kilometres. A photo link that was cut off is left out.
- Other fields are shown as `extra_details` (at most 50 of 500 characters).

**Response**

```json
{
  "created": 1,
  "updated": 0,
  "sold": 0,
  "unchanged": 0,
  "skipped": 0,
  "failed": 1,
  "errors": [
    {
      "index": 1,
      "stock_number": null,
      "vin": null,
      "message": "No stock number or VIN was found; map the field that holds it"
    }
  ]
}
```

`skipped`: an older copy, or the same vehicle twice in the list (the last one is used). `errors[].index` is the place in the list, from 0. One failed vehicle does not stop the others.

**Errors:** 401 wrong, revoked or expired key; 403 missing scope or deactivated dealership; 413 over 5 MB; 429 over 60 calls a minute

### 17.3 List inventory sources

`GET /integrations/inventory-sources` · Permission `integrations.manage` (login token) · 200

A source is a system that sends inventory, for example one DMS. It is made by the first inventory call of an API key. No query and no payload.

**Response**

```json
[
  {
    "id": "c1d2e3f4-5061-4728-8394-a5b6c7d8e9f0",
    "name": "DMS production",
    "mapping": { "advertised_price": "amount.cad" },
    "last_received_at": "2026-12-29T12:25:38.958Z",
    "created_at": "2026-12-29T12:25:38.629Z",
    "counts": { "pending": 0, "saved": 120, "failed": 2 }
  }
]
```

`failed` vehicles are not in the inventory yet; `pending` ones are being read again.

### 17.4 Change a source or its mapping

`PATCH /integrations/inventory-sources/:id` · Permission `integrations.manage` (login token) · 200

**Payload:** at least one field

```json
{
  "name": "Main DMS",
  "mapping": { "stock_number": "ref", "advertised_price": "amount.cad" }
}
```

| Field     | Type   | Required | Rules                                                                                                                                                     |
| --------- | ------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`    | string | No       | 1–80 characters                                                                                                                                           |
| `mapping` | object | No       | CRM column → path of the partner's field, with dots for nested ones. Replaces the whole earlier mapping; `{}` clears it. A partner field can be used once |

Columns: `stock_number`, `vin`, `year`, `make`, `model`, `trim`, `advertised_price`, `availability`, `sold`, `deleted`, `odometer_km`, `odometer_miles`, `odometer_unit`, `exterior_colour`, `interior_colour`, `condition`, `vehicle_type`, `sub_status`, `body_style`, `seats`, `transmission`, `drivetrain`, `fuel_type`, `engine`, `doors`, `cylinders`, `displacement`, `photos`, `description`, `features`, `stocked_at`, `special_price`, `special_price_on`, `special_price_until`, `is_price_hidden`, `has_financing`, `has_financing_special`, `website_url`, `carfax_url`, `external_id`, `source_updated_at`.

After a mapping change every kept JSON is read again in the background, so the partner does not have to send it again. `counts.pending` goes down to 0.

**Response:** the source object of 17.3

### 17.5 Field names a source sends

`GET /integrations/inventory-sources/:id/fields` · Permission `integrations.manage` (login token) · 200

From its newest 50 vehicles, to choose a mapping. `field` is the column it fills now; `null`: none.

**Response**

```json
[
  { "path": "stock_no", "sample": "UT013750", "field": "stock_number" },
  { "path": "amount.cad", "sample": "15000.50", "field": null }
]
```

### 17.6 Vehicles of a source

`GET /integrations/inventory-sources/:id/records` · Permission `integrations.manage` (login token) · 200

| Query           | Type   | Notes                        |
| --------------- | ------ | ---------------------------- |
| `status`        | enum   | `pending`, `saved`, `failed` |
| `page`, `limit` | number | Default 1 and 20             |

**Response:** paginated list

```json
{
  "items": [
    {
      "id": "d2e3f405-6172-4839-94a5-b6c7d8e9f001",
      "external_key": "id:90",
      "vehicle_id": null,
      "status": "failed",
      "message": "A new vehicle needs a year, make and model; map the fields that hold them",
      "received_at": "2026-12-29T12:25:38.958Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "total_pages": 1
}
```

---

## 18. Lead summary

Everything the header and the right panel of the lead page need, in one call.

### 18.1 Get the lead summary

`GET /leads/:id/summary` · Permission `leads.view` · 200

Header and right panel of a lead: engagement, next task and appointment, pinned note, tab counts, milestones, requested items and the latest quote of each vehicle.

**Response**

```json
{
  "status_code": "not_contacted",
  "is_flagged": false,
  "conversation_state": "open",
  "engagement": "no_contact",
  "next_task": null,
  "next_appointment": null,
  "pinned_note": null,
  "tab_counts": { "inquiries": 1, "appraisals": 1, "vehicles": 2, "tasks": 0, "notes": 0 },
  "requested_items": { "fulfilled": 0, "total": 0 },
  "milestones": {
    "created_at": "2026-12-28T12:22:00.000Z",
    "first_contact_at": null,
    "first_booking_at": null,
    "first_visit_at": null,
    "first_drive_at": null,
    "first_quote_at": "2026-12-28T12:22:00.000Z",
    "sold_at": null
  },
  "latest_quotes": [
    {
      "vehicle_interest_id": "11b2c3d4-6f70-4182-8d34-819200000001",
      "name": "2022 Honda Civic",
      "is_primary": true,
      "version": {
        "id": "22b2c3d4-6f70-4182-8d34-819200000002",
        "version_number": 2,
        "status": "converted"
      }
    }
  ]
}
```

---

## 19. Vehicles of interest and test drives

Every endpoint here answers with the vehicle list of the lead. Each visit is its own test drive.

### 19.1 List vehicles of interest

`GET /leads/:id/vehicle-interests` · Permission `leads.view` · 200

Vehicles of the lead with their drives, quotes, photos and counts, the primary first.

**Response** (a list)

```json
[
  {
    "id": "33b2c3d4-6f70-4182-8d34-819200000003",
    "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
    "is_primary": true,
    "name": "2022 Honda Civic",
    "inventory_vehicle_id": "55b2c3d4-6f70-4182-8d34-819200000005",
    "inventory": { "id": "55b2c3d4-6f70-4182-8d34-819200000005", "stock_number": "A1001" },
    "vin": "2HGFE2F50RH000001",
    "status": "interested",
    "interest_level": null,
    "added_at": "2026-12-28T12:22:00.000Z",
    "added_by": "Sara Sales",
    "inquiry_id": null,
    "feedback": null,
    "end_reason": null,
    "photos": ["https://example.com/car.jpg"],
    "notes_count": 0,
    "documents_count": 0,
    "activity_count": 1,
    "test_drives": [],
    "trade_in": {
      "appraisal_id": "66b2c3d4-6f70-4182-8d34-819200000006",
      "reference": "AP-1002",
      "name": "",
      "status_code": "new_request"
    },
    "row_version": 1,
    "worksheets": []
  }
]
```

### 19.2 Add a vehicle

`POST /leads/:id/vehicle-interests` · Permission `leads.update` · 201

Add an inventory vehicle; one that is already on the lead is returned as it is.

**Payload**

```json
{ "inventory_vehicle_id": "55b2c3d4-6f70-4182-8d34-819200000005", "is_primary": true }
```

| Field                  | Values                  | Required | Rules                               |
| ---------------------- | ----------------------- | -------- | ----------------------------------- |
| `inventory_vehicle_id` | uuid                    | Yes      |                                     |
| `is_primary`           | boolean                 | No       | default `false`                     |
| `interest_level`       | `low`, `medium`, `high` | No       | can be null                         |
| `inquiry_id`           | uuid                    | No       | can be null                         |
| `feedback`             | string                  | No       | can be null; up to 10000 characters |

**Response:** the list of 19.1

### 19.3 Update a vehicle of interest

`PATCH /vehicle-interests/:id` · Permission `leads.update` · 200

Status, interest level, feedback or primary; not_interested needs end_reason.

**Payload**

```json
{ "status": "not_interested", "end_reason": "Too small" }
```

| Field            | Values                                                                                                                          | Required | Rules                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------- |
| `is_primary`     | boolean                                                                                                                         | No       |                                     |
| `status`         | `interested`, `shortlisted`, `test_drive_booked`, `test_driven`, `quoted`, `not_interested`, `vehicle_unavailable`, `purchased` | No       |                                     |
| `interest_level` | `low`, `medium`, `high`                                                                                                         | No       | can be null                         |
| `inquiry_id`     | uuid                                                                                                                            | No       | can be null                         |
| `feedback`       | string                                                                                                                          | No       | can be null; up to 10000 characters |
| `end_reason`     | string                                                                                                                          | No       | can be null; up to 255 characters   |
| `row_version`    | integer                                                                                                                         | No       |                                     |

Send only what changes, at least one field. With `row_version`, a record someone else changed in between is refused with 409.

**Response:** the list of 19.1

**Errors:** 400 Give the reason the customer is not interested

### 19.4 Add a test drive

`POST /vehicle-interests/:id/test-drives` · Permission `leads.update` · 201

Book a test drive, or record one that happened. Every visit is its own drive.

A booked drive needs a visit, so it joins the open appointment of its day. When there is none, an appointment is booked with it (type `test_drive`, purpose `Test Drive`) and a call to confirm it. No appointment is made when the customer is in the showroom and the drive is today, or for a drive that is recorded as in progress or completed. Booking an appointment never makes a test drive.

**Payload**

```json
{ "scheduled_at": "2026-12-30T15:00:00Z" }
```

- `appointment_id` left out: the rule above. An id: the drive joins that appointment. `null`: a drive without an appointment.

| Field            | Values                                                       | Required | Rules                               |
| ---------------- | ------------------------------------------------------------ | -------- | ----------------------------------- |
| `appointment_id` | uuid                                                         | No       | can be null                         |
| `scheduled_at`   | date and time                                                | No       | can be null                         |
| `started_at`     | date and time                                                | No       | can be null                         |
| `completed_at`   | date and time                                                | No       | can be null                         |
| `employee_id`    | uuid                                                         | No       |                                     |
| `feedback`       | string                                                       | No       | can be null; up to 10000 characters |
| `status`         | `booked`, `in_progress`, `completed`, `cancelled`, `no_show` | No       | default `booked`                    |

**Response:** the list of 19.1

**Errors:** 400 Choose the date and time of the test drive; 409 This lead is closed; reopen it first (sold, acquired, bought elsewhere or junk)

### 19.5 Update a test drive

`PATCH /test-drives/:id` · Permission `leads.update` · 200

Start, complete, cancel or move a drive; completed needs its start and end.

The appointment that was booked with the drive follows it: it moves to the new time, and it is cancelled or a no-show when the drive is. It stays when another booked drive uses it. An appointment the user booked always stays.

**Payload**

```json
{
  "status": "completed",
  "started_at": "2026-12-28T11:22:00.000Z",
  "completed_at": "2026-12-28T12:22:00.000Z",
  "feedback": "Loved it"
}
```

| Field            | Values                                                       | Required | Rules                               |
| ---------------- | ------------------------------------------------------------ | -------- | ----------------------------------- |
| `appointment_id` | uuid                                                         | No       | can be null                         |
| `scheduled_at`   | date and time                                                | No       | can be null                         |
| `started_at`     | date and time                                                | No       | can be null                         |
| `completed_at`   | date and time                                                | No       | can be null                         |
| `employee_id`    | uuid                                                         | No       |                                     |
| `feedback`       | string                                                       | No       | can be null; up to 10000 characters |
| `status`         | `booked`, `in_progress`, `completed`, `cancelled`, `no_show` | No       |                                     |
| `row_version`    | integer                                                      | No       |                                     |

Send only what changes, at least one field. With `row_version`, a record someone else changed in between is refused with 409.

**Response:** the list of 19.1

**Errors:** 400 Enter when the drive ended; it cannot be before the start

---

## 20. Tasks

The earliest open task of a lead is its `next_action`.

### 20.1 List tasks

`GET /tasks` · Permission `leads.view` · 200

Tasks by group. view=mine or team (team needs leads.viewAll); lead_id gives every task of that lead.

| Query         | Values                                                                          | Rules                    |
| ------------- | ------------------------------------------------------------------------------- | ------------------------ |
| `view`        | `mine`, `team`                                                                  | optional; default `mine` |
| `task_type`   | `call`, `sms`, `email`, `follow_up`, `collect_documents`, `reschedule`, `other` | optional                 |
| `assigned_to` | uuid                                                                            | optional                 |
| `due`         | `overdue`, `today`, `upcoming`                                                  | optional                 |
| `lead_id`     | uuid                                                                            | optional                 |
| `store_id`    | uuid                                                                            | optional                 |

**Response**

```json
{
  "groups": {
    "overdue": [],
    "today": [
      {
        "id": "88b2c3d4-6f70-4182-8d34-819200000008",
        "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
        "customer": "John Smith",
        "task_type": "email",
        "title": "Send brochure",
        "due_at": "2026-12-28T18:22:00.000Z",
        "is_overdue": false,
        "status": "open",
        "assigned_to": "99b2c3d4-6f70-4182-8d34-819200000009",
        "assigned_to_name": "Sara Sales",
        "completed_at": null,
        "row_version": 1
      }
    ],
    "upcoming": [],
    "done": [
      {
        "id": "00b2c3d4-6f70-4182-8d34-819200000010",
        "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
        "customer": "John Smith",
        "task_type": "sms",
        "title": "Late one",
        "due_at": "2026-12-28T10:22:00.000Z",
        "is_overdue": false,
        "status": "completed",
        "assigned_to": "99b2c3d4-6f70-4182-8d34-819200000009",
        "assigned_to_name": "Sara Sales",
        "completed_at": "2026-12-28T12:22:00.000Z",
        "row_version": 2
      }
    ]
  },
  "tabs": { "mine": 0, "team": null },
  "completed_this_week": 0,
  "on_time_rate": null
}
```

### 20.2 Create a task

`POST /tasks` · Permission `leads.update` · 201

Add a task to a lead; assigned to the lead owner unless assigned_to is sent.

**Payload**

```json
{
  "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
  "title": "Later",
  "task_type": "collect_documents",
  "due_at": "2026-12-30T14:22:00.000Z"
}
```

| Field         | Values                                                                          | Required | Rules                |
| ------------- | ------------------------------------------------------------------------------- | -------- | -------------------- |
| `lead_id`     | uuid                                                                            | Yes      |                      |
| `title`       | string                                                                          | Yes      | up to 160 characters |
| `task_type`   | `call`, `sms`, `email`, `follow_up`, `collect_documents`, `reschedule`, `other` | Yes      |                      |
| `assigned_to` | uuid                                                                            | No       |                      |
| `due_at`      | date and time                                                                   | Yes      |                      |

**Response**

```json
{
  "id": "11b2c3d4-6f70-4182-8d34-819200000011",
  "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
  "customer": "John Smith",
  "task_type": "collect_documents",
  "title": "Later",
  "due_at": "2026-12-30T14:22:00.000Z",
  "is_overdue": false,
  "status": "open",
  "assigned_to": "99b2c3d4-6f70-4182-8d34-819200000009",
  "assigned_to_name": "Sara Sales",
  "completed_at": null,
  "row_version": 1
}
```

### 20.3 Update a task

`PATCH /tasks/:id` · Permission `leads.update` · 200

Change, start, cancel or reopen a task.

**Payload**

```json
{ "status": "cancelled" }
```

| Field         | Values                                                                          | Required | Rules                |
| ------------- | ------------------------------------------------------------------------------- | -------- | -------------------- |
| `title`       | string                                                                          | No       | up to 160 characters |
| `task_type`   | `call`, `sms`, `email`, `follow_up`, `collect_documents`, `reschedule`, `other` | No       |                      |
| `assigned_to` | uuid                                                                            | No       |                      |
| `due_at`      | date and time                                                                   | No       |                      |
| `status`      | `open`, `in_progress`, `completed`, `cancelled`                                 | No       |                      |
| `row_version` | integer                                                                         | No       |                      |

Send only what changes, at least one field. With `row_version`, a record someone else changed in between is refused with 409.

**Response:** the object of 20.2

### 20.4 Complete a task

`POST /tasks/:id/complete` · Permission `leads.update` · 200

Mark a task done; next becomes the next task of the customer.

**Payload**

```json
{ "next": { "task_type": "call", "title": "Call back", "due_at": "2026-12-28T17:22:00.000Z" } }
```

| Field  | Values                                                                                                     | Required | Rules       |
| ------ | ---------------------------------------------------------------------------------------------------------- | -------- | ----------- |
| `next` | object: `task_type` (call, sms, email, follow_up, collect_documents, reschedule, other), `title`, `due_at` | No       | can be null |

**Response:** the object of 20.2

**Errors:** 409 This task is finished; open it again to change it

---

## 21. Appointments

The earliest open appointment of a lead is the `appointment` of the lead row.

### 21.1 Calendar

`GET /appointments` · Permission `leads.view` · 200

Appointments from one day to another (both included) and the people who host them.

| Query              | Values                                                                      | Rules    |
| ------------------ | --------------------------------------------------------------------------- | -------- |
| `from`             | date (`2026-12-28`)                                                         | required |
| `to`               | date (`2026-12-28`)                                                         | required |
| `host_id`          | uuid                                                                        | optional |
| `appointment_type` | `showroom_visit`, `test_drive`, `appraisal`, `finance`, `delivery`, `other` | optional |
| `store_id`         | uuid                                                                        | optional |

**Response**

```json
{
  "items": [
    {
      "id": "77b2c3d4-6f70-4182-8d34-819200000007",
      "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
      "deal_id": null,
      "customer": "John Smith",
      "vehicle": "2022 Honda Civic",
      "appointment_type": "test_drive",
      "purpose": null,
      "starts_at": "2026-12-29T18:22:00.000Z",
      "ends_at": null,
      "duration_minutes": 60,
      "host_id": "99b2c3d4-6f70-4182-8d34-819200000009",
      "host_name": "Sara Sales",
      "status": "completed",
      "state": "left",
      "is_missed": false,
      "checked_in_at": "2026-12-28T12:22:00.000Z",
      "row_version": 5
    }
  ],
  "hosts": [
    { "id": "99b2c3d4-6f70-4182-8d34-819200000009", "name": "Sara Sales", "title": "Owner" }
  ]
}
```

**Errors:** 400 Invalid ISO date; 400 The lowest value cannot be above the highest

### 21.2 Appointments of a lead

`GET /leads/:id/appointments` · Permission `leads.view` · 200

Appointments of a lead, the latest first.

**Response** (a list)

```json
[
  {
    "id": "22b2c3d4-6f70-4182-8d34-819200000012",
    "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
    "deal_id": null,
    "customer": "John Smith",
    "vehicle": "2022 Honda Civic",
    "appointment_type": "finance",
    "purpose": "Finance meeting",
    "starts_at": "2026-12-30T04:22:00.000Z",
    "ends_at": null,
    "duration_minutes": 60,
    "host_id": "99b2c3d4-6f70-4182-8d34-819200000009",
    "host_name": "Sara Sales",
    "status": "booked",
    "state": "not_confirmed",
    "is_missed": false,
    "checked_in_at": null,
    "row_version": 1
  }
]
```

### 21.3 Book an appointment

`POST /leads/:id/appointments` · Permission `leads.update` or `showroom.manage` · 201

Book an appointment; the host is the lead owner unless host_id is sent.

**Payload**

```json
{
  "appointment_type": "test_drive",
  "starts_at": "2026-12-29T12:22:00.000Z",
  "ends_at": "2026-12-29T13:22:00.000Z"
}
```

| Field              | Values                                                                      | Required | Rules                             |
| ------------------ | --------------------------------------------------------------------------- | -------- | --------------------------------- |
| `appointment_type` | `showroom_visit`, `test_drive`, `appraisal`, `finance`, `delivery`, `other` | Yes      |                                   |
| `purpose`          | string                                                                      | No       | can be null; up to 255 characters |
| `host_id`          | uuid                                                                        | No       |                                   |
| `starts_at`        | date and time                                                               | Yes      |                                   |
| `ends_at`          | date and time                                                               | No       | can be null                       |

**Response**

```json
{
  "id": "77b2c3d4-6f70-4182-8d34-819200000007",
  "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
  "deal_id": null,
  "customer": "John Smith",
  "vehicle": "2022 Honda Civic",
  "appointment_type": "test_drive",
  "purpose": null,
  "starts_at": "2026-12-29T12:22:00.000Z",
  "ends_at": "2026-12-29T13:22:00.000Z",
  "duration_minutes": 60,
  "host_id": "99b2c3d4-6f70-4182-8d34-819200000009",
  "host_name": "Sara Sales",
  "status": "booked",
  "state": "not_confirmed",
  "is_missed": false,
  "checked_in_at": null,
  "row_version": 1
}
```

**Errors:** 400 The end must be after the start

### 21.4 Update an appointment

`PATCH /appointments/:id` · Permission `leads.update` or `showroom.manage` · 200

Move, confirm, check in, complete, cancel or mark a no-show. A new start books it again and moves its test drive.

**Payload**

```json
{ "starts_at": "2026-12-29T18:22:00.000Z" }
```

| Field              | Values                                                                      | Required | Rules                             |
| ------------------ | --------------------------------------------------------------------------- | -------- | --------------------------------- |
| `appointment_type` | `showroom_visit`, `test_drive`, `appraisal`, `finance`, `delivery`, `other` | No       |                                   |
| `purpose`          | string                                                                      | No       | can be null; up to 255 characters |
| `host_id`          | uuid                                                                        | No       | can be null                       |
| `starts_at`        | date and time                                                               | No       |                                   |
| `ends_at`          | date and time                                                               | No       | can be null                       |
| `status`           | `booked`, `confirmed`, `checked_in`, `completed`, `no_show`, `cancelled`    | No       |                                   |
| `row_version`      | integer                                                                     | No       |                                   |

Send only what changes, at least one field. With `row_version`, a record someone else changed in between is refused with 409.

**Response:** the object of 21.3

**Errors:** 409 Someone else changed this just now; reload it and try again; 409 This appointment is finished and cannot change

---

## 22. Conversation

Messages and calls are only **recorded**: no SMS, WhatsApp or email provider is connected yet. An outbound message on a channel the customer opted out of is refused.

### 22.1 List messages and calls

`GET /leads/:id/communications` · Permission `leads.view` · 200

Messages and calls of a lead, the oldest first; channel shows one of them.

| Query     | Values                                                      | Rules    |
| --------- | ----------------------------------------------------------- | -------- |
| `channel` | `sms`, `call`, `email`, `whatsapp`, `instagram`, `facebook` | optional |

**Response** (a list)

```json
[
  {
    "id": "33b2c3d4-6f70-4182-8d34-819200000013",
    "lead_id": "44b2c3d4-6f70-4182-8d34-819200000014",
    "channel": "call",
    "direction": "outbound",
    "provider_message_id": null,
    "occurred_at": "2026-12-28T12:23:00.000Z",
    "sender_id": "99b2c3d4-6f70-4182-8d34-819200000009",
    "endpoint": "+1 416 555 0123",
    "subject": null,
    "body": null,
    "delivery_status": null,
    "call_result": "connected",
    "duration_seconds": 95,
    "recording_id": null,
    "row_version": 2,
    "created_at": "2026-12-28T12:23:00.000Z",
    "sender_name": "Sara Sales",
    "attachments": []
  }
]
```

### 22.2 Record a message or a call

`POST /leads/:id/communications` · Permission `leads.update` · 201

Record a message or a call. Nothing is sent to the customer yet: no provider is connected. The same provider_message_id returns the saved record.

**Payload**

```json
{
  "channel": "sms",
  "direction": "inbound",
  "provider_message_id": "EXT-1001",
  "body": "Yes please"
}
```

| Field                 | Values                                                            | Required | Rules                               |
| --------------------- | ----------------------------------------------------------------- | -------- | ----------------------------------- |
| `channel`             | `sms`, `call`, `email`, `whatsapp`, `instagram`, `facebook`       | Yes      |                                     |
| `direction`           | `inbound`, `outbound`                                             | Yes      |                                     |
| `provider_message_id` | string                                                            | No       | can be null; up to 255 characters   |
| `occurred_at`         | date and time                                                     | No       |                                     |
| `sender_id`           | uuid                                                              | No       |                                     |
| `endpoint`            | string                                                            | No       | up to 255 characters                |
| `subject`             | string                                                            | No       | can be null; up to 255 characters   |
| `body`                | string                                                            | No       | can be null; up to 10000 characters |
| `delivery_status`     | `queued`, `sent`, `delivered`, `read`, `failed`, `received`       | No       | can be null                         |
| `attachments`         | list of uuid                                                      | No       | up to 10                            |
| `call_result`         | `connected`, `missed`, `no_answer`, `busy`, `voicemail`, `failed` | No       | can be null                         |
| `duration_seconds`    | integer                                                           | No       | can be null; 0 to 86400             |

**Response**

```json
{
  "id": "55b2c3d4-6f70-4182-8d34-819200000015",
  "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
  "channel": "email",
  "direction": "outbound",
  "provider_message_id": null,
  "occurred_at": "2026-12-28T12:22:00.000Z",
  "sender_id": "99b2c3d4-6f70-4182-8d34-819200000009",
  "endpoint": "john@example.com",
  "subject": null,
  "body": null,
  "delivery_status": null,
  "call_result": null,
  "duration_seconds": null,
  "recording_id": null,
  "row_version": 1,
  "created_at": "2026-12-28T12:22:00.000Z",
  "sender_name": "Sara Sales",
  "attachments": [
    {
      "id": "66b2c3d4-6f70-4182-8d34-819200000016",
      "record_type": "communication",
      "record_id": "55b2c3d4-6f70-4182-8d34-819200000015",
      "request_id": null,
      "category": "message_attachment",
      "name": "a.png",
      "mime_type": "image/png",
      "size": 58,
      "uploaded_by": "Sara Sales",
      "uploaded_at": "2026-12-28T12:22:00.000Z",
      "previous_file_id": null,
      "url": "http://localhost:4000/api/v1/attachments/…/file?expires=…&user=…&signature=…"
    }
  ]
}
```

**Errors:** 400 Write a message or add a file; 409 The customer opted out of this channel; 400 Choose the result of the call

### 22.3 Update a message or a call

`PATCH /communications/:id` · Permission `leads.update` · 200

Delivery status of a message, or result, length and recording of a call.

**Payload**

```json
{ "call_result": "connected", "duration_seconds": 95 }
```

| Field              | Values                                                            | Required | Rules       |
| ------------------ | ----------------------------------------------------------------- | -------- | ----------- |
| `delivery_status`  | `queued`, `sent`, `delivered`, `read`, `failed`, `received`       | No       |             |
| `call_result`      | `connected`, `missed`, `no_answer`, `busy`, `voicemail`, `failed` | No       |             |
| `duration_seconds` | integer                                                           | No       | 0 to 86400  |
| `recording_id`     | uuid                                                              | No       | can be null |
| `row_version`      | integer                                                           | No       |             |

Send only what changes, at least one field. With `row_version`, a record someone else changed in between is refused with 409.

**Response:** the object of 22.2

---

## 23. Inquiries, preferences and requested items

### 23.1 List inquiries

`GET /leads/:id/inquiries` · Permission `leads.view` · 200

Requests the customer sent, the latest first, each with its own source.

**Response** (a list)

```json
[
  {
    "id": "77b2c3d4-6f70-4182-8d34-819200000017",
    "lead_id": "88b2c3d4-6f70-4182-8d34-819200000018",
    "store_id": "99b2c3d4-6f70-4182-8d34-819200000019",
    "received_at": "2026-12-28T12:22:00.000Z",
    "source_id": "website",
    "external_id": null,
    "campaign_id": null,
    "vehicle_interest_id": null,
    "inquiry_type": null,
    "message": null,
    "communication_id": null,
    "row_version": 1,
    "created_at": "2026-12-28T12:22:00.000Z",
    "channel": null,
    "vehicle": null
  }
]
```

### 23.2 Add an inquiry

`POST /leads/:id/inquiries` · Permission `leads.update` · 201

Add an inquiry; the same store, source_id and external_id returns the one already saved.

**Payload**

```json
{
  "source_id": "autotrader",
  "external_id": "EXT-1001",
  "message": "price?",
  "inquiry_type": "price",
  "vehicle_interest_id": "00b2c3d4-6f70-4182-8d34-819200000020",
  "communication_id": "11b2c3d4-6f70-4182-8d34-819200000021"
}
```

| Field                 | Values        | Required | Rules                                      |
| --------------------- | ------------- | -------- | ------------------------------------------ |
| `received_at`         | date and time | No       |                                            |
| `source_id`           | string        | Yes      | A `lead_source` code of 9.7                |
| `external_id`         | string        | No       | can be null; up to 128 characters          |
| `campaign_id`         | string        | No       | A `campaign` code of 9.7; can be null      |
| `vehicle_interest_id` | uuid          | No       | can be null                                |
| `inquiry_type`        | string        | No       | can be null; an `inquiry_type` code of 9.7 |
| `message`             | string        | No       | can be null; up to 10000 characters        |
| `communication_id`    | uuid          | No       | can be null                                |

**Response:** the list of 23.1

**Errors:** 400 when `source_id`, `campaign_id` or `inquiry_type` is not in the lists of 9.7

### 23.3 List preferred vehicles

`GET /leads/:id/vehicle-preferences` · Permission `leads.view` · 200

Vehicles the customer looks for before a stock unit is chosen.

**Response** (a list)

```json
[]
```

### 23.4 Add a preferred vehicle

`POST /leads/:id/vehicle-preferences` · Permission `leads.update` · 201

Add a preferred vehicle; a model needs its make.

**Payload**

```json
{ "make_id": "honda", "model_id": "civic", "model_year": 2022, "body_style": "sedan" }
```

| Field        | Values                                                                                | Required | Rules                                      |
| ------------ | ------------------------------------------------------------------------------------- | -------- | ------------------------------------------ |
| `model_year` | integer                                                                               | No       | can be null; 1900 to 2100                  |
| `make_id`    | string                                                                                | No       | A `vehicle_make` code of 9.7; can be null  |
| `model_id`   | string                                                                                | No       | A `vehicle_model` code of 9.7; can be null |
| `body_style` | `sedan`, `coupe`, `hatchback`, `suv`, `truck`, `van`, `wagon`, `convertible`, `other` | No       | can be null                                |

**Response** (a list)

```json
[
  {
    "id": "22b2c3d4-6f70-4182-8d34-819200000022",
    "lead_id": "44b2c3d4-6f70-4182-8d34-819200000004",
    "model_year": 2022,
    "make_id": "honda",
    "model_id": "civic",
    "body_style": "sedan",
    "row_version": 1,
    "created_at": "2026-12-28T12:22:00.000Z"
  }
]
```

**Errors:** 400 Choose the make of this model

### 23.5 Change a preferred vehicle

`PATCH /vehicle-preferences/:id` · Permission `leads.update` · 200

Change a preferred vehicle.

**Payload**

```json
{ "body_style": "suv" }
```

Fields as in 23.4. Also `row_version` (optional).

**Response:** the list of 23.4

### 23.6 Remove a preferred vehicle

`DELETE /vehicle-preferences/:id` · Permission `leads.update` · 200

Remove a preferred vehicle.

**Payload:** none.

**Response:** the list of 23.3

### 23.7 List requested items

`GET /leads/:id/requested-items` · Permission `leads.view` · 200

Requested documents; fulfilled counts received and verified, total leaves out waived.

**Response**

```json
{ "items": [], "fulfilled": 0, "total": 0 }
```

### 23.8 Request a document

`POST /leads/:id/requested-items` · Permission `leads.update` · 201

Request a document from the customer.

**Payload**

```json
{ "document_type": "job_letter", "due_on": "2027-01-05" }
```

| Field           | Values | Required | Rules                         |
| --------------- | ------ | -------- | ----------------------------- |
| `document_type` | string | Yes      | A `document_type` code of 9.7 |
| `due_on`        | date   | No       | can be null                   |

**Response:** the object of 23.7

**Errors:** 409 This document was already requested; 400 when the document is not in the list of 9.7

### 23.9 Update a requested item

`PATCH /requested-items/:id` · Permission `leads.update` · 200

Change the status or due date; rejected and waived need a reason.

**Payload**

```json
{ "status": "waived", "reason": "n/a" }
```

| Field    | Values                                                    | Required | Rules                             |
| -------- | --------------------------------------------------------- | -------- | --------------------------------- |
| `status` | `requested`, `received`, `verified`, `rejected`, `waived` | No       |                                   |
| `due_on` | date                                                      | No       | can be null                       |
| `reason` | string                                                    | No       | can be null; up to 255 characters |

Send only what changes, at least one field.

**Response:** the object of 23.7

**Errors:** 400 Explain why the document is rejected or waived

---

## 24. Notes, activity and files

Files are private and saved encrypted: PDF, PNG, JPG or WebP, up to 10 MB. `url` of a file works for 15 minutes.

### 24.1 Activity of a lead

`GET /leads/:id/activity` · Permission `leads.view` · 200

What happened on the lead and its records, newest first; filter by record.

| Query         | Values                                                                                                                                                      | Rules                            |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `record_type` | `lead`, `applicant`, `credit_application`, `appraisal`, `appraisal_lien`, `vehicle_interest`, `worksheet_version`, `test_drive`, `communication`, `receipt` | optional                         |
| `record_id`   | uuid                                                                                                                                                        | optional                         |
| `limit`       | integer                                                                                                                                                     | optional; 1 to 200; default `50` |

**Response** (a list)

```json
[
  {
    "id": "33b2c3d4-6f70-4182-8d34-819200000023",
    "record_type": "lead",
    "record_id": "44b2c3d4-6f70-4182-8d34-819200000004",
    "event_code": "item_status",
    "occurred_at": "2026-12-28T12:22:00.000Z",
    "actor": "Sara Sales",
    "summary": "item status: Insurance: received",
    "changes": null
  }
]
```

### 24.2 List files

`GET /leads/:id/attachments` · Permission `leads.view` · 200

Files of a lead and of its records; credit, applicant and receipt files need credit.viewSensitive.

| Query         | Values                                                                                                                                                      | Rules    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `record_type` | `lead`, `applicant`, `credit_application`, `appraisal`, `appraisal_lien`, `vehicle_interest`, `worksheet_version`, `test_drive`, `communication`, `receipt` | optional |
| `record_id`   | uuid                                                                                                                                                        | optional |

**Response** (a list)

```json
[
  {
    "id": "44b2c3d4-6f70-4182-8d34-819200000024",
    "record_type": "appraisal",
    "record_id": "55b2c3d4-6f70-4182-8d34-819200000025",
    "request_id": null,
    "category": "lien_payoff_statement",
    "name": "a.png",
    "mime_type": "image/png",
    "size": 58,
    "uploaded_by": "Sara Sales",
    "uploaded_at": "2026-12-28T12:22:00.000Z",
    "previous_file_id": null,
    "url": "http://localhost:4000/api/v1/attachments/…/file?expires=…&user=…&signature=…"
  }
]
```

### 24.3 Upload a file

`POST /leads/:id/attachments` · Permission `leads.update` · 201 · `multipart/form-data`

Upload one private file (form field "file", 10 MB, PDF/PNG/JPG/WebP) to the lead or one of its records.

| Query              | Values                                                                                                                                                      | Rules                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `record_type`      | `lead`, `applicant`, `credit_application`, `appraisal`, `appraisal_lien`, `vehicle_interest`, `worksheet_version`, `test_drive`, `communication`, `receipt` | optional; default `lead` |
| `record_id`        | uuid                                                                                                                                                        | optional                 |
| `category`         | string                                                                                                                                                      | required                 |
| `request_id`       | uuid                                                                                                                                                        | optional                 |
| `previous_file_id` | uuid                                                                                                                                                        | optional                 |

**Payload:** form field `file`

**Response**

```json
{
  "id": "66b2c3d4-6f70-4182-8d34-819200000016",
  "record_type": "lead",
  "record_id": "44b2c3d4-6f70-4182-8d34-819200000004",
  "request_id": null,
  "category": "other_customer_document",
  "name": "a.png",
  "mime_type": "image/png",
  "size": 58,
  "uploaded_by": "Sara Sales",
  "uploaded_at": "2026-12-28T12:22:00.000Z",
  "previous_file_id": null,
  "url": "http://localhost:4000/api/v1/attachments/…/file?expires=…&user=…&signature=…"
}
```

### 24.4 Remove a file

`DELETE /attachments/:id` · Permission `leads.update` · 200

Remove a file.

**Payload:** none.

**Response:** `null`

### 24.5 Open a file

`GET /attachments/:id/file` · **Signed link** · 200

The file itself; url of an attachment is this link, signed for 15 minutes.

| Query       | Values  | Rules    |
| ----------- | ------- | -------- |
| `expires`   | integer | required |
| `user`      | uuid    | required |
| `signature` | string  | required |

**Response:** the file itself.

### 24.6 List notes

`GET /leads/:id/notes` · Permission `leads.view` · 200

Notes of the lead, pinned first, then newest; record_type shows the notes of one kind of record. Credit notes need credit.viewSensitive.

| Query         | Values                                                                                           | Rules    |
| ------------- | ------------------------------------------------------------------------------------------------ | -------- |
| `record_type` | `lead`, `credit_application`, `appraisal`, `vehicle_interest`, `worksheet_version`, `test_drive` | optional |
| `record_id`   | uuid                                                                                             | optional |

**Response** (a list)

```json
[
  {
    "id": "66b2c3d4-6f70-4182-8d34-819200000026",
    "record_type": "lead",
    "record_id": "88b2c3d4-6f70-4182-8d34-819200000018",
    "body": "Two",
    "author": "Sara Sales",
    "is_pinned": true,
    "is_mine": true,
    "mentions": [],
    "at": "2026-12-28T12:22:00.000Z"
  }
]
```

### 24.7 Add a note

`POST /leads/:id/notes` · Permission `leads.update` · 201

Add a note to the lead or one of its records; a pinned one unpins the other.

**Payload**

```json
{ "body": "secret staff", "mentioned_user_ids": ["99b2c3d4-6f70-4182-8d34-819200000009"] }
```

| Field                | Values                                                                                           | Required | Rules                 |
| -------------------- | ------------------------------------------------------------------------------------------------ | -------- | --------------------- |
| `body`               | string                                                                                           | Yes      | up to 1000 characters |
| `is_pinned`          | boolean                                                                                          | No       | default `false`       |
| `mentioned_user_ids` | list of uuid                                                                                     | No       | up to 20              |
| `record_type`        | `lead`, `credit_application`, `appraisal`, `vehicle_interest`, `worksheet_version`, `test_drive` | No       | default `lead`        |
| `record_id`          | uuid                                                                                             | No       |                       |

**Response**

```json
{
  "id": "77b2c3d4-6f70-4182-8d34-819200000027",
  "record_type": "lead",
  "record_id": "44b2c3d4-6f70-4182-8d34-819200000004",
  "body": "secret staff",
  "author": "Sara Sales",
  "is_pinned": false,
  "is_mine": true,
  "mentions": [{ "id": "99b2c3d4-6f70-4182-8d34-819200000009", "name": "Sara Sales" }],
  "at": "2026-12-28T12:22:00.000Z"
}
```

### 24.8 Update a note

`PATCH /leads/:id/notes/:noteId` · Permission `leads.update` · 200

Pin or unpin a note; only the author can change its text.

**Payload**

```json
{ "body": "One b" }
```

| Field                | Values       | Required | Rules                 |
| -------------------- | ------------ | -------- | --------------------- |
| `body`               | string       | No       | up to 1000 characters |
| `is_pinned`          | boolean      | No       |                       |
| `mentioned_user_ids` | list of uuid | No       | up to 20              |

Send only what changes, at least one field.

**Response:** the object of 24.7

---

## 25. Credit application

One application per lead. Changing it needs `credit.viewSensitive`; without it a user sees only the status, the decision and the down payment. The SIN and licence number are saved encrypted and shown masked.

### 25.1 Get the credit application

`GET /leads/:id/credit-application` · Permission `leads.view` · 200

The credit application of the lead, or null. Without credit.viewSensitive only the status, decision and down payment.

**Response**

```json
{
  "id": "88b2c3d4-6f70-4182-8d34-819200000028",
  "lead_id": "88b2c3d4-6f70-4182-8d34-819200000018",
  "status": "draft",
  "application_date": null,
  "lender_id": null,
  "lender_name": null,
  "decision_date": null,
  "approved_amount": null,
  "interest_rate_pct": null,
  "term_months": null,
  "estimated_payment": null,
  "payment_frequency": null,
  "conditions": [],
  "decision_notes": null,
  "approval_expiry": null,
  "is_approval_expired": false,
  "applicants": [
    {
      "id": "99b2c3d4-6f70-4182-8d34-819200000029",
      "role": "primary",
      "relationship": null,
      "customer_id": "00b2c3d4-6f70-4182-8d34-819200000030",
      "first_name": "John",
      "middle_name": null,
      "last_name": "Smith",
      "income_verification": "unverified",
      "consent_status": "not_requested",
      "date_of_birth": null,
      "marital_status": null,
      "licence_number": null,
      "licence_province": null,
      "licence_expiry": null,
      "is_licence_expired": null,
      "sin": null,
      "residency_status": null,
      "permit_expiry": null,
      "permit_remaining_months": null,
      "months_in_country": null,
      "gross_monthly_income": null,
      "pay_frequency": null,
      "other_monthly_income": null,
      "other_income_description": null,
      "total_monthly_income": null,
      "income_comments": null,
      "consent_at": null,
      "consent_evidence": null,
      "credit_reports": [],
      "income_proof": [],
      "job_letters": [],
      "bank_statements": [],
      "other_files": [],
      "equifax_score": null,
      "transunion_score": null,
      "credit_rating": null,
      "report_date": null,
      "credit_comments": null,
      "paystubs_available": null,
      "addresses": [],
      "employment": []
    }
  ],
  "down_payment_required": null,
  "down_payment_received": 0,
  "down_payment_status": "unknown",
  "down_payment_outstanding": null,
  "documents": [],
  "notes": [],
  "can_see_details": false,
  "updated_at": "2026-12-28T12:22:00.000Z",
  "updated_by": "Sara Sales",
  "row_version": 2
}
```

A home in `addresses` has `housing_status`, `landlord_name` and `monthly_housing_payment`. The file lists of an applicant are filled by the category of the file (25.8).

### 25.2 Start the credit application

`POST /leads/:id/credit-application` · Permission `leads.update` · 201

Start the application of the lead; when there is one already, that one is returned.

**Payload:** none.

**Response:** the object of 25.1

### 25.3 Update the credit application

`PATCH /leads/:id/credit-application` · Permission `credit.viewSensitive` · 200

Change the status, the decision of the lender and the required down payment.

**Payload**

```json
{
  "status": "conditional",
  "lender_id": "11b2c3d4-6f70-4182-8d34-819200000031",
  "decision_date": "2026-12-18",
  "conditions": ["down_payment"],
  "down_payment_required": 5000
}
```

| Field                   | Values                                                                                                                                                            | Required | Rules                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------- |
| `status`                | `draft`, `requested`, `received`, `in_review`, `missing_information`, `pre_qualified`, `submitted`, `conditional`, `approved`, `declined`, `withdrawn`, `expired` | No       |                                     |
| `application_date`      | date                                                                                                                                                              | No       | can be null                         |
| `lender_id`             | uuid                                                                                                                                                              | No       | can be null                         |
| `decision_date`         | date                                                                                                                                                              | No       | can be null                         |
| `approved_amount`       | number                                                                                                                                                            | No       | can be null; 0 to 99999999          |
| `interest_rate_pct`     | number                                                                                                                                                            | No       | can be null; 0 to 100               |
| `term_months`           | integer                                                                                                                                                           | No       | can be null; 1 to 120               |
| `estimated_payment`     | number                                                                                                                                                            | No       | can be null; 0 to 99999999          |
| `payment_frequency`     | `weekly`, `bi_weekly`, `semi_monthly`, `monthly`                                                                                                                  | No       | can be null                         |
| `conditions`            | list of `down_payment`, `proof_of_income`, `job_letter`, `statements`, `co_signer`, `other`                                                                       | No       | up to 6                             |
| `decision_notes`        | string                                                                                                                                                            | No       | can be null; up to 10000 characters |
| `approval_expiry`       | date                                                                                                                                                              | No       | can be null                         |
| `down_payment_required` | number                                                                                                                                                            | No       | can be null; 0 to 99999999          |
| `row_version`           | integer                                                                                                                                                           | No       |                                     |

Send only what changes, at least one field. With `row_version`, a record someone else changed in between is refused with 409.

**Response:** the object of 25.1

### 25.4 Add a co-applicant or co-signer

`POST /leads/:id/credit-application/applicants` · Permission `credit.viewSensitive` · 201

Add a co-applicant or co-signer.

**Payload**

```json
{
  "relationship": "spouse",
  "first_name": "Sam",
  "last_name": "Smith",
  "sin": "046 454 286",
  "gross_monthly_income": 4000,
  "addresses": [
    {
      "address_type": "current_home",
      "housing_status": "rent",
      "duration_months": 12,
      "place": {
        "street_address": "1 King",
        "city": "Toronto",
        "province": "ON",
        "postal_code": "M5V 2T6"
      }
    }
  ]
}
```

| Field                      | Values                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Required | Rules                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------- |
| `relationship`             | `spouse`, `partner`, `parent`, `child`, `sibling`, `friend`, `other`                                                                                                                                                                                                                                                                                                                                                                                    | Yes      |                                     |
| `customer_id`              | uuid                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `first_name`               | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Yes      | up to 100 characters                |
| `middle_name`              | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 100 characters   |
| `last_name`                | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Yes      | up to 100 characters                |
| `date_of_birth`            | date                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `marital_status`           | `single`, `married`, `common_law`, `separated`, `divorced`, `widowed`, `other`                                                                                                                                                                                                                                                                                                                                                                          | No       | can be null                         |
| `licence_number`           | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 40 characters    |
| `licence_province`         | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 255 characters   |
| `licence_expiry`           | date                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `sin`                      | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null                         |
| `residency_status`         | `citizen`, `permanent_resident`, `work_permit`, `study_permit`, `other`                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null                         |
| `permit_expiry`            | date                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `months_in_country`        | integer                                                                                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null; 0 to 1200              |
| `gross_monthly_income`     | number                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; 0 to 99999999          |
| `pay_frequency`            | `weekly`, `bi_weekly`, `semi_monthly`, `monthly`, `annual`, `irregular`                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null                         |
| `other_monthly_income`     | number                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; 0 to 99999999          |
| `other_income_description` | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 255 characters   |
| `income_verification`      | `unverified`, `pending`, `verified`, `unable_to_verify`                                                                                                                                                                                                                                                                                                                                                                                                 | No       |                                     |
| `income_comments`          | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 10000 characters |
| `consent_status`           | `not_requested`, `requested`, `granted`, `declined`, `revoked`                                                                                                                                                                                                                                                                                                                                                                                          | No       |                                     |
| `consent_evidence`         | uuid                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `equifax_score`            | integer                                                                                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null; 0 to 900               |
| `transunion_score`         | integer                                                                                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null; 0 to 900               |
| `credit_rating`            | `excellent`, `good`, `fair`, `poor`, `unrated`                                                                                                                                                                                                                                                                                                                                                                                                          | No       | can be null                         |
| `report_date`              | date                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `credit_comments`          | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 10000 characters |
| `paystubs_available`       | `yes`, `no`, `unknown`                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null                         |
| `addresses`                | list of objects: `id` (optional), `address_type` (current_home, previous_home), `duration_months`, `place` {`country_code` (optional), `street_address`, `unit_number` (optional), `city`, `province` (optional), `postal_code` (optional)}                                                                                                                                                                                                             | No       | up to 10                            |
| `employment`               | list of objects: `id` (optional), `period` (current, previous), `employer_name` (optional), `occupation` (optional), `employment_type` (full_time, part_time, contract, seasonal, self_employed, retired, unemployed, other), `duration_months` (optional), `employer_phone` (optional), `employer_address` (optional) {`country_code` (optional), `street_address`, `unit_number` (optional), `city`, `province` (optional), `postal_code` (optional)} | No       | up to 10                            |
| `role`                     | `co_applicant`, `co_signer`                                                                                                                                                                                                                                                                                                                                                                                                                             | No       | default `co_applicant`              |

**Response:** the object of 25.1

**Errors:** 400 Choose a province or territory

Each home in `addresses` also takes `housing_status` (`rent`, `own`, `mortgage`, `live_with_family`, `other`; required for `current_home`: 400 Choose the residence status of the current home), `landlord_name` and `monthly_housing_payment`.

### 25.5 Update an applicant

`PATCH /leads/:id/credit-application/applicants/:applicantId` · Permission `credit.viewSensitive` · 200

Change an applicant. addresses and employment replace the whole list.

**Payload**

```json
{ "sin": "046 454 286" }
```

| Field                      | Values                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Required | Rules                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------- |
| `relationship`             | `spouse`, `partner`, `parent`, `child`, `sibling`, `friend`, `other`                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `customer_id`              | uuid                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `first_name`               | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | up to 100 characters                |
| `middle_name`              | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 100 characters   |
| `last_name`                | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | up to 100 characters                |
| `date_of_birth`            | date                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `marital_status`           | `single`, `married`, `common_law`, `separated`, `divorced`, `widowed`, `other`                                                                                                                                                                                                                                                                                                                                                                          | No       | can be null                         |
| `licence_number`           | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 40 characters    |
| `licence_province`         | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 255 characters   |
| `licence_expiry`           | date                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `sin`                      | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null                         |
| `residency_status`         | `citizen`, `permanent_resident`, `work_permit`, `study_permit`, `other`                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null                         |
| `permit_expiry`            | date                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `months_in_country`        | integer                                                                                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null; 0 to 1200              |
| `gross_monthly_income`     | number                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; 0 to 99999999          |
| `pay_frequency`            | `weekly`, `bi_weekly`, `semi_monthly`, `monthly`, `annual`, `irregular`                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null                         |
| `other_monthly_income`     | number                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; 0 to 99999999          |
| `other_income_description` | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 255 characters   |
| `income_verification`      | `unverified`, `pending`, `verified`, `unable_to_verify`                                                                                                                                                                                                                                                                                                                                                                                                 | No       |                                     |
| `income_comments`          | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 10000 characters |
| `consent_status`           | `not_requested`, `requested`, `granted`, `declined`, `revoked`                                                                                                                                                                                                                                                                                                                                                                                          | No       |                                     |
| `consent_evidence`         | uuid                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `equifax_score`            | integer                                                                                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null; 0 to 900               |
| `transunion_score`         | integer                                                                                                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null; 0 to 900               |
| `credit_rating`            | `excellent`, `good`, `fair`, `poor`, `unrated`                                                                                                                                                                                                                                                                                                                                                                                                          | No       | can be null                         |
| `report_date`              | date                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No       | can be null                         |
| `credit_comments`          | string                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null; up to 10000 characters |
| `paystubs_available`       | `yes`, `no`, `unknown`                                                                                                                                                                                                                                                                                                                                                                                                                                  | No       | can be null                         |
| `addresses`                | list of objects: `id` (optional), `address_type` (current_home, previous_home), `duration_months`, `place` {`country_code` (optional), `street_address`, `unit_number` (optional), `city`, `province` (optional), `postal_code` (optional)}                                                                                                                                                                                                             | No       | up to 10                            |
| `employment`               | list of objects: `id` (optional), `period` (current, previous), `employer_name` (optional), `occupation` (optional), `employment_type` (full_time, part_time, contract, seasonal, self_employed, retired, unemployed, other), `duration_months` (optional), `employer_phone` (optional), `employer_address` (optional) {`country_code` (optional), `street_address`, `unit_number` (optional), `city`, `province` (optional), `postal_code` (optional)} | No       | up to 10                            |
| `role`                     | `co_applicant`, `co_signer`                                                                                                                                                                                                                                                                                                                                                                                                                             | No       |                                     |

Send only what changes, at least one field.

**Response:** the object of 25.1

Each home in `addresses` also takes `housing_status` (`rent`, `own`, `mortgage`, `live_with_family`, `other`; required for `current_home`: 400 Choose the residence status of the current home), `landlord_name` and `monthly_housing_payment`.

### 25.6 Remove a co-applicant or co-signer

`DELETE /leads/:id/credit-application/applicants/:applicantId` · Permission `credit.viewSensitive` · 200

Remove a co-applicant or co-signer.

**Payload:** none.

**Response:** the object of 25.1

**Errors:** 400 The primary applicant keeps its role

### 25.7 Show the full SIN or licence number

`POST /leads/:id/credit-application/applicants/:applicantId/reveal` · Permission `credit.viewSensitive` · 201

The full SIN or licence number; every look is written to the activity.

**Payload**

```json
{ "field": "sin" }
```

| Field   | Values                  | Required | Rules |
| ------- | ----------------------- | -------- | ----- |
| `field` | `sin`, `licence_number` | Yes      |       |

**Response**

```json
{ "value": "046 454 286" }
```

### 25.8 Add a credit document

`POST /leads/:id/credit-application/documents` · Permission `credit.viewSensitive` · 201 · `multipart/form-data`

Add a document (form field "file"), to the application or to one applicant.

| Query          | Values | Rules                         |
| -------------- | ------ | ----------------------------- |
| `applicant_id` | uuid   | optional                      |
| `category`     | string | optional; up to 64 characters |

**Payload:** form field `file`

**Response:** the object of 25.1

**Errors:** 400 This document category does not fit the record

### 25.9 Remove a credit document

`DELETE /leads/:id/credit-application/documents/:documentId` · Permission `credit.viewSensitive` · 200

Remove a document.

**Payload:** none.

**Response:** the object of 25.1

### 25.10 Add a finance note

`POST /leads/:id/credit-application/notes` · Permission `credit.viewSensitive` · 201

Add a finance note; only people with credit.viewSensitive see it.

**Payload**

```json
{ "body": "Call bank" }
```

| Field  | Values | Required | Rules                 |
| ------ | ------ | -------- | --------------------- |
| `body` | string | Yes      | up to 1000 characters |

**Response:** the object of 25.1

### 25.11 List lenders

`GET /lenders` · Permission `leads.view` · 200

Active lenders of the dealership; all=true lists the inactive ones too.

| Query | Values  | Rules                     |
| ----- | ------- | ------------------------- |
| `all` | boolean | optional; default `false` |

**Response** (a list)

```json
[{ "id": "11b2c3d4-6f70-4182-8d34-819200000031", "name": "TD Auto Finance", "is_active": true }]
```

### 25.12 Add a lender

`POST /lenders` · Permission `dealership.manage` · 201

Add a lender.

**Payload**

```json
{ "name": "TD Auto Finance" }
```

| Field  | Values | Required | Rules                |
| ------ | ------ | -------- | -------------------- |
| `name` | string | Yes      | up to 120 characters |

**Response**

```json
{ "id": "11b2c3d4-6f70-4182-8d34-819200000031", "name": "TD Auto Finance", "is_active": true }
```

### 25.13 Update a lender

`PATCH /lenders/:id` · Permission `dealership.manage` · 200

Rename a lender, or make it active or inactive.

**Payload**

```json
{ "is_active": false }
```

| Field       | Values  | Required | Rules                |
| ----------- | ------- | -------- | -------------------- |
| `name`      | string  | No       | up to 120 characters |
| `is_active` | boolean | No       |                      |

Send only what changes, at least one field.

**Response:** the object of 25.12

---

## 26. Appraisals

One appraisal per customer vehicle. Setting `has_trade: "yes"` on a lead opens the first Trade appraisal. `net_equity` = accepted offer − total payoff.

### 26.1 List appraisals

`GET /leads/:id/appraisals` · Permission `leads.view` · 200

Appraisals of the lead, one per customer vehicle, the oldest first.

**Response** (a list)

```json
[
  {
    "id": "55b2c3d4-6f70-4182-8d34-819200000025",
    "lead_id": "22b2c3d4-6f70-4182-8d34-819200000032",
    "customer_id": "00b2c3d4-6f70-4182-8d34-819200000030",
    "reference": "AP-1001",
    "status_code": "accepted",
    "type_code": "trade",
    "source_id": "website",
    "appraiser_id": "99b2c3d4-6f70-4182-8d34-819200000009",
    "appraisal_date": "2026-12-18",
    "message": null,
    "vin": "1HGCM82633A004352",
    "year": 2018,
    "make": "Ford",
    "model": "Focus",
    "trim": null,
    "odometer_km": 90000,
    "transmission": null,
    "drivetrain": null,
    "fuel_type": null,
    "seats": null,
    "exterior_colour": null,
    "interior_colour": null,
    "key_count": null,
    "feature_ids": [],
    "ownership_document_id": null,
    "inspection_report_id": null,
    "carfax_report": null,
    "mechanical_condition": null,
    "interior_condition": null,
    "exterior_condition": null,
    "tire_condition": null,
    "brake_condition": null,
    "warning_lights": null,
    "painted_repaired": null,
    "accident_history": null,
    "recon_items": null,
    "expected_price": null,
    "market_low": null,
    "market_high": null,
    "wholesale_value": null,
    "retail_potential": null,
    "recon_estimate": null,
    "approved_value": null,
    "row_version": 4,
    "created_at": "2026-12-28T12:22:00.000Z",
    "updated_at": "2026-12-28T12:22:00.000Z",
    "liens": [
      {
        "id": "33b2c3d4-6f70-4182-8d34-819200000033",
        "ownership_status": "financed",
        "registered_owner": null,
        "lender_name": "TD",
        "loan_balance": null,
        "payoff_amount": 14000,
        "payoff_valid_until": "2027-01-07",
        "verification_status": "verified",
        "payoff_statement_id": "44b2c3d4-6f70-4182-8d34-819200000024",
        "row_version": 2,
        "created_at": "2026-12-28T12:22:00.000Z",
        "updated_at": "2026-12-28T12:22:00.000Z",
        "is_payoff_expired": false
      }
    ],
    "offers": [
      {
        "id": "44b2c3d4-6f70-4182-8d34-819200000034",
        "stage": "final",
        "amount": 13500,
        "expires_on": null,
        "response": "accepted",
        "comments": null,
        "row_version": 1,
        "created_at": "2026-12-28T12:22:00.000Z",
        "updated_at": "2026-12-28T12:22:00.000Z",
        "is_expired": false,
        "offered_by": "Sara Sales",
        "offered_at": "2026-12-28T12:22:00.000Z"
      }
    ],
    "photos": [],
    "accepted_value": 13500,
    "total_payoff": 14000,
    "net_equity": -500,
    "appraiser_name": "Sara Sales",
    "photo_items": [],
    "inspection_url": null,
    "documents": [
      {
        "id": "44b2c3d4-6f70-4182-8d34-819200000024",
        "record_type": "appraisal",
        "record_id": "55b2c3d4-6f70-4182-8d34-819200000025",
        "request_id": null,
        "category": "lien_payoff_statement",
        "name": "a.png",
        "mime_type": "image/png",
        "size": 58,
        "uploaded_by": "Sara Sales",
        "uploaded_at": "2026-12-28T12:22:00.000Z",
        "previous_file_id": null,
        "url": "http://localhost:4000/api/v1/attachments/…/file?expires=…&user=…&signature=…"
      }
    ],
    "notes": []
  }
]
```

### 26.2 Add an appraisal

`POST /leads/:id/appraisals` · Permission `leads.update` · 201

Add an appraisal; it starts at New Request with you as the appraiser.

**Payload**

```json
{
  "type_code": "trade",
  "year": 2019,
  "make": "Mazda",
  "model": "3",
  "odometer_km": 80000,
  "expected_price": 12000
}
```

| Field                  | Values                                                                           | Required | Rules                                    |
| ---------------------- | -------------------------------------------------------------------------------- | -------- | ---------------------------------------- |
| `type_code`            | `trade`, `only_sell`                                                             | No       | can be null                              |
| `source_id`            | string                                                                           | No       | A `lead_source` code of 9.7; can be null |
| `appraiser_id`         | uuid                                                                             | No       | can be null                              |
| `appraisal_date`       | date                                                                             | No       | can be null                              |
| `message`              | string                                                                           | No       | can be null; up to 10000 characters      |
| `vin`                  | string                                                                           | No       | can be null; up to 20 characters         |
| `year`                 | integer                                                                          | No       | can be null; 1900 to 2100                |
| `make`                 | string                                                                           | No       | can be null; up to 255 characters        |
| `model`                | string                                                                           | No       | can be null; up to 255 characters        |
| `trim`                 | string                                                                           | No       | can be null; up to 255 characters        |
| `odometer_km`          | integer                                                                          | No       | can be null; 0 to 9999999                |
| `transmission`         | `automatic`, `manual`, `cvt`, `dual_clutch`, `single_speed`, `other`, `unknown`  | No       | can be null                              |
| `drivetrain`           | `fwd`, `rwd`, `awd`, `4wd`, `other`, `unknown`                                   | No       | can be null                              |
| `fuel_type`            | `gasoline`, `diesel`, `hybrid`, `plug_in_hybrid`, `electric`, `other`, `unknown` | No       | can be null                              |
| `seats`                | integer                                                                          | No       | can be null; 1 to 100                    |
| `exterior_colour`      | string                                                                           | No       | can be null; up to 255 characters        |
| `interior_colour`      | string                                                                           | No       | can be null; up to 255 characters        |
| `key_count`            | integer                                                                          | No       | can be null; 0 to 50                     |
| `feature_ids`          | list of string                                                                   | No       | `vehicle_feature` codes of 9.7, up to 50 |
| `carfax_report`        | URL                                                                              | No       | can be null; up to 500 characters        |
| `mechanical_condition` | `excellent`, `good`, `fair`, `poor`, `uninspected`                               | No       | can be null                              |
| `interior_condition`   | `excellent`, `good`, `fair`, `poor`, `uninspected`                               | No       | can be null                              |
| `exterior_condition`   | `excellent`, `good`, `fair`, `poor`, `uninspected`                               | No       | can be null                              |
| `tire_condition`       | string                                                                           | No       | can be null; up to 10000 characters      |
| `brake_condition`      | string                                                                           | No       | can be null; up to 10000 characters      |
| `warning_lights`       | string                                                                           | No       | can be null; up to 10000 characters      |
| `painted_repaired`     | string                                                                           | No       | can be null; up to 10000 characters      |
| `accident_history`     | `unknown`, `none_reported`, `reported`, `multiple_reported`                      | No       | can be null                              |
| `recon_items`          | string                                                                           | No       | can be null; up to 10000 characters      |
| `expected_price`       | number                                                                           | No       | can be null; 0 to 99999999               |
| `market_low`           | number                                                                           | No       | can be null; 0 to 99999999               |
| `market_high`          | number                                                                           | No       | can be null; 0 to 99999999               |
| `wholesale_value`      | number                                                                           | No       | can be null; 0 to 99999999               |
| `retail_potential`     | number                                                                           | No       | can be null; 0 to 99999999               |
| `recon_estimate`       | number                                                                           | No       | can be null; 0 to 99999999               |
| `approved_value`       | number                                                                           | No       | can be null; 0 to 99999999               |

**Response**

```json
{
  "id": "55b2c3d4-6f70-4182-8d34-819200000035",
  "lead_id": "66b2c3d4-6f70-4182-8d34-819200000036",
  "reference": "AP-1003",
  "status_code": "new_request",
  "type_code": "trade",
  "source_id": "website",
  "appraiser_id": "99b2c3d4-6f70-4182-8d34-819200000009",
  "appraisal_date": null,
  "message": null,
  "vin": null,
  "year": 2019,
  "make": "Mazda",
  "model": "3",
  "trim": null,
  "odometer_km": 80000,
  "transmission": null,
  "drivetrain": null,
  "fuel_type": null,
  "seats": null,
  "exterior_colour": null,
  "interior_colour": null,
  "key_count": null,
  "feature_ids": [],
  "ownership_document_id": null,
  "inspection_report_id": null,
  "carfax_report": null,
  "mechanical_condition": null,
  "interior_condition": null,
  "exterior_condition": null,
  "tire_condition": null,
  "brake_condition": null,
  "warning_lights": null,
  "painted_repaired": null,
  "accident_history": null,
  "recon_items": null,
  "expected_price": 12000,
  "market_low": null,
  "market_high": null,
  "wholesale_value": null,
  "retail_potential": null,
  "recon_estimate": null,
  "approved_value": null,
  "row_version": 1,
  "created_at": "2026-12-28T12:22:00.000Z",
  "updated_at": "2026-12-28T12:22:00.000Z",
  "liens": [],
  "offers": [],
  "photos": [],
  "accepted_value": null,
  "total_payoff": null,
  "net_equity": null,
  "appraiser_name": "Sara Sales",
  "photo_items": [],
  "inspection_url": null,
  "documents": [],
  "notes": []
}
```

### 26.3 Update an appraisal

`PATCH /appraisals/:id` · Permission `leads.update` · 200

Change an appraisal; liens replaces the list, a row with its id is kept.

**Payload**

```json
{
  "vin": "1HGCM82633A004352",
  "year": 2018,
  "make": "Ford",
  "model": "Focus",
  "odometer_km": 90000,
  "appraiser_id": "99b2c3d4-6f70-4182-8d34-819200000009",
  "appraisal_date": "2026-12-18",
  "liens": [
    {
      "ownership_status": "financed",
      "lender_name": "TD",
      "payoff_amount": 8200,
      "payoff_valid_until": "2027-01-07",
      "verification_status": "pending"
    }
  ]
}
```

| Field                  | Values                                                                                                                                                                                                                                                                                                                                                              | Required | Rules                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------- |
| `type_code`            | `trade`, `only_sell`                                                                                                                                                                                                                                                                                                                                                | No       | can be null                              |
| `source_id`            | string                                                                                                                                                                                                                                                                                                                                                              | No       | A `lead_source` code of 9.7; can be null |
| `appraiser_id`         | uuid                                                                                                                                                                                                                                                                                                                                                                | No       | can be null                              |
| `appraisal_date`       | date                                                                                                                                                                                                                                                                                                                                                                | No       | can be null                              |
| `message`              | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 10000 characters      |
| `vin`                  | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 20 characters         |
| `year`                 | integer                                                                                                                                                                                                                                                                                                                                                             | No       | can be null; 1900 to 2100                |
| `make`                 | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 255 characters        |
| `model`                | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 255 characters        |
| `trim`                 | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 255 characters        |
| `odometer_km`          | integer                                                                                                                                                                                                                                                                                                                                                             | No       | can be null; 0 to 9999999                |
| `transmission`         | `automatic`, `manual`, `cvt`, `dual_clutch`, `single_speed`, `other`, `unknown`                                                                                                                                                                                                                                                                                     | No       | can be null                              |
| `drivetrain`           | `fwd`, `rwd`, `awd`, `4wd`, `other`, `unknown`                                                                                                                                                                                                                                                                                                                      | No       | can be null                              |
| `fuel_type`            | `gasoline`, `diesel`, `hybrid`, `plug_in_hybrid`, `electric`, `other`, `unknown`                                                                                                                                                                                                                                                                                    | No       | can be null                              |
| `seats`                | integer                                                                                                                                                                                                                                                                                                                                                             | No       | can be null; 1 to 100                    |
| `exterior_colour`      | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 255 characters        |
| `interior_colour`      | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 255 characters        |
| `key_count`            | integer                                                                                                                                                                                                                                                                                                                                                             | No       | can be null; 0 to 50                     |
| `feature_ids`          | list of string                                                                                                                                                                                                                                                                                                                                                      | No       | `vehicle_feature` codes of 9.7, up to 50 |
| `carfax_report`        | URL                                                                                                                                                                                                                                                                                                                                                                 | No       | can be null; up to 500 characters        |
| `mechanical_condition` | `excellent`, `good`, `fair`, `poor`, `uninspected`                                                                                                                                                                                                                                                                                                                  | No       | can be null                              |
| `interior_condition`   | `excellent`, `good`, `fair`, `poor`, `uninspected`                                                                                                                                                                                                                                                                                                                  | No       | can be null                              |
| `exterior_condition`   | `excellent`, `good`, `fair`, `poor`, `uninspected`                                                                                                                                                                                                                                                                                                                  | No       | can be null                              |
| `tire_condition`       | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 10000 characters      |
| `brake_condition`      | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 10000 characters      |
| `warning_lights`       | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 10000 characters      |
| `painted_repaired`     | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 10000 characters      |
| `accident_history`     | `unknown`, `none_reported`, `reported`, `multiple_reported`                                                                                                                                                                                                                                                                                                         | No       | can be null                              |
| `recon_items`          | string                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; up to 10000 characters      |
| `expected_price`       | number                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; 0 to 99999999               |
| `market_low`           | number                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; 0 to 99999999               |
| `market_high`          | number                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; 0 to 99999999               |
| `wholesale_value`      | number                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; 0 to 99999999               |
| `retail_potential`     | number                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; 0 to 99999999               |
| `recon_estimate`       | number                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; 0 to 99999999               |
| `approved_value`       | number                                                                                                                                                                                                                                                                                                                                                              | No       | can be null; 0 to 99999999               |
| `status_code`          | `new_request`, `contacted`, `appraised`, `offer_given`, `negotiating`, `accepted`, `lost_price_low`, `lost_sold_elsewhere`, `no_response`                                                                                                                                                                                                                           | No       | can be null                              |
| `liens`                | list of objects: `id` (optional), `ownership_status` (owned_outright, financed, leased, other, unknown), `registered_owner` (optional), `lender_name` (optional), `loan_balance` (optional), `payoff_amount` (optional), `payoff_valid_until` (optional), `verification_status` (optional) (pending, verified, disputed, no_lien), `payoff_statement_id` (optional) | No       | up to 10                                 |
| `row_version`          | integer                                                                                                                                                                                                                                                                                                                                                             | No       |                                          |

Send only what changes, at least one field. With `row_version`, a record someone else changed in between is refused with 409.

**Response:** the object of 26.2

### 26.4 Present an offer

`POST /appraisals/:id/offers` · Permission `leads.update` · 201

Present an amount. An accepted offer accepts the appraisal and declines the one before.

**Payload**

```json
{ "stage": "final", "amount": 13500, "response": "accepted" }
```

| Field        | Values                                                        | Required | Rules                               |
| ------------ | ------------------------------------------------------------- | -------- | ----------------------------------- |
| `stage`      | `initial`, `revised`, `final`                                 | Yes      |                                     |
| `amount`     | number                                                        | Yes      | 0.01 to 99999999                    |
| `expires_on` | date                                                          | No       | can be null                         |
| `response`   | `pending`, `countered`, `accepted`, `declined`, `no_response` | No       | default `pending`                   |
| `comments`   | string                                                        | No       | can be null; up to 10000 characters |

**Response:** the object of 26.2

### 26.5 Answer of the customer to an offer

`PATCH /appraisals/:id/offers/:offerId` · Permission `leads.update` · 200

The answer of the customer to an offer.

**Payload**

```json
{ "response": "countered", "comments": "Wants more" }
```

| Field      | Values                                                        | Required | Rules                               |
| ---------- | ------------------------------------------------------------- | -------- | ----------------------------------- |
| `response` | `pending`, `countered`, `accepted`, `declined`, `no_response` | No       |                                     |
| `comments` | string                                                        | No       | can be null; up to 10000 characters |

Send only what changes, at least one field.

**Response:** the object of 26.2

### 26.6 Add a photo

`POST /appraisals/:id/photos` · Permission `leads.update` · 201 · `multipart/form-data`

Add a photo (form field "file").

| Query       | Values                                                                         | Rules                     |
| ----------- | ------------------------------------------------------------------------------ | ------------------------- |
| `view_code` | `front`, `driver_side`, `passenger_side`, `back`, `dash`, `interior`, `damage` | optional; default `front` |

**Payload:** form field `file`

**Response:** the object of 26.2

### 26.7 Add an appraisal document

`POST /appraisals/:id/documents` · Permission `leads.update` · 201 · `multipart/form-data`

Add a document (form field "file"); an inspection, CARFAX or ownership document becomes the one of the appraisal.

| Query      | Values | Rules                                                             |
| ---------- | ------ | ----------------------------------------------------------------- |
| `category` | string | optional; up to 64 characters; default `other_appraisal_document` |

**Payload:** form field `file`

**Response:** the object of 26.2

### 26.8 Remove an appraisal document or photo

`DELETE /appraisals/:id/documents/:documentId` · Permission `leads.update` · 200

Remove a document or photo.

**Payload:** none.

**Response:** the object of 26.2

### 26.9 Add an appraisal note

`POST /appraisals/:id/notes` · Permission `leads.update` · 201

Add an appraisal note.

**Payload**

```json
{ "body": "Clean car" }
```

| Field  | Values | Required | Rules                 |
| ------ | ------ | -------- | --------------------- |
| `body` | string | Yes      | up to 1000 characters |

**Response:** the object of 26.2

---

## 27. Worksheets and quotes

A worksheet belongs to one vehicle of interest. The server works out every total; a presented version never changes again, a new version is made instead. Approving needs `quotes.approve`.

### 27.1 Quotes of a vehicle

`GET /vehicle-interests/:id/worksheets` · Permission `leads.view` · 200

Quotes of one vehicle of interest: every version, the newest first.

**Response** (a list)

```json
[
  {
    "id": "22b2c3d4-6f70-4182-8d34-819200000002",
    "worksheet_id": "77b2c3d4-6f70-4182-8d34-819200000037",
    "version_number": 2,
    "status": "converted",
    "purchase_type": "finance",
    "credit_application_id": "88b2c3d4-6f70-4182-8d34-819200000038",
    "payment_option_id": "99b2c3d4-6f70-4182-8d34-819200000039",
    "vehicle_snapshot": {
      "vin": "2HGFE2F50RH000001",
      "make": "Honda",
      "name": "2022 Honda Civic",
      "trim": "",
      "year": 2022,
      "model": "Civic",
      "odometer_km": 0,
      "stock_number": "A1001"
    },
    "approved_by": null,
    "approved_at": null,
    "presented_at": "2026-12-28T12:22:00.000Z",
    "expires_on": null,
    "responded_at": "2026-12-28T12:22:00.000Z",
    "response_notes": null,
    "advertised_price": 28000,
    "selling_price": 27000,
    "appraisal_id": "55b2c3d4-6f70-4182-8d34-819200000025",
    "trade_value": 13500,
    "payoff_amount": 8200,
    "tax_profile_id": "00b2c3d4-6f70-4182-8d34-819200000040",
    "tax_rate_percent": 0,
    "licensing": 0,
    "down_payment": 5000,
    "deposit_received": 1000,
    "created_by": "Sara Sales",
    "row_version": 4,
    "created_at": "2026-12-28T12:22:00.000Z",
    "updated_at": "2026-12-28T12:22:00.000Z",
    "lines": [
      {
        "id": "11b2c3d4-6f70-4182-8d34-819200000041",
        "charge_type": "product",
        "category": "gap",
        "product_id": null,
        "label": "GAP",
        "is_selected": true,
        "amount": 2000,
        "tax_code": "taxable"
      }
    ],
    "options": [
      {
        "id": "99b2c3d4-6f70-4182-8d34-819200000039",
        "lender_id": null,
        "calculation_profile_id": "standard",
        "terms_source": "estimate",
        "rate_percent": 6.99,
        "term_months": 72,
        "frequency": "bi_weekly",
        "principal": 18700,
        "payment_count": 156,
        "payment_amount": 146.92,
        "final_payment": 146.94,
        "total_payments": 22919.54,
        "borrowing_cost": 4219.54,
        "is_selected": true
      }
    ],
    "discount": 1000,
    "product_total": 2000,
    "fee_total": 0,
    "subtotal": 29000,
    "tax_total": 0,
    "trade_tax_credit": 0,
    "purchase_total": 29000,
    "trade_equity": 5300,
    "net_price": 23700,
    "amount_financed": 18700,
    "balance_due": 4000,
    "worksheet_number": "WS-1001",
    "latest_version_id": "22b2c3d4-6f70-4182-8d34-819200000002",
    "vehicle_interest_id": "11b2c3d4-6f70-4182-8d34-819200000001",
    "deal_id": "D1",
    "total": 18700,
    "payment_amount": 146.92,
    "payment_frequency": "bi_weekly",
    "apr_percent": 6.99,
    "term_months": 72,
    "is_expired": false
  }
]
```

### 27.2 Start a worksheet

`POST /vehicle-interests/:id/worksheets` · Permission `leads.update` · 201

Start a worksheet with version 1; price, purchase type and credit come from the records.

**Payload**

```json
{}
```

| Field             | Values                                                                                                                                                                                                                                                                                                                                  | Required | Rules                |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------- |
| `purchase_type`   | `cash`, `finance`                                                                                                                                                                                                                                                                                                                       | No       |                      |
| `selling_price`   | number                                                                                                                                                                                                                                                                                                                                  | No       | 0 to 99999999        |
| `appraisal_id`    | uuid                                                                                                                                                                                                                                                                                                                                    | No       | can be null          |
| `tax_profile_id`  | uuid                                                                                                                                                                                                                                                                                                                                    | No       | can be null          |
| `licensing`       | number                                                                                                                                                                                                                                                                                                                                  | No       | 0 to 99999999        |
| `down_payment`    | number                                                                                                                                                                                                                                                                                                                                  | No       | 0 to 99999999        |
| `expires_on`      | date                                                                                                                                                                                                                                                                                                                                    | No       | can be null          |
| `lines`           | list of objects: `charge_type` (product, other_fees), `category` (optional) (basic_safety, essential_package, extended_warranty, gap, anti_theft, rust_protection, tire_protection), `product_id` (optional) (a `product` code of 9.7), `label`, `is_selected` (optional), `amount` (optional), `tax_code` (optional) (taxable, exempt) | No       | up to 50             |
| `options`         | list of objects: `lender_id` (optional), `calculation_profile_id` (optional; `standard`), `terms_source` (optional) (estimate, lender_decision), `rate_percent`, `term_months`, `frequency` (weekly, bi_weekly, semi_monthly, monthly)                                                                                                  | No       | up to 10             |
| `selected_option` | integer                                                                                                                                                                                                                                                                                                                                 | No       | can be null; 0 to 10 |

**Response:** the list of 27.1

### 27.3 Versions of a worksheet

`GET /worksheets/:id` · Permission `leads.view` · 200

Every version of one worksheet, the newest first.

**Response:** the list of 27.1

### 27.4 New version

`POST /worksheets/:id/versions` · Permission `leads.update` · 201

A new draft copied from the latest version; the one before keeps its numbers.

**Payload**

```json
{ "selling_price": 27000 }
```

Fields as in 27.2.

**Response:** the list of 27.1

### 27.5 Convert to a deal

`POST /worksheets/:id/convert` · Permission `leads.update` · 201

Save the DMS deal of the accepted version; a retry returns the deal saved first.

**Payload**

```json
{ "deal_id": "D1" }
```

| Field     | Values | Required | Rules                |
| --------- | ------ | -------- | -------------------- |
| `deal_id` | string | Yes      | up to 128 characters |

**Response:** the list of 27.1

**Errors:** 409 Only an accepted version can become a deal

### 27.6 Update a draft

`PATCH /worksheet-versions/:id` · Permission `leads.update` · 200

Change a draft. lines and options replace the list; the totals are worked out again.

**Payload**

```json
{
  "selling_price": 28000,
  "appraisal_id": "55b2c3d4-6f70-4182-8d34-819200000025",
  "tax_profile_id": "00b2c3d4-6f70-4182-8d34-819200000040",
  "down_payment": 5000,
  "licensing": 0,
  "lines": [
    {
      "charge_type": "product",
      "category": "gap",
      "product_id": null,
      "label": "GAP",
      "is_selected": true,
      "amount": 2000,
      "tax_code": "taxable"
    }
  ],
  "options": [{ "rate_percent": 6.99, "term_months": 72, "frequency": "bi_weekly" }],
  "selected_option": 0
}
```

Fields as in 27.2. Also `row_version` (optional).

**Response**

```json
{
  "id": "22b2c3d4-6f70-4182-8d34-819200000042",
  "worksheet_id": "77b2c3d4-6f70-4182-8d34-819200000037",
  "version_number": 1,
  "status": "draft",
  "purchase_type": "finance",
  "credit_application_id": "88b2c3d4-6f70-4182-8d34-819200000038",
  "payment_option_id": "33b2c3d4-6f70-4182-8d34-819200000043",
  "vehicle_snapshot": null,
  "approved_by": null,
  "approved_at": null,
  "presented_at": null,
  "expires_on": null,
  "responded_at": null,
  "response_notes": null,
  "advertised_price": 28000,
  "selling_price": 28000,
  "appraisal_id": "55b2c3d4-6f70-4182-8d34-819200000025",
  "trade_value": 13500,
  "payoff_amount": 8200,
  "tax_profile_id": "00b2c3d4-6f70-4182-8d34-819200000040",
  "tax_rate_percent": 0,
  "licensing": 0,
  "down_payment": 5000,
  "deposit_received": 1000,
  "created_by": "Sara Sales",
  "row_version": 2,
  "created_at": "2026-12-28T12:22:00.000Z",
  "updated_at": "2026-12-28T12:22:00.000Z",
  "lines": [
    {
      "id": "44b2c3d4-6f70-4182-8d34-819200000044",
      "charge_type": "product",
      "category": "gap",
      "product_id": null,
      "label": "GAP",
      "is_selected": true,
      "amount": 2000,
      "tax_code": "taxable"
    }
  ],
  "options": [
    {
      "id": "33b2c3d4-6f70-4182-8d34-819200000043",
      "lender_id": null,
      "calculation_profile_id": "standard",
      "terms_source": "estimate",
      "rate_percent": 6.99,
      "term_months": 72,
      "frequency": "bi_weekly",
      "principal": 19700,
      "payment_count": 156,
      "payment_amount": 154.78,
      "final_payment": 154.05,
      "total_payments": 24144.95,
      "borrowing_cost": 4444.95,
      "is_selected": true
    }
  ],
  "discount": 0,
  "product_total": 2000,
  "fee_total": 0,
  "subtotal": 30000,
  "tax_total": 0,
  "trade_tax_credit": 0,
  "purchase_total": 30000,
  "trade_equity": 5300,
  "net_price": 24700,
  "amount_financed": 19700,
  "balance_due": 4000,
  "worksheet_number": "WS-1001",
  "latest_version_id": "22b2c3d4-6f70-4182-8d34-819200000002",
  "vehicle_interest_id": "11b2c3d4-6f70-4182-8d34-819200000001",
  "deal_id": null,
  "total": 19700,
  "payment_amount": 154.78,
  "payment_frequency": "bi_weekly",
  "apr_percent": 6.99,
  "term_months": 72,
  "is_expired": false
}
```

**Errors:** 409 This version was presented and cannot change; make a new version

### 27.7 Change the status

`POST /worksheet-versions/:id/status` · Permission `leads.update` · 201

Send for approval, approve (quotes.approve), present, negotiate, accept, decline or expire.

**Payload**

```json
{ "status": "pending_approval" }
```

| Field            | Values                                                                                                 | Required | Rules                               |
| ---------------- | ------------------------------------------------------------------------------------------------------ | -------- | ----------------------------------- |
| `status`         | `draft`, `pending_approval`, `approved`, `presented`, `negotiating`, `accepted`, `declined`, `expired` | Yes      |                                     |
| `response_notes` | string                                                                                                 | No       | can be null; up to 10000 characters |

**Response:** the object of 27.6

### 27.8 List tax profiles

`GET /tax-profiles` · Permission `leads.view` · 200

Active tax profiles; all=true lists the inactive ones too.

| Query | Values  | Rules                     |
| ----- | ------- | ------------------------- |
| `all` | boolean | optional; default `false` |

**Response** (a list)

```json
[
  {
    "id": "00b2c3d4-6f70-4182-8d34-819200000040",
    "name": "HST Ontario",
    "rate_percent": 0,
    "has_trade_credit": true,
    "is_active": true
  }
]
```

### 27.9 Add a tax profile

`POST /tax-profiles` · Permission `dealership.manage` · 201

Add a tax profile.

**Payload**

```json
{ "name": "HST Ontario", "rate_percent": 0 }
```

| Field              | Values  | Required | Rules                |
| ------------------ | ------- | -------- | -------------------- |
| `name`             | string  | Yes      | up to 120 characters |
| `rate_percent`     | number  | Yes      | 0 to 100             |
| `has_trade_credit` | boolean | No       | default `true`       |

**Response**

```json
{
  "id": "00b2c3d4-6f70-4182-8d34-819200000040",
  "name": "HST Ontario",
  "rate_percent": 0,
  "has_trade_credit": true,
  "is_active": true
}
```

### 27.10 Update a tax profile

`PATCH /tax-profiles/:id` · Permission `dealership.manage` · 200

Change a tax profile; saved quotes keep the rate they were made with.

**Payload**

```json
{ "rate_percent": 14 }
```

| Field              | Values  | Required | Rules                |
| ------------------ | ------- | -------- | -------------------- |
| `name`             | string  | No       | up to 120 characters |
| `rate_percent`     | number  | No       | 0 to 100             |
| `has_trade_credit` | boolean | No       |                      |
| `is_active`        | boolean | No       |                      |

Send only what changes, at least one field.

**Response:** the object of 27.9

---

## 28. Receipts

The verified receipts with `counts_as_down` make the down payment received on the credit application and quotes.

### 28.1 List receipts

`GET /leads/:id/receipts` · Permission `leads.view` · 200

Money received on the lead, newest first, with the verified totals.

**Response**

```json
{
  "items": [
    {
      "id": "55b2c3d4-6f70-4182-8d34-819200000045",
      "lead_id": "88b2c3d4-6f70-4182-8d34-819200000018",
      "store_id": "99b2c3d4-6f70-4182-8d34-819200000019",
      "credit_application_id": "88b2c3d4-6f70-4182-8d34-819200000028",
      "vehicle_interest_id": null,
      "external_ref": "EXT-1001",
      "source": "manual",
      "kind": "down_payment",
      "amount": 500,
      "status": "verified",
      "counts_as_down": true,
      "original_receipt_id": null,
      "paid_at": "2026-12-28T12:22:00.000Z",
      "proof_id": null,
      "allocation_note": null,
      "created_by": "99b2c3d4-6f70-4182-8d34-819200000009",
      "updated_by": "99b2c3d4-6f70-4182-8d34-819200000009",
      "row_version": 2,
      "created_at": "2026-12-28T12:22:00.000Z",
      "updated_at": "2026-12-28T12:22:00.000Z"
    }
  ],
  "verified_total": 500,
  "down_payment_received": 500
}
```

### 28.2 Record a receipt

`POST /leads/:id/receipts` · Permission `credit.viewSensitive` · 201

Record a payment or a refund; the same store, source and external_ref returns the saved receipt.

**Payload**

```json
{
  "external_ref": "EXT-1001",
  "source": "manual",
  "kind": "deposit",
  "amount": 1000,
  "status": "verified",
  "counts_as_down": true,
  "vehicle_interest_id": "11b2c3d4-6f70-4182-8d34-819200000001",
  "paid_at": "2026-12-28T12:22:00.000Z"
}
```

| Field                 | Values                              | Required | Rules                               |
| --------------------- | ----------------------------------- | -------- | ----------------------------------- |
| `external_ref`        | string                              | Yes      | up to 128 characters                |
| `source`              | `dms`, `accounting`, `manual`       | Yes      |                                     |
| `kind`                | `deposit`, `down_payment`, `refund` | Yes      |                                     |
| `amount`              | number                              | Yes      | 0.01 to 99999999                    |
| `status`              | `pending`, `verified`               | No       | default `pending`                   |
| `counts_as_down`      | boolean                             | No       | default `false`                     |
| `vehicle_interest_id` | uuid                                | No       | can be null                         |
| `original_receipt_id` | uuid                                | No       | can be null                         |
| `paid_at`             | date and time                       | Yes      |                                     |
| `allocation_note`     | string                              | No       | can be null; up to 10000 characters |

**Response**

```json
{
  "id": "66b2c3d4-6f70-4182-8d34-819200000046",
  "lead_id": "22b2c3d4-6f70-4182-8d34-819200000032",
  "store_id": "99b2c3d4-6f70-4182-8d34-819200000019",
  "credit_application_id": "88b2c3d4-6f70-4182-8d34-819200000038",
  "vehicle_interest_id": "11b2c3d4-6f70-4182-8d34-819200000001",
  "external_ref": "EXT-1001",
  "source": "manual",
  "kind": "deposit",
  "amount": 1000,
  "status": "verified",
  "counts_as_down": true,
  "original_receipt_id": null,
  "paid_at": "2026-12-28T12:22:00.000Z",
  "proof_id": null,
  "allocation_note": null,
  "created_by": "99b2c3d4-6f70-4182-8d34-819200000009",
  "updated_by": "99b2c3d4-6f70-4182-8d34-819200000009",
  "row_version": 1,
  "created_at": "2026-12-28T12:22:00.000Z",
  "updated_at": "2026-12-28T12:22:00.000Z"
}
```

**Errors:** 400 The refunds cannot be more than the original payment

### 28.3 Update a receipt

`PATCH /receipts/:id` · Permission `credit.viewSensitive` · 200

Verify or void a receipt, or move its money to another vehicle of the lead with a note.

**Payload**

```json
{ "status": "verified" }
```

| Field                 | Values                          | Required | Rules                               |
| --------------------- | ------------------------------- | -------- | ----------------------------------- |
| `status`              | `pending`, `verified`, `voided` | No       |                                     |
| `counts_as_down`      | boolean                         | No       |                                     |
| `vehicle_interest_id` | uuid                            | No       | can be null                         |
| `proof_id`            | uuid                            | No       | can be null                         |
| `allocation_note`     | string                          | No       | can be null; up to 10000 characters |
| `row_version`         | integer                         | No       |                                     |

Send only what changes, at least one field. With `row_version`, a record someone else changed in between is refused with 409.

**Response:** the object of 28.2

---

## 29. Allowed values

| Name                                                                             | Values                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lead `status_code`                                                               | `not_contacted`, `follow_up_required`, `returning_later`, `attempted_1`, `attempted_2`, `attempted_3`, `attempted_4`, `working`, `junk_lead`, `vehicle_not_available`, `budget_too_low`, `in_finance`, `pre_qualified`, `not_qualified`, `bought_elsewhere`, `sold`, `only_sell`, `acquired`, `appointment_booked` |
| Lead `source_id`, `subsource_id`, `campaign_id`, `inquiry_type`, `document_type` | The lists of the dealership, see [9.7](#97-lists-of-the-lead-screens)                                                                                                                                                                                                                                              |
| Lead `purchase_type`                                                             | `cash`, `finance`, `undecided`, or null                                                                                                                                                                                                                                                                            |
| `journey_stage`                                                                  | A step of the dealership, see [9.7](#97-lists-of-the-lead-screens). Built in: `created`, `contacted`, `appointment`, `visit`, `test_drive`, `numbers`, `sold`                                                                                                                                                      |
| `purchase_timeframe`                                                             | `today`, `this_week`, `this_month`, `one_to_three_months`, `later`, `undecided`, or null                                                                                                                                                                                                                           |
| `next_action.type`                                                               | `call`, `message`, `email`, `task`                                                                                                                                                                                                                                                                                 |
| Document `status`                                                                | `received`, `requested`, `missing`                                                                                                                                                                                                                                                                                 |
| Vehicle `availability`                                                           | `in_stock`, `in_transit`, `reserved`, `sold`, `unavailable`                                                                                                                                                                                                                                                        |
| File `category`: lead                                                            | `drivers_license`, `insurance`, `identity_document`, `other_customer_document`                                                                                                                                                                                                                                     |
| File `category`: applicant, credit application                                   | `proof_of_income`, `job_letter`, `bank_statement`, `credit_consent`, `credit_report`, `other_supporting_document`                                                                                                                                                                                                  |
| File `category`: vehicle of interest, quote, test drive                          | `vehicle_photo`, `test_drive_document`, `presented_quote`, `accepted_quote`, `other_vehicle_document`                                                                                                                                                                                                              |
| File `category`: appraisal                                                       | `ownership_document`, `lien_payoff_statement`, `carfax_report`, `inspection_report`, `vehicle_photo`, `damage_photo`, `other_appraisal_document`                                                                                                                                                                   |
| File `category`: communication                                                   | `message_attachment`, `call_recording`                                                                                                                                                                                                                                                                             |
| File `category`: receipt                                                         | `deposit_receipt`, `down_payment_receipt`, `refund_confirmation`                                                                                                                                                                                                                                                   |
| Vehicle `condition`                                                              | `new`, `used`                                                                                                                                                                                                                                                                                                      |
| API key `scopes`                                                                 | `leads`, `customers`, `inventory`, `deals`                                                                                                                                                                                                                                                                         |

**Permissions a dealership role can have**

`dashboard.view`, `leads.view`, `leads.viewAll`, `leads.create`, `leads.update`, `leads.delete`, `leads.assign`, `leads.markSold`, `credit.viewSensitive`, `quotes.approve`, `opportunities.view`, `deals.view`, `customers.view`, `inventory.view`, `appointments.view`, `appointments.book`, `showroom.manage`, `tasks.view`, `bdcQueue.view`, `bdcQueue.work`, `conversations.view`, `teamChat.view`, `reports.view`, `reports.team`, `integrations.manage`, `users.invite`, `roles.manage`, `roles.view`, `dealership.manage`
