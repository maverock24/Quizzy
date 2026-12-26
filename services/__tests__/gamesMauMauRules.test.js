import { randomFromSeed } from '../random';
import { SUITS, fullDeck, rankOf, suitOf } from '../games/cardDeck';
import {
  HAND_SIZE,
  MAU_MAU_RANKS,
  MAU_MAU_SEATS,
  activeSuit,
  applyMove,
  botMove,
  dealMauMau,
  isPlayable,
  legalPlays,
  mauMauDeck,
  roundPoints,
  topCard,
} from '../games/mauMauRules';

/**
 * The Mau-Mau rules, one case per clause of the design's D8 and reading 6, in
 * the plan's order. Positions are laid out by hand: a rule is a claim about
 * one position, and a hand-built position states that claim in a line.
 */

const DECK = mauMauDeck();

/** One card of the 32-card deck by face id, e.g. `card('7H')`. */
function card(id) {
  const found = DECK.find((entry) => entry.id === id);
  if (!found) {
    throw new Error(`not a Mau-Mau card: ${id}`);
  }
  return found;
}

/**
 * A position: hands as face ids per seat, the discard as face ids with the
 * top last, and overrides for the rest of the state.
 */
function position(hands, discard = ['9C'], overrides = {}) {
  const { talon = [], ...rest } = overrides;
  return {
    hands: hands.map((ids) => ids.map(card)),
    talon: talon.map(card),
    discard: discard.map(card),
    turn: 0,
    wish: null,
    mauCalled: [false, false, false],
    phase: 'play',
    winner: null,
    ...rest,
  };
}

/** The face ids in a hand, for terse equality checks. */
function ids(cards) {
  return cards.map((entry) => entry.id);
}

it('mauMauDeck has the 32 cards from 7 to Ace in four suits', () => {
  expect(MAU_MAU_RANKS).toEqual(['A', 'K', 'Q', 'J', '10', '9', '8', '7']);
  expect(DECK).toHaveLength(32);
  expect(new Set(ids(DECK)).size).toBe(32);
  for (const rank of MAU_MAU_RANKS) {
    for (const suit of SUITS) {
      expect(DECK.some((entry) => entry.id === `${rank}${suit}`)).toBe(true);
    }
  }
  expect(DECK.every((entry) => rankOf(entry.face) !== null)).toBe(true);
  expect(DECK.every((entry) => suitOf(entry.face) !== null)).toBe(true);
  expect(DECK.some((entry) => rankOf(entry.face) === '6')).toBe(false);
  expect(ids(DECK)).toEqual(
    fullDeck()
      .filter((entry) => MAU_MAU_RANKS.includes(rankOf(entry.face)))
      .map((entry) => entry.id),
  );
});

it('dealMauMau deals five cards to three seats, one discard and sixteen talon cards', () => {
  const state = dealMauMau(randomFromSeed(7));

  expect(MAU_MAU_SEATS).toBe(3);
  expect(HAND_SIZE).toBe(5);
  expect(state.hands).toHaveLength(3);
  expect(state.hands.map((hand) => hand.length)).toEqual([5, 5, 5]);
  expect(state.discard).toHaveLength(1);
  expect(state.talon).toHaveLength(16);
  expect(
    new Set(ids([...state.hands.flat(), ...state.discard, ...state.talon]))
      .size,
  ).toBe(32);
  expect(state.turn).toBe(0);
  expect(state.wish).toBeNull();
  expect(state.mauCalled).toEqual([false, false, false]);
  expect(state.phase).toBe('play');
  expect(state.winner).toBeNull();
  expect(['7', '8', 'J']).not.toContain(rankOf(topCard(state).face));
});

it('dealMauMau puts a special opening card at the bottom and shows a plain top', () => {
  // A source that answers 0 leaves the canonical deck order untouched, so the
  // first card off the talon is JD, a special that has to be buried.
  const state = dealMauMau(() => 0);

  expect(topCard(state).id).toBe('10C');
  expect(rankOf(topCard(state).face)).toBe('10');
  expect(state.discard).toHaveLength(1);
  expect(state.talon).toHaveLength(16);
  expect(state.talon[state.talon.length - 1].id).toBe('JD');
  expect(['7', '8', 'J']).not.toContain(rankOf(topCard(state).face));
});

