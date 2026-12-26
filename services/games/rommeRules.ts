/**
 * Pure Rommé rules for one deal with 2 to 4 seats: the 110-card deck and
 * deal, draw/meld/lay off/discard turn flow, the 40-point first meld, sets
 * and runs with jokers, going out, D12 round scoring and a deterministic
 * heuristic bot. No React, no components, no SVG imports, no state mutation
 * and no thrown errors: an illegal move returns the same state object it was
 * given.
 *
 * Rules (D12, research R3, plan reading 3):
 * - Deck and deal: rommeDeck() (110 cards) shuffled with shuffleCards and
 *   the app's random source. 13 cards per seat, the dealer one extra (14).
 *   The hands are cut seat by seat in seat order (13 consecutive cards each
 *   from the shuffled deck), then the dealer's extra card, the rest is the
 *   talon. Vorhand = (dealer + 1) % seatCount starts, phase 'draw'. The
 *   dealer's extra card is their first draw, so a seat holding 14 cards at
 *   the start of its turn plays straight from phase 'play' without drawing.
 * - Card values: 2 to 10 = rank, J/Q/K = 10, A = 11, joker = 20. A joker in
 *   a first meld counts the value of the card it replaces.
 * - Melds: a set is 3 or 4 cards of one rank in different suits; a run is 3
 *   or more consecutive cards of one suit (Ace high everywhere, Ace low only
 *   in A-2-3; K-A-2 is refused). A joker substitutes any card; at least two
 *   natural cards are required, so one natural plus two jokers is refused,
 *   while a 4+ run may contain two consecutive jokers. When a joker could be
 *   placed in more than one spot, meldValue takes the highest valued legal
 *   placement (the player chooses the joker's role).
 * - First meld: the player's first meld must be a valid meld worth at least
 *   40 points (meldValue). After the first meld laying off on any meld is
 *   legal, including in the same turn; a layoff extends a set of three to
 *   four cards with the missing suit (or a joker), or extends a run at
 *   either end by the next consecutive card (or a joker). Laying a card into
 *   the middle of a run whose gap is held by a joker is not an end extension
 *   and is refused. Joker exchange is not in this variant (D12).
 * - Turn: phase 'draw' draws the top talon card into the hand and moves to
 *   'play'; 'play' takes any number of meld and layoff moves, then exactly
 *   one discard moves the turn on and the next seat starts in 'play' when it
 *   holds 14 cards, otherwise in 'draw'. Going out is emptying the hand by a
 *   meld, a layoff or the discard itself (the discard may be the last card);
 *   it ends the round at once with that seat as winner. A draw attempted
 *   with an empty talon ends the round with no winner.
 * - Scoring (scoreRound, D12): each loser loses the sum of remaining hand
 *   card values (joker 20), the winner gains the sum of all losses; a
 *   hand-rommé (the opening player goes out on the opening turn, before any
 *   other seat has acted and before anyone melded) doubles every value; if
 *   the talon runs out first every player loses their hand value and there
 *   is no winner.
 *   `losses[seat]` is the points that seat loses: losers hold their positive
 *   loss, the winner holds 0, and the winner's gain is the sum of the other
 *   entries. `humanPenalty` is 0 when the human (seat 0) goes out and seat
 *   0's loss otherwise.
 * - `firstTurnMelded` records whether a meld or layoff was laid during the
 *   opening turn (before the first discard). The hand-rommé double itself is
 *   decided from the go-out: the winner is Vorhand, at most the opening
 *   discard exists, and `firstTurnMelded` is false, so a Vorhand who melds
 *   before going out on turn one is not doubled.
 *
 * Bot policy (botMove, deterministic, ties broken by card id ascending):
 * - Draws whenever the phase is 'draw'.
 * - Before its first meld: if any valid meld worth at least 40 points exists
 *   in the hand, lays the best one: highest meldValue, then more cards, then
 *   the lexicographically smallest sorted id list.
 * - Once melded: if any card fits an existing meld (legalLayoffs), lays off
 *   the highest cardValue card, ties by id ascending then lowest meld index.
 * - Otherwise discards: never a card that would fit an existing meld while a
 *   non-fitting card exists, prefers a non-joker while any exists, and among
 *   those picks the highest cardValue, ties by id ascending.
 */

