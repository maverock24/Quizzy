/**
 * Pure Skat rules for one deal against two bots: deck and deal, numeric
 * Reizen, suit, Grand, Null and Hand contracts, follow-suit play, card
 * points, Schneider, Schwarz, overbid settlement, Differenzramsch and a
 * deterministic heuristic bot. No React, no components, no SVG imports, no
 * state mutation and no thrown errors: an illegal move returns the same state
 * object it was given.
 *
 * Rules (D13, research R3 and F3, plan reading 2):
 * - Deck: the 32-card Skat pack, ranks A K Q J 10 9 8 7 of cardDeck in the
 *   canonical RANKS x SUITS order, shuffled with shuffleCards and the app's
 *   random source. Deal 3-3-3, 2 to the skat, 4-4-4, 3-3-3 starting with
 *   forehand = (dealer + 1) % 3: 10 cards each plus a 2-card skat. Forehand
 *   leads trick one; a trick winner leads the next; the dealer rotates by
 *   (dealer + 1) % 3 per round.
 * - Bidding (numeric Reizen): SKAT_BID_VALUES is the sorted unique set of
 *   {9,10,11,12} x 2..24, {24} x 1..24 and the fixed Null values 23, 35, 46
 *   and 59, ascending from 18. Only nextBid(bid.value) may be bid (18 with no
 *   bid open, represented by value 0). Middlehand = (dealer + 2) % 3 speaks
 *   first and play passes clockwise. A pass removes the seat; the last seat
 *   left becomes declarer at the last bid, and three passes end in Ramsch
 *   (contract { kind: 'ramsch' }, declarer null).
 * - Contracts: suit (base D 9, H 10, S 11, C 12), Grand (base 24), Null
 *   (fixed 23, Hand 35), Hand (keeps the original 10 cards; the unseen skat
 *   still scores) and Ramsch. Schneider and Schwarz announcements are legal
 *   only in a Hand game. The declarer declares in phase 'discard'; a non-Hand
 *   declaration picks the 2 skat cards into the hand (12 cards) and a discard
 *   of exactly two cards follows, those two cards becoming the final skat and
 *   counting for the declarer. A Hand declaration starts play at once with
 *   the original 10 cards. The leader (forehand) is unchanged by declaring.
 * - Trumps and play: a suit game has the four jacks (C > S > H > D) then the
 *   trump suit A, 10, K, Q, 9, 8, 7; Grand and Ramsch have only the four
 *   jacks; Null has no trumps and ranks A, K, Q, J, 10, 9, 8, 7. Plain suits
 *   rank A, 10, K, Q, J, 9, 8, 7. The led suit must be followed while held;
 *   trumps are a suit of their own, so a trump lead requires a trump and a
 *   plain-suit lead requires that suit without discarding a trump when it is
 *   held. When void, any card is legal. The highest trump wins a trick,
 *   otherwise the highest card of the led suit.
 * - Card points: J 2, A 11, 10 10, K 4, Q 3, 9/8/7 0; 120 in the pack. The
 *   declarer's card points are their tricks plus the skat cards, in a Hand
 *   game too. A game is won at 61+; Schneider is 90+ for one side (so the
 *   declarer is Schneider at 30 or fewer); Schwarz is taking every trick.
 * - Matadors: the opening run of jacks from J♣, present while present and
 *   absent while absent, until the first switch. A Hand game counts the
 *   declarer's 10 cards; a skat game counts 12 (the 10 played plus the skat).
 * - Game value: base x (matadors + 1 game + Hand + Schneider achieved +
 *   Schneider announced + Schwarz achieved + Schwarz announced). Null is
 *   fixed at 23, or 35 for Hand.
 * - Settlement: a winning declarer scores +value and each defender -value;
 *   a declarer who loses scores -value and each defender +value. An overbid
 *   (bid > game value) is an automatic loss at 2 x the lowest multiple of the
 *   base value that met the bid; each defender scores that double. Null
 *   uses its fixed value as the base for an overbid. A missed Schneider or
 *   Schwarz announcement loses; announced multipliers stay in the value.
 *   Differenzramsch: seat totals are their trick points (the skat stays out
 *   of play); the highest total loses and pays each opponent the difference
 *   between the loser's total and that opponent's total; tied highest
 *   totals are all losers. `declarerPoints` is -1 as a sentinel in Ramsch.
 *
 * Bot policy (botMove, deterministic, no random source; ties broken by card
 * id ascending):
 * - Own game value: evaluate the best suit (most trumps, ties by SUITS
 *   order), Grand and Null on the current 10-card hand. The best suit is
 *   always a candidate; Grand counts when the hand holds at least two jacks;
 *   Null counts when the hand holds no ace and at most one king or ten. Each
 *   candidate uses guaranteed matadors: the with-run from J♣ when the hand
 *   holds J♣, otherwise 1 (missing J♣ guarantees at least against 1 and
 *   picked-up skat cards can only lengthen the run). Non-Hand values only,
 *   no announcements. The highest value wins, ties keep the earlier
 *   candidate in the order best suit, Grand, Null.
 * - Bidding: bid nextBid(bid.value) while it is ≤ the own game value, else
 *   pass. Declaring: declare the planned contract as non-Hand with no
 *   announcements.
 * - Discard: drop the two lowest non-trump cards by card points, never a
 *   jack; if fewer than two non-trumps exist, fill from the lowest-point
 *   non-jack trumps.
 * - Lead: the declarer leads its highest trump when holding four or more
 *   trumps, otherwise its highest plain-suit card; any other leader plays
 *   its highest plain-suit card; with no plain card it leads its highest
 *   trump. Null has no trumps, so that is its highest Null card.
 * - Second seat: the lowest legal card by card points, then weaker trick
 *   strength, then id. A Null declarer instead plays the highest legal card
 *   that does not currently win the trick (the highest card it can lose
 *   with); if every legal card wins, it plays its lowest legal card.
 * - Third seat: win as cheaply as possible (fewest card points, then weaker
 *   strength, then id) when any legal card would currently win; otherwise
 *   play the lowest legal card. Cards are committed only when winning (Skat
 *   has no partners).
 * - Fourth seat: win the trick with the cheapest winning card when it costs
 *   at most 10 card points more than the cheapest legal card; otherwise play
 *   the cheapest legal card.
 * - Ramsch: when leading, dump the highest legal card (most card points,
 *   then stronger, then id); when following, play the highest-point legal
 *   card that does not currently win the trick, or the lowest-point legal
 *   card when every legal card would win.
 */

