import Phaser from 'phaser';
import type { PlacedObjectRecord } from '../types/gameState';
import type { GridModel } from '../systems/grid/GridModel';
import { getObjectDef } from '../data/objects';
import { PlaceableEntity } from './PlaceableEntity';

export class TableEntity extends PlaceableEntity {
  constructor(scene: Phaser.Scene, record: PlacedObjectRecord, grid: GridModel) {
    const definition = getObjectDef(record.defId);
    super(scene, record, grid, definition.textureKey);
    if (definition.footprint.cols !== definition.footprint.rows) {
      const sprite = this.list[0];
      if (sprite instanceof Phaser.GameObjects.Image) sprite.setFlipX(record.orientation === 1);
    }
  }
}
