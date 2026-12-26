/**
 * Mau-Mau on the French 32-card deck (7 to Ace) for one child and two bots.
 * Pure like the rest of `services/games/`: no React, no components, no SVG
 * imports, no I/O, nothing throws, and nothing writes its input. A move that
 * is not legal is refused by returning the state reference it was given, so a
 * caller can compare and skip the re-render. `botMove` is deterministic and
 * consumes no random source; the only randomness is the seeded shuffle in
 * `dealMauMau`, which defaults to the app source in `services/random.ts`.
 *
 * House rules (D8 plus plan reading 6):
 * - Deck: the 32 cards from `cardDeck` in canonical RANKS x SUITS order,
 *   filtered to 7 8 9 10 J Q K A. Five cards to each of three seats (0 is the
 *   child), then the next card is flipped onto the discard as the opening
 *   card. While that top card is a 7, 8 or J and the talon still has a card,
 *   the special top is buried at the bottom of the talon and the next card is
 *   flipped, so the hand opens on a plain card whenever one exists.
 * - Play: on the active suit or on the rank of the top card. The active suit
 *   is a Bube's wish while one is open, otherwise the suit of the top card.
 *   Playing a Bube stores the wished suit; with no wish given the suit the
 *   actor holds most of wins, ties by SUITS order C, S, H, D. Playing any
 *   other card clears the wish.
 * - Draw: a seat with no legal play draws exactly one card and the draw ends
 *   its turn; a drawn card is never played in the same turn. When the talon is
 *   empty, the discard minus its top card is turned over and moved under the
 *   talon in reverse order, so the card just beneath the top is drawn first
 *   and the top discard stays in play. `applyMove` uses no random source here
 *   or anywhere.
 * - Specials: an 8 skips the next seat; a 7 makes the next seat draw two and
 *   skips it, with no stacking of sevens; a Bube opens a wish and the turn
 *   advances; any other card advances the turn.
 * - Mau: the button says Mau when a seat is down to its second-to-last card
 *   (hand length 2) and only on its own turn. A seat that plays down to one
 *   card without having called Mau draws two as a penalty, unless neither the
 *   talon nor the recyclable discard has a card left. The call is consumed by
 *   that seat's next play.
 * - Win: the first seat to empty its hand wins the round and the round ends.
 *   `roundPoints(state, seat)` is the number of cards left in the other two
 *   hands when `seat` has won, and zero otherwise.
 */

import { random as appRandom } from '../random';
import {
  SUITS,
  dealCards,
  fullDeck,
  rankOf,
  shuffleCards,
  suitOf,
} from './cardDeck';
import type { Card, Rank, Suit } from './cardDeck';

export type MauMauSeat = 0 | 1 | 2;
export const MAU_MAU_SEATS = 3;
export const HAND_SIZE = 5;
export const MAU_MAU_RANKS: readonly Rank[] = [
  'A',
  'K',
  'Q',
  'J',
  '10',
  '9',
  '8',
  '7',
];

/** Two cards: a 7's penalty, a missed Mau and a bot's wish are all two. */
const DRAW_COUNT = 2;

/** Opening cards that are buried until a plain card shows. */
const BURIED_OPENERS: readonly Rank[] = ['7', '8', 'J'];

export interface MauMauState {
  hands: Card[][];
  talon: Card[];
  discard: Card[];
  turn: MauMauSeat;
  wish: Suit | null;
  mauCalled: boolean[];
  phase: 'play' | 'finished';
  winner: MauMauSeat | null;
}

export type MauMauMove =
  | { type: 'play'; cardId: string; wish?: Suit }
  | { type: 'draw' }
  | { type: 'mau' };

/** The 32 cards from 7 to Ace in canonical RANKS x SUITS order. */
export function mauMauDeck(): Card[] {
  return fullDeck().filter((card) => {
    const rank = rankOf(card.face);
    return rank !== null && MAU_MAU_RANKS.includes(rank);
  });
}

