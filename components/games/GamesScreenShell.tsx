import { FontAwesome } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Entrance } from '@/components/Entrance';
import { SafeAreaLinearGradient } from '@/components/SafeAreaGradient';

type GamesScreenShellProps = {
  /** Already translated: resolving the key is the caller's job. */
  title: string;
  /** Where this screen's entrance sequence starts. */
  entranceBase?: number;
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
  children,
}: GamesScreenShellProps) {
  const { t } = useTranslation();
  const router = useRouter();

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
    // The tab bar is absolute and 70 px tall, so the last row must clear it.
    paddingBottom: 90,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 6,
    marginBottom: 14,
  },
  backLabel: {
    fontSize: 15,
    color: 'white',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: 'white',
    marginBottom: 20,
  },
});

export default GamesScreenShell;