it('dealMauMau with the same seed deals the same hand', () => {
  const first = dealMauMau(randomFromSeed(7));
  const second = dealMauMau(randomFromSeed(7));
  const other = dealMauMau(randomFromSeed(8));

  expect(first).toEqual(second);
  expect(ids(first.hands[0])).not.toEqual(ids(other.hands[0]));
  expect(ids(first.talon)).not.toEqual(ids(other.talon));
});

it('isPlayable matches suit, matches rank and rejects a mismatch', () => {
  const state = position([['KC', '9H', 'KH', 'JS']], ['9C']);

  expect(activeSuit(state)).toBe('C');
  expect(isPlayable(state, card('KC'))).toBe(true);
  expect(isPlayable(state, card('9H'))).toBe(true);
  expect(isPlayable(state, card('KH'))).toBe(false);
  expect(isPlayable(state, card('JS'))).toBe(false);
  expect(ids(legalPlays(state))).toEqual(['KC', '9H']);
});

it('a Bube wish changes the active suit for the next player', () => {
  const state = position(
    [
      ['JH', '7D'],
      ['KS', 'QC', '9H'],
    ],
    ['9H'],
    { mauCalled: [true, false, false] },
  );

  const played = applyMove(state, { type: 'play', cardId: 'JH', wish: 'S' });

  expect(played.wish).toBe('S');
  expect(activeSuit(played)).toBe('S');
  expect(played.turn).toBe(1);
  // KS follows the wished spades; QC matches neither, and 9H would follow
  // the heart top if the wish did not overrule it.
  expect(isPlayable(played, card('KS'))).toBe(true);
  expect(isPlayable(played, card('QC'))).toBe(false);
  expect(isPlayable(played, card('9H'))).toBe(false);
});

it('applyMove plays a card, clears a wish and advances the turn', () => {
  // Wish S is open over a 9C top; 9H is legal on rank and does not match S.
  const state = position(
    [
      ['9H', '7D', '8D'],
      ['KS', 'QD'],
    ],
    ['9C'],
    { wish: 'S' },
  );

  const next = applyMove(state, { type: 'play', cardId: '9H' });

  expect(next).not.toBe(state);
  expect(ids(next.hands[0])).toEqual(['7D', '8D']);
  expect(ids(next.discard)).toEqual(['9C', '9H']);
  expect(topCard(next).id).toBe('9H');
  expect(next.wish).toBeNull();
  expect(activeSuit(next)).toBe('H');
  expect(next.turn).toBe(1);
  expect(next.phase).toBe('play');
});

it('applyMove refuses a card that does not match', () => {
  const state = position(
    [
      ['KH', '7D', '8S'],
      ['KS', 'QD'],
    ],
    ['9C'],
  );

  expect(applyMove(state, { type: 'play', cardId: 'KH' })).toBe(state);
  expect(applyMove(state, { type: 'play', cardId: 'AH' })).toBe(state);
  const finished = { ...state, phase: 'finished', winner: 1 };
  expect(applyMove(finished, { type: 'play', cardId: '7D' })).toBe(finished);
  expect(applyMove(finished, { type: 'draw' })).toBe(finished);
});

it('a 7 makes the next seat draw two and lose its turn, with no stacking', () => {
  const state = position(
    [
      ['7C', 'KH', 'QS'],
      ['KC', 'QC', 'JH'],
      ['AS', '9D', '8H'],
    ],
    ['9C'],
    { talon: ['AC', 'AH', 'AD', 'KD', 'QD'] },
  );

  const next = applyMove(state, { type: 'play', cardId: '7C' });

  expect(next.turn).toBe(2);
  expect(ids(next.hands[0])).toEqual(['KH', 'QS']);
  expect(ids(next.hands[1])).toEqual(['KC', 'QC', 'JH', 'AC', 'AH']);
  expect(ids(next.hands[2])).toEqual(['AS', '9D', '8H']);
  expect(ids(next.talon)).toEqual(['AD', 'KD', 'QD']);
  expect(topCard(next).id).toBe('7C');
  // No stacking: the victim lost its turn, and nothing is owed beyond the two.
  expect(ids(next.hands[1])).toHaveLength(5);
});

