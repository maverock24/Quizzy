import { FontAwesome } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Entrance } from '@/components/Entrance';
import {
  CONTENT_BOTTOM_PADDING,
  GAMES_GRADIENT,
  SHELL_MAX_WIDTH,
  SHELL_PADDING,
  TYPE,
} from '@/components/games/theme';
import { SafeAreaLinearGradient } from '@/components/SafeAreaGradient';

type GamesScreenShellProps = {
  /** Already translated: resolving the key is the caller's job. */
  title: string;
  /** Where this screen's entrance sequence starts. */
  entranceBase?: number;
  /**
   * A layer over the whole screen, outside the scrolling body: a panel that has
   * to be read without scrolling and must not push the game around. It takes
   * no taps itself, so the board underneath it still does.
   */
  overlay?: ReactNode;
  children?: ReactNode;
};

/**
 * The frame every game screen sits in: gradient, safe area, a scrolling body
 * that clears the absolute 70 px tab bar, a back row and the game's title. The
 * game's own slice fills the children.
 */
export function GamesScreenShell({
  title,
  entranceBase = 0,
  overlay,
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
            <Pressable
              onPress={() => router.back()}
              style={styles.backRow}
              testID="games-back"
            >
              <FontAwesome name="chevron-left" size={18} color="white" />
              <Text style={styles.backLabel}>{t('back')}</Text>
            </Pressable>
          </Entrance>
          <Entrance index={entranceBase + 1}>
            <Text style={styles.title}>{title}</Text>
          </Entrance>
          {children}
        </ScrollView>
        {overlay ? (
          <View style={styles.overlay} pointerEvents="box-none">
            {overlay}
          </View>
        ) : null}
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
    // The tab bar is absolute, so the last row must clear it.
    paddingBottom: CONTENT_BOTTOM_PADDING,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 6,
    marginBottom: 14,
  },
  backLabel: TYPE.plain,
  title: {
    ...TYPE.subscreen,
    marginBottom: 20,
  },
  /**
   * The layer an overlay panel is centred in. Absolute, so showing it moves
   * nothing underneath it, and dimmed, so a light panel over a photo still
   * carries its own text: white on the 0.78 scrim over the lightest possible
   * photo pixel measures 8.1:1, and the 13 px best line 5.4:1.
   */
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SHELL_PADDING,
    backgroundColor: 'rgba(11,16,22,0.78)',
  },
});

export default GamesScreenShell;
