// @ts-nocheck
import express from "express";
import { db, usersTable, passwordResetTokensTable } from "@workspace/db";
import { eq, and, gt, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { sendEmail, passwordResetOtpEmailHtml } from "../lib/email";
import { getClientIp, persistentRateLimit } from "../middlewares/rateLimit";

const router = express.Router();

const resetRequestIpLimit = persistentRateLimit({
  name: "password-reset-request-ip",
  limit: 5,
  windowMs: 15 * 60 * 1000,
  identity: getClientIp,
  message: "Too many reset requests. Please try again later.",
});
const resetRequestEmailLimit = persistentRateLimit({
  name: "password-reset-request-email",
  limit: 3,
  windowMs: 60 * 60 * 1000,
  identity: (req) => String(req.body?.email ?? "").toLowerCase().trim().slice(0, 320),
  skip: (req) => typeof req.body?.email !== "string" || !req.body.email.trim(),
  message: "Too many reset requests. Please try again later.",
});
const resetAttemptIpLimit = persistentRateLimit({
  name: "password-reset-attempt-ip",
  limit: 30,
  windowMs: 60 * 60 * 1000,
  identity: getClientIp,
  message: "Too many reset attempts. Please try again later.",
});
const resetAttemptEmailLimit = persistentRateLimit({
  name: "password-reset-attempt-email",
  limit: 5,
  windowMs: 60 * 60 * 1000,
  identity: (req) => String(req.body?.email ?? "").toLowerCase().trim().slice(0, 320),
  skip: (req) => typeof req.body?.email !== "string" || !req.body.email.trim(),
  message: "Too many reset attempts. Please try again later.",
});

router.post("/forgot-password", resetRequestIpLimit, resetRequestEmailLimit, async (req, res) => {
  const { email } = req.body;
  if (typeof email !== "string" || !email.trim() || email.length > 320) {
    res.status(400).json({ error: "Email is required" });
    return;
  }

  // Normalize to lowercase + trim so lookup matches regardless of how the
  // email was stored at registration (case-insensitive comparison)
  const normalizedEmail = email.toLowerCase().trim();

  const [user] = await db
    .select({ id: usersTable.id, username: usersTable.username, email: usersTable.email })
    .from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${normalizedEmail}`)
    .limit(1);

  if (!user) {
    // Don't reveal whether email exists
    res.json({ message: "If an account with that email exists, a reset code has been sent." });
    return;
  }

  await db
    .update(passwordResetTokensTable)
    .set({ usedAt: new Date() })
    .where(and(eq(passwordResetTokensTable.userId, user.id), sql`${passwordResetTokensTable.usedAt} IS NULL`));

  // Generate a 6-digit OTP code
  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db.insert(passwordResetTokensTable).values({
    userId: user.id,
    token: code,
    expiresAt,
  });

  try {
    await sendEmail(user.email, "SteamFamily: Confirm your password change", passwordResetOtpEmailHtml(code, user.username));
  } catch (emailErr: any) {
    // Log to server so SMTP issues are visible, but don't leak details to the client
    console.error("[forgot-password] Failed to send reset email to", user.email, ":", emailErr?.message ?? emailErr);
  }

  res.json({ message: "If an account with that email exists, a reset code has been sent." });
});

router.post("/reset-password", resetAttemptIpLimit, resetAttemptEmailLimit, async (req, res) => {
  const { email, token, newPassword } = req.body;

  if (
    typeof email !== "string" ||
    !email.trim() ||
    email.length > 320 ||
    typeof token !== "string" ||
    !/^\d{6}$/.test(token) ||
    typeof newPassword !== "string" ||
    newPassword.length < 6
  ) {
    res.status(400).json({ error: "Email, 6-digit code, and new password (min 6 chars) are required" });
    return;
  }

  const normalizedEmail = email.toLowerCase().trim();
  const [user] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${normalizedEmail}`)
    .limit(1);

  if (!user) {
    res.status(400).json({ error: "Invalid or expired reset code" });
    return;
  }

  const [resetToken] = await db
    .select()
    .from(passwordResetTokensTable)
    .where(
      and(
        eq(passwordResetTokensTable.userId, user.id),
        eq(passwordResetTokensTable.token, token),
        gt(passwordResetTokensTable.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!resetToken || resetToken.usedAt) {
    res.status(400).json({ error: "Invalid or expired reset code" });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  await db
    .update(usersTable)
    .set({ passwordHash })
    .where(eq(usersTable.id, resetToken.userId));

  await db
    .update(passwordResetTokensTable)
    .set({ usedAt: new Date() })
    .where(and(eq(passwordResetTokensTable.userId, user.id), sql`${passwordResetTokensTable.usedAt} IS NULL`));

  res.json({ message: "Password reset successfully. You can now log in." });
});

export default router;
