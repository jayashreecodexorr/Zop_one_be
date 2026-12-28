-- Days in stage on the opportunities board: when the lead reached its journey stage.
-- AlterTable
ALTER TABLE "leads" ADD COLUMN "stage_changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Existing leads: their last journey change, else when they were created.
UPDATE "leads" AS l
SET "stage_changed_at" = COALESCE(
  (SELECT MAX(g."created_at") FROM "lead_logs" AS g WHERE g."lead_id" = l."id" AND g."type" = 'journey'),
  l."created_at"
);

-- The All tab of the board: Owner, General Manager and Sales Manager see every lead.
UPDATE "roles" SET "permissions" = array_append("permissions", 'leads.viewAll')
WHERE "key" IN ('OWNER', 'GENERAL_MANAGER', 'SALES_MANAGER') AND NOT ('leads.viewAll' = ANY("permissions"));
