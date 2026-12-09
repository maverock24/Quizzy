# Review

Effort `review-upgrade` in `/home/maverock24/gitrepos/Quizzy`. Base `5798df6`, final working tree `4295e86` on
`master`. Gate run by the stage owner as maverock24 on node 24.

## Gate

`npm run check` from a clean tree: typecheck silent, eslint silent, `Test Suites: 46 passed, 46 total`,
`Tests: 831 passed, 831 total`, `Snapshots: 1 passed`. Playwright, which the gate does not cover:
`npx playwright test e2e/confidence.spec.ts` → `4 passed (1.1m)`.

## Commits

| Commit | Subject |
| --- | --- |
| `1fc90db` | test(question): give the typed input and its submit button stable handles |
| `cabedf5` | feat(srs): carry Again, Hard and Good as grades 2, 3 and 5 |
| `f2b9dca` | feat(warmup): ask how hard the recall was, and record Again without asking |
| `4180345` | test(srs): prove the probe anchor admits a Hard answer |
| `fa726f7` | feat(srs): store a confidence rating on the review it belongs to |
| `9c9f6d0` | feat(question): ask the user instead of scoring a wording difference wrong |
| `ad5a559` | feat(quiz): one tap of confidence after a miss, and a Sure miss opens the why |
| `d18a18f` | fix(quiz): close the review's confidence and advance findings |
| `d1a2f47` | fix(question): freeze the answer the self-check confirms |
| `d514aac` | test(e2e): prove the confidence row, its two outcomes, and the warmup's gate |
| `4295e86` | test(e2e): give the panel's Next a handle and prove it advances |

## The ticket's definition of done

| DoD line | Verdict | Evidence |
| --- | --- | --- |
| Grades reach the scheduler as 2, 3 and 5, a test per grade, no call site sends a boolean | met | `components/learning/SRSManager.ts:35-41`, `services/quizFlowAnswer.ts:29-38`, cases in `components/learning/__tests__/srsManager.test.js` and `services/__tests__/quizFlowAnswer.test.js` |
| Typed recall judged by `judgeAnswer`, never a fourth comparison, non-typeable falls back to the self-check | met | `services/answerMode.ts:64`, `components/Question.tsx:788-840`; `judgeAnswer` byte-identical |
| Confidence stored, survives the migration, opens the explanation for a confident miss | met | `components/types.ts:91-92,108`, `components/learning/SRSManager.ts:697-731`, `services/reviewConfidence.ts:21-38` |
| Probe anchoring holds, plus a Hard case | met | gate unchanged at `components/learning/SRSManager.ts:575`; cases at `components/learning/__tests__/srsManager.test.js:734,769` |
| `npm run check` green as maverock24, one commit on master | met with a note | gate green; the DoD sentence was amended to eleven commits, one per slice plus two fixes and two specs, each carrying `QRSPI: review-upgrade` |

## Findings and their disposition

Three adversarial reviews: `review-spec.md` (spec axis, against ticket and tree), `review-correct.md` (bugs),
`review-mutation.md` (mutation sweep).

### Fixed

| # | Severity | Finding | Fix |
| --- | --- | --- | --- |
| 1 | MAJOR | A typed self-check kept the field editable, so editing it to the stored answer and tapping "No, I was wrong" scored a correct and recorded Good | captured the confirmed string: `components/Question.tsx:336,788,837` (`d1a2f47`) |
| 2 | MAJOR | `confidence` survived a round that ended on the clock, so the next round's first miss opened the panel unasked | cleared on round entry: `app/(tabs)/index.tsx:232-233,448-449` (`d18a18f`) |
| 3 | MINOR | No once-guard on the confidence prompt, so one review could take two ratings | ref guard at `app/(tabs)/index.tsx:314-315` (`d18a18f`) |
| 4 | MINOR | The warmup's answer handler guarded on state only, so two taps in one frame recorded two reviews | synchronous ref guard, `components/learning/SRSDailyWarmup.tsx:116-117` (`d18a18f`) |
| 5 | MINOR | A miss in a timed round waited for a confidence tap the clock could cut off | `showsConfidencePrompt` skips timed rounds, `services/reviewConfidence.ts:32-38` (`d18a18f`) |
| 6 | MINOR | Turning the setting off inside the explanation panel unmounted every way forward (predates this effort) | one advance effect replaces the inline advance, `app/(tabs)/index.tsx:401-433` (`d18a18f`) |
| 7 | MINOR | `doRecordConfidence` could save `v: 1` with a confidence on a stale legacy row | writes `v: 2`, `components/learning/SRSManager.ts:701-705` (`d1a2f47`) |
| 8 | MINOR | The `ask` step's `grades` payload was dead while the warmup hardcoded the same two buttons | buttons render from the payload, `components/learning/SRSDailyWarmup.tsx:78,342,348` (`d18a18f`) |
| 9 | MINOR | `review_grade_again` sat in three locale files and was rendered nowhere | deleted (`d18a18f`) |
| 10 | MINOR | The warmup's Next read a ref during render, so it worked only because a state set accompanied it | reads `recordedGrade` instead (`d18a18f`) |

### Accepted, not fixed

| # | Severity | Finding | Why it stands |
| --- | --- | --- | --- |
| 11 | MINOR | The mutation sweep showed the quiz screen's advance and the warmup's Next gate were pinned only by source scans | closed instead of accepted: `e2e/confidence.spec.ts` now fails on each of the four mutations the sweep used (cases 1 to 4), and the panel's own Next got a `testID` for the same reason |
| 12 | MINOR | The advance effect runs after the commit, so the reviewing phase can render one empty frame before it moves | cost of the fix for finding 6; it also existed for misses before, and no renderer can pin a frame |
| 13 | MINOR | The implementation record in `plan.md` said a later review "holds" the last miss's confidence; it drops the field | sentence corrected in `plan.md` section 13 |

## Mutations

Sixteen mutations across the changed behaviours: 14 caught, 2 escaped at the time of the sweep, both because the
two screens have no React renderer. Four further mutations of the behaviours those escapes pointed at are now
caught by the browser spec. Table in `review-mutation.md`; every mutation left the tree byte-identical, verified
by `sha256sum`.

## Cost

`node ~/github/pi-qrspi/scripts/harness-cost.mjs --repo <abs> --slug review-upgrade`, stage labels `heuristic`
(joined by prompt prefix, so two children landed in `other`).

| Stage | children | turns | total tokens | cacheRead share | cost |
| --- | --- | --- | --- | --- | --- |
| research | 4 | 143 | 6760852 | 96.8% | $0.167 |
| plan | 1 | 42 | 2730743 | 96.2% | $0.089 |
| implement | 7 | 252 | 7062461 | 96.6% | $0.191 |
| fix | 2 | 85 | 3305559 | 96.8% | $0.086 |
| review | 1 | 46 | 3453450 | 97.4% | $0.077 |
| other | 2 | 82 | 5445169 | 97.6% | $0.116 |

Parent: 81 turns, 5870279 tokens, cacheRead share 98.0%. Children: 650 turns, 28758234 tokens, cacheRead share
96.9%. The `other` row is the spec reviewer and the mutation reviewer, whose descriptions did not start with a
stage word.
