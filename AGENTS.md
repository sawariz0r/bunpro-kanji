# AGENTS.md — Ashiba

Operating guide for any coding agent (or human) working in this repo. Read this first, then the doc it points to for your task. Keep it current: when a rule is corrected or a decision changes, update this file and [docs/DECISIONS.md](docs/DECISIONS.md).

---

## 0. Start here (every session)

You start with **no memory of prior chats** — orient yourself like this:

1. **Read this file**, then skim [docs/SPEC.md](docs/SPEC.md) (scope + milestones) and [docs/DECISIONS.md](docs/DECISIONS.md) (what's decided + why).
2. **Check the board** in [tasks/](tasks/) — it's the **cross-session source of truth**:
   - `tasks/implementing/` **first** — anything here is in-flight; resume it before starting anything new.
   - then `tasks/todo/` — committed + ready, priority-ordered (`P0` first). Respect each task's `depends_on`.
   - `tasks/ceo-review/` = awaiting CEO; `tasks/done/` = finished; `tasks/backlog/` = future.
3. **To work a task:** move its file `todo/ → implementing/`, set `stage: implementing` + `owner`, do the work, then move to `ceo-review/` with the **Outcome** filled in. Full workflow in [tasks/README.md](tasks/README.md).
4. **Record as you go:** new decisions/learnings → `docs/DECISIONS.md`; correct this file when a rule changes.

**Status:** _2026-06-10 — **M0 + M1 COMPLETE** (7 tasks in `tasks/ceo-review/` awaiting CEO). Data spine done & verified: collections, read-only Bunpro client, KANJIDIC2/JmdictFurigana importers, sync pipeline. Live sync verified clean (SyncRun success; vocab 1530 / kanji 855 / anchors 1970 / cards 855; 87 in-deck known kanji). 47 tests green; typecheck/lint/build green. **Dev DB on Mongo :27018 is seeded** (`pnpm seed` fixtures or `pnpm sync` live; live cooldown 1h — don't spam). Dev server: `pnpm dev` (port 3000, falls back to 3002). **M2 study loop is largely done & browser-verified:** SRS engine (M2-01), study backend (M2-06), reviews (M2-04), calibration/placement (M2-02), reveal panel (M2-05) — all in `ceo-review`. Full loop works: queue → interleaved meaning/reading → wanakana input → check → reveal payoff → SRS apply → summary. 96 tests green. App shell + dashboard home + auth gate (`requireUser`, redirects to `/admin/login`). Admin user seeded (`pnpm seed:admin`). **ALL MILESTONES (M0–M4) COMPLETE — v1 built & verified.** 17 tasks in `ceo-review` awaiting CEO. Study loop, dashboard, browse, settings all browser-verified end-to-end; live sync verified twice (manual UI button: success in 69s, idempotent). M4: Dockerfile built & booted healthy with dummy token (fail-soft proven), `pnpm sync:cron` (+`--check`), `docs/DEPLOY.md` Coolify runbook, `/healthz` reports lastSync. 96 tests green. Next: CEO reviews `ceo-review/` → `done/`; deploy per DEPLOY.md; then Oscar starts placement (268 kanji) and lessons. Tuning constants in `src/config` after a week of real use. Dev: `pnpm dev` (:3000), `/admin/login`. Mongo :27018 seeded (587 lessons, 268 placement)._

---

## 1. What this is

**Ashiba** (足場, "scaffolding") = a single-user, WaniKani-style kanji SRS whose curriculum is **derived from Oscar's own Bunpro vocabulary reviews**. Every kanji card is anchored to real words he already studies. Bunpro is **read-only**; all kanji progress lives in our own DB.

**Read these before working:**
- [docs/SPEC.md](docs/SPEC.md) — product + technical spec (the what).
- [docs/DECISIONS.md](docs/DECISIONS.md) — why things are the way they are (ADR log + learnings).
- [bunpro-kanji-brief.md](bunpro-kanji-brief.md) — the original source brief (verified Bunpro API contract lives here).

---

## 2. Product invariants (do not break)

1. **Never write to Bunpro.** Zero write calls, ever. We only ingest vocab SRS state. Treating Bunpro as read-only is the core ethical + technical contract.
2. **Be kind to the Bunpro API.** Single shared HTTP client: 1 req/sec throttle, retry-with-backoff on 5xx (max 2), `User-Agent: ashiba/{version} (personal tool)`, cache every response to DB. Full sync ≤ 1×/day via cron + manual "Sync now" (rate-limited 1/hour). Degrade gracefully when the unofficial API breaks — study must continue from local DB.
3. **The token is a full-account credential.** Env-only (`BUNPRO_API_TOKEN`), never logged, never committed, never echoed into docs/tasks/decisions.
4. **Bunpro data is a strong prior for _ordering_, a weak prior for _placement_.** Seed a provisional stage, then **calibrate** with a real review before trusting it. Knowing 食べる at Master does not prove he can read 食 — closing that gap is the whole point of the app. Never over-credit.
5. **Progress is ours; content is open-licensed.** No WaniKani content anywhere. Kanji data from KANJIDIC2 (attribute EDRDG), furigana from JmdictFurigana.

---

## 3. Stack

- **App:** Next.js (App Router) + Payload CMS 3 in one app. Payload admin doubles as a free data browser for Vocab/Kanji/Cards.
- **DB:** MongoDB. Local dev via Docker (`mongod` is not installed on this machine; Docker is). Payload's Mongo adapter.
- **Styling:** Tailwind. Dark-first, fast, keyboard-driven.
- **Input:** `wanakana` for romaji→kana IME-style reading input.
- **Deploy:** Docker on Coolify. Provide Dockerfile + health check. Single user, protected by Payload auth (one admin).
- **Open datasets:** KANJIDIC2, JmdictFurigana, optional KanjiVG.

_(Expand as decisions land. Link to DECISIONS entries for rationale.)_

---

## 4. How we work

### Workflow
- **Subagents** for plan/investigate, implement, and review. Parallelize independent work; brief each subagent fully (they lack conversation context) — point them at SPEC/DECISIONS/the task file and the brief.
- **Independent review:** for deeper review, CEO may run a different model (e.g. Codex) for an independent pass. Cross-model review is valued.
- **File-based task board** in [tasks/](tasks/): `backlog → todo → implementing → ceo-review → done`. Move the task file between folders as it progresses; keep its frontmatter current. `ceo-review` = CEO's gate. See [tasks/README.md](tasks/README.md).
- **Decisions** get logged in DECISIONS.md (ADR-style). **Learnings** get appended there too.

### Coding standards
- Reuse > extend > create. Match existing API shapes and density.
- Don't add features/abstractions/error-handling beyond what the task needs. Trust internal code; validate at boundaries only (user input, external APIs, model output).
- Default to **no comments**; comment only non-obvious *why*.
- Small diffs. Name files by role, not version.
- Validate all external/AI output before persisting. The Bunpro `string` id vs `int` `reviewable_id` join is a known footgun — cast before joining, and there's a test for it.
- Keep tuning constants (K thresholds, SRS intervals, batch sizes) in ONE config file — they get tuned after a week of real use.

---

## 5. Testing & CI

- Lint, typecheck, test, build must pass before a task moves to `ceo-review`.
- Bunpro client + importers + SRS engine are unit-tested against the fixtures in `fixtures/`.
- For UI/feature work, exercise it in a browser before claiming done; if you can't, say so.

---

## 6. Git

- Don't commit unless asked. Create new commits (don't amend published work). Never force-push shared branches or skip hooks unless explicitly told.
- Never commit secrets (`.env`, keys). Add specific files, not `git add -A`.
- Confirm before risky/irreversible or shared-state actions (pushes, deploys, destructive DB ops).

---

## 7. Pointers

- Source brief + verified Bunpro API contract: [bunpro-kanji-brief.md](bunpro-kanji-brief.md).
- Seed/test fixtures: `fixtures/vocab_reviews.json` (1,530 vocab), `fixtures/kanji_cards.json` (855 kanji graph).
- Decisions/learnings: `docs/DECISIONS.md`.
