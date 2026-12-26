import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { GamesScreenShell } from '@/components/games/GamesScreenShell';
import {
  CONTROL_BORDER,
  RADIUS,
  SPACING,
  SURFACE,
  TYPE,
} from '@/components/games/theme';
import { GUIDE_CONTENT, guideGameFromParam } from '@/services/games/cardGuide';

/**
 * One scrolling guide for the four card games, chosen by `?game=`. The shell
 * supplies the vertical scroll, the back row and the tab-bar clearance, so
 * the guide adds no control of its own.
 */
export default function CardGuideScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // Opened from a live game, back returns to that round; opened from a URL,
  // the stack has nothing to pop, so fall back to the hub.
  const onBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.dismissTo('/games');
    }
  };
  const params = useLocalSearchParams<{ game?: string | string[] }>();
  // Fallback to Skat: the hub card and the in-game guide control always pass
  // a valid game, so only a typed or legacy URL lands here.
  const game = guideGameFromParam(params.game) ?? 'skat';
  const content = GUIDE_CONTENT[game];

  return (
    <GamesScreenShell title={t('kids_game_guide_title')} onBack={onBack}>
      <View testID="guide-screen">
        <Text
          testID="guide-title"
          accessibilityRole="header"
          style={styles.gameTitle}
        >
          {t(content.titleKey)}
        </Text>
        <Text
          testID="guide-steps"
          accessibilityRole="header"
          style={styles.heading}
        >
          {t('kids_game_guide_steps_title')}
        </Text>
        {content.steps.map((step, index) => (
          <Text key={step.key} style={styles.body}>
            {`${index + 1}. ${t(step.key)}`}
          </Text>
        ))}
        {content.sections.map((section) => (
          <View key={section.bodyKey} style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>
              {t(section.titleKey)}
            </Text>
            <Text style={styles.body}>{t(section.bodyKey)}</Text>
            {section.exampleKey ? (
              <View testID="guide-example" style={styles.example}>
                <Text accessibilityRole="header" style={styles.heading}>
                  {t('kids_game_guide_example_title')}
                </Text>
                <Text style={styles.body}>{t(section.exampleKey)}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </GamesScreenShell>
  );
}

const styles = StyleSheet.create({
  gameTitle: {
    ...TYPE.section,
    marginBottom: SPACING.section,
  },
  heading: {
    ...TYPE.section,
    marginBottom: SPACING.section,
  },
  body: {
    ...TYPE.body,
    color: 'white',
    marginBottom: SPACING.section,
  },
  section: {
    marginTop: SPACING.section,
  },
  example: {
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: CONTROL_BORDER,
    borderRadius: RADIUS.card,
    padding: SPACING.card,
  },
});
