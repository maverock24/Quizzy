/**
 * The memory board's rules: what may be flipped, what a pair is, and when the
 * board is done.
 *
 * Pure and total like the rest of `services/games/`. An index outside the deck,
 * a leftover flip or a negative card count is refused by returning `false`
 * rather than by throwing, because the caller is a screen on a child's device.
 *
 * The deck is only ever read for `pairId`, so both word-memory decks and the
 * animal-photo deck are boards to these rules.
 */

/** What the rules need from a card: the pair it belongs to, and nothing else. */
type BoardCard = { pairId: string };

/**
 * True when the tile at `index` may be turned face up: it has to exist, it must
 * not be matched already, it must not be face up already, and there must not
 * already be a pair waiting to turn back over.
 */
export function canFlip(
  cards: readonly BoardCard[],
  flipped: number[],
  matched: number[],
  index: number,
): boolean {
  if (index < 0 || index >= cards.length) {
    return false;
  }
  if (matched.includes(index)) {
    return false;
  }
  if (flipped.includes(index)) {
    return false;
  }
  if (flipped.length >= 2) {
    return false;
  }
  return true;
}

/**
 * True when two face-up tiles are the pair. The same index twice is never a
 * match: that is one tile tapped twice, or a finished pair replayed, and either
 * way it is not two cards.
 */
export function isMatch(
  cards: readonly BoardCard[],
  first: number,
  second: number,
): boolean {
  if (first === second) {
    return false;
  }
  const one = cards[first];
  const other = cards[second];
  if (one === undefined || other === undefined) {
    return false;
  }
  return one.pairId === other.pairId;
}

/** True when every card of the board has been matched, and only then. */
export function isBoardSolved(matched: number[], cardCount: number): boolean {
  if (!Number.isFinite(cardCount) || cardCount <= 0) {
    return false;
  }
  const onBoard = matched.filter((index) => index >= 0 && index < cardCount);
  return new Set(onBoard).size >= cardCount;
}