import { random as appRandom } from '../random';
import { isJoker, rankOf, rommeDeck, shuffleCards, suitOf } from './cardDeck';
import type { Card, Rank, Suit } from './cardDeck';

export type RommeSeat = 0 | 1 | 2 | 3;
export interface Meld {
  kind: 'set' | 'run';
  owner: RommeSeat;
  cards: readonly Card[];
}
export interface RommeState {
  seatCount: 2 | 3 | 4;
  dealer: RommeSeat;
  hands: readonly (readonly Card[])[];
  talon: readonly Card[];
  melds: readonly Meld[];
  turn: RommeSeat;
  phase: 'draw' | 'play' | 'scored';
  hasMelded: readonly boolean[];
  winner: RommeSeat | null;
  /** True once a meld or layoff was laid before the first discard. */
  firstTurnMelded: boolean;
  discards: readonly Card[];
}
export type RommeMove =
  | { kind: 'draw' }
  | { kind: 'meld'; cards: readonly Card[] }
  | { kind: 'layoff'; card: Card; meld: number }
  | { kind: 'discard'; card: Card };

/** High-run order: 2..10 as themselves, J 11, Q 12, K 13, A 14. */
const HIGH_ORDER: Record<Rank, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

interface Natural {
  card: Card;
  rank: Rank;
  suit: Suit;
}

interface Placement {
  kind: 'high' | 'low';
  start: number;
  end: number;
}

function asSeatIn(value: number, count: number): RommeSeat {
  const n = Number.isFinite(value) ? Math.floor(value) : 0;
  return (((n % count) + count) % count) as RommeSeat;
}

function isSeatIn(state: RommeState, seat: unknown): seat is RommeSeat {
  return (
    typeof seat === 'number' &&
    Number.isInteger(seat) &&
    seat >= 0 &&
    seat < state.seatCount
  );
}

function vorhandOf(dealer: RommeSeat, count: number): RommeSeat {
  return asSeatIn(dealer + 1, count);
}

/** Point value of a rank (card value, not run position): A 11, face 10. */
function rankPoints(rank: Rank): number {
  if (rank === 'A') {
    return 11;
  }
  if (rank === 'K' || rank === 'Q' || rank === 'J') {
    return 10;
  }
  return Number(rank);
}

/** Value of a high-run position: J/Q/K 10, A 11, 2..10 as themselves. */
function orderPoints(value: number): number {
  if (value === 14) {
    return 11;
  }
  if (value >= 11) {
    return 10;
  }
  return value;
}

/** A 11, face 10, joker 20, otherwise the numeric rank. */
export function cardValue(card: Card): number {
  if (!card || typeof card.face !== 'string') {
    return 0;
  }
  if (isJoker(card.face)) {
    return 20;
  }
  const rank = rankOf(card.face);
  return rank === null ? 0 : rankPoints(rank);
}

function naturalsOf(
  cards: readonly Card[],
): { naturals: Natural[]; jokers: number } | null {
  if (!Array.isArray(cards)) {
    return null;
  }
  const naturals: Natural[] = [];
  let jokers = 0;
  for (const card of cards) {
    if (!card || typeof card.face !== 'string') {
      return null;
    }
    if (isJoker(card.face)) {
      jokers += 1;
      continue;
    }
    const rank = rankOf(card.face);
    const suit = suitOf(card.face);
    if (rank === null || suit === null) {
      return null;
    }
    naturals.push({ card, rank, suit });
  }
  return { naturals, jokers };
}

function isSetShape(naturals: readonly Natural[], n: number): boolean {
  if (n < 3 || n > 4 || naturals.length < 2) {
    return false;
  }
  const rank = naturals[0].rank;
  const suits = new Set<Suit>();
  for (const nat of naturals) {
    if (nat.rank !== rank) {
      return false;
    }
    if (suits.has(nat.suit)) {
      return false;
    }
    suits.add(nat.suit);
  }
  return suits.size === naturals.length;
}

/**
 * Every legal high or low placement of a run's naturals in a sequence of
 * length n. Jokers fill whatever positions the naturals do not occupy.
 */
