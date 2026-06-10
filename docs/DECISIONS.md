# Ashiba — Decisions & Learnings Log

> A living log. **Decisions** (ADR-style) are append-only; supersede rather than rewrite. **Learnings** capture what we discover as we build. Update this as we go — when a decision is reversed, add a new entry that supersedes the old one and mark the old `Superseded`.

Companion: [SPEC.md](./SPEC.md) · [../AGENTS.md](../AGENTS.md)

---

## Decisions (ADR)

Format: **ID · Title · Status · Date** → Context / Decision / Rationale / Alternatives / Consequences.

Cross-link related decisions with `[[D-NN]]`. When superseding, add a new entry and edit the old one's status to `Superseded by [[D-NN]]`.

### D-01 · Use the agents-workflow operating system · Accepted · 2026-06-10
- **Context:** Need cross-session context (specs, decisions, in-flight work) so any agent or human can pick up where the last left off.
- **Decision:** Adopt AGENTS.md + SPEC.md + DECISIONS.md + file-based `tasks/` board. CLAUDE.md auto-imports AGENTS.md.
- **Rationale:** Filesystem-as-database; diff-friendly; survives tool changes; works solo + multi-agent.
- **Consequences:** Every session begins with AGENTS.md §0. Decisions/learnings land here, not in chat.

### D-02 · Name = Ashiba (足場) · Accepted · 2026-06-10
- **Context:** Brief offered "Ashiba" as a working title, rename freely.
- **Decision:** Keep Ashiba — "scaffolding": kanji learning scaffolded on vocab already known. Fits the product thesis.
- **Consequences:** Used for app name, UA string base, package name.

### D-03 · Stack: Next.js (App Router) + Payload CMS 3 on MongoDB · Accepted · 2026-06-10
- **Context:** Brief specifies Oscar's standard stack; Payload admin doubles as a data browser.
- **Decision:** Single Next.js app embedding Payload 3, Mongo adapter, Tailwind, deployed via Docker on Coolify.
- **Rationale:** Matches Oscar's muscle memory; free admin/data browser; one deployable.
- **Consequences:** Need Mongo locally — `mongod` not installed, Docker is → run Mongo in a container for dev (see [[D-04]]).

### D-04 · Local Mongo via Docker container · Accepted · 2026-06-10
- **Context:** `mongod` not on this machine; Docker 27 is available.
- **Decision:** Run MongoDB in a Docker container for local dev (`docker compose` service), `DATABASE_URI` points at it. Production Mongo is provided by Coolify.
- **Consequences:** Dev requires Docker running. Tests that need a DB use the same container or `mongodb-memory-server` where lighter.

### D-05 · Bunpro is read-only; politeness encoded in one client · Accepted · 2026-06-10
- **Context:** Unofficial, experimental API with explicit conditions from the Bunpro team; token is a full-account credential.
- **Decision:** One shared HTTP client enforces 1 req/sec, backoff (max 2) on 5xx, custom UA, DB response cache. Zero write calls. Full sync ≤1×/day cron + manual (1/hour). Token env-only.
- **Rationale:** Respect the team's conditions; degrade gracefully; protect the credential.
- **Consequences:** All Bunpro access goes through this client — no ad-hoc fetches. Documented in README risk section.

### D-06 · Seed provisionally, then calibrate · Accepted · 2026-06-10
- **Context:** Vocab knowledge is a strong prior for ordering but a weak prior for kanji placement (he reads words holistically).
- **Decision:** Compute K, map to a seedStage, but a card's first review is a calibration round (meaning + reading); pass → confirm at seedStage, fail → demote to stage 1 + lesson. Surface calibration as its own framed activity.
- **Rationale:** Don't over-credit; closing the holistic-reading gap is the product's reason to exist.
- **Consequences:** `KanjiCard.calibrated` flag + dedicated calibration UI. K thresholds live in the config file ([[D-07]]).

