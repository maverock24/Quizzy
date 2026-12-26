/**
 * Pure geometry for the card table: card width, overlap step, fan angle,
 * selection lift and the centre trick card width. Every size comes from the
 * measured width a caller passes; nothing here holds a literal card or seat
 * pixel size, and nothing mutates an argument.
 */

/**
 * Measured from the fetched RevK viewBox in S1: `-120 -168 240 336`, so a card
 * is 240 wide by 336 tall. S1 printed `aspect 0.7143` for the deck.
 */
export const CARD_ASPECT = 240 / 336;

/** The gap held between two visible cards in a row, in pixels. */
const HAND_GAP = 6;

/** The furthest a card turns from upright in a fan, in degrees. */
export const MAX_FAN_DEG = 5;

/** How many card slots the centre trick strip is fitted into. */
const TRICK_SLOTS = 7;

/** Width of each visible card in a row across `availableWidth`. */
export function cardWidthFor(
  availableWidth: number,
  visibleCards: number,
): number {
  const width = Number.isFinite(availableWidth) ? availableWidth : 0;
  const count =
    Number.isFinite(visibleCards) && visibleCards >= 1
      ? Math.floor(visibleCards)
      : 1;
  const card = (width - HAND_GAP * (count - 1)) / count;
  return Math.max(Math.floor(card), 1);
}

/**
 * Horizontal step between two consecutive fanned cards so the last card's
 * right edge stays inside `availableWidth`. A single card takes its own width,
 * and a fan never spreads wider than the card itself.
 */
export function overlapStepFor(
  cardWidth: number,
  count: number,
  availableWidth: number,
): number {
  if (!Number.isFinite(cardWidth)) {
    return 0;
  }
  if (!Number.isFinite(count) || count <= 1) {
    return Math.max(cardWidth, 0);
  }
  const width = Number.isFinite(availableWidth) ? availableWidth : 0;
  const span = Math.max(width - cardWidth, 0);
  const step = Math.floor(span / (count - 1));
  return Math.max(Math.min(step, Math.floor(cardWidth)), 0);
}

/**
 * Degrees a card at `index` turns in a `count`-card fan: zero for a single
 * card and symmetric around the middle, capped at ±`MAX_FAN_DEG`.
 */
export function fanAngleFor(index: number, count: number): number {
  if (!Number.isFinite(count) || count <= 1) {
    return 0;
  }
  const angle = ((index + 0.5) / count - 0.5) * 2 * MAX_FAN_DEG;
  return Math.max(Math.min(angle, MAX_FAN_DEG), -MAX_FAN_DEG);
}

/** How far a selected card lifts above the rest of its hand. */
export function liftFor(cardWidth: number): number {
  const width = Number.isFinite(cardWidth) ? cardWidth : 0;
  return Math.max(Math.round(width * 0.12), 2);
}

/**
 * Width of one card in the centre trick and in an opponent's back fan. Fitted
 * into `TRICK_SLOTS` slots, which stays narrower than a five-card hand at
 * every width from 100 px up.
 */
export function trickWidthFor(availableWidth: number): number {
  return cardWidthFor(availableWidth, TRICK_SLOTS);
}
