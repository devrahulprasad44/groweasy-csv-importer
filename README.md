# GrowEasy AI CSV Lead Importer

An AI-powered CSV importer that ingests lead exports in **any** column layout — Facebook Lead Ads, Google Ads, real estate CRMs, sales reports, or manually built spreadsheets — and maps them into GrowEasy's fixed CRM schema using Claude.

Built for the GrowEasy Software Developer assignment.

---

## How it works

```
┌──────────────┐     1. upload CSV      ┌──────────────┐
│   Frontend   │ ─────────────────────▶ │   Frontend    │  Parses client-side (PapaParse),
│  (Next.js)   │                        │   Preview     │  shows a table. No AI call yet.
└──────────────┘                        └──────┬────────┘
                                                │ 2. Confirm Import
                                                ▼
                                        ┌──────────────┐
                                        │   Backend    │  Re-parses CSV server-side,
                                        │ (Express)    │  splits rows into batches
                                        └──────┬───────┘
                                                │ 3. batched requests
                                                ▼
                                        ┌──────────────┐
                                        │  Claude API  │  Maps arbitrary columns →
                                        │ (Anthropic)  │  fixed CRM schema, per batch
                                        └──────┬───────┘
                                                │ 4. structured JSON
                                                ▼
                                        ┌──────────────┐
                                        │   Backend    │  Validates enums, sanitizes,
                                        │  Sanitizer   │  splits imported vs skipped
                                        └──────┬───────┘
                                                │ 5. JSON response
                                                ▼
                                        ┌──────────────┐
                                        │   Frontend   │  Results table: imported,
                                        │   Results    │  skipped, totals
                                        └──────────────┘
```

