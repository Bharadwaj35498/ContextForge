# ContextForge — Production-Ready Beyond-YaRN LLM Chat

**Hierarchical Context Compression (HCC)** — extends LLM context at the inference/application layer.  
No fine-tuning. No GPU. Works with any model via Groq's free API.

---

## Web workspace

Open **Context lab** to rank paragraphs with the backend's TF-IDF retrieval engine. The lab processes text in a temporary store for each request and does not call Groq. **Use in chat** copies the selected passages into the draft for review.

For live chat, set a Groq key in **Settings** or configure the backend environment. The browser keeps a user-supplied key in session storage. Chat history, including sent file contents, and the system prompt persist in local storage. Use **Search chats** (Ctrl+K) to reopen conversations. Example chats are built in and become separate conversations when continued.

The context meter describes the last completed request. Open it to inspect token usage and any retrieval or compression statistics returned by the server. HCC can be switched off in the composer.

For custom local ports, set backend environment variables `PORT`, `CF_HOST` and `ALLOWED_ORIGINS`. Set the frontend development variable `CF_PROXY` to the backend URL and run `npm run dev -- --port 5174` for a preview at http://localhost:5174.

## Quick Start (Local Dev)

```bash
# 1. Get a free Groq key → https://console.groq.com/keys

# 2. Clone & install
git clone https://github.com/Bharadwaj35498/ContextForge.git
cd ContextForge
cp backend/.env.example backend/.env
# Edit backend/.env — paste your GROQ_API_KEY (or leave blank for BYOK mode)

# 3. Start backend
cd backend && npm install && node server.js   # → :3001

# 4. Start frontend (new terminal)
cd frontend && npm install && npm run dev     # → :5173
```

Open `http://localhost:5173`. Done.

---

## Production Deploy — Docker (Recommended)

```bash
# 1. Build frontend
cd frontend && npm install && npm run build && cd ..

# 2. Configure environment
cp backend/.env.example .env
# Edit .env: set GROQ_API_KEY, ALLOWED_ORIGINS=https://yourdomain.com

# 3. Launch
docker-compose up -d --build

# App is live at http://localhost (nginx on port 80)
```

**Health check:** `curl http://localhost/health`

---

## Production Deploy — Manual (VPS / Railway / Render)

### Backend (Node.js service)
```bash
cd backend
npm install
# Set env vars in your platform dashboard
node server.js                          # or: npm run pm2 (uses PM2 cluster mode)
```

### Frontend (static files)
```bash
cd frontend
VITE_API_URL=https://api.yourdomain.com npm run build
# Deploy dist/ to Vercel / Netlify / nginx / S3+CloudFront
```

---

## Architecture

```
contextforge/
├── backend/
│   ├── server.js               Express app — security, routing, graceful shutdown
│   ├── config/env.js           Zod-validated env config, fails fast on bad config
│   ├── middleware/
│   │   ├── apiKey.js           BYOK + server-key auth (auto-detected from env)
│   │   ├── rateLimiter.js      Per-IP rate limiting (global + per-chat-endpoint)
│   │   └── validate.js         Zod input validation for all endpoints
│   ├── utils/
│   │   ├── hcc.js              HCC pipeline — compress, retry, fallback
│   │   ├── tokenizer.js        Accurate token counting via gpt-tokenizer
│   │   ├── retry.js            Exponential backoff with Retry-After support
│   │   └── logger.js           Structured JSON logging via pino
│   └── ecosystem.config.js     PM2 cluster config
│
├── frontend/
│   └── src/
│       ├── App.jsx             Chat orchestrator + server config awareness
│       ├── hooks/useApi.js     Centralized fetch + server config hook
│       └── components/
│           ├── Sidebar.jsx     Settings (auto-hides API key in server-key mode)
│           ├── ChatMessage.jsx Message renderer with code block highlighting
│           ├── ContextBar.jsx  Real-time context window visualizer
│           ├── ErrorBoundary   Crash recovery UI
│           └── OfflineBanner   Network status detection
│
├── Dockerfile                  Non-root, health-checked container
├── docker-compose.yml          API + nginx serving built frontend
├── nginx.conf                  Reverse proxy + security headers + SPA fallback
└── .gitignore                  Never commits .env, node_modules, dist
```

---

## HCC vs YaRN — What's Different

