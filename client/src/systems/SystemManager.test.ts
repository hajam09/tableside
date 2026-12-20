import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BaseSystem } from './BaseSystem';
import { SystemManager } from './SystemManager';
import { TimeService } from './TimeService';

class TestSystem extends BaseSystem {
  constructor(
    private readonly onUpdate: (delta: number) => void = () => undefined,
    private readonly onInit: () => void = () => undefined,
    private readonly onDestroy: () => void = () => undefined,
  ) {
    super();
  }

  init(): void {
    this.onInit();
  }

  update(delta: number): void {
    this.onUpdate(delta);
  }

  destroy(): void {
    this.onDestroy();
  }
}

describe('SystemManager', () => {
  let time: TimeService;
  let manager: SystemManager;

  beforeEach(() => {
    time = new TimeService();
    manager = new SystemManager(time);
  });

  it('updates systems by priority and then registration order', () => {
    const order: string[] = [];
    manager.register(new TestSystem(() => order.push('late')), 2);
    manager.register(new TestSystem(() => order.push('first')), 1);
    manager.register(new TestSystem(() => order.push('second')), 1);

    manager.update(16);

    expect(order).toEqual(['first', 'second', 'late']);
  });

  it('clamps frame delta to 100 ms before applying game speed', () => {
    const onUpdate = vi.fn();
    time.setGameSpeed(2);
    manager.register(new TestSystem(onUpdate));

    manager.update(500);

    expect(onUpdate).toHaveBeenCalledWith(200);
  });

  it('skips updates while paused', () => {
    const onUpdate = vi.fn();
    manager.register(new TestSystem(onUpdate));
    manager.pause();

    manager.update(16);

    expect(manager.isPaused()).toBe(true);
    expect(onUpdate).not.toHaveBeenCalled();
    manager.resume();
    manager.update(16);
    expect(onUpdate).toHaveBeenCalledOnce();
  });

  it('continues updating other systems after a system throws', () => {
    const onUpdate = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    manager.register(new TestSystem(() => {
      throw new Error('test failure');
    }));
    manager.register(new TestSystem(onUpdate));

    manager.update(16);

    expect(onUpdate).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });
});
