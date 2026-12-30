-- Field names and choices exactly as in the field dictionary. Nothing is lost: a value that has no
-- place any more stays on the lead as an extra detail.

-- 1. Old choices, kept on the lead before they change
UPDATE "leads" SET "extra_details" = "extra_details" || jsonb_build_array(jsonb_build_object('key', 'Earlier status', 'value', initcap("status_code"::TEXT)))
WHERE "status_code"::TEXT IN ('open', 'nurture', 'lost', 'junk');
UPDATE "leads" l SET "extra_details" = l."extra_details" || jsonb_build_array(jsonb_build_object('key', 'Earlier purchase type', 'value', coalesce(o."label", l."purchase_type")))
FROM "leads" s LEFT JOIN "lead_options" o ON o."dealer_id" = s."dealer_id" AND o."kind" = 'lead_type' AND o."code" = s."purchase_type"
WHERE s."id" = l."id" AND l."purchase_type" NOT IN ('cash', 'finance');

-- 2. The 19 statuses
CREATE FUNCTION pg_temp."new_status"("old" TEXT) RETURNS TEXT LANGUAGE sql AS $$
    SELECT CASE "old" WHEN 'open' THEN 'not_contacted' WHEN 'nurture' THEN 'returning_later'
                      WHEN 'lost' THEN 'bought_elsewhere' WHEN 'junk' THEN 'junk_lead' ELSE "old" END
$$;
ALTER TYPE "lead_status" RENAME TO "lead_status_old";
CREATE TYPE "lead_status" AS ENUM ('not_contacted', 'follow_up_required', 'returning_later', 'attempted_1', 'attempted_2', 'attempted_3', 'attempted_4', 'working', 'junk_lead', 'vehicle_not_available', 'budget_too_low', 'in_finance', 'pre_qualified', 'not_qualified', 'bought_elsewhere', 'sold', 'only_sell', 'acquired', 'appointment_booked');
ALTER TABLE "leads" ALTER COLUMN "status_code" DROP DEFAULT;
ALTER TABLE "leads" ALTER COLUMN "status_code" TYPE "lead_status" USING pg_temp."new_status"("status_code"::TEXT)::"lead_status";
ALTER TABLE "leads" ALTER COLUMN "status_code" SET DEFAULT 'not_contacted';
ALTER TABLE "lead_logs"
    ALTER COLUMN "from_status" TYPE "lead_status" USING pg_temp."new_status"("from_status"::TEXT)::"lead_status",
    ALTER COLUMN "status" TYPE "lead_status" USING pg_temp."new_status"("status"::TEXT)::"lead_status";
DROP TYPE "lead_status_old";

-- 3. Purchase timeframe: 1-3 months and Undecided
ALTER TYPE "timeframe" RENAME VALUE 'three_months' TO 'one_to_three_months';
ALTER TYPE "timeframe" RENAME VALUE 'browsing' TO 'undecided';

-- 4. Lead type says retail or wholesale; purchase type says cash or finance
UPDATE "leads" SET "lead_type" = 'retail' WHERE "lead_type" IS NULL;
ALTER TABLE "leads" DROP COLUMN "customer_kind";
DROP TYPE "customer_kind";
UPDATE "leads" SET "purchase_type" = 'undecided' WHERE "purchase_type" NOT IN ('cash', 'finance');

ALTER TYPE "lead_option_kind" RENAME TO "lead_option_kind_old";
CREATE TYPE "lead_option_kind" AS ENUM ('lead_source', 'lead_subsource', 'campaign', 'inquiry_type', 'lost_reason', 'junk_reason', 'document_type', 'purchase_type', 'vehicle_make', 'vehicle_model', 'vehicle_feature', 'product');
ALTER TABLE "lead_options" ALTER COLUMN "kind" TYPE "lead_option_kind"
    USING (CASE "kind"::TEXT WHEN 'lead_type' THEN 'purchase_type' ELSE "kind"::TEXT END)::"lead_option_kind";
DROP TYPE "lead_option_kind_old";
DELETE FROM "lead_options" WHERE "kind" = 'purchase_type';
INSERT INTO "lead_options" ("dealer_id", "kind", "code", "label", "name_key", "is_default", "position")
SELECT t."id", 'purchase_type', o."code", o."label", o."code", true, o."position"
FROM "tenants" t CROSS JOIN (VALUES ('cash', 'Cash', 1), ('finance', 'Finance', 2), ('undecided', 'Undecided', 3)) AS o ("code", "label", "position");

