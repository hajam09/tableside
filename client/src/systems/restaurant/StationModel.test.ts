import { beforeEach, describe, expect, it } from 'vitest';
import { STARTING_LAYOUT } from '../../data/layouts';
import { getObjectDef } from '../../data/objects';
import type { GridLayout } from '../../data/layouts';
import type { PlacedObjectRecord } from '../../types/gameState';
import { Direction } from '../../utils/direction';
import { GridModel } from '../grid/GridModel';
import { StationStatus } from './StationModel';
import { StationModel } from './StationModel';

describe('StationModel', () => {
  let grid: GridModel;
  let model: StationModel;

  beforeEach(() => {
    grid = new GridModel(STARTING_LAYOUT);
    model = new StationModel();
  });

  it('computes work cells using all four facing deltas and is queryable', () => {
    const records = [
      station('se', 3, 3, Direction.SE),
      station('sw', 5, 3, Direction.SW),
      station('nw', 5, 5, Direction.NW),
      station('ne', 3, 5, Direction.NE),
    ];
    records.forEach((record) => place(grid, record));

    model.rebuild(grid, records);

    expect(records.map((record) => model.getWorkCell(record.id))).toEqual([
      { col: 4, row: 3 },
      { col: 5, row: 4 },
      { col: 4, row: 5 },
      { col: 3, row: 4 },
    ]);
    expect(model.getStations()).toHaveLength(4);
    expect(model.getStation('se')?.status).toBe(StationStatus.READY);
    expect(model.getStationsByType(model.getStation('se')!.type)).toHaveLength(4);
    expect(model.getStationAtCell({ col: 3, row: 3 })?.objectId).toBe('se');
    expect(model.isUsable('se')).toBe(true);
  });

  it('blocks a station when a table or another blocking station occupies its work cell', () => {
    const stove = station('stove', 3, 3, Direction.SE);
    const table = object('table', 'table_small', 4, 3, null);
    place(grid, stove);
    place(grid, table);
    model.rebuild(grid, [stove, table]);
    expect(model.getStation(stove.id)?.status).toBe(StationStatus.BLOCKED);

    grid.remove(table.id);
    const secondStove = station('second-stove', 4, 3, Direction.SE);
    place(grid, secondStove);
    model.rebuild(grid, [stove, secondStove]);
    expect(model.getStation(stove.id)?.status).toBe(StationStatus.BLOCKED);
    expect(model.getStation(secondStove.id)?.status).toBe(StationStatus.READY);
  });

  it('becomes READY after blockers are removed or a locked work cell is unlocked', () => {
    const stove = station('stove', 3, 3, Direction.SE);
    const table = object('table', 'table_small', 4, 3, null);
    place(grid, stove);
    place(grid, table);
    model.rebuild(grid, [stove, table]);
    expect(model.getStation(stove.id)?.status).toBe(StationStatus.BLOCKED);
    grid.remove(table.id);
    model.rebuild(grid, [stove]);
    expect(model.getStation(stove.id)?.status).toBe(StationStatus.READY);

    const edgeStove = station('edge-stove', 2, 3, Direction.NW);
    place(grid, edgeStove);
    model.rebuild(grid, [stove, edgeStove]);
    expect(model.getStation(edgeStove.id)?.status).toBe(StationStatus.BLOCKED);
    grid.unlockArea({ minCol: 1, maxCol: 1, minRow: 3, maxRow: 3 });
    model.rebuild(grid, [stove, edgeStove]);
    expect(model.getStation(edgeStove.id)?.status).toBe(StationStatus.READY);
  });

  it('marks out-of-bounds work cells blocked and permits shared work cells', () => {
    const edgeLayout: GridLayout = {
      ...STARTING_LAYOUT,
      unlockedBounds: { minCol: 0, maxCol: 3, minRow: 0, maxRow: 3 },
    };
    const edgeGrid = new GridModel(edgeLayout);
    const edgeStove = station('edge', 0, 0, Direction.NE);
    place(edgeGrid, edgeStove);
    const sharedStoves = [
      station('shared-a', 2, 2, Direction.SE),
      station('shared-b', 4, 2, Direction.NW),
    ];
    sharedStoves.forEach((record) => place(grid, record));

    model.rebuild(edgeGrid, [edgeStove]);
    expect(model.getStation(edgeStove.id)?.status).toBe(StationStatus.BLOCKED);

    model.rebuild(grid, sharedStoves);
    expect(model.getWorkCell(sharedStoves[0].id)).toEqual(
      model.getWorkCell(sharedStoves[1].id),
    );
    expect(model.getStations()).toHaveLength(2);
  });

  it('reports changed station ids when status changes', () => {
    const stove = station('stove', 3, 3, Direction.SE);
    const table = object('table', 'table_small', 4, 3, null);
    place(grid, stove);
    expect(model.rebuild(grid, [stove])).toContain(stove.id);
    place(grid, table);
    expect(model.rebuild(grid, [stove, table])).toContain(stove.id);
    expect(model.rebuild(grid, [table])).toContain(stove.id);
  });
});

function place(grid: GridModel, record: PlacedObjectRecord): void {
  const definition = getObjectDef(record.defId);
  expect(
    grid.place({
      id: record.id,
      origin: record.origin,
      footprint: definition.footprint,
      orientation: record.orientation,
      blocksMovement: definition.blocksMovement,
    }).success,
  ).toBe(true);
}

function station(id: string, col: number, row: number, facing: Direction): PlacedObjectRecord {
  return object(id, 'stove_basic', col, row, facing);
}

function object(
  id: string,
  defId: PlacedObjectRecord['defId'],
  col: number,
  row: number,
  facing: Direction | null,
): PlacedObjectRecord {
  return { id, defId, origin: { col, row }, orientation: 0, facing };
}
