# SaltyChart

A web app for browsing seasonal anime, building watchlists, comparing rankings, and spinning a wheel of fortune.

## Tech Stack

- **Runtime**: Node.js 20 LTS
- **Backend**: Express + TypeScript
- **Frontend**: React 18 + Vite 5 (SPA)
- **Database**: SQLite via `better-sqlite3`
- **ORM**: Drizzle ORM
- **CSS**: Tailwind CSS
- **Tests**: Vitest (unit), Playwright (e2e)

## AniList GraphQL API

This app uses the AniList GraphQL API for anime data.

- **Introduction / getting started**: https://docs.anilist.co/guide/introduction
- **Full schema reference (GraphQL Sandbox)**: https://studio.apollographql.com/sandbox/schema/reference/objects/Query?query=Media

Key fields used:

- **Media** — represents an anime or manga entry
  - `title.romaji`, `title.english`, `title.native` — display titles
  - `title.isAdult` — `true` if the title itself is marked adult
  - `isAdult` — whether the media is intended for adult audiences (used by Hide 18+ filter)
  - `format` — `TV`, `TV_SHORT`, `MOVIE`, `OVA`, `ONA`, `SPECIAL`, `MUSIC`, `MANGA`, `NOVEL`, etc. (not "SEQUEL")
  - `source` — adaptation source: `ORIGINAL`, `MANGA`, `MANHWA`, `NOVEL`, `VIDEO_GAME`, `CIRCLE`, `MUSIC`, etc.
  - `averageScore` — score out of 100
  - `genres` — array of genre strings
  - `coverImage.extraLarge`, `coverImage.large` — image URLs
  - `trailer{id}` — embedded video info
  - `relations{edges{relationType node{id title{romaji}}}}` — connected media (sequel, prequel, side-story). `relationType` can be `SEQUEL`, `PREQUEL`, `SIDE_STORY`, `SUMMARY`, `STORY`, `SEASON`, `CHARACTER`, `SOURCE`, `COMPILATION`, `ALTERNATIVE`, `STAND_ALONE`
  - `tags{name,rank}` — content tags (e.g. "Ecchi", "Shounen")
- **Page** — pagination wrapper around `media` array. Query uses `Page(page: 1, perPage: 500) { media(...) }`, **not** `MediaPage`.
- **MediaSeason** enum: `WINTER`, `SPRING`, `SUMMER`, `FALL`
- AniList has **no** endpoint to list all available seasons — use a hardcoded set (5 years × 4 seasons = 20 combos).

## Quick Start

```bash
npm install
npm run dev
```

Or with Docker:

```bash
docker compose up --build
```

Open http://localhost:3000

## Structure

- `src/` — Express server, database, routes
- `vite-app/` — React frontend
- `__tests__/` — Vitest unit tests + Playwright e2e tests

---

## Reproducing This Setup (what you need to change)

1. **`.vscode/settings.json`** — update `USERPROFILE` and `HOME` to point to your own isolated Claude Code home directory (e.g. `C:\your\path\.claude_local_llm`). This isolates Claude Code from your main account.
2. **llama-server** — set up via [llama-cpp-local](https://github.com/drohack/llama-cpp-local). Run `.\run_server.ps1` before starting Claude Code.
3. **Proxy stack** — set up via [clawgate-nvidia-nim-proxy](https://github.com/drohack/clawgate-nvidia-nim-proxy). Run `python launch.py start . --local` to start clawgate + rate_proxy and open VS Code.

## AI Development Setup

This project is being built using Claude Code running against a **local LLM** (no Anthropic account or API credits).

**Hardware:** RTX 3080 10GB VRAM, 96GB DDR4-3400 RAM, Windows 11  
**Model:** Qwen3.6-35B-A3B IQ3_XXS (12.3 GiB, 3.05 bpw) — MoE architecture, 3B active params per token, 256 experts  
**Inference:** [llama.cpp](https://github.com/ggml-org/llama.cpp) b9143 via llama-server  
**Proxy:** [clawgate](https://github.com/goclawgate/clawgate) (translates Anthropic → OpenAI format) + rate_proxy (count_tokens, adaptive thinking)  
**Proxy stack:** Claude Code → rate_proxy (:8083) → clawgate (:8082) → llama-server (:8081)

**llama-server flags:**
- `--ctx-size 131072` — 128K context window
- `--n-cpu-moe 24` — offloads 24 MoE expert layers to RAM; model is too large for 10GB VRAM fully, this keeps peak VRAM at 9,190 MB under load
- `-ctk q8_0 -ctv q8_0` — KV cache quantization (1,360 MB for 128K context)
- `--reasoning auto` — proxy controls thinking per-turn: injects `/no_think` on normal turns, lets model reason on error turns
- `-b 8192` — batch size for prefill

**Performance (verified):**
- Generation: ~55 tok/s
- Warm turns (KV cache hit): 0.1s TTFT — only new tokens prefilled each turn
- Cold start / after compact: ~440 tok/s prefill (~12s TTFT for 86K context)
- EvalPlus HumanEval+: 92.7% pass@1
- NIAH 128K: 100% recall at 10/30/50/70/90% depth

**Claude Code settings (`.claude/settings.json`):**
- `CLAUDE_CODE_ATTRIBUTION_HEADER=0` — Claude Code injects a unique billing header on every request that invalidates the KV cache; disabling it keeps cache hits fast (0.1s vs 12s+ TTFT)
- `CLAUDE_CODE_AUTO_COMPACT_WINDOW=131072` — tells Claude Code the actual 128K context window so auto-compact fires at the right threshold instead of the model's nominal 200K
- `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE=85` — auto-compact fires at 85% of context (~111K tokens)
