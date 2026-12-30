-- An appointment that was booked together with a test drive. It moves and ends with that drive;
-- an appointment a user booked stays when the drive is cancelled.
ALTER TABLE "appointments" ADD COLUMN "is_from_test_drive" BOOLEAN NOT NULL DEFAULT false;
