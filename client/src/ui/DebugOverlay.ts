import Phaser from 'phaser';
import { DepthLayer } from '../constants/depth';
import { gameContext } from '../systems/GameContext';
import { getObjectDef } from '../data/objects';
import { formatCoins } from '../utils/format';
import { selectLevelProgress } from '../systems/selectors';
import { CookingStatus } from '../types/cooking';
import { getDishStockCapacity } from '../systems/cooking/collectRules';

/** Screen-space development HUD; reads game state and systems through shared context. */
export class DebugOverlay {
  private readonly statsText: Phaser.GameObjects.Text;
  private readonly statusText: Phaser.GameObjects.Text;
  private readonly unsubscribeStore: () => void;
  private currentFps = 0;

  constructor(scene: Phaser.Scene) {
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial, sans-serif',
      fontSize: '13px',
      color: '#ffffff',
      backgroundColor: '#1e1e2e',
    };
    this.statsText = scene.add
      .text(12, 12, '', style)
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI);
    this.statusText = scene.add
      .text(12, 34, '', style)
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI);
    this.unsubscribeStore = gameContext.store.subscribe((state) => state, () => this.update(0));
    this.update(0);
  }

  update(delta: number): void {
    if (delta > 0) this.currentFps = 1000 / delta;
    const state = gameContext.store.getState();
    const { coins, gems, level } = state.player;
    const progress = selectLevelProgress(state);
    const camera = gameContext.cameraController;
    const center = camera?.getCenter();
    const hover = gameContext.gridSystem?.getHoveredCell();
    const occupant = hover && gameContext.gridSystem?.model.getOccupant(hover);
    const record = occupant ? gameContext.store.getPlacedObject(occupant) : undefined;
    const seats = record
      ? gameContext.restaurantSystem?.seating.getSeatsForTable(record.id).length
      : undefined;
    const station = occupant
      ? gameContext.restaurantSystem?.stations.getStation(occupant)
      : undefined;
    const stationJobs = station
      ? gameContext.store.getCookingJobsForStation(station.objectId)
      : [];
    const cookingJobs = gameContext.store.getAllCookingJobs();
    const readyJobs = cookingJobs.filter((job) => job.status === CookingStatus.READY).length;
    const tool = gameContext.placementController?.getCurrentTool() ?? 'none';
    const selectedItem = tool === 'none' ? undefined : getObjectDef(tool);
    const inventoryTotal = Object.values(state.inventory.objects).reduce(
      (total, count) => total + (count ?? 0),
      0,
    );
    const selectedInventoryCount =
      selectedItem && tool !== 'none' ? (state.inventory.objects[tool] ?? 0) : 0;
    const selectedCost = selectedInventoryCount > 0
      ? `cost 0 (inventory ${selectedInventoryCount})`
      : `cost ${formatCoins(selectedItem?.cost ?? 0)}`;

    this.statsText.setText(
      `${state.profile.restaurantName}  Coins: ${coins}  Gems: ${gems}  XP: ${progress.xpIntoLevel} / ${progress.xpNeeded} (${Math.round(progress.ratio * 100)}%)  Level: ${level}  Inventory: ${inventoryTotal}  FPS: ${this.currentFps.toFixed(0)}`,
    );
    this.statusText.setText(
      [
        `Item: ${selectedItem ? `${selectedItem.name} ${selectedCost} unlock ${selectedItem.unlockLevel} ambience ${selectedItem.ambience ?? 0}` : 'none'}  Seats: ${seats ?? 'no table'}`,
        `Station: ${station ? `${station.status} work (${station.workCell.col},${station.workCell.row}) slots ${station.slots}` : 'no station'}`,
        `Cooking: ${cookingJobs.length} jobs (${readyJobs} ready) | Dishes: ${gameContext.store.getTotalDishCount()}/${getDishStockCapacity()}${station ? `  Hovered station: ${stationJobs.length}/${station.slots}` : ''}`,
        `Hover: ${hover ? `${hover.col},${hover.row}` : 'none'}  Zoom: ${camera?.getZoom().toFixed(2) ?? '1.00'}`,
        `Camera: ${center ? `${center.x.toFixed(0)},${center.y.toFixed(0)}` : 'n/a'}  Drag: ${camera?.isDragging() ? 'yes' : 'no'}`,
      ].join('\n'),
    );
  }

  destroy(): void {
    this.unsubscribeStore();
    this.statsText.destroy();
    this.statusText.destroy();
  }
}
