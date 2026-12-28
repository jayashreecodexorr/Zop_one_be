-- My team: teams of members, signed-out reasons on sessions, and the team permissions of the default roles.
-- CreateEnum
CREATE TYPE "session_end_reason" AS ENUM ('disabled', 'role_changed');

-- AlterTable
ALTER TABLE "refresh_sessions" ADD COLUMN     "end_reason" "session_end_reason";

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "lead_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_members" (
    "team_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("team_id","membership_id")
);

-- CreateIndex
CREATE INDEX "teams_tenant_id_idx" ON "teams"("tenant_id");

-- CreateIndex
CREATE INDEX "team_members_membership_id_idx" ON "team_members"("membership_id");

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_lead_user_id_fkey" FOREIGN KEY ("lead_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Owner (locked) invites and edits roles; General Manager invites. Shared default rows only.
UPDATE "roles" SET "permissions" = array_cat("permissions", ARRAY['users.invite', 'roles.manage'])
WHERE "key" = 'OWNER' AND "tenant_id" IS NULL AND NOT ('roles.manage' = ANY("permissions"));
UPDATE "roles" SET "permissions" = array_append("permissions", 'users.invite')
WHERE "key" = 'GENERAL_MANAGER' AND "tenant_id" IS NULL AND NOT ('users.invite' = ANY("permissions"));
