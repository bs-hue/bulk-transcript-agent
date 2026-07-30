# Content Research Hub

An internal AI research hub for the content team. Paste YouTube or Instagram Reel
URLs, and the system collects, transcribes, stores, searches and exports the
research — so writers and strategists spend their time creating instead of
gathering.

> **Status: Version 1** — the transcription and research-collection workflow.
> The architecture is deliberately modular so V2 (AI analysis of transcripts) and
> V3 (cross-creator research, generation) plug in without rewriting V1.

---

## What Version 1 does

| # | Capability |
|---|---|
| 1 | Validate every submitted URL |
| 2 | Reject unsupported URLs with a clear reason |
| 3 | Fetch metadata *before* downloading (title, thumbnail, duration, estimated size, platform, author) |
| 4 | Check the video against configured system limits |
| 5 | Download the video |
| 6 | Extract audio |
| 7 | Generate accurate transcripts (segment-level, with timestamps) |
| 8 | Store transcripts in the database |
| 9 | Search across every previous transcript |
| 10 | Export to TXT, DOCX, Markdown, XLSX, JSON, SRT, VTT (single or bulk ZIP) |

---

## Quick start

> **Setting this up for the first time, or not a developer?** Start with
> [`docs/SETUP.md`](docs/SETUP.md) — a step-by-step guide in plain language,
> including where to get the transcription key and what to do when something
> breaks. The rest of this section is the short version for developers.

### With Docker (recommended)

```bash
cp .env.example .env
# set TRANSCRIPTION_PROVIDER + the matching API key (see "Transcription" below)
docker compose up --build
```

- App: http://localhost:3000
- API docs: http://localhost:8000/docs

### Without Docker

Requirements: **Python 3.11+**, **Node 20+**, **ffmpeg** on `PATH`.

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp ../.env.example ../.env
uvicorn app.main:app --reload --port 8000

# Frontend (second terminal)
cd frontend
npm install
npm run dev
```

---

## Transcription

Transcription is a pluggable provider. Pick one with `TRANSCRIPTION_PROVIDER`:

| Provider | Value | Notes |
|---|---|---|
| OpenAI Whisper API | `openai` | Highest accuracy / lowest ops burden. Needs `OPENAI_API_KEY`. Audio >24 MB is auto-chunked with ffmpeg and stitched back with correct timestamps. |
| Local faster-whisper | `faster_whisper` | No API cost, runs offline. Needs `pip install "faster-whisper"`. Set `FASTER_WHISPER_MODEL` (default `base`). |
| Stub | `stub` | Deterministic fake output. For tests and UI development only. |

Adding a provider is one file — see [`ARCHITECTURE.md`](ARCHITECTURE.md#adding-a-transcription-provider).

---

## Configuration

Everything is environment-driven; see [`.env.example`](.env.example) for the full,
commented list. The settings people actually change:

| Variable | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | `sqlite+aiosqlite:///./data/app.db` | Swap for `postgresql+asyncpg://...` in production |
| `TRANSCRIPTION_PROVIDER` | `openai` | See table above |
| `MAX_VIDEO_DURATION_SECONDS` | `7200` | Reject longer videos at the limits stage |
| `MAX_VIDEO_FILESIZE_BYTES` | `2147483648` | Reject bigger videos (2 GB) |
| `WORKER_CONCURRENCY` | `2` | Videos processed in parallel |
| `API_KEYS` | *(empty)* | If set, every `/api` call needs `X-API-Key` |

---

## Project layout

```
backend/     FastAPI service — pipeline, storage, search, exports
frontend/    Next.js UI — submit, review, search, export
docs/        SETUP.md (non-technical install guide), API.md, COOKIES.md
```

Full design rationale and the V2/V3 extension points live in
[`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Tests

```bash
cd backend && pytest
```

The suite covers URL validation, limits, the export formats, search, and the full
pipeline (using the `stub` transcription provider and a fake media backend), so it
runs without network access, ffmpeg, or API keys.
