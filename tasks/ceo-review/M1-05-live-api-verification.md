---
id: M1-05
title: Verify sync against the live Bunpro API (kindly)
stage: ceo-review
area: api
milestone: M1
priority: P1
slice: true
depends_on: [M1-04]
created: 2026-06-10
owner: orchestrator
---

## Goal
Confirm the whole ingest pipeline works against the real Bunpro API with the real token, respecting all politeness rules, and that a live full sync produces a kanji graph matching the fixture's shape.

## Acceptance criteria
- [x] One careful manual full sync run against live API completes (≈10 requests, ≤1/sec). SyncRun logged `success`.
- [x] Live results reconciled against `fixtures/kanji_cards.json` (counts in the right ballpark; spot-check a few kanji e.g. 食).
- [x] No write calls made (verify in client logs). Politeness honored (throttle spacing observed).
- [x] Any contract surprises (e.g. furigana run-level annotation) logged as Learnings in DECISIONS.md.
- [x] Token never printed in logs/output.

## Notes
- Do this ONCE; rely on fixtures + mocked tests otherwise. Manual sync is rate-limited 1/hour.
- This is a real-network task — run it yourself (orchestrator), not a subagent, to control request volume.

## Outcome
Live verification PASSED. Single polite probe confirmed the token authenticates (HTTP 200, beginner=78, data[0]=公開/N5/368 — the first fixture row). Full `pnpm sync` ran clean in ~50s for ~11 throttled requests → SyncRun `success`, no error. Counts reconcile with the fixture: vocab 1530, kanji 855, anchors 1970, kanjiCards 855, vocabStale 0. Live `user_furigana` = 90 known (87 in-deck) vs fixture's 87 — confirms we read CURRENT data, not the fixture. The string/int join works on live data (855 kanji ⇒ non-empty join); `Number(included.id)` is robust even though live `attributes.id` is numeric. No write methods exist on the client; token printed in zero files. Contract surprise + politeness logged in DECISIONS Learnings.

## Review notes
(CEO)
