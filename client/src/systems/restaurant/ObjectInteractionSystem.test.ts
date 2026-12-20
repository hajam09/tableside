import { describe, expect, it, vi } from 'vitest';
import { STARTING_LAYOUT } from '../../data/layouts';
import { getObjectDef } from '../../data/objects';
import type { PlacedObjectRecord } from '../../types/gameState';
import { Direction } from '../../utils/direction';
import { GridModel } from '../grid/GridModel';
import { ObjectInteractionSystem } from './ObjectInteractionSystem';

describe('ObjectInteractionSystem', () => {
  it('emits once for a stove click and ignores empty cells or clicks while placing', () => {
    const grid = new GridModel(STARTING_LAYOUT);
    const stove = record('stove', 'stove_basic', 3, 3);
    place(grid, stove);
    const emit = vi.fn();
    let placing = false;
    const system = new ObjectInteractionSystem(
      grid,
      (id) => (id === stove.id ? stove : undefined),
      () => placing,
      emit,
    );

    system.handleClick({ col: 3, row: 3 });
    expect(emit).toHaveBeenCalledOnce();
    expect(emit).toHaveBeenCalledWith({
      objectId: stove.id,
      defId: stove.defId,
      category: 'STOVE',
      cell: { col: 3, row: 3 },
    });
    system.handleClick({ col: 4, row: 3 });
    placing = true;
    system.handleClick({ col: 3, row: 3 });
    expect(emit).toHaveBeenCalledOnce();
  });

  it('recognises any covered cell of a multi-tile table', () => {
    const grid = new GridModel(STARTING_LAYOUT);
    const table = record('table', 'table_large', 3, 3);
    place(grid, table);
    const emit = vi.fn();
    const system = new ObjectInteractionSystem(
      grid,
      (id) => (id === table.id ? table : undefined),
      () => false,
      emit,
    );

    system.handleClick({ col: 4, row: 3 });

    expect(emit).toHaveBeenCalledWith({
      objectId: table.id,
      defId: table.defId,
      category: 'TABLE',
      cell: { col: 4, row: 3 },
    });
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

function record(
  id: string,
  defId: PlacedObjectRecord['defId'],
  col: number,
  row: number,
): PlacedObjectRecord {
  return {
    id,
    defId,
    origin: { col, row },
    orientation: 0,
    facing: defId === 'stove_basic' ? Direction.SE : null,
  };
}
