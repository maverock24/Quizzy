/**
 * Pure Doppelkopf rules for one Normalspiel deal against three bots: the
 * 48-card double pack and deal, Dullen and the Normalspiel trump order,
 * follow-suit play, trick winner, card points, Re/Kontra parties from the
 * Kreuz-Damen, the announcement phase, Fuchs and Doppelkopf extras, D16
 * settlement and a deterministic heuristic bot. No React, no components, no
 * SVG imports, no state mutation and no thrown errors: an illegal move
 * returns the same state object it was given.
 *
 * Rules (D16, research R3):
 * - Deck and deal: 48 cards, two copies of A K Q J 10 9 in each suit (C, S,
 *   H, D), shuffled with shuffleCards and the app's random source; ids are
 *   the bare face for copy 0 and `${face}#2` for copy 1. 12 cards per seat,
 *   Vorhand = seat 0 = the human leads trick one. The round opens in phase
 *   'announce'; `continue` starts play with seat 0 on lead.
 * - Trumps (highest first): both Herz-10 (the Dullen; equal strength, so the
 *   one played first wins), then Damen C > S > H > D, then Buben C > S > H >
 *   D, then Karo A > 10 > K > 9. Every Karo card is therefore a trump. Plain
 *   suits rank A > 10 > K > 9.
 * - Points (Augen): A 11, 10 10, K 4, Q 3, J 2, 9 0; 240 in the pack.
 * - Play: trumps are one suit; a trump lead must be followed with a trump
 *   while one is held, a plain-suit lead with that suit while held, and any
 *   card may be played when void. The trick goes to the highest trump if any
 *   trump was played, otherwise to the highest card of the led suit. Two
 *   identical cards tie and the one played first stays the winner. The trick
 *   winner leads the next trick; after 12 tricks the phase is 'scored'.
 * - Parties: a seat holding at least one Kreuz-Dame is 're', every other
 *   seat is 'kontra'. Holding both Kreuz-Damen therefore makes that seat the
 *   whole Re party and leaves the other three Kontra. The parties are fixed
 *   at deal time and stored in state.parties; a player knows only its own
 *   party until a side announces Re or Kontra, so the screen and the bot
 *   policy reveal a seat's party only when its side has announced.
 * - Announcements (phase 'announce', before trick one): a seat may announce
 *   only its own side's Re or Kontra once, and may set keine 90, keine 60,
 *   keine 30 or schwarz for its side while that announcement is still null
 *   (one side owns each Absage). An announcement by the wrong side, a repeat
 *   or an unknown announcement is refused by returning the same state.
 *   Absagen need no preceding Re/Kontra in this fixed variant.
 * - Settlement (scoreRound, D16): card points won by the Re seats decide the
 *   base result: Re wins at 121+, Kontra at 120- (Kontra needs 120). Each
 *   announcement has a threshold on its own side's card points (Re 121,
 *   Kontra 120, keine 90 151, keine 60 181, keine 30 211, schwarz 240). A
 *   side that misses any announcement it made loses the game; if both sides
 *   miss, the card-point winner is the fallback winner. Only fulfilled
 *   announcements of the game's winning side add +1 each; a missed
 *   announcement adds nothing. Extras for the winning side: +1 per caught
 *   Fuchs (a trick it won that holds one or more Karo Asses played by the
 *   losing side), +1 per Doppelkopf (a trick worth 40+ points that it won).
 *   `value = 1 + fuchs + doppelkopfTricks + fulfilledAnnouncements`.
 *   `humanPoints` is +value when state.parties[0] is the winner and -value
 *   otherwise. Solos, Hochzeit, Armut, Karlchen and Schweine are absent.
 *
 * Bot policy (botMove, deterministic, no random source; ties by card id
 * ascending):
 * - Announcements: as a Re seat, announce Re when holding 7+ trumps or both
 *   Dullen; once Re is announced, announce keine 90 when holding 8+ trumps
 *   and both Dullen. As a Kontra seat, announce Kontra when holding 4+
 *   trumps and at least two aces (rank A, any suit). Otherwise return null;
 *   bots never call 'continue'.
 * - Lead: with four or more trumps in hand lead the highest trump, otherwise
 *   the highest plain-suit card; with no plain card lead the highest trump.
 * - Second seat: play the lowest legal card, unless the trick so far is
 *   worth under 10 points and a winning legal card worth at most 4 points
 *   exists, in which case play the cheapest such winning card.
 * - Third seat: win the trick with the cheapest winning legal card, or play
 *   the lowest legal card when no legal card wins.
 * - Fourth seat: when the three played cards are worth 10+ points and a
 *   legal card wins, take the trick with the cheapest winning card; else
 *   play the lowest legal card.
 * - Partner dump: in third or fourth seat, when the current trick winner is
 *   a known partner, play the legal card with the highest card points instead
 *   of the positional rule above. A bot knows only its own party and the side
 *   that has announced Re or Kontra; a seat whose side has not announced is
 *   never treated as a partner.
 * - Strength order for the bot: trump cards are 100 + trumpRank (trumps beat
 *   all plain cards), plain cards use the plain rank A 4, 10 3, K 2, 9 1.
 *   "Cheapest winning" is the lowest-strength card that would win the trick
 *   after adding it; "lowest legal" is the lowest-strength legal card.
 *
 * Types: DokoMove is an announce, a continue from the announcement phase, or
 * a play of one held card. All functions tolerate a null or malformed state
 * without throwing.
 */

