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

_(Add D-11, … as decisions land.)_

---

## Learnings

Format: **Date · short title** → what was discovered, why it matters, what changes as a result.

- **2026-06-10 · Bunpro id type mismatch** → `included[].id` is a string, `data[].attributes.reviewable_id` is an int. Joining without casting yields an empty result (cost the brief author a full empty join). The sync join must cast; there is a dedicated test for it.
- **2026-06-10 · Bunpro `accuracy` can be null** → barely-studied items have null accuracy; treat as 0.6 in the K formula and ignore nulls when averaging `avgAccuracy`.

_(Append as you go. Small learnings are fine.)_
