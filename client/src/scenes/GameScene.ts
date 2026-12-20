import Phaser from 'phaser';
import { DepthLayer } from '../constants/depth';
import { GameEvents } from '../constants/events';
import {
  DIAMOND_EDGE_INSET,
  GRID_COLS,
  GRID_ROWS,
  HOVER_TEXT_OFFSET,
  SCENE_KEYS,
  TILE_HEIGHT,
  TILE_WIDTH,
} from '../constants/gameConstants';
import { BaseScene } from '@scenes/BaseScene';
import { gameContext } from '@systems/GameContext';
import { GameStore } from '@systems/GameStore';
import { HeartbeatSystem } from '@systems/HeartbeatSystem';
import { GridSystem } from '@systems/grid/GridSystem';
import type { GridPosition } from '../types';
import { SystemManager } from '@systems/SystemManager';
import { timeService } from '@systems/TimeService';
import { eventBus } from '@systems/EventBus';
import { gridToWorld, isInBounds, worldToGrid } from '@utils/math';
import { RestaurantSystem } from '@systems/restaurant/RestaurantSystem';
import { PlacementController } from '@systems/restaurant/PlacementController';
import { EntityFactory } from '@entities/EntityFactory';
import { getObjectDef, ObjectCategory } from '@data/objects';
import { ObjectInteractionSystem } from '@systems/restaurant/ObjectInteractionSystem';
import { StationStatus } from '@systems/restaurant/StationModel';
const DEBUG_TEXT_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'Arial, sans-serif',
  fontSize: '16px',
  color: '#ffffff',
  backgroundColor: '#1e1e2e',
};

export class GameScene extends BaseScene {
  private gridSystem?: GridSystem;
  private toolText?: Phaser.GameObjects.Text;
  private restaurantSystem?: RestaurantSystem;
  private placementController?: PlacementController;
  private objectInteraction?: ObjectInteractionSystem;
  private debugText?: Phaser.GameObjects.Text;
  private systemManager?: SystemManager;
  private hiddenAt: number | null = null;
  private debugUnsubscribe?: () => void;
  private currentFps = 0;

