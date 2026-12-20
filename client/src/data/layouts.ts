import { GRID_COLS, GRID_ROWS } from '../constants/gameConstants';
import { CellState } from '../types/grid';
import type { GridPosition } from '../types';
import type { GridBounds } from '../types/grid';

export interface GridLayout {
  cols: number;
  rows: number;
  unlockedBounds: GridBounds;
  voidCells?: readonly GridPosition[];
}

export const STARTING_LAYOUT: GridLayout = {
  cols: GRID_COLS,
  rows: GRID_ROWS,
  unlockedBounds: {
    minCol: 2,
    maxCol: 9,
    minRow: 2,
    maxRow: 9,
  },
};

/** Builds row-major cell states, with only cells inside the unlocked bounds opened. */
export function buildCellStates(layout: GridLayout): CellState[][] {
  const voidCells = new Set(layout.voidCells?.map((pos) => `${pos.col},${pos.row}`) ?? []);
  return Array.from({ length: layout.rows }, (_, row) =>
    Array.from({ length: layout.cols }, (_, col) => {
      if (voidCells.has(`${col},${row}`)) {
        return CellState.VOID;
      }
      return isInsideBounds({ col, row }, layout.unlockedBounds)
        ? CellState.OPEN
        : CellState.LOCKED;
    }),
  );
}

function isInsideBounds(pos: GridPosition, bounds: GridBounds): boolean {
  return (
    pos.col >= bounds.minCol &&
    pos.col <= bounds.maxCol &&
    pos.row >= bounds.minRow &&
    pos.row <= bounds.maxRow
  );
}
