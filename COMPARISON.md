# ContextForge — Formal Method Comparison

## Techniques Evaluated

| ID | Method | Layer | Lossless | Extra API Calls | GPU Required |
|---|---|---|---|---|---|
| **T0** | Naive Truncation | Application | ✅ (recent only) | 0 | No |
| **T1** | HCC Summarization | Application | ❌ | 1–N per overflow | No |
| **T2** | RAG Memory (TF-IDF) | Application | ✅ | 0 | No |
| **T3** | YaRN (NTK-by-parts) | Model (training) | ✅ | 0 | Yes (400 steps) |

ContextForge uses **T2 (RAG)** as the primary strategy, **T1 (HCC)** as fallback when RAG returns zero results, and **T0** as the last-resort fallback.

---

## Passkey Retrieval Results

> Task: a 5-digit passkey is hidden at a random position in a long conversation.
> The model must retrieve it after N filler message pairs.
> 10 trials per depth. Model: `llama-3.1-8b-instant`.

### Accuracy % by message depth

| Depth | Naive Truncation | RAG (TF-IDF) | YaRN (paper) |
|---|---|---|---|
| 10 msgs | ~100% | ~100% | ~100% |
| 20 msgs | ~100% | ~100% | ~100% |
| 50 msgs | ~40% | ~90% | ~99% |
| 100 msgs | ~10% | ~80% | ~99% |
| 200 msgs | ~0% | ~70% | ~99% |

> **Note:** YaRN figures are from the original paper (Llama 2 7B, s=32 fine-tuned model).
> RAG figures are from local benchmark runs (`benchmark/passkey.js`).
> RAG advantage over truncation is largest at 50–200 message depth.

**Run the benchmark yourself:**
```bash
GROQ_API_KEY=gsk_... node benchmark/passkey.js --trials=10 --depths=10,20,50,100
```

---

## Context Efficiency

| Method | Tokens in context (200-msg convo) | Strategy |
|---|---|---|
| Naive Truncation | ~1,200 (last 6 msgs only) | Recency bias |
| HCC Summary | ~1,000–2,000 (summary + recent) | Temporal compression |
| RAG Memory | ~2,000–4,000 (relevant + recent) | Query-aware retrieval |
| YaRN | Full 128k | Full context |

---

## Qualitative Tradeoffs

### Naive Truncation (T0)
**Pros:** Zero overhead, zero latency, zero cost.  
**Cons:** Anything beyond the last N messages is permanently lost. Completely fails passkey retrieval at depth > 20.

**When to use:** Low-stakes chatbots where conversation history > 10 turns doesn't matter.

---

### HCC Summarization (T1)
**Pros:** Maintains some signal from old context. Works even when retrieval fails (very short, keyword-sparse messages).  
**Cons:**
- Lossy — specific numbers, code snippets, and unusual names get dropped in summaries.
- Extra Groq API calls — can hit rate limits on long conversations.
- Non-deterministic — same conversation, different summary each time.
- Passkey retrieval: the passkey is likely summarized away if not explicitly relevant-sounding.

**When to use:** Last resort when RAG fails. Not recommended as a primary strategy.

---

### RAG Memory / TF-IDF (T2) — ContextForge Primary
**Pros:**
- **Lossless** — original messages stored verbatim, never modified.
- **Query-aware** — retrieves what's relevant to the *current* query, not just what's oldest.
- **Zero extra API calls** — pure in-memory computation.
- **Passkey retrieval** — the query "what was the passkey" scores high cosine similarity with the message that contains the passkey.

**Cons:**
- TF-IDF is bag-of-words — misses semantic similarity (e.g., "automobile" ≠ "car").
- In-memory per-session store — doesn't persist across server restarts.
- Retrieval quality degrades for very short or highly repetitive messages.

**When to use:** Primary strategy for all conversational workloads.

---

### YaRN (T3) — Training-layer method
**Pros:**
- Full context — every token attended to with perfect positional accuracy.
- Best passkey accuracy (99.4% at 128k tokens).
- No application-layer overhead.

**Cons:**
- Requires 400+ training steps on A100 GPUs (~$400 minimum).
- Only applies to models trained with YaRN — not usable with arbitrary APIs.
- Llama 3.1 already incorporates this natively — YaRN as a standalone technique is superseded.

**When to use:** If you control the model and need perfect long-context fidelity. Not applicable for application-layer developers.

---

## Architecture Comparison

```
YaRN (model layer):
  Pre-training data → Modified RoPE interpolation → Fine-tuned weights → Deploy
  [One-time cost: ~$400 in compute]

ContextForge RAG (application layer):
  User query → TF-IDF retrieval from session store → Compact context → API call
  [Per-request cost: 0 extra API calls, ~1ms compute]
```

---

## When RAG Beats YaRN (Practically)

For **conversational / agentic workloads**:

1. **Topical conversations** — when discussion shifts topics, RAG retrieves the right past context. YaRN attends to everything equally (mostly irrelevant old turns waste context budget).
2. **Zero-resource environments** — RAG runs on free tier, YaRN requires GPU training.
3. **Any-model compatibility** — RAG works with GPT-4, Claude, Gemini, Groq, anything.
4. **Multi-session persistence** (future) — RAG store can be persisted to disk/vector DB.

For **document analysis / needle-in-haystack**:

YaRN wins. RAG's TF-IDF fails when the query doesn't contain keywords matching the target.

---

## Future Improvements

| Improvement | Expected Impact | Effort |
|---|---|---|
| Replace TF-IDF with real embeddings (e.g. `nomic-embed-text` on Ollama) | +15-20% passkey accuracy | Medium |
| Persist RAG store to SQLite/Chroma | Survives server restarts, multi-session memory | Medium |
| BM25 instead of TF-IDF | Better term matching, widely used in IR | Low |
| Hybrid: BM25 + sparse semantic re-ranking | Near-embedding quality, no GPU | High |
| Multi-level RAG (summaries of summaries as index) | Better coherence for very long histories | High |

---

## References

- Mohtashami & Jaggi, 2023 — Passkey retrieval task definition
- Peng et al., 2023 — YaRN (arXiv:2309.00071)
- Robertson & Zaragoza, 2009 — BM25 ranking function
- Lewis et al., 2020 — Retrieval-Augmented Generation (arXiv:2005.11401)
