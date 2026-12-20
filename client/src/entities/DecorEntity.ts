import Phaser from 'phaser';
import type { PlacedObjectRecord } from '../types/gameState';
import type { GridModel } from '../systems/grid/GridModel';
import { getObjectDef } from '../data/objects';
import { PlaceableEntity } from './PlaceableEntity';

export class DecorEntity extends PlaceableEntity {
  constructor(scene: Phaser.Scene, record: PlacedObjectRecord, grid: GridModel) {
    super(scene, record, grid, getObjectDef(record.defId).textureKey);
  }
}
