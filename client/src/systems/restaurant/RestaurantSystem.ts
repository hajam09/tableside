import { GameEvents } from '../../constants/events';
import { getObjectDef, ObjectCategory } from '../../data/objects';
import type { ObjectDefId } from '../../data/objects';
import type { PlacedObjectRecord } from '../../types/gameState';
import type { GridPosition } from '../../types';
import type { Orientation, PlacementResult } from '../../types/grid';
import { Direction } from '../../utils/direction';
import { eventBus } from '../EventBus';
import { BaseSystem } from '../BaseSystem';
import type { GameStore } from '../GameStore';
import type { GridModel } from '../grid/GridModel';
import type { PlaceableEntityFactory, PlaceableEntityHandle } from '../../entities/EntityFactory';
import { SeatingModel } from './SeatingModel';
import { StationModel } from './StationModel';
import { getSellValue } from '../../data/objectHelpers';
import { selectLevel } from '../selectors';

export { SELL_REFUND_RATIO } from '../../data/objectHelpers';

export type RestaurantPlacementResult =
  | PlacementResult
  | {
      success: false;
      reason: 'INSUFFICIENT_FUNDS' | 'LEVEL_TOO_LOW' | 'NOT_IN_INVENTORY';
    };

export enum RestaurantRemovalFailure {
  UNKNOWN_OBJECT = 'UNKNOWN_OBJECT',
  STATION_BUSY = 'STATION_BUSY',
}

export type RestaurantRemovalResult =
  | { success: true }
  | { success: false; reason: RestaurantRemovalFailure };

/** Keeps the serialisable restaurant state, derived grid occupancy, and entities aligned. */
export class RestaurantSystem extends BaseSystem {
  readonly seating = new SeatingModel();
  readonly stations = new StationModel();
  private readonly entities = new Map<string, PlaceableEntityHandle>();
  private readonly seatCounts = new Map<string, number>();
  private subscribed = false;

  private readonly handleGridChange = (): void => this.rebuildDerivedModels();

  constructor(
    private readonly store: GameStore,
    private readonly grid: GridModel,
    private readonly entityFactory: PlaceableEntityFactory,
  ) {
    super();
  }

  init(): void {
    if (!this.subscribed) {
      eventBus.on(GameEvents.GRID_OBJECT_PLACED, this.handleGridChange);
      eventBus.on(GameEvents.GRID_OBJECT_REMOVED, this.handleGridChange);
      eventBus.on(GameEvents.GRID_OBJECT_MOVED, this.handleGridChange);
      eventBus.on(GameEvents.GRID_AREA_UNLOCKED, this.handleGridChange);
      this.subscribed = true;
    }
    this.rebuildFromState();
  }

  update(): void {}

  tryPlace(
    defId: ObjectDefId,
    origin: GridPosition,
    orientation: Orientation,
    facing?: Direction,
    opts: { source?: 'purchase' | 'inventory' } = {},
  ): RestaurantPlacementResult {
    const source = opts.source ?? 'purchase';
    const definition = getObjectDef(defId);
    if (selectLevel(this.store.getState()) < definition.unlockLevel) {
      return { success: false, reason: 'LEVEL_TOO_LOW' };
    }
    const placement = this.grid.canPlace(origin, definition.footprint, orientation);
    if (!placement.success) return placement;
    if (source === 'inventory' && this.store.getInventoryCount(defId) < 1) {
      return { success: false, reason: 'NOT_IN_INVENTORY' };
    }
    if (source === 'purchase' && this.store.getState().player.coins < definition.cost) {
      return { success: false, reason: 'INSUFFICIENT_FUNDS' };
    }

    const id = crypto.randomUUID();
    const record: PlacedObjectRecord = {
      id,
      defId,
      origin: { ...origin },
      orientation,
      facing:
        definition.category === ObjectCategory.CHAIR || definition.station
          ? (facing ?? Direction.SE)
          : null,
    };
    let saved = false;
    let placed = false;
    let entity: PlaceableEntityHandle | undefined;
    try {
      saved = this.store.addPlacedObject(record);
      if (!saved) throw new Error(`Could not save placed object "${id}".`);
      const result = this.grid.place({
        id,
        origin: record.origin,
        footprint: definition.footprint,
        orientation,
        blocksMovement: definition.blocksMovement,
      });
      if (!result.success) {
        this.store.removePlacedObject(id);
        return result;
      }
      placed = true;
      entity = this.entityFactory.create(record, this.grid, this.stations);
      if (source === 'inventory') {
        if (!this.store.removeInventoryObject(defId)) {
          entity.destroyEntity();
          this.grid.remove(id);
          this.store.removePlacedObject(id);
          return { success: false, reason: 'NOT_IN_INVENTORY' };
        }
      } else if (!this.store.spendCoins(definition.cost)) {
        entity.destroyEntity();
        this.grid.remove(id);
        this.store.removePlacedObject(id);
        return { success: false, reason: 'INSUFFICIENT_FUNDS' };
      }
      this.entities.set(id, entity);
      return { success: true };
    } catch (error) {
      entity?.destroyEntity();
      if (placed) this.grid.remove(id);
      if (saved) this.store.removePlacedObject(id);
      throw error;
    }
  }

