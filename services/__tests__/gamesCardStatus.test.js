import { rankOf } from '../games/cardDeck';
import {
  applyMove as applyDoppelkopf,
  dealDoppelkopf,
  legalAnnouncements,
  legalCards as legalDokoCards,
} from '../games/doppelkopfRules';
import {
  applyMove as applyMauMau,
  dealMauMau,
  legalPlays,
} from '../games/mauMauRules';
import {
  applyMove as applyRomme,
  dealRomme,
  legalLayoffs,
} from '../games/rommeRules';
import {
  applyMove as applySkat,
  dealSkat,
  legalCards as legalSkatCards,
} from '../games/skatRules';
import {
  eventForDoppelkopf,
  eventForMauMau,
  eventForRomme,
  eventForSkat,
  trickResultFor,
} from '../games/cardStatus';
import { randomFromSeed } from '../random';

/** Call a diff function and prove it left both states untouched. */
function diff(fn, prev, next) {
  const prevBefore = JSON.stringify(prev);
  const nextBefore = JSON.stringify(next);
  const event = fn(prev, next);
  expect(JSON.stringify(prev)).toBe(prevBefore);
  expect(JSON.stringify(next)).toBe(nextBefore);
  return event;
}

function isPlain(card) {
  const rank = rankOf(card.face);
  return rank !== 'J' && rank !== '7' && rank !== '8';
}

/** Replay a recorded Mau-Mau move list: seat:action, or seat:draw. */
function replayMauMau(seed, moves) {
  let state = dealMauMau(randomFromSeed(seed));
  for (const move of moves) {
    const [seatText, action] = move.split(':');
    expect(state.turn).toBe(Number(seatText));
    const next =
      action === 'draw'
        ? applyMauMau(state, { type: 'draw' })
        : applyMauMau(state, { type: 'play', cardId: action });
    expect(next).not.toBe(state);
    state = next;
  }
  return state;
}

