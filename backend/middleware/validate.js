const { z } = require("zod");
const { MODELS } = require("../utils/hcc");

// ─── Schemas ──────────────────────────────────────────────────────────────────

const MessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(32_000), // max ~8k tokens per message
});

const ChatRequestSchema = z.object({
  messages: z
    .array(MessageSchema)
    .min(1, "At least one message required")
    .max(500, "Too many messages — start a new session"),
  model: z.enum(Object.keys(MODELS)).default("gpt-oss-20b"),
  systemPrompt: z.string().max(4_000).default("You are a helpful assistant."),
  enableHCC: z.boolean().default(true),
});

const TokenizeSchema = z.object({
  text: z.string().max(100_000),
});

// ─── Middleware factory ────────────────────────────────────────────────────────

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: result.error.flatten().fieldErrors,
      });
    }
    req.body = result.data; // use coerced/defaulted values
    next();
  };
}

module.exports = { validate, ChatRequestSchema, TokenizeSchema };
