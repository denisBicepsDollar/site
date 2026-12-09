-- Repair databases that ran the earlier create-before-rename migration.
-- Never merge two populated tables automatically: identical IDs can mean different messages.
CREATE SCHEMA IF NOT EXISTS "messages";
--> statement-breakpoint
DO $$
DECLARE
    contacts_has_rows boolean;
    messages_has_rows boolean;
    id_sequence text;
BEGIN
    IF to_regclass('"messages"."contacts"') IS NOT NULL
       AND to_regclass('"messages"."messages"') IS NULL THEN
        ALTER TABLE "messages"."contacts" RENAME TO "messages";
    ELSIF to_regclass('"messages"."contacts"') IS NOT NULL
       AND to_regclass('"messages"."messages"') IS NOT NULL THEN
        -- Prevent writes while deciding whether the legacy data can be copied safely.
        LOCK TABLE "messages"."contacts", "messages"."messages" IN ACCESS EXCLUSIVE MODE;
        SELECT EXISTS (SELECT 1 FROM "messages"."contacts") INTO contacts_has_rows;
        SELECT EXISTS (SELECT 1 FROM "messages"."messages") INTO messages_has_rows;
        IF contacts_has_rows AND messages_has_rows THEN
            RAISE EXCEPTION 'Both messages.contacts and messages.messages contain data; back up and reconcile them manually before retrying';
        ELSIF contacts_has_rows THEN
            IF to_regclass('"messages"."contacts_legacy_migrated"') IS NOT NULL THEN
                RAISE EXCEPTION 'messages.contacts_legacy_migrated already exists; back up and reconcile the tables manually';
            END IF;
            id_sequence := pg_get_serial_sequence('messages.messages', 'id');
            IF id_sequence IS NULL THEN
                RAISE EXCEPTION 'messages.messages.id has no owned sequence; repair the schema before migrating contacts';
            END IF;
            INSERT INTO "messages"."messages" ("id", "name", "email", "phone", "message", "created_at")
              SELECT "id", "name", "email", "phone", "message", "created_at" FROM "messages"."contacts";
            -- Advance only: do not reuse IDs that were previously allocated and deleted.
            EXECUTE format('SELECT setval(%L, GREATEST((SELECT last_value FROM %s), (SELECT MAX(id) FROM messages.messages)), true)', id_sequence, id_sequence);
            ALTER TABLE "messages"."contacts" RENAME TO "contacts_legacy_migrated";
        END IF;
    END IF;
END
$$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "messages"."messages" (
    "id" serial PRIMARY KEY,
    "name" text,
    "email" text,
    "phone" text,
    "message" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now()
);