function runPlacements(naturals: readonly Natural[], n: number): Placement[] {
  if (naturals.length < 2 || n < 3 || n > 13) {
    return [];
  }
  const suit = naturals[0].suit;
  const values: number[] = [];
  let lowOk = true;
  for (const nat of naturals) {
    if (nat.suit !== suit) {
      return [];
    }
    const value = HIGH_ORDER[nat.rank];
    if (values.includes(value)) {
      return [];
    }
    values.push(value);
    if (nat.rank !== 'A' && nat.rank !== '2' && nat.rank !== '3') {
      lowOk = false;
    }
  }
  const placements: Placement[] = [];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  if (hi - lo + 1 <= n) {
    const sMin = Math.max(2, hi - n + 1);
    const sMax = Math.min(lo, 14 - n + 1);
    for (let start = sMin; start <= sMax; start += 1) {
      placements.push({ kind: 'high', start, end: start + n - 1 });
    }
  }
  if (n === 3 && lowOk && naturals.length <= 3) {
    placements.push({ kind: 'low', start: 1, end: 3 });
  }
  return placements;
}

function isSetMeld(cards: readonly Card[]): boolean {
  const parts = naturalsOf(cards);
  if (parts === null) {
    return false;
  }
  return isSetShape(parts.naturals, cards.length);
}

/** True for a legal set (3-4 same rank, distinct suits) or run. */
export function isValidMeld(cards: readonly Card[]): boolean {
  if (!Array.isArray(cards)) {
    return false;
  }
  const n = cards.length;
  if (n < 3 || n > 13) {
    return false;
  }
  const parts = naturalsOf(cards);
  if (parts === null) {
    return false;
  }
  const { naturals } = parts;
  if (naturals.length < 2) {
    return false;
  }
  if (isSetShape(naturals, n)) {
    return true;
  }
  return runPlacements(naturals, n).length > 0;
}

/**
 * Point total of a meld with each joker counting the value of the card it
 * replaces. Invalid melds return 0. When several joker placements are legal,
 * the highest valued one is returned.
 */
export function meldValue(cards: readonly Card[]): number {
  if (!isValidMeld(cards)) {
    return 0;
  }
  const parts = naturalsOf(cards);
  if (parts === null) {
    return 0;
  }
  const n = cards.length;
  if (isSetShape(parts.naturals, n)) {
    return n * rankPoints(parts.naturals[0].rank);
  }
  let best = 0;
  for (const placement of runPlacements(parts.naturals, n)) {
    let total = 0;
    if (placement.kind === 'low') {
      total = rankPoints('A') + rankPoints('2') + rankPoints('3');
    } else {
      for (let value = placement.start; value <= placement.end; value += 1) {
        total += orderPoints(value);
      }
    }
    if (total > best) {
      best = total;
    }
  }
  return best;
}

function meldKindOf(cards: readonly Card[]): 'set' | 'run' {
  return isSetMeld(cards) ? 'set' : 'run';
}

function canLayoffOnSet(card: Card, meld: Meld): boolean {
  if (meld.cards.length !== 3) {
    return false;
  }
  const parts = naturalsOf(meld.cards);
  if (parts === null || parts.naturals.length < 2) {
    return false;
  }
  const rank = parts.naturals[0].rank;
  if (isJoker(card.face)) {
    return true;
  }
  const cardRank = rankOf(card.face);
  const cardSuit = suitOf(card.face);
  if (cardRank === null || cardSuit === null || cardRank !== rank) {
    return false;
  }
  return !parts.naturals.some((nat) => nat.suit === cardSuit);
}

function canLayoffOnRun(card: Card, meld: Meld): boolean {
  const parts = naturalsOf(meld.cards);
  if (parts === null || parts.naturals.length < 2) {
    return false;
  }
  const n = meld.cards.length;
  if (n + 1 > 13) {
    return false;
  }
  const placements = runPlacements(parts.naturals, n).filter(
    (placement) => placement.kind === 'high',
  );
  if (placements.length === 0) {
    return false;
  }
  if (isJoker(card.face)) {
    return placements.some(
      (placement) => placement.start > 2 || placement.end < 14,
    );
  }
  const cardRank = rankOf(card.face);
  const cardSuit = suitOf(card.face);
  if (
    cardRank === null ||
    cardSuit === null ||
    cardSuit !== parts.naturals[0].suit
  ) {
    return false;
  }
  const value = HIGH_ORDER[cardRank];
  return placements.some(
    (placement) =>
      (value === placement.start - 1 && placement.start - 1 >= 2) ||
      (value === placement.end + 1 && placement.end + 1 <= 14),
  );
}

