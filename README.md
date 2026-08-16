# OpenRouter Clone

A dependency-free full-stack prototype of an OpenRouter-style AI gateway. It includes:

- Email/password registration and login.
- Provider management for LLM vendors and API base URLs.
- Model registry with context window and pricing metadata.
- Site API key creation for applications that call your gateway.
- OpenAI-compatible `POST /api/chat/completions` endpoint with request logging.
- SQL schema and common queries in `sql/` for moving the JSON prototype to a relational database.

## Run locally

```bash
npm run dev
```

Open <http://localhost:5173>, register a local account, add providers/models, create a site API key, and test the chat playground.


## Environment variables

Copy `.env.example` to `.env` and adjust values as needed:

- `PORT` controls the local HTTP server port.
- `DATA_FILE` controls where JSON persistence is stored.
- `SESSION_TTL_HOURS` controls login session lifetime.
- `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` optionally pre-connect and enable the default providers.

## Checks and build

```bash
npm run check
npm run build
```

The app intentionally uses only Node.js built-ins so it can run in restricted package-install environments.