export function dealMauMau(source: () => number = appRandom): MauMauState {
  const shuffled = shuffleCards(mauMauDeck(), source);
  const { hands, rest } = dealCards(shuffled, [
    HAND_SIZE,
    HAND_SIZE,
    HAND_SIZE,
  ]);
  const talon = [...rest];
  const discard: Card[] = [];
  const opening = talon.shift();
  if (opening) {
    discard.push(opening);
  }
  // Bury a 7, 8 or J until a plain card shows, or the talon runs out.
  for (let flip = 0; flip < rest.length && talon.length > 0; flip += 1) {
    const top = discard[discard.length - 1];
    const rank = rankOf(top.face);
    if (rank === null || !BURIED_OPENERS.includes(rank)) {
      break;
    }
    const buried = discard.pop();
    if (buried) {
      talon.push(buried);
    }
    const next = talon.shift();
    if (next) {
      discard.push(next);
    }
  }
  return {
    hands: hands.map((hand) => [...hand]),
    talon,
    discard,
    turn: 0,
    wish: null,
    mauCalled: [false, false, false],
    phase: 'play',
    winner: null,
  };
}

export function topCard(state: MauMauState): Card {
  return state.discard[state.discard.length - 1];
}

export function activeSuit(state: MauMauState): Suit | null {
  return state.wish ?? suitOf(topCard(state).face);
}

export function isPlayable(state: MauMauState, card: Card): boolean {
  const top = topCard(state);
  return (
    suitOf(card.face) === activeSuit(state) ||
    rankOf(card.face) === rankOf(top.face)
  );
}

export function legalPlays(state: MauMauState): Card[] {
  if (state.phase === 'finished') {
    return [];
  }
  return state.hands[state.turn].filter((card) => isPlayable(state, card));
}

function nextSeat(seat: MauMauSeat, step: number): MauMauSeat {
  return ((seat + step) % MAU_MAU_SEATS) as MauMauSeat;
}

