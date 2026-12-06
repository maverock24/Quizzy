import { FontAwesome } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import {
  LEVEL_PICKER_HEIGHT,
  LevelPicker,
} from '@/components/games/LevelPicker';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  CONTROL_BORDER,
  HUD_HEIGHT,
  OVERLAY_PANEL,
  RADIUS,
  SECONDARY_TEXT,
  SURFACE,
  SPACING,
  TYPE,
  tileSideFor,
  withAlpha,
} from '@/components/games/theme';
import { useQuiz } from '@/components/Quizprovider';
import { useGamification } from '@/components/gamification';
import { useFeedback } from '@/hooks/useFeedback';
import { useGameProgress } from '@/hooks/useGameProgress';
import { useWordAudio } from '@/hooks/useWordAudio';
import {
  HARD_WORDS,
  PHOTO_WORDS,
  ROUND_WORDS,
  pickRound,
} from '@/services/games/englishWords';
import type { EnglishWord } from '@/services/games/englishWords';
import type { GameLevel } from '@/services/games/gameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  choose,
  rightFirstTime,
  startItem,
} from '@/services/games/listeningRules';
import type { ListeningItem } from '@/services/games/listeningRules';

/** The gap between two photos in the 2x2 grid. */
const OPTION_GAP = 8;

/** The word the child asked to see: one 21 px line and the 12 px over it. */
const WORD_LINE_HEIGHT = 33;

/** Why the word is written out rather than heard: one 20 px line and its 14 px. */
const SOUND_NOTE_HEIGHT = 34;

/** A control's height: its 10 px padding, its 18 px line and its 2 px edge. */
const CONTROL_HEIGHT = 40;

/**
 * The two controls: their 12 px gap, the 12 px the row sits under the word, and
 * 40 px each. Reserved as the two rows they become rather than the one they
 * usually are, because they wrap. Measured at a 335 px content width the pair
 * does not fit on one line, and the second row then costs another 40 px plus its
 * share of the gap: an arrival state that reserved one row by measuring the wide
 * case left the bottom control 30 px under the tab bar at 375 x 667, and the row
 * margin was 12 px the budget did not know about at all. English carries the
 * longest pair of the three languages (`Hear the word` and `Show the word`), so
 * this is the worst case, not an English one.
 */
const CONTROL_ROWS_HEIGHT =
  SPACING.section + CONTROL_HEIGHT + SPACING.section + CONTROL_HEIGHT;

/**
 * What the board does not get: the back row, the level picker and the word HUD
 * above it, then the word line, the sound note and the control rows below it.
 * All three are reserved whether or not they draw: a failed play adds its note
 * mid-round, and a note that pushed the grid would move every card the child was
 * about to press.
 */
const LISTENING_CHROME =
  BACK_ROW_HEIGHT +
  LEVEL_PICKER_HEIGHT +
  HUD_HEIGHT +
  WORD_LINE_HEIGHT +
  SOUND_NOTE_HEIGHT +
  CONTROL_ROWS_HEIGHT;

/** How much of a photo's edge the frame and its inner margin take up. */
const PHOTO_INSET = 6;

/** The dark band a revealed answer leaves between its ring and its photo. */
const ANSWER_BAND = 4;

/** How long a found photo stays up before the next word is played. */
const ADVANCE_MS = 900;

/** How long a revealed answer stays up: long enough to look at. */
const REVEAL_MS = 1600;

/**
 * The words one level deals. Easy is the thirty-six photographed A1 words, so
 * every option is a photograph; hard is the glossed A2 and B1 words, which have
 * no picture and are offered as four gloss cards. Every one of the 120 has a
 * recording, so both levels play the word rather than writing it out. The four
 * A1 words no photograph carries are not here at all: a gloss card beside three
 * photographs would be the one card a child could spot without listening.
 */
function poolFor(level: GameLevel): readonly EnglishWord[] {
  return level === 'hard' ? HARD_WORDS : PHOTO_WORDS;
}

/**
 * Listening: the word is spoken and the child picks the card it means.
 *
 * The card is a photograph on the easy level and a one-clause gloss on the hard
 * level, where no word has a picture. The rules keep the two apart: every
 * option shares the target's carrier and its level, so an item is four photos
 * or four glosses and never a gloss beside the only picture on the board.
 *
 * Nothing gates the four options on the recording finishing, because a failed
 * load fires no completion callback and a gate would deadlock the screen.
 * Replay is one button and unlimited, and cannot leak the answer: the answer is
 * a photograph or a gloss, never the word, which has its own button. With the
 * app's sound off, the word is shown instead of played and the game is still
 * playable (D17).
 *
 * A wrong pick is marked and stays, so the child narrows the field by looking
 * rather than by remembering; the third one reveals the answer and the item
 * counts as missed. The round records a miss count, and right-first-time is
 * the subtraction of it, never a second stored number.
 */
