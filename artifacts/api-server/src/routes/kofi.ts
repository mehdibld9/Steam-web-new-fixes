// @ts-nocheck
import express from "express";
import crypto from "node:crypto";
import { db, kofiWebhookEventsTable, usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = express.Router();
const PRO_PRODUCT_CODE = "5e3fa0fe88";
const PRO_DURATION_DAYS = 365;
const PRO_POINTS_REWARD = 1000;

function isValidVerificationToken(received: unknown, expected: string): boolean {
  if (typeof received !== "string") return false;
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

router.post("/webhook", async (req, res) => {
  const expectedToken = process.env.KOFI_VERIFICATION_TOKEN;
  if (!expectedToken) {
    logger.error("Ko-fi webhook received but KOFI_VERIFICATION_TOKEN is not configured");
    res.status(503).json({ error: "Ko-fi webhook is not configured" });
    return;
  }

  const rawData = typeof req.body?.data !== "undefined" ? req.body.data : req.body;
  let payload: Record<string, any>;
  try {
    payload = typeof rawData === "string" ? JSON.parse(rawData) : rawData;
  } catch {
    res.status(400).json({ error: "Invalid Ko-fi webhook payload" });
    return;
  }

  if (!payload || typeof payload !== "object" ||
      !isValidVerificationToken(payload.verification_token, expectedToken)) {
    res.status(403).json({ error: "Invalid Ko-fi verification token" });
    return;
  }

  const messageId = typeof payload.message_id === "string" ? payload.message_id : "";
  const transactionId = typeof payload.kofi_transaction_id === "string"
    ? payload.kofi_transaction_id
    : null;
  if (!messageId) {
    res.status(400).json({ error: "Ko-fi message ID is required" });
    return;
  }

  const productPurchased = payload.type === "Shop Order" &&
    Array.isArray(payload.shop_items) &&
    payload.shop_items.some((item: any) => item?.direct_link_code === PRO_PRODUCT_CODE);
  if (!productPurchased) {
    res.status(200).json({ received: true, processed: false });
    return;
  }

  const payerEmail = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const currency = typeof payload.currency === "string" ? payload.currency : "";
  const amount = String(payload.amount ?? "");
  if (!payerEmail || !currency || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    res.status(400).json({ error: "Ko-fi payment details are incomplete" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(sql`lower(${usersTable.email}) = ${payerEmail}`)
      .limit(1);

    const [event] = await tx
      .insert(kofiWebhookEventsTable)
      .values({
        messageId,
        transactionId,
        userId: user?.id ?? null,
        payerEmail,
        productCode: PRO_PRODUCT_CODE,
        amount,
        currency,
        status: user ? "processed" : "unmatched",
      })
      .onConflictDoNothing()
      .returning({ id: kofiWebhookEventsTable.id });

    if (!event) return "duplicate";
    if (!user) return "unmatched";

    const expiresAt = new Date(Date.now() + PRO_DURATION_DAYS * 24 * 60 * 60 * 1000);
    await tx
      .update(usersTable)
      .set({
        premiumTier: "pro",
        premiumExpiresAt: expiresAt,
        points: sql`${usersTable.points} + ${PRO_POINTS_REWARD}`,
      })
      .where(eq(usersTable.id, user.id));

    return "processed";
  });

  if (result === "unmatched") {
    logger.warn({ messageId, transactionId }, "Ko-fi Pro payment email did not match a SteamFamily user");
  } else if (result === "processed") {
    logger.info({ messageId, transactionId }, "Ko-fi Pro payment processed");
  }

  res.status(200).json({ received: true, processed: result === "processed", result });
});

export default router;
