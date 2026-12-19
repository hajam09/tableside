import { TILE_SIZE } from '../constants/gameConstants';
import type { GridPosition, Vector2Like } from '../types';

export function gridToWorld(pos: GridPosition): Vector2Like {
  return {
    x: pos.col * TILE_SIZE + TILE_SIZE / 2,
    y: pos.row * TILE_SIZE + TILE_SIZE / 2,
  };
}

export function worldToGrid(x: number, y: number): GridPosition {
  return {
    col: Math.floor(x / TILE_SIZE),
    row: Math.floor(y / TILE_SIZE),
  };
}
