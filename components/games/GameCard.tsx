import * as Haptics from 'expo-haptics';
import React, { useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Entrance } from '@/components/Entrance';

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

/**
 * The accent at 25 % alpha for the card's border. The accents are six-digit
 * hex, so appending the alpha byte is the whole conversion.
 */
function accentBorder(accent: string): string {
  return `${accent}40`;
}

type GameCardProps = {
  /** Used for the `testID`, so the e2e spec can find this card. */
  id: string;
  title: string;
  description: string;
  /** An emoji, rendered large inside the icon well. */
  icon: string;
  accent: string;
  /** The formatted personal best, once one exists. */
  best?: string;
  index?: number;
  onPress: () => void;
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
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        testID={`game-card-${id}`}
      >
        <Animated.View
          style={[
            styles.card,
            { borderColor: accentBorder(accent) },
            { transform: [{ scale }] },
          ]}
        >
          <View
            style={[styles.iconWell, { backgroundColor: accentBorder(accent) }]}
          >
            <Text style={styles.icon}>{icon}</Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
          {best ? (
            <Text
              style={[styles.best, { color: accent }]}
              testID={`game-card-best-${id}`}
            >
              {best}
            </Text>
          ) : null}
        </Animated.View>
      </Pressable>
    </Entrance>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
  },
  iconWell: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  icon: {
    fontSize: 28,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.65)',
    lineHeight: 20,
  },
  best: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
  },
});

export default GameCard;
