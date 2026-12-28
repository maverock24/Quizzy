import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameCard } from '@/components/games/GameCard';
import { CardFace } from '@/components/games/cards/CardFace';
import {
  ACCENTS,
  CONTENT_BOTTOM_PADDING,
  GAMES_GRADIENT,
  SECONDARY_TEXT,
  SHELL_MAX_WIDTH,
  SHELL_PADDING,
  SPACING,
  TYPE,
} from '@/components/games/theme';
import BlackDisc from '@/assets/games/pieces/26ab.svg';
import WhiteDisc from '@/assets/games/pieces/26aa.svg';
import { Entrance } from '@/components/Entrance';
import { SafeAreaLinearGradient } from '@/components/SafeAreaGradient';
import { useGameProgress } from '@/hooks/useGameProgress';
import { warmGameAssets } from '@/services/games/assetWarm';
import type { GuideGame } from '@/services/games/cardGuide';
import { CARD_ASPECT } from '@/services/games/cardLayout';
import { GameId, GameResult } from '@/services/games/gameProgress';
import { ROUND_WORDS } from '@/services/games/englishWords';
import { rightFirstTime } from '@/services/games/listeningRules';

/** Every route here must exist as a `Stack.Screen` in this folder's layout. */
type GameRoute =
  | '/games/memory'
  | '/games/puzzle'
  | '/games/dame'
  | '/games/words'
  | '/games/spelling'
  | '/games/listening'
  | '/games/grammar'
  | '/games/skat'
  | '/games/romme'
  | '/games/doppelkopf'
  | '/games/maumau'
  | '/games/kniffel'
  | '/games/mensch'
  | '/games/stadtlandfluss'
  | '/games/galgenmaennchen';

/** The glyph in a card's icon well, sized to the well `GameCard` draws. */
const cardIcon = TYPE.icon;

/** Side of the two small discs in the Dame card's icon well. */
const CARD_DISC = 22;

/** Width and height of the two card faces in the Skat card's icon well. */
const CARD_FACE_WIDTH = 22;
const CARD_FACE_HEIGHT = Math.round(CARD_FACE_WIDTH / CARD_ASPECT);

/** The Dame card shows the two pieces side by side, as the board draws them. */
const cardDiscs = { flexDirection: 'row', gap: 6 } as const;

/** The headings the hub's cards sit under. */
type GameGroupId = 'classics' | 'english' | 'cards' | 'board' | 'parlour';

type GameEntry = {
  id: GameId;
  /** Resolved inside the component: a `t()` at module scope would freeze the
   * language at import time. */
  titleKey: string;
  descKey: string;
  /** The label of this game's best line, resolved the same way. */
  bestKey: string;
  /**
   * How a finished round is counted, which decides the shape of the best line.
   * `hints`, `misses` and `right` arrive with the games that store them.
   */
  metric: 'moves' | 'hints' | 'misses' | 'right' | 'points' | 'penalty';
  group: GameGroupId;
  /** A node, not a string: the well holds a glyph today and art later. */
  icon: React.ReactNode;
  accent: string;
  route: GameRoute;
  /** The guide game, for the four card games that have one. */
  guide?: GuideGame;
};

