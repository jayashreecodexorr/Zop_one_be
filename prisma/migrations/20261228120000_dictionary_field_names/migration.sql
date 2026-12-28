-- Field names from the client field dictionary (dealer_id, store_id, status_code, odometer_km...).
-- Columns, keys and indexes are RENAMED in place: every row and value is kept, nothing is dropped or reset.

-- Columns
ALTER TABLE "roles" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "locations" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "memberships" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "refresh_sessions" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "linked_accounts" RENAME COLUMN "linked_tenant_id" TO "linked_dealer_id";
ALTER TABLE "view_sessions" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "audit_logs" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "customers" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "vehicles" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "vehicles" RENAME COLUMN "color" TO "exterior_colour";
ALTER TABLE "vehicles" RENAME COLUMN "kilometres" TO "odometer_km";
ALTER TABLE "vehicles" RENAME COLUMN "price" TO "advertised_price";
ALTER TABLE "vehicles" RENAME COLUMN "status" TO "availability";
ALTER TABLE "api_keys" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "api_keys" RENAME COLUMN "created_by_id" TO "created_by";
ALTER TABLE "leads" RENAME COLUMN "tenant_id" TO "dealer_id";
ALTER TABLE "leads" RENAME COLUMN "location_id" TO "store_id";
ALTER TABLE "leads" RENAME COLUMN "status" TO "status_code";
ALTER TABLE "leads" RENAME COLUMN "type" TO "purchase_type";
ALTER TABLE "leads" RENAME COLUMN "created_by_id" TO "created_by";
ALTER TABLE "leads" RENAME COLUMN "down_payment" TO "max_down_payment";
ALTER TABLE "leads" RENAME COLUMN "timeframe" TO "purchase_timeframe";
ALTER TABLE "leads" RENAME COLUMN "last_customer_reply_at" TO "last_contact_at";
ALTER TABLE "lead_vehicles" RENAME COLUMN "vehicle_id" TO "inventory_vehicle_id";
ALTER TABLE "trade_ins" RENAME COLUMN "value" TO "trade_value";
ALTER TABLE "trade_ins" RENAME COLUMN "payoff" TO "payoff_amount";
ALTER TABLE "lead_notes" RENAME COLUMN "text" TO "body";
ALTER TABLE "lead_requested_items" RENAME COLUMN "key" TO "document_type";
ALTER TABLE "teams" RENAME COLUMN "tenant_id" TO "dealer_id";

-- Foreign keys
ALTER TABLE "roles" RENAME CONSTRAINT "roles_tenant_id_fkey" TO "roles_dealer_id_fkey";
ALTER TABLE "locations" RENAME CONSTRAINT "locations_tenant_id_fkey" TO "locations_dealer_id_fkey";
ALTER TABLE "memberships" RENAME CONSTRAINT "memberships_tenant_id_fkey" TO "memberships_dealer_id_fkey";
ALTER TABLE "linked_accounts" RENAME CONSTRAINT "linked_accounts_linked_tenant_id_fkey" TO "linked_accounts_linked_dealer_id_fkey";
ALTER TABLE "view_sessions" RENAME CONSTRAINT "view_sessions_tenant_id_fkey" TO "view_sessions_dealer_id_fkey";
ALTER TABLE "audit_logs" RENAME CONSTRAINT "audit_logs_tenant_id_fkey" TO "audit_logs_dealer_id_fkey";
ALTER TABLE "customers" RENAME CONSTRAINT "customers_tenant_id_fkey" TO "customers_dealer_id_fkey";
ALTER TABLE "vehicles" RENAME CONSTRAINT "vehicles_tenant_id_fkey" TO "vehicles_dealer_id_fkey";
ALTER TABLE "api_keys" RENAME CONSTRAINT "api_keys_tenant_id_fkey" TO "api_keys_dealer_id_fkey";
ALTER TABLE "api_keys" RENAME CONSTRAINT "api_keys_created_by_id_fkey" TO "api_keys_created_by_fkey";
ALTER TABLE "leads" RENAME CONSTRAINT "leads_tenant_id_fkey" TO "leads_dealer_id_fkey";
ALTER TABLE "leads" RENAME CONSTRAINT "leads_location_id_fkey" TO "leads_store_id_fkey";
ALTER TABLE "leads" RENAME CONSTRAINT "leads_created_by_id_fkey" TO "leads_created_by_fkey";
ALTER TABLE "lead_vehicles" RENAME CONSTRAINT "lead_vehicles_vehicle_id_fkey" TO "lead_vehicles_inventory_vehicle_id_fkey";
ALTER TABLE "teams" RENAME CONSTRAINT "teams_tenant_id_fkey" TO "teams_dealer_id_fkey";

-- Indexes
ALTER INDEX "roles_tenant_id_key_idx" RENAME TO "roles_dealer_id_key_idx";
ALTER INDEX "locations_tenant_id_name_key_key" RENAME TO "locations_dealer_id_name_key_key";
ALTER INDEX "memberships_tenant_id_user_id_idx" RENAME TO "memberships_dealer_id_user_id_idx";
ALTER INDEX "memberships_user_id_tenant_id_key" RENAME TO "memberships_user_id_dealer_id_key";
ALTER INDEX "view_sessions_user_id_tenant_id_idx" RENAME TO "view_sessions_user_id_dealer_id_idx";
ALTER INDEX "audit_logs_tenant_id_created_at_idx" RENAME TO "audit_logs_dealer_id_created_at_idx";
ALTER INDEX "customers_tenant_id_phone_key_idx" RENAME TO "customers_dealer_id_phone_key_idx";
ALTER INDEX "customers_tenant_id_email_idx" RENAME TO "customers_dealer_id_email_idx";
ALTER INDEX "customers_tenant_id_created_at_idx" RENAME TO "customers_dealer_id_created_at_idx";
ALTER INDEX "vehicles_tenant_id_make_idx" RENAME TO "vehicles_dealer_id_make_idx";
ALTER INDEX "vehicles_tenant_id_vin_idx" RENAME TO "vehicles_dealer_id_vin_idx";
ALTER INDEX "vehicles_tenant_id_stock_number_key" RENAME TO "vehicles_dealer_id_stock_number_key";
ALTER INDEX "api_keys_tenant_id_created_at_idx" RENAME TO "api_keys_dealer_id_created_at_idx";
ALTER INDEX "leads_tenant_id_location_id_created_at_idx" RENAME TO "leads_dealer_id_store_id_created_at_idx";
ALTER INDEX "leads_tenant_id_status_closed_at_idx" RENAME TO "leads_dealer_id_status_code_closed_at_idx";
ALTER INDEX "leads_tenant_id_owner_id_idx" RENAME TO "leads_dealer_id_owner_id_idx";
ALTER INDEX "leads_tenant_id_appointment_at_idx" RENAME TO "leads_dealer_id_appointment_at_idx";
ALTER INDEX "lead_vehicles_vehicle_id_idx" RENAME TO "lead_vehicles_inventory_vehicle_id_idx";
ALTER INDEX "lead_requested_items_lead_id_key_key" RENAME TO "lead_requested_items_lead_id_document_type_key";
ALTER INDEX "teams_tenant_id_idx" RENAME TO "teams_dealer_id_idx";