export default function ListeningScreen() {
  const { t } = useTranslation();
  const { audioEnabled } = useQuiz();
  const { awardGameXp } = useGamification();
  const { record, progress, levels, setLevel, isLoaded } = useGameProgress();
  const { match, miss } = useFeedback();
  const { playWord } = useWordAudio();
  const { width, height } = useWindowDimensions();

  // Only a word the level's pool carries can be an option, so the pool is the
  // level: easy deals the photographed words a recording plays, hard the glossed
  // words above A1, and every option comes from the target's own level.
  const level = levels.listening;
  /**
   * The round's words, empty until storage has answered. The stored level
   * arrives asynchronously, so a round dealt on the first render would always
   * be an easy one: a hard-level child would hear an easy word and a hard one,
   * two plays before touching anything. `startRound` is called once the level is
   * known, and it deals and plays in the same pass.
   */
  const [words, setWords] = useState<readonly EnglishWord[]>([]);
  const [index, setIndex] = useState(0);
  /** Items that took at least one wrong pick: the round's stored count. */
  const [misses, setMisses] = useState(0);
  const [item, setItem] = useState<ListeningItem | null>(null);
  /**
   * The written word, shown from the start when the app is muted. The handle is
   * optional in the type and no word in the list is without one, so the second
   * half of this stays as the fallback for a record that ever loses its file:
   * the word is read rather than the screen sitting silent.
   */
  const [showWord, setShowWord] = useState(() => !audioEnabled);
  /** A word that did not play: the screen says so instead of going quiet. */
  const [soundFailed, setSoundFailed] = useState(false);

  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished round pays out once, however many renders follow it. */
  const settled = useRef(false);
  /** The level the round on screen was dealt at, so a change can re-deal it. */
  const dealtLevel = useRef<GameLevel | null>(null);

  const current = words[index];
  /** A round with no words yet is not a finished one: it has not started. */
  const finished = words.length > 0 && index >= words.length;
  const bestTries = progress.listening.bestTries;
  const side = tileSideFor({
    windowWidth: width,
    windowHeight: height,
    gap: OPTION_GAP,
    columns: 2,
    rows: 2,
    chrome: LISTENING_CHROME,
  });
  const photoSide = Math.max(side - PHOTO_INSET, 1);
  const wordVisible = showWord || !audioEnabled;

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimer.current !== null) {
      clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  }, []);

  /**
   * Play one word, and when it does not start, fall back to the word being read
   * rather than to silence: a blocked autoplay rejects rather than throws at
   * the child, and a silent screen looks broken when the game is still on. The
   * photos are never gated on this, so nothing waits for the recording.
   *
   * A word with no recording at all takes the same fallback without the note: a
   * missing handle was never going to be heard, so nothing failed.
   */
  const playOrReveal = useCallback(
    async (handle: number | undefined) => {
      if (handle === undefined) {
        setShowWord(true);
        return;
      }
      if (await playWord(handle)) return;
      setShowWord(true);
      // With the app's sound switched off the word is meant to be read, so the
      // "no sound" note would be both wrong and noisy: only a play that should
      // have happened and did not earns it.
      if (audioEnabled) {
        setSoundFailed(true);
      }
    },
    [audioEnabled, playWord],
  );

  // Leaving the screen drops whatever was still counting down.
  useEffect(() => {
    return () => {
      clearAdvanceTimer();
    };
  }, [clearAdvanceTimer]);

  // The first word plays itself inside `startRound`, exactly as every later one
  // does, and nothing else plays it: a language change or an audio setting flip
  // must not replay it.

  // Sound turned off mid-round: the written word takes over from the recording.
  useEffect(() => {
    if (!audioEnabled) {
      setShowWord(true);
    }
  }, [audioEnabled]);

  // One finished round: one recorded result, one payout, once.
  useEffect(() => {
    if (!finished || settled.current) {
      return;
    }
    settled.current = true;
    const improved = record('listening', { tries: misses });
    awardGameXp(rewardFor(improved));
  }, [finished, misses, record, awardGameXp]);

  /** Deal the next word: fresh options, the word hidden again, the word played. */
  const beginWord = useCallback(
    (word: EnglishWord) => {
      setItem(startItem(word, { words: poolFor(level) }));
      setShowWord(!audioEnabled || word.audio === undefined);
      setSoundFailed(false);
      void playOrReveal(word.audio);
    },
    [audioEnabled, level, playOrReveal],
  );

  /** The current item is over: count it, then deal the next or stop. */
  const finishItem = (finalItem: ListeningItem) => {
    const nextIndex = index + 1;
    setMisses((total) => total + (finalItem.missed ? 1 : 0));
    setIndex(nextIndex);
    const next = words[nextIndex];
    if (next) {
      beginWord(next);
    }
  };

  const handlePick = (picked: number) => {
    if (!item) return;
    const result = choose(item, picked);
    // A repeat of a marked photo, an out-of-range index and any pick after the
    // item is over are all ignored: nothing sounds and nothing changes.
    if (result.outcome === 'ignored') return;

    setItem(result.item);
    clearAdvanceTimer();

    if (result.outcome === 'wrong') {
      miss();
      return;
    }

    if (result.outcome === 'revealed') {
      miss();
      if (current?.audio !== undefined) {
        void playWord(current.audio);
      }
      advanceTimer.current = setTimeout(() => {
        advanceTimer.current = null;
        finishItem(result.item);
      }, REVEAL_MS);
      return;
    }

    match();
    if (current?.audio !== undefined) {
      void playWord(current.audio);
    }
    advanceTimer.current = setTimeout(() => {
      advanceTimer.current = null;
      finishItem(result.item);
    }, ADVANCE_MS);
  };

  /** A fresh round at `nextLevel`, from the same entry point every restart takes. */
  const startRound = useCallback(
    (nextLevel: GameLevel) => {
      clearAdvanceTimer();
      settled.current = false;
      setMisses(0);
      setIndex(0);
      const pool = poolFor(nextLevel);
      const fresh = pickRound({ words: pool });
      setWords(fresh);
      const first = fresh[0];
      setItem(first ? startItem(first, { words: pool }) : null);
      setShowWord(!audioEnabled || first?.audio === undefined);
      setSoundFailed(false);
      if (first) {
        void playOrReveal(first.audio);
      }
    },
    [audioEnabled, clearAdvanceTimer, playOrReveal],
  );

  const newGame = () => {
    startRound(level);
  };

  // A stored level arrives after the first render, because storage is read
  // asynchronously: the round is dealt once the level is known, so a hard round
  // never opens by playing an easy word first. The level is recorded before the
  // deal, so one render can never deal twice.
  useEffect(() => {
    if (!isLoaded || dealtLevel.current === level) {
      return;
    }
    dealtLevel.current = level;
    startRound(level);
  }, [isLoaded, level, startRound]);

  const right = rightFirstTime(misses);
  const resultLines: GameResultLine[] = [
    { text: t('kids_game_listening_line', { right, total: ROUND_WORDS }) },
  ];
  if (bestTries !== undefined) {
    resultLines.push({
      text: t('kids_game_best_right', {
        right: rightFirstTime(bestTries),
        total: ROUND_WORDS,
      }),
      accent: true,
    });
  }

  /** The win notice: over the board, so it cannot land below the fold. */
  const resultPanel = finished ? (
    <GameResultPanel
      title={t('kids_game_win')}
      lines={resultLines}
      actionLabel={t('kids_game_new_game')}
      accent={ACCENTS.listening}
      testID="listening-result"
      actionTestID="listening-new-game"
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
        accent={ACCENTS.listening}
        onChange={(next) => setLevel('listening', next)}
      />
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="listening-progress">
          {words.length > 0
            ? t('kids_game_word_progress', {
                n: Math.min(index + 1, words.length),
                total: words.length,
              })
            : null}
        </Text>
      </View>

      {item && !finished ? (
        <View
          // Pinned to the two columns the game is designed as. Left to wrap on
          // its own the four options share one row as soon as a short window
          // makes `side` small enough, which is how a 1280x600 window drew four
          // 91 px pictures in a strip instead of the 2x2 grid.
          style={[styles.board, { width: side * 2 + OPTION_GAP }]}
          testID="listening-board"
        >
          {item.options.map((option, optionIndex) => {
            const crossed = item.wrong.includes(optionIndex);
            // The answer is only highlighted once the item is over, so a
            // revealed photo and a found one read the same way.
            const isAnswer = item.done && optionIndex === item.answer;

            return (
              <Pressable
                key={`option-${optionIndex}`}
                onPress={() => handlePick(optionIndex)}
                disabled={item.done}
                accessibilityRole="button"
                // Positional, never the word: a photo named by its word hands
                // the answer to a screen reader. A gloss card carries its own
                // text, which the reader announces without any help.
                accessibilityLabel={
                  option.image !== undefined
                    ? t('kids_game_picture', {
                        number: optionIndex + 1,
                      })
                    : undefined
                }
                aria-pressed={crossed}
                style={[
                  styles.option,
                  {
                    width: side,
                    height: side,
                    // 0.6, not the 0.45 the accents are usually tinted to:
                    // measured from rendered pixels, this edge is 3.63:1
                    // against the surface inside the option and 4.25:1
                    // against the page, which is the 3:1 a control boundary
                    // needs.
                    borderColor: withAlpha(ACCENTS.listening, 0.6),
                  },
                  isAnswer && styles.optionAnswer,
                ]}
                testID={`listening-option-${optionIndex}`}
              >
                {option.image !== undefined ? (
                  <Image
                    source={option.image}
                    resizeMode="cover"
                    style={[
                      styles.photo,
                      { width: photoSide, height: photoSide },
                      // The 3 px ring is drawn inside this box, so at
                      // `photoSide` the ring sits on the photograph's own
                      // pixels: on a light one it measured 1.42:1 and the
                      // reveal read as nothing. Four px off each edge leaves a
                      // dark band between the two, and the ring measures 7.1:1
                      // against that band, so it is visible on a light photo and
                      // on a dark one alike.
                      isAnswer && {
                        width: photoSide - ANSWER_BAND * 2,
                        height: photoSide - ANSWER_BAND * 2,
                      },
                      crossed && styles.photoCrossed,
                    ]}
                  />
                ) : (
                  // A gloss card: the same square the photograph gets, the
                  // same tap and the same cross, with the carrier's one
                  // sentence where the photograph used to be.
                  <Text
                    style={[styles.gloss, crossed && styles.photoCrossed]}
                    testID={`listening-gloss-${optionIndex}`}
                  >
                    {option.gloss ?? ''}
                  </Text>
                )}
                {crossed ? (
                  <View style={styles.cross} pointerEvents="none">
                    <FontAwesome name="times" size={44} color="white" />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {!finished && wordVisible ? (
        <Text style={styles.word} testID="listening-word">
          {item?.target.word ?? ''}
        </Text>
      ) : null}

      {/* Why the word is written out instead of heard. Without it a child who
          pressed nothing sits in front of a quiet screen and cannot tell the
          game is still playable. */}
      {!finished && soundFailed ? (
        <Text style={styles.note} testID="listening-sound-note">
          {t('kids_game_sound_unavailable')}
        </Text>
      ) : null}

      {/* Once the sixth photo is answered there is nothing left to play or to
          show, so the controls go rather than sitting there disabled. */}
      {!finished ? (
        <View style={styles.controls}>
          {/* A word with no recording has nothing to replay, and a button that
              only reveals the word it cannot play is worse than no button. */}
          {current?.audio !== undefined ? (
            <Pressable
              onPress={() => {
                if (current) {
                  void playOrReveal(current.audio);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={t('kids_game_hear_word')}
              style={styles.control}
              testID="listening-replay"
            >
              <FontAwesome
                name="volume-up"
                size={18}
                color={ACCENTS.listening}
              />
              <Text style={styles.controlLabel}>
                {t('kids_game_hear_word')}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => setShowWord(true)}
            accessibilityRole="button"
            accessibilityLabel={t('kids_game_show_word')}
            aria-pressed={wordVisible}
            style={[styles.control, wordVisible && styles.controlOpen]}
            testID="listening-show-word"
          >
            <FontAwesome name="eye" size={18} color={ACCENTS.listening} />
            <Text style={styles.controlLabel}>{t('kids_game_show_word')}</Text>
          </Pressable>
        </View>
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
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: OPTION_GAP,
    // The width comes from the options' own side, so exactly two fit a row.
    alignSelf: 'center',
  },
  option: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    backgroundColor: SURFACE,
    overflow: 'hidden',
  },
  optionAnswer: {
    borderWidth: 3,
    borderColor: ACCENTS.listening,
  },
  photo: {
    borderRadius: RADIUS.tile - 2,
  },
  /**
   * The gloss inside an option card. It is the body size rather than a label:
   * the longest gloss is 51 characters, which is four lines at 14/20 inside a
   * 171 px card, and the card is the same size a photo gets.
   */
  gloss: {
    ...TYPE.body,
    color: 'white',
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  photoCrossed: {
    opacity: 0.35,
  },
  cross: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  word: {
    ...TYPE.section,
    alignSelf: 'center',
    marginTop: SPACING.section,
    letterSpacing: 1,
  },
  note: {
    ...TYPE.body,
    color: SECONDARY_TEXT,
    alignSelf: 'center',
    marginTop: SPACING.hud,
    textAlign: 'center',
  },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: SPACING.section,
    marginTop: SPACING.section,
  },
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: SPACING.buttonY,
    paddingHorizontal: SPACING.buttonX,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    backgroundColor: withAlpha(ACCENTS.listening, 0.08),
  },
  controlOpen: {
    backgroundColor: withAlpha(ACCENTS.listening, 0.24),
  },
  controlLabel: {
    ...TYPE.label,
  },
});
