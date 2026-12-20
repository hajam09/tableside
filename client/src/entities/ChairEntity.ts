import Phaser from 'phaser';
import type { PlacedObjectRecord } from '../types/gameState';
import type { GridModel } from '../systems/grid/GridModel';
import { ImageKeys } from '../data/assetManifest';
import { Direction } from '../utils/direction';
import { PlaceableEntity } from './PlaceableEntity';

export class ChairEntity extends PlaceableEntity {
  constructor(scene: Phaser.Scene, record: PlacedObjectRecord, grid: GridModel) {
    const facing = record.facing ?? Direction.SE;
    const frontTexture = facing === Direction.SE || facing === Direction.SW;
    super(scene, record, grid, frontTexture ? ImageKeys.CHAIR_FRONT : ImageKeys.CHAIR_BACK);
    const sprite = this.list[0];
    if (sprite instanceof Phaser.GameObjects.Image) {
      sprite.setFlipX(facing === Direction.SW || facing === Direction.NW);
    }
  }
}
