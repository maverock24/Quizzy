import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import {
  BoardState,
  GRID_CELLS,
  HOME_ARM_OF,
  HOME_COLUMN_CELLS,
  PlayerId,
  Point,
  TOKENS_PER_PLAYER,
  YARD_BLOCK_OF,
  boardGeometry,
  tokenPoint,
} from '@/services/games/boardRules';

/** What `GamesScreenShell` already leaves around its content. */
const SHELL_PADDING = 20;

/** The width the shell caps its content at. */
const SHELL_MAX_WIDTH = 550;

/** How much of a cell the drawn disc covers, inside the cell's press box. */
const TOKEN_FILL = 0.42;

/** The smallest a disc may get before it stops being a token at all. */
const MIN_TOKEN = 10;

/** How far the touch area reaches past its cell, so a small finger lands. */
const TOKEN_HIT_SLOP = 8;

/** The gap between two drawn cells, as a share of a cell. */
const CELL_INSET = 0.08;

/** The two sides, in the accents the hub already gives their games. */
const PLAYER_COLOURS: Record<PlayerId, string> = {
  0: '#81C784',
  1: '#FFB74D',
};

/** The same two colours, faint enough to read as a tint behind a token. */
const PLAYER_TINTS: Record<PlayerId, string> = {
  0: 'rgba(129,199,132,0.20)',
  1: 'rgba(255,183,77,0.20)',
};

/** A cell no player stands on: the empty quarters and the ring itself. */
const NEUTRAL_TINT = 'rgba(255,255,255,0.05)';

const PLAYERS: PlayerId[] = [0, 1];

/** One cell of the drawn board, tinted by whoever owns it. */
type DrawnCell = {
  key: string;
  point: Point;
  fill: string;
};

/** Side of the square board: the shell's content width, floored. */
function boardSideFor(windowWidth: number): number {
  const content = Math.min(windowWidth, SHELL_MAX_WIDTH) - SHELL_PADDING * 2;
  return Math.max(Math.floor(content), 1);
}

/** The tint for an owned cell, or the neutral one for an empty quarter. */
function tintFor(owner: PlayerId | null): string {
  return owner === null ? NEUTRAL_TINT : PLAYER_TINTS[owner];
}

/** Which player claims one drawn arm or yard block, if any. */
function ownerOf(
  slot: number,
  perPlayer: Record<PlayerId, number>,
): PlayerId | null {
  return PLAYERS.find((player) => perPlayer[player] === slot) ?? null;
}

/**
 * The 72 cells the board draws: the ring, the four home arms and the four yard
 * blocks, each tinted by the player it belongs to. The two arms and two yards
 * no token ever reaches stay neutral, because a four-player board is what the
 * game looks like even with two people at the table.
 */
function drawnCells(): DrawnCell[] {
  const geometry = boardGeometry();
  const cells: DrawnCell[] = [];

  geometry.ring.forEach((point, index) => {
    cells.push({ key: `ring-${index}`, point, fill: NEUTRAL_TINT });
  });
  geometry.home.forEach((point, index) => {
    const arm = Math.floor(index / HOME_COLUMN_CELLS);
    cells.push({
      key: `home-${index}`,
      point,
      fill: tintFor(ownerOf(arm, HOME_ARM_OF)),
    });
  });
  geometry.yard.forEach((point, index) => {
    const block = Math.floor(index / TOKENS_PER_PLAYER);
    cells.push({
      key: `yard-${index}`,
      point,
      fill: tintFor(ownerOf(block, YARD_BLOCK_OF)),
    });
  });

  return cells;
}

type BoardTokenProps = {
  owner: PlayerId;
  tokenId: number;
  point: Point;
  side: number;
  /** Side of the pressable box: one whole cell, the largest a tap can be. */
  target: number;
  /** Side of the disc drawn inside that box. */
  size: number;
  /** Already translated: whose token this is, in the child's own terms. */
  accessibilityLabel: string;
  movable: boolean;
  onPress: () => void;
};

