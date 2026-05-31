"use strict";

/**
 * RAG Memory Manager
 *
 * Strategy (superior to HCC summarization):
 *
 *  HCC (old):  old messages → LLM summary → injected as text  [LOSSY]
 *  RAG (new):  all messages stored → query-time retrieval      [LOSSLESS]
 *
 * When context overflows:
 *  1. All messages are indexed in the TF-IDF store (once, on add)
 *  2. The latest user query is used to retrieve the top-K most relevant past messages
 *  3. Context is rebuilt as: [retrieved relevant msgs] + [last N recent msgs]
 *  4. Nothing is ever summarized or discarded — full fidelity for relevant content
 *
 * This means a passkey hidden 500 messages ago can still be retrieved if the
 * query asks for it — HCC summarization would have lost it.
 */

const { VectorStore } = require("./vectorStore");
const { countTokens, countMessagesTokens } = require("./tokenizer");
const logger = require("./logger");

// In production with many users, add a TTL/LRU eviction layer here.
const sessionStores = new Map();

function getStore(sessionId) {
  if (!sessionStores.has(sessionId)) {
    sessionStores.set(sessionId, new VectorStore());
  }
  return sessionStores.get(sessionId);
}

function deleteStore(sessionId) {
  sessionStores.delete(sessionId);
}

/**
 * Index a new message into the session's vector store.
 * Call this every time a message is added to the conversation.
 */
function indexMessage(sessionId, msgIndex, role, content) {
  const store = getStore(sessionId);
  store.add(String(msgIndex), role, content);
}

/**
 * Build a context-managed message list using RAG retrieval.
 *
 * @param {string}   sessionId
 * @param {object[]} allMessages    - full conversation history
 * @param {string}   systemPrompt
 * @param {number}   contextLimit   - model context token limit
 * @param {object}   config
 * @returns {{ messages, ragStats }}
 */
function buildRagContext(sessionId, allMessages, systemPrompt, contextLimit, config) {
  const {
    HCC_UTIL_CAP:      utilCap,
    HCC_RECENCY_GUARD: recencyGuard,
  } = config;

  const systemTokens = countTokens(systemPrompt) + 1500; // reserve for response
  const budget = Math.floor(contextLimit * utilCap) - systemTokens;
  const totalTokens = countMessagesTokens(allMessages);

  if (totalTokens <= budget) {
    return {
      messages: allMessages,
      ragStats: null,
    };
  }

  // ── Overflow: build RAG context ───────────────────────────────────────────
  const store = getStore(sessionId);
  const recent = allMessages.slice(-recencyGuard);
  const recentIds = new Set(
    allMessages.slice(-recencyGuard).map((_, i) =>
      String(allMessages.length - recencyGuard + i)
    )
  );

  // Use the latest user message as the retrieval query
  const latestUserMsg = [...allMessages].reverse().find((m) => m.role === "user");
  const query = latestUserMsg?.content || "";

  // How many tokens do recent messages use?
  const recentTokens  = countMessagesTokens(recent);
  const retrievalBudget = budget - recentTokens - 200; // 200 token overhead for formatting

  // Retrieve relevant past messages, respecting token budget
  const rawResults = store.query(query, 12, recentIds); // fetch more, then trim
  const retrieved = [];
  let retrievedTokens = 0;

  for (const result of rawResults) {
    const msgTokens = countTokens(result.content) + 4;
    if (retrievedTokens + msgTokens > retrievalBudget) break;
    retrieved.push(result);
    retrievedTokens += msgTokens;
  }

  retrieved.sort((a, b) => parseInt(a.id) - parseInt(b.id));

  const retrievedMessages = retrieved.map((r) => ({
    role:    r.role,
    content: r.content,
  }));

  let finalMessages;
  if (retrievedMessages.length > 0) {
    finalMessages = [
      {
        role: "user",
        content: `[RAG MEMORY — ${retrieved.length} relevant past messages retrieved]:`,
      },
      { role: "assistant", content: "Understood. I have the relevant context." },
      ...retrievedMessages,
      { role: "user",      content: "[END RAG MEMORY — recent conversation follows]:" },
      { role: "assistant", content: "Got it." },
      ...recent,
    ];
  } else {
    finalMessages = recent;
  }

  const tokensAfter = countMessagesTokens(finalMessages);

  const ragStats = {
    strategy:          "rag",
    totalMessages:     allMessages.length,
    storeSize:         store.size,
    retrievedCount:    retrieved.length,
    retrievedTokens,
    recentCount:       recent.length,
    recentTokens,
    tokensBefore:      totalTokens,
    tokensAfter,
    compressionRatio:  totalTokens > 0
      ? ((1 - tokensAfter / totalTokens) * 100).toFixed(1)
      : "0.0",
    topRetrievedScores: retrieved.slice(0, 3).map((r) => ({
      role:    r.role,
      score:   r.score.toFixed(3),
      preview: r.content.slice(0, 60) + (r.content.length > 60 ? "…" : ""),
    })),
  };

  logger.info(
    {
      sessionId,
      totalMessages: allMessages.length,
      retrieved:     retrieved.length,
      tokensBefore:  totalTokens,
      tokensAfter,
    },
    "RAG context built"
  );

  return { messages: finalMessages, ragStats };
}

module.exports = { indexMessage, buildRagContext, deleteStore, getStore };
