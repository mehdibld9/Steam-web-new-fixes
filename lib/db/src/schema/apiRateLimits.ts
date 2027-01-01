import { pgTable, text, integer, timestamp, index } from "drizzle-orm/pg-core";

export const apiRateLimitsTable = pgTable("api_rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("api_rate_limits_reset_at_idx").on(table.resetAt),
]);

export type ApiRateLimit = typeof apiRateLimitsTable.$inferSelect;
