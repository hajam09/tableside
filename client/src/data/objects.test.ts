import { describe, expect, it } from 'vitest';
import { ImageKeys } from './assetManifest';
import {
  getShopTab,
  OBJECT_CATALOG,
  OBJECT_IDS,
  ObjectCategory,
  ShopTab,
} from './objects';
import {
  canAffordObject,
  getAllObjectDefs,
  getNextObjectUnlock,
  getObjectsUnlockedAtLevel,
  getSeatCapacity,
  getSellValue,
  getShopItems,
  getTotalAmbience,
  isObjectUnlocked,
} from './objectHelpers';
import { getPlaceholderTextureKeys } from '../systems/PlaceholderTextures';

const defs = getAllObjectDefs();

describe('object catalog', () => {
  it('uses unique snake_case ids that match keys and orders unique sort positions per tab', () => {
    const ids = Object.keys(OBJECT_CATALOG);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [key, def] of Object.entries(OBJECT_CATALOG)) {
      expect(def.id).toBe(key);
      expect(key).toMatch(/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/);
      expect(Number.isInteger(def.cost)).toBe(true);
      expect(def.cost).toBeGreaterThan(0);
      expect(Number.isInteger(def.unlockLevel)).toBe(true);
      expect(def.unlockLevel).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(def.footprint.cols)).toBe(true);
      expect(Number.isInteger(def.footprint.rows)).toBe(true);
      expect(def.footprint.cols).toBeGreaterThanOrEqual(1);
      expect(def.footprint.rows).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(def.sortOrder)).toBe(true);
      expect(def.purchasable).toBe(true);
    }

    for (const tab of Object.values(ShopTab)) {
      const tabDefs = defs.filter((def) => getShopTab(def.category) === tab);
      const sortOrders = tabDefs.map((def) => def.sortOrder);
      expect(new Set(sortOrders).size).toBe(sortOrders.length);
    }
  });

  it('validates category metadata and texture/icon placeholder coverage', () => {
    const imageKeys = Object.values(ImageKeys);
    const generatedKeys = getPlaceholderTextureKeys();
    for (const def of defs) {
      expect(imageKeys).toContain(def.textureKey);
      expect(imageKeys).toContain(def.iconKey);
      expect(generatedKeys).toContain(def.textureKey);
      expect(generatedKeys).toContain(def.iconKey);
      if (def.category === ObjectCategory.TABLE) {
        expect(def.maxSeats).toBeGreaterThanOrEqual(1);
      }
      if (def.category === ObjectCategory.STOVE) {
        expect(def.station).toBeDefined();
        expect(def.station?.slots).toBeGreaterThanOrEqual(1);
      }
      if (def.category === ObjectCategory.DECOR) {
        expect(def.station).toBeUndefined();
        expect(def.maxSeats).toBeUndefined();
      }
    }
  });

  it('provides level-one shop items in every tab except decor', () => {
    for (const tab of [ShopTab.TABLES, ShopTab.CHAIRS, ShopTab.KITCHEN]) {
      expect(getShopItems(tab, 1, { includeLocked: false }).length).toBeGreaterThan(0);
    }
    expect(getShopItems(ShopTab.DECOR, 1)).toHaveLength(3);
    expect(getShopItems(ShopTab.DECOR, 1).every(({ unlocked }) => !unlocked)).toBe(true);
  });

  it('gives the double stove four station slots', () => {
    expect(OBJECT_CATALOG.stove_double.station?.slots).toBe(4);
  });

  it('includes every item exactly once ordered by tab and sortOrder', () => {
    expect(OBJECT_IDS).toHaveLength(10);
    expect(new Set(OBJECT_IDS).size).toBe(10);
    const expected = [...defs].sort((a, b) => {
      const tabOrder = Object.values(ShopTab);
      return (
        tabOrder.indexOf(getShopTab(a.category)) - tabOrder.indexOf(getShopTab(b.category)) ||
        a.sortOrder - b.sortOrder
      );
    });
    expect(OBJECT_IDS.map((id) => OBJECT_CATALOG[id])).toEqual(expected);
  });
});

describe('object catalog helpers', () => {
  it.each([
    [ShopTab.TABLES, 1, ['table_small', 'table_large']],
    [ShopTab.TABLES, 3, ['table_small', 'table_large']],
    [ShopTab.TABLES, 12, ['table_small', 'table_large', 'table_family']],
    [ShopTab.CHAIRS, 1, ['chair_basic']],
    [ShopTab.CHAIRS, 3, ['chair_basic', 'chair_cushioned']],
    [ShopTab.CHAIRS, 12, ['chair_basic', 'chair_cushioned']],
    [ShopTab.KITCHEN, 1, ['stove_basic']],
    [ShopTab.KITCHEN, 3, ['stove_basic']],
    [ShopTab.KITCHEN, 12, ['stove_basic', 'stove_double']],
    [ShopTab.DECOR, 1, []],
    [ShopTab.DECOR, 3, ['plant_small', 'floor_lamp']],
    [ShopTab.DECOR, 12, ['plant_small', 'floor_lamp', 'fountain']],
  ])('filters tab %s at level %i, retaining locked items by default', (tab, level, unlockedIds) => {
    const allItems = getShopItems(tab, level);
    expect(allItems.map(({ def }) => def.id)).toEqual(
      defs.filter((def) => getShopTab(def.category) === tab).map((def) => def.id),
    );
    expect(allItems.filter(({ unlocked }) => unlocked).map(({ def }) => def.id)).toEqual(unlockedIds);
    expect(getShopItems(tab, level, { includeLocked: false }).map(({ def }) => def.id)).toEqual(
      unlockedIds,
    );
    expect(allItems.map(({ def }) => def.sortOrder)).toEqual(
      [...allItems.map(({ def }) => def.sortOrder)].sort((a, b) => a - b),
    );
  });

  it('finds exact and next unlocks in level order', () => {
    expect(getObjectsUnlockedAtLevel(3).map((def) => def.id)).toEqual([
      'chair_cushioned',
      'floor_lamp',
    ]);
    expect(getNextObjectUnlock(1)?.id).toBe('plant_small');
    expect(getNextObjectUnlock(12)).toBeNull();
    expect(isObjectUnlocked(OBJECT_CATALOG.chair_cushioned, 2)).toBe(false);
    expect(isObjectUnlocked(OBJECT_CATALOG.chair_cushioned, 3)).toBe(true);
  });

  it('calculates affordability, integer sell values, seats and total ambience', () => {
    expect(canAffordObject(OBJECT_CATALOG.table_small, 50)).toBe(true);
    expect(canAffordObject(OBJECT_CATALOG.table_small, 49)).toBe(false);
    expect(getSellValue(OBJECT_CATALOG.table_small)).toBe(25);
    expect(getSellValue(OBJECT_CATALOG.chair_cushioned)).toBe(22);
    expect(getSeatCapacity(OBJECT_CATALOG.table_family)).toBe(8);
    expect(getSeatCapacity(OBJECT_CATALOG.stove_basic)).toBe(0);
    expect(
      getTotalAmbience([
        placed('table_family', 'ambience-family'),
        placed('chair_cushioned', 'ambience-chair'),
        placed('plant_small', 'ambience-plant'),
      ]),
    ).toBe(5);
  });
});

function placed(defId: keyof typeof OBJECT_CATALOG, id: string) {
  return { id, defId, origin: { col: 5, row: 5 }, orientation: 0 as const, facing: null };
}
