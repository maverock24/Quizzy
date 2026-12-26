import {
  DOKO_RANKS,
  applyMove,
  botMove,
  cardPoints,
  dealDoppelkopf,
  dokoDeck,
  drainBotAnnouncements,
  isTrump,
  legalAnnouncements,
  legalCards,
  pendingBotAnnouncement,
  scoreRound,
  trickWinner,
  trumpRank,
} from '../games/doppelkopfRules';
import { randomFromSeed } from '../random';

function card(face, copy = 0) {
  return {
    id: copy === 0 ? face : `${face}#${copy + 1}`,
    face,
    copy,
  };
}

function facesOf(cards) {
  return cards.map((entry) => entry.face);
}

function announcementsOf(overrides = {}) {
  return {
    re: false,
    kontra: false,
    no90: null,
    no60: null,
    no30: null,
    schwarz: null,
    ...overrides,
  };
}

function stateOf(overrides = {}) {
  return {
    hands: [[], [], [], []],
    turn: 0,
    trick: [],
    leader: 0,
    tricks: [],
    phase: 'play',
    announcements: announcementsOf(),
    parties: ['re', 're', 'kontra', 'kontra'],
    ...overrides,
  };
}

function trickOf(points, winner, cards = []) {
  return { cards, winner, points };
}

/** Points split into chunks under 40 so no accidental Doppelkopf is scored. */
function tricksFor(points, winner) {
  const tricks = [];
  let left = points;
  while (left > 0) {
    const chunk = Math.min(39, left);
    tricks.push(trickOf(chunk, winner));
    left -= chunk;
  }
  return tricks;
}

