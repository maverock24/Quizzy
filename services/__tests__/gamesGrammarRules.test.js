import { GRAMMAR_ITEMS } from '../games/grammarItems';
import {
  CHOICES,
  DECLARED_TESTS,
  GAP,
  GRAMMAR_POINTS,
  GRAMMAR_RULES,
  ROUND_QUESTIONS,
  adjacentPoints,
  explanationRuns,
  fillGap,
  grammarExplanationKey,
  grammarRuleKey,
  judge,
  missCount,
  pickRound,
  splitGap,
  survivors,
} from '../games/grammarRules';

/**
 * A small deterministic generator, the shape the other game tests use.
 */
function seeded(seed = 7) {
  let value = seed;
  return () => {
    value = (value * 31 + 11) % 101;
    return value / 101;
  };
}

/**
 * Distinct points with items at this level: ten on each, so a round of ten
 * spends every point of its level. The round cases pin this number beside the
 * deal, because a round can only be as long as the level has points.
 */
function pointsAt(level) {
  return new Set(
    GRAMMAR_ITEMS.filter((item) => item.level === level).map(
      (item) => item.point,
    ),
  ).size;
}

/** A compare-by-value prompt key, so two spellings of one sentence collide. */
function keyOf(prompt) {
  return prompt.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** The rule record an item's point names, or `undefined` when it names none. */
function ruleFor(point) {
  return GRAMMAR_RULES.find((entry) => entry.point === point);
}

/** Points whose items have landed, which is every point in the bank. */
const POINTS_WITH_ITEMS = GRAMMAR_POINTS.filter((point) =>
  GRAMMAR_ITEMS.some((item) => item.point === point),
);

/** Non-finite words are not sentences; the read-aloud limits are words. */
function wordCount(text) {
  return text.trim().split(/\s+/).length;
}

/** The indices of the options that survive one point's declared test. */
function passing(item, point) {
  const context = splitGap(item.prompt);
  if (context === null) return [];
  const test = DECLARED_TESTS[point];
  const found = [];
  item.options.forEach((option, index) => {
    if (test(context, option)) found.push(index);
  });
  return found;
}

/**
 * The adjacent-point check: for every point either side of this one in working
 * order, run its declared test over the same three options. A test that singles
 * out a different option means the item can be decided by another point, which
 * is the failure the check exists to catch.
 */
function adjacentDisagreements(item) {
  const found = [];
  for (const point of adjacentPoints(item.point)) {
    const dealt = passing(item, point);
    if (dealt.length === 1 && dealt[0] !== item.answer) {
      found.push({ point, index: dealt[0] });
    }
  }
  return found;
}

describe('the grammar bank, structurally', () => {
  it('is one hundred and twenty items and twenty points, six for each point that has items', () => {
    expect(GRAMMAR_ITEMS).toHaveLength(120);
    expect(GRAMMAR_POINTS).toHaveLength(20);
    expect(POINTS_WITH_ITEMS).toHaveLength(GRAMMAR_POINTS.length);
    for (const point of POINTS_WITH_ITEMS) {
      const ofPoint = GRAMMAR_ITEMS.filter((item) => item.point === point);
      expect(ofPoint).toHaveLength(6);
    }
  });

  it('is sixty A2 items and sixty B1 items', () => {
    const a2 = GRAMMAR_ITEMS.filter((item) => item.level === 'a2');
    const b1 = GRAMMAR_ITEMS.filter((item) => item.level === 'b1');

    expect(a2).toHaveLength(60);
    expect(b1).toHaveLength(60);
    expect(a2.every((item) => ruleFor(item.point).level === 'a2')).toBe(true);
    expect(b1.every((item) => ruleFor(item.point).level === 'b1')).toBe(true);
  });

  it('gives every item a unique id', () => {
    const ids = GRAMMAR_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keys every item to a point that exists, with that point’s level', () => {
    for (const item of GRAMMAR_ITEMS) {
      const rule = ruleFor(item.point);
      expect(rule).toBeDefined();
      expect(item.rule).toBe(item.point);
      expect(item.level).toBe(rule.level);
    }
  });

  it('gives every item three distinct options and an answer index into them', () => {
    for (const item of GRAMMAR_ITEMS) {
      expect(item.options).toHaveLength(CHOICES);
      expect(Number.isInteger(item.answer)).toBe(true);
      expect(item.answer).toBeGreaterThanOrEqual(0);
      expect(item.answer).toBeLessThan(CHOICES);
      const normalised = item.options.map((option) =>
        option.trim().toLowerCase(),
      );
      expect(new Set(normalised).size).toBe(CHOICES);
      for (const option of normalised) {
        expect(option.length).toBeGreaterThan(0);
        expect(wordCount(option)).toBeLessThanOrEqual(3);
      }
    }
  });

  it('carries exactly one gap in every prompt', () => {
    for (const item of GRAMMAR_ITEMS) {
      const gaps = item.prompt.split(GAP).length - 1;
      expect(gaps).toBe(1);
      expect(splitGap(item.prompt)).not.toBeNull();
    }
  });

  it('draws the key into a clean sentence, with no doubled or stray space', () => {
    for (const item of GRAMMAR_ITEMS) {
      const filled = fillGap(item, item.answer);
      expect(filled).not.toContain(GAP);
      expect(filled).not.toMatch(/ {2}/);
      expect(filled).not.toMatch(/ [.,?!]/);
      expect(filled).toBe(filled.trim());
      expect(filled).toContain(item.options[item.answer]);
    }
  });

  it('never asks the same sentence twice', () => {
    const keys = GRAMMAR_ITEMS.map((item) => keyOf(item.prompt));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('justifies every distractor and leaves the key’s own slot empty', () => {
    for (const item of GRAMMAR_ITEMS) {
      expect(item.whyWrong).toHaveLength(CHOICES);
      item.whyWrong.forEach((reason, index) => {
        if (index === item.answer) {
          expect(reason).toBe('');
        } else {
          expect(reason.trim().length).toBeGreaterThan(0);
        }
      });
    }
  });

  it('keeps every prompt to twelve words and every explanation to fourteen', () => {
    for (const item of GRAMMAR_ITEMS) {
      expect(wordCount(item.prompt)).toBeLessThanOrEqual(12);
      expect(wordCount(item.explanation)).toBeLessThanOrEqual(14);
      expect(item.explanation.trim().length).toBeGreaterThan(0);
    }
  });

  it('never puts an option word in its own prompt, so the page cannot be pattern-matched', () => {
    // A prompt holding its own key hands the answer to a child who reads the
    // sentence instead of choosing by grammar. `article-03` ("finish the
    // race") and `prepPlace-06` ("at six") both did, and were rewritten.
    //
    // The plural items are the one deliberate exception: each names the
    // singular after `one` ("one child outside and three __"), which is the cue
    // the point is taught from, and one of their distractors is that same
    // singular. Nothing else may repeat a word it is asking for.
    const offenders = GRAMMAR_ITEMS.filter((item) => {
      if (item.point === 'plural') return false;
      const words = new Set(item.prompt.toLowerCase().match(/[a-z']+/g) ?? []);
      return item.options.some((option) => words.has(option.toLowerCase()));
    }).map((item) => item.id);

    expect(offenders).toEqual([]);
  });

  it('keeps a grammar term out of every child-facing explanation', () => {
    // The research's rule: the item's point is not named in child-facing text.
    // "so it needs the passive" teaches a label a ten year old has not met.
    const terms =
      /\b(passive|present perfect|past perfect|past simple|present simple|second conditional|first conditional|reported speech|comparative|superlative|tense|article|preposition|quantifier|connector)\b/i;
    const named = GRAMMAR_ITEMS.filter((item) =>
      terms.test(item.explanation),
    ).map((item) => `${item.id}: ${item.explanation}`);

    expect(named).toEqual([]);
  });

  it('writes a quoted word in backticks the screen can draw as a run', () => {
    for (const item of GRAMMAR_ITEMS) {
      const runs = explanationRuns(item.explanation);
      // Joined, the runs are the explanation with no mark in it: what a child
      // reads, and what the i18n sweep strips.
      expect(runs.map((run) => run.text).join('')).toBe(
        item.explanation.replace(/`/g, ''),
      );
      expect(runs.some((run) => run.quoted)).toBe(true);
      for (const run of runs) {
        expect(run.text).not.toContain('`');
      }
    }
  });

  it('holds two of each answer index per point, and each index near a third', () => {
    for (const point of POINTS_WITH_ITEMS) {
      const ofPoint = GRAMMAR_ITEMS.filter((item) => item.point === point);
      for (let index = 0; index < CHOICES; index += 1) {
        expect(ofPoint.filter((item) => item.answer === index)).toHaveLength(2);
      }
    }
    const third = 1 / CHOICES;
    for (let index = 0; index < CHOICES; index += 1) {
      const share =
        GRAMMAR_ITEMS.filter((item) => item.answer === index).length /
        GRAMMAR_ITEMS.length;
      // Five percentage points either side of a third: position must not be a
      // thing a child can learn from the bank.
      expect(Math.abs(share - third)).toBeLessThanOrEqual(0.05);
    }
  });
});

describe('the grammar bank, proved', () => {
  it('leaves exactly one option standing under its own declared test', () => {
    const failed = [];
    for (const item of GRAMMAR_ITEMS) {
      const standing = survivors(item);
      const ok = standing.length === 1 && standing[0] === item.answer;
      if (!ok) {
        failed.push({ id: item.id, point: item.point, key: item.answer });
      }
    }
    expect(failed).toEqual([]);
  });

  it('cannot be decided by an adjacent point’s test', () => {
    const flagged = [];
    for (const item of GRAMMAR_ITEMS) {
      const found = adjacentDisagreements(item);
      if (found.length > 0) flagged.push({ id: item.id, found });
    }
    expect(flagged).toEqual([]);
  });

  it('the adjacent check can fail: a prepTime item keyed to the wrong slot', () => {
    // A place question, filed under the time point. Its own test says nothing,
    // and the place test beside it singles out `at`, which is not the key.
    const misfiled = {
      id: 'fixture-01',
      point: 'prepTime',
      level: 'a2',
      prompt: 'I will meet you __ the bus stop at six.',
      options: ['in', 'on', 'at'],
      answer: 0,
      rule: 'prepTime',
      explanation: 'A bus stop is a place to meet.',
      whyWrong: ['', '', ''],
    };

    expect(survivors(misfiled)).toEqual([]);
    expect(adjacentDisagreements(misfiled)).toEqual([
      { point: 'prepPlace', index: 2 },
    ]);
  });

  it('the single survivor test can fail: an item keyed to the wrong option', () => {
    const broken = {
      ...GRAMMAR_ITEMS[0],
      answer: 2,
    };

    expect(survivors(broken)).toEqual([0]);
  });
});

describe('a grammar round', () => {
  it('is ten questions at one level, with no point twice', () => {
    for (const level of ['a2', 'b1']) {
      // Ten points a level and ten questions a round: the deal spends every
      // point of the level, so the point count is part of the assertion.
      expect(pointsAt(level)).toBe(10);
      const round = pickRound({ level, random: seeded(5) });
      expect(round).toHaveLength(ROUND_QUESTIONS);
      expect(round.every((item) => item.level === level)).toBe(true);
      const points = round.map((item) => item.point);
      expect(new Set(points).size).toBe(ROUND_QUESTIONS);
    }
  });

  it('holds no repeated point over many deals', () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const round = pickRound({ level: 'a2', random: seeded(seed) });
      const points = new Set(round.map((item) => item.point));
      expect(points.size).toBe(round.length);
    }
  });

  it('excludes the previous round’s ids', () => {
    const first = pickRound({ level: 'b1', random: seeded(3) });
    const played = first.map((item) => item.id);
    const second = pickRound({
      level: 'b1',
      exclude: played,
      random: seeded(4),
    });

    expect(second).toHaveLength(ROUND_QUESTIONS);
    for (const item of second) {
      expect(played).not.toContain(item.id);
    }
  });

  it('excludes a played id even when a source never shuffles', () => {
    const played = GRAMMAR_ITEMS.slice(0, 5).map((item) => item.id);
    const round = pickRound({
      level: 'a2',
      exclude: played,
      random: () => 0,
    });

    expect(round).toHaveLength(ROUND_QUESTIONS);
    for (const item of round) {
      expect(played).not.toContain(item.id);
    }
  });

  it('deals a shorter round rather than one point twice', () => {
    const narrow = GRAMMAR_ITEMS.filter((item) => item.point === 'article');
    const round = pickRound({ items: narrow, random: seeded(2) });

    expect(narrow.length).toBeGreaterThanOrEqual(1);
    expect(round).toHaveLength(1);
  });

  it('deals ten questions from ten points at either level, with a single-point fixture', () => {
    // Ten points and one item each per level, so the pool can supply exactly
    // what `ROUND_QUESTIONS` asks for and not one question more: a deal that
    // reached for an eleventh would come back short, and the length below
    // would catch it. Nothing in this fixture reaches the screen, so only the
    // fields the deal reads are filled in.
    const synthetic = ['a2', 'b1'].flatMap((level) => {
      const points =
        level === 'a2' ? GRAMMAR_POINTS.slice(0, 10) : GRAMMAR_POINTS.slice(10);
      return points.map((point) => ({
        id: `${level}-${point}`,
        point,
        level,
        prompt: 'She __ here.',
        options: ['is', 'are', 'be'],
        answer: 0,
        rule: point,
        explanation: '`is` fits `she`.',
        whyWrong: ['', '`are` does not agree with `she`.', '`be` has no -s.'],
      }));
    });

    for (const level of ['a2', 'b1']) {
      const round = pickRound({ items: synthetic, level, random: seeded(1) });
      expect(round).toHaveLength(ROUND_QUESTIONS);
      expect(new Set(round.map((item) => item.point)).size).toBe(
        ROUND_QUESTIONS,
      );
    }
  });

  it('clamps a count that cannot be dealt, and a source that answers one', () => {
    expect(pickRound({ level: 'b1', count: 0 })).toEqual([]);
    expect(pickRound({ level: 'b1', count: 99 })).toHaveLength(ROUND_QUESTIONS);
    expect(pickRound({ level: 'a2', count: Number.NaN })).toEqual([]);
    expect(pickRound({ level: 'a2', random: () => 1 })).toHaveLength(
      ROUND_QUESTIONS,
    );
  });
});

describe('judging an answer and counting the misses', () => {
  it('scores the key right, a distractor wrong, and a stray tap ignored', () => {
    const item = GRAMMAR_ITEMS[0];
    const wrong = item.answer === 0 ? 1 : 0;

    expect(judge(item, item.answer)).toBe('right');
    expect(judge(item, wrong)).toBe('wrong');
    expect(judge(item, -1)).toBe('ignored');
    expect(judge(item, CHOICES)).toBe('ignored');
    expect(judge(item, 1.5)).toBe('ignored');
    expect(judge(item, Number.NaN)).toBe('ignored');
  });

  it('counts one miss per wrong tap, and nothing else', () => {
    expect(missCount([])).toBe(0);
    expect(missCount(['right', 'right'])).toBe(0);
    expect(missCount(['wrong', 'right', 'wrong', 'ignored'])).toBe(2);
  });

  it('counts a whole round: ten keys is no miss, ten others is ten', () => {
    const round = pickRound({ level: 'a2', random: seeded(9) });
    const allRight = round.map((item) => judge(item, item.answer));
    const allWrong = round.map((item) => {
      const other = item.answer === 0 ? 1 : 0;
      return judge(item, other);
    });

    expect(missCount(allRight)).toBe(0);
    expect(missCount(allWrong)).toBe(round.length);
  });
});

describe('the gap', () => {
  it('splits a prompt around its single gap', () => {
    expect(splitGap('She __ to Italy.')).toEqual({
      before: 'She ',
      after: ' to Italy.',
    });
    expect(splitGap('She went to Italy.')).toBeNull();
    expect(splitGap('She __ and __ went.')).toBeNull();
  });

  it('fills with the key when the option is not one of this item’s own', () => {
    const item = GRAMMAR_ITEMS[0];
    const key = fillGap(item, item.answer);

    expect(fillGap(item, -1)).toBe(key);
    expect(fillGap(item, CHOICES)).toBe(key);
    expect(fillGap(item, 1.2)).toBe(key);
    expect(fillGap(item, Number.NaN)).toBe(key);
  });
});

describe('the explanation runs', () => {
  it('splits an explanation into plain and quoted runs, and drops no word', () => {
    const runs = explanationRuns(
      '`one child` names the singular, and `three` needs `children`.',
    );

    expect(runs).toEqual([
      { text: 'one child', quoted: true },
      { text: ' names the singular, and ', quoted: false },
      { text: 'three', quoted: true },
      { text: ' needs ', quoted: false },
      { text: 'children', quoted: true },
      { text: '.', quoted: false },
    ]);
  });

  it('hands back one plain run for an explanation with no mark in it, and nothing for an empty one', () => {
    expect(explanationRuns('People speak English.')).toEqual([
      { text: 'People speak English.', quoted: false },
    ]);
    expect(explanationRuns('')).toEqual([]);
  });
});

describe('the locale keys the screen reads', () => {
  it('builds the item key from the id, with the dash as an underscore', () => {
    expect(grammarExplanationKey({ id: 'prepPlace-06' })).toBe(
      'grammar_explanation_prepPlace_06',
    );
    expect(grammarExplanationKey({ id: 'plural01' })).toBe(
      'grammar_explanation_plural01',
    );
    expect(grammarExplanationKey({ id: '' })).toBe('grammar_explanation_');
  });

  it('builds the point key from the point, unchanged', () => {
    expect(grammarRuleKey('prepTime')).toBe('grammar_rule_prepTime');
    expect(grammarRuleKey('pastContinuous')).toBe(
      'grammar_rule_pastContinuous',
    );
    const keys = GRAMMAR_POINTS.map((point) => grammarRuleKey(point));
    expect(keys.filter((key) => key.includes('-'))).toEqual([]);
  });

  it('declines rather than throwing on any input', () => {
    // Each new point's test is total: no input reaches a word it cannot read,
    // so the survivor proof over an item can never raise instead of declining.
    const newPoints = [
      'pastContinuous',
      'verbPatterns',
      'questionTags',
      'pastWhQuestion',
      'perfectContinuous',
      'modalPerfect',
    ];
    const otherOptions = GRAMMAR_ITEMS[0].options;
    const options = ['', ' ', 'x'.repeat(200), ...otherOptions];
    const contexts = [
      { before: '', after: '' },
      { before: ' ', after: ' ?' },
      { before: 'She ', after: '' },
    ];

    for (const point of newPoints) {
      const declared = DECLARED_TESTS[point];
      expect(declared).toBeDefined();
      for (const context of contexts) {
        for (const option of options) {
          expect(typeof declared(context, option)).toBe('boolean');
        }
      }
    }
  });
});
