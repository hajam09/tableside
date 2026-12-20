import { ImageKeys } from '../data/assetManifest';
import type { ImageKey } from '../data/assetManifest';

export enum Direction {
  NE = 'NE',
  SE = 'SE',
  SW = 'SW',
  NW = 'NW',
}

export const DIRECTION_DELTA: Readonly<Record<Direction, { col: number; row: number }>> = {
  [Direction.SE]: { col: 1, row: 0 },
  [Direction.SW]: { col: 0, row: 1 },
  [Direction.NW]: { col: -1, row: 0 },
  [Direction.NE]: { col: 0, row: -1 },
};

const CLOCKWISE_DIRECTIONS = [Direction.NE, Direction.SE, Direction.SW, Direction.NW] as const;

export function rotateDirectionCW(direction: Direction): Direction {
  const index = CLOCKWISE_DIRECTIONS.indexOf(direction);
  return CLOCKWISE_DIRECTIONS[(index + 1) % CLOCKWISE_DIRECTIONS.length];
}

export function oppositeDirection(direction: Direction): Direction {
  return rotateDirectionCW(rotateDirectionCW(direction));
}

export function getFacingTexture(
  facing: Direction,
  frontTextureKey: ImageKey = ImageKeys.CHAIR_FRONT,
  backTextureKey: ImageKey = ImageKeys.CHAIR_BACK,
): { textureKey: ImageKey; flipX: boolean } {
  return {
    textureKey: facing === Direction.SE || facing === Direction.SW ? frontTextureKey : backTextureKey,
    flipX: facing === Direction.SW || facing === Direction.NW,
  };
}
