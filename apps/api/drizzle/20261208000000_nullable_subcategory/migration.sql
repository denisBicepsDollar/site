ALTER TABLE "products"."products" ALTER COLUMN "subcategory" DROP NOT NULL;
--> statement-breakpoint
INSERT INTO "products"."catalog_labels" ("kind", "slug", "label_ru") VALUES
  ('subcategory', 'foliage', 'Декоративно-лиственные'),
    ('subcategory', 'fooliage', 'Декоративно-лиственные'),
  ('subcategory', 'flowering', 'Цветущие')
ON CONFLICT ("kind", "slug") DO NOTHING;
