-- A subsource and a campaign belong to a source, and a model to a make; empty shows for every one
ALTER TABLE "lead_options" ADD COLUMN "parent_code" TEXT NOT NULL DEFAULT '';
DROP INDEX "lead_options_dealer_id_kind_name_key_key";
CREATE UNIQUE INDEX "lead_options_dealer_id_kind_parent_code_name_key_key" ON "lead_options"("dealer_id", "kind", "parent_code", "name_key");

-- An entry used with one parent only belongs to it; one used with several stays with every one
CREATE FUNCTION pg_temp."key_of"("text" TEXT) RETURNS TEXT LANGUAGE sql AS $$
    SELECT regexp_replace(lower("text"), '[^[:alnum:]]+', '', 'g')
$$;
WITH "used" AS (
    SELECT "dealer_id", 'lead_subsource' AS "kind", "subsource_id" AS "code", "source_id" AS "parent" FROM "leads" WHERE "subsource_id" IS NOT NULL
    UNION SELECT "dealer_id", 'campaign', "campaign_id", "source_id" FROM "leads" WHERE "campaign_id" IS NOT NULL
    UNION SELECT "dealer_id", 'campaign', "campaign_id", "source_id" FROM "inquiries" WHERE "campaign_id" IS NOT NULL
    UNION SELECT "dealer_id", 'vehicle_model', "model_id", "make_id" FROM "vehicle_preferences" WHERE "model_id" IS NOT NULL
    UNION SELECT v."dealer_id", 'vehicle_model', m."code", b."code" FROM "vehicles" v
        JOIN "lead_options" m ON m."dealer_id" = v."dealer_id" AND m."kind"::TEXT = 'vehicle_model' AND m."name_key" = pg_temp."key_of"(v."model")
        JOIN "lead_options" b ON b."dealer_id" = v."dealer_id" AND b."kind"::TEXT = 'vehicle_make' AND b."name_key" = pg_temp."key_of"(v."make")
), "single" AS (
    SELECT "dealer_id", "kind", "code", min("parent") AS "parent" FROM "used"
    GROUP BY "dealer_id", "kind", "code" HAVING count(DISTINCT coalesce("parent", '')) = 1
)
UPDATE "lead_options" o SET "parent_code" = s."parent" FROM "single" s
WHERE o."dealer_id" = s."dealer_id" AND o."kind"::TEXT = s."kind" AND o."code" = s."code" AND s."parent" IS NOT NULL;

-- Kilometres that were not sent are not known, and not 0; only a new vehicle can have 0
ALTER TABLE "vehicles" ALTER COLUMN "odometer_km" DROP NOT NULL, ALTER COLUMN "odometer_km" DROP DEFAULT;
UPDATE "vehicles" SET "odometer_km" = NULL WHERE "odometer_km" = 0 AND "condition" = 'used';
