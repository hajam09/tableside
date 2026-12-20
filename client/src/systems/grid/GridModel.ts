import { buildCellStates } from '../../data/layouts';
import { GameEvents } from '../../constants/events';
import { eventBus } from '../EventBus';
import { CellState } from '../../types/grid';
import { PlacementFailureReason } from '../../types/grid';
import type {
  CellData,
  Footprint,
  GridBounds,
  GridObjectInfo,
  Orientation,
  PlacementResult,
} from '../../types/grid';
import type { GridPosition } from '../../types';
import type { GridLayout } from '../../data/layouts';

type InternalCell = CellData;

/** Pure grid rules and occupancy model. Cell arrays use cells[row][col]. */
export class GridModel {
  private readonly cells: InternalCell[][];
  private readonly objects = new Map<string, GridObjectInfo>();

  constructor(private readonly layout: GridLayout) {
    this.cells = buildCellStates(layout).map((row) =>
      row.map((state) => ({ state, occupantId: null, blocksMovement: false })),
    );
  }

  /** Returns the cell at a position, or null when the position is outside the layout. */
  getCell(pos: GridPosition): Readonly<CellData> | null {
    return this.isInBounds(pos) ? this.cells[pos.row][pos.col] : null;
  }

  /** Returns every grid position covered by a footprint in row-major order. */
  getFootprintCells(
    origin: GridPosition,
    footprint: Footprint,
    orientation: Orientation,
  ): GridPosition[] {
    const cols = orientation === 1 ? footprint.rows : footprint.cols;
    const rows = orientation === 1 ? footprint.cols : footprint.rows;
    const positions: GridPosition[] = [];
    for (let row = origin.row; row < origin.row + rows; row += 1) {
      for (let col = origin.col; col < origin.col + cols; col += 1) {
        positions.push({ col, row });
      }
    }
    return positions;
  }

  /** Checks whether every footprint cell is available, optionally ignoring one object's occupancy. */
  canPlace(
    origin: GridPosition,
    footprint: Footprint,
    orientation: Orientation,
    ignoreId?: string,
  ): PlacementResult {
    if (!isValidFootprint(footprint)) {
      return { success: false, reason: PlacementFailureReason.OUT_OF_BOUNDS };
    }
    const positions = this.getFootprintCells(origin, footprint, orientation);
    if (positions.some((pos) => !this.isInBounds(pos))) {
      return { success: false, reason: PlacementFailureReason.OUT_OF_BOUNDS };
    }
    for (const pos of positions) {
      const cell = this.getCell(pos);
      if (!cell) continue;
      if (cell.state === CellState.LOCKED) {
        return { success: false, reason: PlacementFailureReason.CELL_LOCKED };
      }
      if (cell.state === CellState.VOID) {
        return { success: false, reason: PlacementFailureReason.CELL_VOID };
      }
      if (cell.occupantId !== null && cell.occupantId !== ignoreId) {
        return { success: false, reason: PlacementFailureReason.CELL_OCCUPIED };
      }
    }
    return { success: true };
  }

  /** Places an object atomically, leaving the grid unchanged when placement fails. */
  place(info: GridObjectInfo): PlacementResult {
    if (this.objects.has(info.id)) {
      return { success: false, reason: PlacementFailureReason.CELL_OCCUPIED };
    }
    const result = this.canPlace(info.origin, info.footprint, info.orientation);
    if (!result.success) {
      return result;
    }

    const object = cloneObject(info);
    const positions = this.getFootprintCells(object.origin, object.footprint, object.orientation);
    this.objects.set(object.id, object);
    for (const pos of positions) {
      this.cells[pos.row][pos.col] = {
        ...this.cells[pos.row][pos.col],
        occupantId: object.id,
        blocksMovement: object.blocksMovement,
      };
    }
    eventBus.emit(GameEvents.GRID_OBJECT_PLACED, {
      id: object.id,
      object: cloneObject(object),
      positions: clonePositions(positions),
    });
    return { success: true };
  }

  /** Removes an object and clears all of its occupied cells. */
  remove(id: string): boolean {
    const object = this.objects.get(id);
    if (!object) {
      return false;
    }
    const positions = this.getFootprintCells(object.origin, object.footprint, object.orientation);
    this.objects.delete(id);
    for (const pos of positions) {
      this.cells[pos.row][pos.col] = {
        ...this.cells[pos.row][pos.col],
        occupantId: null,
        blocksMovement: false,
      };
    }
    eventBus.emit(GameEvents.GRID_OBJECT_REMOVED, {
      id,
      origin: { ...object.origin },
      positions: clonePositions(positions),
    });
    return true;
  }

