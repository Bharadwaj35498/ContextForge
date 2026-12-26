"use strict";

const tls = require("node:tls");
const https = require("node:https");
// Keep Node's bundled and extra roots, adding Windows trust only for Groq.
const agent = process.platform === "win32" && tls.getCACertificates
  ? new https.Agent({
      ca: [...new Set([...tls.getCACertificates("default"), ...tls.getCACertificates("system")])],
    })
  : undefined;
const axios = require("axios").create({ httpsAgent: agent, maxRedirects: 0 });
const { withRetry }                    = require("./retry");
const { countTokens, countMessagesTokens } = require("./tokenizer");
const { buildRagContext, indexMessage } = require("./ragMemory");
const logger                           = require("./logger");

const GROQ_BASE = "https://api.groq.com/openai/v1";

// ── Model Registry ────────────────────────────────────────────────────────────
const MODELS = {
  "gpt-oss-20b": { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B", contextTokens: 131072 },
  "gpt-oss-120b": { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B", contextTokens: 131072 },
  "qwen-3.8-27b": { id: "qwen/qwen3.8-27b", label: "Qwen 3.8 27B (preview)", contextTokens: 131072 },
  "llama-3.3-70b": { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B", contextTokens: 131072, speed: "fast"       },
  "llama-3.1-8b":  { id: "llama-3.1-8b-instant",    label: "Llama 3.1 8B",  contextTokens: 131072, speed: "ultra-fast" },
};

// ── Groq request wrapper ──────────────────────────────────────────────────────
function makeGroqRequest(payload, apiKey, timeoutMs, signal) {
  return withRetry(
    () => axios.post(`${GROQ_BASE}/chat/completions`, payload, {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      timeout: timeoutMs, signal,
    }),
    { label: "groq-chat", attempts: 3, baseDelayMs: 1000 }
  );
}

// ── HCC: legacy summarization fallback ───────────────────────────────────────
// Only used when RAG retrieval is explicitly disabled or returns zero results.
async function compressChunk(messages, modelId, apiKey, timeoutMs) {
  const textBlock = messages
    .map((m) => `[${m.role.toUpperCase()}]: ${m.content}`)
    .join("\n");

  const res = await withRetry(
    () => axios.post(
      `${GROQ_BASE}/chat/completions`,
      {
        model:      modelId,
        max_completion_tokens: 512,
        temperature: 0,
        messages: [
          {
            role:    "system",
            content: "You are a lossless context compression engine. Compress the following conversation into a dense factual summary. Preserve all key facts, decisions, code snippets, and numbers. Output ONLY the summary.",
          },
          { role: "user", content: textBlock },
        ],
      },
      {
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        timeout: timeoutMs,
      }
    ),
    { label: "hcc-compress", attempts: 3, baseDelayMs: 800 }
  );
  return res.data.choices[0].message.content;
}

async function hccFallback(messages, systemPrompt, modelId, apiKey, contextLimit, config) {
  const { HCC_UTIL_CAP, HCC_CHUNK_SIZE, HCC_RECENCY_GUARD, REQUEST_TIMEOUT_MS } = config;
  const budget        = Math.floor(contextLimit * HCC_UTIL_CAP) - countTokens(systemPrompt) - 1500;
  const tokensBefore  = countMessagesTokens(messages);
  const compressable  = messages.slice(0, -HCC_RECENCY_GUARD);
  const recent        = messages.slice(-HCC_RECENCY_GUARD);
  const events        = [];
  let   memory        = "";

  try {
    for (let i = 0; i < compressable.length; i += HCC_CHUNK_SIZE) {
      const chunk   = compressable.slice(i, i + HCC_CHUNK_SIZE);
      const origTok = countMessagesTokens(chunk);
      const summary = await compressChunk(chunk, modelId, apiKey, REQUEST_TIMEOUT_MS);
      events.push({ messagesCompressed: chunk.length, originalTokens: origTok, compressedTokens: countTokens(summary) });
      memory += (memory ? " | " : "") + summary;
    }

    const finalMessages = memory
      ? [
          { role: "user",      content: `[COMPRESSED MEMORY]: ${memory}` },
          { role: "assistant", content: "Understood. I have context of our earlier conversation." },
          ...recent,
        ]
      : recent;

    return {
      messages:          finalMessages,
      strategy:          "hcc-summarization",
      compressionEvents: events,
      compressedMemory:  memory,
      tokensBefore,
      tokensAfter:       countMessagesTokens(finalMessages),
      fallback:          false,
    };
  } catch (err) {
    logger.error({ err: err.message }, "HCC fallback also failed — hard truncating");
    const truncated = messages.slice(-HCC_RECENCY_GUARD);
    return {
      messages:          truncated,
      strategy:          "truncation",
      compressionEvents: [],
      compressedMemory:  "",
      tokensBefore,
      tokensAfter:       countMessagesTokens(truncated),
      fallback:          true,
      fallbackReason:    err.message,
    };
  }
}

// ── Main chat handler ─────────────────────────────────────────────────────────
async function handleChat({ messages, modelKey, systemPrompt, enableHCC, sessionId, apiKey, config, signal }) {
  const modelConfig = MODELS[modelKey];
  if (!modelConfig) throw new Error(`Unknown model: ${modelKey}`);

  let processedMessages = messages;
  let memoryStats       = null;

  if (enableHCC && messages.length > 4) {
    // ── Step 1: Index all messages into the session RAG store ──────────────

    messages.forEach((m, i) => indexMessage(sessionId, i, m.role, m.content));

    const { messages: ragMessages, ragStats } = buildRagContext(
      sessionId,
      messages,
      systemPrompt,
      modelConfig.contextTokens,
      config
    );

    if (ragStats) {

      processedMessages = ragMessages;
      memoryStats = {
        strategy:          "rag",
        tokensBefore:      ragStats.tokensBefore,
        tokensAfter:       ragStats.tokensAfter,
        compressionRatio:  ragStats.compressionRatio,
        retrievedCount:    ragStats.retrievedCount,
        recentCount:       ragStats.recentCount,
        storeSize:         ragStats.storeSize,
        topRetrievedScores: ragStats.topRetrievedScores,
        fallback:          false,
      };
    } else if (countMessagesTokens(messages) > Math.floor(modelConfig.contextTokens * config.HCC_UTIL_CAP)) {
      // RAG returned nothing useful — fall back to HCC summarization
      logger.warn({ sessionId }, "RAG returned no results — falling back to HCC summarization");
      const hccResult = await hccFallback(
        messages, systemPrompt, modelConfig.id, apiKey, modelConfig.contextTokens, config
      );
      processedMessages = hccResult.messages;
      memoryStats = {
        strategy:          hccResult.strategy,
        tokensBefore:      hccResult.tokensBefore,
        tokensAfter:       hccResult.tokensAfter,
        compressionRatio:  hccResult.tokensBefore > 0
          ? ((1 - hccResult.tokensAfter / hccResult.tokensBefore) * 100).toFixed(1)
          : "0.0",
        compressionEvents: hccResult.compressionEvents,
        compressedMemorySnippet: hccResult.compressedMemory?.slice(0, 200),
        fallback:          hccResult.fallback,
        fallbackReason:    hccResult.fallbackReason,
      };
    }
  }

  // ── Step 3: Call Groq ──────────────────────────────────────────────────────
  const inputTokens     = countMessagesTokens(processedMessages) + countTokens(systemPrompt);
  const contextUsedPct  = ((inputTokens / modelConfig.contextTokens) * 100).toFixed(2);

  const groqRes = await makeGroqRequest(
    {
      model:      modelConfig.id,
      max_completion_tokens: 1024,
      messages:   [{ role: "system", content: systemPrompt }, ...processedMessages],
    },
    apiKey,
    config.REQUEST_TIMEOUT_MS, signal
  );

  const assistantMessage = groqRes.data.choices[0].message;
  const usage            = groqRes.data.usage;

  return {
    message: assistantMessage,
    memoryStats,
    contextMeta: {
      model:                 modelConfig.label,
      modelKey,
      contextLimit:          modelConfig.contextTokens,
      estimatedInputTokens:  inputTokens,
      contextUsedPct:        parseFloat(contextUsedPct),
      promptTokens:          usage?.prompt_tokens   ?? inputTokens,
      completionTokens:      usage?.completion_tokens ?? null,
    },
  };
}

async function availableModels(apiKey) {
  const { data } = await axios.get(GROQ_BASE + "/models", {
    headers: { Authorization: "Bearer " + apiKey }, timeout: 10000,
  });
  return Object.keys(MODELS).filter(key => data.data.some(m => m.active !== false && m.id === MODELS[key].id));
}

module.exports = { handleChat, MODELS, availableModels };