import { random as appRandom } from '../random';
import { SUITS, fullDeck, rankOf, shuffleCards, suitOf } from './cardDeck';
import type { Card, Rank, Suit } from './cardDeck';

export type SkatSeat = 0 | 1 | 2; // 0 = human
export interface PlayedCard {
  seat: SkatSeat;
  card: Card;
}
export interface Trick {
  cards: PlayedCard[];
  winner: SkatSeat;
  points: number;
}
export type SkatContract =
  | {
      kind: 'suit';
      suit: Suit;
      hand: boolean;
      schneider: boolean;
      schwarz: boolean;
    }
  | {
      kind: 'grand';
      hand: boolean;
      schneider: boolean;
      schwarz: boolean;
    }
  | { kind: 'null'; hand: boolean }
  | { kind: 'ramsch' };
export interface SkatState {
  dealer: SkatSeat; // rotating; forehand = (dealer + 1) % 3
  hands: readonly (readonly Card[])[];
  skat: readonly Card[]; // 2 cards, never shown to defenders
  phase: 'bidding' | 'discard' | 'play' | 'scored';
  bid: {
    value: number;
    holder: SkatSeat | null;
    turn: SkatSeat;
    passed: readonly SkatSeat[];
  };
  declarer: SkatSeat | null;
  contract: SkatContract | null;
  trick: readonly PlayedCard[];
  leader: SkatSeat;
  tricks: readonly Trick[];
  points: readonly [number, number, number]; // trick points won per seat
}
export type SkatMove =
  | { kind: 'bid'; value: number }
  | { kind: 'pass' }
  | { kind: 'discard'; cards: readonly [Card, Card] }
  | { kind: 'declare'; contract: SkatContract }
  | { kind: 'play'; card: Card };

const SEATS: readonly SkatSeat[] = [0, 1, 2];
const SKAT_RANKS: readonly Rank[] = ['A', 'K', 'Q', 'J', '10', '9', '8', '7'];
const JACK_ORDER: readonly string[] = ['JC', 'JS', 'JH', 'JD'];
const TRUMP_RANK_ORDER: readonly Rank[] = ['A', '10', 'K', 'Q', '9', '8', '7'];
const PLAIN_RANK_ORDER: readonly Rank[] = [
  'A',
  '10',
  'K',
  'Q',
  'J',
  '9',
  '8',
  '7',
];
const NULL_RANK_ORDER: readonly Rank[] = [
  'A',
  'K',
  'Q',
  'J',
  '10',
  '9',
  '8',
  '7',
];
const SUIT_BASE: Record<Suit, number> = { D: 9, H: 10, S: 11, C: 12 };
const FIXED_BIDS: readonly number[] = [23, 35, 46, 59];

function asSeat(value: number): SkatSeat {
  const n = Number.isFinite(value) ? Math.floor(value) : 0;
  return (((n % 3) + 3) % 3) as SkatSeat;
}

