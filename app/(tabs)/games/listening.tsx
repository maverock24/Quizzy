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
  ACCENTS,
  CONTROL_BORDER,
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
  ROUND_WORDS,
  isPhotoWord,
  pickRound,
} from '@/services/games/englishWords';
import type { PhotoWord } from '@/services/games/englishWords';
import { rewardFor } from '@/services/games/gameRewards';
import {
  choose,
  rightFirstTime,
  startItem,
} from '@/services/games/listeningRules';
import type { ListeningItem } from '@/services/games/listeningRules';

/** The gap between two photos in the 2x2 grid. */
const OPTION_GAP = 8;

/** How much of a photo's edge the frame and its inner margin take up. */
const PHOTO_INSET = 6;

/** The dark band a revealed answer leaves between its ring and its photo. */
const ANSWER_BAND = 4;

/** How long a found photo stays up before the next word is played. */
const ADVANCE_MS = 900;

/** How long a revealed answer stays up: long enough to look at. */
const REVEAL_MS = 1600;

/**
 * Listening: the word is spoken and the child picks the photo it means.
 *
 * Nothing gates the four photos on the recording finishing, because a failed
 * load fires no completion callback and a gate would deadlock the screen.
 * Replay is one button and unlimited, and cannot leak the answer because the
 * answer is a photo; the only thing that leaks is the written word, which is
 * behind its own button. With the app's sound off, that word is shown instead
 * of played and the game is still playable (D17).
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
  const { record, progress } = useGameProgress();
  const { match, miss } = useFeedback();
  const { playWord } = useWordAudio();
  const { width } = useWindowDimensions();

  // Only a word a photograph carries can be a listening option, so the pool
  // is narrowed where it is dealt rather than three fields being optional.
  const [words, setWords] = useState<readonly PhotoWord[]>(() =>
    pickRound().filter(isPhotoWord),
  );
  const [index, setIndex] = useState(0);
  /** Items that took at least one wrong pick: the round's stored count. */
  const [misses, setMisses] = useState(0);
  const [item, setItem] = useState<ListeningItem | null>(() => {
    const first = words[0];
    return first ? startItem(first) : null;
  });
  const [showWord, setShowWord] = useState(() => !audioEnabled);
  /** A word that did not play: the screen says so instead of going quiet. */
  const [soundFailed, setSoundFailed] = useState(false);

  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A finished round pays out once, however many renders follow it. */
  const settled = useRef(false);
  const started = useRef(false);

  const current = words[index];
  const finished = index >= words.length;
  const bestTries = progress.listening.bestTries;
  const side = tileSideFor(width, OPTION_GAP, 2);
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
   */
  const playOrReveal = useCallback(
    async (handle: number) => {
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

  // The first word plays itself, exactly as every later one does. The guard
  // keeps a language change or an audio setting flip from replaying it.
  useEffect(() => {
    const first = words[0];
    if (started.current || !first) return;
    started.current = true;
    void playOrReveal(first.audio);
  }, [playOrReveal, words]);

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

  /** Deal the next word: fresh photos, the word hidden again, the word played. */
  const beginWord = useCallback(
    (word: PhotoWord) => {
      setItem(startItem(word));
      setShowWord(!audioEnabled);
      setSoundFailed(false);
      void playOrReveal(word.audio);
    },
    [audioEnabled, playOrReveal],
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
      if (current) {
        void playWord(current.audio);
      }
      advanceTimer.current = setTimeout(() => {
        advanceTimer.current = null;
        finishItem(result.item);
      }, REVEAL_MS);
      return;
    }

    match();
    if (current) {
      void playWord(current.audio);
    }
    advanceTimer.current = setTimeout(() => {
      advanceTimer.current = null;
      finishItem(result.item);
    }, ADVANCE_MS);
  };

  const newGame = () => {
    clearAdvanceTimer();
    settled.current = false;
    setMisses(0);
    setIndex(0);
    const fresh = pickRound().filter(isPhotoWord);
    setWords(fresh);
    const first = fresh[0];
    setItem(first ? startItem(first) : null);
    setShowWord(!audioEnabled);
    setSoundFailed(false);
    if (first) {
      void playOrReveal(first.audio);
    }
  };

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
      <View style={styles.hud}>
        <Text style={styles.hudLabel} testID="listening-progress">
          {t('kids_game_word_progress', {
            n: Math.min(index + 1, words.length),
            total: words.length,
          })}
        </Text>
      </View>

      {item && !finished ? (
        <View style={styles.board} testID="listening-board">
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
                // the answer to a screen reader.
                accessibilityLabel={t('kids_game_picture', {
                  number: optionIndex + 1,
                })}
                aria-selected={crossed}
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
            <FontAwesome name="volume-up" size={18} color={ACCENTS.listening} />
            <Text style={styles.controlLabel}>{t('kids_game_hear_word')}</Text>
          </Pressable>

          <Pressable
            onPress={() => setShowWord(true)}
            accessibilityRole="button"
            accessibilityLabel={t('kids_game_show_word')}
            aria-selected={wordVisible}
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
