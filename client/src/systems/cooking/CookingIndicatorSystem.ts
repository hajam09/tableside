import Phaser from 'phaser';
import { DepthLayer } from '../../constants/depth';
import { GameEvents } from '../../constants/events';
import { getObjectDef } from '../../data/objects';
import { getRecipe } from '../../data/recipeHelpers';
import { getIsoDepth, gridToWorldBase } from '../../utils/math';
import { BaseSystem } from '../BaseSystem';
import { eventBus } from '../EventBus';
import type { GameStore } from '../GameStore';
import type { GridModel } from '../grid/GridModel';
import type { StationModel } from '../restaurant/StationModel';
import type { CookingSystem } from './CookingSystem';

interface IndicatorView {
  container: Phaser.GameObjects.Container;
  icon: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  jobId: string | null;
}

/** Reuses world-space job indicators and derives progress from the cooking system each frame. */
export class CookingIndicatorSystem extends BaseSystem {
  private readonly pool: IndicatorView[] = [];

  private readonly handleJobsChanged = (): void => this.rebuildFromState();
  private readonly handleStationsChanged = (): void => this.rebuildFromState();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly store: GameStore,
    private readonly grid: GridModel,
    private readonly stations: StationModel,
    private readonly cooking: CookingSystem,
  ) {
    super();
  }

  init(): void {
    eventBus.on(GameEvents.COOKING_JOBS_CHANGED, this.handleJobsChanged);
    eventBus.on(GameEvents.STATIONS_CHANGED, this.handleStationsChanged);
    this.rebuildFromState();
  }

  update(): void {
    for (const indicator of this.pool) {
      if (!indicator.jobId) continue;
      const progress = this.cooking.getProgress(indicator.jobId);
      if (!progress) {
        indicator.container.setVisible(false);
        indicator.jobId = null;
        continue;
      }
      indicator.bar.clear();
      indicator.bar.fillStyle(0x252525, 0.9).fillRoundedRect(-17, 0, 34, 4, 2);
      indicator.bar.fillStyle(0x63d471, 1).fillRoundedRect(-17, 0, 34 * progress.ratio, 4, 2);
      indicator.label.setText(progress.isFinished ? '...' : '');
    }
  }

  rebuildFromState(): void {
    const jobs = [...this.store.getAllCookingJobs()].sort(
      (first, second) =>
        first.stationObjectId.localeCompare(second.stationObjectId) ||
        first.slotIndex - second.slotIndex,
    );
    const grouped = new Map<string, typeof jobs>();
    for (const job of jobs) {
      const stationJobs = grouped.get(job.stationObjectId) ?? [];
      stationJobs.push(job);
      grouped.set(job.stationObjectId, stationJobs);
    }

    while (this.pool.length < jobs.length) this.pool.push(this.createIndicator());
    this.pool.forEach((indicator, index) => {
      const job = jobs[index];
      if (!job) {
        indicator.jobId = null;
        indicator.container.setVisible(false);
        return;
      }
      const station = this.stations.getStation(job.stationObjectId);
      const gridObject = this.grid.getObject(job.stationObjectId);
      const record = this.store.getPlacedObject(job.stationObjectId);
      if (!station || !gridObject || !record) {
        indicator.jobId = null;
        indicator.container.setVisible(false);
        return;
      }

      const definition = getObjectDef(record.defId);
      const front = this.grid.getFrontCell(
        gridObject.origin,
        definition.footprint,
        gridObject.orientation,
      );
      const base = gridToWorldBase(front);
      const stationJobs = grouped.get(job.stationObjectId) ?? [];
      const indexInStation = stationJobs.findIndex((entry) => entry.id === job.id);
      const horizontalOffset = (indexInStation - (stationJobs.length - 1) / 2) * 42;
      indicator.container
        .setPosition(base.x + horizontalOffset, base.y - 112)
        .setDepth(getIsoDepth(front, DepthLayer.EFFECT))
        .setVisible(true);
      indicator.icon.setTexture(getRecipe(job.recipeId).iconKey);
      indicator.jobId = job.id;
    });
  }

  destroy(): void {
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, this.handleJobsChanged);
    eventBus.off(GameEvents.STATIONS_CHANGED, this.handleStationsChanged);
    for (const indicator of this.pool) indicator.container.destroy(true);
    this.pool.length = 0;
  }

  private createIndicator(): IndicatorView {
    const icon = this.scene.add.image(0, 0, getRecipe('fried_egg').iconKey).setDisplaySize(28, 28);
    const bar = this.scene.add.graphics();
    bar.fillStyle(0x252525, 0.9).fillRoundedRect(-17, 0, 34, 4, 2);
    const label = this.scene.add
      .text(0, 10, '', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '9px',
        color: '#ffffff',
        stroke: '#1e1e2e',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0);
    const container = this.scene.add.container(0, 0, [icon, bar, label]).setVisible(false);
    return { container, icon, bar, label, jobId: null };
  }
}