it('an 8 skips the next seat', () => {
  const state = position(
    [
      ['8C', 'KH', 'QS'],
      ['KC', 'QC'],
      ['AS', '9D'],
    ],
    ['9C'],
    { talon: ['AC', 'AH'] },
  );

  const next = applyMove(state, { type: 'play', cardId: '8C' });

  expect(next.turn).toBe(2);
  expect(ids(next.hands[1])).toEqual(['KC', 'QC']);
  expect(ids(next.talon)).toEqual(['AC', 'AH']);
  expect(next.wish).toBeNull();
});

it('playing a Bube stores the wished suit, and the majority suit when none is given', () => {
  // After JH leaves, the hand is KH, QS, QD: one each of H, S and D, so the
  // SUITS order C, S, H, D decides for spades.
  const state = position([['JH', 'KH', 'QS', 'QD']], ['9H']);

  const auto = applyMove(state, { type: 'play', cardId: 'JH' });
  expect(auto.wish).toBe('S');
  expect(activeSuit(auto)).toBe('S');

  const chosen = applyMove(state, { type: 'play', cardId: 'JH', wish: 'C' });
  expect(chosen.wish).toBe('C');
  expect(activeSuit(chosen)).toBe('C');

  // A clear majority beats the tie order.
  const diamonds = position([['JH', 'KH', 'QD', '8D', '7S']], ['9H']);
  const majority = applyMove(diamonds, { type: 'play', cardId: 'JH' });
  expect(majority.wish).toBe('D');
});

it('draw takes one card and passes only when no play is legal', () => {
  const stuck = position(
    [
      ['KH', 'QS'],
      ['KC', 'QD'],
    ],
    ['9C'],
    { talon: ['AC', 'AH', 'AD'] },
  );
  expect(legalPlays(stuck)).toEqual([]);

  const drawn = applyMove(stuck, { type: 'draw' });

  expect(ids(drawn.hands[0])).toEqual(['KH', 'QS', 'AC']);
  expect(ids(drawn.talon)).toEqual(['AH', 'AD']);
  expect(ids(drawn.discard)).toEqual(['9C']);
  expect(drawn.turn).toBe(1);

  const playing = position(
    [
      ['KC', 'QS'],
      ['KH', 'QD'],
    ],
    ['9C'],
    { talon: ['AC', 'AH'] },
  );
  expect(legalPlays(playing).map((entry) => entry.id)).toEqual(['KC']);
  expect(applyMove(playing, { type: 'draw' })).toBe(playing);
});

it('an empty talon recycles the discard minus its top card in reverse order', () => {
  const state = position(
    [
      ['9S', '8D'],
      ['KC', 'QD'],
    ],
    ['9C', 'AS', 'KD', 'QH'],
  );

  const next = applyMove(state, { type: 'draw' });

  // The card just under the QH top comes first: KD, then AS, then 9C.
  expect(ids(next.hands[0])).toEqual(['9S', '8D', 'KD']);
  expect(ids(next.talon)).toEqual(['AS', '9C']);
  // The recycled cards move under the talon; only the top discard stays.
  expect(ids(next.discard)).toEqual(['QH']);
  expect(topCard(next).id).toBe('QH');
  expect(next.turn).toBe(1);
});

