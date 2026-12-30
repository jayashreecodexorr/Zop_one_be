# CRM API

Multi-tenant CRM backend for car dealerships: NestJS 12 (Fastify), TypeScript, PostgreSQL (Prisma), MongoDB (Mongoose).
A dealership is a tenant (`dealer_id`) with one location and one Owner login.

## Setup

You need Node.js 26, a PostgreSQL database and a MongoDB database.

1. `npm install`
2. Copy `.env.example` to `.env` and fill it in.
3. `npm run prisma:generate`
4. `npm run migration` applies new migrations (`prisma migrate deploy`) and adds missing roles
   (seed). Run it after every update; it never deletes data.
5. `npm run dev`

Do not run `npm run prisma:migrate` (`migrate dev`) or `prisma db push` against the shared database: new
migrations are written as files and only ever added, never edited.

API: `http://localhost:4000/api/v1`. Swagger: `http://localhost:4000/api/docs`.

After changing `prisma/schema.prisma`, write a new migration folder with
`npx prisma migrate diff --from-schema <previous schema copy> --to-schema prisma/schema.prisma --script`. Keep it
additive (new columns nullable or with a default, old rows filled in the same file), then run step 3 and step 4.

### Environment variables

| Name                                                   | Meaning                                                                                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`                                             | `development`, `test` or `production`. In production the refresh cookie needs HTTPS                                                  |
| `PORT`                                                 | API port, default 4000                                                                                                               |
| `APP_URL`                                              | Frontend address, used for CORS and email links                                                                                      |
| `PUBLIC_URL`                                           | Address of this API, used in logo links. Default `http://localhost:PORT`                                                             |
| `SWAGGER_ENABLED`                                      | `true` shows Swagger. Use `false` in production                                                                                      |
| `DATABASE_URL`                                         | PostgreSQL connection                                                                                                                |
| `MONGO_URL`                                            | MongoDB connection. The API does not start without it                                                                                |
| `JWT_ACCESS_SECRET`                                    | Random secret, at least 32 characters                                                                                                |
| `DATA_ENCRYPTION_KEY`                                  | Encrypts SINs, licence numbers and files. 64 hex characters, the same everywhere; never change it                                    |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Mail server. Gmail needs an App Password                                                                                             |
| `MAIL_FROM`                                            | Sender address                                                                                                                       |
| `OWNER_PASSWORD`                                       | Optional. First password of owners created without an invite (`send_invite: false`). The same for all, so leave it out in production |
| `APP_NAME`                                             | Product name in emails and Swagger, default `CRM`. Never written in code                                                             |
| `APP_TIME_ZONE`                                        | Time zone for "today" (appointments today), default `America/Toronto`                                                                |

### Other commands

`npm run build`, `npm start`, `npm run lint`, `npm run format`, `npm run typecheck`, `npm test`

## First use

1. Create the first super admin with `POST /auth/signup` (`name`, `email`, `password`), right after deploying.
   It works only while there is no super admin; later ones are invited from the Master Panel.
2. Log in with `POST /auth/login`. A super admin gets the Master Panel; everyone else the dealership they used last.
3. Upload a logo with `POST /admin/tenants/logo` (optional), then create a dealership with `POST /admin/tenants`:
   `name` (unique), `owner` (`name`, `email`, `phone`), `logo_url`, `location` (`name`, `street_address`, `city`, `country`, `postal_code`). The dealership starts
   as `INVITED` and the owner gets an invite link (72 hours, one use). The owner email must not be a login yet (409);
   one login works in one dealership, and others are reached through linked accounts. `PATCH /admin/tenants/{id}`
   takes the same body and changes the dealership's location. With `send_invite: false` no email is sent: the
   dealership is `ACTIVE` and the owner logs in with `OWNER_PASSWORD`.
4. The owner opens the link: `GET /auth/invites/{token}` tells the page whether the email already has a password
   (`has_account`). `POST /auth/accept-invite` sends the token with `password` and `confirm_password` only when it has none. The
   dealership becomes `ACTIVE` and the owner logs in. `POST /admin/tenants/{id}/resend-invite` sends a new link.

## Sessions

- The access token lasts 15 minutes and is never stored. The refresh token is an HttpOnly cookie; the database keeps
  only its SHA-256 hash. Every refresh gives a new one, and a device is logged out after 30 days without use.
