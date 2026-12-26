import GlassButton from "./GlassButton";
import React, { useState } from "react";
const sample = `The team chose PostgreSQL for durable chat history. Each conversation has its own session ID.

The launch date moved to October to allow more time for accessibility testing.

The cache uses Redis with a 15 minute expiration. Cached documents are scoped to the current workspace.

The mobile layout collapses navigation into a drawer to make space for long messages.`;
export default function Lab({ insert }) {
  const [text, setText] = useState(sample),
    [query, setQuery] = useState("What is the Redis cache expiration?");
  const [result, setResult] = useState(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const r = await fetch((import.meta.env.VITE_API_URL || "") + "/api/lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, query }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      setResult(data);
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? "Start the ContextForge backend to run retrieval."
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={run}
      onChange={() => {
        setResult(null);
        setError("");
      }}
    >
      <p>
        Try the same TF-IDF search used by chat memory. Separate passages with
        blank lines. The server ranks up to three matches without calling Groq.
      </p>
      <label>
        Source text
        <textarea
          disabled={busy}
          rows="8"
          required
          maxLength={32000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <label>
        Question
        <input
          disabled={busy}
          required
          maxLength={500}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <GlassButton className="primary" disabled={busy}>
        {busy ? "Ranking…" : "Run retrieval"}
      </GlassButton>
      {error && <p role="alert">{error}</p>}
      {result && (
        <section>
          <h3>
            {result.selected} of {result.total} estimated tokens selected
          </h3>
          {result.matches.map((m) => (
            <article key={m.id}>
              <small>
                Passage {+m.id + 1} · Similarity {m.score.toFixed(3)}
              </small>
              <p>{m.content}</p>
            </article>
          ))}
          {result.matches.length ? (
            <GlassButton
              type="button"
              className="primary"
              onClick={() =>
                insert(
                  query +
                    "\n\nRelevant context:\n" +
                    result.matches.map((m) => m.content).join("\n\n"),
                )
              }
            >
              Use in chat
            </GlassButton>
          ) : (
            <p>No shared terms. Try a more specific question.</p>
          )}
        </section>
      )}
    </form>
  );
}