import { random as appRandom } from '../random';
import { SUITS, dealCards, rankOf, shuffleCards, suitOf } from './cardDeck';
import type { Card, FaceId, Rank, Suit } from './cardDeck';

export type DokoSeat = 0 | 1 | 2 | 3; // 0 = human, Vorhand
export type DokoSide = 're' | 'kontra';
export type DokoAnnouncement =
  | 're'
  | 'kontra'
  | 'no90'
  | 'no60'
  | 'no30'
  | 'schwarz';

export interface PlayedCard {
  seat: DokoSeat;
  card: Card;
}

export interface DokoTrick {
  cards: readonly PlayedCard[];
  winner: DokoSeat;
  points: number;
}

export interface DokoAnnouncements {
  re: boolean;
  kontra: boolean;
  no90: DokoSide | null;
  no60: DokoSide | null;
  no30: DokoSide | null;
  schwarz: DokoSide | null;
}

export interface DokoState {
  hands: readonly (readonly Card[])[];
  turn: DokoSeat;
  trick: readonly PlayedCard[];
  leader: DokoSeat;
  tricks: readonly DokoTrick[];
  phase: 'announce' | 'play' | 'scored';
  announcements: DokoAnnouncements;
  parties: readonly [DokoSide, DokoSide, DokoSide, DokoSide];
}

export type DokoMove =
  | { kind: 'announce'; announcement: DokoAnnouncement }
  | { kind: 'continue' }
  | { kind: 'play'; card: Card };

export const DOKO_RANKS: readonly Rank[] = ['A', 'K', 'Q', 'J', '10', '9'];

const PLAIN_ORDER: readonly Rank[] = ['A', '10', 'K', '9'];

const ABSAGE_KEYS = ['no90', 'no60', 'no30', 'schwarz'] as const;

const ABSAGE_THRESHOLDS: Record<(typeof ABSAGE_KEYS)[number], number> = {
  no90: 151,
  no60: 181,
  no30: 211,
  schwarz: 240,
};

