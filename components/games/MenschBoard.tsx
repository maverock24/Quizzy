import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';

import { GOLD, boardSideFor } from '@/components/games/theme';
import {
  HOME_CELLS,
  HOME_ENTRY,
  MENSCH_GRID,
  PIECES_PER_SEAT,
  RING_CELLS,
  ringIndexFor,
} from '@/services/games/menschRules';
import type {
  MenschCell,
  MenschMove,
  MenschPiece,
  MenschSeat,
  MenschState,
} from '@/services/games/menschRules';

/** The board's own dark, under the ring, the arms and the yards. */
const BOARD_DARK = '#2A3440';

/** The 40 ring cells, cream so a dark piece stroke reads on every one. */
const RING_FILL = '#E8E2D6';

/** A yard block: dark, so a gold ring marks the pieces a six can bring out. */
const YARD_FILL = '#1B2430';

/**
 * The four seats, in turn order. Local constants like the dame board's
 * squares: the hub's accent is for the screen's text and is not reused here.
 */
const SEAT_COLOURS: readonly [string, string, string, string] = [
  '#4A90D9',
  '#D9534F',
  '#E0A93B',
  '#5BA85B',
];

/** The outline that gives a piece its edge on a cream or a coloured cell. */
const PIECE_STROKE = '#1B2430';

/** The darker edge of a piece that can move right now. */
const LIT_STROKE = '#1B5E20';

/** The destination dot: 6.10:1 on the cream ring cell, like the dame mark. */
const BOARD_MARK = '#1B5E20';

/**
 * Where a seat's yard block starts on the 11 x 11 grid, in board cells. The
 * ring and the home arms belong to `menschRules`; the yard is drawn by this
 * component only, in the free 3 x 3 of each quadrant.
 */
const YARD_ORIGIN: readonly MenschCell[] = [
  { row: 2, col: 2 },
  { row: 2, col: 6 },
  { row: 6, col: 6 },
  { row: 6, col: 2 },
];

/** The four slots of a yard, as offsets from its origin. */
const YARD_SPREAD: readonly MenschCell[] = [
  { row: 0, col: 0 },
  { row: 0, col: 2 },
  { row: 2, col: 0 },
  { row: 2, col: 2 },
];

/** The four quarters of a cell pieces share, in cell fractions. */
const STACK_QUADRANTS: readonly MenschCell[] = [
  { row: -0.16, col: -0.16 },
  { row: -0.16, col: 0.16 },
  { row: 0.16, col: -0.16 },
  { row: 0.16, col: 0.16 },
];

/** The three fragments the screen has already translated. */
export type MenschBoardLabels = {
  /** One spoken name per seat, indexed by `seat`. */
  seats: readonly [string, string, string, string];
  /** The spoken name of the n-th piece, 1-based. */
  piece: (n: number) => string;
  /** The word on a destination dot. */
  moveHere: string;
};

type MenschBoardProps = {
  state: MenschState;
  /** The pieces of the seat to move that have a legal move, lit gold. */
  movablePieceIds: readonly number[];
  /** The legal moves of the human this turn, which are the marks to draw. */
  destinations: readonly MenschMove[];
  labels: MenschBoardLabels;
  /**
   * The vertical space the screen around this board spends on everything that
   * is not the board.
   */
  chrome: number;
  testID?: string;
  onPiecePress: (pieceId: number) => void;
  onDestinationPress: (move: MenschMove) => void;
};

