import Phaser from 'phaser';
import { ObjectCategory } from '../data/objects';
import { getObjectDef } from '../data/objects';
import type { PlacedObjectRecord } from '../types/gameState';
import type { GridModel } from '../systems/grid/GridModel';
import { ChairEntity } from './ChairEntity';
import { TableEntity } from './TableEntity';
import type { PlaceableEntity } from './PlaceableEntity';

const ENTITY_BY_CATEGORY = {
  [ObjectCategory.TABLE]: TableEntity,
  [ObjectCategory.CHAIR]: ChairEntity,
} as const;

export class EntityFactory {
  constructor(private readonly scene: Phaser.Scene) {}

  create(record: PlacedObjectRecord, grid: GridModel): PlaceableEntity {
    const definition = getObjectDef(record.defId);
    const EntityClass = ENTITY_BY_CATEGORY[definition.category];
    return new EntityClass(this.scene, record, grid);
  }
}

export interface PlaceableEntityFactory {
  create(record: PlacedObjectRecord, grid: GridModel): PlaceableEntityHandle;
}

export interface PlaceableEntityHandle {
  destroyEntity(): void;
}
