# Bunpro-Powered Kanji SRS — Implementation Brief

Working title: **Ashiba** (足場 — "scaffolding": kanji learning scaffolded on vocab you already know). Rename freely.

## Product in one paragraph

A WaniKani-style kanji SRS for a single user (Oscar), where the curriculum is not an abstract level list but **derived from his own Bunpro vocabulary reviews**. Every kanji card is anchored to real words he already studies on Bunpro ("you know 食べる, 食堂, 定食 — this is 食"). Bunpro is **read-only**: we ingest his vocab SRS state to build and prioritize the kanji deck and to seed initial knowledge, but all kanji progress lives in our own database. Nothing is ever written to Bunpro.

## Hard requirements

1. Reads Bunpro vocab review data via the frontend API (verified contract below). Zero write calls to Bunpro, ever.
2. Uses his Bunpro SRS levels + accuracy per word to estimate prior kanji knowledge — we are not starting from zero, but we also must not over-credit (his whole problem is that he reads words holistically without knowing the kanji).
3. A polished WaniKani-like study experience: lessons, typed reviews, SRS stages, dashboard, review forecast. Progress stored entirely in our own DB.

## Verified Bunpro API contract (probed 2026-06, do not trust the community spec blindly)

Base: `https://api.bunpro.jp/api/frontend`

Auth: append `?dangerously_authenticate_using_api_token=true` to every request AND send header `Authorization: Bearer ${BUNPRO_API_TOKEN}`. The token comes from Bunpro Settings → API and does not expire like the cookie does. Read it from env (`BUNPRO_API_TOKEN`); never commit it.

**Bunpro team's conditions (respect these):** experimental, may change; don't abuse (we cache aggressively and sync at most daily + manual trigger); fine to include the param in a repo, but don't post about it on forums; this is unofficial — degrade gracefully when it breaks.

### Endpoints that work (verified with real responses)

`GET /user_stats/srs_level_details?level={L}&reviewable_type=Vocab&page={n}` — **the ingest workhorse.**
- Valid `level` values: `beginner`, `adept`, `seasoned`, `expert`, `master`. Anything else → 500.
- Returns `{type, reviews: {data: [...], included: [...]}, pagy: {...}}`, 200 items/page.
- `reviews.data[].attributes`: `id, streak, next_review, complete, is_fsrs, review_misses, started_studying_at, reviewable_id, reviewable_type, user_synonyms, created_at, updated_at, accuracy, times_studied, ghost_count`.
- `reviews.included[]` (type `reviewable_base_attribute_mixed`) `.attributes`: `id, slug, title, meaning, level (e.g. "N5"), type_pascal, type_snake`. **No kana reading here.**
- Pagination via `pagy.next` (null on last page).
- **GOTCHA:** `included[].id` is a **string**, `data[].attributes.reviewable_id` is an **int**. Cast before joining (this bug cost us a full empty join).
- **GOTCHA:** `accuracy` is `null` for barely-studied items. Handle it.
- Oscar's current scale: 1,530 vocab reviews total (beginner 78, adept 132, seasoned 152, expert 362, master 806) → full sync ≈ 10 requests.

`GET /reviewables/vocab/{urlencoded-slug-or-id}` — per-vocab detail. Contains `kana` ("おりる") and `furigana` ("降（お）りる" — fullwidth parens after a kanji run). Use **lazily** to patch words the offline furigana dataset can't segment; cache results permanently. ~26KB/response, so never bulk-fetch all 1,500.
- **UNKNOWN:** whether `furigana` annotates per-character or per-kanji-run in multi-kanji words (only verified on 降りる). Write the parser to handle run-level annotations, and prefer JmdictFurigana when it has the word.

`GET /user/user_furigana` — flat map `{kanji_char: "known"}` of kanji the user marked known on Bunpro (Oscar has ~87). Import as a signal (these can seed at a higher stage / be excluded from lessons, user-configurable).

`GET /user` — profile + settings. `GET /user/due` — `{total_due_grammar, total_due_vocab}`. `GET /user/queue` — deck settings. All work; only needed if useful for the dashboard.

