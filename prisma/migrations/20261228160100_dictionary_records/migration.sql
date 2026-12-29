-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "email_opt_out" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "language_code" TEXT,
ADD COLUMN     "mobile" TEXT,
ADD COLUMN     "preferred_channel" TEXT,
ADD COLUMN     "row_version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "sms_opt_out" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "updated_by" UUID;

-- AlterTable
ALTER TABLE "vehicles" ADD COLUMN     "body_style" TEXT,
ADD COLUMN     "drivetrain" TEXT,
ADD COLUMN     "fuel_type" TEXT,
ADD COLUMN     "interior_colour" TEXT,
ADD COLUMN     "photos" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "seats" INTEGER,
ADD COLUMN     "transmission" TEXT;

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "bdc_ids" UUID[] DEFAULT ARRAY[]::UUID[],
ADD COLUMN     "be_back_at" TIMESTAMPTZ(3),
ADD COLUMN     "conversation_state" TEXT NOT NULL DEFAULT 'open',
ADD COLUMN     "cosigner_available" TEXT,
ADD COLUMN     "finance_advisor_id" UUID,
ADD COLUMN     "first_booking_at" TIMESTAMPTZ(3),
ADD COLUMN     "first_contact_at" TIMESTAMPTZ(3),
ADD COLUMN     "first_drive_at" TIMESTAMPTZ(3),
ADD COLUMN     "first_quote_at" TIMESTAMPTZ(3),
ADD COLUMN     "first_visit_at" TIMESTAMPTZ(3),
ADD COLUMN     "has_trade" TEXT,
ADD COLUMN     "lead_number" TEXT,
ADD COLUMN     "lead_type" TEXT,
ADD COLUMN     "max_biweekly_budget" INTEGER,
ADD COLUMN     "original_message" TEXT,
ADD COLUMN     "payment_frequency" TEXT,
ADD COLUMN     "social_lead_id" TEXT,
ADD COLUMN     "sold_at" TIMESTAMPTZ(3),
ADD COLUMN     "store_visit_date" DATE,
ADD COLUMN     "subsource" TEXT,
ALTER COLUMN "status_code" SET DEFAULT 'not_contacted';

-- AlterTable
ALTER TABLE "lead_vehicles" ADD COLUMN     "created_by" UUID,
ADD COLUMN     "end_reason" TEXT,
ADD COLUMN     "feedback" TEXT,
ADD COLUMN     "inquiry_id" UUID,
ADD COLUMN     "interest_level" TEXT,
ADD COLUMN     "row_version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'interested',
ADD COLUMN     "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updated_by" UUID;

-- AlterTable
ALTER TABLE "lead_notes" ADD COLUMN     "mentioned_user_ids" UUID[] DEFAULT ARRAY[]::UUID[],
ADD COLUMN     "record_id" UUID,
ADD COLUMN     "record_type" TEXT NOT NULL DEFAULT 'lead',
ADD COLUMN     "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "lead_requested_items" ADD COLUMN     "due_on" DATE,
ADD COLUMN     "reason" TEXT;

-- CreateTable
CREATE TABLE "dealer_counters" (
    "dealer_id" UUID NOT NULL,
    "prefix" TEXT NOT NULL,
    "value" INTEGER NOT NULL,

    CONSTRAINT "dealer_counters_pkey" PRIMARY KEY ("dealer_id","prefix")
);

