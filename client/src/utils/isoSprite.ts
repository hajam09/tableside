import { DepthLayer } from '../constants/depth';
import { CHARACTER_FOOT_OFFSET } from '../constants/gameConstants';
import { getIsoDepth, gridToWorld, gridToWorldBase } from './math';
import type { GridPosition } from '../types';

export type GridSpriteKind = 'floor' | 'object' | 'character';

/**
 * Sets an image's isometric anchor, projected position, and depth in one operation.
 */
export function placeOnGrid(
  sprite: Phaser.GameObjects.Image,
  pos: GridPosition,
  kind: GridSpriteKind,
  layer?: DepthLayer,
): Phaser.GameObjects.Image {
  const center = gridToWorld(pos);
  const position =
    kind === 'floor'
      ? center
      : kind === 'object'
        ? gridToWorldBase(pos)
        : { x: center.x, y: center.y + CHARACTER_FOOT_OFFSET };
  const originY = kind === 'floor' ? 0.5 : 1;
  const defaultLayer =
    kind === 'floor'
      ? DepthLayer.FLOOR
      : kind === 'character'
        ? DepthLayer.CHARACTER
        : DepthLayer.OBJECT;
  const depthLayer = layer ?? defaultLayer;

  return sprite
    .setOrigin(0.5, originY)
    .setPosition(position.x, position.y)
    .setDepth(getIsoDepth(pos, depthLayer));
}