### Known broken — do not burn time on these

- `GET /reviews` → 500 with or without pagination params. Use `srs_level_details` instead.
- **ALL write endpoints** (`POST /user/add_known_kanji`, `PATCH /settings/update`, etc.) → 500 under the token-param auth. Irrelevant anyway: this product never writes to Bunpro.
- `level=troubled|burned|mastered` → 500.

### Politeness rules (encode these in the client)

Single shared HTTP client with: 1 req/sec throttle, retry with backoff on 5xx (max 2), `User-Agent: ashiba/{version} (personal tool)`, all responses cached to DB, full sync at most 1×/day via cron plus a manual "Sync now" button (rate-limited to 1/hour).

## Open datasets (no WaniKani content anywhere)

- **KANJIDIC2** (`http://www.edrdg.org/kanjidic/kanjidic2.xml.gz`, EDRDG licence, attribute it): per-kanji meanings, on/kun readings, JLPT level, frequency rank, grade, stroke count.
- **JmdictFurigana** (`https://github.com/Doublevil/JmdictFurigana/releases/latest/download/JmdictFurigana.json.zip`): maps (word, reading) → per-character furigana. Primary source for "which reading does this kanji take in this word". Index by `(text, reading)` with fallback by `text` alone. In Oscar's current data only ~14/1,268 kanji-bearing words fail to map (e.g. 二週間前, 交通系ＩＣカード) — patch those via the Bunpro vocab-detail endpoint, or mark `reading_here: null` and degrade the card gracefully.
- **KanjiVG** (optional, v1.1+): stroke-order SVGs.
- Kanji extraction regex: `[\u4e00-\u9fff\u3400-\u4dbf]`.

## Fixtures provided (use for tests + first seed, then re-sync live)

- `vocab_reviews.json` — Oscar's full normalized vocab SRS state (1,530 items: word, meaning, jlpt, srs_group, streak, accuracy, times_studied, next_review, reviewable_id).
- `kanji_cards.json` — the derived kanji graph (855 unique kanji with meanings, on/kun, jlpt, freq, support count, avg word SRS, avg accuracy, anchor words with per-word readings, `known` flag from Bunpro furigana list).
- Shape of these files = the normalization target for the live sync.

## Core domain model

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

## Seeding: turning Bunpro word knowledge into prior kanji knowledge

Design principle: Bunpro data is a **strong prior for ordering** and a **weak prior for placement**. Knowing 食べる at master does not prove he can read 食 — that gap is the reason this app exists. So: seed a provisional stage, then verify with a calibration review.

Knowledge score per kanji: `K = (avgWordSrs / 5) * (avgAccuracy / 100) * min(support, 5) / 5` (treat null accuracy as 0.6). Provisional seed stage:

- `K ≥ 0.55` and `support ≥ 3` → seedStage 5 (Guru I equivalent)
- `K ≥ 0.35` → seedStage 3 (Apprentice III)
- otherwise → seedStage 0 (unlearned; goes through a lesson first)
- `bunproKnown` kanji → seedStage 7 (Master), still calibration-checked.

**Calibration:** a card's first-ever review is a calibration round (both meaning and reading-in-context tasks). Pass both → confirm at seedStage with the corresponding interval. Fail either → demote to stage 1 and enqueue a lesson. After calibration, normal SRS rules apply. Surface calibration as its own framed activity ("Placement: 92 kanji to verify") — it's a feature, not a quiz ambush.

**Lesson/unlock ordering** (the "level" replacement): rank unlearned kanji by `(support desc, avgWordSrs desc, freqRank asc)`. Lessons unlock in batches of 5 from the top of this ranking; user-adjustable batch size and daily lesson cap (default 10). The 442 single-anchor-word kanji naturally sink to the bottom — correct behavior.

## SRS engine (own storage, WaniKani-classic intervals)

