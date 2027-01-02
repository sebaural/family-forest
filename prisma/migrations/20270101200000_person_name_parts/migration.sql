-- AlterTable
ALTER TABLE "User" ADD COLUMN     "firstName" TEXT,
ADD COLUMN     "lastName" TEXT,
ADD COLUMN     "middleName" TEXT;

-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "middleName" TEXT;

-- Fill the new columns from the single name, as src/lib/person-name.ts splits it:
-- the last word is the surname, and a one-word name is a first name only.
UPDATE "User"
SET "firstName" = CASE
      WHEN btrim("name") ~ '\s' THEN regexp_replace(btrim("name"), '\s+\S+$', '')
      ELSE btrim("name")
    END,
    "lastName" = CASE
      WHEN btrim("name") ~ '\s' THEN substring(btrim("name") from '\S+$')
      ELSE NULL
    END
WHERE btrim(coalesce("name", '')) <> '';
