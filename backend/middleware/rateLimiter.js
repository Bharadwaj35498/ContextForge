const rateLimit = require("express-rate-limit");

function createLimiters(config) {
  // Global limiter — all routes
  const globalLimiter = rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    max: config.RATE_LIMIT_GLOBAL_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please slow down." },
    skip: (req) => req.path === "/health", // never limit health checks
  });

  const chatLimiter = rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    max: config.RATE_LIMIT_CHAT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: `Max ${config.RATE_LIMIT_CHAT_MAX} chat requests per minute. Wait a moment.` },
    keyGenerator: (req) => {

      return req.ip || req.socket?.remoteAddress || "unknown";
    },
  });

  return { globalLimiter, chatLimiter };
}

module.exports = { createLimiters };