/**
 * One token: a disc that springs from cell to cell. The box stays at the
 * board's origin and the whole position rides on a transform, which is the one
 * property a native driver can animate on both a phone and the web build.
 *
 * The press target is the cell the token stands on, not the disc: on an 11 by
 * 11 board inside the shell's cap that is the widest a tap can be, and the disc
 * keeps the size it always had. `hitSlop` widens it further at the edges.
 *
 * A token has no text, and "movable" is a 1 to 2 px border, so the pressable
 * carries its owner's name and is disabled while the token cannot move, which
 * is what `applyMove` already refuses. React Native aliases `disabled` onto
 * `accessibilityState.disabled` and react-native-web renders it as
 * `aria-disabled`; `accessibilityState` on its own renders nothing on the web
 * build.
 */
function BoardToken({
  owner,
  tokenId,
  point,
  side,
  target,
  size,
  accessibilityLabel,
  movable,
  onPress,
}: BoardTokenProps) {
  const x = point.x * side - target / 2;
  const y = point.y * side - target / 2;
  const position = useRef(new Animated.ValueXY({ x, y })).current;

  useEffect(() => {
    Animated.spring(position, {
      toValue: { x, y },
      useNativeDriver: true,
      friction: 7,
      tension: 80,
    }).start();
  }, [position, x, y]);

  return (
    <Animated.View
      style={[
        styles.token,
        {
          width: target,
          height: target,
          transform: position.getTranslateTransform(),
        },
      ]}
    >
      <Pressable
        style={styles.tokenPress}
        onPress={onPress}
        hitSlop={TOKEN_HIT_SLOP}
        disabled={!movable}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={`board-token-${owner}-${tokenId}`}
      >
        <View
          style={[
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: PLAYER_COLOURS[owner],
              borderWidth: movable ? 2 : 1,
              borderColor: movable ? 'white' : 'rgba(0,0,0,0.35)',
            },
          ]}
        />
      </Pressable>
    </Animated.View>
  );
}

type BoardGridProps = {
  state: BoardState;
  /** Token ids the player can move right now, from `legalMoves`. */
  movable: number[];
  /**
   * Already translated: one spoken name per side, the human's first, so the
   * tuple is indexed by `owner`.
   */
  tokenLabels: readonly [string, string];
  onTokenPress: (tokenId: number) => void;
};

/**
 * The board as one `Svg` of rounded cells with the tokens laid over it as plain
 * views. The side is measured from the window and clamped to the shell's 550 px
 * cap, so the same drawing serves a phone and a desktop window.
 */
export function BoardGrid({
  state,
  movable,
  tokenLabels,
  onTokenPress,
}: BoardGridProps) {
  const { width } = useWindowDimensions();
  const side = boardSideFor(width);
  const cell = side / GRID_CELLS;
  const inner = cell * (1 - CELL_INSET * 2);
  const target = Math.max(Math.floor(cell), 1);
  const tokenSize = Math.max(Math.round(cell * TOKEN_FILL), MIN_TOKEN);

  return (
    <View
      style={[styles.board, { width: side, height: side }]}
      testID="board-grid"
    >
      <Svg width={side} height={side}>
        {drawnCells().map(({ key, point, fill }) => (
          <Rect
            key={key}
            x={point.x * side - inner / 2}
            y={point.y * side - inner / 2}
            width={inner}
            height={inner}
            rx={3}
            fill={fill}
          />
        ))}
      </Svg>
      {state.tokens.map((token, tokenId) => (
        <BoardToken
          key={`${token.owner}-${tokenId}`}
          owner={token.owner}
          tokenId={tokenId}
          point={tokenPoint(token, tokenId)}
          side={side}
          target={target}
          size={tokenSize}
          accessibilityLabel={tokenLabels[token.owner]}
          movable={movable.includes(tokenId)}
          onPress={() => onTokenPress(tokenId)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    position: 'relative',
    alignSelf: 'center',
  },
  token: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  tokenPress: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default BoardGrid;