- A token is one of: `platform` (Master Panel), `tenant` (one dealership) or `view` (a super admin looking at a
  dealership read-only). `POST /auth/accounts/switch` and `POST /admin/view-sessions` move the device and return a
  new access token.
- What a device may reach is read from the database on every refresh. A deactivated dealership or user
  is locked out within 15 minutes.
- Every request also checks the device's session: a logged-out device stops at once (401 AUTH_INVALID). In a
  dealership the member's role is read again, so a changed role or edited permissions count from the next request.
- Disabling a member or giving them another role ends their sessions in that dealership: the next request and the
  refresh get 401 `SESSION_ENDED` with the reason in `details`. A disabled member's login is 403 `ACCOUNT_INACTIVE`.
- A read-only view refuses every change except routes marked `@AllowInView()`. An open view of a dealership is
  reused for one hour.

**Passwords**: `POST /auth/forgot-password` emails an OTP (10 minutes, 5 tries, at most 5 OTPs per hour) and returns a
`token`; `POST /auth/reset-password` takes `token`, `otp` and `password` and logs out all devices. The answer is the same
for an unknown email. `POST /auth/change-password` needs the current password, refuses the same one and logs out the
other devices.

## Linked accounts

- An Owner (`dealership.manage`) adds another dealership login with `POST /auth/accounts/link` (`email`, `password`)
  and works in it right away. No password is stored: the link keeps the linked user's `credential_version`.
- `GET /auth/accounts` lists the login of the device (`origin`) and its links; `POST /auth/accounts/switch`
  (`user_id`) moves into a link without a password, or back with the origin's id. Tokens in a link carry
  `origin_user_id`; the audit log records the origin as the person.
- Links are one-way. A new password of the linked user stops the link (409 `LINK_REAUTH_REQUIRED`) until
  someone signs in again with the link call. A refresh moves a device out of a link that no longer works.
- Changing the password inside a link is refused; switch back first. No unlink yet.

## Partner API

- `POST /integrations/generate-key` (`integrations.manage`): `name`, `scopes` (leads, customers, inventory, deals),
  `expires_in_days` (null, 90, 365). The answer holds the full key (`pk_…`) once; only its SHA-256 hash is stored.
- Product and partner names are never in routes or code: the name comes from `APP_NAME`, partners are "partners".
- Partners call `/partner/*` with `Authorization: Bearer <key>`. The key's dealership (and its location) owns the data.
  401 wrong, revoked or expired key; 403 missing scope or deactivated dealership; 429 over 60 calls a minute per key
  (counted in memory, per server); 413 over 5 MB.
- Every accepted call is first saved as it came in MongoDB (`partner_requests`, Authorization masked), then
  processed. Kept 30 days, failed calls 90 days. The same `Idempotency-Key` returns the earlier answer.
- `POST /partner/inventory`: 1–500 vehicles as any JSON (a list, a list in a wrapper, or one vehicle), up to 5 MB.
  Each vehicle's complete JSON is kept in `inventory_records`; the columns the CRM uses are read from it. Known field
  names are in `vehicle-fields.constants.ts` (the CSV import uses the same list). Names of one partner go in the
  `mapping` of its `inventory_sources` row: `PATCH /integrations/inventory-sources/{id}`, no code change.
- A source is made by the first inventory call of a key. A new mapping marks its records `pending` and reads them again
  in the background; a restart goes on with them. Failed vehicles keep their JSON and the reason.
- Matched by the partner's id, then stock number, then VIN. An older `updated_at` never replaces a newer one, and the
  same JSON again changes nothing. One sync of a dealership runs at a time (PostgreSQL advisory lock).
- Not built yet: the key list, rotate, revoke, the on/off switch, stats, the request log API, and the leads,
  customers and deals partner endpoints.

## Leads

- `POST /leads` creates a lead. A customer with the same phone (last 10 digits) or email is reused, so one person
  is saved once per dealership; `customer_id` picks one directly. The customer, lead, vehicles, trade-in, pinned note
  and first log entry are saved in one transaction. The answer has `is_existing_customer` (true when the customer was
  found again or picked).
