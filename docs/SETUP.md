# Setting up the Content Research Hub

A plain-language guide for getting this running the first time.

**Who this is for:** whoever installs it. You do not need to understand the code,
but you do need to be comfortable opening a terminal and copying commands. If
that sentence made you uneasy, hand this page to whoever manages your laptops or
servers — it will take them under an hour.

**How long it takes:** about 30 minutes, most of it waiting for downloads.

---

## Before you start, you need three things

**1. A computer to run it on.**
For a first trial, someone's laptop is fine. For the whole team to use it, you
want an always-on machine — a small cloud server (roughly £20–40/month) or a spare
office machine that stays switched on. It needs about 10 GB of free disk space.

**2. Docker installed** (recommended), or Python 3.11 and Node 20.
Docker is a tool that runs the app in a self-contained box so you don't have to
install its ingredients one by one. Free, from [docker.com](https://docker.com).

**3. An OpenAI account with billing enabled** — for the transcription itself.
See [Getting the transcription key](#getting-the-transcription-key) below. There
is a free alternative covered further down if you'd rather not pay per minute.

---

## Path A — with Docker (recommended)

### Step 1: Get the code onto the machine

```bash
git clone https://github.com/bs-hue/bulk-transcript-agent.git
cd bulk-transcript-agent
git checkout claude/social-media-research-hub-len3dw
```

That last line matters — the work lives on that branch, not on `main` yet.

### Step 2: Create your settings file

```bash
cp .env.example .env
```

This makes a copy of the example settings that you're then going to edit. The
original stays as a reference.

### Step 3: Put your key in it

Open `.env` in any text editor. Find these two lines and fill in the second one:

```
TRANSCRIPTION_PROVIDER=openai
OPENAI_API_KEY=sk-paste-your-key-here
```

Save and close.

> ⚠️ **This file is a password.** Anyone with that key can spend your OpenAI
> money. Don't email it, don't paste it into Slack, don't commit it to GitHub.
> The project is already set up to keep `.env` out of version control.

### Step 4: Start it

```bash
docker compose up --build
```

The first run takes 5–10 minutes because it's downloading everything it needs.
Later starts take seconds. Leave this window open — closing it stops the app.

### Step 5: Open it

Go to **http://localhost:3000** in a browser.

You should see "Add videos to research". That's it — you're running.

To stop it: press `Ctrl+C` in that terminal window.

> **One honest note:** I verified the manual path (Path B) end to end on a real
> machine — installed it, ran it, clicked through every screen. I could **not**
> run a Docker build in my environment, so treat your first `docker compose up`
> as the real test. If it errors, the manual path below definitely works, and the
> error message will tell whoever's helping you exactly what's missing.

---

## Path B — without Docker

You'll need **Python 3.11+**, **Node 20+**, and **ffmpeg** installed. On a Mac
with Homebrew: `brew install python@3.11 node ffmpeg`.

Open two terminal windows.

**Window 1 — the engine:**

```bash
cd bulk-transcript-agent/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e .
cp ../.env.example ../.env      # then edit ../.env and add your key
uvicorn app.main:app --port 8000
```

**Window 2 — the website:**

```bash
cd bulk-transcript-agent/frontend
npm install
npm run dev
```

Then open **http://localhost:3000**.

Both windows need to stay open while you use the app.

---

## Getting the transcription key

1. Go to [platform.openai.com](https://platform.openai.com) and sign in.
2. **Billing → add a payment method.** Without this, the key won't work.
3. **API keys → Create new secret key.** Copy it immediately — you cannot view it
   again after closing the dialog.
4. Paste it into `.env` as `OPENAI_API_KEY`.

**Cost:** transcription is billed per minute of audio, and it's cheap — a typical
Reel costs a fraction of a penny, a long podcast a few pence. Check OpenAI's
current pricing page for exact rates. Set a monthly spend limit in your OpenAI
billing settings so a mistake can't run away with your card.

### The free alternative

If you'd rather not pay per minute — or you don't want client research leaving
your building — the app can transcribe on your own machine instead. In `.env`:

```
TRANSCRIPTION_PROVIDER=faster_whisper
FASTER_WHISPER_MODEL=base
```

and install the extra piece: `pip install "faster-whisper"`.

**The trade-off:** no per-minute cost and nothing leaves your network, but it's
slower and needs a reasonably powerful machine. On a normal laptop it's usable
for Reels and painful for hour-long videos. I'd start with OpenAI to get the team
using the tool, then revisit if the bill becomes annoying.

---

## Your first test — do this before telling the team

1. Open http://localhost:3000
2. Paste one short YouTube link. Something under two minutes.
3. Click **Check videos**. You should see the title, thumbnail and length appear.
   *Nothing has downloaded yet* — this is the preview step.
4. Click **Transcribe 1 video**.
5. Watch the progress: Downloading → Extracting audio → Transcribing.
6. When it finishes, click **Open** and read the transcript.
7. Click **Export** and download it as a Word document.

If all seven steps work, the system is genuinely working. If step 5 fails, see
the troubleshooting table below.

---

## Instagram needs one extra setup

Instagram refuses to serve videos to anonymous software — this isn't something
the app can work around. You need to give it a logged-in browser session.

**Use a throwaway Instagram account, not a personal or client one.** Automated
access can get an account rate-limited or locked.

Full instructions: [`docs/COOKIES.md`](COOKIES.md). It's a browser extension, an
export, and one line in `.env`.

YouTube works without any of this, unless a specific video is age-restricted.

---

## When something goes wrong

| What you see | What it means | What to do |
|---|---|---|
| "Cannot reach the server" | The website is running but the engine isn't | Check the engine's terminal window is still open and hasn't errored |
| "Unsupported URL" | Not a YouTube/Instagram video link | Check it's a link to *one video*, not a channel or profile |
| "That looks like a YouTube link, but not a single video" | Someone pasted a channel or playlist | Open the specific video and copy that link |
| "This video is unavailable" | Private, deleted, or blocked in your country | Nothing to fix — the video genuinely isn't accessible |
| "Requires an authenticated session" | Instagram, or an age-restricted video | Set up the cookies file (above) |
| "Transcription is not configured" | The key is missing or wrong | Check `OPENAI_API_KEY` in `.env`, then restart |
| "Video is 3:12:00, which exceeds the 2:00:00 limit" | Working as designed | Raise `MAX_VIDEO_DURATION_SECONDS` in `.env` if you genuinely need longer |
| A job says **failed** | Varies — the reason is shown on screen | Click **Try again**; network hiccups usually resolve on a retry |

**The golden rule:** almost every problem shows a specific message on screen or in
the terminal window. Copy that message when asking for help — it's the difference
between a two-minute fix and an afternoon.

---

## Settings worth knowing about

All in `.env`. Restart the app after changing anything.

| Setting | Default | What it does |
|---|---|---|
| `MAX_VIDEO_DURATION_SECONDS` | `7200` (2 hours) | Rejects longer videos before downloading |
| `MAX_VIDEO_FILESIZE_BYTES` | 2 GB | Rejects bigger downloads |
| `MAX_URLS_PER_REQUEST` | `50` | How many links can be pasted at once |
| `WORKER_CONCURRENCY` | `2` | How many videos process simultaneously. Raise it on a powerful server; it makes batches faster but uses more memory |
| `API_KEYS` | *(empty)* | Leave empty on a private office network. **Set it if the app is reachable from the internet** — then every user needs the key |
| `TRANSCRIPTION_LANGUAGE` | *(empty)* | Leave empty to auto-detect. Set to `en`, `hi` etc. if you know the language — slightly more accurate |

---

## Looking after it

**Where your research lives.** Everything the team collects is in one file:
`data/app.db` (or the `api-data` volume under Docker). **Back this up.** That file
is the entire library — losing it means losing every transcript.

Downloaded videos are *not* kept — they're deleted straight after transcription,
which keeps disk usage low and avoids stockpiling other people's content. The
transcripts are what's permanent.

**Updating.** When there's new work to pull in:

```bash
git pull
docker compose up --build
```

**Growing.** It runs on a simple database that's fine for thousands of
transcripts. If it ever outgrows that, switching to a bigger database is a
one-line settings change, not a rebuild — that was planned for.

---

## Who to ask

- **Technical setup questions** → whoever manages your IT
- **What the system does and why it's built this way** →
  [`ARCHITECTURE.md`](../ARCHITECTURE.md)
- **Connecting other software to it** → [`docs/API.md`](API.md), or the
  self-documenting page at http://localhost:8000/docs while it's running
