import type { Milliseconds } from '../types';

/** Separates wall-clock timestamps from the adjustable frame-time multiplier. */
export class TimeService {
  private devOffset: Milliseconds = 0;
  private gameSpeed = 1;

  now(): number {
    return Date.now() + (import.meta.env.DEV ? this.devOffset : 0);
  }

  setDevOffset(ms: Milliseconds): void {
    if (import.meta.env.DEV) {
      this.devOffset = ms;
    }
  }

  advance(ms: Milliseconds): void {
    if (import.meta.env.DEV) {
      this.devOffset += ms;
    }
  }

  setGameSpeed(multiplier: number): void {
    if (import.meta.env.DEV) {
      this.gameSpeed = Math.min(10, Math.max(0, Number.isNaN(multiplier) ? 0 : multiplier));
    }
  }

  getGameSpeed(): number {
    return this.gameSpeed;
  }
}

export const timeService = new TimeService();
