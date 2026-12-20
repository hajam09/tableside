import Phaser from 'phaser';
import type { PlacedObjectRecord } from '../types/gameState';
import type { GridModel } from '../systems/grid/GridModel';
import { getFacingTexture, Direction } from '../utils/direction';
import { PlaceableEntity } from './PlaceableEntity';

export class ChairEntity extends PlaceableEntity {
  constructor(scene: Phaser.Scene, record: PlacedObjectRecord, grid: GridModel) {
    const facing = record.facing ?? Direction.SE;
    const texture = getFacingTexture(facing);
    super(scene, record, grid, texture.textureKey);
    const sprite = this.list[0];
    if (sprite instanceof Phaser.GameObjects.Image) {
      sprite.setFlipX(texture.flipX);
    }
  }
}
