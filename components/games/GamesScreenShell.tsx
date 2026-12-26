import { FontAwesome } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Entrance } from '@/components/Entrance';
import {
  BACK_ROW_HEIGHT,
  CONTENT_BOTTOM_PADDING,
  GAMES_GRADIENT,
  SHELL_MAX_WIDTH,
  SHELL_PADDING,
  TYPE,
} from '@/components/games/theme';
import { SafeAreaLinearGradient } from '@/components/SafeAreaGradient';

type GamesScreenShellProps = {
  /**
   * Already translated: resolving the key is the caller's job. Optional, and no
   * game screen passes one: a game starts at the back row, above its board.
   */
  title?: string;
  /** Where this screen's entrance sequence starts. */
  entranceBase?: number;
  /**
   * A layer over the whole screen, outside the scrolling body: a panel that has
   * to be read without scrolling and must not push the game around. Its scrim
   * absorbs taps, so the board underneath it cannot be reached while it is up.
   */
  overlay?: ReactNode;
  /** A control beside the back row, such as the guide `?`. */
  rightAction?: ReactNode;
  /**
   * Where the back control goes when the screen is pushed on top of another.
   * Without it, the back row always returns to the hub.
   */
  onBack?: () => void;
  children?: ReactNode;
};

/**
 * The frame every game screen sits in: gradient, safe area, a scrolling body
 * that clears the absolute 70 px tab bar, a back row, and the optional title.
 * The game's own slice fills the children.
 *
 * The back row goes to the hub by name rather than popping the history. `back()`
 * is only the hub when a child walked here from a hub card: a reload, a bookmark
 * or a link into `/games/listening` leaves the games stack holding that one
 * screen, so popping it leaves the games section entirely and lands on whichever
 * tab was visited last. `dismissTo` pops to the hub when it is already in the
 * stack and replaces this screen with it when it is not, which is the same place
 * either way.
 *
 * While an overlay is up, the body is hidden from the accessibility tree: the
 * panel is an alert, and it is the only thing a reader has to hear. One place
 * rather than one per game, so a new game cannot forget it.
 */
export function GamesScreenShell({
  title,
  entranceBase = 0,
  overlay,
  rightAction,
  onBack,
  children,
}: GamesScreenShellProps) {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <View style={styles.outerContainer}>
      <SafeAreaLinearGradient colors={GAMES_GRADIENT} style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
        >
          <Entrance index={entranceBase}>
            <View style={styles.headerRow}>
              <Pressable
                onPress={onBack ?? (() => router.dismissTo('/games'))}
                style={styles.backRow}
                testID="games-back"
                accessibilityLabel={t('back')}
              >
                <FontAwesome name="chevron-left" size={18} color="white" />
                <Text style={styles.backLabel}>{t('back')}</Text>
              </Pressable>
              {rightAction}
            </View>
          </Entrance>
          <Entrance index={entranceBase + 1}>
            {title ? <Text style={styles.title}>{title}</Text> : null}
          </Entrance>
          <View aria-hidden={overlay ? true : undefined}>{children}</View>
        </ScrollView>
      </SafeAreaLinearGradient>
      {overlay ? (
        <View style={styles.overlay}>
          <View style={styles.overlayColumn}>{overlay}</View>
        </View>
      ) : null}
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
    // The tab bar is absolute, so the last row must clear it.
    paddingBottom: CONTENT_BOTTOM_PADDING,
  },
  headerRow: {
    height: BACK_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  backLabel: TYPE.plain,
  title: {
    ...TYPE.subscreen,
    marginBottom: 20,
  },
  /**
   * The layer an overlay panel sits on: absolute over the whole viewport, so
   * the dimming spans a 1024 px tablet instead of stopping at the shell column,
   * and anchored to the top, so the notice sits above the picture's body rather
   * than across its middle. Showing it moves nothing underneath it. The layer
   * keeps default pointer events so the scrim absorbs every tap the panel does
   * not take: a peek never reaches the live board, and a result notice cannot
   * be tapped through. The scrim is what the panel's text is measured against:
   * white measures 8.15:1 on it against the lightest possible photo pixel, and
   * the 13 px best line 5.45:1.
   */
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'flex-start',
    padding: SHELL_PADDING,
    backgroundColor: 'rgba(11,16,22,0.78)',
  },
  /**
   * The panel's column: the shell's own width, centred, so the notice lines up
   * with the board it reports on while the dimming runs out to both edges.
   */
  overlayColumn: {
    width: '100%',
    maxWidth: SHELL_MAX_WIDTH,
    alignItems: 'center',
  },
});

export default GamesScreenShell;
