-- The steps of the sales journey, one set per dealership. A row added here shows on the lead page,
-- the lists, the filters and the board at once; without a position it goes just before Sold.
CREATE TABLE "journey_steps" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "dealer_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 65,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journey_steps_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "journey_steps_dealer_id_code_key" ON "journey_steps"("dealer_id", "code");
ALTER TABLE "journey_steps" ADD CONSTRAINT "journey_steps_dealer_id_fkey" FOREIGN KEY ("dealer_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "journey_steps" ("dealer_id", "code", "label", "position")
SELECT t."id", s."code", s."label", s."position"
FROM "tenants" t CROSS JOIN (VALUES
    ('created', 'Created', 10),
    ('contacted', 'Contacted', 20),
    ('appointment', 'Appt.', 30),
    ('visit', 'Visit', 40),
    ('test_drive', 'Test Drive', 50),
    ('numbers', 'Numbers', 60),
    ('sold', 'Sold', 70)
) AS s ("code", "label", "position");

-- The CRM ticks these seven by itself, so they can be renamed and moved but not removed. Removing the
-- dealership still removes them: that delete runs inside a trigger, at depth 1
CREATE FUNCTION "keep_journey_step"() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'The journey step "%" is used by the CRM: change its label or position instead', OLD."code";
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "journey_steps_keep_row" BEFORE DELETE ON "journey_steps" FOR EACH ROW
    WHEN (pg_trigger_depth() = 0 AND OLD."code" IN ('created', 'contacted', 'appointment', 'visit', 'test_drive', 'numbers', 'sold'))
    EXECUTE FUNCTION "keep_journey_step"();
CREATE TRIGGER "journey_steps_keep_code" BEFORE UPDATE ON "journey_steps" FOR EACH ROW
    WHEN (OLD."code" IS DISTINCT FROM NEW."code" AND OLD."code" IN ('created', 'contacted', 'appointment', 'visit', 'test_drive', 'numbers', 'sold'))
    EXECUTE FUNCTION "keep_journey_step"();

-- The stage of a lead is now a step of its dealership
ALTER TABLE "leads" ALTER COLUMN "journey_stage" DROP DEFAULT;
ALTER TABLE "leads" ALTER COLUMN "journey_stage" TYPE TEXT USING "journey_stage"::TEXT;
ALTER TABLE "leads" ALTER COLUMN "journey_stage" SET DEFAULT 'created';
ALTER TABLE "lead_logs" ALTER COLUMN "stage" TYPE TEXT USING "stage"::TEXT;
DROP TYPE "journey_stage";
ALTER TABLE "leads" ADD CONSTRAINT "leads_dealer_id_journey_stage_fkey" FOREIGN KEY ("dealer_id", "journey_stage") REFERENCES "journey_steps"("dealer_id", "code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Steps ticked by hand: the ones a dealership added
ALTER TABLE "leads" ADD COLUMN "ticked_steps" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Milestones copied earlier from a stage chosen by hand, with no work behind them, are not real
UPDATE "leads" l SET "first_contact_at" = NULL
WHERE EXISTS (SELECT 1 FROM "lead_logs" g WHERE g."lead_id" = l."id" AND g."stage" = 'contacted' AND g."created_at" = l."first_contact_at")
  AND NOT EXISTS (SELECT 1 FROM "lead_logs" g WHERE g."lead_id" = l."id" AND g."event" = 'action_done')
  AND NOT EXISTS (SELECT 1 FROM "communications" c WHERE c."lead_id" = l."id");
UPDATE "leads" l SET "first_visit_at" = NULL
WHERE EXISTS (SELECT 1 FROM "lead_logs" g WHERE g."lead_id" = l."id" AND g."stage" = 'visit' AND g."created_at" = l."first_visit_at")
  AND NOT EXISTS (SELECT 1 FROM "lead_logs" g WHERE g."lead_id" = l."id" AND g."event" = 'checked_in')
  AND NOT EXISTS (SELECT 1 FROM "appointments" a WHERE a."lead_id" = l."id" AND a."status" IN ('checked_in', 'completed'));
UPDATE "leads" l SET "first_drive_at" = NULL
WHERE EXISTS (SELECT 1 FROM "lead_logs" g WHERE g."lead_id" = l."id" AND g."stage" = 'test_drive' AND g."created_at" = l."first_drive_at")
  AND NOT EXISTS (SELECT 1 FROM "lead_logs" g WHERE g."lead_id" = l."id" AND g."event" = 'checked_out')
  AND NOT EXISTS (SELECT 1 FROM "test_drives" d WHERE d."lead_id" = l."id" AND d."status" = 'completed');
UPDATE "leads" l SET "first_quote_at" = NULL
WHERE EXISTS (SELECT 1 FROM "lead_logs" g WHERE g."lead_id" = l."id" AND g."stage" = 'numbers' AND g."created_at" = l."first_quote_at")
  AND NOT EXISTS (SELECT 1 FROM "lead_logs" g WHERE g."lead_id" = l."id" AND g."event" = 'checked_out')
  AND NOT EXISTS (SELECT 1 FROM "worksheets" w WHERE w."lead_id" = l."id");

-- Lead type joins the lists of the dealership. A new enum value cannot be used in the transaction that
-- adds it, so the type is made again
ALTER TYPE "lead_option_kind" RENAME TO "lead_option_kind_old";
CREATE TYPE "lead_option_kind" AS ENUM ('lead_source', 'inquiry_type', 'lost_reason', 'junk_reason', 'document_type', 'lead_type');
ALTER TABLE "lead_options" ALTER COLUMN "kind" TYPE "lead_option_kind" USING "kind"::TEXT::"lead_option_kind";
DROP TYPE "lead_option_kind_old";
ALTER TABLE "leads" ALTER COLUMN "purchase_type" TYPE TEXT USING "purchase_type"::TEXT;
DROP TYPE "lead_type";

INSERT INTO "lead_options" ("id", "dealer_id", "kind", "code", "label", "name_key", "is_default", "position")
SELECT gen_random_uuid(), t."id", 'lead_type', o."code", o."label", o."code", true, o."position"
FROM "tenants" t CROSS JOIN (VALUES ('finance', 'Finance', 1), ('lease', 'Lease', 2), ('cash', 'Cash', 3)) AS o ("code", "label", "position");

-- A row typed in the database needs only the dealership, list and label
ALTER TABLE "lead_options" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
CREATE FUNCTION "fill_lead_option"() RETURNS TRIGGER AS $$
BEGIN
    IF NEW."code" IS NULL OR NEW."code" = '' THEN
        NEW."code" := trim(BOTH '_' FROM regexp_replace(lower(NEW."label"), '[^[:alnum:]]+', '_', 'g'));
    END IF;
    IF NEW."name_key" IS NULL OR NEW."name_key" = '' OR (TG_OP = 'UPDATE' AND NEW."label" IS DISTINCT FROM OLD."label") THEN
        NEW."name_key" := regexp_replace(lower(NEW."label"), '[^[:alnum:]]+', '', 'g');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "lead_options_fill" BEFORE INSERT OR UPDATE ON "lead_options" FOR EACH ROW EXECUTE FUNCTION "fill_lead_option"();
