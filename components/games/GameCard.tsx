import * as Haptics from 'expo-haptics';
import React, { ReactNode, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Entrance } from '@/components/Entrance';
import { GuideButton } from '@/components/games/GuideButton';
import {
  RADIUS,
  SECONDARY_TEXT,
  SPACING,
  SURFACE,
  TYPE,
  withAlpha,
} from '@/components/games/theme';

/**
 * One light tap, and only on a device that has haptics. The guard is
 * load-bearing: the browser build has no `Haptics` implementation to call.
 */
function tapFeedback() {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Haptics unavailable here; the press still works.
  }
}

type GameCardProps = {
  /** Used for the `testID`, so the e2e spec can find this card. */
  id: string;
  title: string;
  description: string;
  /** The game's mark, rendered large inside the icon well. */
  icon: ReactNode;
  accent: string;
  /** The formatted personal best, once one exists. */
  best?: string;
  index?: number;
  onPress: () => void;
  /** Opens this game's guide, when it has one. */
  onGuidePress?: () => void;
  /** Already translated: resolving the key is the caller's job. */
  guideLabel?: string;
  guideTestID?: string;
};

/** One game on the hub: icon, name, one line of instruction, best result. */
export function GameCard({
  id,
  title,
  description,
  icon,
  accent,
  best,
  index = 0,
  onPress,
  onGuidePress,
  guideLabel,
  guideTestID,
}: GameCardProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    tapFeedback();
    Animated.spring(scale, {
      toValue: 0.96,
      friction: 8,
      tension: 200,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      tension: 150,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Entrance index={index}>
      <View style={styles.cardWrapper}>
        <Pressable
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          testID={`game-card-${id}`}
        >
          <Animated.View
            style={[
              styles.card,
              { borderColor: withAlpha(accent, 0.25) },
              { transform: [{ scale }] },
            ]}
          >
            <View
              style={[
                styles.iconWell,
                { backgroundColor: withAlpha(accent, 0.25) },
              ]}
            >
              {icon}
            </View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.description}>{description}</Text>
            {best ? (
              <Text style={styles.best} testID={`game-card-best-${id}`}>
                {best}
              </Text>
            ) : null}
          </Animated.View>
        </Pressable>
        {onGuidePress && guideLabel ? (
          <GuideButton
            testID={guideTestID ?? `game-guide-${id}`}
            accessibilityLabel={guideLabel}
            onPress={onGuidePress}
            style={styles.guideButton}
          />
        ) : null}
      </View>
    </Entrance>
  );
}

const styles = StyleSheet.create({
  cardWrapper: {
    position: 'relative',
  },
  /** Sibling of the card pressable, so it is not a button inside a button. */
  guideButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 1,
  },
  card: {
    backgroundColor: SURFACE,
    borderRadius: RADIUS.card,
    padding: SPACING.card,
    borderWidth: 1,
  },
  iconWell: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.icon,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.hud,
  },
  title: {
    ...TYPE.section,
    marginBottom: 6,
  },
  description: {
    ...TYPE.body,
    color: SECONDARY_TEXT,
  },
  best: {
    ...TYPE.best,
    marginTop: 8,
  },
});

export default GameCard;