  private readonly addCoinsKey = (): void => gameContext.store.addCoins(100);
  private readonly addXpKey = (): void => gameContext.store.addXp(50);
  private readonly advanceTimeKey = (): void => timeService.advance(60_000);
  private readonly togglePauseKey = (): void => {
    if (this.systemManager?.isPaused()) {
      this.systemManager.resume();
    } else {
      this.systemManager?.pause();
    }
  };
  private readonly handlePlacementHotkeys = (event: KeyboardEvent): void => {
    if (!this.placementController) return;
    if (event.code === 'Digit1') this.placementController.startPlacing('table_small');
    if (event.code === 'Digit2') this.placementController.startPlacing('table_large');
    if (event.code === 'Digit3') this.placementController.startPlacing('chair_basic');
    if (event.code === 'Digit4') this.placementController.startPlacing('stove_basic');
  };
  private readonly logSeatsKey = (): void => {
    if (import.meta.env.DEV) console.log(this.restaurantSystem?.seating.getAllSeats() ?? []);
  };
  private readonly logStationsKey = (): void => {
    if (import.meta.env.DEV) console.log(this.restaurantSystem?.stations.getStations() ?? []);
  };
  private readonly handleObjectPointerDown = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.button === 0) {
      this.objectInteraction?.handleClick(this.gridSystem?.getHoveredCell() ?? null);
    }
  };
  private readonly handleObjectClicked = (payload: {
    objectId: string;
    category: ObjectCategory;
    cell: GridPosition;
  }): void => {
    if (payload.category !== ObjectCategory.STOVE || !this.restaurantSystem) return;
    const station = this.restaurantSystem.stations.getStation(payload.objectId);
    if (!station) return;
    console.info('[Station clicked]', station);
    const world = gridToWorld(payload.cell);
    const text = this.add
      .text(
        world.x,
        world.y - 48,
        station.status === StationStatus.READY
          ? `Stove: ${station.slots} slots, READY`
          : `Stove: ${station.slots} slots, BLOCKED`,
        { fontFamily: 'Arial, sans-serif', fontSize: '14px', color: '#ffffff' },
      )
      .setOrigin(0.5)
      .setDepth(DepthLayer.EFFECT);
    this.time.delayedCall(1_500, () => text.destroy());
  };
  private readonly toggleGridLinesKey = (): void => {
    if (this.gridSystem) {
      this.gridLinesVisible = !this.gridLinesVisible;
      this.gridSystem.renderer.setGridLinesVisible(this.gridLinesVisible);
    }
  };
  private readonly unlockAllKey = (): void => {
    this.gridSystem?.model.unlockArea({
      minCol: 0,
      maxCol: GRID_COLS - 1,
      minRow: 0,
      maxRow: GRID_ROWS - 1,
    });
  };
  private readonly cleanup = (): void => {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (import.meta.env.DEV) {
      this.input.keyboard?.off('keydown-C', this.addCoinsKey);
      this.input.keyboard?.off('keydown-X', this.addXpKey);
      this.input.keyboard?.off('keydown-T', this.advanceTimeKey);
      this.input.keyboard?.off('keydown-P', this.togglePauseKey);
    }
    this.input.keyboard?.off('keydown-G', this.toggleGridLinesKey);
    this.input.keyboard?.off('keydown-U', this.unlockAllKey);
    this.input.keyboard?.off('keydown', this.handlePlacementHotkeys);
    this.input.keyboard?.off('keydown-S', this.logSeatsKey);
    this.input.keyboard?.off('keydown-K', this.logStationsKey);
    this.input.off('pointerdown', this.handleObjectPointerDown);
    eventBus.off(GameEvents.OBJECT_CLICKED, this.handleObjectClicked);
    this.debugUnsubscribe?.();
    this.debugUnsubscribe = undefined;
    this.systemManager?.destroyAll();
    this.gridSystem = undefined;
    this.restaurantSystem = undefined;
    this.placementController = undefined;
    this.objectInteraction = undefined;
    if (gameContext.systemManager === this.systemManager) {
      gameContext.systemManager = null;
    }
    if (import.meta.env.DEV) {
      delete window.__game;
    }
    this.systemManager = undefined;
    this.hiddenAt = null;
    this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.off(Phaser.Scenes.Events.DESTROY, this.cleanup);
  };
  private readonly handleVisibilityChange = (): void => {
    const manager = this.systemManager;
    if (!manager) {
      return;
    }
    if (document.hidden) {
      if (this.hiddenAt === null) {
        this.hiddenAt = timeService.now();
        manager.pause();
      }
      return;
    }

    if (this.hiddenAt !== null) {
      const millisecondsAway = timeService.now() - this.hiddenAt;
      this.hiddenAt = null;
      manager.resume();
      eventBus.emit(GameEvents.TAB_RESUMED, { millisecondsAway });
      if (import.meta.env.DEV) {
        console.info(`[Game] TAB_RESUMED after ${millisecondsAway}ms away`);
      }
    }
  };
  private gridLinesVisible = false;

  constructor() {
    super(SCENE_KEYS.GAME);
  }

  protected override onCreate(): void {
    console.log('GameScene started');
    this.systemManager = new SystemManager(timeService);
    gameContext.systemManager = this.systemManager;
    this.gridSystem = new GridSystem(this);
    this.restaurantSystem = new RestaurantSystem(
      gameContext.store,
      this.gridSystem.model,
      new EntityFactory(this),
    );
    this.placementController = new PlacementController(
      this,
      this.gridSystem,
      this.restaurantSystem,
      gameContext.store,
    );
    this.objectInteraction = new ObjectInteractionSystem(
      this.gridSystem.model,
      (id) => gameContext.store.getPlacedObject(id),
      () => (this.placementController?.getCurrentTool() ?? null) !== null,
    );
    this.systemManager.register(this.gridSystem);
    this.systemManager.register(this.restaurantSystem, 10);
    this.systemManager.register(this.placementController, 20);
    this.systemManager.register(this.objectInteraction, 30);
    if (import.meta.env.DEV) {
      this.systemManager.register(new HeartbeatSystem());
      window.__game = { store: gameContext.store, time: timeService, systems: this.systemManager };
      this.createDebugPanel(gameContext.store);
      this.input.keyboard?.on('keydown-C', this.addCoinsKey);
      this.input.keyboard?.on('keydown-X', this.addXpKey);
      this.input.keyboard?.on('keydown-T', this.advanceTimeKey);
      this.input.keyboard?.on('keydown-P', this.togglePauseKey);
    }
    this.systemManager.initAll();
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup);
    if (import.meta.env.DEV) {
      verifyIsometricProjection();
    }

    this.toolText = this.add
      .text(HOVER_TEXT_OFFSET, HOVER_TEXT_OFFSET + 28, '', DEBUG_TEXT_STYLE)
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI);

    // TEMP: replaced by shop in RG-27
    this.input.keyboard?.on('keydown', this.handlePlacementHotkeys);
    if (import.meta.env.DEV) {
      this.input.keyboard?.on('keydown-S', this.logSeatsKey);
      this.input.keyboard?.on('keydown-K', this.logStationsKey);
      // TEMP: replaced by cooking UI in RG-12
      eventBus.on(GameEvents.OBJECT_CLICKED, this.handleObjectClicked);
    }
    this.input.on('pointerdown', this.handleObjectPointerDown);
    this.input.keyboard?.on('keydown-G', this.toggleGridLinesKey);
    this.input.keyboard?.on('keydown-U', this.unlockAllKey);

    this.scene.launch(SCENE_KEYS.UI);
  }

  update(_time: number, delta: number): void {
    this.systemManager?.update(delta);
    if (import.meta.env.DEV && this.debugText) {
      this.currentFps = delta > 0 ? 1_000 / delta : 0;
      this.updateDebugPanel(gameContext.store);
    }
    if (!this.toolText || !this.gridSystem || !this.placementController || !this.restaurantSystem) {
      return;
    }

    const position = this.gridSystem?.getHoveredCell() ?? null;
    if (!position) {
      this.toolText.setText(this.getToolStatus('no table'));
      return;
    }

    const occupant = this.gridSystem.model.getOccupant(position);
    const record = occupant ? gameContext.store.getPlacedObject(occupant) : undefined;
    const isTable = record && getObjectDef(record.defId).category === ObjectCategory.TABLE;
    const seatCount = isTable
      ? this.restaurantSystem.seating.getSeatsForTable(record.id).length
      : 'no table';
    const station = occupant ? this.restaurantSystem.stations.getStation(occupant) : undefined;
    const stationStatus = station
      ? `${station.status} work (${station.workCell.col},${station.workCell.row}) slots ${station.slots}`
      : 'no station';
    this.toolText.setText(this.getToolStatus(String(seatCount), stationStatus));
  }

  private createDebugPanel(store: GameStore): void {
    this.debugText = this.add
      .text(12, 12, '', { ...DEBUG_TEXT_STYLE, fontSize: '13px' })
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI);
    this.updateDebugPanel(store);
    this.debugUnsubscribe = store.subscribe((state) => state.player, () => {
      this.updateDebugPanel(store);
    });
  }

  private updateDebugPanel(store: GameStore): void {
    const { coins, xp, level } = store.getState().player;
    this.debugText?.setText(
      `Coins: ${coins}  XP: ${xp}  Level: ${level}  FPS: ${this.currentFps.toFixed(0)}`,
    );
  }

  private getToolStatus(seats: string, station = 'no station'): string {
    const tool = this.placementController?.getCurrentTool() ?? 'none';
    const coins = gameContext.store.getState().player.coins;
    return `Tool: ${tool}  Coins: ${coins}  Seats: ${seats}  Station: ${station}`;
  }
}

