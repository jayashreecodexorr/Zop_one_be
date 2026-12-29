-- CreateEnum
CREATE TYPE "inventory_record_status" AS ENUM ('pending', 'saved', 'failed');

-- AlterTable
ALTER TABLE "vehicles" ADD COLUMN     "carfax_url" TEXT,
ADD COLUMN     "cylinders" INTEGER,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "displacement" DOUBLE PRECISION,
ADD COLUMN     "doors" INTEGER,
ADD COLUMN     "engine" TEXT,
ADD COLUMN     "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "has_financing" BOOLEAN,
ADD COLUMN     "has_financing_special" BOOLEAN,
ADD COLUMN     "is_price_hidden" BOOLEAN,
ADD COLUMN     "special_price" INTEGER,
ADD COLUMN     "stocked_at" TIMESTAMPTZ(3),
ADD COLUMN     "sub_status" TEXT,
ADD COLUMN     "vehicle_type" TEXT,
ADD COLUMN     "website_url" TEXT;

-- AlterTable
ALTER TABLE "api_keys" ADD COLUMN     "source_id" UUID;

-- Vehicles already here came into stock when they were added
UPDATE "vehicles" SET "stocked_at" = "created_at";
ALTER TABLE "vehicles" ALTER COLUMN "stocked_at" SET NOT NULL,
ALTER COLUMN "stocked_at" SET DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "inventory_sources" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "mapping" JSONB NOT NULL DEFAULT '{}',
    "last_received_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "inventory_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_records" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "external_key" TEXT NOT NULL,
    "vehicle_id" UUID,
    "payload" JSONB NOT NULL,
    "payload_hash" TEXT NOT NULL,
    "status" "inventory_record_status" NOT NULL,
    "message" TEXT,
    "source_updated_at" TIMESTAMPTZ(3),
    "received_at" TIMESTAMPTZ(3) NOT NULL,
    "processed_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "inventory_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inventory_sources_dealer_id_created_at_idx" ON "inventory_sources"("dealer_id", "created_at");

-- CreateIndex
CREATE INDEX "inventory_records_source_id_status_received_at_idx" ON "inventory_records"("source_id", "status", "received_at");

-- CreateIndex
CREATE INDEX "inventory_records_vehicle_id_idx" ON "inventory_records"("vehicle_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_records_source_id_external_key_key" ON "inventory_records"("source_id", "external_key");

-- CreateIndex
CREATE INDEX "vehicles_dealer_id_stocked_at_idx" ON "vehicles"("dealer_id", "stocked_at");

-- AddForeignKey
ALTER TABLE "inventory_sources" ADD CONSTRAINT "inventory_sources_dealer_id_fkey" FOREIGN KEY ("dealer_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_records" ADD CONSTRAINT "inventory_records_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "inventory_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_records" ADD CONSTRAINT "inventory_records_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "inventory_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