| Aspect | YaRN | ContextForge HCC |
|---|---|---|
| Layer | Model (training) | Application (inference) |
| Requires fine-tuning | ✅ Yes (400+ steps, A100) | ❌ No |
| Works with any API | ❌ No | ✅ Yes |
| Method | RoPE NTK-by-parts + attention scaling | Hierarchical semantic compression |
| Fallback on failure | N/A | Hard-truncate (keeps recent messages) |
| GPU needed | Yes | No |

---

## API Reference

### `GET /health`
No auth required.
```json
{ "status": "ok", "uptime": 42, "mode": "byok", "env": "production" }
```

### `GET /api/config`
Returns server mode so frontend can adapt UI.
```json
{ "byokMode": true, "hccEnabled": true, "maxMessagesPerRequest": 500 }
```

### `POST /api/chat`
Header: `X-Groq-Api-Key: gsk_...` (BYOK mode only)
```json
{
  "messages": [{ "role": "user", "content": "..." }],
  "model": "llama-3.1-70b",
  "systemPrompt": "...",
  "enableHCC": true
}
```
**Response:**
```json
{
  "message": { "role": "assistant", "content": "..." },
  "hccStats": {
    "tokensBefore": 45200,
    "tokensAfter": 8100,
    "compressionRatio": "82.1",
    "compressionEvents": [{ "messagesCompressed": 4, "originalTokens": 3200, "compressedTokens": 410 }],
    "fallback": false
  },
  "contextMeta": {
    "model": "Llama 3.1 70B",
    "contextLimit": 128000,
    "promptTokens": 8100,
    "completionTokens": 312,
    "contextUsedPct": 6.33
  }
}
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | `development` or `production` |
| `PORT` | `3001` | Server port |
| `GROQ_API_KEY` | _(blank)_ | Set for server-key mode; blank = BYOK |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated allowed CORS origins |
| `RATE_LIMIT_CHAT_MAX` | `15` | Max chat requests per IP per minute |
| `HCC_UTIL_CAP` | `0.82` | Trigger HCC at this context fill fraction |
| `HCC_CHUNK_SIZE` | `4` | Messages per compression chunk |
| `HCC_RECENCY_GUARD` | `6` | Recent messages always kept uncompressed |
| `REQUEST_TIMEOUT_MS` | `30000` | Abort Groq API calls after this many ms |

---

## Production Checklist — All Done ✅

- [x] Helmet security headers
- [x] CORS locked to allowed origins
- [x] Per-IP rate limiting (global + chat endpoint)
- [x] Input validation with Zod
- [x] API key never logged (pino redact)
- [x] Accurate token counting (gpt-tokenizer)
- [x] Retry with exponential backoff + Retry-After
- [x] HCC fallback to truncation on compression failure
- [x] Request timeout (prevents hanging connections)
- [x] Graceful shutdown (SIGTERM/SIGINT)
- [x] Uncaught exception + unhandled rejection handlers
- [x] Non-root Docker user
- [x] Docker health check
- [x] nginx with gzip, security headers, SPA fallback, asset caching
- [x] PM2 cluster config
- [x] React Error Boundary
- [x] Offline/network loss detection
- [x] Server config awareness (BYOK vs server-key mode auto-detected)
- [x] Structured JSON logging (pino)
- [x] Environment config validates on startup, exits on bad config
- [x] .gitignore (never commits .env, node_modules, dist)

---

## References

- YaRN: Peng et al., 2023 — arxiv.org/abs/2309.00071
- RoPE: Su et al., 2022 — arxiv.org/abs/2104.09864
- Groq API: console.groq.com

## Windows preview and chat checks

With dependencies installed in frontend and backend, run `.\Start-ContextForge.ps1` from PowerShell at the repository root. Open http://localhost:5174. The preview binds the backend to loopback on port 3002. The Windows Groq client adds system certificates to Node's trusted roots when supported. Tested with Node 22.23.2.

In Settings, use **Test connection** to check the selected model through Groq's model list. Save settings to use the key in this tab. A failed or stopped message offers Retry and Edit. Enter sends, Shift+Enter adds a line, and the composer remains available for the next draft.

With the preview running and Chrome installed, run `npm install --prefix tests` once, then `npm test --prefix tests`. These isolated browser tests simulate provider responses at desktop and phone sizes. They do not use a real key.
