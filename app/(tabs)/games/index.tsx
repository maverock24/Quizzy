import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameCard } from '@/components/games/GameCard';
import { SafeAreaLinearGradient } from '@/components/SafeAreaGradient';
import { useGameProgress } from '@/hooks/useGameProgress';
import {
  GameId,
  GameResult,
  formatBestTime,
} from '@/services/games/gameProgress';

/** Every route here must exist as a `Stack.Screen` in this folder's layout. */
type GameRoute = '/games/memory' | '/games/puzzle' | '/games/board';

type GameEntry = {
  id: GameId;
  /** Resolved inside the component: a `t()` at module scope would freeze the
   * language at import time. */
  titleKey: string;
  descKey: string;
  icon: string;
  accent: string;
  route: GameRoute;
};

const GAMES: GameEntry[] = [
  {
    id: 'memory',
    titleKey: 'kids_game_memory_title',
    descKey: 'kids_game_memory_desc',
    icon: '🃏',
    accent: '#4FC3F7',
    route: '/games/memory',
  },
  {
    id: 'puzzle',
    titleKey: 'kids_game_puzzle_title',
    descKey: 'kids_game_puzzle_desc',
    icon: '🧩',
    accent: '#FFB74D',
    route: '/games/puzzle',
  },
  {
    id: 'board',
    titleKey: 'kids_game_board_title',
    descKey: 'kids_game_board_desc',
    icon: '🎲',
    accent: '#81C784',
    route: '/games/board',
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
      <SafeAreaLinearGradient
        colors={['rgb(63, 82, 108)', 'rgb(29, 40, 54)']}
        style={styles.safeArea}
      >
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
    maxWidth: 550,
    width: '100%',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    // The tab bar is absolute and 70 px tall, so the last card must clear it.
    paddingBottom: 90,
  },
  header: {
    marginBottom: 28,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: 'white',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.6)',
  },
  cardList: {
    gap: 12,
  },
});
