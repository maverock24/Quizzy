/**
 * The delayed recall probe: when a card comes back for a retention check, and
 * what a probe answer records.
 *
 * Every function takes `now` as an argument rather than reading the clock, so a
 * boundary can be tested one millisecond either side of it. Nothing here writes
 * `nextReviewDate`, `interval`, `easeFactor`, `repetitions` or `grade`: the
 * probe observes retention, and the SRS scheduler stays the only thing that
 * decides when a card is reviewed (D4). A user who never opens the check simply
 * leaves a card overdue; that is a lapse of attention, not evidence about
 * memory, so there is no expiry and no penalty.
 *
 * A probe is a gap since the last time the user saw the answer, not since the
 * card was first learned. Reviewing a card re-exposes it, so an answer given
 * minutes after a review measures the review rather than the memory; the delay
 * is therefore counted from whichever came last, the exposure or the probe
 * result.
 *
 * A card written before this feature carries no probe fields at all. It is not
 * stale, it is a card whose first correct answer predates the probe; it becomes
 * probe-eligible on its next correct review answer. Back-filling from
 * `repetitions > 0` was rejected because the first correct answer has no
 * timestamp in the old record, so the anchor would be invented.
 */
import { SRSProbeResult, SRSQuestionData } from '../components/types';

/** The first probe, and every retry after a miss. */
export const PROBE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The second probe, counted from the first probe's answer. */
export const PROBE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * A card missed every week for a year would otherwise grow the stored blob
 * without limit, and the oldest rows are the least useful ones.
 */
const MAX_PROBE_RESULTS = 10;

export type SRSProbeFields = Pick<
  SRSQuestionData,
  'firstCorrectAt' | 'probeDueAt' | 'probeStage' | 'probeResults'
>;

/**
 * True while a probe is pending and its date has arrived.
 *
 * `null` means both probes are answered, and an absent key means the card was
 * never anchored, so both read as not due. Only a number is compared, which is
 * why `probeDueAt` can be stored as `null` rather than deleted.
 */
export function isProbeDue(record: SRSQuestionData, now: number): boolean {
  return typeof record.probeDueAt === 'number' && record.probeDueAt <= now;
}

/**
 * Anchor the first probe a week out.
 *
 * Idempotent on `firstCorrectAt`, so the anchor is the first correct answer and
 * never moves again; how far the pending probe then sits is decided by
 * `anchorProbeToLastReview`, not by this function.
 */
export function scheduleFirstProbe(
  record: SRSQuestionData,
  now: number,
): SRSQuestionData {
  if (record.firstCorrectAt !== undefined) {
    return record;
  }
  return {
    ...record,
    firstCorrectAt: now,
    probeDueAt: now + PROBE_WEEK_MS,
    probeStage: 1,
  };
}

/**
 * Push a pending probe so it is never closer than a week to the last exposure.
 *
 * Called after every review, because answering a review shows the user the
 * answer: a probe due in the same session would be answered from what is still
 * on screen. The date only ever moves later, so the 30-day wait set by a
 * recalled probe stays 30 days and a review cannot shorten it; a finished check
 * (`probeDueAt: null`) and a card with no probe are returned untouched.
 */
export function anchorProbeToLastReview(
  record: SRSQuestionData,
  now: number,
): SRSQuestionData {
  if (typeof record.probeDueAt !== 'number') {
    return record;
  }
  const earliestAfterReview = now + PROBE_WEEK_MS;
  if (record.probeDueAt >= earliestAfterReview) {
    return record;
  }
  return { ...record, probeDueAt: earliestAfterReview };
}

/**
 * A copy of `record` without one key.
 *
 * The finished state has to lose the stage key rather than hold `undefined`: a
 * card whose second probe passed has no pending stage, and a rest-destructure
 * would be read by eslint as an unused variable.
 */
const omitKey = (
  record: SRSQuestionData,
  key: keyof SRSQuestionData,
): SRSQuestionData => {
  const copy = { ...record };
  delete copy[key];
  return copy;
};

/**
 * Record one probe answer and schedule what follows.
 *
 * A correct first probe moves to the 30-day one; a correct second probe ends
 * the schedule. A wrong answer is recorded and comes back in a week on the same
 * stage, because a miss is the measurement rather than a reason to demote the
 * card: stage 2 has no escalation, so a 30-day probe can be retried weekly
 * until it passes.
 */
export function answerProbe(
  record: SRSQuestionData,
  correct: boolean,
  now: number,
): SRSQuestionData {
  const stage: 1 | 2 = record.probeStage === 2 ? 2 : 1;
  const answered: SRSProbeResult = { stage, correct, answeredAt: now };
  // A stored blob can be hand-edited or synced from an older build, so the key
  // is not trusted to hold a list: a spread of anything else either throws and
  // loses the answer or shreds a string into fake results.
  const previous = Array.isArray(record.probeResults)
    ? record.probeResults
    : [];
  const probeResults = [...previous, answered].slice(-MAX_PROBE_RESULTS);

  if (!correct) {
    return { ...record, probeDueAt: now + PROBE_WEEK_MS, probeResults };
  }
  if (stage === 1) {
    return {
      ...record,
      probeStage: 2,
      probeDueAt: now + PROBE_MONTH_MS,
      probeResults,
    };
  }
  return omitKey({ ...record, probeDueAt: null, probeResults }, 'probeStage');
}

/**
 * The probe fields `record` actually carries, spreadable into a record built
 * field by field.
 *
 * An absent key stays absent rather than arriving as `undefined`: a bare card
 * has never been anchored, and `calculateNextReview` spreads this result, so a
 * key holding `undefined` would put a probe field on every card in the app and
 * make "has a probe" unreadable.
 */
export function probeFields(record: SRSQuestionData): SRSProbeFields {
  const fields: SRSProbeFields = {};
  if (record.firstCorrectAt !== undefined) {
    fields.firstCorrectAt = record.firstCorrectAt;
  }
  if (record.probeDueAt !== undefined) {
    fields.probeDueAt = record.probeDueAt;
  }
  if (record.probeStage !== undefined) {
    fields.probeStage = record.probeStage;
  }
  if (record.probeResults !== undefined) {
    fields.probeResults = record.probeResults;
  }
  return fields;
}
