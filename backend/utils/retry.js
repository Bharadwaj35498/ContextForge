const logger = require("./logger");

/**
 * Retry an async function with exponential backoff.
 * @param {Function} fn - async function to retry
 * @param {Object} opts
 * @param {number} opts.attempts - max attempts (default 3)
 * @param {number} opts.baseDelayMs - initial delay in ms (default 1000)
 * @param {number} opts.maxDelayMs - max delay cap in ms (default 8000)
 * @param {Function} opts.shouldRetry - predicate: (error) => bool (default: retry on 429/5xx)
 * @param {string} opts.label - log label
 */
async function withRetry(fn, opts = {}) {
  const {
    attempts = 3,
    baseDelayMs = 1000,
    maxDelayMs = 8000,
    shouldRetry = isRetryable,
    label = "operation",
  } = opts;

  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = err.response?.status;

      if (attempt === attempts || !shouldRetry(err)) {
        logger.warn({ label, attempt, status, msg: err.message }, "No more retries");
        throw err;
      }

      const retryAfter = err.response?.headers?.["retry-after"];
      const delayMs = retryAfter
        ? parseInt(retryAfter, 10) * 1000
        : Math.min(baseDelayMs * Math.pow(2, attempt - 1) + jitter(), maxDelayMs);

      logger.warn({ label, attempt, status, delayMs }, `Retrying in ${delayMs}ms`);
      await sleep(delayMs);
    }
  }

  throw lastError;
}

function isRetryable(err) {
  const status = err.response?.status;

  if (!status) return ["ECONNRESET", "EAI_AGAIN", "ECONNREFUSED"].includes(err.code);
  return [429, 500, 502, 503, 504].includes(status);
}

function jitter() {
  return Math.floor(Math.random() * 200);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { withRetry };
