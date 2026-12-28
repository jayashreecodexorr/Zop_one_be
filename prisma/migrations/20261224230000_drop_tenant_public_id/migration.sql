-- Dealerships are found by their id (UUID) in every API; the short public id is not used any more.
-- DropIndex
DROP INDEX "tenants_public_id_key";

-- AlterTable
ALTER TABLE "tenants" DROP COLUMN "public_id";

