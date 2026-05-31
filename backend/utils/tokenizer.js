const { encode } = require("gpt-tokenizer");

/**
 * Accurately estimate token count for a string.
 * Uses cl100k_base (GPT-4 tokenizer) — close enough for Llama 3.1.
 * Falls back to char/4 heuristic if tokenizer fails.
 */
function countTokens(text) {
  if (!text || text.length === 0) return 0;
  try {
    return encode(text).length;
  } catch {
    return Math.ceil(text.length / 4);
  }
}

/**
 * Count total tokens for a messages array (includes ~4 overhead per message for role tags).
 */
function countMessagesTokens(messages) {
  return messages.reduce((acc, m) => acc + countTokens(m.content || "") + 4, 0);
}

module.exports = { countTokens, countMessagesTokens };
