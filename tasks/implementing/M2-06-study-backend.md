---
id: M2-06
title: Study backend — queues, answer-check, apply, reveal (server actions)
stage: ceo-review
area: api
milestone: M2
priority: P0
slice: false
depends_on: [M2-01, M1-04]
created: 2026-06-10
owner: subagent-study-backend
---

## Goal
The server-side study layer behind reviews/calibration/lessons, implementing the [docs/STUDY.md](../../docs/STUDY.md) contract: build queues, check answers (pure, client-importable), apply results (SRS + calibration + lessons) with logs, and build reveal payloads.

## Acceptance criteria
- [x] `src/lib/study/check.ts` — PURE, client-safe: `checkMeaning(answer, meanings, synonyms)` (normalize + Levenshtein via `MEANING_MATCH.allowedDistance`), `checkReading(answer, acceptableReadings)` (kana compare). Unit-tested.
- [x] `src/lib/study/queue.ts` — `buildReviewQueue`, `buildCalibrationQueue`, `buildLessonBatch` per contract (Payload local API; resolve whole-word readings via JmdictFurigana; anchor rotation for reading task).
- [x] `src/lib/study/apply.ts` — `applySession` handles calibration vs review vs lesson transitions (uses `src/lib/srs`), writes `reviewLogs`, updates `kanjiCards`, returns `SessionSummary`.
- [x] `src/lib/study/reveal.ts` — `buildReveal(cardId)` → AnchorViews + on/kun.
- [x] Server actions in `src/app/(frontend)/study/actions.ts` exposing the above to the client.
- [x] Tests against the seeded dev DB (Mongo :27018): calibration queue ≈ 268, lesson batch respects size/ranking, applySession moves a card and logs. Whole suite stays green.

## Notes
- Contract: [docs/STUDY.md](../../docs/STUDY.md). Config: `MEANING_MATCH`, `READING_CONTRAST`, `CALIBRATION`, `LESSONS`.
- `check.ts` must NOT import `payload`/`fs` (client-importable).
- Don't build UI here (separate tasks). Don't touch `.env`.

## Outcome
Study layer under `src/lib/study/` (`check.ts` pure/client-safe, `types.ts` contract shapes, `labels.ts`, `queue.ts`, `apply.ts`, `reveal.ts`, barrel) + `'use server'` actions in `src/app/(frontend)/study/actions.ts` (`getReviewQueue/getCalibrationQueue/getLessonBatch/submitSession/getReveal`). Against the seeded DB: calibration queue=268 (267 with reading task, 1 meaning-only graceful degrade), lesson batch=5 ranked support-desc (内 交 関 付 数). Anchor rotation by `(day + hash(cardId)) % eligibleAnchors`; whole-word readings via JmdictFurigana→Vocab.kana fallback; contrast task only at stage≥5 with ≥2 distinct readings. apply: calibration pass→seedStage / fail→stage1; review→engine; lesson→stage1+unlock; one reviewLog per task. 19 new tests (15 pure check + 4 int using a throwaway card, seeded deck untouched). Suite 96 green; typecheck/lint clean. Two deviations flagged + STUDY.md updated (lib takes payload arg; lesson mode is contextual).

## Review notes
(CEO)