  remove(id: string): RestaurantRemovalResult {
    const record = this.store.getPlacedObject(id);
    if (!record) return { success: false, reason: RestaurantRemovalFailure.UNKNOWN_OBJECT };
    if (getObjectDef(record.defId).station && this.store.getCookingJobsForStation(id).length > 0) {
      // Moving or selling busy stations is revisited in RG-29.
      return { success: false, reason: RestaurantRemovalFailure.STATION_BUSY };
    }
    const definition = getObjectDef(record.defId);
    const entity = this.entities.get(id);
    entity?.destroyEntity();
    this.entities.delete(id);
    this.grid.remove(id);
    if (!this.store.removePlacedObject(id)) {
      throw new Error(`Placed object "${id}" disappeared during removal.`);
    }
    // Returning placed items to inventory belongs to RG-29's move/sell flow.
    this.store.addCoins(getSellValue(definition));
    return { success: true };
  }

  rebuildFromState(): void {
    for (const entity of this.entities.values()) entity.destroyEntity();
    this.entities.clear();
    this.grid.clear();

    for (const record of this.store.getState().restaurant.objects) {
      const definition = getObjectDef(record.defId);
      const result = this.grid.place({
        id: record.id,
        origin: { ...record.origin },
        footprint: definition.footprint,
        orientation: record.orientation,
        blocksMovement: definition.blocksMovement,
      });
      if (!result.success) {
        throw new Error(`Unable to rebuild placed object "${record.id}": ${result.reason}.`);
      }
    }
    this.rebuildDerivedModels();
    for (const record of this.store.getState().restaurant.objects) {
      if (this.grid.getObject(record.id)) {
        this.entities.set(
          record.id,
          this.entityFactory.create(record, this.grid, this.stations),
        );
      }
    }
  }

  destroy(): void {
    if (this.subscribed) {
      eventBus.off(GameEvents.GRID_OBJECT_PLACED, this.handleGridChange);
      eventBus.off(GameEvents.GRID_OBJECT_REMOVED, this.handleGridChange);
      eventBus.off(GameEvents.GRID_OBJECT_MOVED, this.handleGridChange);
      eventBus.off(GameEvents.GRID_AREA_UNLOCKED, this.handleGridChange);
      this.subscribed = false;
    }
    for (const entity of this.entities.values()) entity.destroyEntity();
    this.entities.clear();
  }

  private rebuildDerivedModels(): void {
    this.seating.rebuild(this.grid, this.store.getState().restaurant.objects);
    const changedStationIds = this.stations.rebuild(
      this.grid,
      this.store.getState().restaurant.objects,
    );
    if (changedStationIds.length > 0) {
      eventBus.emit(GameEvents.STATIONS_CHANGED, { stationIds: changedStationIds });
    }
    const nextCounts = new Map<string, number>();
    for (const record of this.store.getState().restaurant.objects) {
      const definition = getObjectDef(record.defId);
      if (definition.category !== ObjectCategory.TABLE) continue;
      const count = this.seating.getSeatsForTable(record.id).length;
      nextCounts.set(record.id, count);
      if ((this.seatCounts.get(record.id) ?? 0) !== count) {
        eventBus.emit(GameEvents.TABLE_SEATS_CHANGED, { tableId: record.id, seatCount: count });
      }
    }
    for (const [tableId, count] of this.seatCounts) {
      if (!nextCounts.has(tableId) && count > 0) {
        eventBus.emit(GameEvents.TABLE_SEATS_CHANGED, { tableId, seatCount: 0 });
      }
    }
    this.seatCounts.clear();
    for (const [tableId, count] of nextCounts) this.seatCounts.set(tableId, count);
  }
}
