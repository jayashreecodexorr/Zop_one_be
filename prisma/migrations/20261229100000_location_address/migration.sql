-- The street address uses the "address" column that already exists
ALTER TABLE "locations" ADD COLUMN "country" TEXT,
ADD COLUMN "postal_code" TEXT;
