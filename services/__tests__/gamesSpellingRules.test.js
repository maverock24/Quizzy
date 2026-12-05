import {
  nextWord,
  pulseTile,
  rackFor,
  rackRows,
  startRound,
  startWord,
  tapLetter,
  tilesPerRow,
} from '../games/spellingRules';

/**
 * A small deterministic generator, the shape the other game tests use. The
 * rules only read `word` off a pool entry, so a stand-in is as good as a
 * bundled record for everything the module does.
 */
function seeded(seed = 7) {
  let value = seed;
  return () => {
    value = (value * 31 + 11) % 101;
    return value / 101;
  };
}

/** Enough words for one round, of six different lengths. */
function pool() {
  return ['window', 'cat', 'balloon', 'egg', 'horse', 'train', 'apple'].map(
    (word) => ({ word }),
  );
}

/** Nothing on the rack moves with this source, so a rack can be read directly. */
const noShuffle = () => 0;

/** Spell `word` out through the rules, tap by tap, in its own order. */
function spell(word) {
  let state = startWord(word, seeded());
  for (const letter of word.toLowerCase()) {
    const placed = tapLetter(state, letter);
    if (placed.outcome === 'refused') {
      // Every letter is on the rack, so a refusal here is a real failure.
      throw new Error(`refused ${letter} while spelling ${word}`);
    }
    state = placed.state;
  }
  return state;
}

