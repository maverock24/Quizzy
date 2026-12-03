import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameCard } from '@/components/games/GameCard';
import {
  ACCENTS,
  CONTENT_BOTTOM_PADDING,
  GAMES_GRADIENT,
  SHELL_MAX_WIDTH,
  SHELL_PADDING,
  SPACING,
  TYPE,
} from '@/components/games/theme';
import BlackDisc from '@/assets/games/pieces/26ab.svg';
import WhiteDisc from '@/assets/games/pieces/26aa.svg';
import { SafeAreaLinearGradient } from '@/components/SafeAreaGradient';
import { useGameProgress } from '@/hooks/useGameProgress';
import {
  GameId,
  GameResult,
  formatBestTime,
} from '@/services/games/gameProgress';

/** Every route here must exist as a `Stack.Screen` in this folder's layout. */
type GameRoute =
  | '/games/memory'
  | '/games/puzzle'
  | '/games/board'
  | '/games/dame';

/** The glyph in a card's icon well, sized to the well `GameCard` draws. */
const cardIcon = TYPE.icon;

/** Side of the two small discs in the Dame card's icon well. */
const CARD_DISC = 22;

/** The Dame card shows the two pieces side by side, as the board draws them. */
const cardDiscs = { flexDirection: 'row', gap: 6 } as const;

type GameEntry = {
  id: GameId;
  /** Resolved inside the component: a `t()` at module scope would freeze the
   * language at import time. */
  titleKey: string;
  descKey: string;
  /** A node, not a string: the well holds a glyph today and art later. */
  icon: React.ReactNode;
  accent: string;
  route: GameRoute;
};

const GAMES: GameEntry[] = [
  {
    id: 'memory',
    titleKey: 'kids_game_memory_title',
    descKey: 'kids_game_memory_desc',
    icon: <Text style={cardIcon}>🃏</Text>,
    accent: ACCENTS.memory,
    route: '/games/memory',
  },
  {
    id: 'puzzle',
    titleKey: 'kids_game_puzzle_title',
    descKey: 'kids_game_puzzle_desc',
    icon: <Text style={cardIcon}>🧩</Text>,
    accent: ACCENTS.puzzle,
    route: '/games/puzzle',
  },
  {
    id: 'board',
    titleKey: 'kids_game_board_title',
    descKey: 'kids_game_board_desc',
    icon: <Text style={cardIcon}>🎲</Text>,
    accent: ACCENTS.board,
    route: '/games/board',
  },
  // Dame is the fourth card for one commit. The board game above is what it
  // replaces, and the next slice deletes it rather than this one leaving a
  // route with no way back to it.
  {
    id: 'dame',
    titleKey: 'kids_game_dame_title',
    descKey: 'kids_game_dame_desc',
    icon: (
      <View style={cardDiscs}>
        <WhiteDisc width={CARD_DISC} height={CARD_DISC} />
        <BlackDisc width={CARD_DISC} height={CARD_DISC} />
      </View>
    ),
    accent: ACCENTS.dame,
    route: '/games/dame',
  },
];

export default function GamesHubScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { progress } = useGameProgress();

  /** The best line for one game, or nothing before the first finish. */
  const bestLine = (result: GameResult): string | undefined => {
    if (result.bestMoves !== undefined) {
      return t('kids_game_best_moves', { moves: result.bestMoves });
    }
    const time = formatBestTime(result.bestTimeMs);
    if (time) {
      return t('kids_game_best_time', { time });
    }
    return undefined;
  };

  return (
    <View style={styles.outerContainer}>
      <SafeAreaLinearGradient colors={GAMES_GRADIENT} style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {`🎮 `}
              {t('kids_game_hub_title')}
            </Text>
            <Text style={styles.headerSubtitle}>
              {t('kids_game_hub_subtitle')}
            </Text>
          </View>

          <View style={styles.cardList}>
            {GAMES.map((game, index) => (
              <GameCard
                key={game.id}
                id={game.id}
                title={t(game.titleKey)}
                description={t(game.descKey)}
                icon={game.icon}
                accent={game.accent}
                best={bestLine(progress[game.id])}
                index={index}
                onPress={() => router.push(game.route)}
              />
            ))}
          </View>
        </ScrollView>
      </SafeAreaLinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  safeArea: {
    flex: 1,
    maxWidth: SHELL_MAX_WIDTH,
    width: '100%',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SHELL_PADDING,
    // The tab bar is absolute, so the last card must clear it.
    paddingBottom: CONTENT_BOTTOM_PADDING,
  },
  header: {
    marginBottom: 28,
  },
  headerTitle: {
    ...TYPE.screen,
    marginBottom: 8,
  },
  headerSubtitle: {
    ...TYPE.plain,
    // A step dimmer than `SECONDARY_TEXT`, as the hub has always printed it.
    color: 'rgba(255,255,255,0.6)',
  },
  cardList: {
    gap: SPACING.section,
  },
});
