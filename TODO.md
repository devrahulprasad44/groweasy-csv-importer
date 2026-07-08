# TODO - Claude API → Gemini migration

- [x] Inspect and replace AI provider in `backend/src/services/aiExtractor.js` (Anthropic SDK → Gemini)
- [x] Update backend dependency list in `backend/package.json` (remove Anthropic; Gemini uses REST via `fetch`, no extra SDK)
- [x] Update `backend/src/routes/importRoutes.js` to validate `GEMINI_API_KEY` instead of `ANTHROPIC_API_KEY`
- [x] Update `docker-compose.yml` env vars to `GEMINI_API_KEY` / `GEMINI_MODEL`
- [x] Update `README.md` to document Gemini env vars and setup
- [x] Run `npm install` and confirm backend boots (`GET /health`)

