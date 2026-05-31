"use strict";

/**
 * TF-IDF Vector Store
 *
 * Pure JS, zero dependencies, in-memory.
 * Good enough for conversational RAG — retrieves semantically relevant
 * past messages given a query, without any embedding API calls.
 *
 * How it works:
 *  - Each stored message is tokenized into a bag-of-words TF vector
 *  - IDF weights are updated as documents are added
 *  - Query similarity = cosine similarity between query TF-IDF and stored TF-IDF
 */

// ── Stopwords to ignore ───────────────────────────────────────────────────────
const STOPWORDS = new Set([
  "a","an","the","and","or","but","in","on","at","to","for","of","with",
  "by","from","is","are","was","were","be","been","have","has","had",
  "do","does","did","will","would","could","should","may","might","can",
  "i","you","he","she","it","we","they","my","your","his","her","its",
  "this","that","these","those","what","which","who","how","when","where",
  "not","no","so","if","as","up","out","about","into","than","then",
  "also","just","more","very","there","here","some","any","all","each",
]);

// ── Tokenizer ─────────────────────────────────────────────────────────────────
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/```[\s\S]*?```/g, " code ") // collapse code blocks to keyword
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

// ── TF: term frequency within a document ─────────────────────────────────────
function computeTF(tokens) {
  const tf = {};
  for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
  const maxFreq = Math.max(...Object.values(tf), 1);
  for (const t in tf) tf[t] /= maxFreq; // normalized TF
  return tf;
}

function cosineSimilarity(vecA, vecB) {
  const terms = new Set([...Object.keys(vecA), ...Object.keys(vecB)]);
  let dot = 0, magA = 0, magB = 0;
  for (const t of terms) {
    const a = vecA[t] || 0;
    const b = vecB[t] || 0;
    dot  += a * b;
    magA += a * a;
    magB += b * b;
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

// ── VectorStore class ─────────────────────────────────────────────────────────
class VectorStore {
  constructor() {
    this._docs = [];   // [{ id, role, content, tf, tokens }]
    this._df   = {};   // document frequency per term
    this._N    = 0;    // total document count
  }

  /**
   * Add a message to the store.
   * @param {string} id   - unique message id (e.g. index)
   * @param {string} role - "user" | "assistant"
   * @param {string} content
   * @returns {{ id, role, content }}
   */
  add(id, role, content) {
    const tokens = tokenize(content);
    if (tokens.length === 0) return null;

    const tf = computeTF(tokens);

    // Update document frequency
    const seen = new Set(tokens);
    for (const t of seen) this._df[t] = (this._df[t] || 0) + 1;

    this._N++;
    const doc = { id, role, content, tf, tokens };
    this._docs.push(doc);
    return { id, role, content };
  }

  /**
   * Query the store for the top-K most relevant documents.
   * @param {string} queryText
   * @param {number} topK
   * @param {Set<string>} excludeIds - message ids to exclude (e.g. recent messages already in context)
   * @returns {{ id, role, content, score }[]}
   */
  query(queryText, topK = 4, excludeIds = new Set()) {
    if (this._docs.length === 0) return [];

    const queryTokens = tokenize(queryText);
    if (queryTokens.length === 0) return [];

    const queryTF = computeTF(queryTokens);

    const queryVec = this._buildTFIDF(queryTF, queryTokens);

    const scored = this._docs
      .filter((d) => !excludeIds.has(d.id))
      .map((d) => ({
        id:      d.id,
        role:    d.role,
        content: d.content,
        score:   cosineSimilarity(queryVec, this._buildTFIDF(d.tf, d.tokens)),
      }))
      .filter((d) => d.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return scored;
  }

  /** Total stored documents */
  get size() { return this._docs.length; }

  /** Clear the store */
  clear() {
    this._docs = [];
    this._df   = {};
    this._N    = 0;
  }

  // ── Private ────────────────────────────────────────────────────────────────

  _buildTFIDF(tf, tokens) {
    const vec = {};
    const uniqueTerms = new Set(tokens);
    for (const t of uniqueTerms) {
      const df = this._df[t] || 1;
      const idf = Math.log((this._N + 1) / (df + 1)) + 1; // smoothed IDF
      vec[t] = (tf[t] || 0) * idf;
    }
    return vec;
  }
}

module.exports = { VectorStore };
