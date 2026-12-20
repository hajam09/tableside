import Phaser from 'phaser';
import { DepthLayer } from '../constants/depth';
import { GameEvents } from '../constants/events';
import type { PlacedObjectRecord } from '../types/gameState';
import type { GridModel } from '../systems/grid/GridModel';
import { StationStatus, type StationModel } from '../systems/restaurant/StationModel';
import { Direction, getFacingTexture } from '../utils/direction';
import { eventBus } from '../systems/EventBus';
import { ImageKeys } from '../data/assetManifest';
import { PlaceableEntity } from './PlaceableEntity';

export class StoveEntity extends PlaceableEntity {
  private readonly blockedIndicator: Phaser.GameObjects.Text;
  private readonly stationId: string;

  private readonly handleStationsChanged = (payload: { stationIds: string[] }): void => {
    if (payload.stationIds.includes(this.stationId)) this.refreshIndicator();
  };
  private readonly handleCookingJobsChanged = (payload: { stationObjectId: string }): void => {
    if (payload.stationObjectId === this.stationId) this.refreshIndicator();
  };

  constructor(
    scene: Phaser.Scene,
    record: PlacedObjectRecord,
    grid: GridModel,
    private readonly stations?: StationModel,
    private readonly getCookingJobCount: (stationObjectId: string) => number = () => 0,
  ) {
    const facing = record.facing ?? Direction.SE;
    const texture = getFacingTexture(facing, ImageKeys.STOVE_FRONT, ImageKeys.STOVE_BACK);
    super(scene, record, grid, texture.textureKey);
    this.stationId = record.id;
    const sprite = this.list[0];
    if (sprite instanceof Phaser.GameObjects.Image) sprite.setFlipX(texture.flipX);
    this.blockedIndicator = scene.add
      .text(this.x, this.y - 124, '!', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ff3333',
        stroke: '#ffffff',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(this.depth + DepthLayer.EFFECT)
      .setVisible(false);
    eventBus.on(GameEvents.STATIONS_CHANGED, this.handleStationsChanged);
    eventBus.on(GameEvents.COOKING_JOBS_CHANGED, this.handleCookingJobsChanged);
    this.refreshIndicator();
  }

  override destroyEntity(): void {
    eventBus.off(GameEvents.STATIONS_CHANGED, this.handleStationsChanged);
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, this.handleCookingJobsChanged);
    this.blockedIndicator.destroy();
    this.destroy(true);
  }

  private refreshIndicator(): void {
    this.blockedIndicator.setVisible(
      this.stations?.getStation(this.stationId)?.status === StationStatus.BLOCKED &&
        this.getCookingJobCount(this.stationId) === 0,
    );
  }
}
