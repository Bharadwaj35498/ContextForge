const { z } = require("zod");
const logger = require("../utils/logger");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.string().regex(/^\d+$/).default("3001").transform(Number),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal"]).default("info"),

  GROQ_API_KEY: z.string().startsWith("gsk_").optional().or(z.literal("")),

  ALLOWED_ORIGINS: z.string().default("http://localhost:5173,http://localhost:4173"),

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.string().default("60000").transform(Number),
  RATE_LIMIT_CHAT_MAX: z.string().default("15").transform(Number),
  RATE_LIMIT_GLOBAL_MAX: z.string().default("60").transform(Number),

  // HCC
  HCC_UTIL_CAP: z.string().default("0.82").transform(Number),
  HCC_CHUNK_SIZE: z.string().default("4").transform(Number),
  HCC_RECENCY_GUARD: z.string().default("6").transform(Number),

  // Request timeout ms
  REQUEST_TIMEOUT_MS: z.string().default("30000").transform(Number),
});

function loadConfig() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    logger.error({ errors: result.error.flatten().fieldErrors }, "Invalid environment configuration");
    process.exit(1);
  }

  const config = result.data;

  if (!config.GROQ_API_KEY) {
    logger.info("GROQ_API_KEY not set — running in BYOK mode (users supply their own key)");
  } else {
    logger.info("GROQ_API_KEY detected — running in server-key mode");
  }

  return config;
}

module.exports = { loadConfig };