describe('spelling rules', () => {
  it('a round is six words, each of them once, and the shortest word comes first', () => {
    const round = startRound({ words: pool(), random: noShuffle });
    const words = round.words.map((entry) => entry.word);

    expect(words).toHaveLength(6);
    expect(new Set(words).size).toBe(6);
    expect(words).toEqual([...words].sort((a, b) => a.length - b.length));
    expect(round.done).toBe(0);
    expect(round.hints).toBe(0);
    expect(round.finished).toBe(false);
  });

  it("the rack holds the word's own letters and nothing else, in lowercase", () => {
    const rack = rackFor('Horse', seeded());

    expect(rack).toHaveLength(5);
    expect([...rack].sort()).toEqual(['e', 'h', 'o', 'r', 's']);
    expect(rack.every((letter) => letter === letter.toLowerCase())).toBe(true);
  });

  it('the rack keeps duplicate letters as separate tiles, so a word with a double letter is solvable', () => {
    const state = startWord('balloon', seeded());

    expect(state.rack).toHaveLength(7);
    expect(state.rack.filter((letter) => letter === 'l')).toHaveLength(2);
    expect(state.rack.filter((letter) => letter === 'o')).toHaveLength(2);
    expect(spell('balloon').solved).toBe(true);
  });

  it('the rack is seed-stable and a source that answers exactly 1 still deals every letter', () => {
    expect(rackFor('apple', seeded(3))).toEqual(rackFor('apple', seeded(3)));

    const clamped = rackFor('apple', () => 1);
    expect(clamped).toHaveLength(5);
    expect([...clamped].sort()).toEqual(['a', 'e', 'l', 'p', 'p']);

    // The same clamp has to hold for a whole round, not only one word.
    const round = startRound({ words: pool(), random: () => 1 });
    expect(round.words).toHaveLength(6);
    expect(new Set(round.words.map((entry) => entry.word)).size).toBe(6);
  });

  it('a wrong letter is refused: it is not placed and the box count does not change', () => {
    const state = startWord('cat', noShuffle);
    const result = tapLetter(state, 'o');

    expect(result.outcome).toBe('refused');
    expect(result.state.placed).toEqual([]);
    expect(result.state.placed).toHaveLength(state.placed.length);
    expect(result.state.used).toEqual([]);
    expect(result.state.solved).toBe(false);
  });

  it('a refused letter never advances the box it was refused in, however many times it is tapped', () => {
    // `t` is in the word, and still wrong: the next box needs `c`.
    let result = tapLetter(startWord('cat', noShuffle), 't');
    expect(result.outcome).toBe('refused');

    for (let tap = 0; tap < 5; tap += 1) {
      result = tapLetter(result.state, 't');
    }

    expect(result.state.placed).toEqual([]);
    expect(result.state.refusals).toBe(6);
  });

  it('the first refusal of a box does not pulse, and the second does', () => {
    const first = tapLetter(startWord('cat', noShuffle), 'x');
    const second = tapLetter(first.state, 'x');

    expect(first.pulse).toBe(false);
    expect(first.state.hints).toBe(0);
    expect(second.pulse).toBe(true);
    expect(second.state.hints).toBe(1);

    // The third refusal has nothing left to say: the pulse is already shown.
    const third = tapLetter(second.state, 'x');
    expect(third.pulse).toBe(false);
    expect(third.state.hints).toBe(1);
  });

  it('a pulse names the tile that holds the next letter, and two double tiles are both correct for one box', () => {
    // `noShuffle` deals the word's own order, so the tiles can be named.
    let state = startWord('balloon', noShuffle);
    state = tapLetter(state, 'b').state;
    state = tapLetter(state, 'a').state;

    expect(pulseTile(state)).toBe(2);
    state = tapLetter(state, 'l').state;
    expect(state.used).toEqual([0, 1, 2]);

    // The second `l` tile is just as correct for the box that is now open.
    expect(pulseTile(state)).toBe(3);
    const second = tapLetter(state, 'l');
    expect(second.outcome).toBe('placed');
    expect(second.state.used).toEqual([0, 1, 2, 3]);
  });

  it("a correct letter fills the next box from the left and clears the box's refusals", () => {
    const refused = tapLetter(startWord('cat', noShuffle), 'z');
    expect(refused.state.refusals).toBe(1);

    const placed = tapLetter(refused.state, 'c');
    expect(placed.outcome).toBe('placed');
    expect(placed.state.placed).toEqual(['c']);
    expect(placed.state.refusals).toBe(0);
    expect(placed.state.solved).toBe(false);
  });

  it('the last letter solves the word exactly once and a further tap is refused', () => {
    let state = startWord('cat', noShuffle);
    state = tapLetter(state, 'c').state;
    state = tapLetter(state, 'a').state;

    const last = tapLetter(state, 't');
    expect(last.outcome).toBe('solved');
    expect(last.state.solved).toBe(true);
    expect(pulseTile(last.state)).toBe(-1);

    const again = tapLetter(last.state, 't');
    expect(again.outcome).toBe('refused');
    expect(again.pulse).toBe(false);
    expect(again.state.placed).toEqual(['c', 'a', 't']);
    expect(again.state.hints).toBe(0);
  });

  it("a hint is counted once per pulse, and the round's hints are the sum of its words", () => {
    let state = startWord('cat', noShuffle);
    // Refuse twice, which is one pulse, and refuse a third time, which is none.
    state = tapLetter(state, 'x').state;
    state = tapLetter(state, 'x').state;
    state = tapLetter(state, 'x').state;
    expect(state.hints).toBe(1);

    let round = startRound({ words: pool(), random: noShuffle });
    round = nextWord(round, state.hints);
    round = nextWord(round, 0);
    round = nextWord(round, 2);

    expect(round.hints).toBe(3);
    expect(round.done).toBe(3);
  });

  it('the round advances after the sixth solved word and is not finished before it', () => {
    let round = startRound({ words: pool(), random: noShuffle });

    for (let word = 0; word < 6; word += 1) {
      if (word < 5) {
        round = nextWord(round, 0);
        expect(round.finished).toBe(false);
        continue;
      }
      expect(round.hints).toBe(0);
      round = nextWord(round, 0);
    }

    expect(round.done).toBe(6);
    expect(round.finished).toBe(true);
    // A finished round stays put rather than dealing a seventh word.
    expect(nextWord(round, 4)).toEqual(round);

    // And six words actually spell out through the rules, one after the next.
    const solved = pool().slice(0, 6);
    expect(
      solved
        .map((entry) => spell(entry.word).solved)
        .every((value) => value === true),
    ).toBe(true);
  });

  it("tapLetter('') and a letter that is not in the word are both refused without throwing", () => {
    const empty = tapLetter(startWord('cat', noShuffle), '');
    expect(empty.outcome).toBe('refused');
    expect(empty.state.placed).toEqual([]);

    const absent = tapLetter(startWord('cat', noShuffle), 'z');
    expect(absent.outcome).toBe('refused');
    expect(absent.state.placed).toEqual([]);

    // A word with no letters is an empty rack, not a crash.
    const none = startWord('');
    expect(none.rack).toEqual([]);
    expect(none.solved).toBe(true);
    expect(tapLetter(none, 'a').outcome).toBe('refused');
    expect(rackFor('')).toEqual([]);
  });

  it("a nine-letter word is out of the list's band but the rack still deals it, so the rule is content's, not the module's", () => {
    const state = startWord('elephants', seeded());

    expect(state.rack).toHaveLength(9);
    expect([...state.rack].sort()).toEqual([...'elephants'].sort());
    expect(spell('elephants').solved).toBe(true);
  });
});

