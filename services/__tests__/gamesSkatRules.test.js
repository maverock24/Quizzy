import {
  SKAT_BID_VALUES,
  applyMove,
  botMove,
  cardPoints,
  dealSkat,
  gameValue,
  legalBids,
  legalCards,
  matadors,
  nextBid,
  scoreRound,
  skatDeck,
  trickWinner,
} from '../games/skatRules';
import { randomFromSeed } from '../random';

function card(face) {
  return { id: face, face, copy: 0 };
}

function cardsOf(faces) {
  return faces.map(card);
}

function idsOf(cards) {
  return cards.map((entry) => entry.id);
}

function stateOf(overrides = {}) {
  return {
    dealer: 2,
    hands: [[], [], []],
    skat: [],
    phase: 'play',
    bid: { value: 0, holder: null, turn: 0, passed: [] },
    declarer: null,
    contract: null,
    trick: [],
    leader: 0,
    tricks: [],
    points: [0, 0, 0],
    ...overrides,
  };
}

function suit(suitName, extra = {}) {
  return {
    kind: 'suit',
    suit: suitName,
    hand: false,
    schneider: false,
    schwarz: false,
    ...extra,
  };
}

function grand(extra = {}) {
  return {
    kind: 'grand',
    hand: false,
    schneider: false,
    schwarz: false,
    ...extra,
  };
}

function nullContract(hand = false) {
  return { kind: 'null', hand };
}

function winnerOf(contract, faces) {
  const state = stateOf({ contract });
  const trick = faces.map((face, seat) => ({ seat, card: card(face) }));
  return trickWinner(state, trick);
}

function playState({ contract, declarer = 0, leader = 0, trick, hands }) {
  return stateOf({
    phase: 'play',
    contract,
    declarer,
    leader,
    trick,
    hands,
  });
}

/** Dealer 2 deals so seat 0 (human) is forehand; passes by 1 and 2 then bid 18. */
function humanWinsAuction(seed) {
  let state = dealSkat(2, randomFromSeed(seed));
  state = applyMove(state, 1, { kind: 'pass' });
  state = applyMove(state, 2, { kind: 'pass' });
  state = applyMove(state, 0, { kind: 'bid', value: 18 });
  return state;
}

const DEFAULT_DECLARER_FACES = [
  'JC',
  'AD',
  'KD',
  'QD',
  '10D',
  '9D',
  '8D',
  '7D',
  'AS',
  'KS',
];

/** A finished 10-trick state with controlled card points and matadors. */
function scoredState({
  declarer = 0,
  contract,
  declarerCardPoints,
  declarerTricks = 7,
  bidValue = 18,
  skatFaces = ['7H', '8H'],
  declarerFaces = DEFAULT_DECLARER_FACES,
}) {
  const skat = cardsOf(skatFaces);
  const played = cardsOf(declarerFaces);
  const skatPoints = skat.reduce((sum, entry) => sum + cardPoints(entry), 0);
  const points = [0, 0, 0];
  points[declarer] = Math.max(0, declarerCardPoints - skatPoints);
  const used = new Set([...skatFaces, ...declarerFaces]);
  const leftover = skatDeck().filter((entry) => !used.has(entry.face));
  let cursor = 0;
  const others = [0, 1, 2].filter((seat) => seat !== declarer);
  const tricks = [];
  for (let index = 0; index < 10; index += 1) {
    const winner = index < declarerTricks ? declarer : (declarer + 1) % 3;
    const trickCards = [
      { seat: others[0], card: leftover[cursor] },
      { seat: declarer, card: played[index] },
      { seat: others[1], card: leftover[cursor + 1] },
    ];
    cursor += 2;
    tricks.push({ cards: trickCards, winner, points: 0 });
  }
  return stateOf({
    phase: 'scored',
    declarer,
    contract,
    bid: { value: bidValue, holder: declarer, turn: declarer, passed: [] },
    skat,
    tricks,
    points,
  });
}

/** Play every remaining trick through botMove and applyMove. */
function playToEnd(initial) {
  let state = initial;
  for (let step = 0; step < 40; step += 1) {
    if (state.phase !== 'play') {
      return state;
    }
    const seat = (state.leader + state.trick.length) % 3;
    const move = botMove(state, seat);
    expect(move).not.toBeNull();
    const next = applyMove(state, seat, move);
    expect(next).not.toBe(state);
    state = next;
  }
  return state;
}