  /** Moves an object atomically, preserving its old placement if the target is invalid. */
  move(id: string, newOrigin: GridPosition, newOrientation?: Orientation): PlacementResult {
    const object = this.objects.get(id);
    if (!object) {
      return { success: false, reason: PlacementFailureReason.UNKNOWN_OBJECT };
    }
    const orientation = newOrientation ?? object.orientation;
    if (
      object.origin.col === newOrigin.col &&
      object.origin.row === newOrigin.row &&
      object.orientation === orientation
    ) {
      return { success: true };
    }
    const result = this.canPlace(newOrigin, object.footprint, orientation, id);
    if (!result.success) {
      return result;
    }

    const from = { ...object.origin };
    const oldPositions = this.getFootprintCells(object.origin, object.footprint, object.orientation);
    const movedObject = {
      ...object,
      origin: { ...newOrigin },
      orientation,
    };
    const positions = this.getFootprintCells(
      movedObject.origin,
      movedObject.footprint,
      movedObject.orientation,
    );
    for (const pos of oldPositions) {
      this.cells[pos.row][pos.col] = {
        ...this.cells[pos.row][pos.col],
        occupantId: null,
        blocksMovement: false,
      };
    }
    this.objects.set(id, movedObject);
    for (const pos of positions) {
      this.cells[pos.row][pos.col] = {
        ...this.cells[pos.row][pos.col],
        occupantId: id,
        blocksMovement: movedObject.blocksMovement,
      };
    }
    eventBus.emit(GameEvents.GRID_OBJECT_MOVED, {
      id,
      from,
      to: { ...newOrigin },
      previousOrientation: object.orientation,
      orientation,
      positions: clonePositions(positions),
    });
    return { success: true };
  }

  /** Returns immutable information for an object, if it is registered. */
  getObject(id: string): Readonly<GridObjectInfo> | undefined {
    return this.objects.get(id);
  }

  /** Returns the occupying object id, or null for an empty or out-of-bounds cell. */
  getOccupant(pos: GridPosition): string | null {
    return this.getCell(pos)?.occupantId ?? null;
  }

  /** Returns an immutable snapshot of all registered grid objects. */
  getAllObjects(): ReadonlyArray<GridObjectInfo> {
    return [...this.objects.values()];
  }

  /** Reports whether a cell is open and has no movement-blocking occupant. */
  isWalkable(pos: GridPosition): boolean {
    const cell = this.getCell(pos);
    return cell !== null && cell.state === CellState.OPEN && !cell.blocksMovement;
  }

  /** Returns walkable adjacent cells; diagonal movement cannot cut blocked corners. */
  getNeighbors(pos: GridPosition, diagonal = false): GridPosition[] {
    const offsets = diagonal
      ? [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]
      : [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];
    const neighbors: GridPosition[] = [];
    for (const [colOffset, rowOffset] of offsets) {
      const neighbor = { col: pos.col + colOffset, row: pos.row + rowOffset };
      if (!this.isWalkable(neighbor)) {
        continue;
      }
      if (colOffset !== 0 && rowOffset !== 0) {
        const horizontal = { col: neighbor.col, row: pos.row };
        const vertical = { col: pos.col, row: neighbor.row };
        if (!this.isWalkable(horizontal) || !this.isWalkable(vertical)) {
          continue;
        }
      }
      neighbors.push(neighbor);
    }
    return neighbors;
  }

  /** Opens all locked cells inside inclusive bounds and emits the changed positions. */
  unlockArea(bounds: GridBounds): void {
    const positions: GridPosition[] = [];
    for (let row = bounds.minRow; row <= bounds.maxRow; row += 1) {
      for (let col = bounds.minCol; col <= bounds.maxCol; col += 1) {
        const pos = { col, row };
        const cell = this.getCell(pos);
        if (cell?.state === CellState.LOCKED) {
          this.cells[row][col] = { ...cell, state: CellState.OPEN };
          positions.push(pos);
        }
      }
    }
    if (positions.length > 0) {
      eventBus.emit(GameEvents.GRID_AREA_UNLOCKED, {
        bounds: { ...bounds },
        positions: clonePositions(positions),
      });
    }
  }

  /** Returns the covered cell with the greatest col + row for isometric depth sorting. */
  getFrontCell(
    origin: GridPosition,
    footprint: Footprint,
    orientation: Orientation,
  ): GridPosition {
    return this.getFootprintCells(origin, footprint, orientation).reduce((front, pos) =>
      pos.col + pos.row > front.col + front.row ? pos : front,
    );
  }

  /** Clears all objects and occupancy while preserving cell states. */
  clear(): void {
    for (const id of [...this.objects.keys()]) {
      this.remove(id);
    }
  }

  private isInBounds(pos: GridPosition): boolean {
    return pos.col >= 0 && pos.col < this.layout.cols && pos.row >= 0 && pos.row < this.layout.rows;
  }
}

function isValidFootprint(footprint: Footprint): boolean {
  return (
    Number.isInteger(footprint.cols) &&
    Number.isInteger(footprint.rows) &&
    footprint.cols >= 1 &&
    footprint.rows >= 1
  );
}

function cloneObject(info: GridObjectInfo): GridObjectInfo {
  return {
    ...info,
    origin: { ...info.origin },
    footprint: { ...info.footprint },
  };
}

function clonePositions(positions: GridPosition[]): GridPosition[] {
  return positions.map((pos) => ({ ...pos }));
}
