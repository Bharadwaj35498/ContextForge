"use strict";
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const pinoHttp = require("pino-http");

const { loadConfig } = require("./config/env");
const logger = require("./utils/logger");
const { createLimiters } = require("./middleware/rateLimiter");
const { createApiKeyMiddleware } = require("./middleware/apiKey");
const { validate, ChatRequestSchema, TokenizeSchema } = require("./middleware/validate");
const { handleChat, MODELS } = require("./utils/hcc");
const { countTokens } = require("./utils/tokenizer");

// ── Boot ──────────────────────────────────────────────────────────────────────
const config = loadConfig();
const app = express();
const startTime = Date.now();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // frontend handles its own CSP
  crossOriginEmbedderPolicy: false,
}));

// ── CORS ──────────────────────────────────────────────────────────────────────
const allowedOrigins = config.ALLOWED_ORIGINS.split(",").map((o) => o.trim());
app.use(cors({
  origin: (origin, callback) => {

    if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type", "X-Groq-Api-Key", "X-Session-Id"],
  maxAge: 86400,
}));

// ── Request logging ───────────────────────────────────────────────────────────
app.use(pinoHttp({
  logger,
  customLogLevel: (req, res) => (res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
  serializers: {
    req: (req) => ({ method: req.method, url: req.url, ip: req.remoteAddress }),
    res: (res) => ({ status: res.statusCode }),
  },
}));

// ── Body parser ───────────────────────────────────────────────────────────────
app.use(express.json({ limit: "2mb" }));

// ── Rate limiters ─────────────────────────────────────────────────────────────

app.set("trust proxy", 1);
const { globalLimiter, chatLimiter } = createLimiters(config);
app.use(globalLimiter);

const apiKeyAuth = createApiKeyMiddleware(config, logger);

// ── Routes ────────────────────────────────────────────────────────────────────

// Health check — no auth, no rate limit
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    uptime: Math.floor((Date.now() - startTime) / 1000),
    env: config.NODE_ENV,
    mode: config.GROQ_API_KEY ? "server-key" : "byok",
    version: "1.0.0",
  });
});

// Available models
app.get("/api/models", apiKeyAuth, (req, res) => {
  res.json(MODELS);
});

app.get("/api/config", (req, res) => {
  res.json({
    byokMode: !config.GROQ_API_KEY,
    hccEnabled: true,
    maxMessagesPerRequest: 500,
  });
});

// Main chat endpoint
app.post(
  "/api/chat",
  chatLimiter,
  apiKeyAuth,
  validate(ChatRequestSchema),
  async (req, res) => {
    const { messages, model, systemPrompt, enableHCC } = req.body;

    try {

      // across requests in the same conversation. Clients send their own

      const rawSession = req.headers["x-session-id"] || req.ip || "default";
      const sessionId  = rawSession.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "default";

      const result = await handleChat({
        messages,
        modelKey: model,
        systemPrompt,
        enableHCC,
        sessionId,
        apiKey: req.groqApiKey,
        config,
      });

      res.json(result);
    } catch (err) {
      const status = err.response?.status ?? 500;
      const message = err.response?.data?.error?.message ?? err.message ?? "Unexpected error";

      logger.error({ status, message, model }, "Chat request failed");

      // Never leak internal errors to client in production
      const clientMessage =
        config.NODE_ENV === "production" && status === 500
          ? "An internal error occurred. Please try again."
          : message;

      res.status(status).json({ error: clientMessage });
    }
  }
);

// Token counting utility
app.post(
  "/api/tokenize",
  apiKeyAuth,
  validate(TokenizeSchema),
  (req, res) => {
    res.json({ estimated: countTokens(req.body.text) });
  }
);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  if (err.message?.startsWith("CORS")) {
    return res.status(403).json({ error: err.message });
  }
  logger.error({ err: err.message }, "Unhandled error");
  res.status(500).json({ error: "Internal server error" });
});

// ── Start ─────────────────────────────────────────────────────────────────────
const server = app.listen(config.PORT, () => {
  logger.info(
    { port: config.PORT, mode: config.GROQ_API_KEY ? "server-key" : "byok", env: config.NODE_ENV },
    "ContextForge API started"
  );
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
function shutdown(signal) {
  logger.info({ signal }, "Shutting down gracefully...");
  server.close(() => {
    logger.info("All connections closed. Exiting.");
    process.exit(0);
  });
  // Force exit after 10s if connections hang
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("uncaughtException", (err) => {
  logger.fatal({ err: err.message }, "Uncaught exception — shutting down");
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  logger.fatal({ reason: String(reason) }, "Unhandled rejection — shutting down");
  process.exit(1);
});
