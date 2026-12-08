-- Keep existing subtype values unchanged; the optional Latin code is separate.
ALTER TABLE "products"."products" ADD COLUMN IF NOT EXISTS "subtype_code" text;