function canLayoffOn(card: Card, meld: Meld): boolean {
  return meld.kind === 'set'
    ? canLayoffOnSet(card, meld)
    : canLayoffOnRun(card, meld);
}

/** Legal layoff moves for `seat` now, pairings of hand card and meld index. */
export function legalLayoffs(
  state: RommeState,
  seat: RommeSeat,
): { card: Card; meld: number }[] {
  if (!isSeatIn(state, seat)) {
    return [];
  }
  if (state.phase !== 'play' || state.turn !== seat) {
    return [];
  }
  if (state.hasMelded[seat] !== true) {
    return [];
  }
  const hand = state.hands[seat] ?? [];
  const out: { card: Card; meld: number }[] = [];
  for (let index = 0; index < state.melds.length; index += 1) {
    const meld = state.melds[index];
    for (const card of hand) {
      if (canLayoffOn(card, meld)) {
        out.push({ card, meld: index });
      }
    }
  }
  return out;
}

/** A fresh round: 13 cards per seat, dealer 14, Vorhand to draw. */
export function dealRomme(
  seatCount: 2 | 3 | 4,
  dealer: RommeSeat,
  random: () => number = appRandom,
): RommeState {
  const count: 2 | 3 | 4 =
    seatCount === 2 || seatCount === 3 || seatCount === 4 ? seatCount : 4;
  const safeDealer = asSeatIn(dealer, count);
  const shuffled = shuffleCards(rommeDeck(), random);
  const hands: Card[][] = [];
  let cursor = 0;
  for (let seat = 0; seat < count; seat += 1) {
    hands.push(shuffled.slice(cursor, cursor + 13));
    cursor += 13;
  }
  hands[safeDealer] = [...hands[safeDealer], shuffled[cursor]];
  cursor += 1;
  return {
    seatCount: count,
    dealer: safeDealer,
    hands,
    talon: shuffled.slice(cursor),
    melds: [],
    turn: vorhandOf(safeDealer, count),
    phase: 'draw',
    hasMelded: Array.from({ length: count }, () => false),
    winner: null,
    firstTurnMelded: false,
    discards: [],
  };
}

/** Remove picked cards by id from a hand, or null when one is not held. */
function withoutCards(
  hand: readonly Card[],
  picks: readonly Card[],
): Card[] | null {
  const remaining = [...hand];
  for (const pick of picks) {
    if (!pick || typeof pick.id !== 'string') {
      return null;
    }
    const index = remaining.findIndex(
      (card) => card.id === pick.id && card.face === pick.face,
    );
    if (index < 0) {
      return null;
    }
    remaining.splice(index, 1);
  }
  return remaining;
}

function replacedHand(
  hands: readonly (readonly Card[])[],
  seat: RommeSeat,
  hand: readonly Card[],
): Card[][] {
  return hands.map((existing, index) =>
    index === seat ? [...hand] : [...existing],
  );
}

/**
 * The state after one legal move, or `state` itself for an illegal one:
 * wrong seat or phase, an invalid meld, a first meld under 40 points, a
 * layoff before the first meld or not matching a legal pairing, or a card
 * that is not held.
 */
