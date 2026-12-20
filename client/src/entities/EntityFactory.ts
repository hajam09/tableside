import Phaser from 'phaser';
import { ObjectCategory } from '../data/objects';
import { getObjectDef } from '../data/objects';
import type { PlacedObjectRecord } from '../types/gameState';
import type { GridModel } from '../systems/grid/GridModel';
import { ChairEntity } from './ChairEntity';
import { TableEntity } from './TableEntity';
import type { PlaceableEntity } from './PlaceableEntity';
import type { StationModel } from '../systems/restaurant/StationModel';
import { StoveEntity } from './StoveEntity';
import { DecorEntity } from './DecorEntity';

type EntityCreator = (
  scene: Phaser.Scene,
  record: PlacedObjectRecord,
  grid: GridModel,
  stations: StationModel | undefined,
  getCookingJobCount: (stationObjectId: string) => number,
) => PlaceableEntity;

const ENTITY_BY_CATEGORY: Record<ObjectCategory, EntityCreator> = {
  [ObjectCategory.TABLE]: (scene, record, grid) => new TableEntity(scene, record, grid),
  [ObjectCategory.CHAIR]: (scene, record, grid) => new ChairEntity(scene, record, grid),
  [ObjectCategory.STOVE]: (scene, record, grid, stations, getJobCount) =>
    new StoveEntity(scene, record, grid, stations, getJobCount),
  [ObjectCategory.DECOR]: (scene, record, grid) => new DecorEntity(scene, record, grid),
} as const;

export class EntityFactory {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly getCookingJobCount: (stationObjectId: string) => number = () => 0,
  ) {}

  create(
    record: PlacedObjectRecord,
    grid: GridModel,
    stations?: StationModel,
  ): PlaceableEntity {
    const definition = getObjectDef(record.defId);
    return ENTITY_BY_CATEGORY[definition.category](
      this.scene,
      record,
      grid,
      stations,
      this.getCookingJobCount,
    );
  }
}

export interface PlaceableEntityFactory {
  create(
    record: PlacedObjectRecord,
    grid: GridModel,
    stations?: StationModel,
  ): PlaceableEntityHandle;
}

export interface PlaceableEntityHandle {
  destroyEntity(): void;
}