### D-07 · Tuning constants in one config file · Accepted · 2026-06-10
- **Context:** K thresholds, SRS intervals, batch sizes will be tuned after a week of real use.
- **Decision:** Centralize all tuning constants in a single config module; no magic numbers scattered in logic.
- **Consequences:** Tuning = edit one file. Tests import from it so they track changes intentionally.

### D-08 · Classic WaniKani intervals now; FSRS deferred to v2 · Accepted · 2026-06-10
- **Context:** Bunpro exposes `is_fsrs`; brief says classic first, FSRS is a v2 experiment.
- **Decision:** Own SRS engine with classic intervals (1→4h … 9→Burned). Ignore Bunpro's scheduler entirely for kanji.
- **Consequences:** Simpler, well-understood engine; revisit FSRS post-v1.

### D-09 · Next 16.2 + Payload 3.85; scaffold via degit, not the interactive CLI · Accepted · 2026-06-10
- **Context:** `create-payload-app` requires a TTY (uses `@clack/prompts`) and hangs/errors in a headless agent (`uv_tty_init EINVAL`) — it stalled a subagent for ~30 min with zero output.
- **Decision:** Pin Next `16.2.7` + React `19.2.6` + Payload/`@payloadcms/*` `3.85.1`. Source the app from the official blank template via `degit payloadcms/payload/templates/blank`, then trim: drop `@payloadcms/plugin-mcp`, `Folders`/`Tags` collections, Playwright e2e; pin `workspace:*` → `3.85.1`; standardize env var on `DATABASE_URI`; revert `Media.ts` off the HEAD-only `createFolderField`/`createTagField` APIs (not in published 3.85.1).
- **Rationale:** `@payloadcms/next@3.85.1` peer allows Next `>=16.2.6 <17`; matching the template's intended Next-16 idioms (turbopack config) is lower-friction than downgrading to 15.4. degit is deterministic + TTY-free.
- **Consequences:** Tailwind v4 used (no config file). Future agents must NOT run `create-payload-app` headless. Keep deps pinned; bump deliberately.

### D-10 · Bunpro response cache + dataset cache live on disk, not Mongo · Accepted · 2026-06-10
- **Context:** The brief says "cache all responses". A DB cache (Payload collection) would give admin visibility but couples the Bunpro client to the collections task, blocking parallel work; vocab-detail must be cached "permanently".
- **Decision:** Cache raw Bunpro responses and downloaded open datasets to disk under `data/cache/` (gitignored). Observability of sync comes from the `syncRuns` collection, not the raw cache.
- **Rationale:** Simplest durable cache for a single-user tool; decouples M1-02 (client) and M1-03 (importers) from M1-01 (collections) so all three run in parallel; survives restarts; never bulk-fetches.
- **Consequences:** `data/cache/` is the cache root (already gitignored via `data/cache/`). If admin-visible API cache is wanted later, add a thin collection that mirrors disk.

### D-11 · Docker image without Next standalone output · Accepted · 2026-06-10
- **Context:** M4 Dockerfile. Next's `output: 'standalone'` is the usual slim-image move, but the daily cron runs `pnpm sync:cron` (tsx + `src/` + payload.config) inside the same container, which needs real pruned prod `node_modules` regardless.
- **Decision:** 4-stage Dockerfile on `node:24-slim` with pruned prod deps + `next start`; no standalone tracing. Cron = Coolify scheduled task `0 3 * * *` → `pnpm sync:cron` in the app container.
- **Rationale:** Standalone would ship a second traced dependency tree next to the one cron needs — near-zero net win, breaks `next start`. One tree, one truth.
- **Consequences:** Image ~1.95 GB (sharp/Next/Payload dominate). Acceptable for a single-user Coolify box. Revisit only if image size starts to hurt.

_(Add D-12, … as decisions land.)_

---

## Learnings

Format: **Date · short title** → what was discovered, why it matters, what changes as a result.

