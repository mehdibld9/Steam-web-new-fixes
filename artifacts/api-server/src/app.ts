// @ts-nocheck
import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pinoHttp from "pino-http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "@workspace/db";
import router from "./routes";
import { logger } from "./lib/logger";
import { getClientIp, persistentRateLimit } from "./middlewares/rateLimit";

const app = express();

app.set("trust proxy", 1);

const PgSession = connectPgSimple(session);

const pinoMiddleware = (typeof pinoHttp === "function" ? pinoHttp : (pinoHttp as any).default) as typeof pinoHttp;

app.use(
  pinoMiddleware({
    logger,
    serializers: {
      req(req: any) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res: any) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

const defaultCorsOrigins = [
  "https://steamfamily.xyz",
  "https://www.steamfamily.xyz",
  "https://admin.steamfamily.xyz",
];
const corsOrigins = new Set(
  (process.env.CORS_ALLOWED_ORIGINS
    ? process.env.CORS_ALLOWED_ORIGINS.split(",")
    : defaultCorsOrigins)
    .map((origin) => origin.trim())
    .filter(Boolean),
);
if (process.env.NODE_ENV !== "production") {
  corsOrigins.add("http://localhost:5173");
  corsOrigins.add("http://localhost:3000");
}

app.use((_req, res, next) => {
  res.vary("Origin");
  next();
});
app.use(
  cors({
    origin: (origin, callback) => callback(null, !!origin && corsOrigins.has(origin)),
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    store: new PgSession({
      pool,
      createTableIfMissing: true,
      // Don't UPDATE the session row on every request just to bump `expire` —
      // that's an extra DB write per API call. Sessions already get a fresh
      // maxAge on login; this just stops the unnecessary churn.
      disableTouch: true,
    }),
    secret: process.env.SESSION_SECRET ?? (() => {
      if (process.env.NODE_ENV === "production") {
        console.warn("[WARN] SESSION_SECRET is not set — using fallback. Set SESSION_SECRET in your environment variables.");
      }
      return "steamshare-dev-secret";
    })(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    },
  }),
);

// Rate limiting — prevent brute-force and race-condition abuse on sensitive endpoints
const redeemLimiter = persistentRateLimit({
  name: "redeem-ip",
  windowMs: 60 * 1000,
  limit: 5,
  identity: getClientIp,
  message: "Too many requests, please try again later",
});
app.use("/api/ad-links", redeemLimiter);
app.use("/api/premium/redeem", redeemLimiter);

const authLimiter = persistentRateLimit({
  name: "auth-ip",
  windowMs: 15 * 60 * 1000,
  limit: 20,
  identity: getClientIp,
  message: "Too many attempts, please try again later",
});
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/forgot-password", authLimiter);
app.use(
  "/api/auth/login",
  persistentRateLimit({
    name: "auth-login-account",
    windowMs: 15 * 60 * 1000,
    limit: 10,
    identity: (req) => String(req.body?.username ?? "").toLowerCase().trim().slice(0, 100),
    skip: (req) => typeof req.body?.username !== "string" || !req.body.username.trim(),
    message: "Too many login attempts for this account. Please try again later.",
  }),
);

// Limit account uploads: max 10 new listings per IP per hour
// Only applies to POST /api/accounts (exact) — not likes, comments, replies, etc.
const uploadLimiter = persistentRateLimit({
  name: "account-upload-ip",
  windowMs: 60 * 60 * 1000,
  limit: 10,
  identity: getClientIp,
  message: "Too many uploads. Please wait before listing more accounts.",
});
app.use("/api/accounts", (req, res, next) => {
  if (req.method !== "POST" || req.path !== "/") {
    next();
    return;
  }
  uploadLimiter(req, res, next);
});

app.use("/api", router);

// Vercel serves the Vite build from outputDirectory; express.static is ignored there.
const serveStatic = !process.env.VERCEL;

if (serveStatic) {
  const staticDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../steamshare/dist",
  );

  app.use(express.static(staticDir));

  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(staticDir, "index.html"));
  });
}

// Keep API failures JSON so the web client can finish its query state and
// display a useful retry action instead of waiting through a browser HTML error.
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  logger.error(
    { err, method: req.method, url: req.originalUrl?.split("?")[0] },
    "Unhandled API error",
  );
  res.status(500).json({ error: "Internal server error" });
});

export default app;