const GAMES: GameEntry[] = [
  {
    id: 'memory',
    titleKey: 'kids_game_memory_title',
    descKey: 'kids_game_memory_desc',
    bestKey: 'kids_game_best_moves',
    metric: 'moves',
    group: 'classics',
    icon: <Text style={cardIcon}>🃏</Text>,
    accent: ACCENTS.memory,
    route: '/games/memory',
  },
  {
    id: 'puzzle',
    titleKey: 'kids_game_puzzle_title',
    descKey: 'kids_game_puzzle_desc',
    bestKey: 'kids_game_best_moves',
    metric: 'moves',
    group: 'classics',
    icon: <Text style={cardIcon}>🧩</Text>,
    accent: ACCENTS.puzzle,
    route: '/games/puzzle',
  },
  {
    id: 'dame',
    titleKey: 'kids_game_dame_title',
    descKey: 'kids_game_dame_desc',
    bestKey: 'kids_game_best_moves',
    metric: 'moves',
    group: 'classics',
    icon: (
      <View style={cardDiscs}>
        <WhiteDisc width={CARD_DISC} height={CARD_DISC} />
        <BlackDisc width={CARD_DISC} height={CARD_DISC} />
      </View>
    ),
    accent: ACCENTS.dame,
    route: '/games/dame',
  },
  {
    id: 'words',
    titleKey: 'kids_game_words_title',
    descKey: 'kids_game_words_desc',
    bestKey: 'kids_game_best_moves',
    metric: 'moves',
    group: 'english',
    icon: <Text style={cardIcon}>🖼️</Text>,
    accent: ACCENTS.words,
    route: '/games/words',
  },
  {
    id: 'spelling',
    titleKey: 'kids_game_spelling_title',
    descKey: 'kids_game_spelling_desc',
    bestKey: 'kids_game_best_hints',
    metric: 'hints',
    group: 'english',
    icon: <Text style={cardIcon}>🔤</Text>,
    accent: ACCENTS.spelling,
    route: '/games/spelling',
  },
  {
    id: 'listening',
    titleKey: 'kids_game_listening_title',
    descKey: 'kids_game_listening_desc',
    bestKey: 'kids_game_best_right',
    metric: 'right',
    group: 'english',
    icon: <Text style={cardIcon}>👂</Text>,
    accent: ACCENTS.listening,
    route: '/games/listening',
  },
  {
    // Its own metric rather than the hint one: the round counts misses, and a
    // hub line that called them hints would name the wrong thing twice over.
    id: 'grammar',
    titleKey: 'kids_game_grammar_title',
    descKey: 'kids_game_grammar_desc',
    bestKey: 'kids_game_best_misses',
    metric: 'misses',
    group: 'english',
    icon: <Text style={cardIcon}>✏️</Text>,
    accent: ACCENTS.grammar,
    route: '/games/grammar',
  },
  {
    id: 'skat',
    titleKey: 'kids_game_skat_title',
    descKey: 'kids_game_skat_desc',
    bestKey: 'kids_game_best_points',
    metric: 'points',
    group: 'cards',
    icon: (
      <View style={cardDiscs}>
        <CardFace
          face="AS"
          width={CARD_FACE_WIDTH}
          height={CARD_FACE_HEIGHT}
          label="A♠"
        />
        <CardFace
          face="KH"
          width={CARD_FACE_WIDTH}
          height={CARD_FACE_HEIGHT}
          label="K♥"
        />
      </View>
    ),
    accent: ACCENTS.skat,
    route: '/games/skat',
    guide: 'skat',
  },
  {
    id: 'romme',
    titleKey: 'kids_game_romme_title',
    descKey: 'kids_game_romme_desc',
    bestKey: 'kids_game_best_penalty',
    metric: 'penalty',
    group: 'cards',
    icon: (
      <View style={cardDiscs}>
        <CardFace
          face="AD"
          width={CARD_FACE_WIDTH}
          height={CARD_FACE_HEIGHT}
          label="A♦"
        />
        <CardFace
          face="1J"
          width={CARD_FACE_WIDTH}
          height={CARD_FACE_HEIGHT}
          label="Joker"
        />
      </View>
    ),
    accent: ACCENTS.romme,
    route: '/games/romme',
    guide: 'romme',
  },
  {
    id: 'doppelkopf',
    titleKey: 'kids_game_doppelkopf_title',
    descKey: 'kids_game_doppelkopf_desc',
    bestKey: 'kids_game_best_points',
    metric: 'points',
    group: 'cards',
    icon: (
      <View style={cardDiscs}>
        <CardFace
          face="10H"
          width={CARD_FACE_WIDTH}
          height={CARD_FACE_HEIGHT}
          label="10♥"
        />
        <CardFace
          face="QC"
          width={CARD_FACE_WIDTH}
          height={CARD_FACE_HEIGHT}
          label="Q♣"
        />
      </View>
    ),
    accent: ACCENTS.doppelkopf,
    route: '/games/doppelkopf',
    guide: 'doppelkopf',
  },
  {
    id: 'maumau',
    titleKey: 'kids_game_maumau_title',
    descKey: 'kids_game_maumau_desc',
    bestKey: 'kids_game_best_points',
    metric: 'points',
    group: 'cards',
    icon: (
      <View style={cardDiscs}>
        <CardFace
          face="7H"
          width={CARD_FACE_WIDTH}
          height={CARD_FACE_HEIGHT}
          label="7♥"
        />
        <CardFace
          face="JH"
          width={CARD_FACE_WIDTH}
          height={CARD_FACE_HEIGHT}
          label="J♥"
        />
      </View>
    ),
    accent: ACCENTS.maumau,
    route: '/games/maumau',
    guide: 'maumau',
  },
  {
    id: 'kniffel',
    titleKey: 'kids_game_kniffel_title',
    descKey: 'kids_game_kniffel_desc',
    bestKey: 'kids_game_best_points',
    metric: 'points',
    group: 'board',
    icon: <Text style={cardIcon}>🎲</Text>,
    accent: ACCENTS.kniffel,
    route: '/games/kniffel',
  },
  {
    id: 'mensch',
    titleKey: 'kids_game_mensch_title',
    descKey: 'kids_game_mensch_desc',
    bestKey: 'kids_game_best_moves',
    metric: 'moves',
    group: 'board',
    icon: <Text style={cardIcon}>♟️</Text>,
    accent: ACCENTS.mensch,
    route: '/games/mensch',
  },
  {
    id: 'stadtlandfluss',
    titleKey: 'kids_game_stadtlandfluss_title',
    descKey: 'kids_game_stadtlandfluss_desc',
    bestKey: 'kids_game_best_points',
    metric: 'points',
    group: 'parlour',
    icon: <Text style={cardIcon}>📝</Text>,
    accent: ACCENTS.stadtlandfluss,
    route: '/games/stadtlandfluss',
  },
  {
    id: 'galgenmaennchen',
    titleKey: 'kids_game_galgenmaennchen_title',
    descKey: 'kids_game_galgenmaennchen_desc',
    bestKey: 'kids_game_best_misses',
    metric: 'misses',
    group: 'parlour',
    icon: <Text style={cardIcon}>🪢</Text>,
    accent: ACCENTS.galgenmaennchen,
    route: '/games/galgenmaennchen',
  },
];

