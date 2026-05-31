/**
 * API Key Auth Middleware
 *
 * Server-key mode: GROQ_API_KEY is set in env — all requests use it, clients never see it.
 * BYOK mode:       GROQ_API_KEY not set — clients must supply X-Groq-Api-Key header.
 */
function createApiKeyMiddleware(config, logger) {
  return (req, res, next) => {
    if (config.GROQ_API_KEY) {

      req.groqApiKey = config.GROQ_API_KEY;
      return next();
    }

    // BYOK mode: read from header
    const clientKey = req.headers["x-groq-api-key"];
    if (!clientKey) {
      return res.status(401).json({
        error: "No Groq API key provided. Add your key in the sidebar or set GROQ_API_KEY on the server.",
        byok: true,
      });
    }

    if (!clientKey.startsWith("gsk_") || clientKey.length < 20) {
      return res.status(401).json({
        error: "Invalid Groq API key format. Keys start with gsk_",
        byok: true,
      });
    }

    req.groqApiKey = clientKey;
    next();
  };
}

module.exports = { createApiKeyMiddleware };
