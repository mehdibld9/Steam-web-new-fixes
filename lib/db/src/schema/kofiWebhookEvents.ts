import { pgTable, serial, integer, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const kofiWebhookEventsTable = pgTable("kofi_webhook_events", {
  id: serial("id").primaryKey(),
  messageId: text("message_id").notNull(),
  transactionId: text("transaction_id"),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
  payerEmail: text("payer_email").notNull(),
  productCode: text("product_code").notNull(),
  amount: text("amount").notNull(),
  currency: text("currency").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("kofi_webhook_events_message_id_idx").on(table.messageId),
  uniqueIndex("kofi_webhook_events_transaction_id_idx").on(table.transactionId),
]);

export type KofiWebhookEvent = typeof kofiWebhookEventsTable.$inferSelect;
