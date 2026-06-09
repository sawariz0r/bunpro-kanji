# Ashiba — Product & Technical Spec

> Status: **draft** · Last updated 2026-06-10 · Owner: CEO (Oscar)
> Companion docs: [DECISIONS.md](./DECISIONS.md) · [../AGENTS.md](../AGENTS.md) · [../bunpro-kanji-brief.md](../bunpro-kanji-brief.md)

---

## 1. Vision & north star

Ashiba is a WaniKani-style kanji SRS for a single learner (Oscar) whose curriculum is **not an abstract level list** but **derived from his own Bunpro vocabulary reviews**. Every kanji card is anchored to real words he already studies ("you know 食べる, 食堂, 定食 — this is 食"). The emotional payoff is the reveal panel after each answer: it connects the kanji back to the words he already owns and shows which Bunpro words he can now read more confidently.

**Success = Oscar can ditch WaniKani.** The app must deliver a polished, keyboard-first study loop (lessons → typed reviews → SRS stages → dashboard/forecast) good enough to replace WaniKani, while being a respectful, read-only consumer of the unofficial Bunpro API.

### Inviolable design rules
1. **Always** treat Bunpro as read-only and rate-limited. The app must keep working (study from local DB) when the API is down.
2. **Never** over-credit kanji knowledge from vocab knowledge. Seed provisionally, then calibrate with a real review before trusting placement.

### Product principles
- **Anchored, not abstract.** Ordering and testing flow from his real vocab, not arbitrary levels.
- **Calibration is a feature, not a quiz ambush.** Frame placement as its own activity ("Placement: 92 kanji to verify").
- **Keyboard-first, dark-first, fast.** No gamification debt (no XP/streaks in v1).
- **Fail soft.** Sync errors never block study; dashboard shows last successful sync.
- **Tunable.** Seeding constants live in one config file; expect to tune after a week.

---

## 2. Personas & roles

| Role | Surface | Primary job | In scope? |
|---|---|---|---|
| Oscar (learner + admin) | web (responsive) | Study kanji, run/trigger sync, tune settings | ✅ |
| Anyone else | — | — | ⛔ single-user |

Auth: one Payload admin user. Payload admin UI doubles as a data browser.

---

## 3. Scope

### In scope (v1)
- Read-only Bunpro vocab ingest via verified frontend API; build + prioritize kanji deck; seed prior knowledge.
- SRS engine (WaniKani-classic intervals), own storage.
- Seeding + calibration flow.
- Lessons, typed reviews (meaning + reading-in-context + reading-contrast), reveal panel.
- Dashboard (due, lessons, calibration remaining, forecast, stage distribution, recently burned).
- Kanji browser + detail pages. Settings.
- Idempotent sync job (daily cron + manual button). Docker/Coolify deploy.

### Explicitly deferred (v2+)
- FSRS scheduling (classic intervals first; Bunpro exposes `is_fsrs` but we use our own classic engine).
- KanjiVG stroke-order SVGs (optional, nice-to-have).
- Audio.

### Out of scope (never, for v1)
- Writing anything to Bunpro. Grammar-point ingestion. Radicals/mnemonics content. Mobile native app (web must be responsive). Multi-user.

---

## 4. Core flows

**A. Sync (ingest).** Trigger (cron daily or manual button) → pull all 5 SRS levels × Vocab from Bunpro → upsert Vocab → extract kanji → rebuild anchors via JmdictFurigana (lazy Bunpro-detail patch for misses) → refresh `user_furigana` known-kanji signal → recompute derived stats (support, avgWordSrs, avgAccuracy) → upsert Kanji + KanjiCard (seed stage for new cards) → log a SyncRun. Success state: dashboard shows fresh counts + "last synced" timestamp.

**B. Calibration (placement).** A card's **first-ever** review is a calibration round: both meaning + reading-in-context tasks. Pass both → confirm at `seedStage` with its interval. Fail either → demote to stage 1 + enqueue a lesson. Surfaced as its own framed activity. After calibration, normal SRS applies.

**C. Study loop.** Lessons unlock kanji in batches (ranked by support/srs/freq) → immediate quiz → cards enter SRS. Reviews: due cards, keyboard-first, meaning + reading tasks interleaved, all tasks for a kanji required in-session (WaniKani semantics: card correct only if all its tasks correct). Reveal panel after each answer. Session summary with misses.

---

## 5. Domain model

```
Vocab        bunproReviewableId (unique), word, kana?, meaning, jlpt,
             srsGroup, streak, accuracy?, timesStudied, nextReview, lastSyncedAt
Kanji        char (unique), meanings[], onyomi[], kunyomi[], jlpt?, freqRank?,
             strokeCount?, bunproKnown (bool, from user_furigana)
Anchor       kanji -> vocab join: readingInWord?, source (jmdict|bunpro|none)
KanjiCard    kanji, stage (0..9), nextReviewAt, calibrated (bool),
             seedStage, unlockedAt, stats {correct, incorrect, streak,
             perTask: {meaning, reading}}
ReviewLog    card, task (meaning|reading), answer, correct, stageBefore/After, at
SyncRun      startedAt, finishedAt, counts, status, error?
```