it('an empty hand wins and playing the penultimate card without Mau draws two', () => {
  const winning = position([['KC'], ['KH', 'QS'], ['QD', '8S', '7H']], ['9C'], {
    talon: ['AC', 'AH', 'AD'],
  });

  const won = applyMove(winning, { type: 'play', cardId: 'KC' });

  expect(won.phase).toBe('finished');
  expect(won.winner).toBe(0);
  expect(won.hands[0]).toEqual([]);
  expect(legalPlays(won)).toEqual([]);
  expect(botMove(won, 0)).toBeNull();
  // No penalty draw: the hand was empty, not one card.
  expect(ids(won.talon)).toEqual(['AC', 'AH', 'AD']);

  const penultimate = position(
    [
      ['KC', 'QS'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
    { talon: ['AC', 'AH', 'AD'] },
  );

  const caught = applyMove(penultimate, { type: 'play', cardId: 'KC' });

  expect(caught.phase).toBe('play');
  expect(caught.winner).toBeNull();
  expect(ids(caught.hands[0])).toEqual(['QS', 'AC', 'AH']);
  expect(ids(caught.talon)).toEqual(['AD']);
  expect(caught.turn).toBe(1);
});

it('a Mau call is accepted only at two cards and prevents the penalty', () => {
  const atFive = position(
    [
      ['KC', 'QS', '7D', '8D', '9D'],
      ['KH', 'QH'],
      ['JS', '10S'],
    ],
    ['9C'],
  );
  expect(applyMove(atFive, { type: 'mau' })).toBe(atFive);

  const atOne = position([['KC'], ['KH', 'QD'], ['9D', '7H']], ['9C']);
  expect(applyMove(atOne, { type: 'mau' })).toBe(atOne);

  const atTwo = position(
    [
      ['KC', 'QS'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  const called = applyMove(atTwo, { type: 'mau' });

  expect(called).not.toBe(atTwo);
  expect(called.mauCalled).toEqual([true, false, false]);
  expect(atTwo.mauCalled).toEqual([false, false, false]);
  expect(applyMove(called, { type: 'mau' })).toBe(called);

  const saved = applyMove(called, { type: 'play', cardId: 'KC' });

  expect(ids(saved.hands[0])).toEqual(['QS']);
  expect(saved.mauCalled).toEqual([false, false, false]);
  expect(saved.turn).toBe(1);
  expect(saved.phase).toBe('play');

  // Only the seat on turn can call Mau, and only for its own hand.
  const otherTurn = position(
    [
      ['KH', 'QD'],
      ['KC', 'QS'],
      ['9D', '7H'],
    ],
    ['9C'],
    { turn: 1 },
  );
  const otherCalled = applyMove(otherTurn, { type: 'mau' });
  expect(otherCalled.mauCalled).toEqual([false, true, false]);
});

it('botMove calls Mau first, plays a legal card, draws when stuck and wishes the majority suit', () => {
  const twoCards = position(
    [
      ['KC', 'QS'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  expect(botMove(twoCards, 0)).toEqual({ type: 'mau' });

  // A suit match beats a rank-only match.
  const suitFirst = position(
    [
      ['9H', 'KC', 'QS'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  expect(botMove(suitFirst, 0)).toEqual({ type: 'play', cardId: 'KC' });

  // Among suit matches an 8 goes out before a 7 before a Bube before a plain
  // card, and a Bube carries the majority suit of what is left.
  const plain = position(
    [
      ['KC', 'QS', 'JH'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  expect(botMove(plain, 0)).toEqual({ type: 'play', cardId: 'KC' });

  const plainTwo = position(
    [
      ['QC', 'KC', 'JH'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  expect(botMove(plainTwo, 0)).toEqual({ type: 'play', cardId: 'KC' });

  const specials = position(
    [
      ['KC', '8C', '7C', 'JC'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  expect(botMove(specials, 0)).toEqual({ type: 'play', cardId: '8C' });

  const sevens = position(
    [
      ['KC', '7C', 'JC'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  expect(botMove(sevens, 0)).toEqual({ type: 'play', cardId: '7C' });

  const bube = position(
    [
      ['KC', 'JC', 'QS'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  // Clubs and spades tie at one each in the remaining hand; SUITS order gives C.
  expect(botMove(bube, 0)).toEqual({
    type: 'play',
    cardId: 'JC',
    wish: 'C',
  });

  const stuck = position(
    [
      ['KH', 'QS', '8D'],
      ['QC', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
    { talon: ['AC', 'AH'] },
  );
  expect(botMove(stuck, 0)).toEqual({ type: 'draw' });

  // With Mau already called the bot plays on instead of calling again.
  const alreadyCalled = position(
    [
      ['KC', 'QS'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
    { mauCalled: [true, false, false] },
  );
  expect(botMove(alreadyCalled, 0)).toEqual({ type: 'play', cardId: 'KC' });
});

it("botMove returns null on another seat's turn and after the hand ends", () => {
  const open = position(
    [
      ['KC', 'QS'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );

  expect(botMove(open, 1)).toBeNull();
  expect(botMove(open, 2)).toBeNull();
  expect(botMove(open, 0)).not.toBeNull();

  const finished = position([[], ['KH', 'QD'], ['9D', '7H']], ['9C'], {
    phase: 'finished',
    winner: 0,
  });
  expect(botMove(finished, 0)).toBeNull();
  expect(botMove(finished, 1)).toBeNull();
});

it("roundPoints is the bots' card count on a human win and zero otherwise", () => {
  const humanWins = position([[], ['KH', 'QS'], ['QD', '8S', '7H']], ['9C'], {
    phase: 'finished',
    winner: 0,
  });

  expect(roundPoints(humanWins, 0)).toBe(5);
  expect(roundPoints(humanWins, 1)).toBe(0);
  expect(roundPoints(humanWins, 2)).toBe(0);

  const botWins = position([['KH', 'QS'], [], ['QD', '8S']], ['9C'], {
    phase: 'finished',
    winner: 1,
  });

  expect(roundPoints(botWins, 0)).toBe(0);
  expect(roundPoints(botWins, 1)).toBe(4);
  expect(roundPoints(botWins, 2)).toBe(0);

  const open = position([['KH', 'QS'], ['KC'], ['QD']], ['9C']);
  expect(roundPoints(open, 0)).toBe(0);
});

it('applyMove never mutates the state it was given', () => {
  const playState = position(
    [
      ['9H', '7D', '8S'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
    { talon: ['AC', 'AH', 'AD'] },
  );
  const playBefore = JSON.stringify(playState);
  const played = applyMove(playState, { type: 'play', cardId: '9H' });
  expect(JSON.stringify(playState)).toBe(playBefore);
  expect(played).not.toBe(playState);
  expect(played.hands).not.toBe(playState.hands);
  expect(played.discard).not.toBe(playState.discard);
  expect(played.talon).not.toBe(playState.talon);
  expect(played.mauCalled).not.toBe(playState.mauCalled);

  const drawState = position(
    [
      ['KH', 'QS', '8S'],
      ['KC', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
    { talon: ['AC', 'AH'] },
  );
  const drawBefore = JSON.stringify(drawState);
  const drawn = applyMove(drawState, { type: 'draw' });
  expect(drawn).not.toBe(drawState);
  expect(JSON.stringify(drawState)).toBe(drawBefore);

  const mauState = position(
    [
      ['KC', 'QS'],
      ['KH', 'QD'],
      ['9D', '7H'],
    ],
    ['9C'],
  );
  const mauBefore = JSON.stringify(mauState);
  const called = applyMove(mauState, { type: 'mau' });
  expect(called.mauCalled).not.toBe(mauState.mauCalled);
  expect(JSON.stringify(mauState)).toBe(mauBefore);
  expect(mauState.mauCalled).toEqual([false, false, false]);

  const sevenState = position(
    [
      ['7C', 'KH', 'QS'],
      ['KC', 'QC', 'JH'],
      ['AS', '9D', '8H'],
    ],
    ['9C'],
    { talon: ['AC', 'AH', 'AD'] },
  );
  const sevenBefore = JSON.stringify(sevenState);
  applyMove(sevenState, { type: 'play', cardId: '7C' });
  expect(JSON.stringify(sevenState)).toBe(sevenBefore);

  const dealt = dealMauMau(randomFromSeed(7));
  const dealtBefore = JSON.stringify(dealt);
  const plays = legalPlays(dealt);
  if (plays.length > 0) {
    applyMove(dealt, { type: 'play', cardId: plays[0].id });
  } else {
    applyMove(dealt, { type: 'draw' });
  }
  expect(JSON.stringify(dealt)).toBe(dealtBefore);
});
