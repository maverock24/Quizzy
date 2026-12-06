import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Polygon, Rect } from 'react-native-svg';

import BlackDisc from '@/assets/games/pieces/26ab.svg';
import WhiteDisc from '@/assets/games/pieces/26aa.svg';
import { boardSideFor } from '@/components/games/theme';
import {
  BOARD_SIZE,
  DameState,
  Move,
  Piece,
  PlayerId,
  isPlayable,
  movablePieceIds,
} from '@/services/games/dameRules';

/**
 * The child's side, which is the bottom one and moves first. The rules module
 * states the same convention: `0` is white and sits on rows 5 to 7.
 */
const HUMAN: PlayerId = 0;

/** How much of a cell a disc covers, inside the cell's own press box. */
const PIECE_FILL = 0.6;

/** How much of a cell its drawn square covers, so the board reads as squares. */
const SQUARE_FILL = 0.92;

/** The squares a piece can stand on, light, so the near-black disc reads. */
const SQUARE_LIGHT = '#E8E2D6';

/** The squares no piece ever reaches. */
const SQUARE_DARK = '#2A3440';

/**
 * The green every mark on the board is drawn in: the destination dot, the
 * capture ring and the picked-up border. `#81C784` was 1.56:1 against the
 * light square, under the 3:1 a graphical object needs; this is 6.10:1.
 * `ACCENTS.dame` stays as the screen's text accent, where the background is the
 * dark gradient and the light green is the readable one.
 */
const BOARD_MARK = '#1B5E20';

/**
 * The outline behind the near-white disc, which has no contrast on its own.
 * At alpha 0.6 it measures 5.5:1 against the square. The plan's fallback of
 * darkening the square to `#D8CFBB` is a dead end: the white disc is 1.25:1 on
 * it, worse than on `#E8E2D6`.
 */
const WHITE_DISC_OUTLINE = 'rgba(0,0,0,0.6)';

/** The crown badge's fill, the one gold in the games. */
const CROWN_FILL = '#F2C14E';

/**
 * The crown's stroke, because the bare gold is 1.36:1 on the child's own white
 * disc. `#2A3440` is 10.19:1 there, so a crowned Dame reads as a Dame on both
 * sides.
 */
const CROWN_STROKE = '#2A3440';

/**
 * The ring around a piece that cannot move right now. It is dashed and dark
 * rather than a low-opacity disc: the disc is near-white on a light square, so
 * dimming it measured 1.02:1 and nothing was visible.
 */
const FROZEN_RING = '#2A3440';

/** A piece that cannot move right now, dimmed but still pressable. */
const FROZEN_OPACITY = 0.55;

/** One square of the drawn grid, fixed for the life of the module. */
const SQUARES = (() => {
  const squares: { key: string; row: number; col: number; light: boolean }[] =
    [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      squares.push({
        key: `${row}-${col}`,
        row,
        col,
        light: isPlayable(row, col),
      });
    }
  }
  return squares;
})();

/** The five fragments the screen has already translated. */
export type DameBoardLabels = {
  /** One spoken name per side, indexed by `owner`. */
  owners: readonly [string, string];
  /** Appended to a promoted piece's name. */
  crowned: string;
  /** Appended to a piece that has no legal move right now. */
  frozen: string;
  /** The word on a quiet destination. */
  moveHere: string;
  /** The word on a capture landing square. */
  takeHere: string;
};

type DameBoardProps = {
  state: DameState;
  /** The id of the piece the child picked up, or `null`. */
  selected: number | null;
  /** The legal moves of that piece, which are the marks to draw. */
  destinations: readonly Move[];
  labels: DameBoardLabels;
  /**
   * The vertical space the screen around this board spends on everything that
   * is not the board.
   */
  chrome: number;
  onPiecePress: (pieceId: number) => void;
  onDestinationPress: (move: Move) => void;
};

/** The middle of one square, in board pixels. */
function centreOf(row: number, col: number, cell: number) {
  return { x: (col + 0.5) * cell, y: (row + 0.5) * cell };
}

/** `e3` for row 5 column 4: files a to h, ranks 1 to 8 from the child's side. */
function squareName(row: number, col: number): string {
  return `${String.fromCharCode(97 + col)}${BOARD_SIZE - row}`;
}

/**
 * A three-pointed crown in the top right of a cell, as SVG `points`. It is our
 * own drawing, so the two vendored Twemoji files stay byte-identical.
 */
