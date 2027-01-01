import { createHash } from "node:crypto";
import { isIP } from "node:net";
import type { Request, Response, NextFunction } from "express";
import { lt, sql } from "drizzle-orm";
import { apiRateLimitsTable, db } from "@workspace/db";
import { logger } from "../lib/logger";

type PersistentRateLimitOptions = {
  name: string;
  limit: number;
  windowMs: number;
  identity: (req: Request) => string;
  message: string;
  skip?: (req: Request) => boolean;
};

let lastCleanupAt = 0;

export function getClientIp(req: Request): string {
  // Cloudflare must be the only public path to the Vercel origin for this header to be trusted.
  const cloudflareIp = req.get("cf-connecting-ip")?.trim();
  if (cloudflareIp && isIP(cloudflareIp)) return cloudflareIp;
  return req.ip || req.socket.remoteAddress || "unknown";
}

async function consumeRateLimit(
  name: string,
  identity: string,
  limit: number,
  windowMs: number,
) {
  const nowMs = Date.now();
  const now = new Date(nowMs);
  const resetAt = new Date(nowMs + windowMs);
  const key = createHash("sha256").update(`${name}:${identity}`).digest("hex");
  const [entry] = await db
    .insert(apiRateLimitsTable)
    .values({ key, count: 1, resetAt, updatedAt: now })
    .onConflictDoUpdate({
      target: apiRateLimitsTable.key,
      set: {
        count: sql`CASE WHEN ${apiRateLimitsTable.resetAt} <= ${now} THEN 1 ELSE ${apiRateLimitsTable.count} + 1 END`,
        resetAt: sql`CASE WHEN ${apiRateLimitsTable.resetAt} <= ${now} THEN ${resetAt} ELSE ${apiRateLimitsTable.resetAt} END`,
        updatedAt: now,
      },
    })
    .returning({
      count: apiRateLimitsTable.count,
      resetAt: apiRateLimitsTable.resetAt,
    });

  if (nowMs - lastCleanupAt > 60 * 60 * 1000) {
    lastCleanupAt = nowMs;
    try {
      await db
        .delete(apiRateLimitsTable)
        .where(lt(apiRateLimitsTable.resetAt, new Date(nowMs - 24 * 60 * 60 * 1000)));
    } catch (error) {
      logger.error({ err: error }, "Failed to clean up expired API rate limits");
    }
  }

  return {
    allowed: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
    resetAt: entry.resetAt,
  };
}

export function persistentRateLimit(options: PersistentRateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (options.skip?.(req)) {
      next();
      return;
    }

    try {
      const identity = options.identity(req).trim();
      if (!identity) {
        res.status(400).json({ error: "Rate-limit identity is required." });
        return;
      }

      const result = await consumeRateLimit(options.name, identity, options.limit, options.windowMs);
      const retryAfter = Math.max(1, Math.ceil((result.resetAt.getTime() - Date.now()) / 1000));
      res.set({
        "RateLimit-Limit": String(options.limit),
        "RateLimit-Remaining": String(result.remaining),
        "RateLimit-Reset": String(retryAfter),
        "RateLimit-Policy": `${options.limit};w=${Math.ceil(options.windowMs / 1000)}`,
      });

      if (!result.allowed) {
        res.set("Retry-After", String(retryAfter));
        res.status(429).json({ error: options.message });
        return;
      }

      next();
    } catch (error) {
      logger.error({ err: error, limiter: options.name }, "API rate-limit check failed");
      res.status(503).json({ error: "Request protection is temporarily unavailable." });
    }
  };
}
