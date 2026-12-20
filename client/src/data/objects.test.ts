import { describe, expect, it } from 'vitest';
import { OBJECT_CATALOG, ObjectCategory, StationType } from './objects';

describe('object catalog', () => {
  it('defines a station with at least one slot for every stove-category object', () => {
    const stoves = Object.values(OBJECT_CATALOG).filter(
      (definition) => definition.category === ObjectCategory.STOVE,
    );
    expect(stoves.length).toBeGreaterThan(0);
    for (const stove of stoves) {
      expect(stove.station).toBeDefined();
      expect(stove.station?.type).toBe(StationType.STOVE);
      expect(stove.station?.slots).toBeGreaterThanOrEqual(1);
    }
  });
});
