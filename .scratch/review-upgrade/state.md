# review-upgrade

- **Slug**: review-upgrade
- **Stage**: Review (done)
- **Critical**: yes - released to Implement by the owner on 2026-12-09
- **Done**: Phases 0 to 3 and the recall probe shipped. HEAD `5798df6`, tree clean.

## Release

`qrspi_release`: Release to Implement.

## Design answers (2026-12-09)

- Grades: a wrong answer is always Again; a correct answer offers Hard or Good.
- Surface: only the daily warmup offers a grade. The quiz round sends Good or Again automatically.
- Confidence: asked only after a wrong answer, three taps, and a Sure miss opens the explanation even when the
  `showExplanation` setting is off.
- Probe: keep `grade >= 3`; Again anchors no first probe, like today's wrong answer. Add the Hard case.
- Typed recall: keep the existing typed input; add the self-check where `judgeAnswer` cannot settle it.
- Quiz default: one vocabulary, correct 5 and wrong 2, accepted ease drift.

## Ownership

This session runs as root, so every artifact a child writes lands root-owned. Chown to maverock24 after each
stage, and run the gate as maverock24: `sudo -u maverock24 npm run check`.

## Outcome (2026-12-09)

Plan child writes `plan.md`. Then Implement, one child per ready slice, then Review fanned out.
Environment note from 2026-12-08: if the context-mode hook reports `NODE_TOO_OLD`, a stale `pi` alias ran under
node 22. Fix is `exec bash` so `.bashrc:151` re-pins node v24.23.0. Do not reinstall.

Eleven commits to `4295e86`. Gate green: 46 suites, 831 tests. `e2e/confidence.spec.ts` 4 passed. Findings,
dispositions and cost live in `review.md`. `ACTIVE` removed, so no effort owns the branch.
