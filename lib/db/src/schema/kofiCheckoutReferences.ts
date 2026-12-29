import { pgTable, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const kofiCheckoutReferencesTable = pgTable("kofi_checkout_references", {
  reference: text("reference").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  productCode: text("product_code").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("kofi_checkout_references_expires_at_idx").on(table.expiresAt),
]);

export type KofiCheckoutReference = typeof kofiCheckoutReferencesTable.$inferSelect;