/** `A1` for row 0 column 0: a language-neutral name for one board cell. */
function squareName(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

/** The middle of one cell, in board pixels. */
function centreOf(row: number, col: number, unit: number) {
  return { x: (col + 0.5) * unit, y: (row + 0.5) * unit };
}

/** The cell a position relative to a seat's start stands on. */
function cellOfPosition(seat: MenschSeat, pos: number): MenschCell {
  if (pos < HOME_ENTRY) {
    return RING_CELLS[ringIndexFor(seat, pos)];
  }
  return HOME_CELLS[seat][pos - HOME_ENTRY];
}

/** The cell a piece stands on: its yard slot, a ring cell or a home cell. */
function cellOfPiece(piece: MenschPiece): MenschCell {
  if (piece.pos < 0) {
    const origin = YARD_ORIGIN[piece.seat];
    const spread = YARD_SPREAD[piece.id % PIECES_PER_SEAT];
    return { row: origin.row + spread.row, col: origin.col + spread.col };
  }
  return cellOfPosition(piece.seat, piece.pos);
}

/** The offset of one piece among the pieces sharing its cell, in unit shares. */
function stackOffset(total: number, slot: number): { x: number; y: number } {
  if (total <= 1) {
    return { x: 0, y: 0 };
  }
  const quadrant = STACK_QUADRANTS[slot % STACK_QUADRANTS.length];
  return { x: quadrant.col, y: quadrant.row };
}

/**
 * The drawn cross board for Mensch ärgere dich nicht: the 40-cell ring, the
 * four coloured home arms and yards, the sixteen pieces as circles and the
 * destination dots, all from the pure geometry in `menschRules`. Every ring
 * cell carries its index as a `testID`, every piece its own id and a spoken
 * name, and each destination dot a pressable with its move label.
 *
 * The component holds no strings of its own: every label is a fragment the
 * screen has translated. Pieces and destination dots are pressables, never
 * `disabled` controls: a piece tapped with no legal move still reaches the
 * screen, which answers on the hint line instead of swallowing the press.
 */
export function MenschBoard({
  state,
  movablePieceIds,
  destinations,
  labels,
  chrome,
  testID = 'mensch-board',
  onPiecePress,
  onDestinationPress,
}: MenschBoardProps) {
  const { width, height } = useWindowDimensions();
  const side = boardSideFor(width, height, chrome);
  const unit = side / MENSCH_GRID;
  const inset = unit * 0.08;
  const inner = unit - inset * 2;
  const pieceRadius = unit * 0.34;
  const pieceStroke = Math.max(1.5, unit * 0.07);
  const litStroke = Math.max(2, unit * 0.12);
  const litGap = Math.max(2, unit * 0.08);
  const dotRadius = Math.max(2, unit * 0.15);
  const yardSide = unit * 3 - inset * 2;

  const movable = new Set(movablePieceIds);

  /** Every piece, with the cell it stands on and its drawn centre. */
  const cells = state.pieces.map(cellOfPiece);
  const totals = new Map<string, number>();
  cells.forEach((cell) => {
    const key = `${cell.row}-${cell.col}`;
    totals.set(key, (totals.get(key) ?? 0) + 1);
  });
  const seen = new Map<string, number>();
  const placed = state.pieces.map((piece, index) => {
    const cell = cells[index];
    const key = `${cell.row}-${cell.col}`;
    const slot = seen.get(key) ?? 0;
    seen.set(key, slot + 1);
    const offset = stackOffset(totals.get(key) ?? 1, slot);
    const centre = centreOf(cell.row, cell.col, unit);
    return {
      piece,
      cell,
      centre: {
        x: centre.x + offset.x * unit,
        y: centre.y + offset.y * unit,
      },
    };
  });

  /** The cell each legal move lands on, in move order. */
  const marks = destinations.flatMap((move) => {
    const piece = state.pieces.find((entry) => entry.id === move.pieceId);
    if (piece === undefined) {
      return [];
    }
    const target = piece.pos === -1 ? 0 : piece.pos + move.steps;
    const cell = cellOfPosition(piece.seat, target);
    return [
      {
        move,
        cell,
        key: `${move.pieceId}-${cell.row}-${cell.col}`,
        centre: centreOf(cell.row, cell.col, unit),
      },
    ];
  });

  /** The name a reader hears for one piece: seat, piece number and cell. */
  const pieceLabel = (piece: MenschPiece, cell: MenschCell): string =>
    [
      labels.seats[piece.seat],
      labels.piece(piece.id + 1),
      squareName(cell.row, cell.col),
    ].join(' ');

  return (
    <View style={[styles.board, { width: side, height: side }]} testID={testID}>
      {/* The board itself: its dark field, the ring, the home arms, the yards. */}
      <Svg width={side} height={side} style={styles.layer} pointerEvents="none">
        <Rect
          x={0}
          y={0}
          width={side}
          height={side}
          rx={12}
          fill={BOARD_DARK}
        />
        {RING_CELLS.map((cell, index) => (
          <Rect
            key={`ring-${index}`}
            x={cell.col * unit + inset}
            y={cell.row * unit + inset}
            width={inner}
            height={inner}
            rx={3}
            fill={RING_FILL}
          />
        ))}
        {HOME_CELLS.map((arm, seat) =>
          arm.map((cell, index) => (
            <Rect
              key={`home-${seat}-${index}`}
              x={cell.col * unit + inset}
              y={cell.row * unit + inset}
              width={inner}
              height={inner}
              rx={3}
              fill={SEAT_COLOURS[seat]}
            />
          )),
        )}
        {YARD_ORIGIN.map((origin, seat) => (
          <Rect
            key={`yard-${seat}`}
            x={origin.col * unit + inset}
            y={origin.row * unit + inset}
            width={yardSide}
            height={yardSide}
            rx={8}
            fill={YARD_FILL}
            stroke={SEAT_COLOURS[seat]}
            strokeWidth={Math.max(1, unit * 0.05)}
          />
        ))}
      </Svg>

      {/* Under the pieces: the destination dots of the legal moves. */}
      <Svg width={side} height={side} style={styles.layer} pointerEvents="none">
        {marks.map((mark) => (
          <Circle
            key={mark.key}
            cx={mark.centre.x}
            cy={mark.centre.y}
            r={dotRadius}
            fill={BOARD_MARK}
          />
        ))}
      </Svg>

      {/* The sixteen pieces, a gold ring around each one a six can bring out. */}
      <Svg width={side} height={side} style={styles.layer} pointerEvents="none">
        {placed.map(({ piece, centre }) => {
          const lit = movable.has(piece.id);
          return (
            <React.Fragment key={`piece-${piece.id}`}>
              {lit ? (
                <Circle
                  cx={centre.x}
                  cy={centre.y}
                  r={pieceRadius + pieceStroke + litGap}
                  fill="none"
                  stroke={GOLD}
                  strokeWidth={litStroke}
                />
              ) : null}
              <Circle
                cx={centre.x}
                cy={centre.y}
                r={pieceRadius}
                fill={SEAT_COLOURS[piece.seat]}
                stroke={lit ? LIT_STROKE : PIECE_STROKE}
                strokeWidth={lit ? litStroke : pieceStroke}
              />
            </React.Fragment>
          );
        })}
      </Svg>

      {/* One named box per ring cell, so the 40-cell ring is assertable. */}
      {RING_CELLS.map((cell, index) => (
        <View
          key={`ring-cell-${index}`}
          pointerEvents="none"
          style={[
            styles.box,
            {
              left: cell.col * unit,
              top: cell.row * unit,
              width: unit,
              height: unit,
            },
          ]}
          testID={`mensch-ring-${index}`}
        />
      ))}

      {/* The pieces a child can press: one box per cell a piece stands on. */}
      {placed.map(({ piece, cell }) => (
        <Pressable
          key={`piece-press-${piece.id}`}
          style={[
            styles.box,
            {
              left: cell.col * unit,
              top: cell.row * unit,
              width: unit,
              height: unit,
            },
          ]}
          onPress={() => onPiecePress(piece.id)}
          accessibilityRole="button"
          accessibilityLabel={pieceLabel(piece, cell)}
          testID={`mensch-piece-${piece.id}`}
        />
      ))}

      {/* Over the pieces: the destinations, so a stacked goal cell still takes
          the move aimed at it. */}
      {marks.map((mark) => (
        <Pressable
          key={`mark-${mark.key}`}
          style={[
            styles.box,
            {
              left: mark.cell.col * unit,
              top: mark.cell.row * unit,
              width: unit,
              height: unit,
            },
          ]}
          onPress={() => onDestinationPress(mark.move)}
          accessibilityRole="button"
          accessibilityLabel={`${labels.moveHere} ${squareName(
            mark.cell.row,
            mark.cell.col,
          )}`}
          testID={`mensch-destination-${mark.move.pieceId}`}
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
  box: {
    position: 'absolute',
  },
});

export default MenschBoard;