Derived per kanji at sync time: `support` (# anchor words), `avgWordSrs` (beginner=1…master=5), `avgAccuracy` (ignoring nulls).

---

## 6. Architecture overview

Next.js (App Router) + Payload CMS 3 in one app, MongoDB backend. Payload collections back the domain model and give a free admin/data browser. Tailwind UI (dark-first). `wanakana` for reading input. Single shared Bunpro HTTP client enforces politeness (throttle/backoff/cache/UA). Importers for KANJIDIC2 + JmdictFurigana run as scripts/jobs. Sync is an idempotent job (cron + manual). Deployed via Docker on Coolify with a health check.

**Config:** one file holds tuning constants — K thresholds, SRS intervals, lesson batch size, daily cap, calibration rules.

### Bunpro API contract (verified 2026-06 — see brief for full detail)
- Base `https://api.bunpro.jp/api/frontend`. Auth: `?dangerously_authenticate_using_api_token=true` **and** `Authorization: Bearer $BUNPRO_API_TOKEN`.
- Ingest workhorse: `GET /user_stats/srs_level_details?level={beginner|adept|seasoned|expert|master}&reviewable_type=Vocab&page={n}` (200/page, paginate via `pagy.next`).
  - **Footgun:** `included[].id` is a **string**, `data[].attributes.reviewable_id` is an **int** — cast before joining (covered by a test).
  - **Footgun:** `accuracy` is `null` for barely-studied items.
- `GET /reviewables/vocab/{slug-or-id}` — has `kana` + `furigana`; use **lazily** to patch furigana misses; cache permanently (~26KB each, never bulk-fetch).
- `GET /user/user_furigana` — `{kanji_char: "known"}` map (~87) → `bunproKnown` signal.
- `GET /user`, `/user/due`, `/user/queue` — profile/settings, optional for dashboard.
- **Broken (do not use):** `GET /reviews` (500), all write endpoints (500, irrelevant), `level=troubled|burned|mastered` (500).

### Seeding math
`K = (avgWordSrs/5) * (avgAccuracy/100) * min(support,5)/5` (null accuracy → 0.6).
- `K ≥ 0.55` and `support ≥ 3` → seedStage 5; `K ≥ 0.35` → seedStage 3; else seedStage 0; `bunproKnown` → seedStage 7. All still calibration-checked.
- Lesson/unlock order: rank unlearned by `(support desc, avgWordSrs desc, freqRank asc)`, unlock in batches of 5; user-adjustable batch size + daily cap (default 10).

### SRS engine (classic)
Stages→intervals: 1→4h, 2→8h, 3→1d, 4→2d, 5→1w, 6→2w, 7→1mo, 8→4mo, 9→Burned (resurrectable). Correct: +1. Incorrect: `max(1, stage - (stage≥5 ? 2 : 1))`. Card correct only if all its tasks correct. UTC, due = `nextReviewAt <= now`, queue shuffled, meaning/reading interleaved.

### Card tasks
1. **Meaning** — kanji alone → type English. Accept any KANJIDIC2 meaning + user synonyms; fuzzy match (small Levenshtein).
2. **Reading in context** — one anchor word, target kanji highlighted, no furigana → type whole-word reading in kana (wanakana). Rotate anchor words across reviews.
3. **Reading contrast** (stage ≥5 only, only if ≥2 distinct `readingInWord`) — two anchor words with different readings → answer both.

Reveal panel: all anchor words + readings + meanings + each word's Bunpro SRS group, on/kun lists, which Bunpro words he'll now read more easily. **Invest here — it's the payoff.**

---

## 7. Non-functional requirements

- **Security:** token is a full-account credential — env-only, never logged/committed. Payload admin auth protects the app.
- **API politeness:** 1 req/sec, backoff (max 2 retries) on 5xx, cache all responses, sync ≤1×/day cron + manual (1/hour). Custom UA.
- **Resilience:** fail soft — study continues from local DB when sync fails; dashboard shows last successful sync.
- **Performance:** keyboard-first review loop must feel instant. Don't bulk-fetch vocab detail (26KB each).
- **Observability:** SyncRun log (counts, status, error). Token status surfaced in settings.

---

## 8. Milestones

Build order. Each milestone is independently shippable. Task ids are prefixed by milestone (e.g. `M1-02`).

- **M0 — foundations.** Scaffold Next.js + Payload 3 on Mongo (Docker), Tailwind, env/secret handling, Payload auth, health check, baseline test/lint/build green. Config file for tuning constants.
- **M1 — data spine.** Payload collections; KANJIDIC2 + JmdictFurigana importers; Bunpro client (auth, throttle, politeness, cache); full sync job; seed from fixtures; derived stats. **Acceptance:** sync runs clean against live API; `kanji_cards.json`-equivalent reproducible from DB; string/int join gotcha covered by a test.
- **M2 — study loop.** Seeding + calibration flow; SRS engine; lessons; reviews with wanakana input; reveal panel. **Acceptance:** complete a calibration session and a normal review session end-to-end; SRS transitions unit-tested.
- **M3 — dashboard & browser.** Forecast bar chart, stage distribution, recently burned; kanji browser (search/filter by stage/JLPT/support) + detail pages; settings (batch size, daily cap, treat-bunproKnown-as-prelearned toggle, sync controls, token status).
- **M4 — deploy.** Dockerfile, Coolify config, env docs, daily cron, Mongo backup note. README with risk disclosure.

---

## 9. Open questions

- `furigana` annotation granularity in multi-kanji words (only verified on 降りる) — parser must handle run-level; prefer JmdictFurigana. Convert to a learning once observed live.
- Exact KANJIDIC2 meaning matching tolerance (Levenshtein threshold) — tune after real use.
- Whether to exclude `bunproKnown` kanji from lessons entirely or just seed high — make it a settings toggle (default: seed high + still calibrate).
