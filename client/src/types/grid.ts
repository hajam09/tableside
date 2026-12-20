import type { GridPosition } from './index';

export interface Footprint {
  cols: number;
  rows: number;
}

export type Orientation = 0 | 1;

export enum CellState {
  OPEN = 'OPEN',
  LOCKED = 'LOCKED',
  VOID = 'VOID',
}

export interface CellData {
  state: CellState;
  occupantId: string | null;
  blocksMovement: boolean;
}

export interface GridObjectInfo {
  id: string;
  origin: GridPosition;
  footprint: Footprint;
  orientation: Orientation;
  blocksMovement: boolean;
}

export enum PlacementFailureReason {
  OUT_OF_BOUNDS = 'OUT_OF_BOUNDS',
  CELL_LOCKED = 'CELL_LOCKED',
  CELL_VOID = 'CELL_VOID',
  CELL_OCCUPIED = 'CELL_OCCUPIED',
  UNKNOWN_OBJECT = 'UNKNOWN_OBJECT',
}

export type PlacementResult =
  | { success: true }
  | { success: false; reason: PlacementFailureReason };

export interface GridBounds {
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
}