function isSeat(value: unknown): value is DokoSeat {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

function asSeat(value: number): DokoSeat {
  const mod = ((value % 4) + 4) % 4;
  return mod as DokoSeat;
}

function isAnnouncement(value: unknown): value is DokoAnnouncement {
  return (
    value === 're' ||
    value === 'kontra' ||
    value === 'no90' ||
    value === 'no60' ||
    value === 'no30' ||
    value === 'schwarz'
  );
}

function partyOf(state: DokoState, seat: DokoSeat): DokoSide {
  const party = state?.parties?.[seat];
  return party === 're' ? 're' : 'kontra';
}

/** The side that has publicly announced Re or Kontra, or null for neither. */
function announcedSide(state: DokoState): DokoSide | null {
  const announced = state?.announcements;
  if (announced?.re === true) {
    return 're';
  }
  if (announced?.kontra === true) {
    return 'kontra';
  }
  return null;
}

function handOf(state: DokoState, seat: DokoSeat): readonly Card[] {
  const hand = state?.hands?.[seat];
  return Array.isArray(hand) ? hand : [];
}

/** 48 cards: two copies of A K Q J 10 9 in each of the four suits. */
export function dokoDeck(): Card[] {
  const cards: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of DOKO_RANKS) {
      const face: FaceId = `${rank}${suit}`;
      for (let copy = 0; copy < 2; copy += 1) {
        cards.push({
          id: copy === 0 ? face : `${face}#${copy + 1}`,
          face,
          copy,
        });
      }
    }
  }
  return cards;
}