Stages and intervals: 1→4h, 2→8h, 3→1d, 4→2d, 5→1w, 6→2w, 7→1mo, 8→4mo, 9→Burned (retired, resurrectable). Correct: +1 stage. Incorrect: `newStage = max(1, stage - (stage ≥ 5 ? 2 : 1))`. A card's review is correct only if **all its tasks** in that session are correct (WaniKani semantics). Timestamps in UTC, due = `nextReviewAt <= now`, review queue shuffled, meaning/reading tasks for the same kanji interleaved but both required in-session.

## Card tasks (this is where Bunpro data makes it better than WaniKani)

1. **Meaning** — show kanji alone → type meaning in English. Accept any KANJIDIC2 meaning + user synonyms; fuzzy match (small Levenshtein tolerance like WK).
2. **Reading in context** — show one anchor word with the target kanji highlighted and *no furigana* → type the reading of the whole word in kana (use `wanakana` for romaji→kana IME-style input). Rotate anchor words across reviews so 食 gets tested via 食べる one day and 定食 another — on/kun coverage emerges naturally from his own vocab.
3. **Reading contrast** (stage ≥ 5 only): show two anchor words with different readings of the same kanji (e.g. 強い / 勉強) → answer both. Only generated when the kanji actually has ≥2 distinct `readingInWord` values among anchors.

After answering, the reveal panel shows: all anchor words with readings + meanings + each word's Bunpro SRS group ("you know this word at Master"), on/kun lists, and which Bunpro words you'll now read more easily. That reveal is the product's emotional payoff — invest in it.

## App requirements

- **Stack:** Next.js (App Router) + Payload CMS 3 (Mongo) in one app — Oscar's standard stack; Payload admin doubles as a free data browser for Vocab/Kanji/Cards. Tailwind. Deployed via Docker on Coolify (provide Dockerfile + sensible health check). Single user; protect with Payload auth (one admin user).
- **Sync:** idempotent job (cron daily + manual button): pull all 5 levels × Vocab, upsert Vocab, rebuild anchors via JmdictFurigana (lazy Bunpro-detail patch for misses), refresh `user_furigana`, recompute derived stats, log a SyncRun. New words appearing on Bunpro automatically strengthen existing kanji and surface new ones. Words leaving Bunpro: keep the anchor, flag stale.
- **Screens:** Dashboard (due count, lessons available, calibration remaining, review forecast bar chart, stage distribution, recently burned); Lessons (batch of 5: kanji, meanings, readings, anchor words, then immediate quiz); Reviews (keyboard-first, instant feedback, session summary with misses); Kanji browser (search/filter by stage, JLPT, support; detail page = card + anchors + review history); Settings (lesson batch size, daily cap, treat bunproKnown as pre-learned y/n, sync controls, token status).
- **Tone/visuals:** dark-first, fast, keyboard-driven. No gamification debt — streaks and XP are out of scope for v1.
- Keep the seeding constants (K thresholds, intervals, batch sizes) in one config file — they will be tuned after a week of real use.

## Milestones (each independently shippable)

1. **M1 — Data spine:** Payload collections, KANJIDIC2/JmdictFurigana importers, Bunpro client (auth, throttle, politeness), full sync job, seed from fixtures, derived stats. Acceptance: sync runs clean against live API; `kanji_cards.json`-equivalent reproducible from DB; the string/int join gotcha covered by a test.
2. **M2 — Study loop:** seeding + calibration flow, SRS engine, lessons, reviews with wanakana input, reveal panel. Acceptance: can complete a calibration session and a normal review session end-to-end; SRS transitions unit-tested.
3. **M3 — Dashboard & browser:** forecast, stage distribution, kanji browser/detail, settings. 
4. **M4 — Deploy:** Dockerfile, Coolify config, env docs, daily cron, backup note for Mongo.

## Out of scope for v1 (do not build)

Writing anything to Bunpro; grammar-point ingestion; radicals/mnemonics content; mobile app (web must be responsive though); multi-user; FSRS (classic intervals first, FSRS is a v2 experiment); audio.

## Risks to disclose in README

Unofficial experimental API that can change or break without notice; the app must fail soft (study continues from local DB when sync fails, dashboard shows last successful sync). Token is a full-account credential: env-only, never logged, never committed.
