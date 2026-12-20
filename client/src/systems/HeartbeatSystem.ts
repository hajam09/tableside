import { BaseSystem } from './BaseSystem';
import type { Milliseconds } from '../types';

// TEMP: remove when real systems exist
export class HeartbeatSystem extends BaseSystem {
  private elapsed: Milliseconds = 0;
  private lastDelta: Milliseconds = 0;

  init(): void {}

  update(delta: Milliseconds): void {
    this.elapsed += delta;
    this.lastDelta = delta;
    if (this.elapsed >= 1_000) {
      const fps = this.lastDelta > 0 ? 1_000 / this.lastDelta : 0;
      console.info(`[Heartbeat] delta=${this.lastDelta.toFixed(1)}ms fps=${fps.toFixed(1)}`);
      this.elapsed %= 1_000;
    }
  }

  destroy(): void {}
}