function isSeat(value: unknown): value is SkatSeat {
  return value === 0 || value === 1 || value === 2;
}

function forehandOf(dealer: SkatSeat): SkatSeat {
  return asSeat(dealer + 1);
}

/** 32 cards in RANKS x SUITS order, Clubs first. */
export function skatDeck(): Card[] {
  return fullDeck().filter((card) => {
    const rank = rankOf(card.face);
    return rank !== null && SKAT_RANKS.includes(rank);
  });
}

function buildBidValues(): number[] {
  const values = new Set<number>();
  for (const base of [9, 10, 11, 12]) {
    for (let multiplier = 2; multiplier <= 24; multiplier += 1) {
      values.add(base * multiplier);
    }
  }
  for (let multiplier = 1; multiplier <= 24; multiplier += 1) {
    values.add(24 * multiplier);
  }
  for (const value of FIXED_BIDS) {
    values.add(value);
  }
  return [...values].filter((value) => value >= 18).sort((a, b) => a - b);
}

export const SKAT_BID_VALUES: readonly number[] = buildBidValues();

/** The smallest legal bid strictly above `current`, or `null` at the top. */
export function nextBid(current: number): number | null {
  const floor = Number.isFinite(current) ? current : 0;
  for (const value of SKAT_BID_VALUES) {
    if (value > floor) {
      return value;
    }
  }
  return null;
}

/** The legal bid values for the seat to act: none outside bidding. */
export function legalBids(state: SkatState): number[] {
  if (state.phase !== 'bidding') {
    return [];
  }
  if (state.bid.passed.includes(state.bid.turn)) {
    return [];
  }
  const next = nextBid(state.bid.value);
  return next === null ? [] : [next];
}

/** Card points (Augen): J 2, A 11, 10 10, K 4, Q 3, 9/8/7 0. */
export function cardPoints(card: Card): number {
  const rank = rankOf(card.face);
  switch (rank) {
    case 'A':
      return 11;
    case '10':
      return 10;
    case 'K':
      return 4;
    case 'Q':
      return 3;
    case 'J':
      return 2;
    default:
      return 0;
  }
}

function isTrump(contract: SkatContract, card: Card): boolean {
  const rank = rankOf(card.face);
  const suit = suitOf(card.face);
  if (rank === null || suit === null) {
    return false;
  }
  if (contract.kind === 'null') {
    return false;
  }
  if (contract.kind === 'grand' || contract.kind === 'ramsch') {
    return rank === 'J';
  }
  return rank === 'J' || suit === contract.suit;
}

function trumpStrength(contract: SkatContract, card: Card): number {
  const rank = rankOf(card.face);
  const suit = suitOf(card.face);
  if (rank === null || suit === null) {
    return 0;
  }
  if (rank === 'J') {
    const index = JACK_ORDER.indexOf(card.face);
    return index < 0 ? 0 : 11 - index;
  }
  if (contract.kind === 'suit' && suit === contract.suit) {
    const index = TRUMP_RANK_ORDER.indexOf(rank);
    return index < 0 ? 0 : 7 - index;
  }
  return 0;
}

function plainStrength(contract: SkatContract, card: Card): number {
  const rank = rankOf(card.face);
  if (rank === null) {
    return 0;
  }
  const order = contract.kind === 'null' ? NULL_RANK_ORDER : PLAIN_RANK_ORDER;
  const index = order.indexOf(rank);
  return index < 0 ? 0 : order.length - index;
}

/** Total trick-taking strength for bot ordering: trumps beat plain cards. */
function cardPower(contract: SkatContract, card: Card): number {
  if (isTrump(contract, card)) {
    return 100 + trumpStrength(contract, card);
  }
  return plainStrength(contract, card);
}

function trickStrength(
  contract: SkatContract,
  card: Card,
  ledTrump: boolean,
  ledSuit: Suit | null,
): number {
  if (isTrump(contract, card)) {
    return 1000 + trumpStrength(contract, card);
  }
  if (ledTrump) {
    return 0;
  }
  if (ledSuit !== null && suitOf(card.face) === ledSuit) {
    return plainStrength(contract, card);
  }
  return 0;
}

function compareId(a: Card, b: Card): number {
  if (a.id < b.id) {
    return -1;
  }
  if (a.id > b.id) {
    return 1;
  }
  return 0;
}

function currentTurn(state: SkatState): SkatSeat {
  return asSeat(state.leader + state.trick.length);
}

function activeSeats(passed: readonly SkatSeat[]): SkatSeat[] {
  return SEATS.filter((seat) => !passed.includes(seat));
}