function crownPoints(row: number, col: number, cell: number): string {
  const left = col * cell + cell * 0.68;
  const top = row * cell + cell * 0.03;
  const width = cell * 0.3;
  const height = cell * 0.26;
  const points: [number, number][] = [
    [0, height],
    [0, height * 0.42],
    [width * 0.22, height * 0.66],
    [width * 0.5, 0],
    [width * 0.78, height * 0.66],
    [width, height * 0.42],
    [width, height],
  ];
  return points.map(([x, y]) => `${left + x},${top + y}`).join(' ');
}

/** What a press on one square does, and what it says. */
type Target = {
  row: number;
  col: number;
  label: string;
  /** Set when this square holds the piece the child picked up. */
  selected: boolean;
  onPress: () => void;
};

/**
 * The 8 by 8 board: the squares, the discs, the crown, and one pressable per
 * square a child can act on.
 *
 * The press box is the whole cell and there is no `hitSlop`, so adjacent
 * targets share an edge instead of overlapping: on the old 11 by 11 board an
 * 8 px slop reached about 15 px into its neighbours. Nothing here is a
 * `disabled` control either, because a control that swallows the tap is what
 * the last review rejected: a piece that cannot move is dimmed, carries a
 * dashed ring and still answers a press, and the screen raises the hint line.
 * The component holds no strings of its own; every label is a fragment the
 * screen has translated.
 */
