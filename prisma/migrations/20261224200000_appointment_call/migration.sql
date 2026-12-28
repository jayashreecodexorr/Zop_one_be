-- Appointment confirm call: booking adds it; confirming or checking in marks it done.
-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "next_action_for_appointment" BOOLEAN NOT NULL DEFAULT false;

