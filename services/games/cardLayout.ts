/**
 * Pure geometry for the card table: card width, overlap step, fan angle,
 * selection lift, the centre trick card width, and the viewport-scaled hand
 * and peek sizing. Every size comes from the measured width a caller passes;
 * the only literal card sizes are the named constants below, and nothing here
 * mutates an argument.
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

/** Phone hand card widths stay inside this floor and ceiling, in pixels. */
export const HAND_CARD_MIN = 64;
export const HAND_CARD_MAX = 92;

/** Fraction of the available width one hand card aims to take. */
export const HAND_WIDTH_RATIO = 0.2;

/** Fraction of a hand card hidden under the next one, about one third. */
export const HAND_OVERLAP = 1 / 3;

/** Narrowest visible strip of a covered hand card, as a fraction of its width. */
export const HAND_MIN_STRIP_RATIO = 0.6;

/** Vertical gap between the two hand rows, in pixels. */
export const HAND_ROW_GAP = 4;

/** Height reserved for the table before the hand shrinks, in pixels. */
export const HAND_MIN_TABLE_SIDE = 48;

/** Fraction of the available width the enlarged peek card may take. */
export const PEEK_WIDTH_RATIO = 0.78;

/** Height kept free around the enlarged peek card, in pixels. */
export const PEEK_RESERVED_HEIGHT = 160;

export type HandRowPlan = { rows: 1 | 2; perRow: number; step: number };

export type HandGeometry = HandRowPlan & {
  availableWidth: number;
  cardWidth: number;
  cardHeight: number;
  lift: number;
  height: number;
};

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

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

/**
 * Width of one card in the human hand: a fifth of the available width,
 * clamped between the phone floor and ceiling and never wider than the box.
 */
export function handCardWidthFor(availableWidth: number): number {
  const width = finiteOrZero(availableWidth);
  if (width <= 0) {
    return 1;
  }
  const scaled = Math.round(width * HAND_WIDTH_RATIO);
  return Math.min(
    Math.max(scaled, HAND_CARD_MIN),
    HAND_CARD_MAX,
    Math.max(Math.floor(width), 1),
  );
}

/**
 * How many rows a hand of `count` cards needs at `cardWidth` across
 * `availableWidth`, and the horizontal step between cards in each row. One row
 * is used whenever it can keep the minimum visible strip; otherwise the hand
 * splits into two equal rows.
 */
export function handRowsFor(
  cardWidth: number,
  count: number,
  availableWidth: number,
): HandRowPlan {
  const width = Math.max(finiteOrZero(cardWidth), 0);
  const cards = Number.isFinite(count) && count >= 1 ? Math.floor(count) : 1;
  const available = Math.max(finiteOrZero(availableWidth), 0);

  const desiredStep = Math.max(1, Math.floor(width * (1 - HAND_OVERLAP)));
  const minStep = Math.max(1, Math.floor(width * HAND_MIN_STRIP_RATIO));
  const fitStep = (perRow: number): number =>
    perRow <= 1 ? width : Math.floor((available - width) / (perRow - 1));
  const maxPerRow = Math.max(1, Math.floor((available - width) / minStep) + 1);

  if (cards <= maxPerRow) {
    return {
      rows: 1,
      perRow: cards,
      step: cards <= 1 ? width : Math.min(desiredStep, fitStep(cards)),
    };
  }

  const perRow = Math.ceil(cards / 2);
  return {
    rows: 2,
    perRow,
    step: Math.max(1, Math.min(desiredStep, fitStep(perRow))),
  };
}

function geometryAt(
  cardWidth: number,
  count: number,
  availableWidth: number,
): HandGeometry {
  const plan = handRowsFor(cardWidth, count, availableWidth);
  const cardHeight = Math.max(Math.ceil(cardWidth / CARD_ASPECT), 1);
  const lift = liftFor(cardWidth);
  const height =
    plan.rows * cardHeight +
    (plan.rows - 1) * HAND_ROW_GAP +
    lift +
    Math.ceil(cardWidth * 0.12);

  return {
    ...plan,
    availableWidth,
    cardWidth,
    cardHeight,
    lift,
    height,
  };
}

/**
 * Full hand layout for a hand of `count` cards inside `availableWidth` and
 * `availableHeight`. Keeps the viewport-scaled width and at least
 * `HAND_MIN_TABLE_SIDE` for the table when the height allows; otherwise it
 * shrinks the card width until the geometry fits the height budget.
 */
export function handGeometryFor(
  availableWidth: number,
  count: number,
  availableHeight: number,
): HandGeometry {
  const width = Math.max(finiteOrZero(availableWidth), 0);
  const heightBudget = finiteOrZero(availableHeight);
  const cap = handCardWidthFor(width);
  const floorWidth = Math.min(HAND_CARD_MIN, cap);

  for (let candidate = cap; candidate >= floorWidth; candidate -= 1) {
    const geometry = geometryAt(candidate, count, width);
    if (geometry.height <= heightBudget - HAND_MIN_TABLE_SIDE) {
      return geometry;
    }
  }

  const capped = geometryAt(cap, count, width);
  if (capped.height <= heightBudget - 1) {
    return capped;
  }

  let smallest = capped;
  for (let candidate = cap - 1; candidate >= 1; candidate -= 1) {
    const geometry = geometryAt(candidate, count, width);
    smallest = geometry;
    if (geometry.height <= heightBudget - 1) {
      return geometry;
    }
  }

  return smallest;
}

/**
 * Size of the enlarged single-card peek: fitted to the shell width and the
 * height left after `PEEK_RESERVED_HEIGHT`.
 */
export function peekCardSizeFor(
  availableWidth: number,
  availableHeight: number,
): { width: number; height: number } {
  const width = finiteOrZero(availableWidth);
  const height = finiteOrZero(availableHeight);
  const byWidth = Math.floor(width * PEEK_WIDTH_RATIO);
  const byHeight = Math.floor(
    Math.max(height - PEEK_RESERVED_HEIGHT, 1) * CARD_ASPECT,
  );
  const cardWidth = Math.max(1, Math.min(byWidth, byHeight));
  const cardHeight = Math.max(Math.ceil(cardWidth / CARD_ASPECT), 1);
  return { width: cardWidth, height: cardHeight };
}
