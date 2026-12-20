import type { Vector2Like } from '../types';

/** Tracks whether a pointer gesture moved farther than the click-preserving threshold. */
export class DragGesture {
  private start: Vector2Like = { x: 0, y: 0 };
  private exceeded = false;

  constructor(private readonly thresholdPx: number) {}

  begin(position: Vector2Like): void {
    this.start = { ...position };
    this.exceeded = false;
  }

  move(position: Vector2Like): boolean {
    if (!this.exceeded) {
      this.exceeded =
        Math.hypot(position.x - this.start.x, position.y - this.start.y) > this.thresholdPx;
    }
    return this.exceeded;
  }

  end(): boolean {
    return this.exceeded;
  }
}

/** Advances exponential zoom smoothing and snaps close values without overshooting. */
export function stepZoom(
  current: number,
  target: number,
  deltaMs: number,
  responseSpeed: number,
  epsilon: number,
): number {
  const dt = Math.max(0, deltaMs) / 1000;
  const next = current + (target - current) * (1 - Math.exp(-responseSpeed * dt));
  return Math.abs(target - next) <= epsilon ? target : next;
}

/** Smoothly interpolates a centre target and can be cancelled by user input. */
export class FocusTransition {
  private elapsedMs = 0;
  private cancelled = false;

  constructor(
    private readonly startCenter: Vector2Like,
    private readonly targetCenter: Vector2Like,
    private readonly durationMs: number,
  ) {}

  advance(deltaMs: number): { center: Vector2Like; complete: boolean } {
    if (this.cancelled) return { center: { ...this.startCenter }, complete: true };
    this.elapsedMs += Math.max(0, deltaMs);
    const progress =
      this.durationMs === 0 ? 1 : Math.min(1, this.elapsedMs / this.durationMs);
    const eased = 1 - (1 - progress) ** 3;
    return {
      center: {
        x: this.startCenter.x + (this.targetCenter.x - this.startCenter.x) * eased,
        y: this.startCenter.y + (this.targetCenter.y - this.startCenter.y) * eased,
      },
      complete: progress === 1,
    };
  }

  cancel(): void {
    this.cancelled = true;
  }
}