- **2026-06-10 · Bunpro id type mismatch** → `included[].id` is a string, `data[].attributes.reviewable_id` is an int. Joining without casting yields an empty result (cost the brief author a full empty join). The sync join must cast; there is a dedicated test for it.
- **2026-06-10 · Disabled inputs swallow keyboard events** → in StudySession the wrong-answer state disables the input, so its `onKeyDown` never fired and "Press Enter to continue" was dead in EVERY session type (placement/reviews/lessons) — caught by CEO testing placement. Earlier browser verification missed it because correct answers auto-advance on a timer. Fix: window-level Enter listener for the `wrong` phase (like `reveal` already had) + a clickable Continue button (was also a touch dead-end). Lesson: verify the *failure* paths in UI flows, not just the happy path.
- **2026-06-10 · Bunpro `accuracy` can be null** → barely-studied items have null accuracy; treat as 0.6 in the K formula and ignore nulls when averaging `avgAccuracy`.

- **2026-06-10 · JmdictFurigana ships a UTF-8 BOM** → the released JSON starts with `﻿`, which `JSON.parse` rejects. `parseFuriganaJson` strips a leading BOM. Caught only by running the live download in M1-03 — validates the "fetch real data once" step.
- **2026-06-10 · Furigana is mostly per-kanji already** → on real data, words like 漢字 segment per-kanji upstream (漢→かん, runLength 1); true multi-kanji runs (runLength>1) are rarer than the SPEC §9 open question assumed. The parser handles both via `readingForKanjiInWord → {reading, runLength}`; sync (M1-04) should treat `runLength>1` as ambiguous and prefer per-kanji segments. Open question §9 substantially answered: annotation is per-kanji-run, usually length 1.
- **2026-06-10 · Live API verified (M1-05); join is robust to id type** → Real token authenticates (HTTP 200). Full live sync ran clean in ~50s for ~11 throttled requests → SyncRun `success`, vocab 1530 / kanji 855 / anchors 1970 / cards 855, exactly matching the fixture. Surprise: live `included[].attributes.id` came back as a **number**, not the string the brief warned about — but the join keys on the **top-level** `included[].id` via `Number(inc.id)`, so it's correct either way (855 kanji proves the join produced rows live). `user_furigana` returned **90** known entries (was 87 at fixture capture) → 87 map into the deck. No write calls exist on the client; token never logged. **Don't re-run live sync casually** — manual cooldown is 1h (config), and we cache aggressively.
- **2026-06-10 · Dataset sizes** → KANJIDIC2 ≈ 13,108 kanji; JmdictFurigana ≈ 234,024 (text,reading) entries. Parsed caches ≈ 33 MB + 1.7 MB on disk (gitignored).

- **2026-06-10 (M1-04) · derive reproduces kanji_cards.json exactly** → `derive()` over the fixture vocab + real KANJIDIC2/JmdictFurigana reconciles 1:1 with `fixtures/kanji_cards.json`: 855 kanji, 442 single-anchor, support/avg_srs/avg_acc/jlpt all 100% match. Two documented, expected residuals: (1) ~14 unmappable words carry a trailing comma in the raw Bunpro surface (`大仏,`, `体型,`) or non-JMdict forms (`交通系ＩＣカード`, `二週間前`, …) so furigana misses → `readingInWord: null`; the fixture marks these `"?"` (we treat `?`≡`null`). (2) Exactly one reading delta: `日曜日` — 日 appears twice with different readings (にち vs び); `readingForKanjiInWord` returns the first matching segment (にち), the fixture generator picked the last (び). 1/1970 anchor readings; affects no aggregate. Reading-here ambiguity for repeated kanji is acceptable for v1.
- **2026-06-10 (M1-04) · seedStage 7 comes only from bunproKnown** → in the seed, `known` (from the fixture's `known` flags, standing in for `user_furigana`) forces `seedStage = SEED.bunproKnownStage` (7) regardless of K. 87 known kanji → stage 7; the rest fall to 5/3/0 by K. All still `calibrated: false` (D-06).

_(Append as you go. Small learnings are fine.)_
