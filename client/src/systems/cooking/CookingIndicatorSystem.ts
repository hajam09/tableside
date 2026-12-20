import Phaser from 'phaser';
import { DepthLayer } from '../../constants/depth';
import { GameEvents } from '../../constants/events';
import { CookingStatus } from '../../types/cooking';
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
  badge: Phaser.GameObjects.Graphics;
  check: Phaser.GameObjects.Text;
  jobId: string | null;
  ready: boolean;
  collecting: boolean;
  originY: number;
}

/** Reuses world-space job indicators and derives progress from the cooking system each frame. */
export class CookingIndicatorSystem extends BaseSystem {
  private readonly pool: IndicatorView[] = [];

  private readonly handleJobsChanged = (): void => this.rebuildFromState();
  private readonly handleStationsChanged = (): void => this.rebuildFromState();
  private lastCollectAt = Number.NEGATIVE_INFINITY;
  private collectedAnimationCount = 0;
  private readonly handleDishCollected = (payload: { jobId: string }): void => {
    const indicator = this.pool.find((entry) => entry.jobId === payload.jobId);
    if (!indicator) return;
    const now = this.scene.time.now;
    if (now - this.lastCollectAt > 500) this.collectedAnimationCount = 0;
    this.lastCollectAt = now;
    this.stopBob(indicator);
    indicator.jobId = null;
    indicator.collecting = true;
    if (this.collectedAnimationCount >= 6) {
      this.releaseCollectedIndicator(indicator);
      return;
    }
    const delay = this.collectedAnimationCount * 60;
    this.collectedAnimationCount += 1;
    indicator.originY = indicator.container.y;
    this.scene.tweens.add({
      targets: indicator.container,
      y: indicator.originY - 40,
      alpha: 0,
      delay,
      duration: 350,
      ease: 'Sine.easeIn',
      onComplete: () => this.releaseCollectedIndicator(indicator),
    });
  };
  private readonly handleFinished = (payload: { jobId: string; wasOffline: boolean }): void => {
    if (payload.wasOffline) return;
    const indicator = this.pool.find((entry) => entry.jobId === payload.jobId);
    if (!indicator) return;
    this.scene.tweens.killTweensOf(indicator.container);
    indicator.container.setScale(1);
    this.scene.tweens.add({
      targets: indicator.container,
      scale: 1.12,
      duration: 125,
      yoyo: true,
      ease: 'Sine.easeOut',
    });
  };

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
    eventBus.on(GameEvents.COOKING_FINISHED, this.handleFinished);
    eventBus.on(GameEvents.DISH_COLLECTED, this.handleDishCollected);
    this.rebuildFromState();
  }

  update(): void {
    for (const indicator of this.pool) {
      if (!indicator.jobId) continue;
      const progress = this.cooking.getProgress(indicator.jobId);
      const job = this.store.getCookingJob(indicator.jobId);
      if (!progress || !job) {
        indicator.container.setVisible(false);
        indicator.jobId = null;
        continue;
      }
      if (job.status === CookingStatus.READY) {
        indicator.bar.setVisible(false);
        indicator.badge.setVisible(true);
        indicator.check.setVisible(true);
        continue;
      }
      indicator.bar.setVisible(true);
      indicator.badge.setVisible(false);
      indicator.check.setVisible(false);
      indicator.bar.clear();
      indicator.bar.fillStyle(0x252525, 0.9).fillRoundedRect(-17, 0, 34, 4, 2);
      indicator.bar.fillStyle(0x63d471, 1).fillRoundedRect(-17, 0, 34 * progress.ratio, 4, 2);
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

    const availableIndicators = this.pool.filter((indicator) => !indicator.collecting);
    while (availableIndicators.length < jobs.length) {
      const indicator = this.createIndicator();
      this.pool.push(indicator);
      availableIndicators.push(indicator);
    }
    availableIndicators.forEach((indicator, index) => {
      const job = jobs[index];
      if (!job) {
        indicator.jobId = null;
        this.stopBob(indicator);
        indicator.container.setVisible(false);
        return;
      }
      const station = this.stations.getStation(job.stationObjectId);
      const gridObject = this.grid.getObject(job.stationObjectId);
      const record = this.store.getPlacedObject(job.stationObjectId);
      if (!station || !gridObject || !record) {
        indicator.jobId = null;
        this.stopBob(indicator);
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
        .setAlpha(1)
        .setVisible(true);
      indicator.originY = indicator.container.y;
      indicator.icon.setTexture(getRecipe(job.recipeId).iconKey);
      const isReady = job.status === CookingStatus.READY;
      if (isReady && !indicator.ready) this.startBob(indicator);
      if (!isReady && indicator.ready) this.stopBob(indicator);
      indicator.bar.setVisible(!isReady);
      indicator.badge.setVisible(isReady);
      indicator.check.setVisible(isReady);
      indicator.jobId = job.id;
    });
  }

  destroy(): void {
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, this.handleJobsChanged);
    eventBus.off(GameEvents.STATIONS_CHANGED, this.handleStationsChanged);
    eventBus.off(GameEvents.COOKING_FINISHED, this.handleFinished);
    eventBus.off(GameEvents.DISH_COLLECTED, this.handleDishCollected);
    for (const indicator of this.pool) {
      this.stopBob(indicator);
      this.scene.tweens.killTweensOf(indicator.container);
      this.scene.tweens.killTweensOf(indicator.icon);
      indicator.container.destroy(true);
    }
    this.pool.length = 0;
  }

  private createIndicator(): IndicatorView {
    const icon = this.scene.add.image(0, 0, getRecipe('fried_egg').iconKey).setDisplaySize(28, 28);
    const bar = this.scene.add.graphics();
    bar.fillStyle(0x252525, 0.9).fillRoundedRect(-17, 0, 34, 4, 2);
    const badge = this.scene.add.graphics().fillStyle(0x42c66b, 1).fillCircle(12, -12, 7);
    const check = this.scene.add
      .text(12, -13, '✓', { fontFamily: 'Arial, sans-serif', fontSize: '10px', color: '#ffffff' })
      .setOrigin(0.5);
    const container = this.scene.add
      .container(0, 0, [icon, bar, badge, check])
      .setVisible(false);
    badge.setVisible(false);
    check.setVisible(false);
    return {
      container,
      icon,
      bar,
      badge,
      check,
      jobId: null,
      ready: false,
      collecting: false,
      originY: 0,
    };
  }

  private startBob(indicator: IndicatorView): void {
    indicator.ready = true;
    indicator.icon.y = 0;
    this.scene.tweens.add({
      targets: indicator.icon,
      y: -3,
      duration: 850,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  private stopBob(indicator: IndicatorView): void {
    this.scene.tweens.killTweensOf(indicator.icon);
    indicator.icon.y = 0;
    indicator.ready = false;
  }

  private releaseCollectedIndicator(indicator: IndicatorView): void {
    this.scene.tweens.killTweensOf(indicator.container);
    indicator.container.setPosition(indicator.container.x, indicator.originY);
    indicator.container.setAlpha(1).setVisible(false);
    indicator.collecting = false;
  }
}
