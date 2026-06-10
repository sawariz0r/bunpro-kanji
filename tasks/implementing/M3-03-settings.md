---
id: M3-03
title: Settings (batch size, cap, bunproKnown toggle, sync, token status)
stage: implementing
area: frontend
milestone: M3
priority: P2
slice: false
depends_on: [M1-04]
created: 2026-06-10
owner: subagent-m3
---

## Goal
Settings screen for the tunables that should be user-facing, plus sync controls + token status.

## Acceptance criteria
- [ ] Lesson batch size + daily cap editable (persisted, feed the config-backed defaults).
- [ ] "Treat bunproKnown as pre-learned" toggle (y/n).
- [ ] Sync controls: "Sync now" (rate-limited 1/hour) + last sync status.
- [ ] Token status indicator (present/valid — never display the token value).

## Notes
- [SPEC §8 M3](../../docs/SPEC.md). Persist overrides without scattering magic numbers (config stays the default source).

## Outcome
## Review notes
(CEO)
