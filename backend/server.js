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
const { handleChat, MODELS, availableModels } = require("./utils/hcc");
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

function providerError(err) {
  if (err.response?.status === 401) return "Groq rejected the API key. Check your key in Settings.";
  if (/CERT|VERIFY_LEAF/.test(err.code || "")) return "Groq certificate verification failed. Check the server trust store and restart the backend.";
  if (err.code === "ECONNABORTED") return "Groq timed out. Try again.";
  return err.response?.data?.error?.message || "Could not reach Groq. Check the server connection.";
}

app.post("/api/connection", chatLimiter, apiKeyAuth, async (req, res) => {
  try {
    res.json({ models: await availableModels(req.groqApiKey) });
  } catch (err) {
    res.status(err.response?.status || 502).json({ error: providerError(err) });
  }
});

app.get("/api/config", (req, res) => {
  res.json({
    byokMode: !config.GROQ_API_KEY,
    models: MODELS,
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

      const request = new AbortController();
      res.on("close", () => { if (!res.writableEnded) request.abort(); });
      const result = await handleChat({
        signal: request.signal,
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
      if (res.destroyed) return;
      const status = err.response?.status ?? 502;
      const message = providerError(err);

      logger.error({ status, message, model }, "Chat request failed");

      // Never leak internal errors to client in production
      const clientMessage =
        config.NODE_ENV === "production" && status === 500
          ? "An internal error occurred. Please try again."
          : message;

      const unavailable = ["model_not_found","model_decommissioned","model_permission_denied","model_not_allowed"].includes(err.response?.data?.error?.code)
        || ([400,403,404].includes(status) && /model.*(access|not found|not exist|decommissioned|not allowed|blocked|restricted)/i.test(message));
      res.status(status).json({ error: clientMessage, unavailable });
    }
  }
);

// Run a keyless retrieval experiment without retaining documents or calling Groq.
const { VectorStore } = require("./utils/vectorStore");
const { z } = require("zod");
app.post("/api/lab", chatLimiter, validate(z.object({
  text: z.string().trim().min(1).max(32000),
  query: z.string().trim().min(1).max(500),
})), (req, res) => {
  const { text, query } = req.body;
  const paragraphs = text.split(/\n\s*\n/).filter(Boolean);
  if (paragraphs.length > 200) return res.status(400).json({error: "Use up to 200 paragraphs."});
  const store = new VectorStore();
  paragraphs.forEach((p, i) => store.add(String(i), "user", p));
  const matches = store.query(query, 3).filter(m => m.score > 0);
  res.json({
    total: countTokens(text),
    selected: countTokens(matches.map(m => m.content).join("\n\n")),
    matches: matches.map(({id, content, score}) => ({id, content, score})),
  });
});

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
const server = app.listen(config.PORT, process.env.CF_HOST, () => {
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
