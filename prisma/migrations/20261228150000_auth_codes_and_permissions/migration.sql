-- Invites are accepted with an emailed code, as forgot password already works.
-- AlterTable
ALTER TABLE "invitations" ADD COLUMN     "otp_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "otp_expires_at" TIMESTAMPTZ(3),
ADD COLUMN     "otp_hash" TEXT,
ADD COLUMN     "otp_sends" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "otp_window_at" TIMESTAMPTZ(3);

-- The shared default roles get the permissions of the screens. Only missing names are added; roles a
-- dealership made or edited itself (dealer_id set) stay as they are.
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['leads.view', 'leads.create', 'leads.update', 'opportunities.view', 'deals.view', 'customers.view', 'inventory.view', 'appointments.view', 'appointments.book', 'tasks.view', 'conversations.view', 'teamChat.view', 'dashboard.view', 'reports.view', 'leads.markSold', 'leads.viewAll', 'leads.assign', 'leads.delete', 'bdcQueue.view', 'reports.team', 'showroom.manage', 'integrations.manage', 'users.invite', 'credit.viewSensitive', 'roles.view', 'roles.manage', 'dealership.manage']))
WHERE "key" = 'OWNER' AND "dealer_id" IS NULL AND "is_system";
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['leads.view', 'leads.create', 'leads.update', 'opportunities.view', 'deals.view', 'customers.view', 'inventory.view', 'appointments.view', 'appointments.book', 'tasks.view', 'conversations.view', 'teamChat.view', 'dashboard.view', 'reports.view', 'leads.markSold', 'leads.viewAll', 'leads.assign', 'leads.delete', 'bdcQueue.view', 'reports.team', 'showroom.manage', 'integrations.manage', 'users.invite', 'credit.viewSensitive']))
WHERE "key" = 'GENERAL_MANAGER' AND "dealer_id" IS NULL AND "is_system";
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['leads.view', 'leads.create', 'leads.update', 'opportunities.view', 'deals.view', 'customers.view', 'inventory.view', 'appointments.view', 'appointments.book', 'tasks.view', 'conversations.view', 'teamChat.view', 'dashboard.view', 'reports.view', 'leads.markSold', 'leads.viewAll', 'leads.assign', 'leads.delete', 'bdcQueue.view', 'reports.team', 'showroom.manage']))
WHERE "key" = 'SALES_MANAGER' AND "dealer_id" IS NULL AND "is_system";
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['leads.view', 'leads.create', 'leads.update', 'opportunities.view', 'deals.view', 'customers.view', 'inventory.view', 'appointments.view', 'appointments.book', 'tasks.view', 'conversations.view', 'teamChat.view', 'dashboard.view', 'reports.view', 'leads.markSold', 'bdcQueue.work']))
WHERE "key" = 'SALES' AND "dealer_id" IS NULL AND "is_system";
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['leads.view', 'leads.viewAll', 'leads.create', 'leads.update', 'customers.view', 'inventory.view', 'appointments.view', 'appointments.book', 'tasks.view', 'bdcQueue.view', 'bdcQueue.work', 'conversations.view', 'teamChat.view']))
WHERE "key" = 'BDC' AND "dealer_id" IS NULL AND "is_system";
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['leads.view', 'leads.create', 'appointments.view', 'showroom.manage', 'teamChat.view']))
WHERE "key" = 'RECEPTIONIST' AND "dealer_id" IS NULL AND "is_system";
