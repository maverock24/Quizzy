import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Gallows } from '@/components/games/Gallows';
import { GameResultPanel } from '@/components/games/GameResultPanel';
import type { GameResultLine } from '@/components/games/GameResultPanel';
import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import {
  ACCENTS,
  BACK_ROW_HEIGHT,
  CONTROL_BORDER,
  OVERLAY_PANEL,
  RADIUS,
  SECONDARY_TEXT,
  SURFACE,
  tileSideFor,
} from '@/components/games/theme';
import { useGamification } from '@/components/gamification';
import { useGameProgress } from '@/hooks/useGameProgress';
import { rewardFor } from '@/services/games/gameRewards';
import {
  HANGMAN_LETTERS,
  guessLetter,
  maskedWord,
  newHangman,
} from '@/services/games/galgenmaennchenRules';
import type { HangmanState } from '@/services/games/galgenmaennchenRules';

/** The tile grid: 29 letters in 7 columns is five rows. */
const TILE_COLUMNS = 7;
const TILE_ROWS = Math.ceil(HANGMAN_LETTERS.length / TILE_COLUMNS);
const TILE_GAP = 4;

/** The screen's non-grid heights, matching the styles below. */
const RULES_LINE = 20;
const MISSES_LINE = 24;
const WORD_LINE = 36;
const GALLOWS_HEIGHT = 88;
const RULES_GAP = 4;
const MISSES_GAP = 4;
const WORD_GAP = 4;
const GALLOWS_GAP = 6;

/**
 * What the 7 x 5 grid has to leave room for: the back row, the rules, misses
 * and word lines, the gallows, and the gaps between them.
 */
const CHROME =
  BACK_ROW_HEIGHT +
  RULES_LINE +
  MISSES_LINE +
  WORD_LINE +
  GALLOWS_HEIGHT +
  RULES_GAP +
  MISSES_GAP +
  WORD_GAP +
  GALLOWS_GAP;

/** The 44 pt pressable floor every letter tile keeps. */
const MIN_TILE = 44;

/** A guessed or finished tile is drawn clearly out of play. */
const OFF_OPACITY = 0.55;

/**
 * Galgenmännchen, one solo word per round: the child taps letter tiles, each
 * miss adds one gallows part out of six lives, and a won word records its
 * misses as the game's best (D6). A lost round records nothing.
 */
export default function GalgenmaennchenScreen() {
  const { t } = useTranslation();
  const { awardGameXp } = useGamification();
  const { record } = useGameProgress();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [state, setState] = useState<HangmanState>(() => newHangman());
  /** One finished round records and pays out once, however many renders follow. */
  const settled = useRef(false);

  const tileSide = Math.max(
    MIN_TILE,
    tileSideFor({
      windowWidth,
      windowHeight,
      gap: TILE_GAP,
      columns: TILE_COLUMNS,
      rows: TILE_ROWS,
      chrome: CHROME,
    }),
  );

  const handleGuess = (letter: string) => {
    if (state.phase !== 'playing') {
      return;
    }
    const next = guessLetter(state, letter);
    if (next === state) {
      return;
    }
    setState(next);
    if (next.phase !== 'playing' && !settled.current) {
      settled.current = true;
      // Only a won word is a result a child can beat: a lost round with six
      // misses never becomes the best.
      if (next.phase === 'won') {
        const improved = record('galgenmaennchen', { tries: next.misses });
        awardGameXp(rewardFor(improved));
      }
    }
  };

  const newWord = () => {
    settled.current = false;
    setState(newHangman());
  };

  const masked = maskedWord(state);
  const maskedText = masked.join(' ');
  const missesText = t('kids_game_galgenmaennchen_misses', {
    misses: state.misses,
  });

  const resultLines: GameResultLine[] =
    state.phase === 'won'
      ? [
          { text: t('kids_game_galgenmaennchen_result_win') },
          {
            text: t('kids_game_galgenmaennchen_result_misses', {
              misses: state.misses,
            }),
          },
        ]
      : [
          {
            text: t('kids_game_galgenmaennchen_result_misses', {
              misses: state.misses,
            }),
          },
        ];

  const resultPanel =
    state.phase !== 'playing' ? (
      <GameResultPanel
        title={
          state.phase === 'won'
            ? t('kids_game_win')
            : t('kids_game_galgenmaennchen_result_lost', { word: state.word })
        }
        lines={resultLines}
        actionLabel={t('kids_game_galgenmaennchen_new_word')}
        accent={ACCENTS.galgenmaennchen}
        testID="galgenmaennchen-result"
        actionTestID="galgenmaennchen-new-game"
        style={OVERLAY_PANEL}
        onAction={newWord}
      />
    ) : undefined;

  return (
    <GamesScreenShell entranceBase={2} overlay={resultPanel}>
      <Text style={styles.rules}>{t('kids_game_galgenmaennchen_rules')}</Text>
      <Text style={styles.misses} testID="galgenmaennchen-misses">
        {missesText}
      </Text>
      <Text
        style={styles.word}
        testID="galgenmaennchen-word"
        numberOfLines={1}
        accessible
        accessibilityLabel={t('kids_game_galgenmaennchen_word_a11y', {
          word: maskedText,
        })}
      >
        {maskedText}
      </Text>
      <View style={styles.gallows}>
        <Gallows
          misses={state.misses}
          height={GALLOWS_HEIGHT}
          label={missesText}
          testID="galgenmaennchen-gallows"
        />
      </View>

      <View style={styles.board} testID="galgenmaennchen-board">
        {HANGMAN_LETTERS.map((letter) => {
          const guessed = state.guessed.includes(letter);
          const off = guessed || state.phase !== 'playing';
          const letterLabel = t('kids_game_galgenmaennchen_letter_a11y', {
            letter,
          });
          const label = guessed
            ? `${letterLabel}, ${t('kids_game_galgenmaennchen_letter_guessed')}`
            : letterLabel;
          return (
            <Pressable
              key={letter}
              onPress={() => handleGuess(letter)}
              disabled={off}
              aria-disabled={off}
              style={[
                styles.tile,
                { width: tileSide, height: tileSide },
                off ? styles.tileOff : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel={label}
              testID={`galgenmaennchen-letter-${letter}`}
            >
              <Text style={styles.tileLabel}>{letter}</Text>
            </Pressable>
          );
        })}
      </View>
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  rules: {
    fontSize: 13,
    lineHeight: RULES_LINE,
    marginBottom: RULES_GAP,
    color: SECONDARY_TEXT,
  },
  misses: {
    fontSize: 16,
    lineHeight: MISSES_LINE,
    marginBottom: MISSES_GAP,
    fontWeight: '700',
    color: SECONDARY_TEXT,
  },
  word: {
    fontSize: 26,
    lineHeight: WORD_LINE,
    marginBottom: WORD_GAP,
    fontWeight: '800',
    color: 'white',
  },
  gallows: {
    marginBottom: GALLOWS_GAP,
  },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TILE_GAP,
  },
  tile: {
    borderRadius: RADIUS.tile,
    borderWidth: 2,
    borderColor: CONTROL_BORDER,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileOff: {
    opacity: OFF_OPACITY,
  },
  tileLabel: {
    fontSize: 20,
    fontWeight: '800',
    color: 'white',
  },
});