/** The suit held most in a hand, ties by SUITS order C, S, H, D; null if empty. */
function majoritySuit(hand: readonly Card[]): Suit | null {
  let best: Suit | null = null;
  let bestCount = 0;
  for (const suit of SUITS) {
    const count = hand.filter((card) => suitOf(card.face) === suit).length;
    if (count > bestCount) {
      best = suit;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Move the discard minus its top card under an empty talon in reverse order.
 * The top discard stays where it is. Mutates the copies `applyMove` owns.
 */
function refillTalon(talon: Card[], discard: Card[]): void {
  if (talon.length > 0 || discard.length <= 1) {
    return;
  }
  const recycled = discard.slice(0, -1).reverse();
  talon.push(...recycled);
  discard.splice(0, discard.length - 1);
}

function drawOne(talon: Card[], discard: Card[]): Card | undefined {
  refillTalon(talon, discard);
  return talon.shift();
}

function drawMany(talon: Card[], discard: Card[], count: number): Card[] {
  const drawn: Card[] = [];
  for (let i = 0; i < count; i += 1) {
    const card = drawOne(talon, discard);
    if (!card) {
      break;
    }
    drawn.push(card);
  }
  return drawn;
}

export function applyMove(state: MauMauState, move: MauMauMove): MauMauState {
  if (state.phase === 'finished') {
    return state;
  }
  const seat = state.turn;

  if (move.type === 'mau') {
    if (state.mauCalled[seat] || state.hands[seat].length !== 2) {
      return state;
    }
    const mauCalled = [...state.mauCalled];
    mauCalled[seat] = true;
    return { ...state, mauCalled };
  }

  if (move.type === 'draw') {
    if (legalPlays(state).length > 0) {
      return state;
    }
    const hands = state.hands.map((hand) => [...hand]);
    const talon = [...state.talon];
    const discard = [...state.discard];
    const drawn = drawOne(talon, discard);
    if (drawn) {
      hands[seat].push(drawn);
    }
    return {
      ...state,
      hands,
      talon,
      discard,
      turn: nextSeat(seat, 1),
    };
  }

  if (move.type !== 'play') {
    return state;
  }

  const hand = state.hands[seat];
  const index = hand.findIndex((card) => card.id === move.cardId);
  if (index < 0) {
    return state;
  }
  const card = hand[index];
  if (!isPlayable(state, card)) {
    return state;
  }

  const hands = state.hands.map((held) => [...held]);
  hands[seat].splice(index, 1);
  const talon = [...state.talon];
  const discard = [...state.discard, card];
  const rank = rankOf(card.face);
  const wasCalled = state.mauCalled[seat];
  const mauCalled = [...state.mauCalled];
  mauCalled[seat] = false;
  const wish = rank === 'J' ? move.wish ?? majoritySuit(hands[seat]) : null;

  if (hands[seat].length === 0) {
    return {
      ...state,
      hands,
      talon,
      discard,
      wish,
      mauCalled,
      phase: 'finished',
      winner: seat,
    };
  }

  // Down to one card without Mau: draw two, or nothing when no card is left.
  if (hands[seat].length === 1 && !wasCalled) {
    hands[seat].push(...drawMany(talon, discard, DRAW_COUNT));
  }

  let turn = nextSeat(seat, 1);
  if (rank === '8') {
    turn = nextSeat(seat, 2);
  } else if (rank === '7') {
    const victim = nextSeat(seat, 1);
    hands[victim].push(...drawMany(talon, discard, DRAW_COUNT));
    turn = nextSeat(seat, 2);
  }

  return {
    ...state,
    hands,
    talon,
    discard,
    wish,
    mauCalled,
    turn,
  };
}

/** 8 outranks 7 outranks J outranks a plain card when the bot picks a play. */
function rankOrder(rank: Rank | null): number {
  if (rank === '8') {
    return 0;
  }
  if (rank === '7') {
    return 1;
  }
  if (rank === 'J') {
    return 2;
  }
  return 3;
}

function playOrder(state: MauMauState, card: Card): number {
  const suitMatch = suitOf(card.face) === activeSuit(state) ? 0 : 1;
  return suitMatch * 4 + rankOrder(rankOf(card.face));
}

/**
 * The bot's move, or `null` when it is not that seat's turn or the round is
 * over. It calls Mau first at two cards, then plays the best legal card: a
 * suit match before a rank-only match, then 8 before 7 before J before a plain
 * card, then the lowest card id, wishing the majority suit for a J. With no
 * legal play it draws. No random source is consumed.
 */
export function botMove(
  state: MauMauState,
  seat: MauMauSeat,
): MauMauMove | null {
  if (state.phase === 'finished' || state.turn !== seat) {
    return null;
  }
  if (state.hands[seat].length === 2 && !state.mauCalled[seat]) {
    return { type: 'mau' };
  }
  const plays = state.hands[seat].filter((card) => isPlayable(state, card));
  if (plays.length === 0) {
    return { type: 'draw' };
  }

  let best = plays[0];
  for (const card of plays) {
    const order = playOrder(state, card);
    const bestOrder = playOrder(state, best);
    if (order < bestOrder || (order === bestOrder && card.id < best.id)) {
      best = card;
    }
  }

  if (rankOf(best.face) !== 'J') {
    return { type: 'play', cardId: best.id };
  }
  const rest = state.hands[seat].filter((card) => card.id !== best.id);
  const wish = majoritySuit(rest);
  return wish
    ? { type: 'play', cardId: best.id, wish }
    : { type: 'play', cardId: best.id };
}

/**
 * The winner's round score: the cards left in the other two hands when `seat`
 * has emptied its own, and zero when another seat won or the round is open.
 */
export function roundPoints(state: MauMauState, seat: MauMauSeat): number {
  if (state.winner !== seat) {
    return 0;
  }
  return state.hands.reduce(
    (total, hand, index) => (index === seat ? total : total + hand.length),
    0,
  );
}
