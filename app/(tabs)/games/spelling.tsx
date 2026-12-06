import { FontAwesome } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import {
  LEVEL_PICKER_HEIGHT,
  LevelPicker,
} from '@/components/games/LevelPicker';
import { useQuiz } from '@/components/Quizprovider';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  CONTROL_BORDER,
  HUD_HEIGHT,
  OVERLAY_PANEL,
  RADIUS,
  SECONDARY_TEXT,
  SPACING,
  SURFACE,
  TYPE,
  contentHeight,
  contentWidth,
  widthTileSideFor,
  withAlpha,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { useWordAudio } from '@/hooks/useWordAudio';
import { rewardFor } from '@/services/games/gameRewards';
import { A1_WORDS, HARD_WORDS } from '@/services/games/englishWords';
import type { EnglishWord } from '@/services/games/englishWords';
import type { GameLevel } from '@/services/games/gameProgress';
import {
  nextWord,
  pulseTile,
  rackRows,
  startRound,
  startWord,
  tapLetter,
  tilesPerRow,
} from '@/services/games/spellingRules';
import type { SpellingRound, WordState } from '@/services/games/spellingRules';

/** The gap between two boxes, and between two tiles, in pixels. */
const TILE_GAP = 8;

/**
 * The floor a tile side may not go under: Apple's 44 pt, the floor this screen
 * already used, and the number the row width is derived from rather than a
 * hard two rows. At 390 px it gives six tiles a row, so twelve letters are two
 * rows of six at 51 px rather than one row of twelve at 21 px.
 *
 * It bounds the height as well, not only the row width. A seven-letter word on a
 * 375 px phone wraps the boxes and the rack into four rows, and half of the room
 * is 32 px a row: the tiles keep their 44 and the picture gives up the
 * difference, down to `PHOTO_FLOOR`.
 */
const MIN_TILE_SIDE = 44;

/**
 * The smallest the picture's band may become before the tiles give way instead.
 * A band under a 100 px square stops carrying the meaning the game is built on:
 * the picture is what says which word was spoken.
 */
const PHOTO_FLOOR = 100;

/** How long the word shows itself before the boxes empty. */
const STUDY_MS = 1200;

/** How long a spelled word stays up before the next one is dealt. */
const ADVANCE_MS = 900;

/** The Hear button: its 10 px padding twice, its 15 px label and its border. */
const HEAR_HEIGHT = 40;

/** The study word's line, at the section size. */
const STUDY_WORD_HEIGHT = 21;

/** The sound note's line, at the body size. */
const NOTE_HEIGHT = 20;

/**
 * What the picture and the two grids do not get: the back row, the level picker
 * and the word HUD, then the margins under the picture, the study band, the
 * boxes and the rack, then the Hear button itself. The study band is reserved
 * whether or not it draws, because a play that fails mid-word adds its note and
 * must not move the Hear button out from under the finger that wants it. Summed
 * from the tokens the styles use, so it is 264 now and follows them if they
 * move: 44 + 56 + 29 + 14 + (14 + 21 + 20) + 14 + 12 + 40.
 */
const SPELLING_CHROME =
  BACK_ROW_HEIGHT +
  LEVEL_PICKER_HEIGHT +
  HUD_HEIGHT +
  SPACING.hud +
  (SPACING.hud + STUDY_WORD_HEIGHT + NOTE_HEIGHT) +
  SPACING.hud +
  SPACING.section +
  HEAR_HEIGHT;

/** The word being spelled, and the round it belongs to. */
type Dealt = { round: SpellingRound; word: WordState };

/**
 * The words one level deals. Easy is the forty A1 words, photographed or
 * glossed, because this screen draws a picture or a clause equally well; hard
 * is the eighty glossed A2 and B1 words. Every one of the 120 has a recording,
 * so both levels can say their word, and a word no photograph carries shows its
 * gloss where the picture would be.
 */
