import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';

import { CONTROL_BORDER, withAlpha } from '@/components/games/theme';

/** How a card turns, copied from the flashcards so the two read the same. */
const SPRING = { friction: 8, tension: 10 };

type MemoryTileProps = {
  /** Position on the board, used for the `testID` and the press report. */
  index: number;
  /** The bundled photograph this card shows once it is face up. */
  image: number;
  /** What a word card prints, and what its face is. */
  word?: string;
  /**
   * Which face the card draws once it is turned over: a photograph, or the
   * word centred on the same frame. Every pair of a board carries one of each.
   */
  face: 'photo' | 'word';
  /** The game's accent, which colours the turned face's border and body. */
  accent: string;
  /**
   * The side of the square, in pixels, from the screen: the board is fitted to
   * the height as well as the width, so a short window shrinks the cards.
   */
  side: number;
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
 * The turned face is either a photograph or the word it shows, drawn on the
 * same frame with the same border, in the game's own accent: a word card is a
 * photo card with its picture swapped for centred lowercase text.
 *
 * With the OS "reduce motion" setting on, the card swaps sides instead of
 * turning, which is the read `components/Entrance.tsx:50-54` makes.
 *
 * Both faces stay in the tree, so the card carries its own name and state:
 * without them a reader announces "? kitten" for the card that is face down.
 * The two faces of one pair are named differently by the screen, because a
 * reader that hears the same noun twice cannot tell them apart.
 * The state travels as `aria-selected` for face up and as the `disabled` prop
 * for a matched card. React Native aliases both onto `accessibilityState`, and
 * react-native-web 0.19 renders `accessibilityState` as nothing.
 *
 * Its side comes from the screen, not from the board's own width. A percentage
 * width with `aspectRatio: 1` follows the board's width only, so on a wide but
 * short window the cards kept their full size and the fourth row went under
 * the tab bar; the screen fits a side to both dimensions and the card is that
 * square.
 */
export function MemoryTile({
  index,
  image,
  word,
  face,
  accent,
  side,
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
      // The dim sits on the pressable rather than on the face inside it: the
      // control is the thing that is out of play, so the control is the thing
      // that has to look it. A `matched` card carried its 0.7 on the face,
      // which left the button itself at full strength, and 0.7 is not under the
      // 0.7 a browser check can call dimmed either.
      style={[{ width: side, height: side }, matched && styles.matched]}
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
          styles.backFace,
          {
            backgroundColor: withAlpha(accent, 0.16),
            // The edge a child finds and presses, in the neutral every control
            // edge in this section uses: the accent at 0.45 measured 1.53:1
            // against the card's own fill and the gradient behind it.
            borderColor: CONTROL_BORDER,
          },
          { transform: [{ rotateY: backTurn }] },
        ]}
      >
        {face === 'word' ? (
          <Text style={styles.word} numberOfLines={1}>
            {word}
          </Text>
        ) : (
          <Image source={image} resizeMode="cover" style={styles.photo} />
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
    // A face-down card has no word and no photograph on it: this edge is the
    // whole of what says "this is a card, press it", so it is held to the 3:1 a
    // control boundary needs. At 0.18 white it measured 1.53:1.
    borderColor: CONTROL_BORDER,
  },
  backFace: {
    // The face is what fills the card, so each is clipped to the rounded
    // border: a photograph and a long word alike.
    overflow: 'hidden',
  },
  matched: {
    // Dimmed, not faded out: the found word is still there to be read. 0.65
    // rather than 0.7, because a control drawn at exactly 0.7 is not visibly
    // out of play by any measure a check can make, and this one has shipped
    // three times.
    opacity: 0.65,
  },
  mark: {
    fontSize: 24,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.75)',
  },
  word: {
    // The size at which the longest word on the list (`window`, 66 px wide at
    // this size in the app's own font) still fits the inner face of the smallest
    // card the supported windows give: 77 px at 375 x 667, so a 75 px face.
    // `balloon` is the longest by letters but narrower, at 64.
    // No `adjustsFontSizeToFit`: a longer word overflows its box where someone
    // can see it rather than shrinking out of legibility.
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
  },
  photo: {
    ...StyleSheet.absoluteFillObject,
    // The width and height are load-bearing. React Native Web's `Image` puts the
    // asset's own size into the style chain ahead of this one
    // (`react-native-web/dist/exports/Image/index.js:273-276`), and an explicit
    // width beats `left` plus `right` on an absolutely positioned box. Without
    // these two lines the 512 px source renders inside the card's face and the
    // child sees the top-left 16 percent of each photo. `resizeMode="cover"`
    // then crops it square and centred.
    width: '100%',
    height: '100%',
  },
});

export default MemoryTile;
