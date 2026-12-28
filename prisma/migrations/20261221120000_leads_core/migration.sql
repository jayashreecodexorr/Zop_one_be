-- The first leads table was a placeholder with test data only; it is replaced.
DROP TABLE "leads";
DROP TYPE "lead_status";
DROP TYPE "lead_source";

-- CreateEnum
CREATE TYPE "lead_status" AS ENUM ('open', 'working', 'nurture', 'sold', 'lost', 'junk');

-- CreateEnum
CREATE TYPE "lead_source" AS ENUM ('meta_ads', 'website', 'google_ads', 'walk_in', 'phone_up', 'referral');

-- CreateEnum
CREATE TYPE "lead_type" AS ENUM ('finance', 'lease', 'cash');

-- CreateEnum
CREATE TYPE "journey_stage" AS ENUM ('created', 'contacted', 'appointment', 'visit', 'test_drive', 'numbers', 'sold');

-- CreateEnum
CREATE TYPE "customer_kind" AS ENUM ('retail');

-- CreateEnum
CREATE TYPE "timeframe" AS ENUM ('this_week', 'this_month', 'three_months', 'browsing');

-- CreateEnum
CREATE TYPE "activity_channel" AS ENUM ('sms', 'email', 'whatsapp', 'instagram', 'facebook', 'call');

-- CreateEnum
CREATE TYPE "vehicle_condition" AS ENUM ('new', 'used');

-- CreateEnum
CREATE TYPE "lead_log_type" AS ENUM ('status', 'assigned', 'note_pinned', 'journey', 'event');

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL DEFAULT '',
    "phone" TEXT,
    "phone_key" TEXT,
    "email" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicles" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "location_id" UUID,
    "stock_number" TEXT NOT NULL,
    "vin" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "trim" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT '',
    "condition" "vehicle_condition" NOT NULL,
    "kilometres" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "image_url" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "owner_id" UUID,
    "bdc_agent_id" UUID,
    "created_by_id" UUID,
    "source" "lead_source" NOT NULL,
    "campaign" TEXT,
    "status" "lead_status" NOT NULL DEFAULT 'open',
    "type" "lead_type" NOT NULL,
    "journey_stage" "journey_stage" NOT NULL DEFAULT 'created',
    "customer_kind" "customer_kind" NOT NULL DEFAULT 'retail',
    "budget_min" INTEGER,
    "budget_max" INTEGER,
    "payment_goal" INTEGER,
    "down_payment" INTEGER,
    "timeframe" "timeframe",
    "is_flagged" BOOLEAN NOT NULL DEFAULT false,
    "is_unread" BOOLEAN NOT NULL DEFAULT false,
    "last_activity_at" TIMESTAMPTZ(3),
    "last_activity_channel" "activity_channel",
    "last_customer_reply_at" TIMESTAMPTZ(3),
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_vehicles" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "vehicle_id" UUID,
    "name" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trade_ins" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "vehicle" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "payoff" INTEGER NOT NULL,
    "is_agreed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "trade_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_notes" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "author_id" UUID,
    "text" TEXT NOT NULL,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_logs" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "actor_id" UUID,
    "type" "lead_log_type" NOT NULL,
    "from_status" "lead_status",
    "status" "lead_status",
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customers_tenant_id_phone_key_idx" ON "customers"("tenant_id", "phone_key");

-- CreateIndex
CREATE INDEX "customers_tenant_id_email_idx" ON "customers"("tenant_id", "email");

-- CreateIndex
CREATE INDEX "customers_tenant_id_created_at_idx" ON "customers"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_make_idx" ON "vehicles"("tenant_id", "make");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_tenant_id_stock_number_key" ON "vehicles"("tenant_id", "stock_number");

-- CreateIndex
CREATE INDEX "leads_tenant_id_location_id_created_at_idx" ON "leads"("tenant_id", "location_id", "created_at");

-- CreateIndex
CREATE INDEX "leads_tenant_id_status_closed_at_idx" ON "leads"("tenant_id", "status", "closed_at");

-- CreateIndex
CREATE INDEX "leads_tenant_id_owner_id_idx" ON "leads"("tenant_id", "owner_id");

-- CreateIndex
CREATE INDEX "leads_customer_id_idx" ON "leads"("customer_id");

-- CreateIndex
CREATE INDEX "lead_vehicles_lead_id_idx" ON "lead_vehicles"("lead_id");

-- CreateIndex
CREATE INDEX "lead_vehicles_vehicle_id_idx" ON "lead_vehicles"("vehicle_id");

-- CreateIndex
CREATE UNIQUE INDEX "trade_ins_lead_id_key" ON "trade_ins"("lead_id");

-- CreateIndex
CREATE INDEX "lead_notes_lead_id_created_at_idx" ON "lead_notes"("lead_id", "created_at");

-- CreateIndex
CREATE INDEX "lead_logs_lead_id_created_at_idx" ON "lead_logs"("lead_id", "created_at");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_bdc_agent_id_fkey" FOREIGN KEY ("bdc_agent_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_vehicles" ADD CONSTRAINT "lead_vehicles_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_vehicles" ADD CONSTRAINT "lead_vehicles_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_ins" ADD CONSTRAINT "trade_ins_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_notes" ADD CONSTRAINT "lead_notes_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_notes" ADD CONSTRAINT "lead_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_logs" ADD CONSTRAINT "lead_logs_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_logs" ADD CONSTRAINT "lead_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

