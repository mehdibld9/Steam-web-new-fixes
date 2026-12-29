CREATE TABLE IF NOT EXISTS "kofi_checkout_references" (
  "reference" text PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "product_code" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "used_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "kofi_checkout_references_expires_at_idx"
  ON "kofi_checkout_references" ("expires_at");
