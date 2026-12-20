import { describe, expect, it } from 'vitest';
import { Direction, DIRECTION_DELTA, oppositeDirection, rotateDirectionCW } from './direction';

describe('isometric directions', () => {
  it('uses the screen-facing grid deltas', () => {
    expect(DIRECTION_DELTA).toEqual({
      [Direction.SE]: { col: 1, row: 0 },
      [Direction.SW]: { col: 0, row: 1 },
      [Direction.NW]: { col: -1, row: 0 },
      [Direction.NE]: { col: 0, row: -1 },
    });
  });

  it('rotates clockwise and finds the opposite direction', () => {
    expect(rotateDirectionCW(Direction.NE)).toBe(Direction.SE);
    expect(rotateDirectionCW(Direction.SE)).toBe(Direction.SW);
    expect(rotateDirectionCW(Direction.SW)).toBe(Direction.NW);
    expect(rotateDirectionCW(Direction.NW)).toBe(Direction.NE);
    expect(oppositeDirection(Direction.NE)).toBe(Direction.SW);
    expect(oppositeDirection(Direction.SE)).toBe(Direction.NW);
  });
});