/** The side of one tile when `count` of them and their 8 px gaps fill 350 px. */
function sideFor(count) {
  return Math.floor((350 - 8 * (count - 1)) / count);
}

describe('the rack rows', () => {
  it('a twelve-letter word lays out in two rows of six, losing no letter and no duplicate', () => {
    const rack = rackFor('conversation', seeded(5));
    const rows = rackRows(rack, 6);

    expect(rack).toHaveLength(12);
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.length)).toEqual([6, 6]);

    // Nothing is lost and nothing is merged: the two `o` tiles and the two `n`
    // tiles are still four tiles, in the order they were dealt.
    const flattened = rows.flat();
    expect(flattened).toEqual(rack);
    expect([...flattened].sort()).toEqual([...'conversation'].sort());
    expect(flattened.filter((letter) => letter === 'o')).toHaveLength(2);
    expect(flattened.filter((letter) => letter === 'n')).toHaveLength(2);
  });

  it('a seven-letter word is two rows, neither of them wider than six', () => {
    const rows = rackRows(rackFor('balloon', seeded(2)), 6);

    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.length <= 6)).toBe(true);
    // Balanced, not filled to the brim: six and one would be a hop and a drop.
    expect(rows.map((row) => row.length)).toEqual([4, 3]);
    expect(rows.flat()).toHaveLength(7);
  });

  it('a three-letter word stays on one row, and an empty word has no rows', () => {
    expect(rackRows(rackFor('cat', seeded()), 6)).toEqual([['c', 'a', 't']]);
    expect(rackRows([], 6)).toEqual([]);
    expect(rackRows(startWord('').rack, 6)).toEqual([]);
  });

  it('a per-row count that cannot wrap is one row rather than a division by zero', () => {
    const rack = rackFor('elephants', seeded());

    expect(rackRows(rack, 0)).toHaveLength(1);
    expect(rackRows(rack, 0).flat()).toEqual(rack);
    expect(rackRows(rack, -3).flat()).toEqual(rack);
    expect(rackRows(rack, Number.NaN).flat()).toEqual(rack);
  });

  it('the cap is six at 390 px because a seventh tile is under the 44 px floor', () => {
    // contentWidth(390) is 350, which is the whole arithmetic: six fit, seven
    // do not, so two rows hold exactly the longest word's twelve letters.
    expect(tilesPerRow(350, 8, 44)).toBe(6);
    expect(sideFor(6)).toBeGreaterThanOrEqual(44);
    expect(sideFor(7)).toBeLessThan(44);

    // Narrower content caps lower rather than shrinking past the floor.
    expect(tilesPerRow(280, 8, 44)).toBe(5);
    expect(tilesPerRow(0, 8, 44)).toBe(1);
  });

  it('a pulse names a tile in the second row, and that tile is still the right one', () => {
    // `noShuffle` deals the word's own order, so the seventh tile is the
    // seventh letter and sits in the second row.
    let state = startWord('conversation', noShuffle);
    for (const letter of 'conver') {
      state = tapLetter(state, letter).state;
    }

    const rows = rackRows(state.rack, 6);
    const hinted = pulseTile(state);
    expect(hinted).toBe(6);
    expect(rows[1]).toContain(state.rack[hinted]);
    expect(rows[0]).not.toContain(state.rack[hinted]);

    // And the whole word still spells out from the second row's tiles.
    const solved = spell('conversation');
    expect(solved.solved).toBe(true);
    expect(solved.placed.join('')).toBe('conversation');
  });
});