export function DameBoard({
  state,
  selected,
  destinations,
  labels,
  chrome,
  onPiecePress,
  onDestinationPress,
}: DameBoardProps) {
  const { width, height } = useWindowDimensions();
  const side = boardSideFor(width, height, chrome);
  const cell = side / BOARD_SIZE;
  const inset = (cell * (1 - SQUARE_FILL)) / 2;
  const inner = cell * SQUARE_FILL;
  const disc = cell * PIECE_FILL;
  const outline = disc / 2 + 0.5;
  const frozenRadius = disc / 2 + Math.max(3, cell * 0.08);
  const frozenDash = [Math.max(3, cell * 0.1), Math.max(2, cell * 0.07)];
  const dotRadius = cell * 0.11;
  const ringRadius = cell * 0.34;
  const ringStroke = Math.max(2, cell * 0.06);

  const movable = new Set(movablePieceIds(state));
  const humanTurn = state.turn === HUMAN && state.winner === null;
  const picked = state.pieces.find((piece) => piece.id === selected);

  // `movablePieceIds` is the side to move's list, so a frozen mark is only
  // honest while the child holds the turn: read on the bot's turn, the same
  // expression marked all twelve of the child's pieces and said "not your
  // turn" instead of "cannot move". The finished position is excluded too, or
  // every one of the loser's pieces would be ringed at once.
  const frozenPieces = humanTurn
    ? state.pieces.filter(
        (piece) => piece.owner === HUMAN && !movable.has(piece.id),
      )
    : [];

  /** The name a reader hears for one piece. */
  const pieceLabel = (piece: Piece): string => {
    const parts = [
      labels.owners[piece.owner],
      squareName(piece.row, piece.col),
    ];
    if (piece.dame) {
      parts.push(labels.crowned);
    }
    if (piece.owner === HUMAN && !movable.has(piece.id)) {
      parts.push(labels.frozen);
    }
    return parts.join(' ');
  };

  // Who can be pressed: on the child's turn, every one of the child's pieces
  // until one is picked up and that piece plus its destinations afterwards.
  // On the bot's turn nothing is pressable at all, so the tab order never
  // wanders into the other side.
  const targets: Target[] = [];
  if (humanTurn && picked === undefined) {
    for (const piece of state.pieces) {
      if (piece.owner !== HUMAN) {
        continue;
      }
      targets.push({
        row: piece.row,
        col: piece.col,
        label: pieceLabel(piece),
        selected: false,
        onPress: () => onPiecePress(piece.id),
      });
    }
  } else if (humanTurn && picked !== undefined) {
    targets.push({
      row: picked.row,
      col: picked.col,
      label: pieceLabel(picked),
      selected: true,
      onPress: () => onPiecePress(picked.id),
    });
    for (const move of destinations) {
      const word = move.captures.length > 0 ? labels.takeHere : labels.moveHere;
      targets.push({
        row: move.to.row,
        col: move.to.col,
        label: `${word} ${squareName(move.to.row, move.to.col)}`,
        selected: false,
        onPress: () => onDestinationPress(move),
      });
    }
  }

  return (
    <View
      style={[styles.board, { width: side, height: side }]}
      testID="dame-board"
    >
      <Svg width={side} height={side} style={styles.layer} pointerEvents="none">
        {SQUARES.map((square) => (
          <Rect
            key={square.key}
            x={square.col * cell + inset}
            y={square.row * cell + inset}
            width={inner}
            height={inner}
            rx={4}
            fill={square.light ? SQUARE_LIGHT : SQUARE_DARK}
          />
        ))}
      </Svg>

      {/* Under the discs: the picked-up border, the destinations, the outline
          that gives the near-white disc its edge on a light square. */}
      <Svg width={side} height={side} style={styles.layer} pointerEvents="none">
        {picked !== undefined ? (
          <Rect
            x={picked.col * cell + inset + 1}
            y={picked.row * cell + inset + 1}
            width={inner - 2}
            height={inner - 2}
            rx={3}
            fill="none"
            stroke={BOARD_MARK}
            strokeWidth={2}
          />
        ) : null}
        {destinations.map((move) => {
          const centre = centreOf(move.to.row, move.to.col, cell);
          return move.captures.length > 0 ? (
            <Circle
              key={`${move.to.row}-${move.to.col}`}
              cx={centre.x}
              cy={centre.y}
              r={ringRadius}
              fill="none"
              stroke={BOARD_MARK}
              strokeWidth={ringStroke}
            />
          ) : (
            <Circle
              key={`${move.to.row}-${move.to.col}`}
              cx={centre.x}
              cy={centre.y}
              r={dotRadius}
              fill={BOARD_MARK}
            />
          );
        })}
        {state.pieces
          .filter((piece) => piece.owner === HUMAN)
          .map((piece) => {
            const centre = centreOf(piece.row, piece.col, cell);
            return (
              <Circle
                key={`outline-${piece.id}`}
                cx={centre.x}
                cy={centre.y}
                r={outline}
                fill="none"
                stroke={WHITE_DISC_OUTLINE}
                strokeWidth={2}
              />
            );
          })}
      </Svg>

      {/* Under the discs too: the dashed ring around a piece that cannot move.
          The disc itself is only dimmed, which on a near-white disc over a
          light square measured 1.02:1, so the ring is the mark that carries. */}
      <Svg width={side} height={side} style={styles.layer} pointerEvents="none">
        {frozenPieces.map((piece) => {
          const centre = centreOf(piece.row, piece.col, cell);
          return (
            <Circle
              key={`frozen-${piece.id}`}
              cx={centre.x}
              cy={centre.y}
              r={frozenRadius}
              fill="none"
              stroke={FROZEN_RING}
              strokeWidth={2}
              strokeDasharray={frozenDash}
            />
          );
        })}
      </Svg>

      {/* The unmodified Twemoji discs, as their own components. */}
      {state.pieces.map((piece) => {
        const centre = centreOf(piece.row, piece.col, cell);
        const Disc = piece.owner === HUMAN ? WhiteDisc : BlackDisc;
        const frozen = frozenPieces.includes(piece);
        return (
          <View
            key={piece.id}
            pointerEvents="none"
            style={[
              styles.disc,
              {
                left: centre.x - disc / 2,
                top: centre.y - disc / 2,
                width: disc,
                height: disc,
                opacity: frozen ? FROZEN_OPACITY : 1,
              },
            ]}
          >
            <Disc width={disc} height={disc} />
          </View>
        );
      })}

      {/* Over the discs: the crown badge, which must not be swallowed by one. */}
      <Svg width={side} height={side} style={styles.layer} pointerEvents="none">
        {state.pieces
          .filter((piece) => piece.dame)
          .map((piece) => (
            <Polygon
              key={`crown-${piece.id}`}
              points={crownPoints(piece.row, piece.col, cell)}
              fill={CROWN_FILL}
              stroke={CROWN_STROKE}
              strokeWidth={1}
            />
          ))}
      </Svg>

      {targets.map((target) => (
        <Pressable
          key={`${target.row}-${target.col}`}
          style={[
            styles.cell,
            {
              left: target.col * cell,
              top: target.row * cell,
              width: cell,
              height: cell,
            },
          ]}
          onPress={target.onPress}
          accessibilityRole="button"
          accessibilityLabel={target.label}
          aria-selected={target.selected}
          testID={`dame-cell-${target.row}-${target.col}`}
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
  layer: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  disc: {
    position: 'absolute',
  },
  cell: {
    position: 'absolute',
  },
});

export default DameBoard;
