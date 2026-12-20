import type Phaser from 'phaser';
import { isInBounds, worldToGrid } from '@utils/math';
import type { GridPosition } from '../types';

/** Converts screen pointers through a camera into positions on the configured isometric map. */
export class IsoPicker {
  constructor(private readonly camera: Phaser.Cameras.Scene2D.Camera) {}

  pick(pointer: Phaser.Input.Pointer): GridPosition | null {
    const camera = this.camera;
    const screenX = pointer.x - camera.x - camera.width * camera.originX;
    const screenY = pointer.y - camera.y - camera.height * camera.originY;
    const worldX = camera.midPoint.x + screenX / camera.zoomX;
    const worldY = camera.midPoint.y + screenY / camera.zoomY;
    const position = worldToGrid(worldX, worldY);
    return isInBounds(position) ? position : null;
  }
}
