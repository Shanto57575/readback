-- The public demo login is read-only: it can review findings but not change setup.
ALTER TABLE "User" ADD COLUMN "readOnly" BOOLEAN NOT NULL DEFAULT false;
