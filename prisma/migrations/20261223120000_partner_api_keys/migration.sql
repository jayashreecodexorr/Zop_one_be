-- Partner API keys, and vehicles take partial data from partners (status, extra details, defaults).
-- CreateEnum
CREATE TYPE "vehicle_status" AS ENUM ('in_stock', 'in_transit', 'sold');

-- CreateEnum
CREATE TYPE "api_key_scope" AS ENUM ('leads', 'customers', 'inventory', 'deals');

-- AlterTable
ALTER TABLE "vehicles" ADD COLUMN     "extra_details" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "status" "vehicle_status" NOT NULL DEFAULT 'in_stock',
ALTER COLUMN "condition" SET DEFAULT 'used',
ALTER COLUMN "kilometres" SET DEFAULT 0,
ALTER COLUMN "price" SET DEFAULT 0;

-- CreateTable
CREATE TABLE "api_keys" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "last_four" TEXT NOT NULL,
    "key_hash" TEXT NOT NULL,
    "scopes" "api_key_scope"[],
    "created_by_id" UUID NOT NULL,
    "last_used_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "api_keys_key_hash_key" ON "api_keys"("key_hash");

-- CreateIndex
CREATE INDEX "api_keys_tenant_id_created_at_idx" ON "api_keys"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_vin_idx" ON "vehicles"("tenant_id", "vin");

-- AddForeignKey
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- The DMS dealer id of a location is not used: an API key now names the dealership
ALTER TABLE "locations" DROP COLUMN "zop_dealer_id";

-- Owner role: integrations.manage (new installs get it from the seed)
UPDATE "roles" SET "permissions" = array_append("permissions", 'integrations.manage')
WHERE "key" = 'OWNER' AND "tenant_id" IS NULL AND NOT ('integrations.manage' = ANY("permissions"));