export function applyMove(
  state: RommeState,
  seat: RommeSeat,
  move: RommeMove,
): RommeState {
  if (state === null || typeof state !== 'object') {
    return state;
  }
  if (!isSeatIn(state, seat) || state.turn !== seat) {
    return state;
  }
  if (move === null || typeof move !== 'object') {
    return state;
  }
  if (state.phase === 'scored') {
    return state;
  }

  if (move.kind === 'draw') {
    if (state.phase !== 'draw') {
      return state;
    }
    if (state.talon.length === 0) {
      return { ...state, phase: 'scored', winner: null };
    }
    const drawn = state.talon[0];
    const hand = [...(state.hands[seat] ?? []), drawn];
    return {
      ...state,
      hands: replacedHand(state.hands, seat, hand),
      talon: state.talon.slice(1),
      phase: 'play',
    };
  }

  if (state.phase !== 'play') {
    return state;
  }

  if (move.kind === 'meld') {
    const picks = move.cards;
    if (!Array.isArray(picks) || picks.length < 3) {
      return state;
    }
    if (!isValidMeld(picks)) {
      return state;
    }
    const first = state.hasMelded[seat] !== true;
    if (first && meldValue(picks) < 40) {
      return state;
    }
    const remaining = withoutCards(state.hands[seat] ?? [], picks);
    if (remaining === null) {
      return state;
    }
    const meld: Meld = {
      kind: meldKindOf(picks),
      owner: seat,
      cards: [...picks],
    };
    const melds = [...state.melds, meld];
    const hasMelded = state.hasMelded.map((value, index) =>
      index === seat ? true : value,
    );
    const firstTurnMelded =
      state.firstTurnMelded || state.discards.length === 0;
    const next: RommeState = {
      ...state,
      hands: replacedHand(state.hands, seat, remaining),
      melds,
      hasMelded,
      firstTurnMelded,
    };
    if (remaining.length === 0) {
      return { ...next, phase: 'scored', winner: seat };
    }
    return next;
  }

  if (move.kind === 'layoff') {
    const card = move.card;
    if (state.hasMelded[seat] !== true || !card) {
      return state;
    }
    const meldIndex = move.meld;
    if (
      !Number.isInteger(meldIndex) ||
      meldIndex < 0 ||
      meldIndex >= state.melds.length
    ) {
      return state;
    }
    const fits = legalLayoffs(state, seat).some(
      (entry) =>
        entry.meld === meldIndex &&
        entry.card.id === card.id &&
        entry.card.face === card.face,
    );
    if (!fits) {
      return state;
    }
    const remaining = withoutCards(state.hands[seat] ?? [], [card]);
    if (remaining === null) {
      return state;
    }
    const melds = state.melds.map((meld, index) =>
      index === meldIndex ? { ...meld, cards: [...meld.cards, card] } : meld,
    );
    const firstTurnMelded =
      state.firstTurnMelded || state.discards.length === 0;
    const next: RommeState = {
      ...state,
      hands: replacedHand(state.hands, seat, remaining),
      melds,
      firstTurnMelded,
    };
    if (remaining.length === 0) {
      return { ...next, phase: 'scored', winner: seat };
    }
    return next;
  }

  if (move.kind === 'discard') {
    const card = move.card;
    if (!card) {
      return state;
    }
    const remaining = withoutCards(state.hands[seat] ?? [], [card]);
    if (remaining === null) {
      return state;
    }
    const hands = replacedHand(state.hands, seat, remaining);
    const discards = [...state.discards, card];
    if (remaining.length === 0) {
      return {
        ...state,
        hands,
        discards,
        phase: 'scored',
        winner: seat,
      };
    }
    const nextSeat = asSeatIn(seat + 1, state.seatCount);
    const nextHand = hands[nextSeat] ?? [];
    return {
      ...state,
      hands,
      discards,
      turn: nextSeat,
      phase: nextHand.length === 14 ? 'play' : 'draw',
    };
  }

  return state;
}

/**
 * D12 scoring. `losses[seat]` is what that seat loses (losers hold their
 * positive loss, the winner 0; the winner's gain is the sum of the others).
 * A hand-rommé doubles every loser's value. With an empty talon and no
 * winner, every seat loses its hand value and `winner` is null.
 */
