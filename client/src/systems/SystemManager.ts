import { GameEvents } from '../constants/events';
import { eventBus } from './EventBus';
import { timeService, type TimeService } from './TimeService';
import { BaseSystem } from './BaseSystem';
import type { Milliseconds } from '../types';

const MAX_FRAME_DELTA: Milliseconds = 100;
const ERROR_LOG_INTERVAL_MS = 1_000;

interface RegisteredSystem {
  system: BaseSystem;
  priority: number;
  order: number;
}

/** Runs registered systems in deterministic priority and registration order. */
export class SystemManager {
  private systems: RegisteredSystem[] = [];
  private nextOrder = 0;
  private readonly lastErrorLog = new Map<BaseSystem, number>();
  private paused = false;

  constructor(private readonly time: TimeService = timeService) {}

  register(system: BaseSystem, priority = 0): void {
    if (this.systems.some((entry) => entry.system === system)) {
      return;
    }
    this.systems.push({ system, priority, order: this.nextOrder++ });
    this.sortSystems();
  }

  unregister(system: BaseSystem): void {
    this.systems = this.systems.filter((entry) => entry.system !== system);
    this.lastErrorLog.delete(system);
  }

  initAll(): void {
    for (const { system } of this.systems) {
      system.init();
    }
  }

  update(rawDelta: Milliseconds): void {
    const delta = Math.min(MAX_FRAME_DELTA, Math.max(0, rawDelta)) * this.time.getGameSpeed();
    for (const { system } of this.systems) {
      if (this.paused && !system.runWhenPaused) continue;
      try {
        system.update(delta);
      } catch (error) {
        const now = Date.now();
        const lastLog = this.lastErrorLog.get(system) ?? Number.NEGATIVE_INFINITY;
        if (now - lastLog >= ERROR_LOG_INTERVAL_MS) {
          console.error(`System "${system.constructor.name}" failed during update:`, error);
          this.lastErrorLog.set(system, now);
        }
      }
    }
  }

  destroyAll(): void {
    for (const { system } of this.systems) {
      system.destroy();
    }
    this.systems = [];
    this.lastErrorLog.clear();
  }

  pause(): void {
    if (!this.paused) {
      this.paused = true;
      eventBus.emit(GameEvents.GAME_PAUSED, undefined);
    }
  }

  resume(): void {
    if (this.paused) {
      this.paused = false;
      eventBus.emit(GameEvents.GAME_RESUMED, undefined);
    }
  }

  isPaused(): boolean {
    return this.paused;
  }

  private sortSystems(): void {
    this.systems.sort((first, second) => first.priority - second.priority || first.order - second.order);
  }
}