describe('skatRules', () => {
  it('builds the bid table from base times multiplier starting at 18', () => {
    const expected = new Set([23, 35, 46, 59]);
    for (const base of [9, 10, 11, 12]) {
      for (let multiplier = 2; multiplier <= 24; multiplier += 1) {
        expected.add(base * multiplier);
      }
    }
    for (let multiplier = 1; multiplier <= 24; multiplier += 1) {
      expected.add(24 * multiplier);
    }
    const sorted = [...expected]
      .filter((value) => value >= 18)
      .sort((a, b) => a - b);
    expect(SKAT_BID_VALUES).toEqual(sorted);
    expect(SKAT_BID_VALUES[0]).toBe(18);
    expect(new Set(SKAT_BID_VALUES).size).toBe(SKAT_BID_VALUES.length);
    expect(SKAT_BID_VALUES).toEqual([...SKAT_BID_VALUES].sort((a, b) => a - b));
    expect(nextBid(0)).toBe(18);
    expect(nextBid(18)).toBe(20);
    expect(nextBid(22)).toBe(23);
    expect(nextBid(23)).toBe(24);
    expect(nextBid(576)).toBeNull();
  });

  it('deals 10 cards to each seat and 2 to the skat from a seeded deal', () => {
    const state = dealSkat(2, randomFromSeed(42));
    expect(state.hands.map((hand) => hand.length)).toEqual([10, 10, 10]);
    expect(state.skat).toHaveLength(2);
    const all = [...state.hands.flat(), ...state.skat];
    expect(all).toHaveLength(32);
    expect(new Set(idsOf(all)).size).toBe(32);
    const skatRanks = ['A', 'K', 'Q', 'J', '10', '9', '8', '7'];
    expect(
      all.every((entry) => skatRanks.includes(String(entry.face).slice(0, -1))),
    ).toBe(true);
    const again = dealSkat(2, randomFromSeed(42));
    expect(again.hands.map(idsOf)).toEqual(state.hands.map(idsOf));
    expect(idsOf(again.skat)).toEqual(idsOf(state.skat));
    const other = dealSkat(2, randomFromSeed(43));
    expect(other.hands.map(idsOf)).not.toEqual(state.hands.map(idsOf));
  });

  it('moves forehand one seat each time the dealer rotates', () => {
    expect(dealSkat(0, randomFromSeed(1)).leader).toBe(1);
    expect(dealSkat(1, randomFromSeed(1)).leader).toBe(2);
    expect(dealSkat(2, randomFromSeed(1)).leader).toBe(0);
    const state = dealSkat(2, randomFromSeed(1));
    expect(state.dealer).toBe(2);
    expect(state.leader).toBe(0);
    expect(state.trick).toEqual([]);
  });

  it('requires following the led suit while it is held', () => {
    const state = playState({
      contract: suit('C'),
      trick: [{ seat: 0, card: card('9H') }],
      hands: [[], cardsOf(['7H', '8H', '7S', 'AC']), []],
    });
    expect(idsOf(legalCards(state, 1))).toEqual(['7H', '8H']);
  });

  it('requires a trump when a trump is led', () => {
    const state = playState({
      contract: suit('C'),
      trick: [{ seat: 0, card: card('JD') }],
      hands: [[], cardsOf(['JH', 'AC', '7H', '9S']), []],
    });
    expect(idsOf(legalCards(state, 1))).toEqual(['JH', 'AC']);
  });

  it('forbids discarding a trump while a plain suit is held', () => {
    const state = playState({
      contract: suit('C'),
      trick: [{ seat: 0, card: card('9H') }],
      hands: [[], cardsOf(['7H', 'AC', '7S']), []],
    });
    const legal = idsOf(legalCards(state, 1));
    expect(legal).toEqual(['7H']);
    expect(legal).not.toContain('AC');
  });

  it('trumps every suit game with the jacks in club, spade, heart, diamond order', () => {
    for (const suitName of ['C', 'S', 'H', 'D']) {
      const contract = suit(suitName);
      const aceOfTrump = `A${suitName}`;
      expect(winnerOf(contract, ['JC', 'JS', aceOfTrump])).toBe(0);
      expect(winnerOf(contract, ['JS', 'JH', 'JD'])).toBe(0);
      expect(winnerOf(contract, ['JH', 'JD', aceOfTrump])).toBe(0);
      expect(winnerOf(contract, ['JD', aceOfTrump])).toBe(0);
    }
    const contract = suit('H');
    expect(winnerOf(contract, ['JC', 'JS'])).toBe(0);
    expect(winnerOf(contract, ['JS', 'JH'])).toBe(0);
    expect(winnerOf(contract, ['JH', 'JD'])).toBe(0);
  });

  it('ranks the trump suit ace above ten above king above queen above nine', () => {
    const contract = suit('H');
    const pairs = [
      ['AH', '10H'],
      ['10H', 'KH'],
      ['KH', 'QH'],
      ['QH', '9H'],
      ['9H', '8H'],
      ['8H', '7H'],
    ];
    for (const [higher, lower] of pairs) {
      expect(winnerOf(contract, [higher, lower])).toBe(0);
    }
  });

  it('gives Grand the four jacks as its only trumps', () => {
    const contract = grand();
    expect(winnerOf(contract, ['JD', 'AS'])).toBe(0);
    expect(winnerOf(contract, ['AS', '10H'])).toBe(0);
    expect(winnerOf(contract, ['JC', 'JD'])).toBe(0);
    const state = playState({
      contract,
      trick: [{ seat: 0, card: card('JC') }],
      hands: [[], cardsOf(['JD', 'AS']), []],
    });
    expect(idsOf(legalCards(state, 1))).toEqual(['JD']);
  });

  it('gives Null no trumps and the ace-high order', () => {
    const contract = nullContract(false);
    expect(winnerOf(contract, ['AS', 'JC'])).toBe(0);
    const pairs = [
      ['AC', 'KC'],
      ['KC', 'QC'],
      ['QC', 'JC'],
      ['JC', '10C'],
      ['10C', '9C'],
      ['9C', '8C'],
      ['8C', '7C'],
    ];
    for (const [higher, lower] of pairs) {
      expect(winnerOf(contract, [higher, lower])).toBe(0);
    }
  });

  it('awards the trick to the highest trump or the highest led-suit card', () => {
    const contract = suit('H');
    expect(winnerOf(contract, ['10C', '7H', 'AC'])).toBe(1);
    expect(winnerOf(contract, ['10C', 'AS', 'AC'])).toBe(2);
  });

  it('counts 120 card points across the 32-card deck', () => {
    const deck = skatDeck();
    expect(deck).toHaveLength(32);
    expect(new Set(deck.map((entry) => entry.face)).size).toBe(32);
    expect(deck.reduce((sum, entry) => sum + cardPoints(entry), 0)).toBe(120);
    expect(cardPoints(card('AS'))).toBe(11);
    expect(cardPoints(card('10H'))).toBe(10);
    expect(cardPoints(card('KC'))).toBe(4);
    expect(cardPoints(card('QH'))).toBe(3);
    expect(cardPoints(card('JD'))).toBe(2);
    for (const face of ['7C', '8S', '9H']) {
      expect(cardPoints(card(face))).toBe(0);
    }
  });

  it('lets the declarer pick up the skat and discard exactly two cards', () => {
    const state = humanWinsAuction(11);
    expect(state.phase).toBe('discard');
    expect(state.declarer).toBe(0);
    const skatBefore = state.skat;
    const declared = applyMove(state, 0, {
      kind: 'declare',
      contract: grand(),
    });
    expect(declared).not.toBe(state);
    expect(declared.phase).toBe('discard');
    expect(declared.hands[0]).toHaveLength(12);
    expect(declared.skat).toEqual(skatBefore);
    const picks = [declared.hands[0][0], declared.hands[0][1]];
    const discarded = applyMove(declared, 0, {
      kind: 'discard',
      cards: picks,
    });
    expect(discarded).not.toBe(declared);
    expect(discarded.phase).toBe('play');
    expect(discarded.hands[0]).toHaveLength(10);
    expect(idsOf(discarded.skat)).toEqual([picks[0].id, picks[1].id]);
    expect(
      discarded.hands[0].some((entry) =>
        picks.some((pick) => pick.id === entry.id),
      ),
    ).toBe(false);
  });

  it('counts the skat points for the declarer at settlement', () => {
    let state = humanWinsAuction(21);
    state = applyMove(state, 0, { kind: 'declare', contract: grand() });
    const sorted = [...state.hands[0]].sort(
      (a, b) => cardPoints(b) - cardPoints(a),
    );
    const picks = [sorted[0], sorted[1]];
    const skatPoints = picks.reduce((sum, entry) => sum + cardPoints(entry), 0);
    expect(skatPoints).toBeGreaterThan(0);
    state = applyMove(state, 0, { kind: 'discard', cards: picks });
    expect(idsOf(state.skat)).toEqual([picks[0].id, picks[1].id]);
    state = playToEnd(state);
    expect(state.phase).toBe('scored');
    expect(state.tricks).toHaveLength(10);
    const scored = scoreRound(state);
    expect(scored.declarer).toBe(0);
    expect(scored.declarerPoints).toBe(state.points[0] + skatPoints);
  });

  it('keeps the original ten cards in a Hand game and still counts the unseen skat', () => {
    let state = humanWinsAuction(31);
    const originalIds = idsOf(state.hands[0]);
    const originalSkat = idsOf(state.skat);
    state = applyMove(state, 0, {
      kind: 'declare',
      contract: suit('H', { hand: true }),
    });
    expect(state.phase).toBe('play');
    expect(state.hands[0]).toHaveLength(10);
    expect(idsOf(state.hands[0])).toEqual(originalIds);
    expect(idsOf(state.skat)).toEqual(originalSkat);
    const skatPoints = state.skat.reduce(
      (sum, entry) => sum + cardPoints(entry),
      0,
    );
    state = playToEnd(state);
    expect(state.phase).toBe('scored');
    expect(state.tricks).toHaveLength(10);
    const scored = scoreRound(state);
    expect(scored.declarer).toBe(0);
    expect(scored.declarerPoints).toBe(state.points[0] + skatPoints);

    // The unseen skat still scores its 2 points, but a skat jack must not
    // lengthen the matador run in a Hand game: 10 x (1 + 1 + 1) = 30.
    const synthetic = scoredState({
      contract: suit('H', { hand: true }),
      declarerCardPoints: 61,
      declarerTricks: 7,
      skatFaces: ['JS', '7H'],
    });
    const syntheticScored = scoreRound(synthetic);
    expect(syntheticScored.declarerPoints).toBe(61);
    expect(syntheticScored.humanPoints).toBe(30);
  });

  it('counts matadors as the opening run from the club jack, with and without', () => {
    expect(matadors(cardsOf(['JC', 'JS', 'JH']))).toBe(3);
    expect(matadors(cardsOf(['JC', 'JS', 'JH', 'JD']))).toBe(4);
    expect(matadors(cardsOf(['JC', 'JH', 'JD']))).toBe(1);
    expect(matadors(cardsOf(['JH', 'JD']))).toBe(2);
    expect(matadors(cardsOf(['JS', 'JH', 'JD']))).toBe(1);
    expect(matadors(cardsOf([]))).toBe(4);
    expect(matadors(cardsOf(['JC']))).toBe(1);
    expect(matadors(cardsOf(['JS']))).toBe(1);
  });

  it('multiplies the base by matadors, game, hand, schneider and schwarz', () => {
    const cards = cardsOf(['JC', 'JS']);
    const none = { schneider: false, schwarz: false };
    const bases = [
      ['D', 9],
      ['H', 10],
      ['S', 11],
      ['C', 12],
    ];
    for (const [suitName, base] of bases) {
      expect(gameValue(suit(suitName), cards, none)).toBe(base * 3);
    }
    expect(gameValue(grand(), cards, none)).toBe(24 * 3);
    expect(gameValue(suit('C', { hand: true }), cards, none)).toBe(12 * 4);
    expect(
      gameValue(
        suit('H', { hand: true, schneider: true, schwarz: true }),
        cards,
        { schneider: true, schwarz: true },
      ),
    ).toBe(10 * 8);
  });

  it('values Null at 23, and 35 when hand', () => {
    const none = { schneider: false, schwarz: false };
    expect(gameValue(nullContract(false), [], none)).toBe(23);
    expect(gameValue(nullContract(true), [], none)).toBe(35);
    const win = scoredState({
      contract: nullContract(false),
      declarerCardPoints: 0,
      declarerTricks: 0,
      bidValue: 18,
    });
    expect(scoreRound(win).humanPoints).toBe(23);
    const lose = scoredState({
      contract: nullContract(false),
      declarerCardPoints: 30,
      declarerTricks: 1,
      bidValue: 18,
    });
    expect(scoreRound(lose).humanPoints).toBe(-23);
  });

  it('lets the declarer win at 61 and lose at 60', () => {
    const contract = suit('D');
    const win = scoredState({
      contract,
      declarerCardPoints: 61,
      declarerTricks: 7,
    });
    expect(scoreRound(win)).toEqual({
      declarer: 0,
      declarerPoints: 61,
      humanPoints: 18,
    });
    const lose = scoredState({
      contract,
      declarerCardPoints: 60,
      declarerTricks: 6,
    });
    expect(scoreRound(lose)).toEqual({
      declarer: 0,
      declarerPoints: 60,
      humanPoints: -18,
    });
    const defenderWin = scoredState({
      contract,
      declarer: 1,
      declarerCardPoints: 61,
      declarerTricks: 7,
    });
    expect(scoreRound(defenderWin).humanPoints).toBe(-18);
    const defenderLose = scoredState({
      contract,
      declarer: 1,
      declarerCardPoints: 60,
      declarerTricks: 6,
    });
    expect(scoreRound(defenderLose).humanPoints).toBe(18);
  });

  it('adds the schneider multiplier at 90 and marks the declarer schneider at 30 or fewer', () => {
    const contract = suit('H');
    const at90 = scoredState({
      contract,
      declarerCardPoints: 90,
      declarerTricks: 7,
    });
    expect(scoreRound(at90).humanPoints).toBe(30);
    const at89 = scoredState({
      contract,
      declarerCardPoints: 89,
      declarerTricks: 7,
    });
    expect(scoreRound(at89).humanPoints).toBe(20);
    const at30 = scoredState({
      contract,
      declarerCardPoints: 30,
      declarerTricks: 3,
    });
    expect(scoreRound(at30).humanPoints).toBe(-30);
    const at31 = scoredState({
      contract,
      declarerCardPoints: 31,
      declarerTricks: 3,
    });
    expect(scoreRound(at31).humanPoints).toBe(-20);
    const defenderAt30 = scoredState({
      contract,
      declarer: 1,
      declarerCardPoints: 30,
      declarerTricks: 3,
    });
    expect(scoreRound(defenderAt30).humanPoints).toBe(30);
  });

  it('adds the schwarz multiplier for taking every trick', () => {
    const contract = suit('H');
    const allTricks = scoredState({
      contract,
      declarerCardPoints: 120,
      declarerTricks: 10,
    });
    expect(scoreRound(allTricks).humanPoints).toBe(40);
    const nineTricks = scoredState({
      contract,
      declarerCardPoints: 120,
      declarerTricks: 9,
    });
    expect(scoreRound(nineTricks).humanPoints).toBe(30);
    const noneTricks = scoredState({
      contract,
      declarerCardPoints: 0,
      declarerTricks: 0,
    });
    expect(scoreRound(noneTricks).humanPoints).toBe(-40);
    const oneTrick = scoredState({
      contract,
      declarerCardPoints: 0,
      declarerTricks: 1,
    });
    expect(scoreRound(oneTrick).humanPoints).toBe(-30);
  });

  it('scores a lost overbid at twice the lowest multiple that met the bid', () => {
    const contract = suit('C', { hand: true });
    const hand = cardsOf(DEFAULT_DECLARER_FACES);
    expect(
      gameValue(contract, hand, { schneider: false, schwarz: false }),
    ).toBe(36);
    const state = scoredState({
      contract,
      declarerCardPoints: 74,
      declarerTricks: 7,
      bidValue: 46,
      skatFaces: ['QH', '7H'],
    });
    const scored = scoreRound(state);
    expect(scored.declarerPoints).toBe(74);
    expect(scored.humanPoints).toBe(-96);
  });

  it('ends three passes in Ramsch with jack-only trumps', () => {
    let state = dealSkat(2, randomFromSeed(5));
    expect(state.phase).toBe('bidding');
    for (let pass = 0; pass < 3; pass += 1) {
      state = applyMove(state, state.bid.turn, { kind: 'pass' });
    }
    expect(state.phase).toBe('play');
    expect(state.contract).toEqual({ kind: 'ramsch' });
    expect(state.declarer).toBeNull();
    expect(state.leader).toBe(0);
    expect(state.skat).toHaveLength(2);
    expect(state.hands.map((hand) => hand.length)).toEqual([10, 10, 10]);
    expect(
      trickWinner(state, [
        { seat: 0, card: card('AS') },
        { seat: 1, card: card('JD') },
      ]),
    ).toBe(1);
    expect(
      trickWinner(state, [
        { seat: 0, card: card('AS') },
        { seat: 1, card: card('10H') },
      ]),
    ).toBe(0);
    expect(
      trickWinner(state, [
        { seat: 0, card: card('9C') },
        { seat: 1, card: card('JH') },
        { seat: 2, card: card('10C') },
      ]),
    ).toBe(1);
  });

  it('charges the highest Ramsch total the difference to each opponent', () => {
    const humanLoses = stateOf({
      phase: 'scored',
      contract: { kind: 'ramsch' },
      declarer: null,
      points: [50, 40, 30],
    });
    expect(scoreRound(humanLoses)).toEqual({
      declarer: null,
      declarerPoints: -1,
      humanPoints: -30,
    });
    const otherLoses = stateOf({
      phase: 'scored',
      contract: { kind: 'ramsch' },
      declarer: null,
      points: [40, 50, 30],
    });
    expect(scoreRound(otherLoses)).toEqual({
      declarer: null,
      declarerPoints: -1,
      humanPoints: 10,
    });
    const tiedLosers = stateOf({
      phase: 'scored',
      contract: { kind: 'ramsch' },
      declarer: null,
      points: [30, 50, 50],
    });
    expect(scoreRound(tiedLosers).humanPoints).toBe(40);
  });

  it('returns the same state for an illegal bid, discard, declaration or play', () => {
    const bidding = dealSkat(2, randomFromSeed(7));
    expect(applyMove(bidding, 1, { kind: 'bid', value: 20 })).toBe(bidding);
    expect(applyMove(bidding, 0, { kind: 'bid', value: 18 })).toBe(bidding);
    expect(applyMove(bidding, 1, { kind: 'declare', contract: grand() })).toBe(
      bidding,
    );
    expect(
      applyMove(bidding, 1, { kind: 'play', card: bidding.hands[1][0] }),
    ).toBe(bidding);

    const discardPhase = humanWinsAuction(8);
    expect(
      applyMove(discardPhase, 1, { kind: 'declare', contract: grand() }),
    ).toBe(discardPhase);
    const declaredSchneider = applyMove(discardPhase, 0, {
      kind: 'declare',
      contract: suit('C', { hand: false, schneider: true }),
    });
    expect(declaredSchneider).not.toBe(discardPhase);
    expect(declaredSchneider.contract).toEqual(
      suit('C', { hand: false, schneider: true }),
    );
    const declaredSchwarz = applyMove(discardPhase, 0, {
      kind: 'declare',
      contract: grand({ hand: false, schwarz: true }),
    });
    expect(declaredSchwarz).not.toBe(discardPhase);
    expect(declaredSchwarz.contract).toEqual(
      grand({ hand: false, schwarz: true }),
    );
    expect(
      applyMove(discardPhase, 0, {
        kind: 'declare',
        contract: { kind: 'ramsch' },
      }),
    ).toBe(discardPhase);
    expect(
      applyMove(discardPhase, 0, {
        kind: 'discard',
        cards: [discardPhase.hands[0][0], discardPhase.hands[0][1]],
      }),
    ).toBe(discardPhase);

    const declared = applyMove(discardPhase, 0, {
      kind: 'declare',
      contract: grand(),
    });
    expect(declared).not.toBe(discardPhase);
    const hand12 = declared.hands[0];
    expect(applyMove(declared, 0, { kind: 'declare', contract: grand() })).toBe(
      declared,
    );
    expect(
      applyMove(declared, 0, {
        kind: 'discard',
        cards: [hand12[0], hand12[0]],
      }),
    ).toBe(declared);
    const notHeld = skatDeck().find(
      (entry) => !hand12.some((own) => own.id === entry.id),
    );
    expect(
      applyMove(declared, 0, {
        kind: 'discard',
        cards: [hand12[0], notHeld],
      }),
    ).toBe(declared);
    expect(
      applyMove(declared, 0, { kind: 'discard', cards: [hand12[0]] }),
    ).toBe(declared);
    expect(
      applyMove(declared, 1, {
        kind: 'discard',
        cards: [hand12[0], hand12[1]],
      }),
    ).toBe(declared);

    const follow = playState({
      contract: suit('C'),
      trick: [{ seat: 0, card: card('9H') }],
      hands: [[], cardsOf(['7H', '7S', 'JC']), []],
    });
    expect(applyMove(follow, 1, { kind: 'play', card: card('7S') })).toBe(
      follow,
    );
    expect(applyMove(follow, 1, { kind: 'play', card: card('AD') })).toBe(
      follow,
    );
    expect(applyMove(follow, 2, { kind: 'play', card: card('7S') })).toBe(
      follow,
    );
  });

  it("passes when the next bid is above the bot's own game value", () => {
    const weakHand = cardsOf([
      '7D',
      '8D',
      '9D',
      '7H',
      '8H',
      '9H',
      '7S',
      '8S',
      '7C',
      '8C',
    ]);
    // No jacks, no ace, no king or ten: best suit H is 10 x (1 + 1) = 20 and
    // Null is 23, so the bot's own value is 23 and 24 is above it.
    const passState = stateOf({
      phase: 'bidding',
      hands: [[], weakHand, []],
      bid: { value: 23, holder: null, turn: 1, passed: [] },
    });
    expect(botMove(passState, 1)).toEqual({ kind: 'pass' });
    const bidState = stateOf({
      phase: 'bidding',
      hands: [[], weakHand, []],
      bid: { value: 22, holder: null, turn: 1, passed: [] },
    });
    expect(botMove(bidState, 1)).toEqual({ kind: 'bid', value: 23 });
  });

  it('plays its cheapest winning card in third seat and its lowest in second', () => {
    const contract = grand();
    const second = playState({
      contract,
      declarer: 0,
      leader: 0,
      trick: [{ seat: 0, card: card('9C') }],
      hands: [[], cardsOf(['KC', '7C']), []],
    });
    const secondMove = botMove(second, 1);
    expect(secondMove.kind).toBe('play');
    expect(secondMove.card.id).toBe('7C');

    const third = playState({
      contract,
      declarer: 0,
      leader: 0,
      trick: [
        { seat: 0, card: card('9C') },
        { seat: 1, card: card('8C') },
      ],
      hands: [[], [], cardsOf(['KC', 'AC', '7C'])],
    });
    const thirdMove = botMove(third, 2);
    expect(thirdMove.kind).toBe('play');
    expect(thirdMove.card.id).toBe('KC');
  });

  it('avoids taking a trick as a Null declarer', () => {
    const contract = nullContract(false);
    const one = playState({
      contract,
      declarer: 1,
      leader: 0,
      trick: [{ seat: 0, card: card('10C') }],
      hands: [[], cardsOf(['AC', '7C', '7D']), []],
    });
    const moveOne = botMove(one, 1);
    expect(moveOne.kind).toBe('play');
    expect(moveOne.card.id).toBe('7C');

    const two = playState({
      contract,
      declarer: 1,
      leader: 0,
      trick: [{ seat: 0, card: card('AC') }],
      hands: [[], cardsOf(['KC', '7C']), []],
    });
    const moveTwo = botMove(two, 1);
    expect(moveTwo.kind).toBe('play');
    expect(moveTwo.card.id).toBe('KC');
  });

  it('never mutates the state it was given', () => {
    let state = humanWinsAuction(123);
    state = applyMove(state, 0, { kind: 'declare', contract: suit('H') });
    const picks = [state.hands[0][0], state.hands[0][1]];
    state = applyMove(state, 0, { kind: 'discard', cards: picks });
    expect(state.phase).toBe('play');
    const snapshot = JSON.stringify(state);
    const calls = [
      () => legalBids(state),
      () => legalCards(state, 0),
      () => botMove(state, 0),
      () =>
        trickWinner(state, [
          { seat: 0, card: card('7C') },
          { seat: 1, card: card('7H') },
        ]),
      () => scoreRound(state),
      () => applyMove(state, 1, { kind: 'play', card: card('7C') }),
    ];
    for (const call of calls) {
      call();
      expect(JSON.stringify(state)).toBe(snapshot);
    }
    const move = botMove(state, 0);
    const next = applyMove(state, 0, move);
    expect(next).not.toBe(state);
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(next.hands[0]).toHaveLength(9);
  });
});
