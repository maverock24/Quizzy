/**
 * Pure status events derived from card-game rule states.
 *
 * Each diff function compares two rule states and returns the one observable
 * event between them, or `null` when `prev === next` or nothing observable
 * changed. The module imports rule states as types only: it loads no React, no
 * components and no assets, mutates no argument and never throws for a missing
 * array.
 */

import type { Card, Suit } from './cardDeck';
import type { DokoState } from './doppelkopfRules';
import type { MauMauState } from './mauMauRules';
import type { RommeState } from './rommeRules';
import type { SkatState } from './skatRules';

export type CardEvent =
  | { kind: 'bid'; seat: number; value: number }
  | { kind: 'pass'; seat: number }
  | { kind: 'ramsch' }
  | { kind: 'declare'; seat: number; contract: 'suit' | 'grand' | 'null' }
  | { kind: 'discard'; seat: number }
  | { kind: 'play'; seat: number; card: Card }
  | { kind: 'trick'; seat: number; points: number }
  | {
      kind: 'announce';
      announcement: 're' | 'kontra' | 'no90' | 'no60' | 'no30' | 'schwarz';
    }
  | { kind: 'leads'; seat: number }
  | { kind: 'draw'; seat: number }
  | { kind: 'meld'; seat: number; count: number }
  | { kind: 'layoff'; seat: number; count: number }
  | { kind: 'discardCard'; seat: number; card: Card }
  | { kind: 'wish'; seat: number; suit: Suit }
  | { kind: 'drawTwo'; seat: number }
  | { kind: 'skip'; seat: number }
  | { kind: 'mau'; seat: number }
  | { kind: 'penalty'; seat: number };

const ANNOUNCEMENT_KEYS: readonly (
  | 're'
  | 'kontra'
  | 'no90'
  | 'no60'
  | 'no30'
  | 'schwarz'
)[] = ['re', 'kontra', 'no90', 'no60', 'no30', 'schwarz'];

function lastOf<T>(items: readonly T[] | undefined): T | null {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }
  return items[items.length - 1] ?? null;
}

/** The last completed trick's winner seat and points, or null for none. */
export function trickResultFor(
  tricks: readonly { winner: number; points: number }[],
): { winnerSeat: number; points: number } | null {
  const last = lastOf(tricks);
  if (last === null) {
    return null;
  }
  return { winnerSeat: last.winner, points: last.points };
}

function listLength(items: readonly unknown[] | undefined): number {
  return Array.isArray(items) ? items.length : 0;
}

/** Skat: bidding, the Ramsch end, declaration, discard, play and tricks. */
export function eventForSkat(
  prev: SkatState,
  next: SkatState,
): CardEvent | null {
  if (prev === next || !prev || !next) {
    return null;
  }
  if (
    prev.phase === 'bidding' &&
    next.phase === 'play' &&
    next.contract !== null &&
    next.contract.kind === 'ramsch'
  ) {
    return { kind: 'ramsch' };
  }
  if (prev.bid && next.bid) {
    if (next.bid.value > prev.bid.value) {
      return { kind: 'bid', seat: prev.bid.turn, value: next.bid.value };
    }
    if (listLength(next.bid.passed) > listLength(prev.bid.passed)) {
      return { kind: 'pass', seat: prev.bid.turn };
    }
  }
  if (
    prev.phase === 'discard' &&
    prev.contract === null &&
    next.contract !== null &&
    next.contract.kind !== 'ramsch'
  ) {
    return {
      kind: 'declare',
      seat: next.declarer ?? prev.declarer ?? prev.leader,
      contract: next.contract.kind,
    };
  }
  if (
    prev.phase === 'discard' &&
    next.phase === 'play' &&
    next.contract !== null &&
    next.contract.kind !== 'ramsch' &&
    next.contract.hand === false
  ) {
    const declarer = next.declarer ?? prev.declarer;
    if (declarer !== null) {
      const before = prev.hands?.[declarer]?.length ?? 0;
      const after = next.hands?.[declarer]?.length ?? 0;
      if (before > 10 && after === 10) {
        return { kind: 'discard', seat: declarer };
      }
    }
  }
  const trick = lastOf(next.tricks);
  if (listLength(next.tricks) > listLength(prev.tricks) && trick !== null) {
    return { kind: 'trick', seat: trick.winner, points: trick.points };
  }
  const played = lastOf(next.trick);
  if (listLength(next.trick) > listLength(prev.trick) && played !== null) {
    return { kind: 'play', seat: played.seat, card: played.card };
  }
  return null;
}

