import { getAllObjectDefs, getSellValue } from '../data/objectHelpers';
import { getShopTab } from '../data/objects';
import { formatCoins } from '../utils/format';

export function printObjectTable(): void {
  console.table(
    getAllObjectDefs().map((def) => ({
      name: def.name,
      tab: getShopTab(def.category),
      footprint: `${def.footprint.cols}x${def.footprint.rows}`,
      cost: formatCoins(def.cost),
      unlockLevel: def.unlockLevel,
      sellValue: formatCoins(getSellValue(def)),
      ambience: def.ambience ?? 0,
      slotsOrSeats: def.station?.slots ?? def.maxSeats ?? '-',
    })),
  );
}