-- 5. Names typed until now become entries of a list; the record keeps the code of its entry
CREATE FUNCTION pg_temp."key_of"("text" TEXT) RETURNS TEXT LANGUAGE sql AS $$
    SELECT regexp_replace(lower("text"), '[^[:alnum:]]+', '', 'g')
$$;
INSERT INTO "lead_options" ("dealer_id", "kind", "code", "label", "name_key")
SELECT DISTINCT ON (u."dealer_id", u."kind", pg_temp."key_of"(u."label"))
       u."dealer_id", u."kind"::"lead_option_kind",
       trim(BOTH '_' FROM regexp_replace(lower(u."label"), '[^[:alnum:]]+', '_', 'g')), btrim(u."label"), pg_temp."key_of"(u."label")
FROM (
    SELECT "dealer_id", 'lead_subsource' AS "kind", "subsource" AS "label" FROM "leads"
    UNION ALL SELECT "dealer_id", 'campaign', "campaign" FROM "leads"
    UNION ALL SELECT "dealer_id", 'campaign', "campaign" FROM "inquiries"
    UNION ALL SELECT "dealer_id", 'vehicle_make', "make" FROM "vehicle_preferences"
    UNION ALL SELECT "dealer_id", 'vehicle_make', "make" FROM "vehicles"
    UNION ALL SELECT "dealer_id", 'vehicle_model', "model" FROM "vehicle_preferences"
    UNION ALL SELECT "dealer_id", 'vehicle_model', "model" FROM "vehicles"
    UNION ALL SELECT "dealer_id", 'vehicle_feature', unnest("features") FROM "appraisals"
) u
WHERE pg_temp."key_of"(u."label") <> ''
ORDER BY u."dealer_id", u."kind", pg_temp."key_of"(u."label"), u."label"
ON CONFLICT DO NOTHING;
CREATE FUNCTION pg_temp."code_of"("dealer" UUID, "list" TEXT, "text" TEXT) RETURNS TEXT LANGUAGE sql AS $$
    SELECT o."code" FROM "lead_options" o
    WHERE o."dealer_id" = "dealer" AND o."kind"::TEXT = "list" AND o."name_key" = pg_temp."key_of"("text")
$$;

ALTER TABLE "leads" RENAME COLUMN "source" TO "source_id";
ALTER TABLE "leads" RENAME COLUMN "subsource" TO "subsource_id";
ALTER TABLE "leads" RENAME COLUMN "campaign" TO "campaign_id";
UPDATE "leads" SET "subsource_id" = pg_temp."code_of"("dealer_id", 'lead_subsource', "subsource_id"),
                   "campaign_id" = pg_temp."code_of"("dealer_id", 'campaign', "campaign_id")
WHERE "subsource_id" IS NOT NULL OR "campaign_id" IS NOT NULL;

ALTER TABLE "inquiries" RENAME COLUMN "source" TO "source_id";
ALTER TABLE "inquiries" RENAME COLUMN "campaign" TO "campaign_id";
ALTER INDEX "inquiries_store_id_source_external_id_key" RENAME TO "inquiries_store_id_source_id_external_id_key";
UPDATE "inquiries" SET "campaign_id" = pg_temp."code_of"("dealer_id", 'campaign', "campaign_id") WHERE "campaign_id" IS NOT NULL;

ALTER TABLE "vehicle_preferences" RENAME COLUMN "make" TO "make_id";
ALTER TABLE "vehicle_preferences" RENAME COLUMN "model" TO "model_id";
UPDATE "vehicle_preferences" SET "make_id" = pg_temp."code_of"("dealer_id", 'vehicle_make', "make_id"),
                                 "model_id" = pg_temp."code_of"("dealer_id", 'vehicle_model', "model_id");

ALTER TABLE "appraisals" RENAME COLUMN "source" TO "source_id";
ALTER TABLE "appraisals" RENAME COLUMN "features" TO "feature_ids";
ALTER TABLE "appraisals" RENAME COLUMN "carfax_url" TO "carfax_report";
UPDATE "appraisals" a SET "feature_ids" = ARRAY(
    SELECT DISTINCT pg_temp."code_of"(a."dealer_id", 'vehicle_feature', f) FROM unnest(a."feature_ids") f
    WHERE pg_temp."key_of"(f) <> ''
) WHERE cardinality(a."feature_ids") > 0;