function poolFor(level: GameLevel): readonly EnglishWord[] {
  return level === 'hard' ? HARD_WORDS : A1_WORDS;
}

/** The first word of a fresh round at this level, dealt and ready to show. */
function deal(level: GameLevel): Dealt {
  const round = startRound({ words: poolFor(level) });
  const first = round.words[0];
  return { round, word: startWord(first ? first.word : '') };
}

type LetterTileProps = {
  letter: string;
  index: number;
  side: number;
  used: boolean;
  /** Bumped by the screen on every refusal, so a repeated tap shakes again. */
  shakeToken: number;
  /** Bumped when this tile is the one the pulse points at. */
  pulseToken: number;
  accent: string;
  onPress: (index: number) => void;
};

/**
 * One letter of the rack. It carries only motion: the shake a refusal earns
 * and the pulse that is the whole hint, both skipped under reduce motion,
 * because a child who asked for no animation asked for none of this either.
 */
function LetterTile({
  letter,
  index,
  side,
  used,
  shakeToken,
  pulseToken,
  accent,
  onPress,
}: LetterTileProps) {
  const shake = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let cancelled = false;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!cancelled) {
          setReduceMotion(reduced);
        }
      })
      .catch(() => {
        // No answer means motion is fine.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (shakeToken === 0 || reduceMotion) {
      // A token of 0 is a tile at rest: another tile's refusal must not leave
      // this one mid-shake, which is what an interrupted animation did.
      shake.setValue(0);
      return;
    }
    shake.setValue(0);
    const animation = Animated.timing(shake, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      // Stopping is not enough: the value stays where the timing had reached
      // and the next run cannot know where that was, so the tile would keep
      // the offset for the rest of the round.
      animation.stop();
      shake.setValue(0);
    };
  }, [shakeToken, reduceMotion, shake]);

  useEffect(() => {
    if (pulseToken === 0 || reduceMotion) {
      pulse.setValue(0);
      return;
    }
    pulse.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(pulse, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(pulse, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => {
      animation.stop();
      pulse.setValue(0);
    };
  }, [pulseToken, reduceMotion, pulse]);

  const offset = shake.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [0, -7, 7, -4, 0],
  });
  const scale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.14],
  });

  return (
    <Animated.View style={{ transform: [{ translateX: offset }, { scale }] }}>
      <Pressable
        onPress={() => onPress(index)}
        disabled={used}
        accessibilityRole="button"
        accessibilityLabel={letter}
        style={[
          styles.tile,
          {
            width: side,
            height: side,
            backgroundColor: withAlpha(accent, 0.16),
          },
          used && styles.tileUsed,
        ]}
        testID={`spelling-tile-${index}`}
      >
        <Text style={styles.letter}>{letter}</Text>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Spelling: the word shows and says itself once, then the child taps its
 * letters in order. A letter that is not next is refused rather than placed, so
 * no misspelling is ever printed beside the photograph, and the second refusal
 * of the same box pulses the right tile, which is the only hint there is.
 *
 * A round is six words and the round is scored on its pulses, the
 * smaller-is-better count the hub prints.
 */
export default function SpellingScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record, progress, levels, setLevel, isLoaded } = useGameProgress();
  const { tap, match, miss } = useFeedback();
  const { playWord } = useWordAudio();
  const { audioEnabled } = useQuiz();
  const { width, height } = useWindowDimensions();

  const level = levels.spelling;
  /**
   * The round on screen, or `null` until storage has answered. The stored level
   * arrives asynchronously, so a round dealt on the first render would always
   * be an easy one: a hard-level child would be shown and spoken an easy word,
   * then watch it replaced. Nothing is dealt, drawn or spoken before the level
   * is known.
   */
  const [dealt, setDealt] = useState<Dealt | null>(null);
  /** True while the word is showing itself, before the boxes empty. */
  const [studying, setStudying] = useState(true);
  /** A word that did not play: it stays written out and the screen says why. */
  const [soundFailed, setSoundFailed] = useState(false);
  /** The tile that shakes, and a counter so the same tile can shake twice. */
  const [shake, setShake] = useState({ index: -1, token: 0 });
  /** The tile the pulse points at, on the same counter. */
  const [pulse, setPulse] = useState({ index: -1, token: 0 });

  const studyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished round pays out once, however many renders follow it. */
  const settled = useRef(false);
  /** The level the round on screen was dealt at, so a change can re-deal it. */
  const dealtLevel = useRef<GameLevel | null>(null);

  const round = dealt ? dealt.round : null;
  const word = dealt ? dealt.word : null;
  const current = round ? round.words[round.done] : undefined;
  const bestTries = progress.spelling.bestTries;

  /**
   * The rack's rows, and with them the boxes': both wrap the same way, so a
   * box sits above its tile. The cap is derived from the tile floor rather
   * than fixed at two, and the tile side comes from the wider row. Each entry
   * keeps its index, so a tile in the second row is still the one the pulse
   * names and a box is still the box of that letter.
   */
  const perRow = tilesPerRow(contentWidth(width), TILE_GAP, MIN_TILE_SIDE);
  const tileRows = rackRows(
    (word ? word.rack : []).map((letter, index) => ({ letter, index })),
    perRow,
  );
  const widestRow = tileRows.reduce(
    (most, row) => Math.max(most, row.length),
    1,
  );

  /** What the boxes hold: the whole word while studying, the placed letters after. */
  const boxLetters = Array.from(
    { length: word ? word.word.length : 0 },
    (_unused, index) =>
      (studying ? word?.word[index] : word?.placed[index]) ?? '',
  );

  /** The boxes wrap exactly as the tiles do, so each box sits above its tile. */
  const boxRows = rackRows(
    boxLetters.map((letter, index) => ({ letter, index })),
    perRow,
  );

  /**
   * The size of a box and of a tile: both grids are drawn at `side`, and the
   * picture takes whatever the chrome and the grids leave. The grids only pay a
   * gap between wrapped rows, because the row of boxes sits directly on the row
   * of tiles, and they are never given more than half the room, which is the
   * balance the screen had while it sized from the width alone: a wide window
   * grows the picture and not the letters.
   *
   * Two floors, in this order. The tiles keep `MIN_TILE_SIDE` while the picture
   * can still afford `PHOTO_FLOOR`, which is what a seven-letter word on a phone
   * needs: four rows at 44 px rather than four rows at the 32 the half-room
   * share would leave them. The picture itself gives way only when the window is
   * too short for both, and then the screen shrinks to fit rather than scrolling.
   */
  const rowCount = Math.max(boxRows.length + tileRows.length, 1);
  const gridGaps = TILE_GAP * Math.max(rowCount - 2, 0);
  const widthSide = widthTileSideFor(width, TILE_GAP, widestRow);
  const room = contentHeight(height) - SPELLING_CHROME;
  const halfRoomSide = Math.floor((room / 2 - gridGaps) / rowCount);
  const photoFloorSide = Math.floor((room - PHOTO_FLOOR - gridGaps) / rowCount);
  const side = Math.max(
    Math.min(
      widthSide,
      Math.max(halfRoomSide, Math.min(MIN_TILE_SIDE, photoFloorSide)),
    ),
    1,
  );
  const gridHeight = rowCount * side + gridGaps;
  /**
   * The picture's band: the rest of the room, once the chrome and the two grids
   * have taken theirs. It is the one band on this screen that can give room
   * back, and this screen has had to spend it before: the level picker is 44 px
   * of segments plus a 12 px margin the picture used to occupy, and at 390 x 844
   * a three-letter word with the picker on the page put the Hear control at 761
   * to 801, under a tab bar that starts at 775. The picture is sized from the
   * budget now rather than from the width, so it gives that room back by
   * shrinking instead of by pushing the control off the screen.
   *
   * It keeps the width as a ceiling as well. A tall window, 1024 x 1366 say,
   * leaves 992 px of room and would hand the picture 664 of them inside a 510 px
   * column: a picture wider than the page scrolls the page sideways, which is
   * the one thing the guardrail will not forgive.
   */
  const photoSide = Math.max(
    Math.min(room - gridHeight, contentWidth(width)),
    1,
  );

  const clearStudyTimer = useCallback(() => {
    if (studyTimer.current !== null) {
      clearTimeout(studyTimer.current);
      studyTimer.current = null;
    }
  }, []);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimer.current !== null) {
      clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  }, []);

  // Leaving the screen drops whatever was still counting down.
  useEffect(() => {
    return () => {
      clearStudyTimer();
      clearAdvanceTimer();
    };
  }, [clearStudyTimer, clearAdvanceTimer]);

  /**
   * Speak one word and, when it does not start, keep it written out: the study
   * beat is the only look at the whole word, so a failed play would otherwise
   * take the spelling away with nothing said. The boxes still empty on the
   * study timer, because a tap on a letter must never wait for a recording.
   */
  const studyWord = useCallback(
    (handle: number) => {
      void playWord(handle).then((playing) => {
        // A play the child asked for, or the study beat, that produced nothing:
        // keep the word on screen and say why. With sound switched off the word
        // is meant to be read, so nothing is wrong and nothing is said.
        if (!playing && audioEnabled) {
          setSoundFailed(true);
        }
      });
    },
    [audioEnabled, playWord],
  );

  /**
   * Show and speak one word, then empty the boxes after the study beat. The
   * timer is one per word: clearing it first means a deal cannot be raced by
   * the word before it.
   */
  const beginWord = useCallback(
    (next: Dealt) => {
      setDealt(next);
      setStudying(true);
      setSoundFailed(false);
      setShake((mark) => ({ index: -1, token: mark.token }));
      setPulse((mark) => ({ index: -1, token: mark.token }));
      clearStudyTimer();
      studyTimer.current = setTimeout(() => {
        studyTimer.current = null;
        setStudying(false);
      }, STUDY_MS);

      const handle = next.round.words[next.round.done]?.audio;
      if (handle !== undefined) {
        studyWord(handle);
      }
    },
    [clearStudyTimer, studyWord],
  );

  // One finished round: one recorded result, one payout, once.
  useEffect(() => {
    if (!round || !round.finished || settled.current) {
      return;
    }
    settled.current = true;
    const improved = record('spelling', { tries: round.hints });
    awardGameXp(rewardFor(improved));
  }, [round, record, awardGameXp]);

  /** A fresh round at `nextLevel`, from the same entry point every restart takes. */
  const beginRound = useCallback(
    (nextLevel: GameLevel) => {
      clearStudyTimer();
      clearAdvanceTimer();
      settled.current = false;
      beginWord(deal(nextLevel));
    },
    [beginWord, clearAdvanceTimer, clearStudyTimer],
  );

  // One effect deals: the first round waits for storage, and a changed level
  // re-deals. The level is known only after `isLoaded`, so the first deal is
  // already at the level the child left behind and there is no easy round to
  // replace, and `dealtLevel` is set by the same deal that starts the round, so
  // a second deal at the same level is impossible.
  useEffect(() => {
    if (!isLoaded || dealtLevel.current === level) {
      return;
    }
    dealtLevel.current = level;
    beginRound(level);
  }, [beginRound, isLoaded, level]);

  /** Move the round on by one word, or leave the result panel open. */
  const advance = (fromRound: SpellingRound, fromWord: WordState) => {
    const next = nextWord(fromRound, fromWord.hints);
    if (next.finished) {
      setDealt({ round: next, word: fromWord });
      return;
    }
    const upcoming = next.words[next.done];
    beginWord({
      round: next,
      word: startWord(upcoming ? upcoming.word : ''),
    });
  };

  const handleTap = (index: number) => {
    // The study beat is not a turn: a tap during it would be spelled blind. A
    // screen with no round yet has no boxes to fill either.
    if (!round || !word || studying || round.finished || word.solved) {
      return;
    }
    const letter = word.rack[index];
    if (letter === undefined) {
      return;
    }

    const result = tapLetter(word, letter);
    setDealt({ round, word: result.state });

    if (result.outcome === 'refused') {
      miss();
      setShake((mark) => ({ index, token: mark.token + 1 }));
      if (result.pulse) {
        const hinted = pulseTile(result.state);
        if (hinted >= 0) {
          setPulse((mark) => ({ index: hinted, token: mark.token + 1 }));
        }
      }
      return;
    }

    tap();
    if (result.outcome === 'placed') {
      return;
    }

    // Spelled: hear it once more, then let the next word in. Every one of the
    // 120 words carries a recording, so a glossed word is heard like a
    // photographed one; a record that ever lost its file is simply not played.
    match();
    if (current && current.audio !== undefined) {
      void playWord(current.audio);
    }
    clearAdvanceTimer();
    advanceTimer.current = setTimeout(() => {
      advanceTimer.current = null;
      advance(round, result.state);
    }, ADVANCE_MS);
  };

  const newGame = () => {
    beginRound(level);
  };

  const resultLines: GameResultLine[] = [
    { text: t('kids_game_spelling_line', { hints: round ? round.hints : 0 }) },
  ];
  if (bestTries !== undefined) {
    resultLines.push({
      text: t('kids_game_best_hints', { hints: bestTries }),
      accent: true,
    });
  }

  /** The win notice: over the board, so it cannot land below the fold. */
  const resultPanel =
    round && round.finished ? (
      <GameResultPanel
        title={t('kids_game_win')}
        lines={resultLines}
        actionLabel={t('kids_game_new_game')}
        accent={ACCENTS.spelling}
        testID="spelling-result"
        actionTestID="spelling-new-game"
        style={OVERLAY_PANEL}
        onAction={newGame}
      />
    ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <LevelPicker
        level={level}
        easyLabel={t('kids_game_level_easy')}
        hardLabel={t('kids_game_level_hard')}
        accent={ACCENTS.spelling}
        onChange={(next) => setLevel('spelling', next)}
      />
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="spelling-progress">
          {round
            ? t('kids_game_word_progress', {
                n: Math.min(round.done + 1, round.words.length),
                total: round.words.length,
              })
            : null}
        </Text>
      </View>

      {current && current.image !== undefined ? (
        <View style={styles.photoFrame}>
          <Image
            source={current.image}
            style={{ width: photoSide, height: photoSide }}
            accessibilityIgnoresInvertColors
          />
        </View>
      ) : null}

      {/* A word no photograph carries shows its gloss where the picture would
          be: one clause, never the word itself, so the study beat still says
          what the word means before the boxes empty. */}
      {current && current.image === undefined && current.gloss !== undefined ? (
        <View style={styles.glossFrame}>
          <Text style={styles.gloss} testID="spelling-gloss">
            {current.gloss}
          </Text>
        </View>
      ) : null}

      {/* The word a failed play could not say, kept beside the boxes so it can
          still be copied while the letters are placed. */}
      {soundFailed && current && word ? (
        <View style={styles.study}>
          <Text style={styles.studyWord} testID="spelling-study-word">
            {word.word}
          </Text>
          <Text style={styles.note} testID="spelling-sound-note">
            {t('kids_game_sound_unavailable')}
          </Text>
        </View>
      ) : null}

      {/* The boxes and the rack are one surface: the word being built and the
          letters it is built from. Both go when the round is over, so the
          result panel is the only thing under the HUD. */}
      {current ? (
        <View testID="spelling-board">
          <View style={styles.boxes} testID="spelling-boxes">
            {boxRows.map((row, rowIndex) => (
              <View key={`box-row-${rowIndex}`} style={styles.row}>
                {row.map(({ letter, index }) => (
                  <View
                    key={`box-${index}`}
                    style={[
                      styles.box,
                      { width: side, height: side },
                      letter !== '' && {
                        backgroundColor: withAlpha(ACCENTS.spelling, 0.14),
                      },
                    ]}
                    testID={`spelling-box-${index}`}
                  >
                    <Text style={styles.letter}>{letter}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>

          <View style={styles.rack} testID="spelling-rack">
            {tileRows.map((row, rowIndex) => (
              <View key={`tile-row-${rowIndex}`} style={styles.row}>
                {row.map(({ letter, index }) => (
                  <LetterTile
                    key={`tile-${index}`}
                    letter={letter}
                    index={index}
                    side={side}
                    used={word ? word.used.includes(index) : false}
                    shakeToken={shake.index === index ? shake.token : 0}
                    pulseToken={pulse.index === index ? pulse.token : 0}
                    accent={ACCENTS.spelling}
                    onPress={handleTap}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* After the sixth word there is nothing left to hear, so the control is
          not drawn at all: a disabled button that looks live is worse than no
          button, and the panel below is the only thing to press. Every word
          the list carries has a recording, glossed or photographed, so this is
          drawn on the hard level too and the only thing that hides it is the
          end of the round. */}
      {current && current.audio !== undefined ? (
        <Pressable
          onPress={() => {
            // The same path as the study beat, so a blocked play keeps the word
            // on screen instead of leaving a button that looks live.
            if (current.audio !== undefined) {
              studyWord(current.audio);
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={t('kids_game_hear_word')}
          style={styles.hear}
          testID="spelling-hear"
        >
          <FontAwesome name="volume-up" size={18} color={ACCENTS.spelling} />
          <Text style={styles.hearLabel}>{t('kids_game_hear_word')}</Text>
        </Pressable>
      ) : null}
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.hud,
  },
  hudLabel: {
    ...TYPE.hud,
  },
  photoFrame: {
    alignItems: 'center',
    marginBottom: SPACING.hud,
  },
  glossFrame: {
    alignItems: 'center',
    marginBottom: SPACING.hud,
  },
  /**
   * The carrier of a word with no photograph: one clause at the plain size, a
   * step above the 13 px floor the gloss was written to work at, in the band
   * the 350 px picture used to fill.
   */
  gloss: {
    ...TYPE.plain,
    lineHeight: 22,
    textAlign: 'center',
  },
  /**
   * One row of the board. The boxes and the rack are both a column of rows, so
   * each wraps where the other does and a box sits above its tile.
   */
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: TILE_GAP,
  },
  boxes: {
    alignItems: 'center',
    gap: TILE_GAP,
    marginBottom: SPACING.hud,
  },
  study: {
    alignItems: 'center',
    marginBottom: SPACING.hud,
  },
  studyWord: {
    ...TYPE.section,
    letterSpacing: 1,
  },
  note: {
    ...TYPE.body,
    color: SECONDARY_TEXT,
    textAlign: 'center',
  },
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
  },
  rack: {
    alignItems: 'center',
    gap: TILE_GAP,
    marginBottom: SPACING.section,
  },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
  },
  tileUsed: {
    // Dimmed, not faded out: at 0.35 the letter measured 2.80:1 on the tile's
    // own fill and a child checking which letters are left could not read it.
    opacity: 0.6,
  },
  letter: {
    fontSize: 20,
    fontWeight: '800',
    color: 'white',
  },
  hear: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 8,
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: SPACING.buttonX,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: withAlpha(ACCENTS.spelling, 0.16),
  },
  hearLabel: {
    ...TYPE.label,
  },
});
