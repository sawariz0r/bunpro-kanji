---
id: M1-05
title: Verify sync against the live Bunpro API (kindly)
stage: todo
area: api
milestone: M1
priority: P1
slice: true
depends_on: [M1-04]
created: 2026-06-10
owner:
---

## Goal
Confirm the whole ingest pipeline works against the real Bunpro API with the real token, respecting all politeness rules, and that a live full sync produces a kanji graph matching the fixture's shape.

## Acceptance criteria
- [ ] One careful manual full sync run against live API completes (≈10 requests, ≤1/sec). SyncRun logged `success`.
- [ ] Live results reconciled against `fixtures/kanji_cards.json` (counts in the right ballpark; spot-check a few kanji e.g. 食).
- [ ] No write calls made (verify in client logs). Politeness honored (throttle spacing observed).
- [ ] Any contract surprises (e.g. furigana run-level annotation) logged as Learnings in DECISIONS.md.
- [ ] Token never printed in logs/output.

## Notes
- Do this ONCE; rely on fixtures + mocked tests otherwise. Manual sync is rate-limited 1/hour.
- This is a real-network task — run it yourself (orchestrator), not a subagent, to control request volume.

## Outcome
(filled when moving to ceo-review)

## Review notes
(CEO)
