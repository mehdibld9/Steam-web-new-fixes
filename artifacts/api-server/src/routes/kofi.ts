// @ts-nocheck
import express from "express";
import crypto from "node:crypto";
import rateLimit from "express-rate-limit";
import { db, kofiCheckoutReferencesTable, kofiWebhookEventsTable, usersTable } from "@workspace/db";
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = express.Router();
const PRO_PRODUCTS: Record<string, { durationMonths: number; pointsReward: number }> = {
  d203f0e0a8: { durationMonths: 3, pointsReward: 450 },
  ff42d9583f: { durationMonths: 6, pointsReward: 950 },
  "5e3fa0fe88": { durationMonths: 12, pointsReward: 2000 },
};
const REFERENCE_EXPIRY_MS = 24 * 60 * 60 * 1000;
const referenceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function isValidVerificationToken(received: unknown, expected: string): boolean {
  if (typeof received !== "string") return false;
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

router.post("/purchase-reference", requireAuth, referenceLimiter, async (req, res) => {
  const productCode = req.body?.productCode;
  if (typeof productCode !== "string" ||
      !Object.prototype.hasOwnProperty.call(PRO_PRODUCTS, productCode)) {
    res.status(400).json({ error: "A valid Pro product is required" });
    return;
  }

  const now = new Date();
  const reference = `SF-${crypto.randomBytes(16).toString("hex").toUpperCase()}`;
  const expiresAt = new Date(now.getTime() + REFERENCE_EXPIRY_MS);

  await db.delete(kofiCheckoutReferencesTable).where(lt(kofiCheckoutReferencesTable.expiresAt, now));
  await db.insert(kofiCheckoutReferencesTable).values({
    reference,
    userId: req.session.userId!,
    productCode,
    expiresAt,
  });

  res.status(201).json({ reference, expiresAt });
});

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

  const purchasedItem = payload.type === "Shop Order" &&
    Array.isArray(payload.shop_items) &&
    payload.shop_items.find((item: any) =>
      typeof item?.direct_link_code === "string" &&
      Object.prototype.hasOwnProperty.call(PRO_PRODUCTS, item.direct_link_code)
    );
  if (!purchasedItem) {
    res.status(200).json({ received: true, processed: false });
    return;
  }
  const productCode = purchasedItem.direct_link_code as string;
  const product = PRO_PRODUCTS[productCode];
  const message = typeof payload.message === "string" ? payload.message : "";
  const referenceMatch = message.match(/\bSF-[0-9A-F]{32}\b/i);
  const purchaseReference = referenceMatch?.[0].toUpperCase() ?? null;

  const payerEmail = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const currency = typeof payload.currency === "string" ? payload.currency : "";
  const amount = String(payload.amount ?? "");
  if (!payerEmail || !currency || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    res.status(400).json({ error: "Ko-fi payment details are incomplete" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [event] = await tx
      .insert(kofiWebhookEventsTable)
      .values({
        messageId,
        transactionId,
        userId: null,
        payerEmail,
        productCode,
        amount,
        currency,
        status: "pending",
      })
      .onConflictDoNothing()
      .returning({ id: kofiWebhookEventsTable.id });

    if (!event) return "duplicate";

    let user: { id: number; premiumExpiresAt: Date | null } | undefined;
    if (purchaseReference) {
      const [reference] = await tx
        .update(kofiCheckoutReferencesTable)
        .set({ usedAt: new Date() })
        .where(and(
          eq(kofiCheckoutReferencesTable.reference, purchaseReference),
          eq(kofiCheckoutReferencesTable.productCode, productCode),
          isNull(kofiCheckoutReferencesTable.usedAt),
          gt(kofiCheckoutReferencesTable.expiresAt, new Date()),
        ))
        .returning({ userId: kofiCheckoutReferencesTable.userId });

      if (reference) {
        [user] = await tx
          .select({ id: usersTable.id, premiumExpiresAt: usersTable.premiumExpiresAt })
          .from(usersTable)
          .where(eq(usersTable.id, reference.userId))
          .limit(1);
      }
    } else {
      [user] = await tx
        .select({ id: usersTable.id, premiumExpiresAt: usersTable.premiumExpiresAt })
        .from(usersTable)
        .where(sql`lower(${usersTable.email}) = ${payerEmail}`)
        .limit(1);
    }

    if (!user) {
      const status = purchaseReference ? "invalid_reference" : "unmatched";
      await tx
        .update(kofiWebhookEventsTable)
        .set({ status })
        .where(eq(kofiWebhookEventsTable.id, event.id));
      return status;
    }

    const now = new Date();
    const currentExpiration = user.premiumExpiresAt ? new Date(user.premiumExpiresAt) : null;
    const startsAt = currentExpiration && currentExpiration > now ? currentExpiration : now;
    const expiresAt = addMonths(startsAt, product.durationMonths);
    await tx
      .update(usersTable)
      .set({
        premiumTier: "pro",
        premiumExpiresAt: expiresAt,
        points: sql`${usersTable.points} + ${product.pointsReward}`,
      })
      .where(eq(usersTable.id, user.id));

    await tx
      .update(kofiWebhookEventsTable)
      .set({ userId: user.id, status: "processed" })
      .where(eq(kofiWebhookEventsTable.id, event.id));

    return "processed";
  });

  if (result === "unmatched") {
    logger.warn({ messageId, transactionId }, "Ko-fi Pro payment email did not match a SteamFamily user");
  } else if (result === "invalid_reference") {
    logger.warn({ messageId, transactionId }, "Ko-fi Pro payment had an invalid, expired, used, or mismatched purchase reference");
  } else if (result === "processed") {
    logger.info(
      { messageId, transactionId, matchMethod: purchaseReference ? "purchase_reference" : "email" },
      "Ko-fi Pro payment processed",
    );
  }

  res.status(200).json({ received: true, processed: result === "processed", result });
});

export default router;
