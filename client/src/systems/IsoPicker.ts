import Phaser from 'phaser';
import { isInBounds, worldToGrid } from '@utils/math';
import type { GridPosition } from '../types';

/** Converts screen pointers through a camera into positions on the configured isometric map. */
export class IsoPicker {
  constructor(private readonly camera: Phaser.Cameras.Scene2D.Camera) {}

  pick(pointer: Phaser.Input.Pointer): GridPosition | null {
    const worldPoint = pointer.positionToCamera(this.camera);
    if (!(worldPoint instanceof Phaser.Math.Vector2)) {
      return null;
    }
    const position = worldToGrid(worldPoint.x, worldPoint.y);
    return isInBounds(position) ? position : null;
  }
}
