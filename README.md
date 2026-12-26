# ContextForge

ContextForge is a React and Express chat application for Groq models. When a conversation exceeds the input budget, the backend keeps recent messages and retrieves earlier turns that match the latest question. The context meter shows token usage and retrieval statistics for the last completed request.

## Local setup

Use Node.js 22 and npm. Run these commands from a terminal.

```sh
git clone https://github.com/Bharadwaj35498/ContextForge.git
cd ContextForge
npm ci --prefix backend
npm ci --prefix frontend
```

Run each service in a separate terminal from the repository root.

| Service | Command | URL |
| --- | --- | --- |
| Express API | `npm start --prefix backend` | [Health check](http://localhost:3001/health) |
| Vite frontend | `npm run dev --prefix frontend` | [Open ContextForge](http://localhost:5173) |

On Windows, `.\Start-ContextForge.ps1` starts both services on alternate ports. Open [localhost:5174](http://localhost:5174). The API listens on `127.0.0.1:3002`.

### Try retrieval without a key

Open **Context lab** and select **Run retrieval**. The sample query asks about the Redis cache expiration. The lab ranks up to three matching paragraphs and compares their estimated token count with the full document.

The lab runs on the Express server without calling Groq. **Use in chat** copies the question and selected passages into an editable draft.

### Connect to Groq

For a personal key, open **Settings**, enter a [Groq API key](https://console.groq.com/keys), select **Test connection**, then **Save settings**. The browser keeps the key in session storage for that tab.

For a shared server key, set `GROQ_API_KEY` in `backend/.env` and restart the API. All clients then use that key. Restrict access to the server before sharing it.

The model picker filters the [configured models](backend/utils/hcc.js) against Groq's model list. If Groq rejects a listed model, select another and retry the same message.

## Context management

The **HCC** toggle controls how the backend selects messages for the model. With HCC off, the backend forwards the full conversation. With HCC on, retrieval starts checking the budget once the request contains at least five messages.

1. Estimate the input budget as 82% of the model's context window, less the system prompt and 1,500 tokens reserved for the reply.
2. Send the full history if it fits. Otherwise, retain the six most recent messages by default.
3. Rank older messages by TF-IDF cosine similarity to the latest user message. Add matching turns that fit the remaining budget in chronological order.

Retrieval depends on shared terms. A paraphrased question can miss a relevant message. The model's context window stays fixed.

Chat history, sent file contents and the system prompt persist in browser local storage. The backend keeps retrieval indexes in process memory. Restarting the API clears those indexes.

See [context selection](backend/utils/ragMemory.js), [ranking](backend/utils/vectorStore.js) and [token estimates](backend/utils/tokenizer.js).

## API

The local API base URL is `http://localhost:3001`. Send JSON request bodies with `Content-Type: application/json`. For routes marked **Key**, include `X-Groq-Api-Key` unless the server supplies the key.

| Method | Path | Key | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | No | Check API status and uptime |
| GET | `/api/config` | No | Read key mode, model registry and request limits |
| GET | `/api/models` | Yes | Read the configured model registry |
| POST | `/api/connection` | Yes | Check the key and list matching Groq models |
| POST | `/api/chat` | Yes | Generate a reply |
| POST | `/api/lab` | No | Rank paragraphs in `text` against a `query` |
| POST | `/api/tokenize` | Yes | Estimate the token count of `text` |

### Chat request

Send the conversation history with each request. Use a distinct `X-Session-Id` per conversation and reuse it across turns.

```json
{
  "model": "gpt-oss-20b",
  "enableHCC": true,
  "messages": [
    { "role": "user", "content": "How does a Redis expiration differ from eviction?" }
  ]
}
```

The response includes `message`, `contextMeta` and `memoryStats`. When no retrieval or compression occurs, `memoryStats` is `null`. Requests accept up to 500 messages and 32,000 characters per message, subject to the 2 MB request body limit.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Express port |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:4173` | Allowed browser origins |
| `HCC_UTIL_CAP` | `0.82` | Fraction of the context window used to calculate the input budget |
| `HCC_RECENCY_GUARD` | `6` | Recent messages retained during retrieval |
| `CF_PROXY` | `http://localhost:3001` | Vite development proxy target |
| `VITE_API_URL` | Same origin | API base URL for a separately hosted frontend |

See [backend configuration](backend/config/env.js) for timeout and rate limit defaults.

## Browser tests

The [chat tests](tests/chat.cjs) use Chrome and the preview at `http://localhost:5174`. They simulate Groq responses at desktop and mobile widths. No API key is required.

```sh
npm install --prefix tests
npm test --prefix tests
```

## Docker Compose

Build the frontend before starting Compose. Nginx serves `frontend/dist` and proxies API requests to Express.

```sh
npm run build --prefix frontend
docker compose up -d --build
```

Open [localhost](http://localhost) or check [API health](http://localhost/health). Compose reads its variables from the repository root `.env`. Keep private credentials out of the Docker build context.