describe('doppelkopfRules', () => {
  it('builds the 48-card deck as two copies of every rank in every suit', () => {
    const deck = dokoDeck();
    expect(deck).toHaveLength(48);
    expect(DOKO_RANKS).toEqual(['A', 'K', 'Q', 'J', '10', '9']);
    const counts = new Map();
    for (const entry of deck) {
      counts.set(entry.face, (counts.get(entry.face) ?? 0) + 1);
    }
    expect(counts.size).toBe(24);
    for (const suit of ['C', 'S', 'H', 'D']) {
      for (const rank of ['A', 'K', 'Q', 'J', '10', '9']) {
        expect(counts.get(`${rank}${suit}`)).toBe(2);
      }
    }
    expect([...counts.values()].every((count) => count === 2)).toBe(true);
    expect(new Set(deck.map((entry) => entry.id)).size).toBe(48);
    expect(
      deck.every(
        (entry) =>
          entry.id ===
          (entry.copy === 0 ? entry.face : `${entry.face}#${entry.copy + 1}`),
      ),
    ).toBe(true);
  });

  it('deals 12 cards to each of the four seats', () => {
    const state = dealDoppelkopf(randomFromSeed(11));
    expect(state.hands.map((hand) => hand.length)).toEqual([12, 12, 12, 12]);
    const all = state.hands.flat();
    expect(all).toHaveLength(48);
    expect(new Set(all.map((entry) => entry.id)).size).toBe(48);
    expect(state.turn).toBe(0);
    expect(state.leader).toBe(0);
    expect(state.trick).toEqual([]);
    expect(state.tricks).toEqual([]);
    expect(state.phase).toBe('announce');
    expect(state.announcements).toEqual(announcementsOf());
    expect(state.parties).toHaveLength(4);
    const reCount = state.parties.filter((party) => party === 're').length;
    expect([1, 2]).toContain(reCount);
  });

  it('counts 240 points across the deck', () => {
    const total = dokoDeck().reduce((sum, entry) => sum + cardPoints(entry), 0);
    expect(total).toBe(240);
    expect(cardPoints(card('AC'))).toBe(11);
    expect(cardPoints(card('10S'))).toBe(10);
    expect(cardPoints(card('KH'))).toBe(4);
    expect(cardPoints(card('QD'))).toBe(3);
    expect(cardPoints(card('JC'))).toBe(2);
    expect(cardPoints(card('9H'))).toBe(0);
  });

  it('ranks the two Dullen above all Damen, then Buben, then Karo ace, ten, king, nine', () => {
    const dullen = [card('10H'), card('10H', 1)];
    const damen = ['C', 'S', 'H', 'D'].map((suit) => card(`Q${suit}`));
    const buben = ['C', 'S', 'H', 'D'].map((suit) => card(`J${suit}`));
    const karo = ['AD', '10D', 'KD', '9D'].map((face) => card(face));
    const trumps = [...dullen, ...damen, ...buben, ...karo];
    expect(trumps.every((entry) => isTrump(entry))).toBe(true);
    expect(trumpRank(dullen[0])).toBe(trumpRank(dullen[1]));
    for (const dulle of dullen) {
      for (const dame of damen) {
        expect(trumpRank(dulle)).toBeGreaterThan(trumpRank(dame));
      }
    }
    for (let i = 0; i < damen.length - 1; i += 1) {
      expect(trumpRank(damen[i])).toBeGreaterThan(trumpRank(damen[i + 1]));
    }
    for (const dame of damen) {
      for (const bube of buben) {
        expect(trumpRank(dame)).toBeGreaterThan(trumpRank(bube));
      }
    }
    for (let i = 0; i < buben.length - 1; i += 1) {
      expect(trumpRank(buben[i])).toBeGreaterThan(trumpRank(buben[i + 1]));
    }
    for (const bube of buben) {
      for (const karoCard of karo) {
        expect(trumpRank(bube)).toBeGreaterThan(trumpRank(karoCard));
      }
    }
    for (let i = 0; i < karo.length - 1; i += 1) {
      expect(trumpRank(karo[i])).toBeGreaterThan(trumpRank(karo[i + 1]));
    }
    for (const face of ['AS', '10C', 'KH', '9H']) {
      expect(isTrump(card(face))).toBe(false);
    }
  });

  it('lets the first Dulle beat the second', () => {
    expect(
      trickWinner([
        { seat: 0, card: card('10H', 1) },
        { seat: 1, card: card('10H') },
      ]),
    ).toBe(0);
    expect(
      trickWinner([
        { seat: 2, card: card('10H') },
        { seat: 3, card: card('10H', 1) },
      ]),
    ).toBe(2);
    expect(
      trickWinner([
        { seat: 0, card: card('10H', 1) },
        { seat: 1, card: card('10H') },
        { seat: 2, card: card('AD') },
        { seat: 3, card: card('9D') },
      ]),
    ).toBe(0);
  });

  it('ranks the plain suits ace above ten above king above nine', () => {
    expect(
      trickWinner([
        { seat: 0, card: card('AC') },
        { seat: 1, card: card('10C') },
      ]),
    ).toBe(0);
    expect(
      trickWinner([
        { seat: 0, card: card('10C') },
        { seat: 1, card: card('KC') },
      ]),
    ).toBe(0);
    expect(
      trickWinner([
        { seat: 0, card: card('KC') },
        { seat: 1, card: card('9C') },
      ]),
    ).toBe(0);
    expect(
      trickWinner([
        { seat: 0, card: card('9C') },
        { seat: 1, card: card('AC') },
      ]),
    ).toBe(1);
    expect(
      trickWinner([
        { seat: 0, card: card('9H') },
        { seat: 1, card: card('KH') },
      ]),
    ).toBe(1);
  });

  it('requires following suit and treats trumps as one suit', () => {
    const plainLead = stateOf({
      turn: 1,
      leader: 0,
      trick: [{ seat: 0, card: card('AC') }],
      hands: [[], [card('KC'), card('AS'), card('10H'), card('AD')], [], []],
    });
    expect(facesOf(legalCards(plainLead, 1))).toEqual(['KC']);

    const trumpLead = stateOf({
      turn: 1,
      leader: 0,
      trick: [{ seat: 0, card: card('AD') }],
      hands: [[], [card('KH'), card('AS'), card('QD'), card('9C')], [], []],
    });
    expect(facesOf(legalCards(trumpLead, 1))).toEqual(['QD']);

    const suitAsTrumps = stateOf({
      turn: 1,
      leader: 0,
      trick: [{ seat: 0, card: card('10H') }],
      hands: [[], [card('QD'), card('JC'), card('KD'), card('AS')], [], []],
    });
    expect(facesOf(legalCards(suitAsTrumps, 1))).toEqual(['QD', 'JC', 'KD']);

    const voidPlain = stateOf({
      turn: 1,
      leader: 0,
      trick: [{ seat: 0, card: card('AC') }],
      hands: [[], [card('AS'), card('10H')], [], []],
    });
    expect(facesOf(legalCards(voidPlain, 1))).toEqual(['AS', '10H']);
  });

  it('awards the trick to the highest trump or the highest led-suit card', () => {
    expect(
      trickWinner([
        { seat: 0, card: card('AC') },
        { seat: 1, card: card('10C') },
        { seat: 2, card: card('KC') },
        { seat: 3, card: card('9C') },
      ]),
    ).toBe(0);
    expect(
      trickWinner([
        { seat: 0, card: card('9C') },
        { seat: 1, card: card('AS') },
        { seat: 2, card: card('KC') },
        { seat: 3, card: card('9C', 1) },
      ]),
    ).toBe(2);
    expect(
      trickWinner([
        { seat: 0, card: card('AC') },
        { seat: 1, card: card('9D') },
        { seat: 2, card: card('AD') },
        { seat: 3, card: card('AS') },
      ]),
    ).toBe(2);
    expect(
      trickWinner([
        { seat: 0, card: card('9D') },
        { seat: 1, card: card('9C') },
        { seat: 2, card: card('KD') },
        { seat: 3, card: card('10H') },
      ]),
    ).toBe(3);
  });

  it('marks every holder of a Kreuz-Dame as Re', () => {
    let foundSplit = false;
    for (let seed = 1; seed <= 60; seed += 1) {
      const state = dealDoppelkopf(randomFromSeed(seed));
      const holders = state.hands.map((hand) =>
        hand.some((entry) => entry.face === 'QC'),
      );
      const holderCount = holders.filter(Boolean).length;
      expect([1, 2]).toContain(holderCount);
      state.parties.forEach((party, seat) => {
        expect(party).toBe(holders[seat] ? 're' : 'kontra');
      });
      if (holderCount === 2) {
        foundSplit = true;
      }
    }
    expect(foundSplit).toBe(true);
  });

  it('makes a seat holding both Kreuz-Damen the whole Re party', () => {
    let found = null;
    for (let seed = 1; seed <= 120; seed += 1) {
      const state = dealDoppelkopf(randomFromSeed(seed));
      const seat = state.hands.findIndex(
        (hand) => hand.filter((entry) => entry.face === 'QC').length === 2,
      );
      if (seat >= 0) {
        found = { state, seat };
        break;
      }
    }
    expect(found).not.toBeNull();
    const { state, seat } = found;
    expect(state.parties[seat]).toBe('re');
    state.parties.forEach((party, index) => {
      if (index !== seat) {
        expect(party).toBe('kontra');
      }
    });
    expect(state.parties.filter((party) => party === 're')).toHaveLength(1);
  });

  it('lets Re win at 121 and Kontra at 120', () => {
    expect(scoreRound(stateOf({ tricks: tricksFor(121, 0) })).winner).toBe(
      're',
    );
    expect(scoreRound(stateOf({ tricks: tricksFor(120, 0) })).winner).toBe(
      'kontra',
    );
    const tie = stateOf({
      tricks: [...tricksFor(120, 0), ...tricksFor(120, 2)],
    });
    expect(scoreRound(tie).winner).toBe('kontra');
  });

  it('counts a caught Fuchs when the opposing party wins a trick holding a Karo ace', () => {
    const fuchsTrick = trickOf(21, 2, [
      { seat: 0, card: card('AD') },
      { seat: 1, card: card('9C') },
      { seat: 2, card: card('10H') },
      { seat: 3, card: card('9S') },
    ]);
    const scored = scoreRound(stateOf({ tricks: [fuchsTrick] }));
    expect(scored.winner).toBe('kontra');
    expect(scored.value).toBe(2);
    expect(scored.humanPoints).toBe(-2);
  });

  it('counts a Doppelkopf for a trick of 40 points or more', () => {
    const forty = trickOf(40, 2, [
      { seat: 0, card: card('10C') },
      { seat: 1, card: card('10S') },
      { seat: 2, card: card('10H') },
      { seat: 3, card: card('10D') },
    ]);
    const above = scoreRound(stateOf({ tricks: [forty] }));
    expect(above.winner).toBe('kontra');
    expect(above.value).toBe(2);
    const below = scoreRound(stateOf({ tricks: [trickOf(37, 2)] }));
    expect(below.winner).toBe('kontra');
    expect(below.value).toBe(1);
  });

  it('sets the game value to one base point plus Fuchs, Doppelkopf and fulfilled announcements', () => {
    const combined = trickOf(41, 0, [
      { seat: 2, card: card('AD') },
      { seat: 3, card: card('10C') },
      { seat: 0, card: card('10H') },
      { seat: 1, card: card('10S') },
    ]);
    const state = stateOf({
      tricks: [combined, ...tricksFor(111, 0)],
      announcements: announcementsOf({ re: true, no90: 're' }),
    });
    const scored = scoreRound(state);
    expect(scored.winner).toBe('re');
    expect(scored.value).toBe(5);
    expect(scored.humanPoints).toBe(5);
  });

  it('requires 121 for a Re announcement and 120 for a Kontra announcement', () => {
    const reMade = scoreRound(
      stateOf({
        tricks: tricksFor(121, 0),
        announcements: announcementsOf({ re: true }),
      }),
    );
    expect(reMade.winner).toBe('re');
    expect(reMade.value).toBe(2);

    const reMissed = scoreRound(
      stateOf({
        tricks: tricksFor(120, 0),
        announcements: announcementsOf({ re: true }),
      }),
    );
    expect(reMissed.winner).toBe('kontra');
    expect(reMissed.value).toBe(1);

    const kontraMade = scoreRound(
      stateOf({
        tricks: tricksFor(120, 2),
        announcements: announcementsOf({ kontra: true }),
      }),
    );
    expect(kontraMade.winner).toBe('kontra');
    expect(kontraMade.value).toBe(2);

    const kontraMissed = scoreRound(
      stateOf({
        tricks: [...tricksFor(121, 0), ...tricksFor(119, 2)],
        announcements: announcementsOf({ kontra: true }),
      }),
    );
    expect(kontraMissed.winner).toBe('re');
    expect(kontraMissed.value).toBe(1);
  });

  it('gives 120 Re points with both announcements missed to Kontra', () => {
    const scored = scoreRound(
      stateOf({
        tricks: [...tricksFor(120, 0), ...tricksFor(119, 2)],
        announcements: announcementsOf({ re: true, kontra: true }),
      }),
    );
    expect(scored.winner).toBe('kontra');
    expect(scored.value).toBe(1);
  });

  it('requires 151, 181, 211 and 240 for keine 90, 60, 30 and schwarz', () => {
    const cases = [
      ['no90', 151],
      ['no60', 181],
      ['no30', 211],
      ['schwarz', 240],
    ];
    for (const [announcement, threshold] of cases) {
      const made = scoreRound(
        stateOf({
          tricks: tricksFor(threshold, 0),
          announcements: announcementsOf({ [announcement]: 're' }),
        }),
      );
      expect(made.winner).toBe('re');
      expect(made.value).toBe(2);

      const missed = scoreRound(
        stateOf({
          tricks: tricksFor(threshold - 1, 0),
          announcements: announcementsOf({ [announcement]: 're' }),
        }),
      );
      expect(missed.winner).toBe('kontra');
      expect(missed.value).toBe(1);
    }
  });

  it('adds one point for each fulfilled announcement', () => {
    expect(scoreRound(stateOf({ tricks: tricksFor(181, 0) })).value).toBe(1);
    expect(
      scoreRound(
        stateOf({
          tricks: tricksFor(181, 0),
          announcements: announcementsOf({ re: true }),
        }),
      ).value,
    ).toBe(2);
    const three = scoreRound(
      stateOf({
        tricks: tricksFor(181, 0),
        announcements: announcementsOf({ re: true, no90: 're', no60: 're' }),
      }),
    );
    expect(three.winner).toBe('re');
    expect(three.value).toBe(4);
  });

  it('awards the game to the other side when an announcement is missed', () => {
    const scored = scoreRound(
      stateOf({
        tricks: tricksFor(140, 0),
        announcements: announcementsOf({ re: true, no90: 're' }),
      }),
    );
    expect(scored.winner).toBe('kontra');
    expect(scored.value).toBe(1);
    expect(scored.humanPoints).toBe(-1);
  });

  it('pays the game value to the winning party and its negative to the other', () => {
    const humanReWins = scoreRound(
      stateOf({
        tricks: tricksFor(121, 0),
        announcements: announcementsOf({ re: true }),
      }),
    );
    expect(humanReWins).toEqual({
      winner: 're',
      value: 2,
      humanPoints: 2,
    });

    const humanReLoses = scoreRound(
      stateOf({
        tricks: tricksFor(120, 2),
        announcements: announcementsOf({ kontra: true }),
      }),
    );
    expect(humanReLoses).toEqual({
      winner: 'kontra',
      value: 2,
      humanPoints: -2,
    });

    const flipped = stateOf({
      parties: ['kontra', 'kontra', 're', 're'],
      tricks: tricksFor(121, 2),
      announcements: announcementsOf({ re: true }),
    });
    expect(scoreRound(flipped)).toEqual({
      winner: 're',
      value: 2,
      humanPoints: -2,
    });

    const humanKontraWins = stateOf({
      parties: ['kontra', 'kontra', 're', 're'],
      tricks: tricksFor(120, 0),
      announcements: announcementsOf({ kontra: true }),
    });
    expect(scoreRound(humanKontraWins)).toEqual({
      winner: 'kontra',
      value: 2,
      humanPoints: 2,
    });
  });

  it('returns the same state for an illegal play, a wrong-side announcement or a move after scoring', () => {
    const announce = stateOf({
      phase: 'announce',
      parties: ['re', 're', 'kontra', 'kontra'],
    });
    expect(
      applyMove(announce, 2, { kind: 'announce', announcement: 're' }),
    ).toBe(announce);
    expect(
      applyMove(announce, 0, { kind: 'announce', announcement: 'kontra' }),
    ).toBe(announce);
    expect(applyMove(announce, 0, { kind: 'play', card: card('AS') })).toBe(
      announce,
    );
    expect(
      applyMove(announce, 0, { kind: 'announce', announcement: 'nope' }),
    ).toBe(announce);

    const announced = applyMove(announce, 0, {
      kind: 'announce',
      announcement: 're',
    });
    expect(announced).not.toBe(announce);
    expect(announced.announcements.re).toBe(true);
    expect(
      applyMove(announced, 1, { kind: 'announce', announcement: 're' }),
    ).toBe(announced);
    const withNo90 = applyMove(announced, 0, {
      kind: 'announce',
      announcement: 'no90',
    });
    expect(withNo90.announcements.no90).toBe('re');
    expect(
      applyMove(withNo90, 2, { kind: 'announce', announcement: 'no90' }),
    ).toBe(withNo90);
    const kontraAnnounced = applyMove(announce, 2, {
      kind: 'announce',
      announcement: 'kontra',
    });
    expect(kontraAnnounced.announcements.kontra).toBe(true);

    const started = applyMove(announced, 0, { kind: 'continue' });
    expect(started).not.toBe(announced);
    expect(started.phase).toBe('play');
    expect(started.turn).toBe(0);

    const playState = stateOf({
      phase: 'play',
      turn: 1,
      leader: 0,
      trick: [{ seat: 0, card: card('AC') }],
      hands: [
        [card('KC')],
        [card('KC', 1), card('AS')],
        [card('9S')],
        [card('9H')],
      ],
    });
    expect(applyMove(playState, 2, { kind: 'play', card: card('9S') })).toBe(
      playState,
    );
    expect(applyMove(playState, 1, { kind: 'play', card: card('9H') })).toBe(
      playState,
    );
    expect(applyMove(playState, 1, { kind: 'play', card: card('AS') })).toBe(
      playState,
    );
    expect(applyMove(playState, 1, { kind: 'continue' })).toBe(playState);
    expect(
      applyMove(playState, 1, { kind: 'announce', announcement: 're' }),
    ).toBe(playState);
    const played = applyMove(playState, 1, {
      kind: 'play',
      card: card('KC', 1),
    });
    expect(played).not.toBe(playState);
    expect(played.trick).toHaveLength(2);
    expect(played.turn).toBe(2);
    expect(played.hands[1]).toHaveLength(1);

    const scored = stateOf({ phase: 'scored' });
    expect(applyMove(scored, 0, { kind: 'play', card: card('AS') })).toBe(
      scored,
    );
    expect(applyMove(scored, 0, { kind: 'announce', announcement: 're' })).toBe(
      scored,
    );
    expect(applyMove(scored, 0, { kind: 'continue' })).toBe(scored);
  });

  it('announces Re on a strong hand and stays quiet on a weak one', () => {
    const strongHand = [
      card('QC'),
      card('10H'),
      card('10H', 1),
      card('QS'),
      card('QH'),
      card('QD'),
      card('JC'),
      card('JS'),
      card('AS'),
      card('AH'),
      card('AC'),
      card('KS'),
    ];
    const quick = stateOf({
      phase: 'announce',
      parties: ['re', 're', 'kontra', 'kontra'],
      hands: [strongHand, [], [], []],
    });
    expect(botMove(quick, 0)).toEqual({
      kind: 'announce',
      announcement: 're',
    });
    const afterRe = stateOf({
      phase: 'announce',
      parties: ['re', 're', 'kontra', 'kontra'],
      hands: [strongHand, [], [], []],
      announcements: announcementsOf({ re: true }),
    });
    expect(botMove(afterRe, 0)).toEqual({
      kind: 'announce',
      announcement: 'no90',
    });

    const weakHand = [
      card('QC'),
      card('AS'),
      card('AS', 1),
      card('AH'),
      card('AC'),
      card('KS'),
      card('KS', 1),
      card('KH'),
      card('KC'),
      card('9S'),
      card('9H'),
      card('9C'),
    ];
    const quiet = stateOf({
      phase: 'announce',
      parties: ['re', 're', 'kontra', 'kontra'],
      hands: [weakHand, [], [], []],
    });
    expect(botMove(quiet, 0)).toBeNull();

    const kontraHand = [
      card('QS'),
      card('QH'),
      card('JC'),
      card('JD'),
      card('AS'),
      card('AH'),
      card('AC'),
      card('KS'),
      card('KH'),
      card('KC'),
      card('9S'),
      card('9H'),
    ];
    const kontraState = stateOf({
      phase: 'announce',
      parties: ['re', 're', 'kontra', 'kontra'],
      hands: [[], [], kontraHand, []],
    });
    expect(botMove(kontraState, 2)).toEqual({
      kind: 'announce',
      announcement: 'kontra',
    });
  });

  it('plays its cheapest winning card in third seat and dumps points when the partner wins', () => {
    const third = stateOf({
      parties: ['re', 're', 'kontra', 'kontra'],
      turn: 2,
      leader: 0,
      trick: [
        { seat: 0, card: card('9D') },
        { seat: 1, card: card('9C') },
      ],
      hands: [[], [], [card('KD'), card('10H'), card('9S')], []],
    });
    expect(botMove(third, 2)).toEqual({ kind: 'play', card: card('KD') });

    const dump = stateOf({
      parties: ['re', 're', 'kontra', 'kontra'],
      turn: 1,
      leader: 3,
      trick: [
        { seat: 3, card: card('9S') },
        { seat: 0, card: card('AS') },
      ],
      hands: [[], [card('10S'), card('9S', 1), card('KH')], [], []],
      announcements: announcementsOf({ re: true }),
    });
    expect(botMove(dump, 1)).toEqual({ kind: 'play', card: card('10S') });
  });

  it('treats a partner as known only once its side has announced Re or Kontra', () => {
    const reTrick = {
      parties: ['re', 're', 'kontra', 'kontra'],
      turn: 1,
      leader: 3,
      trick: [
        { seat: 3, card: card('9S') },
        { seat: 0, card: card('AS') },
      ],
      hands: [[], [card('10S'), card('9S', 1), card('KH')], [], []],
    };
    const reHidden = stateOf(reTrick);
    expect(botMove(reHidden, 1)).toEqual({
      kind: 'play',
      card: card('9S', 1),
    });
    const reAnnounced = stateOf({
      ...reTrick,
      announcements: announcementsOf({ re: true }),
    });
    expect(botMove(reAnnounced, 1)).toEqual({
      kind: 'play',
      card: card('10S'),
    });

    const kontraTrick = {
      parties: ['re', 're', 'kontra', 'kontra'],
      turn: 2,
      leader: 3,
      trick: [
        { seat: 3, card: card('AS') },
        { seat: 0, card: card('9S') },
      ],
      hands: [[], [], [card('10S'), card('9S', 1)], []],
    };
    const kontraHidden = stateOf(kontraTrick);
    expect(botMove(kontraHidden, 2)).toEqual({
      kind: 'play',
      card: card('9S', 1),
    });
    const kontraAnnounced = stateOf({
      ...kontraTrick,
      announcements: announcementsOf({ kontra: true }),
    });
    expect(botMove(kontraAnnounced, 2)).toEqual({
      kind: 'play',
      card: card('10S'),
    });
  });

  it('drains every pending bot announcement before play starts', () => {
    const strongHand = [
      card('QC'),
      card('10H'),
      card('10H', 1),
      card('QS'),
      card('QH'),
      card('QD'),
      card('JC'),
      card('JS'),
      card('AS'),
      card('AH'),
      card('AC'),
      card('KS'),
    ];
    const kontraHand = [
      card('QS'),
      card('QH'),
      card('JC'),
      card('JD'),
      card('AS'),
      card('AH'),
      card('AC'),
      card('KS'),
      card('KH'),
      card('KC'),
      card('9S'),
      card('9H'),
    ];
    const state = stateOf({
      phase: 'announce',
      parties: ['re', 're', 'kontra', 'kontra'],
      hands: [[], strongHand, kontraHand, []],
    });
    const drained = drainBotAnnouncements(state);
    expect(drained).not.toBe(state);
    expect(drained.phase).toBe('announce');
    expect(drained.announcements.re).toBe(true);
    expect(drained.announcements.kontra).toBe(true);
    expect(drained.announcements.no90).toBe('re');
    expect(pendingBotAnnouncement(drained)).toBeNull();

    const started = applyMove(drained, 0, { kind: 'continue' });
    expect(started.phase).toBe('play');
    expect(started.turn).toBe(0);
    expect(started.announcements).toEqual(drained.announcements);
    expect(pendingBotAnnouncement(started)).toBeNull();
  });

  it('never mutates the state it was given', () => {
    const dealt = dealDoppelkopf(randomFromSeed(42));
    const dealSnapshot = JSON.stringify(dealt);
    const announceCalls = [
      () => legalAnnouncements(dealt, 0),
      () => botMove(dealt, 0),
      () => scoreRound(dealt),
      () =>
        applyMove(dealt, 0, {
          kind: 'play',
          card: dealt.hands[0][0],
        }),
    ];
    for (const call of announceCalls) {
      call();
      expect(JSON.stringify(dealt)).toBe(dealSnapshot);
    }
    expect(dealt.phase).toBe('announce');

    const state = applyMove(dealt, 0, { kind: 'continue' });
    expect(state).not.toBe(dealt);
    expect(state.phase).toBe('play');
    const snapshot = JSON.stringify(state);
    const calls = [
      () => legalCards(state, 0),
      () => legalAnnouncements(state, 0),
      () => botMove(state, 0),
      () => botMove(state, 1),
      () =>
        trickWinner([
          { seat: 0, card: state.hands[0][0] },
          { seat: 1, card: state.hands[1][0] },
        ]),
      () => scoreRound(state),
      () =>
        applyMove(state, 1, {
          kind: 'play',
          card: state.hands[1][0],
        }),
    ];
    for (const call of calls) {
      call();
      expect(JSON.stringify(state)).toBe(snapshot);
    }
    const move = botMove(state, 0);
    expect(move).not.toBeNull();
    const next = applyMove(state, 0, move);
    expect(next).not.toBe(state);
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(next.hands[0]).toHaveLength(11);
    expect(next.trick).toHaveLength(1);
  });
});
