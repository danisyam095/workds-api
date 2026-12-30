CREATE TYPE "application_source" AS ENUM('NEW', 'PARTNER', 'REFERRAL', 'REPEAT_ORDER', 'TMC', 'BLAST');--> statement-breakpoint
CREATE TYPE "application_type" AS ENUM('NEW', 'REPEAT_ORDER');--> statement-breakpoint
CREATE TYPE "contract_closure_source" AS ENUM('PAYMENT', 'TOP_UP');--> statement-breakpoint
CREATE TYPE "contract_status" AS ENUM('ACTIVE', 'PAID_OFF');--> statement-breakpoint
CREATE TYPE "decision_outcome" AS ENUM('APPROVED', 'APPROVED_WITH_CHANGES', 'REJECTED', 'CANCELED');--> statement-breakpoint
CREATE TYPE "document_owner_type" AS ENUM('PROJECTION', 'FOLLOW_UP', 'APPLICATION', 'DECISION', 'PAYMENT', 'PARTNER');--> statement-breakpoint
CREATE TYPE "document_status" AS ENUM('PENDING_UPLOAD', 'FAILED', 'ACTIVE', 'DELETED', 'PURGE_PENDING', 'PURGED');--> statement-breakpoint
CREATE TYPE "follow_up_method" AS ENUM('CHAT', 'PHONE', 'VISIT');--> statement-breakpoint
CREATE TYPE "follow_up_outcome" AS ENUM('INTERESTED', 'READY_TO_APPLY', 'NOT_INTERESTED', 'CONSIDERING', 'NEGOTIATING', 'UNREACHABLE', 'CANCELED');--> statement-breakpoint
CREATE TYPE "gender" AS ENUM('MALE', 'FEMALE');--> statement-breakpoint
CREATE TYPE "guarantor_relationship" AS ENUM('PARENT', 'SPOUSE', 'CHILD', 'SIBLING', 'OTHER_RELATIVE', 'OTHER');--> statement-breakpoint
CREATE TYPE "housing_status" AS ENUM('OWNED', 'PARENTS', 'FAMILY', 'RENTED', 'EMPLOYER_PROVIDED');--> statement-breakpoint
CREATE TYPE "income_type" AS ENUM('FIXED', 'VARIABLE');--> statement-breakpoint
CREATE TYPE "marital_status" AS ENUM('SINGLE', 'MARRIED', 'DIVORCED', 'WIDOW', 'WIDOWER');--> statement-breakpoint
CREATE TYPE "payment_method" AS ENUM('PRINT_RV', 'OFFICE', 'RETAIL', 'TRANSFER');--> statement-breakpoint
CREATE TYPE "prospect_status" AS ENUM('ACTIVE', 'READY_FOR_APPLICATION', 'AWAITING_DECISION', 'COMPLETED', 'CANCELED');--> statement-breakpoint
CREATE TYPE "religion" AS ENUM('ISLAM', 'PROTESTANT', 'CATHOLIC', 'HINDU', 'BUDDHIST', 'CONFUCIAN', 'OTHER');--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL CONSTRAINT "users_email_key" UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL CONSTRAINT "sessions_token_key" UNIQUE,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"value" text NOT NULL CONSTRAINT "verifications_value_key" UNIQUE,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prospects" (
	"id" uuid PRIMARY KEY,
	"name" text NOT NULL,
	"phone_number" text NOT NULL,
	"address" text,
	"unit_description" text,
	"planned_loan_amount" bigint,
	"notes" text,
	"status" "prospect_status" DEFAULT 'ACTIVE'::"prospect_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "prospects_phone_number_check" CHECK ("phone_number" ~ '^\+62[1-9][0-9]{0,12}$'),
	CONSTRAINT "prospects_planned_loan_amount_check" CHECK ("planned_loan_amount" is null or "planned_loan_amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "follow_ups" (
	"id" uuid PRIMARY KEY,
	"prospect_id" uuid NOT NULL,
	"follow_up_date" date NOT NULL,
	"method" "follow_up_method" NOT NULL,
	"outcome" "follow_up_outcome" NOT NULL,
	"notes" text,
	"next_follow_up_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" uuid PRIMARY KEY,
	"national_id" text NOT NULL CONSTRAINT "members_national_id_key" UNIQUE,
	"name" text NOT NULL,
	"place_of_birth" text NOT NULL,
	"date_of_birth" date NOT NULL,
	"gender" "gender" NOT NULL,
	"address_province" text NOT NULL,
	"address_city" text NOT NULL,
	"address_district" text NOT NULL,
	"address_village" text NOT NULL,
	"address_neighborhood_unit" text NOT NULL,
	"address_community_unit" text NOT NULL,
	"address_postal_code" text NOT NULL,
	"address_details" text NOT NULL,
	"religion" "religion" NOT NULL,
	"marital_status" "marital_status" NOT NULL,
	"occupation" text NOT NULL,
	"phone_number" text NOT NULL CONSTRAINT "members_phone_number_key" UNIQUE,
	"is_blacklisted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "members_national_id_check" CHECK ("national_id" ~ '^[0-9]{16}$'),
	CONSTRAINT "members_phone_number_check" CHECK ("phone_number" ~ '^\+62[1-9][0-9]{0,12}$')
);
--> statement-breakpoint
CREATE TABLE "guarantors" (
	"id" uuid PRIMARY KEY,
	"national_id" text NOT NULL CONSTRAINT "guarantors_national_id_key" UNIQUE,
	"name" text NOT NULL,
	"place_of_birth" text NOT NULL,
	"date_of_birth" date NOT NULL,
	"address_province" text NOT NULL,
	"address_city" text NOT NULL,
	"address_district" text NOT NULL,
	"address_village" text NOT NULL,
	"address_neighborhood_unit" text NOT NULL,
	"address_community_unit" text NOT NULL,
	"address_postal_code" text NOT NULL,
	"address_details" text NOT NULL,
	"occupation" text NOT NULL,
	"phone_number" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "guarantors_national_id_check" CHECK ("national_id" ~ '^[0-9]{16}$'),
	CONSTRAINT "guarantors_phone_number_check" CHECK ("phone_number" is null or "phone_number" ~ '^\+62[1-9][0-9]{0,12}$')
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" uuid PRIMARY KEY,
	"make" text NOT NULL,
	"model" text NOT NULL,
	"year" integer NOT NULL,
	"tax_due_date" date NOT NULL,
	"license_plate_number" text NOT NULL CONSTRAINT "vehicles_license_plate_number_key" UNIQUE,
	"engine_number" text NOT NULL CONSTRAINT "vehicles_engine_number_key" UNIQUE,
	"chassis_number" text NOT NULL CONSTRAINT "vehicles_chassis_number_key" UNIQUE,
	"vehicle_ownership_certificate_number" text NOT NULL CONSTRAINT "vehicles_vehicle_ownership_certificate_number_key" UNIQUE,
	"vehicle_ownership_certificate_name" text NOT NULL,
	"vehicle_ownership_certificate_address" text NOT NULL,
	"invoice_number" text,
	"color" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "vehicles_year_check" CHECK ("year" between 1000 and 9999),
	CONSTRAINT "vehicles_tax_due_date_check" CHECK (extract(month from "tax_due_date") <> 2 or extract(day from "tax_due_date") <> 29)
);
--> statement-breakpoint
CREATE TABLE "partners" (
	"id" uuid PRIMARY KEY,
	"national_id" text,
	"name" text NOT NULL,
	"address_province" text NOT NULL,
	"address_city" text NOT NULL,
	"address_district" text NOT NULL,
	"address_village" text NOT NULL,
	"address_neighborhood_unit" text NOT NULL,
	"address_community_unit" text NOT NULL,
	"address_postal_code" text NOT NULL,
	"address_details" text NOT NULL,
	"phone_number" text,
	"whats_app_number" text,
	"bank_name" text,
	"account_holder_name" text,
	"bank_account_number" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "partners_national_id_check" CHECK ("national_id" is null or "national_id" ~ '^[0-9]{16}$'),
	CONSTRAINT "partners_contact_phone_check" CHECK (("phone_number" is null or "phone_number" ~ '^\+62[1-9][0-9]{0,12}$') and ("whats_app_number" is null or "whats_app_number" ~ '^\+62[1-9][0-9]{0,12}$'))
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY,
	"prospect_id" uuid NOT NULL CONSTRAINT "applications_prospect_id_key" UNIQUE,
	"member_id" uuid NOT NULL,
	"guarantor_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"partner_id" uuid,
	"referred_member_id" uuid,
	"application_type" "application_type" NOT NULL,
	"application_source" "application_source" NOT NULL,
	"application_date" date NOT NULL,
	"previous_contract_number" text,
	"residence_province" text NOT NULL,
	"residence_city" text NOT NULL,
	"residence_district" text NOT NULL,
	"residence_village" text NOT NULL,
	"residence_neighborhood_unit" text NOT NULL,
	"residence_community_unit" text NOT NULL,
	"residence_postal_code" text NOT NULL,
	"residence_address_details" text NOT NULL,
	"housing_status" "housing_status" NOT NULL,
	"residence_duration" text,
	"guarantor_relationship" "guarantor_relationship" NOT NULL,
	"market_price" bigint NOT NULL,
	"adjusted_market_value" bigint NOT NULL,
	"requested_loan_amount" bigint NOT NULL,
	"requested_tenor_months" integer NOT NULL,
	"requested_monthly_installment_amount" bigint NOT NULL,
	"loan_purpose" text NOT NULL,
	"survey_notes" text NOT NULL,
	"current_occupation" text NOT NULL,
	"income_type" "income_type" NOT NULL,
	"workplace_name" text NOT NULL,
	"workplace_address" text,
	"monthly_income_amount" bigint NOT NULL,
	"employment_duration" text,
	"member_snapshot_national_id" text NOT NULL,
	"member_snapshot_name" text NOT NULL,
	"member_snapshot_place_of_birth" text NOT NULL,
	"member_snapshot_date_of_birth" date NOT NULL,
	"member_snapshot_gender" "gender" NOT NULL,
	"member_snapshot_address_province" text NOT NULL,
	"member_snapshot_address_city" text NOT NULL,
	"member_snapshot_address_district" text NOT NULL,
	"member_snapshot_address_village" text NOT NULL,
	"member_snapshot_address_neighborhood_unit" text NOT NULL,
	"member_snapshot_address_community_unit" text NOT NULL,
	"member_snapshot_address_postal_code" text NOT NULL,
	"member_snapshot_address_details" text NOT NULL,
	"member_snapshot_religion" "religion" NOT NULL,
	"member_snapshot_marital_status" "marital_status" NOT NULL,
	"member_snapshot_phone_number" text NOT NULL,
	"guarantor_snapshot_national_id" text NOT NULL,
	"guarantor_snapshot_name" text NOT NULL,
	"guarantor_snapshot_place_of_birth" text NOT NULL,
	"guarantor_snapshot_date_of_birth" date NOT NULL,
	"guarantor_snapshot_address_province" text NOT NULL,
	"guarantor_snapshot_address_city" text NOT NULL,
	"guarantor_snapshot_address_district" text NOT NULL,
	"guarantor_snapshot_address_village" text NOT NULL,
	"guarantor_snapshot_address_neighborhood_unit" text NOT NULL,
	"guarantor_snapshot_address_community_unit" text NOT NULL,
	"guarantor_snapshot_address_postal_code" text NOT NULL,
	"guarantor_snapshot_address_details" text NOT NULL,
	"guarantor_snapshot_phone_number" text,
	"guarantor_snapshot_occupation" text NOT NULL,
	"member_snapshot_id_card_occupation" text NOT NULL,
	"vehicle_snapshot_make" text NOT NULL,
	"vehicle_snapshot_model" text NOT NULL,
	"vehicle_snapshot_year" integer NOT NULL,
	"vehicle_snapshot_tax_due_date" date NOT NULL,
	"vehicle_snapshot_license_plate" text NOT NULL,
	"vehicle_snapshot_engine_number" text NOT NULL,
	"vehicle_snapshot_chassis_number" text NOT NULL,
	"vehicle_snapshot_ownership_certificate_number" text NOT NULL,
	"vehicle_snapshot_ownership_certificate_name" text NOT NULL,
	"vehicle_snapshot_ownership_certificate_address" text NOT NULL,
	"vehicle_snapshot_invoice_number" text,
	"vehicle_snapshot_color" text,
	"submitted_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "applications_application_type_source_check" CHECK (("application_type" = 'NEW' and "application_source" in ('NEW', 'PARTNER', 'REFERRAL')) or ("application_type" = 'REPEAT_ORDER' and "application_source" in ('REPEAT_ORDER', 'TMC', 'BLAST'))),
	CONSTRAINT "applications_partner_source_check" CHECK (("application_source" = 'PARTNER' and "partner_id" is not null and "referred_member_id" is null) or ("application_source" = 'REFERRAL' and "partner_id" is null and "referred_member_id" is not null) or ("application_source" not in ('PARTNER', 'REFERRAL') and "partner_id" is null and "referred_member_id" is null)),
	CONSTRAINT "applications_previous_contract_number_check" CHECK ("application_type" <> 'REPEAT_ORDER' or ("previous_contract_number" is not null and btrim("previous_contract_number") <> '')),
	CONSTRAINT "applications_member_snapshot_national_id_check" CHECK ("member_snapshot_national_id" ~ '^[0-9]{16}$'),
	CONSTRAINT "applications_guarantor_snapshot_national_id_check" CHECK ("guarantor_snapshot_national_id" ~ '^[0-9]{16}$'),
	CONSTRAINT "applications_member_snapshot_phone_number_check" CHECK ("member_snapshot_phone_number" ~ '^\+62[1-9][0-9]{0,12}$'),
	CONSTRAINT "applications_guarantor_snapshot_phone_number_check" CHECK ("guarantor_snapshot_phone_number" is null or "guarantor_snapshot_phone_number" ~ '^\+62[1-9][0-9]{0,12}$'),
	CONSTRAINT "applications_requested_loan_amount_check" CHECK ("requested_loan_amount" > 0),
	CONSTRAINT "applications_requested_monthly_installment_amount_check" CHECK ("requested_monthly_installment_amount" > 0),
	CONSTRAINT "applications_market_price_check" CHECK ("market_price" > 0),
	CONSTRAINT "applications_adjusted_market_value_check" CHECK ("adjusted_market_value" > 0),
	CONSTRAINT "applications_requested_tenor_months_check" CHECK ("requested_tenor_months" > 0),
	CONSTRAINT "applications_monthly_income_amount_check" CHECK ("monthly_income_amount" >= 0),
	CONSTRAINT "applications_vehicle_snapshot_tax_due_date_check" CHECK (extract(month from "vehicle_snapshot_tax_due_date") <> 2 or extract(day from "vehicle_snapshot_tax_due_date") <> 29)
);
--> statement-breakpoint
CREATE TABLE "application_decisions" (
	"id" uuid PRIMARY KEY,
	"application_id" uuid NOT NULL CONSTRAINT "application_decisions_application_id_key" UNIQUE,
	"outcome" "decision_outcome" NOT NULL,
	"contract_number" text CONSTRAINT "application_decisions_contract_number_key" UNIQUE,
	"final_loan_amount" bigint,
	"final_tenor_months" integer,
	"final_monthly_installment_amount" bigint,
	"first_due_date" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "application_decisions_outcome_fields_check" CHECK ((("outcome" in ('APPROVED', 'APPROVED_WITH_CHANGES') and "contract_number" is not null and btrim("contract_number") <> '' and "final_loan_amount" > 0 and "final_tenor_months" > 0 and "final_monthly_installment_amount" > 0 and "first_due_date" is not null) or ("outcome" in ('REJECTED', 'CANCELED') and "contract_number" is null and "final_loan_amount" is null and "final_tenor_months" is null and "final_monthly_installment_amount" is null and "first_due_date" is null))),
	CONSTRAINT "application_decisions_first_due_date_check" CHECK ("first_due_date" is null or extract(day from "first_due_date") between 1 and 24),
	CONSTRAINT "application_decisions_notes_check" CHECK ("outcome" = 'APPROVED' or "notes" is not null)
);
--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" uuid PRIMARY KEY,
	"application_id" uuid NOT NULL CONSTRAINT "contracts_application_id_key" UNIQUE,
	"application_decision_id" uuid NOT NULL,
	"booking_date" date NOT NULL,
	"status" "contract_status" DEFAULT 'ACTIVE'::"contract_status" NOT NULL,
	"closure_source" "contract_closure_source",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "contracts_status_closure_source_check" CHECK (("status" = 'ACTIVE' and "closure_source" is null) or ("status" = 'PAID_OFF' and "closure_source" in ('PAYMENT', 'TOP_UP')))
);
--> statement-breakpoint
CREATE TABLE "installment_schedules" (
	"id" uuid PRIMARY KEY,
	"contract_id" uuid NOT NULL,
	"installment_number" integer NOT NULL,
	"due_date" date NOT NULL,
	"amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "installment_schedules_installment_number_check" CHECK ("installment_number" > 0),
	CONSTRAINT "installment_schedules_amount_check" CHECK ("amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY,
	"installment_schedule_id" uuid NOT NULL,
	"payment_date" date NOT NULL,
	"amount" bigint NOT NULL,
	"payment_method" "payment_method" NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "payments_amount_check" CHECK ("amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "monthly_targets" (
	"id" uuid PRIMARY KEY,
	"year" integer NOT NULL,
	"month" integer NOT NULL,
	"target_amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "monthly_targets_year_check" CHECK ("year" between 1 and 9999),
	CONSTRAINT "monthly_targets_month_check" CHECK ("month" between 1 and 12),
	CONSTRAINT "monthly_targets_target_amount_check" CHECK ("target_amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "holidays" (
	"id" uuid PRIMARY KEY,
	"date" date NOT NULL CONSTRAINT "holidays_date_key" UNIQUE
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY,
	"object_key" text NOT NULL CONSTRAINT "documents_object_key_key" UNIQUE,
	"mime_type" text,
	"size_bytes" integer,
	"sha256" text,
	"width" integer,
	"height" integer,
	"status" "document_status" NOT NULL,
	"replaced_by_document_id" uuid CONSTRAINT "documents_replaced_by_document_id_key" UNIQUE,
	"uploaded_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"purge_eligible_at" timestamp with time zone,
	"purged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_replaced_by_document_id_check" CHECK ("replaced_by_document_id" is null or "replaced_by_document_id" <> "id"),
	CONSTRAINT "documents_active_metadata_check" CHECK ("status" <> 'ACTIVE' or ("mime_type" = 'image/webp' and "size_bytes" between 1 and 10485760 and "sha256" ~ '^[0-9A-Fa-f]{64}$' and "width" > 0 and "height" > 0)),
	CONSTRAINT "documents_status_timestamps_check" CHECK (("status" = 'PENDING_UPLOAD' and "uploaded_at" is null and "deleted_at" is null and "purge_eligible_at" is null and "purged_at" is null) or ("status" = 'FAILED' and "uploaded_at" is null and "deleted_at" is null and "purge_eligible_at" is null) or ("status" = 'ACTIVE' and "uploaded_at" is not null and "deleted_at" is null and "purge_eligible_at" is null and "purged_at" is null) or ("status" in ('DELETED', 'PURGE_PENDING') and "uploaded_at" is not null and "deleted_at" is not null and "purge_eligible_at" is not null and "purged_at" is null) or ("status" = 'PURGED' and "uploaded_at" is not null and "deleted_at" is not null and "purge_eligible_at" is not null and "purged_at" is not null)),
	CONSTRAINT "documents_purge_eligible_at_check" CHECK ("purge_eligible_at" is null or "purge_eligible_at" = "deleted_at" + interval '30 days')
);
--> statement-breakpoint
CREATE TABLE "document_requirements" (
	"id" uuid PRIMARY KEY,
	"owner_type" "document_owner_type" NOT NULL,
	"category" text NOT NULL,
	"slot_code" text NOT NULL,
	"is_required" boolean GENERATED ALWAYS AS (min_files > 0) STORED,
	"min_files" integer NOT NULL,
	"max_files" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_requirements_min_files_check" CHECK ("min_files" >= 0),
	CONSTRAINT "document_requirements_max_files_check" CHECK ("max_files" >= "min_files")
);
--> statement-breakpoint
CREATE TABLE "document_attachments" (
	"id" uuid PRIMARY KEY,
	"document_id" uuid NOT NULL CONSTRAINT "document_attachments_document_id_key" UNIQUE,
	"prospect_id" uuid,
	"follow_up_id" uuid,
	"application_id" uuid,
	"application_decision_id" uuid,
	"payment_id" uuid,
	"partner_id" uuid,
	"requirement_id" uuid NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_attachments_exactly_one_owner_check" CHECK (num_nonnulls("prospect_id", "follow_up_id", "application_id", "application_decision_id", "payment_id", "partner_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "document_audit_events" (
	"id" uuid PRIMARY KEY,
	"document_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_user_id" text,
	"slot_code" text NOT NULL,
	"sha256" text,
	"mime_type" text,
	"size_bytes" integer,
	"width" integer,
	"height" integer,
	CONSTRAINT "document_audit_events_slot_code_check" CHECK (btrim("slot_code") <> ''),
	CONSTRAINT "document_audit_events_dimensions_check" CHECK (("width" is null and "height" is null) or ("width" > 0 and "height" > 0)),
	CONSTRAINT "document_audit_events_size_bytes_check" CHECK ("size_bytes" is null or "size_bytes" between 1 and 10485760),
	CONSTRAINT "document_audit_events_sha256_check" CHECK ("sha256" is null or "sha256" ~ '^[0-9A-Fa-f]{64}$')
);
--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" ("user_id");--> statement-breakpoint
CREATE INDEX "accounts_user_id_idx" ON "accounts" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_provider_id_account_id_key" ON "accounts" ("provider_id","account_id");--> statement-breakpoint
CREATE INDEX "verifications_identifier_idx" ON "verifications" ("identifier");--> statement-breakpoint
CREATE INDEX "verifications_expires_at_idx" ON "verifications" ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "prospects_active_phone_number_key" ON "prospects" ("phone_number") WHERE (status IN ('ACTIVE'::prospect_status, 'READY_FOR_APPLICATION'::prospect_status, 'AWAITING_DECISION'::prospect_status));--> statement-breakpoint
CREATE INDEX "follow_ups_prospect_created_at_id_idx" ON "follow_ups" ("prospect_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "applications_member_id_idx" ON "applications" ("member_id");--> statement-breakpoint
CREATE INDEX "applications_guarantor_id_idx" ON "applications" ("guarantor_id");--> statement-breakpoint
CREATE INDEX "applications_vehicle_id_idx" ON "applications" ("vehicle_id");--> statement-breakpoint
CREATE INDEX "applications_partner_id_idx" ON "applications" ("partner_id");--> statement-breakpoint
CREATE INDEX "applications_referred_member_id_idx" ON "applications" ("referred_member_id");--> statement-breakpoint
CREATE INDEX "applications_application_date_idx" ON "applications" ("application_date");--> statement-breakpoint
CREATE UNIQUE INDEX "application_decisions_id_application_id_key" ON "application_decisions" ("id","application_id");--> statement-breakpoint
CREATE INDEX "contracts_application_decision_id_application_id_idx" ON "contracts" ("application_decision_id","application_id");--> statement-breakpoint
CREATE UNIQUE INDEX "installment_schedules_contract_id_installment_number_key" ON "installment_schedules" ("contract_id","installment_number");--> statement-breakpoint
CREATE INDEX "payments_installment_schedule_id_payment_date_idx" ON "payments" ("installment_schedule_id","payment_date");--> statement-breakpoint
CREATE UNIQUE INDEX "monthly_targets_year_month_key" ON "monthly_targets" ("year","month");--> statement-breakpoint
CREATE INDEX "documents_sha256_idx" ON "documents" ("sha256");--> statement-breakpoint
CREATE INDEX "documents_status_purge_eligible_at_idx" ON "documents" ("status","purge_eligible_at");--> statement-breakpoint
CREATE UNIQUE INDEX "document_requirements_owner_type_slot_code_key" ON "document_requirements" ("owner_type","slot_code");--> statement-breakpoint
CREATE INDEX "document_attachments_prospect_requirement_idx" ON "document_attachments" ("prospect_id","requirement_id");--> statement-breakpoint
CREATE INDEX "document_attachments_follow_up_requirement_idx" ON "document_attachments" ("follow_up_id","requirement_id");--> statement-breakpoint
CREATE INDEX "document_attachments_application_requirement_idx" ON "document_attachments" ("application_id","requirement_id");--> statement-breakpoint
CREATE INDEX "document_attachments_decision_requirement_idx" ON "document_attachments" ("application_decision_id","requirement_id");--> statement-breakpoint
CREATE INDEX "document_attachments_payment_requirement_idx" ON "document_attachments" ("payment_id","requirement_id");--> statement-breakpoint
CREATE INDEX "document_attachments_partner_requirement_idx" ON "document_attachments" ("partner_id","requirement_id");--> statement-breakpoint
CREATE INDEX "document_attachments_requirement_id_idx" ON "document_attachments" ("requirement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "document_attachments_active_prospect_slot_key" ON "document_attachments" ("prospect_id","requirement_id") WHERE "prospect_id" is not null and "is_active";--> statement-breakpoint
CREATE UNIQUE INDEX "document_attachments_active_follow_up_slot_key" ON "document_attachments" ("follow_up_id","requirement_id") WHERE "follow_up_id" is not null and "is_active";--> statement-breakpoint
CREATE UNIQUE INDEX "document_attachments_active_application_slot_key" ON "document_attachments" ("application_id","requirement_id") WHERE "application_id" is not null and "is_active";--> statement-breakpoint
CREATE UNIQUE INDEX "document_attachments_active_decision_slot_key" ON "document_attachments" ("application_decision_id","requirement_id") WHERE "application_decision_id" is not null and "is_active";--> statement-breakpoint
CREATE UNIQUE INDEX "document_attachments_active_payment_slot_key" ON "document_attachments" ("payment_id","requirement_id") WHERE "payment_id" is not null and "is_active";--> statement-breakpoint
CREATE UNIQUE INDEX "document_attachments_active_partner_slot_key" ON "document_attachments" ("partner_id","requirement_id") WHERE "partner_id" is not null and "is_active";--> statement-breakpoint
CREATE INDEX "document_audit_events_document_id_occurred_at_idx" ON "document_audit_events" ("document_id","occurred_at");--> statement-breakpoint
CREATE INDEX "document_audit_events_actor_user_id_occurred_at_idx" ON "document_audit_events" ("actor_user_id","occurred_at");--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_guarantor_id_fkey" FOREIGN KEY ("guarantor_id") REFERENCES "guarantors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_referred_member_id_fkey" FOREIGN KEY ("referred_member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "application_decisions" ADD CONSTRAINT "application_decisions_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_application_decision_id_application_id_fkey" FOREIGN KEY ("application_decision_id","application_id") REFERENCES "application_decisions"("id","application_id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "installment_schedules" ADD CONSTRAINT "installment_schedules_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_installment_schedule_id_fkey" FOREIGN KEY ("installment_schedule_id") REFERENCES "installment_schedules"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_replaced_by_document_id_fkey" FOREIGN KEY ("replaced_by_document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_attachments" ADD CONSTRAINT "document_attachments_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_attachments" ADD CONSTRAINT "document_attachments_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_attachments" ADD CONSTRAINT "document_attachments_follow_up_id_fkey" FOREIGN KEY ("follow_up_id") REFERENCES "follow_ups"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_attachments" ADD CONSTRAINT "document_attachments_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_attachments" ADD CONSTRAINT "document_attachments_application_decision_id_fkey" FOREIGN KEY ("application_decision_id") REFERENCES "application_decisions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_attachments" ADD CONSTRAINT "document_attachments_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_attachments" ADD CONSTRAINT "document_attachments_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_attachments" ADD CONSTRAINT "document_attachments_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "document_requirements"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_audit_events" ADD CONSTRAINT "document_audit_events_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint
ALTER TABLE "document_audit_events" ADD CONSTRAINT "document_audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;--> statement-breakpoint

CREATE FUNCTION "reject_follow_up_update_or_delete"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	RAISE EXCEPTION 'Follow-up records are append-only';
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "follow_ups_append_only_trigger"
BEFORE UPDATE OR DELETE ON "follow_ups"
FOR EACH ROW EXECUTE FUNCTION "reject_follow_up_update_or_delete"();--> statement-breakpoint

CREATE FUNCTION "prevent_decision_changes_after_contract"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	IF EXISTS (SELECT 1 FROM "contracts" WHERE "application_decision_id" = OLD."id") THEN
		RAISE EXCEPTION 'Decision cannot change after its contract is recorded';
	END IF;
	IF OLD."outcome" IN ('REJECTED', 'CANCELED') THEN
		RAISE EXCEPTION 'Rejected or canceled decisions are final';
	END IF;
	IF TG_OP = 'DELETE' THEN
		RETURN OLD;
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "decision_contract_integrity_trigger"
BEFORE UPDATE OR DELETE ON "application_decisions"
FOR EACH ROW EXECUTE FUNCTION "prevent_decision_changes_after_contract"();--> statement-breakpoint

CREATE FUNCTION "prevent_contract_from_invalid_decision"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
	v_outcome "decision_outcome";
BEGIN
	SELECT "outcome" INTO v_outcome
	FROM "application_decisions"
	WHERE "id" = NEW."application_decision_id"
		AND "application_id" = NEW."application_id"
	FOR SHARE;
	IF NOT FOUND OR v_outcome NOT IN ('APPROVED', 'APPROVED_WITH_CHANGES') THEN
		RAISE EXCEPTION 'Contract requires an approved decision for the same application';
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "contract_decision_validity_trigger"
BEFORE INSERT OR UPDATE OF "application_id", "application_decision_id" ON "contracts"
FOR EACH ROW EXECUTE FUNCTION "prevent_contract_from_invalid_decision"();--> statement-breakpoint

CREATE FUNCTION "prevent_multiple_active_member_vehicle_contracts"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
	v_member_id uuid;
	v_vehicle_id uuid;
	v_conflicting_contract_id uuid;
BEGIN
	SELECT "member_id", "vehicle_id" INTO v_member_id, v_vehicle_id
	FROM "applications"
	WHERE "id" = NEW."application_id"
	FOR SHARE;
	IF NOT FOUND THEN
		RAISE EXCEPTION 'Contract application does not exist';
	END IF;

	PERFORM "id" FROM "members" WHERE "id" = v_member_id FOR UPDATE;
	PERFORM "id" FROM "vehicles" WHERE "id" = v_vehicle_id FOR UPDATE;

	IF NEW."status" = 'ACTIVE' THEN
		SELECT existing."id" INTO v_conflicting_contract_id
		FROM "contracts" AS existing
		JOIN "applications" AS existing_application
			ON existing_application."id" = existing."application_id"
		WHERE existing."status" = 'ACTIVE'
			AND existing."id" IS DISTINCT FROM NEW."id"
			AND (
				existing_application."member_id" = v_member_id
				OR existing_application."vehicle_id" = v_vehicle_id
			)
		ORDER BY existing."id"
		LIMIT 1
		FOR UPDATE OF existing;
		IF FOUND THEN
			RAISE EXCEPTION 'Member or vehicle already has an active contract';
		END IF;
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "contract_active_member_vehicle_guard_trigger"
BEFORE INSERT OR UPDATE OF "application_id", "status" ON "contracts"
FOR EACH ROW EXECUTE FUNCTION "prevent_multiple_active_member_vehicle_contracts"();--> statement-breakpoint

CREATE FUNCTION "prevent_installment_overpayment"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
	v_schedule_amount bigint;
	v_paid_amount numeric;
	v_excluded_payment_id uuid;
BEGIN
	IF TG_OP = 'UPDATE' THEN
		v_excluded_payment_id := OLD."id";
		PERFORM "id"
		FROM "installment_schedules"
		WHERE "id" IN (OLD."installment_schedule_id", NEW."installment_schedule_id")
		ORDER BY "id"
		FOR UPDATE;
	ELSE
		PERFORM "id"
		FROM "installment_schedules"
		WHERE "id" = NEW."installment_schedule_id"
		FOR UPDATE;
	END IF;

	SELECT "amount" INTO v_schedule_amount
	FROM "installment_schedules"
	WHERE "id" = NEW."installment_schedule_id"
	FOR UPDATE;
	IF NOT FOUND THEN
		RAISE EXCEPTION 'Installment schedule does not exist';
	END IF;

	SELECT COALESCE(sum("amount"), 0) INTO v_paid_amount
	FROM "payments"
	WHERE "installment_schedule_id" = NEW."installment_schedule_id"
		AND "id" IS DISTINCT FROM v_excluded_payment_id;
	IF v_paid_amount + NEW."amount" > v_schedule_amount THEN
		RAISE EXCEPTION 'Payment total exceeds installment amount';
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "payment_installment_amount_limit_trigger"
BEFORE INSERT OR UPDATE OF "installment_schedule_id", "amount" ON "payments"
FOR EACH ROW EXECUTE FUNCTION "prevent_installment_overpayment"();--> statement-breakpoint

CREATE FUNCTION "refresh_contract_payment_status"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
	v_old_schedule_id uuid;
	v_new_schedule_id uuid;
	v_contract_id uuid;
	v_scheduled_total numeric;
	v_paid_total numeric;
BEGIN
	IF TG_OP IN ('UPDATE', 'DELETE') THEN
		v_old_schedule_id := OLD."installment_schedule_id";
	END IF;
	IF TG_OP IN ('INSERT', 'UPDATE') THEN
		v_new_schedule_id := NEW."installment_schedule_id";
	END IF;

	FOR v_contract_id IN
		SELECT DISTINCT "contract_id"
		FROM "installment_schedules"
		WHERE "id" = ANY(ARRAY[v_old_schedule_id, v_new_schedule_id])
		ORDER BY "contract_id"
	LOOP
		PERFORM "id" FROM "contracts" WHERE "id" = v_contract_id FOR UPDATE;
		SELECT COALESCE((
			SELECT sum("amount") FROM "installment_schedules" WHERE "contract_id" = v_contract_id
		), 0), COALESCE((
			SELECT sum(payment."amount")
			FROM "payments" AS payment
			JOIN "installment_schedules" AS schedule
				ON schedule."id" = payment."installment_schedule_id"
			WHERE schedule."contract_id" = v_contract_id
		), 0)
		INTO v_scheduled_total, v_paid_total;

		IF v_scheduled_total > 0 AND v_paid_total >= v_scheduled_total THEN
			UPDATE "contracts"
			SET "status" = 'PAID_OFF', "closure_source" = 'PAYMENT'
			WHERE "id" = v_contract_id AND "status" = 'ACTIVE';
		ELSIF v_paid_total < v_scheduled_total THEN
			UPDATE "contracts"
			SET "status" = 'ACTIVE', "closure_source" = NULL
			WHERE "id" = v_contract_id
				AND "status" = 'PAID_OFF'
				AND "closure_source" = 'PAYMENT';
		END IF;
	END LOOP;
	RETURN NULL;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "payment_contract_status_refresh_trigger"
AFTER INSERT OR UPDATE OR DELETE ON "payments"
FOR EACH ROW EXECUTE FUNCTION "refresh_contract_payment_status"();--> statement-breakpoint

CREATE FUNCTION "reject_installment_schedule_update_or_delete"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	RAISE EXCEPTION 'Installment schedules are immutable';
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "installment_schedules_immutable_trigger"
BEFORE UPDATE OR DELETE ON "installment_schedules"
FOR EACH ROW EXECUTE FUNCTION "reject_installment_schedule_update_or_delete"();--> statement-breakpoint

CREATE FUNCTION "validate_contract_installment_schedules"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
	v_contract_id uuid;
	v_tenor integer;
	v_first_due_date date;
	v_installment_amount bigint;
	v_count bigint;
	v_min_installment integer;
	v_max_installment integer;
BEGIN
	IF TG_TABLE_NAME = 'contracts' THEN
		v_contract_id := NEW."id";
	ELSIF TG_OP = 'DELETE' THEN
		v_contract_id := OLD."contract_id";
	ELSE
		v_contract_id := NEW."contract_id";
	END IF;

	SELECT decision."final_tenor_months", decision."first_due_date",
		decision."final_monthly_installment_amount"
	INTO v_tenor, v_first_due_date, v_installment_amount
	FROM "contracts" AS contract
	JOIN "application_decisions" AS decision
		ON decision."id" = contract."application_decision_id"
	WHERE contract."id" = v_contract_id;
	IF NOT FOUND THEN
		RAISE EXCEPTION 'Contract decision does not exist';
	END IF;

	SELECT count(*), min("installment_number"), max("installment_number")
	INTO v_count, v_min_installment, v_max_installment
	FROM "installment_schedules"
	WHERE "contract_id" = v_contract_id;
	IF v_count <> v_tenor OR v_min_installment <> 1 OR v_max_installment <> v_tenor THEN
		RAISE EXCEPTION 'Installment schedule count does not match approved tenor';
	END IF;
	IF EXISTS (
		SELECT 1
		FROM "installment_schedules"
		WHERE "contract_id" = v_contract_id
			AND (
				"amount" <> v_installment_amount
				OR "due_date" <> (v_first_due_date + (("installment_number" - 1) * interval '1 month'))::date
			)
	) THEN
		RAISE EXCEPTION 'Installment schedules do not match approved decision';
	END IF;
	RETURN NULL;
END;
$function$;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "contracts_installment_schedules_validate_trigger"
AFTER INSERT ON "contracts"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION "validate_contract_installment_schedules"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "installment_schedules_validate_trigger"
AFTER INSERT OR UPDATE OR DELETE ON "installment_schedules"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION "validate_contract_installment_schedules"();--> statement-breakpoint

CREATE FUNCTION "set_document_purge_eligible_at"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	IF NEW."deleted_at" IS NULL THEN
		NEW."purge_eligible_at" := NULL;
	ELSE
		NEW."purge_eligible_at" := NEW."deleted_at" + interval '30 days';
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "documents_set_purge_eligible_at_trigger"
BEFORE INSERT OR UPDATE OF "deleted_at", "purge_eligible_at" ON "documents"
FOR EACH ROW EXECUTE FUNCTION "set_document_purge_eligible_at"();--> statement-breakpoint

CREATE FUNCTION "ensure_document_has_attachment"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM "document_attachments" WHERE "document_id" = NEW."id"
	) THEN
		RAISE EXCEPTION 'Every document must have exactly one attachment';
	END IF;
	RETURN NULL;
END;
$function$;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "documents_require_attachment_trigger"
AFTER INSERT OR UPDATE ON "documents"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION "ensure_document_has_attachment"();--> statement-breakpoint

CREATE FUNCTION "validate_document_replacement"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
	v_old_attachment record;
	v_new_attachment record;
	v_cycle boolean;
BEGIN
	IF NEW."replaced_by_document_id" IS NULL THEN
		RETURN NEW;
	END IF;
	SELECT "requirement_id", "prospect_id", "follow_up_id", "application_id",
		"application_decision_id", "payment_id", "partner_id"
	INTO v_old_attachment
	FROM "document_attachments"
	WHERE "document_id" = NEW."id";
	SELECT "requirement_id", "prospect_id", "follow_up_id", "application_id",
		"application_decision_id", "payment_id", "partner_id"
	INTO v_new_attachment
	FROM "document_attachments"
	WHERE "document_id" = NEW."replaced_by_document_id";
	IF NOT FOUND OR v_old_attachment IS NULL THEN
		RAISE EXCEPTION 'Replacement documents must both have attachments';
	END IF;
	IF ROW(v_old_attachment."requirement_id", v_old_attachment."prospect_id", v_old_attachment."follow_up_id",
		v_old_attachment."application_id", v_old_attachment."application_decision_id", v_old_attachment."payment_id",
		v_old_attachment."partner_id")
		IS DISTINCT FROM
		ROW(v_new_attachment."requirement_id", v_new_attachment."prospect_id", v_new_attachment."follow_up_id",
		v_new_attachment."application_id", v_new_attachment."application_decision_id", v_new_attachment."payment_id",
		v_new_attachment."partner_id") THEN
		RAISE EXCEPTION 'Replacement must use the same owner and requirement';
	END IF;
	WITH RECURSIVE replacement_chain("id", "replaced_by_document_id") AS (
		SELECT "id", "replaced_by_document_id"
		FROM "documents"
		WHERE "id" = NEW."replaced_by_document_id"
		UNION
		SELECT next_document."id", next_document."replaced_by_document_id"
		FROM "documents" AS next_document
		JOIN replacement_chain AS previous
			ON next_document."id" = previous."replaced_by_document_id"
		WHERE previous."replaced_by_document_id" IS NOT NULL
	)
	SELECT EXISTS (SELECT 1 FROM replacement_chain WHERE "id" = NEW."id") INTO v_cycle;
	IF v_cycle THEN
		RAISE EXCEPTION 'Document replacement cycle is not allowed';
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "documents_validate_replacement_trigger"
BEFORE UPDATE OF "replaced_by_document_id" ON "documents"
FOR EACH ROW EXECUTE FUNCTION "validate_document_replacement"();--> statement-breakpoint

CREATE FUNCTION "reject_referenced_document_requirement_identity_update"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	IF (NEW."owner_type" IS DISTINCT FROM OLD."owner_type"
		OR NEW."slot_code" IS DISTINCT FROM OLD."slot_code")
		AND EXISTS (
			SELECT 1 FROM "document_attachments" WHERE "requirement_id" = OLD."id"
		) THEN
		RAISE EXCEPTION 'Referenced requirement owner and slot are immutable';
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "document_requirements_identity_immutable_trigger"
BEFORE UPDATE OF "owner_type", "slot_code" ON "document_requirements"
FOR EACH ROW EXECUTE FUNCTION "reject_referenced_document_requirement_identity_update"();--> statement-breakpoint

CREATE FUNCTION "reject_document_attachment_identity_update"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	IF ROW(NEW."document_id", NEW."prospect_id", NEW."follow_up_id", NEW."application_id",
		NEW."application_decision_id", NEW."payment_id", NEW."partner_id", NEW."requirement_id")
		IS DISTINCT FROM
		ROW(OLD."document_id", OLD."prospect_id", OLD."follow_up_id", OLD."application_id",
		OLD."application_decision_id", OLD."payment_id", OLD."partner_id", OLD."requirement_id") THEN
		RAISE EXCEPTION 'Document attachment identity is immutable';
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "document_attachments_identity_immutable_trigger"
BEFORE UPDATE ON "document_attachments"
FOR EACH ROW EXECUTE FUNCTION "reject_document_attachment_identity_update"();--> statement-breakpoint

CREATE FUNCTION "reject_document_attachment_delete"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	RAISE EXCEPTION 'Document attachments cannot be deleted';
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "document_attachments_reject_delete_trigger"
BEFORE DELETE ON "document_attachments"
FOR EACH ROW EXECUTE FUNCTION "reject_document_attachment_delete"();--> statement-breakpoint

CREATE FUNCTION "validate_document_attachment_owner_type"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
	v_owner_type "document_owner_type";
BEGIN
	SELECT "owner_type" INTO v_owner_type
	FROM "document_requirements"
	WHERE "id" = NEW."requirement_id";
	IF NOT FOUND THEN
		RAISE EXCEPTION 'Document requirement does not exist';
	END IF;
	IF (NEW."prospect_id" IS NOT NULL AND v_owner_type <> 'PROJECTION')
		OR (NEW."follow_up_id" IS NOT NULL AND v_owner_type <> 'FOLLOW_UP')
		OR (NEW."application_id" IS NOT NULL AND v_owner_type <> 'APPLICATION')
		OR (NEW."application_decision_id" IS NOT NULL AND v_owner_type <> 'DECISION')
		OR (NEW."payment_id" IS NOT NULL AND v_owner_type <> 'PAYMENT')
		OR (NEW."partner_id" IS NOT NULL AND v_owner_type <> 'PARTNER') THEN
		RAISE EXCEPTION 'Document requirement owner type does not match attachment';
	END IF;
	RETURN NEW;
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "document_attachments_owner_type_match_trigger"
BEFORE INSERT OR UPDATE OF "prospect_id", "follow_up_id", "application_id",
	"application_decision_id", "payment_id", "partner_id", "requirement_id"
ON "document_attachments"
FOR EACH ROW EXECUTE FUNCTION "validate_document_attachment_owner_type"();--> statement-breakpoint

CREATE FUNCTION "enforce_document_audit_events_append_only"()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
	RAISE EXCEPTION 'Document audit events are append-only';
END;
$function$;--> statement-breakpoint
CREATE TRIGGER "document_audit_events_append_only_trigger"
BEFORE UPDATE OR DELETE ON "document_audit_events"
FOR EACH ROW EXECUTE FUNCTION "enforce_document_audit_events_append_only"();--> statement-breakpoint

INSERT INTO "document_requirements" ("id", "owner_type", "category", "slot_code", "min_files", "max_files") VALUES
	('01a246df-2836-7ff4-b3ca-3e2fb5ee2a62', 'PROJECTION', 'PROSPECT_PHOTO', 'PROJECTION_PHOTO_1', 0, 1),
	('01a246df-2839-7738-9f3e-ce66465a320c', 'PROJECTION', 'PROSPECT_PHOTO', 'PROJECTION_PHOTO_2', 0, 1),
	('01a246df-2839-7603-9866-aefa83ab9c68', 'PROJECTION', 'PROSPECT_PHOTO', 'PROJECTION_PHOTO_3', 0, 1),
	('01a246df-2839-7e4d-bf08-29fe16975ecd', 'FOLLOW_UP', 'FOLLOW_UP_PHOTO', 'FOLLOW_UP_PHOTO_1', 0, 1),
	('01a246df-2839-731f-8129-07438cc1395a', 'FOLLOW_UP', 'FOLLOW_UP_PHOTO', 'FOLLOW_UP_PHOTO_2', 0, 1),
	('01a246df-2839-7c51-aca4-23f1b94be246', 'APPLICATION', 'APPLICANT_KTP', 'APPLICANT_KTP', 1, 1),
	('01a246df-2839-7cba-8205-21f5b720ff9c', 'APPLICATION', 'GUARANTOR_KTP', 'GUARANTOR_KTP', 1, 1),
	('01a246df-2839-7e5c-a787-25ab0706e424', 'APPLICATION', 'FAMILY_CARD', 'FAMILY_CARD', 1, 1),
	('01a246df-2839-7c56-b2ec-222bac6c88d9', 'APPLICATION', 'STNK', 'VEHICLE_REGISTRATION_1', 1, 1),
	('01a246df-2839-7931-bf9a-9a65819a64a8', 'APPLICATION', 'BPKB', 'VEHICLE_OWNERSHIP_1', 1, 1),
	('01a246df-2839-7741-9657-b4357ddfb81a', 'APPLICATION', 'HOUSE_PHOTO', 'HOUSE_PHOTO', 1, 1),
	('01a246df-2839-7cea-99e4-e15b28feea27', 'APPLICATION', 'SURVEY_PHOTO', 'SURVEY_PHOTO', 1, 1),
	('01a246df-2839-714a-85d0-9a2049bd3fcf', 'APPLICATION', 'VEHICLE_PHOTO', 'MOTOR_LEFT', 1, 1),
	('01a246df-2839-7fef-8ec8-56aa4e0274c8', 'APPLICATION', 'VEHICLE_PHOTO', 'MOTOR_FRONT', 1, 1),
	('01a246df-2839-7a22-94e5-243890181de3', 'APPLICATION', 'VEHICLE_PHOTO', 'MOTOR_RIGHT', 1, 1),
	('01a246df-2839-738c-bc01-c0cf714dd6cf', 'APPLICATION', 'VEHICLE_PHOTO', 'MOTOR_REAR', 1, 1),
	('01a246df-2839-75c9-93af-bac0829cd318', 'APPLICATION', 'DOMICILE_LETTER', 'DOMICILE_LETTER', 0, 1),
	('01a246df-2839-7dad-924f-92552a6b49d8', 'APPLICATION', 'MARRIAGE_CERTIFICATE', 'MARRIAGE_CERTIFICATE', 0, 1),
	('01a246df-2839-71cb-814c-c31e0511e9c2', 'APPLICATION', 'DIVORCE_CERTIFICATE', 'DIVORCE_CERTIFICATE', 0, 1),
	('01a246df-2839-72d8-9d71-e1fccc42d1a1', 'APPLICATION', 'STNK', 'VEHICLE_REGISTRATION_2', 0, 1),
	('01a246df-2839-7544-bc12-5b968c4e7a90', 'APPLICATION', 'BPKB', 'VEHICLE_OWNERSHIP_2', 0, 1),
	('01a246df-2839-707b-a168-b681dc231d6c', 'APPLICATION', 'BPKB', 'VEHICLE_OWNERSHIP_3', 0, 1),
	('01a246df-2839-762c-80e2-217a90adca55', 'APPLICATION', 'BPKB', 'VEHICLE_OWNERSHIP_4', 0, 1),
	('01a246df-2839-7446-b4d8-667225c04af5', 'APPLICATION', 'SUPPORTING_PHOTO', 'SUPPORTING_PHOTO_1', 0, 1),
	('01a246df-283b-74f5-bacf-233f1a9423ce', 'APPLICATION', 'SUPPORTING_PHOTO', 'SUPPORTING_PHOTO_2', 0, 1),
	('01a246df-283c-7739-ab10-b38149ebc5bd', 'APPLICATION', 'SUPPORTING_PHOTO', 'SUPPORTING_PHOTO_3', 0, 1),
	('01a246df-283c-7510-b891-e9f134c114d2', 'APPLICATION', 'SUPPORTING_PHOTO', 'SUPPORTING_PHOTO_4', 0, 1),
	('01a246df-283c-7bfb-bc26-7b87b19e408a', 'APPLICATION', 'RECEIVABLE_CARD_PHOTO', 'RECEIVABLE_CARD_PHOTO', 0, 1),
	('01a246df-283c-7e94-a2cf-310df75e83f9', 'APPLICATION', 'COLLATERAL_PHOTO', 'COLLATERAL_PHOTO', 0, 1),
	('01a246df-283c-7e6d-aa7a-ba1e0cc64b43', 'DECISION', 'APPLICATION_DECISION_PHOTO', 'DECISION_DOCUMENT_1', 0, 1),
	('01a246df-283c-7a40-96b6-909e60885873', 'DECISION', 'APPLICATION_DECISION_PHOTO', 'DECISION_DOCUMENT_2', 0, 1),
	('01a246df-283c-7893-a2b4-f218e77c9188', 'PAYMENT', 'PAYMENT_DOCUMENT', 'PAYMENT_DOCUMENT_1', 0, 1),
	('01a246df-283c-793a-85b6-6a857725ed47', 'PAYMENT', 'PAYMENT_DOCUMENT', 'PAYMENT_DOCUMENT_2', 0, 1),
	('01a246df-283c-7161-a026-3ca21766f13d', 'PARTNER', 'PARTNER_ID_PHOTO', 'PARTNER_ID_PHOTO', 0, 1);