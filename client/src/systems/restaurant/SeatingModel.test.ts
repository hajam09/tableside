import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STARTING_LAYOUT } from '../../data/layouts';
import { getObjectDef } from '../../data/objects';
import type { PlacedObjectRecord } from '../../types/gameState';
import { Direction } from '../../utils/direction';
import { GridModel } from '../grid/GridModel';
import { SeatingModel } from './SeatingModel';

vi.mock('../../data/objects', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/objects')>();
  return {
    ...actual,
    getObjectDef: (id: import('../../data/objects').ObjectDefId) => {
      const definition = actual.getObjectDef(id);
      return id === 'table_large' ? { ...definition, maxSeats: 4 } : definition;
    },
  };
});

describe('SeatingModel', () => {
  let grid: GridModel;
  let seating: SeatingModel;

  beforeEach(() => {
    grid = new GridModel(STARTING_LAYOUT);
    seating = new SeatingModel();
  });

  it('creates a seat when a chair faces a table and ignores facing away or empty floor', () => {
    const table = record('table-1', 'table_small', 5, 5, null);
    const facingChair = record('chair-facing', 'chair_basic', 4, 5, Direction.SE);
    const awayChair = record('chair-away', 'chair_basic', 6, 5, Direction.SE);
    const emptyChair = record('chair-empty', 'chair_basic', 4, 6, Direction.NW);
    place(table);
    place(facingChair);
    place(awayChair);
    place(emptyChair);

    seating.rebuild(grid, [table, facingChair, awayChair, emptyChair]);

    expect(seating.getSeatsForTable(table.id)).toMatchObject([
      { chairId: facingChair.id, tableId: table.id, cell: { col: 4, row: 5 } },
    ]);
  });

  it('counts only the first chairs by id when a large table exceeds its seat capacity', () => {
    const table = record('large-table', 'table_large', 5, 5, null);
    const chairs = [
      record('chair-a', 'chair_basic', 4, 5, Direction.SE),
      record('chair-b', 'chair_basic', 5, 4, Direction.SW),
      record('chair-c', 'chair_basic', 5, 6, Direction.NE),
      record('chair-d', 'chair_basic', 6, 4, Direction.SW),
      record('chair-e', 'chair_basic', 6, 6, Direction.NE),
      record('chair-f', 'chair_basic', 7, 5, Direction.NW),
    ];
    place(table);
    chairs.forEach(place);

    seating.rebuild(grid, [table, ...chairs]);

    expect(seating.getSeatsForTable(table.id)).toHaveLength(4);
    expect(seating.getAllSeats().map((seat) => seat.chairId)).toEqual(
      chairs.map((chair) => chair.id).sort().slice(0, 4),
    );
  });

  it('seats chairs beside any cell of a family table and caps its eight seats', () => {
    const table = record('family-table', 'table_family', 5, 5, null);
    const chairs = [
      record('family-seat-a', 'chair_basic', 4, 5, Direction.SE),
      record('family-seat-b', 'chair_basic', 4, 6, Direction.SE),
      record('family-seat-c', 'chair_basic', 7, 5, Direction.NW),
      record('family-seat-d', 'chair_basic', 7, 6, Direction.NW),
      record('family-seat-e', 'chair_basic', 5, 4, Direction.SW),
      record('family-seat-f', 'chair_basic', 6, 4, Direction.SW),
      record('family-seat-g', 'chair_basic', 5, 7, Direction.NE),
      record('family-seat-h', 'chair_basic', 6, 7, Direction.NE),
      record('family-seat-extra', 'chair_basic', 4, 4, Direction.SE),
    ];
    place(table);
    chairs.forEach(place);

    seating.rebuild(grid, [table, ...chairs]);

    expect(seating.getSeatsForTable(table.id)).toHaveLength(8);
    expect(seating.getSeatForChair('family-seat-extra')).toBeUndefined();
  });

  it('reserves and releases seats, skips reservations, and drops a removed chair reservation', () => {
    const table = record('table-1', 'table_small', 5, 5, null);
    const chair = record('chair-1', 'chair_basic', 4, 5, Direction.SE);
    place(table);
    place(chair);
    seating.rebuild(grid, [table, chair]);

    expect(seating.reserveSeat(chair.id, 'customer-1')).toBe(true);
    expect(seating.findFreeSeat(table.id)).toBeUndefined();
    expect(seating.getSeatForChair(chair.id)?.reservedBy).toBe('customer-1');
    seating.releaseSeat(chair.id);
    expect(seating.findFreeSeat(table.id)?.id).toBe(chair.id);
    seating.reserveSeat(chair.id, 'customer-2');
    grid.remove(chair.id);
    seating.rebuild(grid, [table, chair]);
    expect(seating.getSeatForChair(chair.id)).toBeUndefined();
  });

  function place(object: PlacedObjectRecord): void {
    const definition = getObjectDef(object.defId);
    expect(
      grid.place({
        id: object.id,
        origin: object.origin,
        footprint: definition.footprint,
        orientation: object.orientation,
        blocksMovement: definition.blocksMovement,
      }).success,
    ).toBe(true);
  }
});

function record(
  id: string,
  defId: PlacedObjectRecord['defId'],
  col: number,
  row: number,
  facing: Direction | null,
): PlacedObjectRecord {
  return { id, defId, origin: { col, row }, orientation: 0, facing };
}