/** Card points (Augen): A 11, 10 10, K 4, Q 3, J 2, 9 0. */
export function cardPoints(card: Card): number {
  if (!card || typeof card.face !== 'string') {
    return 0;
  }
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

/** True for both Dullen, every Dame and Bube, and every Karo card. */
export function isTrump(card: Card): boolean {
  if (!card || typeof card.face !== 'string') {
    return false;
  }
  const suit = suitOf(card.face);
  const rank = rankOf(card.face);
  if (suit === null || rank === null) {
    return false;
  }
  if (rank === 'Q' || rank === 'J') {
    return true;
  }
  if (suit === 'D') {
    return true;
  }
  return suit === 'H' && rank === '10';
}

/** Higher wins among trumps; 0 for a plain card. Identical faces tie. */
export function trumpRank(card: Card): number {
  if (!isTrump(card)) {
    return 0;
  }
  const suit = suitOf(card.face);
  const rank = rankOf(card.face);
  if (suit === null || rank === null) {
    return 0;
  }
  if (suit === 'H' && rank === '10') {
    return 100;
  }
  if (rank === 'Q') {
    return 90 - SUITS.indexOf(suit);
  }
  if (rank === 'J') {
    return 80 - SUITS.indexOf(suit);
  }
  const plainIndex = PLAIN_ORDER.indexOf(rank);
  return plainIndex < 0 ? 0 : 70 - plainIndex;
}

/** Plain-suit order A 4, 10 3, K 2, 9 1; 0 for a trump. */
function plainRank(card: Card): number {
  if (!card || typeof card.face !== 'string') {
    return 0;
  }
  const rank = rankOf(card.face);
  if (rank === null) {
    return 0;
  }
  const index = PLAIN_ORDER.indexOf(rank);
  return index < 0 ? 0 : PLAIN_ORDER.length - index;
}

function trickStrength(
  card: Card,
  ledTrump: boolean,
  ledSuit: Suit | null,
): number {
  if (isTrump(card)) {
    return 1000 + trumpRank(card);
  }
  if (ledTrump) {
    return 0;
  }
  if (ledSuit !== null && suitOf(card.face) === ledSuit) {
    return plainRank(card);
  }
  return 0;
}

/**
 * Winner of a (possibly partial) trick: highest trump if any, otherwise the
 * highest card of the led suit. Equal cards keep the earlier played card.
 */
export function trickWinner(trick: readonly PlayedCard[]): DokoSeat {
  if (!Array.isArray(trick) || trick.length === 0) {
    return 0;
  }
  const first = trick[0];
  if (!first || !first.card) {
    return isSeat(first?.seat) ? first.seat : 0;
  }
  const ledTrump = isTrump(first.card);
  const ledSuit = suitOf(first.card.face);
  let best = first;
  let bestScore = trickStrength(first.card, ledTrump, ledSuit);
  for (let index = 1; index < trick.length; index += 1) {
    const entry = trick[index];
    if (!entry || !entry.card) {
      continue;
    }
    const score = trickStrength(entry.card, ledTrump, ledSuit);
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return isSeat(best.seat) ? best.seat : 0;
}

/** A fresh deal: 12 cards per seat, parties fixed, phase 'announce'. */
export function dealDoppelkopf(random: () => number = appRandom): DokoState {
  const shuffled = shuffleCards(dokoDeck(), random);
  const { hands } = dealCards(shuffled, [12, 12, 12, 12]);
  const dealt: [Card[], Card[], Card[], Card[]] = [
    hands[0] ?? [],
    hands[1] ?? [],
    hands[2] ?? [],
    hands[3] ?? [],
  ];
  const parties = dealt.map((hand) =>
    hand.some((card) => card.face === 'QC') ? 're' : 'kontra',
  ) as [DokoSide, DokoSide, DokoSide, DokoSide];
  return {
    hands: dealt,
    turn: 0,
    trick: [],
    leader: 0,
    tricks: [],
    phase: 'announce',
    announcements: {
      re: false,
      kontra: false,
      no90: null,
      no60: null,
      no30: null,
      schwarz: null,
    },
    parties,
  };
}

/**
 * Announcements the seat may still make now, in the order Re/Kontra then
 * keine 90, keine 60, keine 30, schwarz. Empty outside phase 'announce'.
 */
export function legalAnnouncements(
  state: DokoState,
  seat: DokoSeat,
): DokoAnnouncement[] {
  if (!state || state.phase !== 'announce' || !isSeat(seat)) {
    return [];
  }
  const side = partyOf(state, seat);
  const announced = state.announcements ?? {
    re: false,
    kontra: false,
    no90: null,
    no60: null,
    no30: null,
    schwarz: null,
  };
  const options: DokoAnnouncement[] = [];
  if (side === 're') {
    if (announced.re !== true) {
      options.push('re');
    }
  } else if (announced.kontra !== true) {
    options.push('kontra');
  }
  for (const key of ABSAGE_KEYS) {
    if (announced[key] === null || announced[key] === undefined) {
      options.push(key);
    }
  }
  return options;
}

/** Legal cards for `seat` now: follow the led suit (trumps as their own). */
export function legalCards(state: DokoState, seat: DokoSeat): Card[] {
  if (!state || state.phase !== 'play' || !isSeat(seat)) {
    return [];
  }
  if (state.turn !== seat) {
    return [];
  }
  const hand = handOf(state, seat);
  if (hand.length === 0) {
    return [];
  }
  const trick = Array.isArray(state.trick) ? state.trick : [];
  if (trick.length === 0) {
    return [...hand];
  }
  const lead = trick[0]?.card;
  if (!lead) {
    return [...hand];
  }
  if (isTrump(lead)) {
    const trumps = hand.filter((card) => isTrump(card));
    return trumps.length > 0 ? trumps : [...hand];
  }
  const ledSuit = suitOf(lead.face);
  const followers = hand.filter(
    (card) => !isTrump(card) && suitOf(card.face) === ledSuit,
  );
  return followers.length > 0 ? followers : [...hand];
}

/**
 * The state after one legal move, or `state` itself for an illegal one: wrong
 * seat or out of turn, wrong phase, a card not held, a play that breaks the
 * follow obligation, a wrong-side or repeated announcement, or any move after
 * the round is scored.
 */
export function applyMove(
  state: DokoState,
  seat: DokoSeat,
  move: DokoMove,
): DokoState {
  if (!state || typeof state !== 'object' || !isSeat(seat)) {
    return state;
  }
  if (move === null || typeof move !== 'object') {
    return state;
  }
  if (state.phase === 'announce') {
    if (move.kind === 'continue') {
      return { ...state, phase: 'play', turn: state.leader };
    }
    if (move.kind === 'announce') {
      if (!isAnnouncement(move.announcement)) {
        return state;
      }
      const allowed = legalAnnouncements(state, seat);
      if (!allowed.includes(move.announcement)) {
        return state;
      }
      const side = partyOf(state, seat);
      const announcements: DokoAnnouncements = {
        ...state.announcements,
      };
      if (move.announcement === 're') {
        announcements.re = true;
      } else if (move.announcement === 'kontra') {
        announcements.kontra = true;
      } else if (move.announcement === 'no90') {
        announcements.no90 = side;
      } else if (move.announcement === 'no60') {
        announcements.no60 = side;
      } else if (move.announcement === 'no30') {
        announcements.no30 = side;
      } else if (move.announcement === 'schwarz') {
        announcements.schwarz = side;
      }
      return { ...state, announcements };
    }
    return state;
  }
  if (state.phase === 'play') {
    if (move.kind !== 'play') {
      return state;
    }
    if (seat !== state.turn) {
      return state;
    }
    const legal = legalCards(state, seat);
    if (legal.length === 0) {
      return state;
    }
    const wanted =
      move.card && typeof move.card.id === 'string' ? move.card.id : null;
    if (wanted === null) {
      return state;
    }
    const chosen = legal.find((card) => card.id === wanted);
    if (chosen === undefined) {
      return state;
    }
    const hands = (state.hands ?? []).map((hand, index) =>
      index === seat
        ? (hand ?? []).filter((card) => card.id !== chosen.id)
        : hand,
    );
    const played: PlayedCard = { seat, card: chosen };
    const trick = [...(state.trick ?? []), played];
    if (trick.length < 4) {
      return {
        ...state,
        hands,
        trick,
        turn: asSeat(seat + 1),
      };
    }
    const winner = trickWinner(trick);
    const points = trick.reduce(
      (sum, entry) => sum + cardPoints(entry.card),
      0,
    );
    const record: DokoTrick = { cards: trick, winner, points };
    const tricks = [...(state.tricks ?? []), record];
    const done =
      tricks.length >= 12 || hands.every((hand) => (hand ?? []).length === 0);
    return {
      ...state,
      hands,
      trick: [],
      leader: winner,
      turn: winner,
      tricks,
      phase: done ? 'scored' : 'play',
    };
  }
  return state;
}

function isKaroAce(card: Card): boolean {
  return (
    !!card &&
    typeof card.face === 'string' &&
    suitOf(card.face) === 'D' &&
    rankOf(card.face) === 'A'
  );
}

/**
 * D16 settlement: threshold on card points, announcement misses flipping the
 * winner, Fuchs and Doppelkopf extras for the winning side, and the payout to
 * the human's party.
 */
export function scoreRound(state: DokoState): {
  winner: DokoSide;
  value: number;
  humanPoints: number;
} {
  const tricks = Array.isArray(state?.tricks) ? state.tricks : [];
  const announced: DokoAnnouncements = state?.announcements ?? {
    re: false,
    kontra: false,
    no90: null,
    no60: null,
    no30: null,
    schwarz: null,
  };
  let rePoints = 0;
  let kontraPoints = 0;
  for (const trick of tricks) {
    if (!trick || !isSeat(trick.winner)) {
      continue;
    }
    const points = Number.isFinite(trick.points) ? trick.points : 0;
    if (partyOf(state, trick.winner) === 're') {
      rePoints += points;
    } else {
      kontraPoints += points;
    }
  }
  const sidePoints = (side: DokoSide): number =>
    side === 're' ? rePoints : kontraPoints;
  const checks: {
    side: DokoSide;
    threshold: number;
    fulfilled: boolean;
  }[] = [];
  if (announced.re === true) {
    checks.push({
      side: 're',
      threshold: 121,
      fulfilled: rePoints >= 121,
    });
  }
  if (announced.kontra === true) {
    checks.push({
      side: 'kontra',
      threshold: 120,
      fulfilled: kontraPoints >= 120,
    });
  }
  for (const key of ABSAGE_KEYS) {
    const side = announced[key];
    if (side === 're' || side === 'kontra') {
      const threshold = ABSAGE_THRESHOLDS[key];
      checks.push({
        side,
        threshold,
        fulfilled: sidePoints(side) >= threshold,
      });
    }
  }
  const reMissed = checks.some(
    (check) => check.side === 're' && !check.fulfilled,
  );
  const kontraMissed = checks.some(
    (check) => check.side === 'kontra' && !check.fulfilled,
  );
  const cardPointWinner: DokoSide = rePoints >= 121 ? 're' : 'kontra';
  let winner: DokoSide = cardPointWinner;
  if (reMissed && !kontraMissed) {
    winner = 'kontra';
  } else if (kontraMissed && !reMissed) {
    winner = 're';
  }
  const fulfilledAnnouncements = checks.filter(
    (check) => check.side === winner && check.fulfilled,
  ).length;
  let fuchs = 0;
  let doppelkopfTricks = 0;
  for (const trick of tricks) {
    if (!trick || !isSeat(trick.winner)) {
      continue;
    }
    if (partyOf(state, trick.winner) !== winner) {
      continue;
    }
    if (Number.isFinite(trick.points) && trick.points >= 40) {
      doppelkopfTricks += 1;
    }
    const played = Array.isArray(trick.cards) ? trick.cards : [];
    for (const entry of played) {
      if (
        entry &&
        isSeat(entry.seat) &&
        partyOf(state, entry.seat) !== winner &&
        isKaroAce(entry.card)
      ) {
        fuchs += 1;
      }
    }
  }
  const value = 1 + fuchs + doppelkopfTricks + fulfilledAnnouncements;
  const humanPoints = partyOf(state, 0) === winner ? value : -value;
  return { winner, value, humanPoints };
}

function compareId(left: Card, right: Card): number {
  if (left.id < right.id) {
    return -1;
  }
  if (left.id > right.id) {
    return 1;
  }
  return 0;
}

/** Bot strength order: trumps beat plain cards. */
function playPower(card: Card): number {
  if (isTrump(card)) {
    return 100 + trumpRank(card);
  }
  return plainRank(card);
}

function pickLowest(cards: readonly Card[]): Card | null {
  let best: Card | null = null;
  for (const card of cards) {
    if (best === null) {
      best = card;
      continue;
    }
    const diff = playPower(card) - playPower(best);
    if (diff < 0 || (diff === 0 && compareId(card, best) < 0)) {
      best = card;
    }
  }
  return best;
}

function pickCheapestWinning(cards: readonly Card[]): Card | null {
  let best: Card | null = null;
  for (const card of cards) {
    if (best === null) {
      best = card;
      continue;
    }
    const diff = playPower(card) - playPower(best);
    if (diff < 0 || (diff === 0 && compareId(card, best) < 0)) {
      best = card;
    }
  }
  return best;
}

function pickHighestPoints(cards: readonly Card[]): Card | null {
  let best: Card | null = null;
  for (const card of cards) {
    if (best === null) {
      best = card;
      continue;
    }
    const diff = cardPoints(card) - cardPoints(best);
    if (diff > 0 || (diff === 0 && compareId(card, best) < 0)) {
      best = card;
    }
  }
  return best;
}

function pickHighestTrump(cards: readonly Card[]): Card | null {
  let best: Card | null = null;
  for (const card of cards) {
    if (best === null) {
      best = card;
      continue;
    }
    const diff = trumpRank(card) - trumpRank(best);
    if (diff > 0 || (diff === 0 && compareId(card, best) < 0)) {
      best = card;
    }
  }
  return best;
}

function pickHighestPlain(cards: readonly Card[]): Card | null {
  let best: Card | null = null;
  for (const card of cards) {
    if (best === null) {
      best = card;
      continue;
    }
    const diff = plainRank(card) - plainRank(best);
    if (diff > 0 || (diff === 0 && compareId(card, best) < 0)) {
      best = card;
    }
  }
  return best;
}

function winsTrick(
  trick: readonly PlayedCard[],
  seat: DokoSeat,
  card: Card,
): boolean {
  return trickWinner([...trick, { seat, card }]) === seat;
}

/** The documented deterministic bot policy, or null when it has no move. */
export function botMove(state: DokoState, seat: DokoSeat): DokoMove | null {
  if (!state || typeof state !== 'object' || !isSeat(seat)) {
    return null;
  }
  if (state.phase === 'scored') {
    return null;
  }
  const hand = handOf(state, seat);
  if (hand.length === 0) {
    return null;
  }
  if (state.phase === 'announce') {
    const side = partyOf(state, seat);
    const allowed = legalAnnouncements(state, seat);
    const trumps = hand.filter((card) => isTrump(card)).length;
    const dullen = hand.filter((card) => card && card.face === '10H').length;
    const aces = hand.filter(
      (card) => card && rankOf(card.face) === 'A',
    ).length;
    if (side === 're') {
      if (allowed.includes('re') && (trumps >= 7 || dullen >= 2)) {
        return { kind: 'announce', announcement: 're' };
      }
      if (
        allowed.includes('no90') &&
        state.announcements?.re === true &&
        trumps >= 8 &&
        dullen >= 2
      ) {
        return { kind: 'announce', announcement: 'no90' };
      }
    } else if (allowed.includes('kontra') && trumps >= 4 && aces >= 2) {
      return { kind: 'announce', announcement: 'kontra' };
    }
    return null;
  }
  if (state.phase !== 'play') {
    return null;
  }
  if (state.turn !== seat) {
    return null;
  }
  const legal = legalCards(state, seat);
  if (legal.length === 0) {
    return null;
  }
  const trick = Array.isArray(state.trick) ? state.trick : [];
  const trumps = legal.filter((card) => isTrump(card));
  const plain = legal.filter((card) => !isTrump(card));
  if (trick.length === 0) {
    if (trumps.length >= 4) {
      const card = pickHighestTrump(trumps);
      return card === null ? null : { kind: 'play', card };
    }
    const lead =
      plain.length > 0 ? pickHighestPlain(plain) : pickHighestTrump(trumps);
    return lead === null ? null : { kind: 'play', card: lead };
  }
  const position = trick.length;
  const currentWinner = trickWinner(trick);
  const ownParty = partyOf(state, seat);
  const announced = announcedSide(state);
  const partnerWinning =
    currentWinner !== seat &&
    announced !== null &&
    partyOf(state, currentWinner) === announced &&
    announced === ownParty;
  if (position >= 2 && partnerWinning) {
    const card = pickHighestPoints(legal);
    return card === null ? null : { kind: 'play', card };
  }
  const winning = legal.filter((card) => winsTrick(trick, seat, card));
  const trickPoints = trick.reduce(
    (sum, entry) => sum + cardPoints(entry.card),
    0,
  );
  if (position === 1) {
    if (trickPoints < 10) {
      const cheapWins = winning.filter((card) => cardPoints(card) <= 4);
      if (cheapWins.length > 0) {
        const card = pickCheapestWinning(cheapWins);
        return card === null ? null : { kind: 'play', card };
      }
    }
    const card = pickLowest(legal);
    return card === null ? null : { kind: 'play', card };
  }
  if (position === 2) {
    if (winning.length > 0) {
      const card = pickCheapestWinning(winning);
      return card === null ? null : { kind: 'play', card };
    }
    const card = pickLowest(legal);
    return card === null ? null : { kind: 'play', card };
  }
  if (trickPoints >= 10 && winning.length > 0) {
    const card = pickCheapestWinning(winning);
    return card === null ? null : { kind: 'play', card };
  }
  const card = pickLowest(legal);
  return card === null ? null : { kind: 'play', card };
}

/**
 * The next bot announcement pending in the announce phase, or null when no
 * bot has one left. Seats are scanned in order and the move is only returned
 * when `applyMove` accepts it, so an inapplicable bot proposal is skipped.
 */
export function pendingBotAnnouncement(
  state: DokoState,
): { seat: DokoSeat; move: DokoMove } | null {
  if (!state || state.phase !== 'announce') {
    return null;
  }
  for (const seat of [1, 2, 3] as const) {
    const move = botMove(state, seat);
    if (move === null || move.kind !== 'announce') {
      continue;
    }
    const next = applyMove(state, seat, move);
    if (next !== state) {
      return { seat, move };
    }
  }
  return null;
}

/**
 * Applies every pending bot announcement in seat order and returns the state.
 * Call before `continue` so play starts with the announcements the bots had
 * already decided on; no pending announcement survives the transition.
 */
export function drainBotAnnouncements(state: DokoState): DokoState {
  let current = state;
  let pending = pendingBotAnnouncement(current);
  while (pending !== null) {
    const next = applyMove(current, pending.seat, pending.move);
    if (next === current) {
      break;
    }
    current = next;
    pending = pendingBotAnnouncement(current);
  }
  return current;
}
