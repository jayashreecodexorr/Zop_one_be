-- Lead page: next action, appointment, showroom, sale, documents and a log entry for every change.
-- CreateEnum
CREATE TYPE "lead_event" AS ENUM ('action_done', 'next_action_saved', 'next_action_removed', 'appointment_booked', 'appointment_moved', 'appointment_confirmed', 'appointment_cancelled', 'no_show', 'checked_in', 'checked_out', 'edited', 'profile_updated', 'flagged', 'unflagged', 'items_requested', 'item_status', 'import_updated');

-- CreateEnum
CREATE TYPE "next_action_type" AS ENUM ('call', 'message', 'email', 'task');

-- CreateEnum
CREATE TYPE "requested_item_key" AS ENUM ('drivers_license', 'insurance', 'proof_of_income', 'trade_payoff');

-- CreateEnum
CREATE TYPE "requested_item_status" AS ENUM ('requested', 'received');

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "appointment_at" TIMESTAMPTZ(3),
ADD COLUMN     "appointment_purpose" TEXT,
ADD COLUMN     "extra_details" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "is_appointment_confirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_be_back" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_in_showroom" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_missed_appointment" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "next_action_due_at" TIMESTAMPTZ(3),
ADD COLUMN     "next_action_title" TEXT,
ADD COLUMN     "next_action_type" "next_action_type",
ADD COLUMN     "sold_vehicle_id" UUID,
ADD COLUMN     "status_reason" TEXT;

-- AlterTable
ALTER TABLE "lead_logs" ADD COLUMN     "assignee_ids" UUID[] DEFAULT ARRAY[]::UUID[],
ADD COLUMN     "detail" TEXT,
ADD COLUMN     "event" "lead_event",
ADD COLUMN     "stage" "journey_stage";

-- CreateTable
CREATE TABLE "lead_requested_items" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "key" "requested_item_key" NOT NULL,
    "status" "requested_item_status" NOT NULL,
    "requested_at" TIMESTAMPTZ(3),
    "received_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lead_requested_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lead_requested_items_lead_id_key_key" ON "lead_requested_items"("lead_id", "key");

-- CreateIndex
CREATE INDEX "leads_tenant_id_appointment_at_idx" ON "leads"("tenant_id", "appointment_at");

-- AddForeignKey
ALTER TABLE "lead_requested_items" ADD CONSTRAINT "lead_requested_items_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- showroom.manage (check-in, check-out, appointments) for the roles that work the showroom
UPDATE "roles" SET "permissions" = array_append("permissions", 'showroom.manage')
WHERE "key" IN ('OWNER', 'GENERAL_MANAGER', 'SALES_MANAGER', 'RECEPTIONIST') AND "tenant_id" IS NULL
  AND NOT ('showroom.manage' = ANY("permissions"));