**Why this design:**
- The frontend never touches the AI directly — the API key lives only on the backend.
- CSV preview is instant (client-side parse) so users see their data before anything is sent anywhere.
- Rows are sent to Claude in batches (default 15 rows/batch) rather than one giant request, which keeps prompts small, makes partial failures recoverable (a bad batch doesn't sink the whole import), and enables retries per batch.
- The AI is only asked to do the ambiguous part — semantic field mapping. Deterministic validation (enum checking, date sanity, keep/skip logic) happens in code, not in the prompt, so results are consistent even if the model is slightly inconsistent between batches.

---

## Project structure

```
groweasy-csv-importer/
├── backend/                  Express API
│   ├── src/
│   │   ├── server.js         App entrypoint
│   │   ├── routes/           /api/import/preview, /api/import/confirm
│   │   ├── services/
│   │   │   ├── csvParser.js  Header-agnostic CSV parsing (csv-parse)
│   │   │   └── aiExtractor.js Batch AI extraction + validation (the core logic)
│   │   ├── middleware/       Centralized error handling
│   │   └── utils/crmSchema.js CRM field + enum definitions (single source of truth)
│   ├── package.json
│   ├── Dockerfile
│   └── .env.example
├── frontend/                 Next.js 14 (App Router) + TypeScript + Tailwind
│   ├── app/                  page.tsx = the 4-step import flow
│   ├── components/           FileDropzone, DataTable (virtualized), StepIndicator, etc.
│   ├── lib/api.ts            Backend API client
│   ├── types/crm.ts          Shared CRM types (mirrors backend schema)
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml        Runs both services together
└── README.md
```

---

## Local setup

### Prerequisites
- Node.js 18+
- An Anthropic API key ([console.anthropic.com](https://console.anthropic.com))

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# edit .env and set ANTHROPIC_API_KEY=sk-ant-...
npm run dev        # or: npm start
```

Backend runs on `http://localhost:4000`. Health check: `GET /health`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:4000 (default is already correct for local dev)
npm run dev
```

Frontend runs on `http://localhost:3000`. It talks to the backend through a same-origin Next.js rewrite (`/api/backend/*` → `NEXT_PUBLIC_API_URL/api/*`), so there's no CORS setup needed in local dev.

### 3. Try it

Open `http://localhost:3000`, drop in a CSV with any column names, preview it, hit **Confirm Import**, and watch the results table populate.

---

## Running with Docker

```bash
cp backend/.env.example backend/.env   # set your ANTHROPIC_API_KEY here
ANTHROPIC_API_KEY=sk-ant-... docker compose up --build
```

Frontend: `http://localhost:3000`. Backend: `http://localhost:4000`.

---

## API reference

### `POST /api/import/preview`
`multipart/form-data`, field `file`. Parses the CSV and returns headers + a row-count + a small sample. No AI call. (The frontend actually does this parse client-side for instant feedback; this endpoint exists so the parsing logic is testable/usable independent of the browser.)

### `POST /api/import/confirm`
`multipart/form-data`, field `file`. Parses the CSV, batches rows to Claude for extraction, validates/sanitizes the output, and returns:

```json
{
  "headers": ["Full Name", "Email Address", "..."],
  "totalRows": 42,
  "totalImported": 39,
  "totalSkipped": 3,
  "imported": [ { "created_at": "...", "name": "...", "email": "...", "...": "..." } ],
  "skipped": [ { "reason": "Missing both email and mobile number.", "originalRow": { "...": "..." } } ],
  "warnings": []
}
```

---

## AI extraction design (prompt engineering notes)

The prompt (`backend/src/services/aiExtractor.js`) is built around a few deliberate choices:

1. **Semantic, not literal, column matching.** The system prompt explicitly tells Claude that column names vary across sources and to map by meaning (e.g. "Contact Number" → `mobile_without_country_code`), not exact string match.
2. **Strict controlled vocabularies.** `crm_status` and `data_source` are constrained to exact enum values, with an explicit instruction to return `null` rather than guess when unsure — and the backend re-validates every value against the enum regardless, dropping anything the model got wrong. This protects against hallucinated enum values.
3. **Deterministic skip rule enforced twice.** The prompt asks the model to flag `_skip` for rows lacking both email and mobile, but the backend *also* independently checks `email`/`mobile_without_country_code` on the sanitized record before deciding import vs skip — so the skip logic doesn't depend entirely on the model following instructions correctly.
4. **Multiple emails/phones → `crm_note`.** Handled explicitly in the prompt per the assignment spec, so no data is silently dropped.
5. **CSV-safety.** All string values are stripped of embedded newlines server-side after extraction, regardless of what the model returns, so downstream CSV/JSON export can never break on a malformed cell.
6. **Batching + retries.** Rows are processed in configurable batches (`BATCH_SIZE`, default 15) with per-batch retry (`MAX_RETRIES`, default 3, exponential backoff). If a batch fails after all retries, only that batch's rows are marked skipped (with the failure reason surfaced in `warnings`) — one bad batch never fails the whole import.
7. **Order + count preserved.** The model is required to return exactly one output object per input row in the same order, which lets the backend zip results back to their original rows reliably (needed for the "skipped" table, which shows the original row data).

---

## Bonus features implemented

- ✅ Drag & drop upload (plus file picker)
- ✅ Loading state during AI processing ("AI is mapping your leads…")
- ✅ Retry mechanism for failed AI batches (per-batch, exponential backoff)
- ✅ Virtualized table rendering (windowed row rendering, so a 5,000-row CSV doesn't choke the DOM)
- ✅ Dark mode (toggle, persisted to localStorage)
- ✅ Docker setup (both services + docker-compose)
- ✅ Sticky headers, horizontal + vertical scroll on all tables
- ✅ Responsive layout throughout

Not implemented (noted honestly rather than left ambiguous): true chunked/streaming upload progress per-batch to the frontend (currently the frontend shows a single loading state for the whole import rather than a live "batch 3/8" progress bar), and automated unit/integration tests.

---

## Deployment

This repo is structured as two independently deployable services.

**Backend → Railway / Render:**
1. New service from this repo, root directory `backend`.
2. Build command: `npm install`. Start command: `npm start`.
3. Set env vars: `ANTHROPIC_API_KEY`, `FRONTEND_ORIGIN` (your deployed frontend URL), `CLAUDE_MODEL` (optional), `PORT` (usually auto-set by the platform).

**Frontend → Vercel:**
1. New project from this repo, root directory `frontend`.
2. Set env var `NEXT_PUBLIC_API_URL` to your deployed backend URL.
3. Deploy — Vercel auto-detects Next.js.

Once both are live, update the backend's `FRONTEND_ORIGIN` to the final Vercel URL so CORS allows it.