/** Doppelkopf: announcements, the lead after the announcement phase, play and tricks. */
export function eventForDoppelkopf(
  prev: DokoState,
  next: DokoState,
): CardEvent | null {
  if (prev === next || !prev || !next) {
    return null;
  }
  if (prev.announcements && next.announcements) {
    for (const key of ANNOUNCEMENT_KEYS) {
      if (prev.announcements[key] !== next.announcements[key]) {
        return { kind: 'announce', announcement: key };
      }
    }
  }
  if (
    prev.phase === 'announce' &&
    next.phase === 'play' &&
    typeof next.leader === 'number'
  ) {
    return { kind: 'leads', seat: next.leader };
  }
  const trick = lastOf(next.tricks);
  if (listLength(next.tricks) > listLength(prev.tricks) && trick !== null) {
    return { kind: 'trick', seat: trick.winner, points: trick.points };
  }
  const played = lastOf(next.trick);
  if (listLength(next.trick) > listLength(prev.trick) && played !== null) {
    return { kind: 'play', seat: played.seat, card: played.card };
  }
  return null;
}

function totalMeldCards(
  melds: readonly { cards: readonly Card[] }[] | undefined,
): number {
  if (!Array.isArray(melds)) {
    return 0;
  }
  let total = 0;
  for (const meld of melds) {
    if (meld && Array.isArray(meld.cards)) {
      total += meld.cards.length;
    }
  }
  return total;
}

/** Rommé: draw, new meld, layoff, discard and tricks are not tricks here. */
export function eventForRomme(
  prev: RommeState,
  next: RommeState,
): CardEvent | null {
  if (prev === next || !prev || !next) {
    return null;
  }
  const seat = prev.turn;
  if (prev.phase === 'draw' && next.phase === 'play') {
    const before = prev.hands?.[seat]?.length ?? 0;
    const after = next.hands?.[seat]?.length ?? 0;
    if (after === before + 1) {
      return { kind: 'draw', seat };
    }
  }
  const beforeMelds = Array.isArray(prev.melds) ? prev.melds : [];
  const afterMelds = Array.isArray(next.melds) ? next.melds : [];
  if (afterMelds.length > beforeMelds.length) {
    const fresh = afterMelds[afterMelds.length - 1];
    const count = fresh && Array.isArray(fresh.cards) ? fresh.cards.length : 0;
    return { kind: 'meld', seat, count };
  }
  if (afterMelds.length === beforeMelds.length && afterMelds.length > 0) {
    const before = totalMeldCards(beforeMelds);
    const after = totalMeldCards(afterMelds);
    if (after > before) {
      return { kind: 'layoff', seat, count: after - before };
    }
  }
  const beforeDiscards = Array.isArray(prev.discards) ? prev.discards : [];
  const afterDiscards = Array.isArray(next.discards) ? next.discards : [];
  if (afterDiscards.length > beforeDiscards.length) {
    const card = afterDiscards[afterDiscards.length - 1];
    if (card) {
      return { kind: 'discardCard', seat, card };
    }
  }
  return null;
}

function handSize(state: MauMauState, seat: number): number {
  const hand =
    state && Array.isArray(state.hands) ? state.hands[seat] : undefined;
  return Array.isArray(hand) ? hand.length : 0;
}

function topDiscard(state: MauMauState): Card | null {
  if (!state || !Array.isArray(state.discard)) {
    return null;
  }
  return lastOf(state.discard);
}

/** Mau-Mau: plays and their effects, wishes, draws, Mau calls and penalties. */
export function eventForMauMau(
  prev: MauMauState,
  next: MauMauState,
): CardEvent | null {
  if (prev === next || !prev || !next) {
    return null;
  }
  const seat = prev.turn;
  const beforeTop = topDiscard(prev);
  const afterTop = topDiscard(next);
  const discardChanged =
    afterTop !== null &&
    (beforeTop === null ||
      beforeTop.id !== afterTop.id ||
      beforeTop.face !== afterTop.face);

  if (discardChanged && afterTop !== null) {
    const beforeWish = prev.wish ?? null;
    const afterWish = next.wish ?? null;
    if (beforeWish === null && afterWish !== null) {
      return { kind: 'wish', seat, suit: afterWish };
    }
    const seatCount =
      Array.isArray(prev.hands) && prev.hands.length > 0
        ? prev.hands.length
        : 3;
    for (let other = 0; other < seatCount; other += 1) {
      if (
        other !== seat &&
        handSize(next, other) === handSize(prev, other) + 2
      ) {
        return { kind: 'drawTwo', seat };
      }
    }
    const skippedSeat = (seat + 1) % seatCount;
    const afterSkip = (seat + 2) % seatCount;
    if (
      next.phase !== 'finished' &&
      typeof next.turn === 'number' &&
      next.turn !== skippedSeat &&
      next.turn === afterSkip
    ) {
      return { kind: 'skip', seat };
    }
    const afterPlay = handSize(prev, seat) - 1;
    if (handSize(next, seat) === afterPlay + 2) {
      return { kind: 'penalty', seat };
    }
    return { kind: 'play', seat, card: afterTop };
  }

  if (handSize(next, seat) === handSize(prev, seat) + 1) {
    return { kind: 'draw', seat };
  }
  const beforeMau =
    Array.isArray(prev.mauCalled) && prev.mauCalled[seat] === true;
  const afterMau =
    Array.isArray(next.mauCalled) && next.mauCalled[seat] === true;
  if (!beforeMau && afterMau) {
    return { kind: 'mau', seat };
  }
  return null;
}
