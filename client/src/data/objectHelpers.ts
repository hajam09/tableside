import type { PlacedObjectRecord } from '../types/gameState';
import {
  getObjectDef,
  getShopTab,
  OBJECT_IDS,
  ObjectCategory,
  OBJECT_CATALOG,
  ShopTab,
} from './objects';
import type { ObjectDefinition } from './objects';

export const SELL_REFUND_RATIO = 0.5;

export interface ShopItemView {
  def: ObjectDefinition;
  unlocked: boolean;
  unlockLevel: number;
}

export function getAllObjectDefs(): ReadonlyArray<ObjectDefinition> {
  return OBJECT_IDS.map((id) => OBJECT_CATALOG[id]);
}

export function isObjectUnlocked(def: ObjectDefinition, playerLevel: number): boolean {
  return playerLevel >= def.unlockLevel;
}

export function getShopItems(
  tab: ShopTab,
  playerLevel: number,
  opts?: { includeLocked?: boolean },
): ShopItemView[] {
  return getAllObjectDefs()
    .filter((def) => getShopTab(def.category) === tab && def.purchasable)
    .filter((def) => opts?.includeLocked !== false || isObjectUnlocked(def, playerLevel))
    .map((def) => ({
      def,
      unlocked: isObjectUnlocked(def, playerLevel),
      unlockLevel: def.unlockLevel,
    }))
    .sort((first, second) => first.def.sortOrder - second.def.sortOrder);
}

export function getObjectsUnlockedAtLevel(level: number): ObjectDefinition[] {
  return getAllObjectDefs().filter((def) => def.purchasable && def.unlockLevel === level);
}

export function getNextObjectUnlock(playerLevel: number): ObjectDefinition | null {
  return (
    getAllObjectDefs()
      .filter((def) => def.purchasable && def.unlockLevel > playerLevel)
      .sort((first, second) => first.unlockLevel - second.unlockLevel)[0] ?? null
  );
}

export function canAffordObject(def: ObjectDefinition, coins: number): boolean {
  return coins >= def.cost;
}

export function getSellValue(def: ObjectDefinition): number {
  return Math.floor(def.cost * SELL_REFUND_RATIO);
}

export function getSeatCapacity(def: ObjectDefinition): number {
  return def.category === ObjectCategory.TABLE ? (def.maxSeats ?? 0) : 0;
}

export function getTotalAmbience(records: readonly PlacedObjectRecord[]): number {
  return records.reduce((total, record) => total + (getObjectDef(record.defId).ambience ?? 0), 0);
}