function nextActiveSeat(
  after: SkatSeat,
  passed: readonly SkatSeat[],
): SkatSeat {
  for (let step = 1; step <= 3; step += 1) {
    const seat = asSeat(after + step);
    if (!passed.includes(seat)) {
      return seat;
    }
  }
  return after;
}

/** A fresh Skat round: 10 cards per seat, 2 in the skat, bidding open at 0. */
export function dealSkat(
  dealer: SkatSeat,
  random: () => number = appRandom,
): SkatState {
  const safeDealer = asSeat(dealer);
  const shuffled = shuffleCards(skatDeck(), random);
  const hands: Card[][] = [[], [], []];
  const order: SkatSeat[] = [
    forehandOf(safeDealer),
    asSeat(safeDealer + 2),
    safeDealer,
  ];
  let cursor = 0;
  const draw = (seat: SkatSeat, count: number): void => {
    hands[seat].push(...shuffled.slice(cursor, cursor + count));
    cursor += count;
  };
  for (const seat of order) {
    draw(seat, 3);
  }
  const skat = shuffled.slice(cursor, cursor + 2);
  cursor += 2;
  for (const seat of order) {
    draw(seat, 4);
  }
  for (const seat of order) {
    draw(seat, 3);
  }
  return {
    dealer: safeDealer,
    hands,
    skat,
    phase: 'bidding',
    bid: {
      value: 0,
      holder: null,
      turn: asSeat(safeDealer + 2),
      passed: [],
    },
    declarer: null,
    contract: null,
    trick: [],
    leader: forehandOf(safeDealer),
    tricks: [],
    points: [0, 0, 0],
  };
}

/** Legal cards for `seat` now: follow the led suit (trumps as their own). */
export function legalCards(state: SkatState, seat: SkatSeat): Card[] {
  if (state.phase !== 'play' || !isSeat(seat)) {
    return [];
  }
  if (seat !== currentTurn(state)) {
    return [];
  }
  const contract = state.contract;
  if (contract === null) {
    return [];
  }
  const hand = state.hands[seat] ?? [];
  if (hand.length === 0) {
    return [];
  }
  if (state.trick.length === 0) {
    return [...hand];
  }
  const lead = state.trick[0].card;
  if (isTrump(contract, lead)) {
    const trumps = hand.filter((card) => isTrump(contract, card));
    return trumps.length > 0 ? trumps : [...hand];
  }
  const ledSuit = suitOf(lead.face);
  const followers = hand.filter(
    (card) => !isTrump(contract, card) && suitOf(card.face) === ledSuit,
  );
  return followers.length > 0 ? followers : [...hand];
}