-- CreateTable
CREATE TABLE "contact_preferences" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "channel" TEXT NOT NULL,
    "preference" TEXT NOT NULL,
    "effective_at" TIMESTAMPTZ(3) NOT NULL,
    "evidence_ref" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_preferences" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "model_year" INTEGER,
    "make" TEXT,
    "model" TEXT,
    "body_style" TEXT,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicle_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiries" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "store_id" UUID NOT NULL,
    "received_at" TIMESTAMPTZ(3) NOT NULL,
    "source" TEXT NOT NULL,
    "external_id" TEXT,
    "campaign" TEXT,
    "vehicle_interest_id" UUID,
    "inquiry_type" TEXT,
    "message" TEXT,
    "communication_id" UUID,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "record_type" TEXT NOT NULL,
    "record_id" UUID NOT NULL,
    "request_id" UUID,
    "category" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "previous_file_id" UUID,
    "deleted_at" TIMESTAMPTZ(3),
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "record_type" TEXT NOT NULL,
    "record_id" UUID NOT NULL,
    "event_code" TEXT NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,
    "actor_id" UUID,
    "summary" TEXT NOT NULL,
    "changes" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lenders" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lenders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_applications" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "application_date" DATE,
    "lender_id" UUID,
    "decision_date" DATE,
    "approved_amount" DECIMAL(14,2),
    "interest_rate_pct" DECIMAL(9,4),
    "term_months" INTEGER,
    "estimated_payment" DECIMAL(14,2),
    "payment_frequency" TEXT,
    "conditions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "decision_notes" TEXT,
    "approval_expiry" DATE,
    "down_payment_required" DECIMAL(14,2),
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "credit_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applicants" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "credit_application_id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "customer_id" UUID,
    "relationship" TEXT,
    "first_name" TEXT NOT NULL,
    "middle_name" TEXT,
    "last_name" TEXT NOT NULL,
    "date_of_birth" DATE,
    "marital_status" TEXT,
    "licence_number" TEXT,
    "licence_last" TEXT,
    "licence_province" TEXT,
    "licence_expiry" DATE,
    "sin" TEXT,
    "sin_last" TEXT,
    "residency_status" TEXT,
    "permit_expiry" DATE,
    "months_in_country" INTEGER,
    "housing_status" TEXT,
    "landlord_name" TEXT,
    "monthly_housing_payment" DECIMAL(14,2),
    "gross_monthly_income" DECIMAL(14,2),
    "pay_frequency" TEXT,
    "other_monthly_income" DECIMAL(14,2),
    "other_income_description" TEXT,
    "income_verification" TEXT NOT NULL DEFAULT 'unverified',
    "income_comments" TEXT,
    "consent_status" TEXT NOT NULL DEFAULT 'not_requested',
    "consent_at" TIMESTAMPTZ(3),
    "consent_evidence_id" UUID,
    "equifax_score" INTEGER,
    "transunion_score" INTEGER,
    "credit_rating" TEXT,
    "report_date" DATE,
    "credit_comments" TEXT,
    "paystubs_available" TEXT,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "applicants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applicant_addresses" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "applicant_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "address_type" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'CA',
    "street_address" TEXT NOT NULL,
    "unit_number" TEXT,
    "city" TEXT NOT NULL,
    "province" TEXT,
    "postal_code" TEXT,
    "duration_months" INTEGER,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "applicant_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employment" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "applicant_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "period" TEXT NOT NULL,
    "employer_name" TEXT,
    "occupation" TEXT,
    "employment_type" TEXT NOT NULL,
    "duration_months" INTEGER,
    "employer_phone" TEXT,
    "address_id" UUID,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "employment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "receipts" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "store_id" UUID NOT NULL,
    "credit_application_id" UUID,
    "vehicle_interest_id" UUID,
    "external_ref" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "counts_as_down" BOOLEAN NOT NULL DEFAULT false,
    "original_receipt_id" UUID,
    "paid_at" TIMESTAMPTZ(3) NOT NULL,
    "proof_id" UUID,
    "allocation_note" TEXT,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appraisals" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "reference" TEXT,
    "status_code" TEXT,
    "type_code" TEXT,
    "source" TEXT,
    "appraiser_id" UUID,
    "appraisal_date" DATE,
    "message" TEXT,
    "vin" TEXT,
    "year" INTEGER,
    "make" TEXT,
    "model" TEXT,
    "trim" TEXT,
    "odometer_km" INTEGER,
    "transmission" TEXT,
    "drivetrain" TEXT,
    "fuel_type" TEXT,
    "seats" INTEGER,
    "exterior_colour" TEXT,
    "interior_colour" TEXT,
    "key_count" INTEGER,
    "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "ownership_document_id" UUID,
    "inspection_report_id" UUID,
    "carfax_document_id" UUID,
    "carfax_url" TEXT,
    "mechanical_condition" TEXT,
    "interior_condition" TEXT,
    "exterior_condition" TEXT,
    "tire_condition" TEXT,
    "brake_condition" TEXT,
    "warning_lights" TEXT,
    "painted_repaired" TEXT,
    "accident_history" TEXT,
    "recon_items" TEXT,
    "expected_price" DECIMAL(14,2),
    "market_low" DECIMAL(14,2),
    "market_high" DECIMAL(14,2),
    "wholesale_value" DECIMAL(14,2),
    "retail_potential" DECIMAL(14,2),
    "recon_estimate" DECIMAL(14,2),
    "approved_value" DECIMAL(14,2),
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "appraisals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appraisal_liens" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "appraisal_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "ownership_status" TEXT NOT NULL,
    "registered_owner" TEXT,
    "lender_name" TEXT,
    "loan_balance" DECIMAL(14,2),
    "payoff_amount" DECIMAL(14,2),
    "payoff_valid_until" DATE,
    "verification_status" TEXT NOT NULL DEFAULT 'pending',
    "payoff_statement_id" UUID,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "appraisal_liens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appraisal_offers" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "appraisal_id" UUID NOT NULL,
    "stage" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "expires_on" DATE,
    "response" TEXT NOT NULL DEFAULT 'pending',
    "comments" TEXT,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "appraisal_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appraisal_photos" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "appraisal_id" UUID NOT NULL,
    "attachment_id" UUID NOT NULL,
    "view_code" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appraisal_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_drives" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "vehicle_interest_id" UUID NOT NULL,
    "appointment_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'booked',
    "scheduled_at" TIMESTAMPTZ(3),
    "started_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "employee_id" UUID,
    "feedback" TEXT,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "test_drives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_profiles" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "rate_percent" DECIMAL(9,4) NOT NULL,
    "has_trade_credit" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tax_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worksheets" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "vehicle_interest_id" UUID NOT NULL,
    "worksheet_number" TEXT,
    "deal_id" TEXT,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "worksheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worksheet_versions" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "worksheet_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "purchase_type" TEXT NOT NULL,
    "credit_application_id" UUID,
    "payment_option_id" UUID,
    "vehicle_snapshot" JSONB,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "presented_at" TIMESTAMPTZ(3),
    "expires_on" DATE,
    "responded_at" TIMESTAMPTZ(3),
    "response_notes" TEXT,
    "advertised_price" DECIMAL(14,2) NOT NULL,
    "selling_price" DECIMAL(14,2) NOT NULL,
    "appraisal_id" UUID,
    "trade_value" DECIMAL(14,2),
    "payoff_amount" DECIMAL(14,2),
    "tax_profile_id" UUID,
    "tax_rate_percent" DECIMAL(9,4),
    "has_trade_credit" BOOLEAN NOT NULL DEFAULT false,
    "licensing" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "down_payment" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "deposit_received" DECIMAL(14,2),
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "worksheet_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worksheet_lines" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "worksheet_version_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "charge_type" TEXT NOT NULL,
    "category" TEXT,
    "label" TEXT NOT NULL,
    "is_selected" BOOLEAN NOT NULL DEFAULT false,
    "amount" DECIMAL(14,2),
    "tax_code" TEXT,

    CONSTRAINT "worksheet_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_options" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "worksheet_version_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "lender_id" UUID,
    "terms_source" TEXT NOT NULL DEFAULT 'estimate',
    "rate_percent" DECIMAL(9,4) NOT NULL,
    "term_months" INTEGER NOT NULL,
    "frequency" TEXT NOT NULL,
    "principal" DECIMAL(14,2) NOT NULL,
    "payment_count" INTEGER NOT NULL,
    "payment_amount" DECIMAL(14,2) NOT NULL,
    "final_payment" DECIMAL(14,2) NOT NULL,
    "total_payments" DECIMAL(14,2) NOT NULL,
    "borrowing_cost" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "payment_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communications" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "channel" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "provider_message_id" TEXT,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,
    "sender_id" UUID,
    "endpoint" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT,
    "delivery_status" TEXT,
    "call_result" TEXT,
    "duration_seconds" INTEGER,
    "recording_id" UUID,
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "communications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "task_type" TEXT NOT NULL,
    "assigned_to" UUID,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "completed_at" TIMESTAMPTZ(3),
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" UUID NOT NULL,
    "dealer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "appointment_type" TEXT NOT NULL,
    "purpose" TEXT,
    "host_id" UUID,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL DEFAULT 'booked',
    "checked_in_at" TIMESTAMPTZ(3),
    "created_by" UUID,
    "updated_by" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contact_preferences_customer_id_channel_effective_at_idx" ON "contact_preferences"("customer_id", "channel", "effective_at");