describe('cardStatus', () => {
  it('eventForSkat reports a pass with the passing seat', () => {
    const dealt = dealSkat(2, randomFromSeed(7));
    const passed = applySkat(dealt, 1, { kind: 'pass' });
    expect(passed).not.toBe(dealt);
    expect(diff(eventForSkat, dealt, passed)).toEqual({
      kind: 'pass',
      seat: 1,
    });
  });

  it('eventForSkat reports the next bid value and its actor', () => {
    const dealt = dealSkat(2, randomFromSeed(7));
    const first = applySkat(dealt, 1, { kind: 'bid', value: 18 });
    expect(first).not.toBe(dealt);
    expect(diff(eventForSkat, dealt, first)).toEqual({
      kind: 'bid',
      seat: 1,
      value: 18,
    });
    const second = applySkat(first, 2, { kind: 'bid', value: 20 });
    expect(second).not.toBe(first);
    expect(diff(eventForSkat, first, second)).toEqual({
      kind: 'bid',
      seat: 2,
      value: 20,
    });
  });

  it('eventForSkat reports Ramsch when the third pass ends the auction', () => {
    const dealt = dealSkat(2, randomFromSeed(7));
    const one = applySkat(dealt, 1, { kind: 'pass' });
    const two = applySkat(one, 2, { kind: 'pass' });
    const three = applySkat(two, 0, { kind: 'pass' });
    expect(diff(eventForSkat, dealt, one)).toEqual({
      kind: 'pass',
      seat: 1,
    });
    expect(diff(eventForSkat, one, two)).toEqual({ kind: 'pass', seat: 2 });
    expect(diff(eventForSkat, two, three)).toEqual({ kind: 'ramsch' });
    expect(three.phase).toBe('play');
    expect(three.contract).toEqual({ kind: 'ramsch' });
  });

  it('eventForSkat reports declare, discard, play and a completed trick in order', () => {
    const dealt = dealSkat(2, randomFromSeed(7));
    let state = applySkat(dealt, 1, { kind: 'pass' });
    state = applySkat(state, 2, { kind: 'pass' });
    state = applySkat(state, 0, { kind: 'bid', value: 18 });
    const declared = applySkat(state, 0, {
      kind: 'declare',
      contract: {
        kind: 'grand',
        hand: false,
        schneider: false,
        schwarz: false,
      },
    });
    expect(declared).not.toBe(state);
    expect(diff(eventForSkat, state, declared)).toEqual({
      kind: 'declare',
      seat: 0,
      contract: 'grand',
    });
    const picks = [declared.hands[0][0], declared.hands[0][1]];
    const discarded = applySkat(declared, 0, {
      kind: 'discard',
      cards: picks,
    });
    expect(discarded).not.toBe(declared);
    expect(diff(eventForSkat, declared, discarded)).toEqual({
      kind: 'discard',
      seat: 0,
    });
    let prev = discarded;
    for (let index = 0; index < 3; index += 1) {
      const seat = (prev.leader + prev.trick.length) % 3;
      const played = legalSkatCards(prev, seat)[0];
      const next = applySkat(prev, seat, { kind: 'play', card: played });
      expect(next).not.toBe(prev);
      if (index < 2) {
        expect(diff(eventForSkat, prev, next)).toEqual({
          kind: 'play',
          seat,
          card: played,
        });
      } else {
        const last = next.tricks[next.tricks.length - 1];
        expect(diff(eventForSkat, prev, next)).toEqual({
          kind: 'trick',
          seat: last.winner,
          points: last.points,
        });
        expect(trickResultFor(next.tricks)).toEqual({
          winnerSeat: last.winner,
          points: last.points,
        });
      }
      prev = next;
    }
    expect(prev.tricks).toHaveLength(1);
  });

  it('eventForDoppelkopf reports an announcement, who leads and a trick result', () => {
    const dealt = dealDoppelkopf(randomFromSeed(11));
    const choice = legalAnnouncements(dealt, 0)[0];
    expect(choice).toBeDefined();
    const announced = applyDoppelkopf(dealt, 0, {
      kind: 'announce',
      announcement: choice,
    });
    expect(announced).not.toBe(dealt);
    expect(diff(eventForDoppelkopf, dealt, announced)).toEqual({
      kind: 'announce',
      announcement: choice,
    });
    const leading = applyDoppelkopf(announced, 0, { kind: 'continue' });
    expect(leading).not.toBe(announced);
    expect(diff(eventForDoppelkopf, announced, leading)).toEqual({
      kind: 'leads',
      seat: leading.leader,
    });
    let prev = leading;
    for (let index = 0; index < 4; index += 1) {
      const seat = prev.turn;
      const played = legalDokoCards(prev, seat)[0];
      const next = applyDoppelkopf(prev, seat, { kind: 'play', card: played });
      expect(next).not.toBe(prev);
      if (index < 3) {
        expect(diff(eventForDoppelkopf, prev, next)).toEqual({
          kind: 'play',
          seat,
          card: played,
        });
      } else {
        const last = next.tricks[next.tricks.length - 1];
        expect(diff(eventForDoppelkopf, prev, next)).toEqual({
          kind: 'trick',
          seat: last.winner,
          points: last.points,
        });
        expect(trickResultFor(next.tricks)).toEqual({
          winnerSeat: last.winner,
          points: last.points,
        });
      }
      prev = next;
    }
    expect(prev.tricks).toHaveLength(1);
  });

  it('eventForRomme reports draw, meld, layoff and discard', () => {
    const dealt = dealRomme(3, 2, randomFromSeed(47));
    const drawn = applyRomme(dealt, 0, { kind: 'draw' });
    expect(drawn).not.toBe(dealt);
    expect(diff(eventForRomme, dealt, drawn)).toEqual({
      kind: 'draw',
      seat: 0,
    });
    const meldIds = ['10S#2', 'QS#2', 'KS#2', 'JS#2'];
    const meldCards = drawn.hands[0].filter((entry) =>
      meldIds.includes(entry.id),
    );
    expect(meldCards).toHaveLength(4);
    const melded = applyRomme(drawn, 0, { kind: 'meld', cards: meldCards });
    expect(melded).not.toBe(drawn);
    expect(diff(eventForRomme, drawn, melded)).toEqual({
      kind: 'meld',
      seat: 0,
      count: 4,
    });
    const layoff = legalLayoffs(melded, 0)[0];
    expect(layoff).toBeDefined();
    const laid = applyRomme(melded, 0, {
      kind: 'layoff',
      card: layoff.card,
      meld: layoff.meld,
    });
    expect(laid).not.toBe(melded);
    expect(diff(eventForRomme, melded, laid)).toEqual({
      kind: 'layoff',
      seat: 0,
      count: 1,
    });
    const discard = laid.hands[0][0];
    const discarded = applyRomme(laid, 0, { kind: 'discard', card: discard });
    expect(discarded).not.toBe(laid);
    expect(diff(eventForRomme, laid, discarded)).toEqual({
      kind: 'discardCard',
      seat: 0,
      card: discard,
    });
  });

  it('eventForMauMau reports play, wish, draw and a special card', () => {
    const playDeal = dealMauMau(randomFromSeed(1));
    const plainCard = legalPlays(playDeal).find(isPlain);
    expect(plainCard).toBeDefined();
    const played = applyMauMau(playDeal, {
      type: 'play',
      cardId: plainCard.id,
    });
    expect(played).not.toBe(playDeal);
    expect(diff(eventForMauMau, playDeal, played)).toEqual({
      kind: 'play',
      seat: 0,
      card: plainCard,
    });

    const wishDeal = dealMauMau(randomFromSeed(15));
    const jack = legalPlays(wishDeal).find(
      (entry) => rankOf(entry.face) === 'J',
    );
    expect(jack).toBeDefined();
    const wished = applyMauMau(wishDeal, {
      type: 'play',
      cardId: jack.id,
      wish: 'C',
    });
    expect(wished).not.toBe(wishDeal);
    expect(diff(eventForMauMau, wishDeal, wished)).toEqual({
      kind: 'wish',
      seat: 0,
      suit: 'C',
    });

    const drawDeal = dealMauMau(randomFromSeed(26));
    expect(legalPlays(drawDeal)).toHaveLength(0);
    const drew = applyMauMau(drawDeal, { type: 'draw' });
    expect(drew).not.toBe(drawDeal);
    expect(diff(eventForMauMau, drawDeal, drew)).toEqual({
      kind: 'draw',
      seat: 0,
    });

    const skipDeal = dealMauMau(randomFromSeed(3));
    const eight = legalPlays(skipDeal).find(
      (entry) => rankOf(entry.face) === '8',
    );
    expect(eight).toBeDefined();
    const skipped = applyMauMau(skipDeal, {
      type: 'play',
      cardId: eight.id,
    });
    expect(skipped).not.toBe(skipDeal);
    expect(diff(eventForMauMau, skipDeal, skipped)).toEqual({
      kind: 'skip',
      seat: 0,
    });

    const sevenDeal = dealMauMau(randomFromSeed(12));
    const seven = legalPlays(sevenDeal).find(
      (entry) => rankOf(entry.face) === '7',
    );
    expect(seven).toBeDefined();
    const drewTwo = applyMauMau(sevenDeal, {
      type: 'play',
      cardId: seven.id,
    });
    expect(drewTwo).not.toBe(sevenDeal);
    expect(diff(eventForMauMau, sevenDeal, drewTwo)).toEqual({
      kind: 'drawTwo',
      seat: 0,
    });

    const atTwo = replayMauMau(4, [
      '0:KS',
      '1:draw',
      '2:KC',
      '0:QC',
      '1:QS',
      '2:draw',
      '0:QD',
      '1:7D',
    ]);
    expect(atTwo.turn).toBe(0);
    expect(atTwo.hands[0]).toHaveLength(2);
    const called = applyMauMau(atTwo, { type: 'mau' });
    expect(called).not.toBe(atTwo);
    expect(diff(eventForMauMau, atTwo, called)).toEqual({
      kind: 'mau',
      seat: 0,
    });

    const beforePenalty = replayMauMau(6, [
      '0:9S',
      '1:KS',
      '2:KD',
      '0:10D',
      '1:7D',
      '0:draw',
      '1:7H',
      '0:draw',
    ]);
    expect(beforePenalty.turn).toBe(1);
    expect(beforePenalty.hands[1]).toHaveLength(2);
    const plain = legalPlays(beforePenalty).find(isPlain);
    expect(plain).toBeDefined();
    const penalised = applyMauMau(beforePenalty, {
      type: 'play',
      cardId: plain.id,
    });
    expect(penalised).not.toBe(beforePenalty);
    expect(diff(eventForMauMau, beforePenalty, penalised)).toEqual({
      kind: 'penalty',
      seat: 1,
    });
  });

  it('eventForDoppelkopf and eventForSkat return null for an unchanged state and mutate nothing', () => {
    const skat = dealSkat(2, randomFromSeed(7));
    const doko = dealDoppelkopf(randomFromSeed(11));
    const romme = dealRomme(3, 2, randomFromSeed(47));
    const mau = dealMauMau(randomFromSeed(1));

    expect(diff(eventForSkat, skat, skat)).toBeNull();
    expect(diff(eventForDoppelkopf, doko, doko)).toBeNull();
    expect(diff(eventForRomme, romme, romme)).toBeNull();
    expect(diff(eventForMauMau, mau, mau)).toBeNull();

    expect(eventForSkat(skat, JSON.parse(JSON.stringify(skat)))).toBeNull();
    expect(
      eventForDoppelkopf(doko, JSON.parse(JSON.stringify(doko))),
    ).toBeNull();

    expect(trickResultFor([])).toBeNull();

    const skatNext = applySkat(skat, 1, { kind: 'pass' });
    expect(diff(eventForSkat, skat, skatNext)).not.toBeNull();
    const dokoNext = applyDoppelkopf(doko, 0, { kind: 'continue' });
    expect(diff(eventForDoppelkopf, doko, dokoNext)).not.toBeNull();
  });
});
