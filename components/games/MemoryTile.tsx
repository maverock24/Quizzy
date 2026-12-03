import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';

/** How a card turns, copied from the flashcards so the two read the same. */
const SPRING = { friction: 8, tension: 10 };

type MemoryTileProps = {
  /** Position on the board, used for the `testID` and the press report. */
  index: number;
  /** The bundled photograph this card shows once it is face up. */
  image: number;
  /** Already translated: what a reader hears for this card right now. */
  accessibilityLabel: string;
  faceUp: boolean;
  matched: boolean;
  onPress: (index: number) => void;
};

/**
 * One card on the memory board: a pressable that turns over on the Y axis. The
 * two faces are stacked and each hides its back, so the card shows one side at
 * a time (`components/Flashcards.tsx:59-79,173-180`).
 *
 * With the OS "reduce motion" setting on, the card swaps sides instead of
 * turning, which is the read `components/Entrance.tsx:50-54` makes.
 *
 * Both faces stay in the tree, so the card carries its own name and state:
 * without them a reader announces "? kitten" for the card that is face down.
 * The state travels as `aria-selected` for face up and as the `disabled` prop
 * for a matched card. React Native aliases both onto `accessibilityState`, and
 * react-native-web 0.19 renders `accessibilityState` as nothing.
 */
export function MemoryTile({
  index,
  image,
  accessibilityLabel,
  faceUp,
  matched,
  onPress,
}: MemoryTileProps) {
  const turn = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let cancelled = false;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!cancelled) {
          setReduceMotion(reduced);
        }
      })
      .catch(() => {
        // No answer means motion is fine.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      turn.setValue(faceUp ? 1 : 0);
      return;
    }

    const animation = Animated.spring(turn, {
      toValue: faceUp ? 1 : 0,
      ...SPRING,
      useNativeDriver: true,
    });
    animation.start();

    return () => {
      animation.stop();
    };
  }, [faceUp, turn, reduceMotion]);

  const frontTurn = turn.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const backTurn = turn.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  return (
    <Pressable
      onPress={() => onPress(index)}
      style={styles.tile}
      disabled={matched}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-selected={faceUp}
      testID={`memory-tile-${index}`}
    >
      <Animated.View
        style={[
          styles.face,
          styles.hidden,
          { transform: [{ rotateY: frontTurn }] },
        ]}
      >
        <Text style={styles.mark}>?</Text>
      </Animated.View>
      <Animated.View
        style={[
          styles.face,
          styles.photoFace,
          matched && styles.matched,
          { transform: [{ rotateY: backTurn }] },
        ]}
      >
        <Image source={image} resizeMode="cover" style={styles.photo} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    // Four tiles to a row inside the board's wrap, square and evenly spaced.
    width: '23.5%',
    aspectRatio: 1,
  },
  face: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backfaceVisibility: 'hidden',
    borderRadius: 12,
    borderWidth: 1,
  },
  hidden: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderColor: 'rgba(255,255,255,0.18)',
  },
  photoFace: {
    backgroundColor: 'rgba(79,195,247,0.16)',
    borderColor: 'rgba(79,195,247,0.45)',
    // The photo is the face, so it is clipped to the rounded border.
    overflow: 'hidden',
  },
  matched: {
    opacity: 0.55,
  },
  mark: {
    fontSize: 24,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.75)',
  },
  photo: {
    ...StyleSheet.absoluteFillObject,
    // The width and height are load-bearing. React Native Web's `Image` puts the
    // asset's own size into the style chain ahead of this one
    // (`react-native-web/dist/exports/Image/index.js:273-276`), and an explicit
    // width beats `left` plus `right` on an absolutely positioned box. Without
    // these two lines the 512 px source renders inside the 82 px face and the
    // child sees the top-left 16 percent of each photo. `resizeMode="cover"`
    // then crops it square and centred.
    width: '100%',
    height: '100%',
  },
});

export default MemoryTile;
