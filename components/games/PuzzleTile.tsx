import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { PUZZLE_SIZE } from '@/services/games/puzzleTiles';

type PuzzleTileProps = {
  /** Position on the board, used for the `testID` and the press report. */
  slot: number;
  /** The picture, as `require` returned it for one of `PUZZLE_IMAGES`. */
  image: number;
  /** Side of the tile in pixels; the picture itself is the whole board. */
  side: number;
  /** Which row of the picture shows through this tile. */
  row: number;
  /** Which column of the picture shows through this tile. */
  col: number;
  /** Already translated: what a reader hears for this piece. */
  accessibilityLabel: string;
  selected: boolean;
  onPress: (slot: number) => void;
};

/**
 * One piece of the picture puzzle: a square window that clips a full-size copy
 * of the picture, offset so this window shows just its own piece. `left` and
 * `top` are negative multiples of the tile side, and the window clips with
 * `overflow: 'hidden'`, so a piece can never show a neighbour's pixels.
 *
 * The piece is a window onto a picture, which a reader has nothing to say
 * about, so it carries its own name and whether it is the piece waiting to be
 * swapped. `aria-selected` rather than `accessibilityState`: React Native
 * aliases the `aria-*` names onto the same state, and react-native-web 0.19
 * drops `accessibilityState`.
 */
export function PuzzleTile({
  slot,
  image,
  side,
  row,
  col,
  accessibilityLabel,
  selected,
  onPress,
}: PuzzleTileProps) {
  return (
    <Pressable
      onPress={() => onPress(slot)}
      style={[styles.tile, { width: side, height: side }]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-selected={selected}
      testID={`puzzle-tile-${slot}`}
    >
      <Image
        source={image}
        style={[
          styles.picture,
          {
            width: side * PUZZLE_SIZE,
            height: side * PUZZLE_SIZE,
            left: -col * side,
            top: -row * side,
          },
        ]}
      />
      {selected ? <View style={styles.selection} pointerEvents="none" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    overflow: 'hidden',
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  picture: {
    position: 'absolute',
  },
  selection: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#4FC3F7',
  },
});

export default PuzzleTile;
