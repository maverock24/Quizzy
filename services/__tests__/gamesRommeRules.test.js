import {
  applyMove,
  botMove,
  cardValue,
  dealRomme,
  isValidMeld,
  legalLayoffs,
  meldValue,
  scoreRound,
} from '../games/rommeRules';
import { randomFromSeed } from '../random';

function card(face, copy = 0) {
  return {
    id: copy === 0 ? face : `${face}#${copy + 1}`,
    face,
    copy,
  };
}

function cardsOf(faces) {
  return faces.map((face) => card(face));
}

function facesOf(cards) {
  return cards.map((entry) => entry.face);
}

function stateOf(overrides = {}) {
  return {
    seatCount: 3,
    dealer: 2,
    hands: [[], [], []],
    talon: [],
    melds: [],
    turn: 0,
    phase: 'play',
    hasMelded: [false, false, false],
    winner: null,
    firstTurnMelded: false,
    discards: [],
    ...overrides,
  };
}

function runMeld(faces, owner = 1) {
  return { kind: 'run', owner, cards: cardsOf(faces) };
}

function setMeld(faces, owner = 2) {
  return { kind: 'set', owner, cards: cardsOf(faces) };
}

describe('rommeRules', () => {
  it('builds the 110-card deck and deals 13 cards each with 14 to the dealer', () => {
    const state = dealRomme(4, 2, randomFromSeed(11));
    expect(state.hands.map((hand) => hand.length)).toEqual([13, 13, 14, 13]);
    expect(state.talon).toHaveLength(57);
    expect(state.turn).toBe(3);
    expect(state.phase).toBe('draw');
    expect(state.melds).toEqual([]);
    expect(state.hasMelded).toEqual([false, false, false, false]);
    expect(state.winner).toBeNull();
    expect(state.firstTurnMelded).toBe(false);
    expect(state.discards).toEqual([]);
    const all = [...state.hands.flat(), ...state.talon];
    expect(all).toHaveLength(110);
    expect(new Set(all.map((entry) => entry.id)).size).toBe(110);

    const two = dealRomme(2, 0, randomFromSeed(5));
    expect(two.hands.map((hand) => hand.length)).toEqual([14, 13]);
    expect(two.talon).toHaveLength(83);
    expect(two.turn).toBe(1);
  });

  it('accepts a set of three or four of one rank in different suits', () => {
    expect(isValidMeld(cardsOf(['KH', 'KD', 'KS']))).toBe(true);
    expect(isValidMeld(cardsOf(['7C', '7S', '7H', '7D']))).toBe(true);
  });

  it('refuses a set with two cards of one suit', () => {
    expect(isValidMeld([card('KH'), card('KD'), card('KH', 1)])).toBe(false);
  });

  it('accepts a run of three or more consecutive cards of one suit', () => {
    expect(isValidMeld(cardsOf(['5H', '6H', '7H']))).toBe(true);
    expect(isValidMeld(cardsOf(['8C', '9C', '10C', 'JC']))).toBe(true);
  });

  it('refuses a run with a gap', () => {
    expect(isValidMeld(cardsOf(['5H', '6H', '8H']))).toBe(false);
  });

  it('counts an ace high in a run and low in ace-two-three only', () => {
    expect(isValidMeld(cardsOf(['QH', 'KH', 'AH']))).toBe(true);
    expect(isValidMeld(cardsOf(['AH', '2H', '3H']))).toBe(true);
    expect(isValidMeld(cardsOf(['KH', 'AH', '2H']))).toBe(false);
    expect(isValidMeld(cardsOf(['AH', '2H', '3H', '4H']))).toBe(false);
  });

  it('lets a joker substitute for any card in a set or a run', () => {
    expect(isValidMeld([card('KH'), card('KD'), card('1J')])).toBe(true);
    expect(isValidMeld([card('5H'), card('1J'), card('7H')])).toBe(true);
    expect(isValidMeld([card('QH'), card('KH'), card('2J')])).toBe(true);
  });

  it('refuses one natural card plus two jokers', () => {
    expect(isValidMeld([card('KH'), card('1J'), card('2J')])).toBe(false);
    expect(isValidMeld([card('5H'), card('1J'), card('2J')])).toBe(false);
  });

  it('allows two consecutive jokers in a run of four or more', () => {
    expect(isValidMeld([card('3H'), card('1J'), card('2J'), card('6H')])).toBe(
      true,
    );
  });

  it('pays 11 for an ace, 10 for a face card and 20 for a joker in a meld', () => {
    expect(cardValue(card('AH'))).toBe(11);
    expect(cardValue(card('KH'))).toBe(10);
    expect(cardValue(card('QS'))).toBe(10);
    expect(cardValue(card('JH'))).toBe(10);
    expect(cardValue(card('10H'))).toBe(10);
    expect(cardValue(card('9H'))).toBe(9);
    expect(cardValue(card('1J'))).toBe(20);
    expect(meldValue(cardsOf(['AH', 'AD', 'AS']))).toBe(33);
    expect(meldValue([card('KH'), card('KD'), card('1J')])).toBe(30);
    expect(meldValue(cardsOf(['10H', 'JH', 'QH', 'KH']))).toBe(40);
  });

  it('refuses a first meld under 40 points and allows one at 40', () => {
    const under = cardsOf(['9H', '10H', 'JH', 'QH']);
    expect(meldValue(under)).toBe(39);
    const handUnder = [...under, card('3C')];
    const first = stateOf({
      hands: [handUnder, [], []],
      hasMelded: [false, false, false],
    });
    expect(applyMove(first, 0, { kind: 'meld', cards: under })).toBe(first);

    const exact = cardsOf(['10H', 'JH', 'QH', 'KH']);
    expect(meldValue(exact)).toBe(40);
    const handExact = [...exact, card('3C')];
    const second = stateOf({
      hands: [handExact, [], []],
      hasMelded: [false, false, false],
    });
    const next = applyMove(second, 0, { kind: 'meld', cards: exact });
    expect(next).not.toBe(second);
    expect(next.melds).toHaveLength(1);
    expect(next.hasMelded[0]).toBe(true);
    expect(facesOf(next.hands[0])).toEqual(['3C']);
  });

  it('counts a joker in a first meld at the value of the card it replaces', () => {
    const jokerRun = [card('9H'), card('10H'), card('JH'), card('1J')];
    expect(cardValue(card('1J'))).toBe(20);
    expect(meldValue(jokerRun)).toBe(39);
    const state = stateOf({
      hands: [[...jokerRun, card('3C')], [], []],
      hasMelded: [false, false, false],
    });
    expect(applyMove(state, 0, { kind: 'meld', cards: jokerRun })).toBe(state);

    const forty = [card('10H'), card('JH'), card('QH'), card('1J')];
    expect(meldValue(forty)).toBe(40);
    const ok = stateOf({
      hands: [[...forty, card('3C')], [], []],
      hasMelded: [false, false, false],
    });
    const next = applyMove(ok, 0, { kind: 'meld', cards: forty });
    expect(next.melds).toHaveLength(1);
  });

  it('refuses a layoff before the player has made a first meld', () => {
    const state = stateOf({
      hands: [[card('4H'), card('9C')], [], []],
      melds: [runMeld(['5H', '6H', '7H'])],
      hasMelded: [false, false, false],
      turn: 0,
    });
    expect(legalLayoffs(state, 0)).toEqual([]);
    expect(
      applyMove(state, 0, { kind: 'layoff', card: card('4H'), meld: 0 }),
    ).toBe(state);
  });

  it('allows a layoff in the same turn as the first meld', () => {
    const firstMeld = cardsOf(['10H', 'JH', 'QH', 'KH']);
    const state = stateOf({
      hands: [[...firstMeld, card('AH'), card('3C')], [], []],
      hasMelded: [false, false, false],
      turn: 0,
    });
    const melded = applyMove(state, 0, { kind: 'meld', cards: firstMeld });
    expect(melded.hasMelded[0]).toBe(true);
    expect(melded.turn).toBe(0);
    const layoffs = legalLayoffs(melded, 0);
    expect(layoffs.map((entry) => `${entry.card.face}@${entry.meld}`)).toEqual([
      'AH@0',
    ]);
    const laid = applyMove(melded, 0, {
      kind: 'layoff',
      card: card('AH'),
      meld: 0,
    });
    expect(facesOf(laid.melds[0].cards)).toEqual([
      '10H',
      'JH',
      'QH',
      'KH',
      'AH',
    ]);
    expect(facesOf(laid.hands[0])).toEqual(['3C']);
    expect(laid.phase).toBe('play');
    expect(laid.turn).toBe(0);
  });

  it('extends a run at either end and a set to four cards', () => {
    const state = stateOf({
      hands: [
        [
          card('4H'),
          card('8H'),
          card('9H'),
          card('KS'),
          card('AS'),
          card('7C', 1),
        ],
        [],
        [],
      ],
      melds: [
        runMeld(['5H', '6H', '7H']),
        setMeld(['KC', 'KH', 'KD']),
        setMeld(['7C', '7D', '7H', '7S']),
      ],
      hasMelded: [true, true, true],
      turn: 0,
    });
    const faces = legalLayoffs(state, 0)
      .map((entry) => `${entry.card.face}@${entry.meld}`)
      .sort();
    expect(faces).toEqual(['4H@0', '8H@0', 'KS@1']);
  });

  it('ends the round when a player lays their last card', () => {
    const byDiscard = stateOf({
      hands: [[card('4H')], [], []],
      melds: [runMeld(['5H', '6H', '7H'])],
      hasMelded: [true, true, true],
      turn: 0,
    });
    const discarded = applyMove(byDiscard, 0, {
      kind: 'discard',
      card: card('4H'),
    });
    expect(discarded.phase).toBe('scored');
    expect(discarded.winner).toBe(0);
    expect(discarded.hands[0]).toEqual([]);
    expect(facesOf(discarded.discards)).toEqual(['4H']);

    const lastCards = cardsOf(['10H', 'JH', 'QH', 'KH']);
    const byMeld = stateOf({
      hands: [lastCards, [], []],
      hasMelded: [false, false, false],
      turn: 0,
    });
    const melded = applyMove(byMeld, 0, { kind: 'meld', cards: lastCards });
    expect(melded.phase).toBe('scored');
    expect(melded.winner).toBe(0);
    expect(melded.melds).toHaveLength(1);
  });

  it('charges each loser the value of the cards left in hand', () => {
    const state = stateOf({
      hands: [[], cardsOf(['AH', '9C']), cardsOf(['1J'])],
      winner: 0,
      phase: 'scored',
      discards: cardsOf(['2C', '2D']),
    });
    const scored = scoreRound(state);
    expect(scored.winner).toBe(0);
    expect(scored.losses).toEqual([0, 20, 20]);
    expect(scored.humanPenalty).toBe(0);

    const humanLoses = stateOf({
      hands: [cardsOf(['AH', '2C']), [], []],
      winner: 1,
      phase: 'scored',
    });
    const other = scoreRound(humanLoses);
    expect(other.losses).toEqual([13, 0, 0]);
    expect(other.humanPenalty).toBe(13);
  });

  it("awards the winner the sum of the losers' losses", () => {
    const state = stateOf({
      hands: [cardsOf(['AH', '2C']), [], cardsOf(['1J'])],
      winner: 1,
      phase: 'scored',
    });
    const scored = scoreRound(state);
    expect(scored.losses[1]).toBe(0);
    const gain = scored.losses.reduce((sum, value) => sum + value, 0);
    expect(gain).toBe(33);
    expect(scored.humanPenalty).toBe(13);
  });

  it('doubles every value for a hand-rommé', () => {
    const handRomme = stateOf({
      hands: [[], cardsOf(['AH']), cardsOf(['KH'])],
      winner: 0,
      phase: 'scored',
      discards: [],
    });
    const doubled = scoreRound(handRomme);
    expect(doubled.winner).toBe(0);
    expect(doubled.losses).toEqual([0, 22, 20]);
    expect(doubled.humanPenalty).toBe(0);

    const normal = stateOf({
      hands: [[], cardsOf(['AH']), cardsOf(['KH'])],
      winner: 0,
      phase: 'scored',
      discards: cardsOf(['3C', '4D']),
    });
    expect(scoreRound(normal).losses).toEqual([0, 11, 10]);
  });

  it('doubles only when Vorhand goes out on turn one before anyone melded', () => {
    const silent = stateOf({
      hands: [cardsOf(['3C']), cardsOf(['AH']), cardsOf(['KH'])],
      turn: 0,
    });
    const wentOut = applyMove(silent, 0, {
      kind: 'discard',
      card: card('3C'),
    });
    expect(wentOut.firstTurnMelded).toBe(false);
    expect(scoreRound(wentOut).losses).toEqual([0, 22, 20]);

    const firstMeld = cardsOf(['10H', 'JH', 'QH', 'KH']);
    const melded = stateOf({
      hands: [[...firstMeld, card('3C')], cardsOf(['AH']), cardsOf(['KH'])],
      hasMelded: [false, false, false],
      turn: 0,
    });
    const afterMeld = applyMove(melded, 0, {
      kind: 'meld',
      cards: firstMeld,
    });
    expect(afterMeld.firstTurnMelded).toBe(true);
    const wentOutAfterMeld = applyMove(afterMeld, 0, {
      kind: 'discard',
      card: card('3C'),
    });
    expect(wentOutAfterMeld.winner).toBe(0);
    expect(wentOutAfterMeld.firstTurnMelded).toBe(true);
    expect(scoreRound(wentOutAfterMeld).losses).toEqual([0, 11, 10]);
  });

  it('charges every player their hand value when the talon runs out first', () => {
    const state = stateOf({
      hands: [cardsOf(['AH']), cardsOf(['KC', '2D']), cardsOf(['1J', '3S'])],
      talon: [],
      turn: 1,
      phase: 'draw',
      winner: null,
    });
    const ended = applyMove(state, 1, { kind: 'draw' });
    expect(ended.phase).toBe('scored');
    expect(ended.winner).toBeNull();
    const scored = scoreRound(ended);
    expect(scored.winner).toBeNull();
    expect(scored.losses).toEqual([11, 12, 23]);
    expect(scored.humanPenalty).toBe(11);
  });

  it('has the bot meld its best 40-point combination, lay off and discard its highest unmelded card', () => {
    const state = stateOf({
      hands: [cardsOf(['AH', 'AD', 'AS', 'AC', '4H', '2C', '3D']), [], []],
      melds: [runMeld(['5H', '6H', '7H'], 1)],
      hasMelded: [false, false, false],
      turn: 0,
    });
    const meld = botMove(state, 0);
    expect(meld.kind).toBe('meld');
    expect(facesOf(meld.cards).sort()).toEqual(['AC', 'AD', 'AH', 'AS']);
    expect(meldValue(meld.cards)).toBe(44);
    const afterMeld = applyMove(state, 0, meld);
    const layoff = botMove(afterMeld, 0);
    expect(layoff).toEqual({ kind: 'layoff', card: card('4H'), meld: 0 });
    const afterLayoff = applyMove(afterMeld, 0, layoff);
    const discard = botMove(afterLayoff, 0);
    expect(discard).toEqual({ kind: 'discard', card: card('3D') });
    const afterDiscard = applyMove(afterLayoff, 0, discard);
    expect(afterDiscard.turn).toBe(1);
    expect(afterDiscard.phase).toBe('draw');

    const drawn = stateOf({
      hands: [cardsOf(['3C']), [], []],
      talon: cardsOf(['4C']),
      turn: 0,
      phase: 'draw',
    });
    expect(botMove(drawn, 0)).toEqual({ kind: 'draw' });

    const keepJoker = stateOf({
      hands: [cardsOf(['3C', '4D', '1J']), [], []],
      melds: [setMeld(['7C', '7D', '7H', '7S'])],
      hasMelded: [true, true, true],
      turn: 0,
    });
    expect(botMove(keepJoker, 0)).toEqual({
      kind: 'discard',
      card: card('4D'),
    });
  });

  it('returns the same state for an illegal meld, layoff or discard', () => {
    const gap = cardsOf(['5H', '6H', '8H']);
    const state = stateOf({
      hands: [
        [...gap, ...cardsOf(['9H', '10H', 'JH', 'QH']), card('3C')],
        [],
        [],
      ],
      melds: [runMeld(['5H', '6H', '7H'])],
      hasMelded: [false, false, false],
      turn: 0,
    });
    expect(applyMove(state, 0, { kind: 'meld', cards: gap })).toBe(state);
    expect(
      applyMove(state, 0, {
        kind: 'meld',
        cards: cardsOf(['9H', '10H', 'JH', 'QH']),
      }),
    ).toBe(state);
    expect(
      applyMove(state, 0, { kind: 'layoff', card: card('4H'), meld: 0 }),
    ).toBe(state);
    expect(applyMove(state, 0, { kind: 'discard', card: card('AH') })).toBe(
      state,
    );
    expect(applyMove(state, 1, { kind: 'discard', card: card('3C') })).toBe(
      state,
    );
    const drawing = stateOf({ phase: 'draw', turn: 0, talon: cardsOf(['2H']) });
    expect(applyMove(drawing, 0, { kind: 'discard', card: card('3C') })).toBe(
      drawing,
    );
  });

  it('never mutates the state it was given', () => {
    const state = stateOf({
      hands: [cardsOf(['10H', 'JH', 'QH', 'KH', '3C', '9H']), [], []],
      talon: cardsOf(['AH', '2C']),
      hasMelded: [false, false, false],
      turn: 0,
      phase: 'draw',
    });
    const original = JSON.stringify(state);
    scoreRound(state);
    botMove(state, 0);
    expect(JSON.stringify(state)).toBe(original);

    const drawn = applyMove(state, 0, { kind: 'draw' });
    expect(JSON.stringify(state)).toBe(original);
    expect(drawn.talon).toHaveLength(1);

    const drawnSnapshot = JSON.stringify(drawn);
    const firstCards = cardsOf(['10H', 'JH', 'QH', 'KH']);
    const melded = applyMove(drawn, 0, { kind: 'meld', cards: firstCards });
    expect(JSON.stringify(drawn)).toBe(drawnSnapshot);
    expect(facesOf(drawn.hands[0])).toEqual([
      '10H',
      'JH',
      'QH',
      'KH',
      '3C',
      '9H',
      'AH',
    ]);

    const laid = applyMove(melded, 0, {
      kind: 'layoff',
      card: card('AH'),
      meld: 0,
    });
    expect(facesOf(melded.hands[0])).toEqual(['3C', '9H', 'AH']);
    expect(facesOf(laid.melds[0].cards)).toEqual([
      '10H',
      'JH',
      'QH',
      'KH',
      'AH',
    ]);

    const next = applyMove(laid, 0, { kind: 'discard', card: card('9H') });
    expect(laid.turn).toBe(0);
    expect(laid.phase).toBe('play');
    expect(next.turn).toBe(1);
    expect(next.phase).toBe('draw');
  });
});
