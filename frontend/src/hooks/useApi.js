import { useState, useEffect } from "react";

const BASE = import.meta.env.VITE_API_URL || "";

/**
 * Fetch server config once on mount.
 * Returns { byokMode, loading, error }
 * byokMode: true = users must supply their own key
 *           false = server has a key set
 */
export function useServerConfig() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch(`${BASE}/api/config`)
      .then((r) => {
        if (!r.ok) throw new Error(`Config fetch failed: ${r.status}`);
        return r.json();
      })
      .then(setConfig)
      .catch((e) => {
        setError(e.message);
        // Default to BYOK mode if config endpoint unreachable
        setConfig({ byokMode: true, hccEnabled: true });
      })
      .finally(() => setLoading(false));
  }, []);

  return { config, loading, error };
}

/**
 * Send a chat message. Returns { data, error }.
 */
export async function sendChatMessage({ messages, model, systemPrompt, enableHCC, apiKey, sessionId }) {
  const headers = { "Content-Type": "application/json" };
  if (apiKey)   headers["X-Groq-Api-Key"] = apiKey;
  if (sessionId) headers["X-Session-Id"]  = sessionId;

  const res = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({ messages, model, systemPrompt, enableHCC }),
    signal: AbortSignal.timeout(35_000), // slightly longer than server timeout
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
