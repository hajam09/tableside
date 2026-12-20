import { describe, expect, it, vi } from 'vitest';
import { TimeService } from './TimeService';

describe('TimeService', () => {
  it('applies development offsets and advances wall-clock time', () => {
    vi.spyOn(Date, 'now').mockReturnValue(10_000);
    const time = new TimeService();

    time.setDevOffset(500);
    expect(time.now()).toBe(10_500);
    time.advance(1_000);
    expect(time.now()).toBe(11_500);

    vi.restoreAllMocks();
  });

  it('does not let game speed affect wall-clock timestamps', () => {
    vi.spyOn(Date, 'now').mockReturnValue(20_000);
    const time = new TimeService();
    time.setGameSpeed(4);
    expect(time.now()).toBe(20_000);
    expect(time.getGameSpeed()).toBe(4);

    vi.restoreAllMocks();
  });
});