-- 6. The team: a main person and the BDC people
ALTER TABLE "leads" ADD COLUMN "bdc_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];
UPDATE "leads" SET "owner_id" = coalesce("owner_id", "member_ids"[1]);
UPDATE "leads" SET "bdc_ids" = array_remove("member_ids", "owner_id") WHERE cardinality("member_ids") > 1;
DROP INDEX "leads_member_ids_idx";
ALTER TABLE "leads" DROP COLUMN "member_ids";
CREATE INDEX "leads_bdc_ids_idx" ON "leads" USING GIN ("bdc_ids");

-- 7. Housing belongs to the current home
ALTER TABLE "applicant_addresses" ADD COLUMN "housing_status" TEXT, ADD COLUMN "landlord_name" TEXT, ADD COLUMN "monthly_housing_payment" DECIMAL(14,2);
UPDATE "applicant_addresses" d
SET "housing_status" = a."housing_status", "landlord_name" = a."landlord_name", "monthly_housing_payment" = a."monthly_housing_payment"
FROM "applicants" a
WHERE a."id" = d."applicant_id" AND d."id" = (
    SELECT h."id" FROM "applicant_addresses" h
    WHERE h."applicant_id" = a."id" AND h."address_type" = 'current_home' ORDER BY h."position" LIMIT 1);
-- Without a current home there is no row for it: the text stays in the finance comments
UPDATE "applicants" a
SET "credit_comments" = concat_ws(E'\n', nullif(a."credit_comments", ''), 'Housing: ' || concat_ws(', ', replace(a."housing_status", '_', ' '), 'landlord ' || a."landlord_name", a."monthly_housing_payment" || ' per month'))
WHERE coalesce(a."housing_status", a."landlord_name", a."monthly_housing_payment"::TEXT) IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "applicant_addresses" h WHERE h."applicant_id" = a."id" AND h."address_type" = 'current_home');
ALTER TABLE "applicants" DROP COLUMN "housing_status", DROP COLUMN "landlord_name", DROP COLUMN "monthly_housing_payment";
ALTER TABLE "applicants" RENAME COLUMN "consent_evidence_id" TO "consent_evidence";

-- 8. Worksheets: the newest version, the product of a line and how a payment is worked out
ALTER TABLE "worksheets" ADD COLUMN "latest_version_id" UUID;
UPDATE "worksheets" w SET "latest_version_id" = (
    SELECT v."id" FROM "worksheet_versions" v WHERE v."worksheet_id" = w."id" ORDER BY v."version_number" DESC LIMIT 1);
ALTER TABLE "worksheet_lines" ADD COLUMN "product_id" TEXT;
ALTER TABLE "payment_options" ADD COLUMN "calculation_profile_id" TEXT NOT NULL DEFAULT 'standard';

-- 9. Shared attributes every record has: dealership, who and when, and the version
ALTER TABLE "customers" ADD COLUMN "created_by" UUID;
ALTER TABLE "contact_preferences" ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "leads" ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "vehicles" ADD COLUMN "created_by" UUID, ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "appraisal_photos" ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "attachments" ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "activities" ADD COLUMN "created_by" UUID, ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "worksheet_lines" ADD COLUMN "created_by" UUID, ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "payment_options" ADD COLUMN "created_by" UUID, ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "lead_notes" ADD COLUMN "dealer_id" UUID, ADD COLUMN "created_by" UUID, ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "lead_requested_items" ADD COLUMN "dealer_id" UUID, ADD COLUMN "created_by" UUID, ADD COLUMN "updated_by" UUID, ADD COLUMN "row_version" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "lead_vehicles" ADD COLUMN "dealer_id" UUID;

