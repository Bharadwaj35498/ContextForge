const pino = require("pino");

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  ...(process.env.NODE_ENV !== "production"
    ? { transport: { target: "pino-pretty", options: { colorize: true, translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname" } } }
    : {}),
  base: { service: "contextforge-api", env: process.env.NODE_ENV || "development" },
  redact: { paths: ["req.headers.authorization", 'req.headers["x-groq-api-key"]'], censor: "[REDACTED]" },
});

module.exports = logger;