export function scoreRound(state: RommeState): {
  winner: RommeSeat | null;
  losses: readonly number[];
  humanPenalty: number;
} {
  const count = state.seatCount;
  const handValues: number[] = [];
  for (let seat = 0; seat < count; seat += 1) {
    const hand = state.hands[seat] ?? [];
    handValues.push(hand.reduce((sum, card) => sum + cardValue(card), 0));
  }
  const winner = state.winner;
  if (winner === null || winner === undefined) {
    const losses = handValues.slice();
    return { winner: null, losses, humanPenalty: losses[0] ?? 0 };
  }
  const vorhand = vorhandOf(state.dealer, count);
  const handRomme =
    winner === vorhand &&
    state.discards.length <= 1 &&
    state.firstTurnMelded !== true;
  const multiplier = handRomme ? 2 : 1;
  const losses = handValues.map((value, seat) =>
    seat === winner ? 0 : value * multiplier,
  );
  const humanPenalty = winner === 0 ? 0 : losses[0] ?? 0;
  return { winner, losses, humanPenalty };
}

/** Best legal first meld of at least 40 points, or null. */
function bestFirstMeld(hand: readonly Card[]): Card[] | null {
  const n = hand.length;
  if (n < 3 || n > 20) {
    return null;
  }
  interface Candidate {
    cards: Card[];
    value: number;
    key: string;
  }
  let best: Candidate | null = null;
  const limit = 1 << n;
  for (let mask = 1; mask < limit; mask += 1) {
    let bits = 0;
    for (let i = 0; i < n; i += 1) {
      if (mask & (1 << i)) {
        bits += 1;
      }
    }
    if (bits < 3 || bits > 13) {
      continue;
    }
    const cards: Card[] = [];
    for (let i = 0; i < n; i += 1) {
      if (mask & (1 << i)) {
        cards.push(hand[i]);
      }
    }
    if (!isValidMeld(cards)) {
      continue;
    }
    const value = meldValue(cards);
    if (value < 40) {
      continue;
    }
    const key = cards
      .map((card) => card.id)
      .sort()
      .join(',');
    if (
      best === null ||
      value > best.value ||
      (value === best.value && cards.length > best.cards.length) ||
      (value === best.value &&
        cards.length === best.cards.length &&
        key < best.key)
    ) {
      best = { cards, value, key };
    }
  }
  return best === null ? null : best.cards;
}

/**
 * Card to discard: the highest-value card that fits no existing meld while a
 * non-fitting card exists, preferring non-jokers while any exists, ties by
 * id ascending.
 */
function pickDiscard(state: RommeState, seat: RommeSeat): Card | null {
  const hand = state.hands[seat] ?? [];
  if (hand.length === 0) {
    return null;
  }
  const fits = (card: Card): boolean =>
    state.melds.some((meld) => canLayoffOn(card, meld));
  const nonFitting = hand.filter((card) => !fits(card));
  const pool = nonFitting.length > 0 ? nonFitting : [...hand];
  const nonJokers = pool.filter((card) => !isJoker(card.face));
  const source = nonJokers.length > 0 ? nonJokers : pool;
  const sorted = [...source].sort((left, right) => {
    const byValue = cardValue(right) - cardValue(left);
    if (byValue !== 0) {
      return byValue;
    }
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });
  return sorted[0] ?? null;
}

/** The documented deterministic bot policy, or null when it may not act. */
export function botMove(state: RommeState, seat: RommeSeat): RommeMove | null {
  if (state === null || typeof state !== 'object') {
    return null;
  }
  if (!isSeatIn(state, seat) || state.turn !== seat) {
    return null;
  }
  if (state.phase === 'scored') {
    return null;
  }
  if (state.phase === 'draw') {
    return { kind: 'draw' };
  }
  const hand = state.hands[seat] ?? [];
  if (hand.length === 0) {
    return null;
  }
  if (state.hasMelded[seat] !== true) {
    const first = bestFirstMeld(hand);
    if (first !== null) {
      return { kind: 'meld', cards: first };
    }
  }
  const layoffs = legalLayoffs(state, seat);
  if (layoffs.length > 0) {
    const sorted = [...layoffs].sort((left, right) => {
      const byValue = cardValue(right.card) - cardValue(left.card);
      if (byValue !== 0) {
        return byValue;
      }
      if (left.card.id !== right.card.id) {
        return left.card.id < right.card.id ? -1 : 1;
      }
      return left.meld - right.meld;
    });
    const best = sorted[0];
    return { kind: 'layoff', card: best.card, meld: best.meld };
  }
  const discard = pickDiscard(state, seat);
  return discard === null ? null : { kind: 'discard', card: discard };
}
