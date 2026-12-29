// @ts-nocheck
import express from "express";
import crypto from "node:crypto";
import { logger } from "../lib/logger";

const router = express.Router();
const PRO_PRODUCT_CODES = new Set(["d203f0e0a8", "ff42d9583f", "5e3fa0fe88"]);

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
  if (!messageId) {
    res.status(400).json({ error: "Ko-fi message ID is required" });
    return;
  }

  const purchasedItem = payload.type === "Shop Order" &&
    Array.isArray(payload.shop_items) &&
    payload.shop_items.find((item: any) =>
      typeof item?.direct_link_code === "string" &&
      PRO_PRODUCT_CODES.has(item.direct_link_code)
    );
  if (!purchasedItem) {
    res.status(200).json({ received: true, processed: false });
    return;
  }
  logger.info({ messageId }, "Ko-fi Pro order received; buyer redeems the code delivered by Ko-fi");
  res.status(200).json({ received: true, processed: false, fulfillment: "redeem_code" });
});

export default router;
