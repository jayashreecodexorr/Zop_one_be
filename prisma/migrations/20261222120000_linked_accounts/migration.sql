-- Linked dealership accounts, and the Owner role gets the new dealership.manage permission.
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "credential_version" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "refresh_sessions" ADD COLUMN     "acting_user_id" UUID;

-- CreateTable
CREATE TABLE "linked_accounts" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "linked_user_id" UUID NOT NULL,
    "linked_tenant_id" UUID NOT NULL,
    "credential_version" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "linked_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "linked_accounts_linked_user_id_idx" ON "linked_accounts"("linked_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "linked_accounts_owner_user_id_linked_user_id_key" ON "linked_accounts"("owner_user_id", "linked_user_id");

-- AddForeignKey
ALTER TABLE "linked_accounts" ADD CONSTRAINT "linked_accounts_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "linked_accounts" ADD CONSTRAINT "linked_accounts_linked_user_id_fkey" FOREIGN KEY ("linked_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "linked_accounts" ADD CONSTRAINT "linked_accounts_linked_tenant_id_fkey" FOREIGN KEY ("linked_tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Owner role: dealership.manage (new installs get it from the seed)
UPDATE "roles" SET "permissions" = array_append("permissions", 'dealership.manage')
WHERE "key" = 'OWNER' AND "tenant_id" IS NULL AND NOT ('dealership.manage' = ANY("permissions"));
