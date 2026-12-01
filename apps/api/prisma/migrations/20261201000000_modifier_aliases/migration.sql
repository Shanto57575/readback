-- Other ways a customer may say a modifier (e.g. "boro" or "বড়" for Large).
ALTER TABLE "Modifier" ADD COLUMN "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[];
