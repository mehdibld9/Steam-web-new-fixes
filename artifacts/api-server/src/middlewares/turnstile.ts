// @ts-nocheck
import type { Request, Response, NextFunction } from "express";
import { logger } from "../lib/logger";
import { getClientIp } from "./rateLimit";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function requireTurnstile(expectedAction: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) {
      logger.error("Turnstile verification requested but TURNSTILE_SECRET_KEY is not configured");
      res.status(503).json({ error: "Bot verification is temporarily unavailable." });
      return;
    }

    const token = req.body?.turnstileToken;
    if (typeof token !== "string" || !token.trim()) {
      res.status(400).json({ error: "Complete the bot verification and try again." });
      return;
    }

    const formData = new URLSearchParams({
      secret,
      response: token,
      remoteip: getClientIp(req),
    });

    try {
      const response = await fetch(VERIFY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData,
      });
      if (!response.ok) {
        logger.error({ statusCode: response.status }, "Turnstile verification service returned an error");
        res.status(503).json({ error: "Bot verification is temporarily unavailable." });
        return;
      }

      const result = await response.json();
      if (!result.success || result.action !== expectedAction) {
        logger.warn(
          { action: result.action, errorCodes: result["error-codes"] },
          "Turnstile verification rejected a request",
        );
        res.status(403).json({ error: "Bot verification failed. Please try again." });
        return;
      }

      next();
    } catch (error) {
      logger.error({ err: error }, "Could not reach the Turnstile verification service");
      res.status(503).json({ error: "Bot verification is temporarily unavailable." });
    }
  };
}