UPDATE "activities" SET "created_by" = "actor_id", "updated_at" = "created_at";
UPDATE "attachments" SET "updated_at" = "created_at";
UPDATE "lead_notes" n SET "dealer_id" = l."dealer_id", "created_by" = n."author_id" FROM "leads" l WHERE l."id" = n."lead_id";
UPDATE "lead_requested_items" i SET "dealer_id" = l."dealer_id", "created_at" = coalesce(i."requested_at", i."updated_at") FROM "leads" l WHERE l."id" = i."lead_id";
UPDATE "lead_vehicles" v SET "dealer_id" = l."dealer_id" FROM "leads" l WHERE l."id" = v."lead_id";
ALTER TABLE "lead_notes" ALTER COLUMN "dealer_id" SET NOT NULL;
ALTER TABLE "lead_requested_items" ALTER COLUMN "dealer_id" SET NOT NULL;
ALTER TABLE "lead_vehicles" ALTER COLUMN "dealer_id" SET NOT NULL;

-- These rows take the dealership of their lead, so it can never be another one
CREATE FUNCTION "fill_dealer_id"() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW."dealer_id" := (SELECT "dealer_id" FROM "leads" WHERE "id" = NEW."lead_id");
    RETURN NEW;
END;
$$;
CREATE TRIGGER "lead_notes_dealer" BEFORE INSERT ON "lead_notes" FOR EACH ROW EXECUTE FUNCTION "fill_dealer_id"();
CREATE TRIGGER "lead_requested_items_dealer" BEFORE INSERT ON "lead_requested_items" FOR EACH ROW EXECUTE FUNCTION "fill_dealer_id"();
CREATE TRIGGER "lead_vehicles_dealer" BEFORE INSERT ON "lead_vehicles" FOR EACH ROW EXECUTE FUNCTION "fill_dealer_id"();

-- Counts every update of the records above, whoever makes it
CREATE FUNCTION "count_row_version"() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW."row_version" = OLD."row_version" THEN
        NEW."row_version" := OLD."row_version" + 1;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER "contact_preferences_version" BEFORE UPDATE ON "contact_preferences" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "leads_version" BEFORE UPDATE ON "leads" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "vehicles_version" BEFORE UPDATE ON "vehicles" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "appraisal_photos_version" BEFORE UPDATE ON "appraisal_photos" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "attachments_version" BEFORE UPDATE ON "attachments" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "activities_version" BEFORE UPDATE ON "activities" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "worksheet_lines_version" BEFORE UPDATE ON "worksheet_lines" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "payment_options_version" BEFORE UPDATE ON "payment_options" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "lead_notes_version" BEFORE UPDATE ON "lead_notes" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();
CREATE TRIGGER "lead_requested_items_version" BEFORE UPDATE ON "lead_requested_items" FOR EACH ROW EXECUTE FUNCTION "count_row_version"();

-- 10. The sources of the dictionary, in its order, and the usual vehicle features
INSERT INTO "lead_options" ("dealer_id", "kind", "code", "label", "name_key", "is_default", "position")
SELECT t."id", o."kind"::"lead_option_kind", o."code", o."label", pg_temp."key_of"(o."label"), true, o."position"
FROM "tenants" t CROSS JOIN (VALUES
    ('lead_source', 'website', 'Website', 1), ('lead_source', 'meta_ads', 'Meta Ads', 2), ('lead_source', 'google_ads', 'Google Ads', 3),
    ('lead_source', 'autotrader', 'AutoTrader', 4), ('lead_source', 'cargurus', 'CarGurus', 5), ('lead_source', 'referral', 'Referral', 6),
    ('lead_source', 'walk_in', 'Walk-in', 7), ('lead_source', 'phone_up', 'Phone', 8), ('lead_source', 'other', 'Other', 9),
    ('vehicle_feature', 'leather', 'Leather', 1), ('vehicle_feature', 'sunroof', 'Sunroof', 2), ('vehicle_feature', 'navigation', 'Navigation', 3),
    ('vehicle_feature', 'winter_tires', 'Winter tires', 4), ('vehicle_feature', 'tow_package', 'Tow package', 5)
) AS o ("kind", "code", "label", "position")
ON CONFLICT DO NOTHING;
UPDATE "lead_options" l SET "is_default" = true, "position" = o."position"
FROM (VALUES ('website', 1), ('meta_ads', 2), ('google_ads', 3), ('autotrader', 4), ('cargurus', 5), ('referral', 6), ('walk_in', 7), ('phone_up', 8), ('other', 9)) AS o ("code", "position")
WHERE l."kind" = 'lead_source' AND l."code" = o."code";