- Required: `first_name` and a phone or an email. Optional: `owner_id` (null = the creator), `bdc_ids`, `subsource_id`, `campaign_id`, `lead_type`, `profile` (budget,
  payment goal, `max_down_payment`, `purchase_timeframe`; null = not known), `trade_in` (`vehicle`, `trade_value`, `payoff_amount`),
  `vehicles` (`inventory_vehicle_id` from the inventory of the dealership), `purchase_type` (`cash`, `finance`, `undecided`).
- `store_id` must be one of the user's locations; a user with one location may leave it out.
- `GET /leads` (tabs, filters, sort, `store_id` in the query), `GET /leads/stats`, `GET /customers`
  and `GET /inventory` show only the locations of the user (all of them for an Owner, General
  Manager or a super admin's view). Junk leads are hidden unless `status_code=junk_lead`. Lead rows carry `status_code` and `purchase_type`.
- `GET /customers`: `filter` (all, open_lead, no_open_lead, new_this_month by created date in `APP_TIME_ZONE`), `sort`
  (last_activity default, name, since), page; rows with `leads_count`, `open_leads_count`, `last_activity_at`, `created_at`,
  and `counts` per filter. `GET /customers/:id`: the customer and their leads in your locations (id, status,
  journey_stage (a step code), source_id, primary `vehicle`, owner, created_at), newest first; 404 outside your locations.
- `GET /inventory` filters: `search`, `availability`, `is_available` (true = in stock or in transit, false = sold), `condition`,
  `make`, `min_days`/`max_days` (days in stock), `min_price`/`max_price`, `min_km`/`max_km` (both ends included; min above
  max is 400), `sort` (`days_in_stock`, `advertised_price`, `odometer_km`, `year`, `created_at`, `updated_at`; `-` = high to low; newest
  first by default; no odometer comes last). Rows have `exterior_colour`, `odometer_km` (null when not sent), `advertised_price`, `availability`, `stocked_at`, `days_in_stock` (from the created date), `lead_count`, `created_at`, `updated_at`.
- `GET /inventory/:id` (leads.view): the list row + `photos`, `leads` (your locations, newest activity first: id, name,
  status_code, journey_stage, journey_label, owner, last_activity_at), `timeline` (added, updated or sold, each lead; newest first) and
  `extra_details` (raw DMS fields). `spec`, `pricing`, `disclosures`, `checks`, `carfax_url` are null until the DMS sends them. 404 when unknown.
- List extras: tabs `appointments_today` (day in `APP_TIME_ZONE`), `in_showroom`, `be_back`; `follow_up` (overdue,
  no_next_action, missed_appointment); `inventory_vehicle_id`, `status_code`, `purchase_type`. Rows carry `appointment` and `next_action`.

## Lists of the lead screens

- `GET /leads/options` (any logged-in user): every dropdown as `{code, label}`. The dealership owns `lead_source`, `lead_subsource`, `campaign`,
  `inquiry_type`, `lost_reason`, `junk_reason`, `document_type`, `vehicle_make`, `vehicle_model`, `vehicle_feature` and `product` (table `lead_options`) and `journey_stage` (table
  `journey_steps`); the others are fixed in code.
- `lead_subsource`, `campaign` (of a lead source) and `vehicle_model` (of a make) carry `parent_code`; null fits every one.
- `POST /leads/options` ({kind, label, parent_code?}; leads.create or leads.update) adds an entry. The same name in other case, spaces or
  punctuation returns the saved one (`is_new: false`); a unique index stops two at once. Journey steps are
  added in the database (see Journey steps).
- `source_id`, `subsource_id`, `campaign_id`, `inquiry_type` and `document_type` must be in the list of the dealership (400).
  A subsource or campaign of another source, or a model of another make, is 400 too.

## Lead page

- `GET /leads/:id` (leads.view): the lead, `customer` (contact fields and `row_version`), `next_appointment` (type, end, host), `owner` and `bdc` (people), vehicles with their inventory row, pinned
  note (`pinned_note.body`), profile, trade-in, documents (`requested_items`), `last_contact_at`, engagement and the full log (oldest first, author + time).
- `PATCH /leads/:id` is every change, in one call; any mix of fields, at least one:
  - Edit: `store_id`, `source_id`, `subsource_id`, `campaign_id`, `owner_id`, `bdc_ids` (the whole list), `lead_type`, `purchase_type`, `vehicles`, `profile`,
    `trade_in`, `is_trade_agreed` (customer agrees to the trade value; a changed trade-in needs it again; 409 with no trade-in),
    `note`, `is_flagged`, `status_code` (the 19 codes of `GET /leads/statuses`) + `status_reason`.
  - Mark as Sold: `status_code: sold`. The lead closes with its primary vehicle (or none); no deal here, the DMS makes it.
    Work fields in the same body: 409. A lost or junk lead is reopened first.
  - Work: `next_action` ({type, title, due_at} or null) + `next_action_done` (a done call/message/email makes the lead
    contacted); `appointment` ({starts_at, appointment_type or purpose, ends_at?, host_id?}: book or move; adds the next action "Call to confirm appointment",
    `for_appointment: true`, due a day before or now, unless `next_action` comes in the same body; confirmed or check-in
    marks it done, cancelled removes it) or `appointment_status` (confirmed, no_show, cancelled),
    not both; `showroom` ({action: check_in} or {action: check_out, had_test_drive, got_numbers, call_back_at});
    `requested_items` ([{document_type, status, due_on?}],
    each key once; every `requested` one goes in one email).
  - Answer: the fresh lead + `email_sent` (null when no document was asked). Message `ITEMS_NOT_SENT` when the email failed.
- The journey is ticked by the work, never by hand; see Journey steps. `journey_step` ({code, is_done}) is only for steps the
  dealership added: 409 for a built-in step or a closed lead, 400 for an unknown code. `last_appointment` is the one changed last.
- Permission: leads.update, or showroom.manage for a body with only `appointment`, `appointment_status`, `showroom` (403 otherwise).
- A sold lead never changes (409). A lost or junk lead takes edits; work fields are 409 unless the same body reopens it.
  A lead outside the user's locations is 404.
- Every change writes log entries in the same transaction (`lead_logs`: status, journey, assigned, note_pinned, event
  with detail). Saves check `updated_at`, so two people changing one lead at once get one 200 and one 409.
- Not built: credit, quotes, tasks and inquiries counts (0), conversations (`conversation_id` is the lead id), SMS.

## Journey steps

- Table `journey_steps`: one row per step and dealership (`code`, `label`, `position`). A new dealership gets Created, Contacted,
  Appt., Visit, Test Drive, Numbers, Sold (positions 10 to 70). Lead rows and the detail answer `journey`: every step with
  its `label`, `state` (`done`, `skipped` = a later one is done, `pending`) and `is_manual`.
- A built-in step is done only when the work happened. A cancelled appointment or a no-show takes the Appt. tick away.
  A check-in or a completed test drive without a booked appointment ticks both Appt. and Visit.
- Add a step (it shows on every screen; a user ticks it on the lead page). Without `position` it comes just before Sold:
  `INSERT INTO journey_steps (dealer_id, code, label) VALUES ('<dealer id>', 'deposit', 'Deposit');`
- Rename: change `label`. Reorder: change `position`. The database refuses to delete a built-in step, change its code, or
  delete a step that leads have reached.

## Test drives and appointments

- An appointment never makes a test drive. A booked test drive joins the open appointment of its day, or books one
  (`appointments.is_from_test_drive`). Not when the customer is in the showroom today, or for a drive that is only recorded.
- The appointment made with a drive moves and ends with it; one the user booked stays.
- At check-out the booked drives of the visit are completed (`had_test_drive`) or cancelled. Sold cancels all of them.

## Opportunities board

- `GET /opportunities`: open leads of your locations as one column per journey
  step of the dealership (`visit` and `test_drive` share one; Sold has none). Query: `view` (`mine` by default,
  `all` needs leads.viewAll, else 403), `owner`, `source_id`, `vehicle` (part of a name), `min_days`, `store_id`.
  Returns `stages` (`stage`, `label`, `is_manual`, `count` per column, with the filters), `items` (cards, at most 1000) and `tabs` (`mine`, `all` or
  null without leads.viewAll, `lost`; no filters).
- Cards are sorted: appointments by time, then overdue or missing next action, flagged (`is_hot`), longest in stage.
  `days_in_stage` comes from `leads.stage_changed_at`, set on every journey move. `quote_total` is null (quotes are
  made in the DMS).
- `GET /opportunities/lost`: `bought_elsewhere` and `junk_lead` leads, latest first (500 at most): `status_code` and `reason` (the text written
  when closing).
- A card moves when the work is done; only a column with `is_manual` takes one by hand (`journey_step`).
- leads.viewAll is given to Owner, General Manager and Sales Manager.

## Import (leads, customers, inventory)

- `POST /imports/preview`: multipart with `type` (`leads`, `customers`, `inventory`) first, then `file` (CSV up to 5 MB and
  5000 rows; comma, semicolon or tab). Returns `file_id`, `columns` (`source`, `sample`, guessed `field`), the first 50
  `rows` (`row`, `values`, `result` new/update/skip/error, `message`), `counts`, `total_rows` and every `errors` row.
  Nothing is saved; the file waits 24 hours in MongoDB (`import_files`) for its owner.
- `POST /imports/validate` (`type`, `file_id`, `mapping`): the same check with your mapping. `POST /imports` (+ `store_id`
  for leads when the user has more than one location) imports and returns `created`, `updated`, `skipped`, `failed`,
  `errors`. A used, unknown or other-type file: 422 LINK_EXPIRED.
- Duplicates, in the database and in the file (the last row wins, earlier ones are skip; a saved record is updated and empty cells keep what is saved):
  - leads: same phone (last 10 digits) or email = same customer. With an open lead the row is an update (contact
    details, source, purchase type, main vehicle and notes); otherwise a new lead for that customer. Unknown source: website.
  - customers: same phone or email updates the name and fills a missing phone or email.
  - inventory: stock number, then VIN, as the partner API. `model_trim` is split into model and trim; `location` is read
    but not used (one location per dealership).
- Permission by type: leads and customers `leads.create`, inventory `integrations.manage`. Rows are saved in one
  transaction; every import is audited.

## My team and roles

- `/settings/team` (users.invite; `:id` is the user id): `GET` members (role, is_locked, team_ids, status active /
  invited / disabled, last_active_at, open_leads_count, invite {sent_at, expires_at}), roles one may give (not the locked
  one) and teams. `POST /invites` {name, email, role_id, team_ids} (a known email keeps its login; 409 when already a
  member). `PATCH /:id` {role_id?, team_ids?} (locked member keeps the role, 409). `POST /:id/resend` (invited only),
  `POST /:id/disable` {reassign_to_id} (not yourself nor the locked member), `POST /:id/enable`, `DELETE /:id/invite`
  (invited only; removes the membership and a user with nothing else), `POST /:id/reassign-leads` {to_user_id}: open
  leads the member owns go to an active member, each logged as assigned.
- `/settings/teams` (users.invite): `POST` and `PATCH /:id` {name (unique, no case), lead_user_id (one of the
  members or null), member_ids (active or invited; replaces the members)}.
- `/settings/roles` (roles.manage): `GET` {id, name, is_custom, is_locked, permissions}, `POST` and `PATCH /:id`
  {name (unique in the dealership), permissions (the full list, names from `TENANT_PERMISSIONS`)}. The locked role is 409. Default roles are shared: the first edit gives the dealership its own copy (new id) and moves its members to it.

## Folder structure

```
prisma/           schema, migrations, seed
src/
  config/         env and app settings; the only place in src that reads process.env
  common/         constants (messages, error codes, limits, permissions), types, utils
  middleware/     everything that runs between the request and the controller
  database/       Prisma and Mongo connections, base repository
  modules/
    auth/         login, refresh, logout, me, signup, passwords, sessions
    invitations/  read and accept invite links
    workspace/    locations of the user, linked accounts and switching
    admin/        Master Panel: tenants (+ logo, location), platform-users, view-sessions
    team/         My team: members, invites, disable/enable, reassign, teams
    cities/ roles/ audit/ mail/
    crm/          leads, lead-page, opportunities, customers, inventory, imports, scope (locations a user may use),
                  credit, appraisals, worksheets (quotes), interests (vehicles, test drives), receipts, schedule (tasks,
                  appointments), communications, notes, records (files, activity), lead-records, lead-summary
    partner/      partner API called with an API key (raw call log in MongoDB), api-keys to create the keys
uploads/          uploaded logos (local folder for now, not in git)
private-files/    encrypted customer files (local folder for now, not in git)
```

What is in `middleware/`:

| File                    | Job                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `auth.guard`            | Checks the token and sets the user and dealership of the request                              |
| `permission.guard`      | Checks the permission of the token's role in the database                                     |
| `read-only.guard`       | Refuses changes in a super admin's read-only view                                             |
| `tenant-context`        | Remembers the user, dealership and IP address of the request                                  |
| `zod-validation.pipe`   | Validates the data that was sent; `uuidPipe` checks route ids (dealerships too)               |
| `http-exception.filter` | Gives every error the same shape                                                              |
| `response.interceptor`  | Gives every response the same shape                                                           |
| `auth.decorators`       | Labels above a route: `@Public()`, `@RequirePermission()`, `@AllowInView()`, `@CurrentUser()` |
| `api-docs.decorator`    | Shows the route in Swagger                                                                    |

Every module has the same files: `module`, `controller`, `service`, `repository`, `types`,
`constants` and `dto/`. Copy `crm/leads` when you build a new one.

## Rules

**Flow**

- controller → service → repository → database.
- Controllers hold routes only, services hold business logic, repositories hold queries.
- A module may use another module's service, never its repository.

**Tenant safety**

- `dealer_id` comes only from the access token, never from the URL or body.
- Tenant repositories extend `BaseRepository` and use `this.db`, which adds `dealer_id`
  (and skips soft-deleted rows) on every query.
- `this.db` does not scope nested includes or raw SQL. Add `dealer_id` there yourself.
- When you add a tenant table, also add it to `TENANT_MODELS` in `base.repository.ts`.
- Master Panel repositories (`admin/`) work across dealerships and use `PrismaService` with an explicit `dealer_id`.

**Roles and permissions**

- Roles live only in the `roles` table: name, key, level, parent role, permissions and `is_locked`. Never write a role
  name in the code. The locked role of each level (Super Admin, Owner) is found by `is_locked`.
- Protect a route with `@RequirePermission(PERMISSION.X)`. The guard checks the token's role in the database.
- `prisma/seed-data.ts` holds only the first rows. The seed adds missing roles and never changes existing ones.
- A role changed in the database applies within 60 seconds (`LIMITS.ROLE_CACHE_SECONDS`).
- For a new action, add its name to `permissions.constants.ts` and give it to roles in the database.

**Audit**

- Changes in the Master Panel, accepted invites and read-only views are written to `audit_logs` with the user and
  IP address. Rows are never changed or deleted.

**Errors and messages**

- Services throw `AppException` with a code from `error-codes.constants.ts`; `details` is one sentence about the case.
- Success: `{ success: true, data, message? }`. Lists: `data: { items, page, limit, total, total_pages }`; ask with
  `?page=1&limit=20` (at most 100). Every filter goes in the query string.
- Error: `{ success: false, error: { code, message, details? } }`.
- Texts and numbers live in constants files; secrets and URLs live in `.env`.

**Types**

- Never use `any`. Use `unknown` and check the value when the type is not known.
- Declare every type and interface in a `.types.ts` file: the module's own file, or `src/common/types` when
  it is shared. This includes the DTO types. ESLint checks both rules.

**Size limits** (lines, checked by ESLint)

| File                | Max |
| ------------------- | --- |
| any file            | 300 |
| module              | 50  |
| controller, dto     | 150 |
| service, repository | 250 |
| guard, pipe, util   | 100 |
| one function        | 40  |

**Names**

- Files, folders and API routes: `kebab-case`
- Classes and types: `PascalCase`
- API request and response keys (body, query, error details): `snake_case`, the keys of the client field dictionary.
  The code stays `camelCase`; `middleware/api-case.hook.ts` renames request keys and `ResponseInterceptor` renames
  response keys, so never rename by hand. Values that name a field (inventory `sort`, import `field`) are snake_case too.
  The partner API reads any naming (`stockNumber`, `stock_number`, `Stock-Number`). Names follow the dictionary:
  `dealer_id`, `store_id` (the lead's location), `status_code`, `purchase_type`, `created_by`, `max_down_payment`,
  `purchase_timeframe`, `last_contact_at`, `inventory_vehicle_id`, `trade_value`, `payoff_amount`, note `body`,
  `document_type`, and for vehicles `exterior_colour`, `odometer_km`, `advertised_price`, `availability`.
- Variables, functions and Mongo fields: `camelCase`
- Constants: `UPPER_SNAKE_CASE`
- PostgreSQL tables and columns: `snake_case`

ESLint does not check file names, route names or hard-coded text, so check those in review.
