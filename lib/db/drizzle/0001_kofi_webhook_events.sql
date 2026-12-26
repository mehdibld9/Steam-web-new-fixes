CREATE TABLE IF NOT EXISTS "kofi_webhook_events" (
  "id" serial PRIMARY KEY NOT NULL,
  "message_id" text NOT NULL,
  "transaction_id" text,
  "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "payer_email" text NOT NULL,
  "product_code" text NOT NULL,
  "amount" text NOT NULL,
  "currency" text NOT NULL,
  "status" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "kofi_webhook_events_message_id_idx"
  ON "kofi_webhook_events" ("message_id");
CREATE UNIQUE INDEX IF NOT EXISTS "kofi_webhook_events_transaction_id_idx"
  ON "kofi_webhook_events" ("transaction_id");
