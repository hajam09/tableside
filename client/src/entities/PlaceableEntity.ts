import Phaser from 'phaser';
import { DepthLayer } from '../constants/depth';
import type { PlacedObjectRecord } from '../types/gameState';
import type { GridModel } from '../systems/grid/GridModel';
import { getObjectDef } from '../data/objects';
import type { ImageKey } from '../data/assetManifest';
import { placeOnGrid } from '../utils/isoSprite';
import { getIsoDepth } from '../utils/math';
import { BaseEntity } from './BaseEntity';

export class PlaceableEntity extends BaseEntity {
  constructor(
    scene: Phaser.Scene,
    record: PlacedObjectRecord,
    grid: GridModel,
    textureKey: ImageKey,
  ) {
    super(scene, 0, 0);
    const definition = getObjectDef(record.defId);
    const front = grid.getFrontCell(record.origin, definition.footprint, record.orientation);
    const image = scene.add.image(0, 0, textureKey);
    if (definition.tint !== undefined) image.setTint(definition.tint);
    const sprite = placeOnGrid(image, front, 'object');
    this.add(sprite);
    this.setPosition(sprite.x, sprite.y).setDepth(getIsoDepth(front, DepthLayer.OBJECT));
    sprite.setPosition(0, 0).setDepth(0);
  }

  override destroyEntity(): void {
    this.destroy(true);
  }
}