/**
 * The headings the cards are grouped under, in render order. `headingIndex` is
 * the heading's place in the stagger, so it reads above the cards it labels.
 */
const GAME_GROUPS: {
  id: GameGroupId;
  titleKey: string;
  headingIndex: number;
}[] = [
  { id: 'classics', titleKey: 'kids_game_group_classics', headingIndex: 0 },
  { id: 'english', titleKey: 'kids_game_group_english', headingIndex: 3 },
  { id: 'cards', titleKey: 'kids_game_group_cards', headingIndex: 7 },
  { id: 'board', titleKey: 'kids_game_group_board', headingIndex: 11 },
  { id: 'parlour', titleKey: 'kids_game_group_parlour', headingIndex: 13 },
];

export default function GamesHubScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { progress } = useGameProgress();

  // Opening the hub while online is what pulls the game photos into the
  // service worker's cache; a failure is ignored, the games still play.
  useFocusEffect(
    useCallback(() => {
      warmGameAssets().catch(() => {});
    }, []),
  );

  /**
   * The best line for one game, or nothing before the first finish. One arm per
   * metric: the `right` arm reads a stored miss count as right answers.
   */
  const bestLine = (
    game: GameEntry,
    result: GameResult,
  ): string | undefined => {
    switch (game.metric) {
      case 'moves':
        return result.bestMoves !== undefined
          ? t(game.bestKey, { moves: result.bestMoves })
          : undefined;
      case 'hints':
        return result.bestTries !== undefined
          ? t(game.bestKey, { hints: result.bestTries })
          : undefined;
      case 'misses':
        // The same stored field as `hints`, read out under the word the round
        // actually counts: grammar misses a sentence, it never asks for a hint.
        return result.bestTries !== undefined
          ? t(game.bestKey, { misses: result.bestTries })
          : undefined;
      case 'right':
        // Listening stores its miss count, so the hub reads right answers
        // back out of it through the same rule the result panel prints.
        return result.bestTries !== undefined
          ? t(game.bestKey, {
              right: rightFirstTime(result.bestTries),
              total: ROUND_WORDS,
            })
          : undefined;
      case 'points':
        return result.bestPoints !== undefined
          ? t(game.bestKey, { points: result.bestPoints })
          : undefined;
      case 'penalty':
        return result.bestTries !== undefined
          ? t(game.bestKey, { points: result.bestTries })
          : undefined;
    }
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

          {GAME_GROUPS.map((group) => {
            const cards = GAMES.filter((game) => game.group === group.id);
            if (cards.length === 0) {
              // An empty group draws nothing at all, not a bare heading.
              return null;
            }
            return (
              <View key={group.id} style={styles.group}>
                <Entrance index={group.headingIndex}>
                  <Text
                    style={styles.groupTitle}
                    testID={`games-group-${group.id}`}
                  >
                    {t(group.titleKey)}
                  </Text>
                </Entrance>
                <View style={styles.cardList}>
                  {cards.map((game, index) => (
                    <GameCard
                      key={game.id}
                      id={game.id}
                      title={t(game.titleKey)}
                      description={t(game.descKey)}
                      icon={game.icon}
                      accent={game.accent}
                      best={bestLine(game, progress[game.id])}
                      index={index}
                      onPress={() => router.push(game.route)}
                      onGuidePress={
                        game.guide
                          ? () =>
                              router.push({
                                pathname: '/games/guide',
                                params: { game: game.guide },
                              })
                          : undefined
                      }
                      guideLabel={t('kids_game_guide_open')}
                      guideTestID={`game-guide-${game.id}`}
                    />
                  ))}
                </View>
              </View>
            );
          })}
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
    // Not the dimmer grey the hub used to print: at 0.6 white this line measured
    // 4.21:1 against the top of the gradient, under the 4.5:1 a body line needs.
    // The supporting neutral clears it from anywhere on the screen.
    color: SECONDARY_TEXT,
  },
  group: {
    gap: SPACING.section,
  },
  groupTitle: {
    ...TYPE.section,
  },
  cardList: {
    gap: SPACING.section,
  },
});