/** The winner of a (possibly partial) trick under the current contract. */
export function trickWinner(
  state: SkatState,
  trick: readonly PlayedCard[],
): SkatSeat {
  if (trick.length === 0) {
    return state.leader;
  }
  const contract: SkatContract = state.contract ?? { kind: 'ramsch' };
  const lead = trick[0].card;
  const ledTrump = isTrump(contract, lead);
  const ledSuit = suitOf(lead.face);
  let best = trick[0];
  let bestScore = trickStrength(contract, best.card, ledTrump, ledSuit);
  for (let index = 1; index < trick.length; index += 1) {
    const candidate = trick[index];
    const score = trickStrength(contract, candidate.card, ledTrump, ledSuit);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best.seat;
}

function isValidDeclaration(
  state: SkatState,
  declarer: SkatSeat,
  contract: SkatContract,
): boolean {
  const hand = state.hands[declarer] ?? [];
  if (hand.length !== 10) {
    return false;
  }
  if (contract === null || typeof contract !== 'object') {
    return false;
  }
  switch (contract.kind) {
    case 'suit':
      return (
        SUITS.includes(contract.suit) &&
        typeof contract.hand === 'boolean' &&
        typeof contract.schneider === 'boolean' &&
        typeof contract.schwarz === 'boolean' &&
        (contract.hand || (!contract.schneider && !contract.schwarz))
      );
    case 'grand':
      return (
        typeof contract.hand === 'boolean' &&
        typeof contract.schneider === 'boolean' &&
        typeof contract.schwarz === 'boolean' &&
        (contract.hand || (!contract.schneider && !contract.schwarz))
      );
    case 'null':
      return typeof contract.hand === 'boolean';
    default:
      return false;
  }
}

function copyContract(contract: SkatContract): SkatContract {
  return { ...contract };
}

/**
 * The state after one legal move, or `state` itself for an illegal one: wrong
 * seat, wrong phase, wrong bid value, wrong card count, a card not held, a
 * card that breaks the follow obligation, or a Hand contract that was not the
 * original ten cards.
 */
export function applyMove(
  state: SkatState,
  seat: SkatSeat,
  move: SkatMove,
): SkatState {
  if (!isSeat(seat) || move === null || typeof move !== 'object') {
    return state;
  }
  if (state.phase === 'bidding') {
    if (seat !== state.bid.turn || state.bid.passed.includes(seat)) {
      return state;
    }
    if (move.kind === 'bid') {
      const expected = nextBid(state.bid.value);
      if (expected === null || move.value !== expected) {
        return state;
      }
      const passed = state.bid.passed;
      const active = activeSeats(passed);
      if (active.length === 1) {
        return {
          ...state,
          phase: 'discard',
          declarer: active[0],
          contract: null,
          bid: {
            value: move.value,
            holder: seat,
            turn: active[0],
            passed,
          },
        };
      }
      return {
        ...state,
        bid: {
          value: move.value,
          holder: seat,
          turn: nextActiveSeat(seat, passed),
          passed,
        },
      };
    }
    if (move.kind === 'pass') {
      const passed = [...state.bid.passed, seat];
      if (passed.length === 3) {
        return {
          ...state,
          phase: 'play',
          declarer: null,
          contract: { kind: 'ramsch' },
          trick: [],
          bid: { ...state.bid, passed, turn: seat },
        };
      }
      const active = activeSeats(passed);
      const holder = state.bid.holder;
      if (active.length === 1 && holder !== null && active.includes(holder)) {
        return {
          ...state,
          phase: 'discard',
          declarer: holder,
          contract: null,
          bid: { ...state.bid, passed, turn: holder },
        };
      }
      const next =
        active.length === 1 ? active[0] : nextActiveSeat(seat, passed);
      return {
        ...state,
        bid: { ...state.bid, passed, turn: next },
      };
    }
    return state;
  }
  if (state.phase === 'discard') {
    const declarer = state.declarer;
    if (declarer === null || seat !== declarer) {
      return state;
    }
    if (move.kind === 'declare') {
      if (state.contract !== null) {
        return state;
      }
      if (!isValidDeclaration(state, declarer, move.contract)) {
        return state;
      }
      const contract = copyContract(move.contract);
      if (contract.kind === 'ramsch') {
        return state;
      }
      if (contract.hand) {
        return { ...state, contract, phase: 'play' };
      }
      const hands = state.hands.map((hand, index) =>
        index === declarer ? [...hand, ...state.skat] : hand,
      );
      return { ...state, contract, hands };
    }
    if (move.kind === 'discard') {
      const contract = state.contract;
      if (contract === null || contract.kind === 'ramsch' || contract.hand) {
        return state;
      }
      const hand = state.hands[declarer] ?? [];
      if (
        !Array.isArray(move.cards) ||
        hand.length !== 12 ||
        move.cards.length !== 2
      ) {
        return state;
      }
      const first = move.cards[0];
      const second = move.cards[1];
      if (
        !first ||
        !second ||
        typeof first.id !== 'string' ||
        typeof second.id !== 'string' ||
        first.id === second.id
      ) {
        return state;
      }
      const holdsFirst = hand.some((card) => card.id === first.id);
      const holdsSecond = hand.some((card) => card.id === second.id);
      if (!holdsFirst || !holdsSecond) {
        return state;
      }
      const remaining = hand.filter(
        (card) => card.id !== first.id && card.id !== second.id,
      );
      const hands = state.hands.map((cards, index) =>
        index === declarer ? remaining : cards,
      );
      return {
        ...state,
        hands,
        skat: [first, second],
        phase: 'play',
      };
    }
    return state;
  }
  if (state.phase === 'play') {
    if (move.kind !== 'play') {
      return state;
    }
    const turn = currentTurn(state);
    if (seat !== turn) {
      return state;
    }
    const legal = legalCards(state, seat);
    const wanted =
      move.card && typeof move.card.id === 'string' ? move.card.id : null;
    const chosen = legal.find((card) => card.id === wanted);
    if (chosen === undefined) {
      return state;
    }
    const hands = state.hands.map((hand, index) =>
      index === seat ? hand.filter((card) => card.id !== chosen.id) : hand,
    );
    const played: PlayedCard = { seat, card: chosen };
    const trick = [...state.trick, played];
    if (trick.length < 3) {
      return { ...state, hands, trick };
    }
    const winner = trickWinner(state, trick);
    const points = trick.reduce(
      (sum, entry) => sum + cardPoints(entry.card),
      0,
    );
    const record: Trick = { cards: trick, winner, points };
    const tricks = [...state.tricks, record];
    const totals = [...state.points] as [number, number, number];
    totals[winner] += points;
    return {
      ...state,
      hands,
      trick: [],
      leader: winner,
      tricks,
      points: totals,
      phase: tricks.length >= 10 ? 'scored' : 'play',
    };
  }
  return state;
}

/** The opening run of jacks from J♣: present while present, absent while absent. */
export function matadors(cards: readonly Card[]): number {
  const present = JACK_ORDER.map((face) =>
    cards.some((card) => card.face === face),
  );
  const want = present[0];
  let count = 0;
  for (const has of present) {
    if (has !== want) {
      break;
    }
    count += 1;
  }
  return count;
}

/** Game value of a contract: base x multiplier, Null fixed at 23 or 35. */
export function gameValue(
  contract: SkatContract,
  cards: readonly Card[],
  won: { schneider: boolean; schwarz: boolean },
): number {
  if (contract.kind === 'ramsch') {
    return 0;
  }
  if (contract.kind === 'null') {
    return contract.hand ? 35 : 23;
  }
  const base = contract.kind === 'grand' ? 24 : SUIT_BASE[contract.suit];
  const multiplier =
    matadors(cards) +
    1 +
    (contract.hand ? 1 : 0) +
    (won.schneider ? 1 : 0) +
    (contract.schneider ? 1 : 0) +
    (won.schwarz ? 1 : 0) +
    (contract.schwarz ? 1 : 0);
  return base * multiplier;
}

function baseValueOf(contract: SkatContract): number {
  if (contract.kind === 'suit') {
    return SUIT_BASE[contract.suit];
  }
  if (contract.kind === 'grand') {
    return 24;
  }
  if (contract.kind === 'null') {
    return contract.hand ? 35 : 23;
  }
  return 0;
}

function lowestMultipleAtLeast(base: number, value: number): number {
  if (!(base > 0)) {
    return value;
  }
  return Math.ceil(value / base) * base;
}

function declarerCardsOf(state: SkatState, declarer: SkatSeat): Card[] {
  const cards: Card[] = [];
  for (const trick of state.tricks) {
    for (const played of trick.cards) {
      if (played.seat === declarer) {
        cards.push(played.card);
      }
    }
  }
  return cards;
}

function declarerTrickCount(state: SkatState, declarer: SkatSeat): number {
  return state.tricks.filter((trick) => trick.winner === declarer).length;
}

function ramschHumanPoints(points: readonly [number, number, number]): number {
  const highest = Math.max(points[0], points[1], points[2]);
  const losers = SEATS.filter((seat) => points[seat] === highest);
  if (losers.length === 3) {
    return 0;
  }
  let net = 0;
  for (const loser of losers) {
    for (const other of SEATS) {
      if (other === loser || losers.includes(other)) {
        continue;
      }
      const difference = points[loser] - points[other];
      if (loser === 0) {
        net -= difference;
      } else if (other === 0) {
        net += difference;
      }
    }
  }
  return net;
}

/**
 * Settle a deal. `declarerPoints` is the declarer's card points (tricks plus
 * skat; -1 sentinel in Ramsch). `humanPoints` is the human's net game
 * points per the header: ±game value normally, ±the doubled overbid multiple
 * on an overbid, and the Differenzramsch difference in Ramsch.
 */
export function scoreRound(state: SkatState): {
  declarer: SkatSeat | null;
  declarerPoints: number;
  humanPoints: number;
} {
  const contract = state.contract;
  const declarer = state.declarer;
  if (contract === null) {
    return { declarer, declarerPoints: 0, humanPoints: 0 };
  }
  if (contract.kind === 'ramsch') {
    return {
      declarer: null,
      declarerPoints: -1,
      humanPoints: ramschHumanPoints(state.points),
    };
  }
  if (declarer === null) {
    return { declarer: null, declarerPoints: 0, humanPoints: 0 };
  }
  const skatPoints = state.skat.reduce(
    (sum, card) => sum + cardPoints(card),
    0,
  );
  const declarerPoints = state.points[declarer] + skatPoints;
  const tricksWon = declarerTrickCount(state, declarer);
  const base = baseValueOf(contract);
  let value: number;
  let declarerWins: boolean;
  if (contract.kind === 'null') {
    value = gameValue(contract, [], { schneider: false, schwarz: false });
    declarerWins = tricksWon === 0;
  } else {
    const schneiderAchieved = declarerPoints >= 90 || declarerPoints <= 30;
    const schwarzAchieved = tricksWon === 10 || tricksWon === 0;
    const cards = contract.hand
      ? declarerCardsOf(state, declarer)
      : [...declarerCardsOf(state, declarer), ...state.skat];
    value = gameValue(contract, cards, {
      schneider: schneiderAchieved,
      schwarz: schwarzAchieved,
    });
    const announcementFailed =
      (contract.schneider && declarerPoints < 90) ||
      (contract.schwarz && tricksWon < 10);
    declarerWins = !announcementFailed && declarerPoints >= 61;
  }
  const bidValue = state.bid.value;
  if (bidValue > value) {
    const loss = 2 * lowestMultipleAtLeast(base, bidValue);
    return {
      declarer,
      declarerPoints,
      humanPoints: declarer === 0 ? -loss : loss,
    };
  }
  const declarerDelta = declarerWins ? value : -value;
  return {
    declarer,
    declarerPoints,
    humanPoints: declarer === 0 ? declarerDelta : -declarerDelta,
  };
}

/** Guaranteed matadors for bidding: the with-run, or 1 when J♣ is missing. */
function guaranteedMatadors(cards: readonly Card[]): number {
  if (!cards.some((card) => card.face === 'JC')) {
    return 1;
  }
  const present = JACK_ORDER.map((face) =>
    cards.some((card) => card.face === face),
  );
  let count = 0;
  for (const has of present) {
    if (!has) {
      break;
    }
    count += 1;
  }
  return Math.max(count, 1);
}

function trumpCountForSuit(cards: readonly Card[], suit: Suit): number {
  return cards.filter(
    (card) => rankOf(card.face) === 'J' || suitOf(card.face) === suit,
  ).length;
}

function botPlan(
  state: SkatState,
  seat: SkatSeat,
): { contract: SkatContract; value: number } {
  const hand = state.hands[seat] ?? [];
  let bestSuit: Suit = SUITS[0];
  let bestCount = -1;
  for (const suit of SUITS) {
    const count = trumpCountForSuit(hand, suit);
    if (count > bestCount) {
      bestSuit = suit;
      bestCount = count;
    }
  }
  const guard = guaranteedMatadors(hand);
  const suitContract: SkatContract = {
    kind: 'suit',
    suit: bestSuit,
    hand: false,
    schneider: false,
    schwarz: false,
  };
  let chosen: { contract: SkatContract; value: number } = {
    contract: suitContract,
    value: SUIT_BASE[bestSuit] * (guard + 1),
  };
  const jacks = hand.filter((card) => rankOf(card.face) === 'J').length;
  if (jacks >= 2) {
    const grandValue = 24 * (guard + 1);
    if (grandValue > chosen.value) {
      chosen = {
        contract: {
          kind: 'grand',
          hand: false,
          schneider: false,
          schwarz: false,
        },
        value: grandValue,
      };
    }
  }
  const noAce = !hand.some((card) => rankOf(card.face) === 'A');
  const kingsOrTens = hand.filter((card) => {
    const rank = rankOf(card.face);
    return rank === 'K' || rank === '10';
  }).length;
  if (noAce && kingsOrTens <= 1) {
    const nullValue = 23;
    if (nullValue > chosen.value) {
      chosen = { contract: { kind: 'null', hand: false }, value: nullValue };
    }
  }
  return chosen;
}

function lowestByCost(contract: SkatContract, cards: readonly Card[]): Card {
  return [...cards].sort((a, b) => {
    const points = cardPoints(a) - cardPoints(b);
    if (points !== 0) {
      return points;
    }
    const power = cardPower(contract, a) - cardPower(contract, b);
    if (power !== 0) {
      return power;
    }
    return compareId(a, b);
  })[0];
}

function highestByPointsThenPower(
  contract: SkatContract,
  cards: readonly Card[],
): Card {
  return [...cards].sort((a, b) => {
    const points = cardPoints(b) - cardPoints(a);
    if (points !== 0) {
      return points;
    }
    const power = cardPower(contract, b) - cardPower(contract, a);
    if (power !== 0) {
      return power;
    }
    return compareId(a, b);
  })[0];
}

function highestTrump(contract: SkatContract, cards: readonly Card[]): Card {
  return [...cards].sort((a, b) => {
    const strength = trumpStrength(contract, b) - trumpStrength(contract, a);
    if (strength !== 0) {
      return strength;
    }
    return compareId(a, b);
  })[0];
}

function highestPlain(contract: SkatContract, cards: readonly Card[]): Card {
  return [...cards].sort((a, b) => {
    const strength = plainStrength(contract, b) - plainStrength(contract, a);
    if (strength !== 0) {
      return strength;
    }
    return compareId(a, b);
  })[0];
}

function wouldWin(state: SkatState, seat: SkatSeat, card: Card): boolean {
  return trickWinner(state, [...state.trick, { seat, card }]) === seat;
}

function leadChoice(
  state: SkatState,
  seat: SkatSeat,
  legal: readonly Card[],
  contract: SkatContract,
): Card {
  const trumps = legal.filter((card) => isTrump(contract, card));
  const plains = legal.filter((card) => !isTrump(contract, card));
  if (seat === state.declarer && trumps.length >= 4) {
    return highestTrump(contract, trumps);
  }
  if (plains.length > 0) {
    return highestPlain(contract, plains);
  }
  return highestTrump(contract, trumps.length > 0 ? trumps : legal);
}

function nullDeclarerChoice(
  state: SkatState,
  seat: SkatSeat,
  legal: readonly Card[],
  contract: SkatContract,
): Card {
  const losing = legal.filter((card) => !wouldWin(state, seat, card));
  if (losing.length > 0) {
    return [...losing].sort((a, b) => {
      const power = cardPower(contract, b) - cardPower(contract, a);
      if (power !== 0) {
        return power;
      }
      return compareId(a, b);
    })[0];
  }
  return lowestByCost(contract, legal);
}

function ramschChoice(
  state: SkatState,
  seat: SkatSeat,
  legal: readonly Card[],
  contract: SkatContract,
): Card {
  if (state.trick.length === 0) {
    return highestByPointsThenPower(contract, legal);
  }
  const losing = legal.filter((card) => !wouldWin(state, seat, card));
  if (losing.length > 0) {
    return highestByPointsThenPower(contract, losing);
  }
  return lowestByCost(contract, legal);
}

function botPlayCard(
  state: SkatState,
  seat: SkatSeat,
  legal: readonly Card[],
): Card | null {
  const contract = state.contract;
  if (contract === null || legal.length === 0) {
    return null;
  }
  if (contract.kind === 'ramsch') {
    return ramschChoice(state, seat, legal, contract);
  }
  if (contract.kind === 'null' && seat === state.declarer) {
    if (state.trick.length === 0) {
      return leadChoice(state, seat, legal, contract);
    }
    return nullDeclarerChoice(state, seat, legal, contract);
  }
  if (state.trick.length === 0) {
    return leadChoice(state, seat, legal, contract);
  }
  if (state.trick.length === 1) {
    return lowestByCost(contract, legal);
  }
  if (state.trick.length === 2) {
    const winners = legal.filter((card) => wouldWin(state, seat, card));
    return lowestByCost(contract, winners.length > 0 ? winners : legal);
  }
  const cheapest = lowestByCost(contract, legal);
  const winners = legal.filter((card) => wouldWin(state, seat, card));
  if (winners.length === 0) {
    return cheapest;
  }
  const limit = cardPoints(cheapest) + 10;
  const affordable = winners.filter((card) => cardPoints(card) <= limit);
  if (affordable.length === 0) {
    return cheapest;
  }
  return lowestByCost(contract, affordable);
}

function botDiscard(state: SkatState, seat: SkatSeat): [Card, Card] | null {
  const contract = state.contract;
  const hand = state.hands[seat] ?? [];
  if (
    contract === null ||
    contract.kind === 'ramsch' ||
    contract.hand ||
    hand.length !== 12
  ) {
    return null;
  }
  const byLowPoints = (cards: readonly Card[]): Card[] =>
    [...cards].sort((a, b) => {
      const points = cardPoints(a) - cardPoints(b);
      if (points !== 0) {
        return points;
      }
      return compareId(a, b);
    });
  const nonTrumps = hand.filter((card) => !isTrump(contract, card));
  const picks = byLowPoints(nonTrumps).slice(0, 2);
  if (picks.length < 2) {
    const spare = byLowPoints(
      hand.filter((card) => rankOf(card.face) !== 'J' && !picks.includes(card)),
    );
    picks.push(...spare.slice(0, 2 - picks.length));
  }
  if (picks.length < 2) {
    return null;
  }
  return [picks[0], picks[1]];
}

/** The documented deterministic bot policy, or `null` when it is not its turn. */
export function botMove(state: SkatState, seat: SkatSeat): SkatMove | null {
  if (!isSeat(seat)) {
    return null;
  }
  if (state.phase === 'bidding') {
    if (seat !== state.bid.turn || state.bid.passed.includes(seat)) {
      return null;
    }
    const plan = botPlan(state, seat);
    const next = nextBid(state.bid.value);
    if (next !== null && next <= plan.value) {
      return { kind: 'bid', value: next };
    }
    return { kind: 'pass' };
  }
  if (state.phase === 'discard') {
    if (seat !== state.declarer) {
      return null;
    }
    if (state.contract === null) {
      return { kind: 'declare', contract: botPlan(state, seat).contract };
    }
    const picks = botDiscard(state, seat);
    return picks === null ? null : { kind: 'discard', cards: picks };
  }
  if (state.phase === 'play') {
    if (seat !== currentTurn(state)) {
      return null;
    }
    const legal = legalCards(state, seat);
    const card = botPlayCard(state, seat, legal);
    return card === null ? null : { kind: 'play', card };
  }
  return null;
}