function verifyIsometricProjection(): void {
  const corners = [
    { x: 0, y: -TILE_HEIGHT / 2 + DIAMOND_EDGE_INSET },
    { x: TILE_WIDTH / 2 - DIAMOND_EDGE_INSET, y: 0 },
    { x: 0, y: TILE_HEIGHT / 2 - DIAMOND_EDGE_INSET },
    { x: -TILE_WIDTH / 2 + DIAMOND_EDGE_INSET, y: 0 },
  ] as const;
  let failures = 0;

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const position = { col, row };
      const center = gridToWorld(position);
      const centerResult = worldToGrid(center.x, center.y);
      if (!samePosition(position, centerResult)) {
        failures += 1;
      }

      for (const corner of corners) {
        const cornerResult = worldToGrid(center.x + corner.x, center.y + corner.y);
        if (!samePosition(position, cornerResult)) {
          failures += 1;
        }
      }
    }
  }

  if (failures > 0) {
    console.error(`Isometric projection check failed: ${failures} point(s) mapped incorrectly.`);
  } else {
    console.info(
      `Isometric projection check passed for ${GRID_COLS * GRID_ROWS} tiles, centres and corners.`,
    );
  }
}

function samePosition(first: GridPosition, second: GridPosition): boolean {
  return first.col === second.col && first.row === second.row && isInBounds(second);
}
