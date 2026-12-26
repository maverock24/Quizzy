/**
 * The pure card deck model shared by Skat, Rommé and Doppelkopf: card
 * identity, the 52-card and 110-card decks, a seeded shuffle and a
 * non-mutating deal. No React, no components, no SVG imports.
 */

import { random as appRandom } from '../random';

export type Suit = 'C' | 'S' | 'H' | 'D';
export type Rank =
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | '10'
  | '9'
  | '8'
  | '7'
  | '6'
  | '5'
  | '4'
  | '3'
  | '2';
/** Matches the art file stem: 'AS', '10H'. */
export type FaceId = `${Rank}${Suit}`;
export type JokerId = '1J' | '2J';
export type CardFace = FaceId | JokerId;
export type CardBackId = '1B' | '2B';

export interface Card {
  /** Unique in a deck: the face for copy 0, `${face}#2` and `#3` for later copies. */
  id: string;
  face: CardFace;
  copy: number;
}

export const SUITS: readonly Suit[] = ['C', 'S', 'H', 'D'];

export const RANKS: readonly Rank[] = [
  'A',
  'K',
  'Q',
  'J',
  '10',
  '9',
  '8',
  '7',
  '6',
  '5',
  '4',
  '3',
  '2',
];

const JOKER_FACES: readonly JokerId[] = ['1J', '2J'];

/** Copy 0 keeps the bare face, later copies carry a `#n` suffix (n = copy + 1). */
function cardOf(face: CardFace, copy: number): Card {
  return {
    id: copy === 0 ? face : `${face}#${copy + 1}`,
    face,
    copy,
  };
}

export function isJoker(face: CardFace): boolean {
  return face === '1J' || face === '2J';
}

export function suitOf(face: CardFace): Suit | null {
  if (isJoker(face)) {
    return null;
  }
  const suit = face.slice(-1) as Suit;
  return SUITS.includes(suit) ? suit : null;
}

export function rankOf(face: CardFace): Rank | null {
  if (isJoker(face)) {
    return null;
  }
  const rank = face.slice(0, -1) as Rank;
  return RANKS.includes(rank) ? rank : null;
}

/** 52 cards in canonical order: RANKS outer, SUITS inner (Clubs first). */
export function fullDeck(): Card[] {
  const cards: Card[] = [];
  for (const rank of RANKS) {
    for (const suit of SUITS) {
      cards.push(cardOf(`${rank}${suit}`, 0));
    }
  }
  return cards;
}

/**
 * 110 cards: two 52-card decks (copy 0 and 1 for every face, ids `AS` and
 * `AS#2`) plus six jokers: 1J copies 0..2 with ids `1J`, `1J#2`, `1J#3`, and
 * 2J copies 0..2 with ids `2J`, `2J#2`, `2J#3`.
 */
export function rommeDeck(): Card[] {
  const cards: Card[] = [];
  for (let copy = 0; copy < 2; copy += 1) {
    for (const card of fullDeck()) {
      cards.push(cardOf(card.face, copy));
    }
  }
  for (const joker of JOKER_FACES) {
    for (let copy = 0; copy < 3; copy += 1) {
      cards.push(cardOf(joker, copy));
    }
  }
  return cards;
}

/**
 * Fisher-Yates over a copy, drawn forwards with the index clamped into the
 * array (the `memoryDeck` guard): a source that answers exactly 1 cannot read
 * past the end, and one that never moves (`() => 0`) leaves the order intact.
 */
export function shuffleCards<T extends Card>(
  cards: readonly T[],
  random: () => number = appRandom,
): T[] {
  const copy = [...cards];
  for (let i = 0; i < copy.length - 1; i += 1) {
    const drawn = i + Math.floor(random() * (copy.length - i));
    const j = Math.min(Math.max(drawn, i), copy.length - 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Split a deck into hands in order. Never mutates and never throws: a count
 * that runs past the deck gets what is left, and later hands get `[]`.
 */
export function dealCards(
  cards: readonly Card[],
  counts: readonly number[],
): { hands: Card[][]; rest: Card[] } {
  const hands: Card[][] = [];
  let cursor = 0;
  for (const count of counts) {
    const size = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
    hands.push(cards.slice(cursor, cursor + size));
    cursor += size;
  }
  return { hands, rest: cards.slice(cursor) };
}
