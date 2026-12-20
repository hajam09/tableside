import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameEvents } from '../../constants/events';
import { eventBus } from '../EventBus';
import type { GridLayout } from '../../data/layouts';
import { CellState, PlacementFailureReason } from '../../types/grid';
import type { GridBounds, GridObjectInfo } from '../../types/grid';
import { GridModel } from './GridModel';
import { getObjectDef } from '../../data/objects';

const objectInfo = (
  id: string,
  origin: { col: number; row: number },
  cols = 1,
  rows = 1,
  blocksMovement = true,
): GridObjectInfo => ({
  id,
  origin,
  footprint: { cols, rows },
  orientation: 0,
  blocksMovement,
});

function createLayout(
  cols = 4,
  rows = 4,
  unlockedBounds: GridBounds = { minCol: 0, maxCol: cols - 1, minRow: 0, maxRow: rows - 1 },
): GridLayout {
  return { cols, rows, unlockedBounds };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GridModel', () => {
  it('returns footprint cells for 1x1, 2x1, 2x2, and rotated footprints', () => {
    const model = new GridModel(createLayout());
    const origin = { col: 1, row: 1 };

    expect(model.getFootprintCells(origin, { cols: 1, rows: 1 }, 0)).toEqual([
      { col: 1, row: 1 },
    ]);
    expect(model.getFootprintCells(origin, { cols: 2, rows: 1 }, 0)).toEqual([
      { col: 1, row: 1 },
      { col: 2, row: 1 },
    ]);
    expect(model.getFootprintCells(origin, { cols: 2, rows: 2 }, 0)).toEqual([
      { col: 1, row: 1 },
      { col: 2, row: 1 },
      { col: 1, row: 2 },
      { col: 2, row: 2 },
    ]);
    expect(model.getFootprintCells(origin, { cols: 2, rows: 1 }, 1)).toEqual([
      { col: 1, row: 1 },
      { col: 1, row: 2 },
    ]);
  });

  it('checks bounds, locked cells, occupancy, partial overlap, and ignoreId', () => {
    const model = new GridModel(
      createLayout(4, 4, { minCol: 1, maxCol: 2, minRow: 1, maxRow: 2 }),
    );
    expect(model.canPlace({ col: 3, row: 2 }, { cols: 2, rows: 1 }, 0)).toEqual({
      success: false,
      reason: PlacementFailureReason.OUT_OF_BOUNDS,
    });
    expect(model.canPlace({ col: 0, row: 1 }, { cols: 1, rows: 1 }, 0)).toEqual({
      success: false,
      reason: PlacementFailureReason.CELL_LOCKED,
    });

    expect(model.place(objectInfo('table', { col: 1, row: 1 }, 2))).toEqual({ success: true });
    expect(model.canPlace({ col: 2, row: 1 }, { cols: 1, rows: 1 }, 0)).toEqual({
      success: false,
      reason: PlacementFailureReason.CELL_OCCUPIED,
    });
    expect(model.canPlace({ col: 1, row: 1 }, { cols: 2, rows: 1 }, 0, 'table')).toEqual({
      success: true,
    });

    const voidModel = new GridModel({
      ...createLayout(),
      voidCells: [{ col: 0, row: 0 }],
    });
    expect(voidModel.getCell({ col: 0, row: 0 })?.state).toBe(CellState.VOID);
    expect(voidModel.canPlace({ col: 0, row: 0 }, { cols: 1, rows: 1 }, 0)).toEqual({
      success: false,
      reason: PlacementFailureReason.CELL_VOID,
    });
  });

  it('keeps failed placement atomic and removes every cell occupied by an object', () => {
    const model = new GridModel(
      createLayout(3, 2, { minCol: 0, maxCol: 0, minRow: 0, maxRow: 0 }),
    );
    const result = model.place(objectInfo('partial', { col: 0, row: 0 }, 2));
    expect(result).toEqual({ success: false, reason: PlacementFailureReason.CELL_LOCKED });
    expect(model.getOccupant({ col: 0, row: 0 })).toBeNull();

    const openModel = new GridModel(createLayout());
    openModel.place(objectInfo('wide', { col: 1, row: 1 }, 2));
    expect(openModel.getOccupant({ col: 2, row: 1 })).toBe('wide');
    expect(openModel.remove('wide')).toBe(true);
    expect(openModel.getOccupant({ col: 1, row: 1 })).toBeNull();
    expect(openModel.getOccupant({ col: 2, row: 1 })).toBeNull();
  });

  it('moves objects and leaves their old cells unchanged when a move fails', () => {
    const model = new GridModel(createLayout());
    model.place(objectInfo('blocker', { col: 3, row: 3 }));
    model.place(objectInfo('mover', { col: 0, row: 0 }, 2));

    expect(model.move('mover', { col: 1, row: 0 }, 1)).toEqual({ success: true });
    expect(model.getOccupant({ col: 1, row: 0 })).toBe('mover');
    expect(model.getOccupant({ col: 1, row: 1 })).toBe('mover');
    expect(model.move('mover', { col: 3, row: 2 })).toEqual({
      success: false,
      reason: PlacementFailureReason.CELL_OCCUPIED,
    });
    expect(model.getObject('mover')?.origin).toEqual({ col: 1, row: 0 });
    expect(model.getOccupant({ col: 1, row: 0 })).toBe('mover');
    expect(model.move('missing', { col: 0, row: 0 })).toEqual({
      success: false,
      reason: PlacementFailureReason.UNKNOWN_OBJECT,
    });
  });

  it('distinguishes blocking and non-blocking objects and prevents diagonal corner cutting', () => {
    const model = new GridModel(
      createLayout(3, 3, { minCol: 0, maxCol: 2, minRow: 0, maxRow: 2 }),
    );
    model.place(objectInfo('decor', { col: 2, row: 1 }, 1, 1, false));
    expect(model.isWalkable({ col: 2, row: 1 })).toBe(true);
    model.remove('decor');
    model.place(objectInfo('wall', { col: 2, row: 1 }));
    expect(model.isWalkable({ col: 2, row: 1 })).toBe(false);
    expect(model.getNeighbors({ col: 1, row: 1 }, true)).not.toContainEqual({
      col: 2,
      row: 2,
    });
    expect(model.getNeighbors({ col: 1, row: 1 }, false)).not.toContainEqual({
      col: 2,
      row: 1,
    });
  });

  it('unlocks only locked cells and emits an area-unlocked event', () => {
    const model = new GridModel(
      createLayout(3, 3, { minCol: 1, maxCol: 1, minRow: 1, maxRow: 1 }),
    );
    const listener = vi.fn();
    eventBus.on(GameEvents.GRID_AREA_UNLOCKED, listener);

    const bounds = { minCol: 0, maxCol: 2, minRow: 0, maxRow: 2 };
    model.unlockArea(bounds);

    expect(model.getCell({ col: 0, row: 0 })?.state).toBe(CellState.OPEN);
    expect(model.getCell({ col: 1, row: 1 })?.state).toBe(CellState.OPEN);
    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.calls[0][0]).toMatchObject({ bounds });
    eventBus.off(GameEvents.GRID_AREA_UNLOCKED, listener);
  });

  it('returns the farthest isometric cell for multi-tile depth sorting', () => {
    const model = new GridModel(createLayout());
    expect(model.getFrontCell({ col: 1, row: 1 }, { cols: 2, rows: 2 }, 0)).toEqual({
      col: 2,
      row: 2,
    });
  });

  it('places a fountain only in an entirely free, unlocked 2x2 footprint', () => {
    const model = new GridModel(
      createLayout(6, 6, { minCol: 2, maxCol: 5, minRow: 2, maxRow: 5 }),
    );
    const fountain = getObjectDef('fountain');
    expect(model.canPlace({ col: 3, row: 3 }, fountain.footprint, 0)).toEqual({ success: true });
    expect(
      model.place({
        id: 'existing',
        origin: { col: 3, row: 3 },
        footprint: { cols: 1, rows: 1 },
        orientation: 0,
        blocksMovement: true,
      }),
    ).toEqual({ success: true });
    expect(model.canPlace({ col: 3, row: 3 }, fountain.footprint, 0)).toEqual({
      success: false,
      reason: PlacementFailureReason.CELL_OCCUPIED,
    });
    expect(model.canPlace({ col: 1, row: 3 }, fountain.footprint, 0)).toEqual({
      success: false,
      reason: PlacementFailureReason.CELL_LOCKED,
    });
    expect(
      model.place({
        id: 'open-fountain',
        origin: { col: 4, row: 4 },
        footprint: fountain.footprint,
        orientation: 0,
        blocksMovement: fountain.blocksMovement,
      }),
    ).toEqual({ success: true });
  });
});
