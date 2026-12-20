import { DepthLayer } from '../constants/depth';
import {
  GRID_COLS,
  GRID_ROWS,
  ISO_ORIGIN,
  TILE_HEIGHT,
  TILE_WIDTH,
} from '../constants/gameConstants';
import type { GridPosition, Vector2Like } from '../types';

/**
 * Projects a grid position to the centre of its isometric tile.
 */
export function gridToWorld(pos: GridPosition): Vector2Like {
  return {
    x: ISO_ORIGIN.x + (pos.col - pos.row) * (TILE_WIDTH / 2),
    y: ISO_ORIGIN.y + (pos.col + pos.row) * (TILE_HEIGHT / 2),
  };
}

/**
 * Projects a grid position to the bottom vertex of its isometric tile.
 */
export function gridToWorldBase(pos: GridPosition): Vector2Like {
  const center = gridToWorld(pos);
  return { x: center.x, y: center.y + TILE_HEIGHT / 2 };
}

/**
 * Converts a world point to its nearest isometric grid tile, including points beyond the map.
 */
export function worldToGrid(x: number, y: number): GridPosition {
  const dx = x - ISO_ORIGIN.x;
  const dy = y - ISO_ORIGIN.y;

  return {
    col: Math.floor((dx / (TILE_WIDTH / 2) + dy / (TILE_HEIGHT / 2)) / 2 + 0.5),
    row: Math.floor((dy / (TILE_HEIGHT / 2) - dx / (TILE_WIDTH / 2)) / 2 + 0.5),
  };
}

/**
 * Checks whether a grid position belongs to the configured map.
 */
export function isInBounds(pos: GridPosition): boolean {
  return pos.col >= 0 && pos.col < GRID_COLS && pos.row >= 0 && pos.row < GRID_ROWS;
}

/**
 * Returns a sortable depth for an isometric position and optional visual layer.
 */
export function getIsoDepth(pos: GridPosition, layer: DepthLayer = DepthLayer.OBJECT): number {
  return (pos.col + pos.row) * 10 + layer;
}

/**
 * Returns the pixel bounds covering all configured tile diamonds.
 */
export function getIsoMapBounds(): { x: number; y: number; width: number; height: number } {
  const halfWidth = TILE_WIDTH / 2;
  const halfHeight = TILE_HEIGHT / 2;
  const minX = ISO_ORIGIN.x - (GRID_ROWS - 1) * halfWidth - halfWidth;
  const maxX = ISO_ORIGIN.x + (GRID_COLS - 1) * halfWidth + halfWidth;
  const minY = ISO_ORIGIN.y - halfHeight;
  const maxY = ISO_ORIGIN.y + (GRID_COLS + GRID_ROWS - 2) * halfHeight + halfHeight;

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}
