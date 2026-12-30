-- The lists of the lead form, one set per dealership
CREATE TYPE "lead_option_kind" AS ENUM ('lead_source', 'inquiry_type', 'lost_reason', 'junk_reason', 'document_type');

CREATE TABLE "lead_options" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "kind" "lead_option_kind" NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_options_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "lead_options_dealer_id_kind_name_key_key" ON "lead_options"("dealer_id", "kind", "name_key");
CREATE UNIQUE INDEX "lead_options_dealer_id_kind_code_key" ON "lead_options"("dealer_id", "kind", "code");
ALTER TABLE "lead_options" ADD CONSTRAINT "lead_options_dealer_id_fkey" FOREIGN KEY ("dealer_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The source and the documents are now codes of these lists
ALTER TABLE "leads" ALTER COLUMN "source" TYPE TEXT USING "source"::TEXT;
DROP TYPE "lead_source";
ALTER TABLE "lead_requested_items" ALTER COLUMN "document_type" TYPE TEXT USING "document_type"::TEXT;
DROP TYPE "requested_item_key";

-- Every dealership gets the defaults, and the other entries its leads already use
WITH "used" AS (
    SELECT "dealer_id", 'lead_source' AS "kind", "source" AS "code" FROM "leads"
    UNION SELECT "dealer_id", 'lead_source', "source" FROM "inquiries"
    UNION SELECT "dealer_id", 'inquiry_type', "inquiry_type" FROM "inquiries" WHERE "inquiry_type" IS NOT NULL
    UNION SELECT l."dealer_id", 'document_type', i."document_type" FROM "lead_requested_items" i JOIN "leads" l ON l."id" = i."lead_id"
), "known" ("kind", "code", "label", "is_default", "position") AS (VALUES
    ('lead_source', 'walk_in', 'Walk-in', true, 1),
    ('lead_source', 'website', 'Website', true, 2),
    ('lead_source', 'phone_up', 'Phone', true, 3),
    ('lead_source', 'referral', 'Referral', true, 4),
    ('lead_source', 'meta_ads', 'Meta Ads', false, 5),
    ('lead_source', 'google_ads', 'Google Ads', false, 6),
    ('lead_source', 'autotrader', 'AutoTrader', false, 7),
    ('lead_source', 'cargurus', 'CarGurus', false, 8),
    ('lead_source', 'other', 'Other', false, 9),
    ('inquiry_type', 'availability', 'Availability', true, 1),
    ('inquiry_type', 'price', 'Price', true, 2),
    ('inquiry_type', 'finance', 'Finance', true, 3),
    ('inquiry_type', 'trade', 'Trade-in', true, 4),
    ('inquiry_type', 'only_sell', 'Sell only', true, 5),
    ('inquiry_type', 'test_drive', 'Test drive', true, 6),
    ('inquiry_type', 'general', 'General', true, 7),
    ('lost_reason', 'bought_elsewhere', 'Bought elsewhere', true, 1),
    ('lost_reason', 'price_too_high', 'Price too high', true, 2),
    ('lost_reason', 'not_interested_anymore', 'Not interested anymore', true, 3),
    ('lost_reason', 'no_response', 'No response', true, 4),
    ('lost_reason', 'other', 'Other', true, 5),
    ('junk_reason', 'spam', 'Spam', true, 1),
    ('junk_reason', 'wrong_number_or_email', 'Wrong number or email', true, 2),
    ('junk_reason', 'test_lead', 'Test lead', true, 3),
    ('junk_reason', 'duplicate', 'Duplicate', true, 4),
    ('document_type', 'drivers_license', 'Driver''s license', true, 1),
    ('document_type', 'insurance', 'Proof of insurance', true, 2),
    ('document_type', 'proof_of_income', 'Proof of income', true, 3),
    ('document_type', 'trade_payoff', 'Trade payoff', true, 4),
    ('document_type', 'job_letter', 'Job letter', false, 5),
    ('document_type', 'bank_statement', 'Bank statement', false, 6),
    ('document_type', 'credit_consent', 'Credit consent', false, 7),
    ('document_type', 'identity_document', 'Identity document', false, 8),
    ('document_type', 'other', 'Other', false, 9)
)
INSERT INTO "lead_options" ("id", "dealer_id", "kind", "code", "label", "name_key", "is_default", "position")
SELECT gen_random_uuid(), t."id", k."kind"::"lead_option_kind", k."code", k."label",
       regexp_replace(lower(k."label"), '[^a-z0-9]', '', 'g'), k."is_default", k."position"
FROM "tenants" t CROSS JOIN "known" k
WHERE k."is_default"
   OR EXISTS (SELECT 1 FROM "used" u WHERE u."dealer_id" = t."id" AND u."kind" = k."kind" AND u."code" = k."code");

-- Undecided is an empty value now
ALTER TABLE "leads" ALTER COLUMN "purchase_type" DROP NOT NULL;
UPDATE "leads" SET "purchase_type" = NULL WHERE "purchase_type" = 'undecided';
ALTER TYPE "lead_type" RENAME TO "lead_type_old";
CREATE TYPE "lead_type" AS ENUM ('finance', 'lease', 'cash');
ALTER TABLE "leads" ALTER COLUMN "purchase_type" TYPE "lead_type" USING "purchase_type"::TEXT::"lead_type";
DROP TYPE "lead_type_old";

UPDATE "leads" SET "purchase_timeframe" = NULL WHERE "purchase_timeframe" = 'undecided';
ALTER TYPE "timeframe" RENAME TO "timeframe_old";
CREATE TYPE "timeframe" AS ENUM ('this_week', 'this_month', 'three_months', 'browsing', 'today', 'later');
ALTER TABLE "leads" ALTER COLUMN "purchase_timeframe" TYPE "timeframe" USING "purchase_timeframe"::TEXT::"timeframe";
DROP TYPE "timeframe_old";

-- One team per lead: the owner first, then the BDC people, each person once
ALTER TABLE "leads" ADD COLUMN "member_ids" UUID[] DEFAULT ARRAY[]::UUID[];
UPDATE "leads" SET "member_ids" = ARRAY(
    SELECT p."id"
    FROM unnest(ARRAY["owner_id", "bdc_agent_id"] || "bdc_ids") WITH ORDINALITY AS p("id", "place")
    WHERE p."id" IS NOT NULL
    GROUP BY p."id"
    ORDER BY min(p."place")
);
UPDATE "leads" SET "owner_id" = "member_ids"[1] WHERE "owner_id" IS NULL;
CREATE INDEX "leads_member_ids_idx" ON "leads" USING GIN ("member_ids");
ALTER TABLE "leads" DROP CONSTRAINT "leads_bdc_agent_id_fkey";
ALTER TABLE "leads" DROP COLUMN "bdc_agent_id", DROP COLUMN "bdc_ids";