-- CreateIndex
CREATE INDEX "vehicle_preferences_lead_id_idx" ON "vehicle_preferences"("lead_id");

-- CreateIndex
CREATE INDEX "inquiries_lead_id_received_at_idx" ON "inquiries"("lead_id", "received_at");

-- CreateIndex
CREATE UNIQUE INDEX "inquiries_store_id_source_external_id_key" ON "inquiries"("store_id", "source", "external_id");

-- CreateIndex
CREATE INDEX "attachments_record_type_record_id_idx" ON "attachments"("record_type", "record_id");

-- CreateIndex
CREATE INDEX "attachments_lead_id_idx" ON "attachments"("lead_id");

-- CreateIndex
CREATE INDEX "activities_lead_id_occurred_at_idx" ON "activities"("lead_id", "occurred_at");

-- CreateIndex
CREATE INDEX "activities_record_type_record_id_idx" ON "activities"("record_type", "record_id");

-- CreateIndex
CREATE UNIQUE INDEX "lenders_dealer_id_name_key" ON "lenders"("dealer_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "credit_applications_lead_id_key" ON "credit_applications"("lead_id");

-- CreateIndex
CREATE INDEX "applicants_credit_application_id_idx" ON "applicants"("credit_application_id");

-- CreateIndex
CREATE INDEX "applicant_addresses_applicant_id_idx" ON "applicant_addresses"("applicant_id");

-- CreateIndex
CREATE INDEX "employment_applicant_id_idx" ON "employment"("applicant_id");

-- CreateIndex
CREATE INDEX "receipts_lead_id_idx" ON "receipts"("lead_id");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_store_id_source_external_ref_key" ON "receipts"("store_id", "source", "external_ref");

-- CreateIndex
CREATE INDEX "appraisals_lead_id_idx" ON "appraisals"("lead_id");

-- CreateIndex
CREATE UNIQUE INDEX "appraisals_dealer_id_reference_key" ON "appraisals"("dealer_id", "reference");

-- CreateIndex
CREATE INDEX "appraisal_liens_appraisal_id_idx" ON "appraisal_liens"("appraisal_id");

-- CreateIndex
CREATE INDEX "appraisal_offers_appraisal_id_idx" ON "appraisal_offers"("appraisal_id");

-- CreateIndex
CREATE UNIQUE INDEX "appraisal_photos_attachment_id_key" ON "appraisal_photos"("attachment_id");

-- CreateIndex
CREATE INDEX "appraisal_photos_appraisal_id_idx" ON "appraisal_photos"("appraisal_id");

-- CreateIndex
CREATE INDEX "test_drives_lead_id_idx" ON "test_drives"("lead_id");

-- CreateIndex
CREATE INDEX "test_drives_vehicle_interest_id_idx" ON "test_drives"("vehicle_interest_id");

-- CreateIndex
CREATE UNIQUE INDEX "tax_profiles_dealer_id_name_key" ON "tax_profiles"("dealer_id", "name");

-- CreateIndex
CREATE INDEX "worksheets_lead_id_idx" ON "worksheets"("lead_id");

-- CreateIndex
CREATE INDEX "worksheets_vehicle_interest_id_idx" ON "worksheets"("vehicle_interest_id");

-- CreateIndex
CREATE UNIQUE INDEX "worksheets_dealer_id_worksheet_number_key" ON "worksheets"("dealer_id", "worksheet_number");

-- CreateIndex
CREATE UNIQUE INDEX "worksheet_versions_worksheet_id_version_number_key" ON "worksheet_versions"("worksheet_id", "version_number");

-- CreateIndex
CREATE INDEX "worksheet_lines_worksheet_version_id_idx" ON "worksheet_lines"("worksheet_version_id");

-- CreateIndex
CREATE INDEX "payment_options_worksheet_version_id_idx" ON "payment_options"("worksheet_version_id");

-- CreateIndex
CREATE INDEX "communications_lead_id_occurred_at_idx" ON "communications"("lead_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "communications_dealer_id_channel_provider_message_id_key" ON "communications"("dealer_id", "channel", "provider_message_id");

-- CreateIndex
CREATE INDEX "tasks_lead_id_idx" ON "tasks"("lead_id");

-- CreateIndex
CREATE INDEX "tasks_dealer_id_status_due_at_idx" ON "tasks"("dealer_id", "status", "due_at");

-- CreateIndex
CREATE INDEX "tasks_assigned_to_idx" ON "tasks"("assigned_to");

-- CreateIndex
CREATE INDEX "appointments_lead_id_idx" ON "appointments"("lead_id");

-- CreateIndex
CREATE INDEX "appointments_dealer_id_starts_at_idx" ON "appointments"("dealer_id", "starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "leads_dealer_id_lead_number_key" ON "leads"("dealer_id", "lead_number");

-- AddForeignKey
ALTER TABLE "contact_preferences" ADD CONSTRAINT "contact_preferences_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_preferences" ADD CONSTRAINT "vehicle_preferences_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lenders" ADD CONSTRAINT "lenders_dealer_id_fkey" FOREIGN KEY ("dealer_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_applications" ADD CONSTRAINT "credit_applications_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_applications" ADD CONSTRAINT "credit_applications_lender_id_fkey" FOREIGN KEY ("lender_id") REFERENCES "lenders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicants" ADD CONSTRAINT "applicants_credit_application_id_fkey" FOREIGN KEY ("credit_application_id") REFERENCES "credit_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicant_addresses" ADD CONSTRAINT "applicant_addresses_applicant_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "applicants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment" ADD CONSTRAINT "employment_applicant_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "applicants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_credit_application_id_fkey" FOREIGN KEY ("credit_application_id") REFERENCES "credit_applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appraisals" ADD CONSTRAINT "appraisals_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appraisal_liens" ADD CONSTRAINT "appraisal_liens_appraisal_id_fkey" FOREIGN KEY ("appraisal_id") REFERENCES "appraisals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appraisal_offers" ADD CONSTRAINT "appraisal_offers_appraisal_id_fkey" FOREIGN KEY ("appraisal_id") REFERENCES "appraisals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appraisal_photos" ADD CONSTRAINT "appraisal_photos_appraisal_id_fkey" FOREIGN KEY ("appraisal_id") REFERENCES "appraisals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_vehicle_interest_id_fkey" FOREIGN KEY ("vehicle_interest_id") REFERENCES "lead_vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_profiles" ADD CONSTRAINT "tax_profiles_dealer_id_fkey" FOREIGN KEY ("dealer_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worksheets" ADD CONSTRAINT "worksheets_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worksheets" ADD CONSTRAINT "worksheets_vehicle_interest_id_fkey" FOREIGN KEY ("vehicle_interest_id") REFERENCES "lead_vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worksheet_versions" ADD CONSTRAINT "worksheet_versions_worksheet_id_fkey" FOREIGN KEY ("worksheet_id") REFERENCES "worksheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worksheet_lines" ADD CONSTRAINT "worksheet_lines_worksheet_version_id_fkey" FOREIGN KEY ("worksheet_version_id") REFERENCES "worksheet_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_options" ADD CONSTRAINT "payment_options_worksheet_version_id_fkey" FOREIGN KEY ("worksheet_version_id") REFERENCES "worksheet_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communications" ADD CONSTRAINT "communications_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Numbers people see (L-1001, AP-1001, WS-1001): the next one per dealership, given on insert by any path
-- (the app, an import, a partner). The counter row is locked, so two inserts never get the same number.
CREATE FUNCTION "give_number"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  next_value INTEGER;
BEGIN
  IF to_jsonb(NEW) ->> TG_ARGV[0] IS NOT NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO "dealer_counters" ("dealer_id", "prefix", "value") VALUES (NEW."dealer_id", TG_ARGV[1], 1001)
  ON CONFLICT ("dealer_id", "prefix") DO UPDATE SET "value" = "dealer_counters"."value" + 1
  RETURNING "value" INTO next_value;
  RETURN jsonb_populate_record(NEW, jsonb_build_object(TG_ARGV[0], TG_ARGV[1] || '-' || next_value));
END $$;

-- Leads saved before get their number by age
UPDATE "leads" SET "lead_number" = 'L-' || (1000 + n."position")
FROM (SELECT "id", row_number() OVER (PARTITION BY "dealer_id" ORDER BY "created_at", "id") AS "position" FROM "leads") n
WHERE n."id" = "leads"."id";
INSERT INTO "dealer_counters" ("dealer_id", "prefix", "value")
SELECT "dealer_id", 'L', 1000 + count(*) FROM "leads" GROUP BY "dealer_id";

CREATE TRIGGER "leads_number" BEFORE INSERT ON "leads" FOR EACH ROW EXECUTE FUNCTION "give_number"('lead_number', 'L');
CREATE TRIGGER "appraisals_number" BEFORE INSERT ON "appraisals" FOR EACH ROW EXECUTE FUNCTION "give_number"('reference', 'AP');
CREATE TRIGGER "worksheets_number" BEFORE INSERT ON "worksheets" FOR EACH ROW EXECUTE FUNCTION "give_number"('worksheet_number', 'WS');

-- What the saved leads already tell
UPDATE "leads" SET "bdc_ids" = ARRAY["bdc_agent_id"] WHERE "bdc_agent_id" IS NOT NULL;
UPDATE "leads" SET "first_contact_at" = m."contacted", "first_booking_at" = m."appointment", "first_visit_at" = m."visit",
  "first_drive_at" = m."test_drive", "first_quote_at" = m."numbers", "sold_at" = m."sold"
FROM (SELECT "lead_id",
    min("created_at") FILTER (WHERE "stage" = 'contacted') AS "contacted",
    min("created_at") FILTER (WHERE "stage" = 'appointment') AS "appointment",
    min("created_at") FILTER (WHERE "stage" = 'visit') AS "visit",
    min("created_at") FILTER (WHERE "stage" = 'test_drive') AS "test_drive",
    min("created_at") FILTER (WHERE "stage" = 'numbers') AS "numbers",
    min("created_at") FILTER (WHERE "stage" = 'sold') AS "sold"
  FROM "lead_logs" WHERE "type" = 'journey' GROUP BY "lead_id") m
WHERE m."lead_id" = "leads"."id";
INSERT INTO "appointments" ("id", "dealer_id", "lead_id", "appointment_type", "purpose", "host_id", "starts_at", "status", "updated_at")
SELECT gen_random_uuid(), "dealer_id", "id", 'showroom_visit', "appointment_purpose", "owner_id", "appointment_at",
  CASE WHEN "is_in_showroom" THEN 'checked_in' WHEN "is_appointment_confirmed" THEN 'confirmed' ELSE 'booked' END, now()
FROM "leads" WHERE "appointment_at" IS NOT NULL AND "deleted_at" IS NULL;

-- Managers approve quotes. Only the shared default roles; a dealership's own roles stay as they are.
UPDATE "roles" SET "permissions" = array_append("permissions", 'quotes.approve')
WHERE "key" IN ('OWNER', 'GENERAL_MANAGER', 'SALES_MANAGER') AND "dealer_id" IS NULL AND "is_system"
  AND NOT 'quotes.approve' = ANY("permissions");

-- The next action of a lead is its earliest open task from now on
INSERT INTO "tasks" ("id", "dealer_id", "lead_id", "title", "task_type", "assigned_to", "due_at", "status", "updated_at")
SELECT gen_random_uuid(), "dealer_id", "id", coalesce("next_action_title", 'Follow up'),
  CASE "next_action_type"::text WHEN 'call' THEN 'call' WHEN 'message' THEN 'sms' WHEN 'email' THEN 'email' ELSE 'follow_up' END,
  "owner_id", "next_action_due_at", 'open', now()
FROM "leads" WHERE "next_action_type" IS NOT NULL AND "next_action_due_at" IS NOT NULL AND "deleted_at" IS NULL;
