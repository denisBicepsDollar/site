-- Обращения из формы «Связаться с нами» хранятся в сообщениях схемы messages.
CREATE TABLE IF NOT EXISTS "messages"."messages" (
    "id" serial PRIMARY KEY,
    "name" text,
    "email" text,
    "phone" text,
    "message" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now()
);

-- Совместимость со старыми базами: раньше обращения лежали в messages.contacts.
DO $$
BEGIN
    IF to_regclass('"messages"."contacts"') IS NOT NULL
        AND to_regclass('"messages"."messages"') IS NULL THEN
        ALTER TABLE "messages"."contacts" RENAME TO "messages";
    END IF;
END
$$;
