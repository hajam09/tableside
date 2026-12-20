import Phaser from 'phaser';
import { GameEvents } from '../constants/events';
import {
  DIAMOND_EDGE_INSET,
  GRID_COLS,
  GRID_ROWS,
  SCENE_KEYS,
  TILE_HEIGHT,
  TILE_WIDTH,
} from '../constants/gameConstants';
import { BaseScene } from '@scenes/BaseScene';
import { gameContext } from '@systems/GameContext';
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
import { ObjectInteractionSystem } from '@systems/restaurant/ObjectInteractionSystem';
import { CameraController } from '@systems/camera/CameraController';
import { printRecipeTable } from '../dev/recipeDebug';
import {
  getAllRecipes,
  getRecipe,
  getRecipesUnlockedAtLevel,
} from '@data/recipeHelpers';
import { getAllObjectDefs, getObjectsUnlockedAtLevel } from '@data/objectHelpers';
import { getObjectDef, OBJECT_IDS } from '@data/objects';
import { printObjectTable } from '../dev/objectDebug';
import { validateGameState } from '../systems/stateValidation';
import { selectLevelProgress } from '../systems/selectors';
import { CookingSystem } from '../systems/cooking/CookingSystem';
import { CookingIndicatorSystem } from '../systems/cooking/CookingIndicatorSystem';
import { formatDuration } from '../utils/format';
import { getTimeSinceReady } from '../systems/cooking/cookingRules';
import { CookingStatus } from '../types/cooking';
import { installCookingStoreDevMethod } from '../dev/cookingStoreDebug';
import { getDishStockCapacity } from '../systems/cooking/collectRules';
import { RECIPE_IDS } from '../data/recipes';

export class GameScene extends BaseScene {
  private gridSystem?: GridSystem;
  private restaurantSystem?: RestaurantSystem;
  private placementController?: PlacementController;
  private objectInteraction?: ObjectInteractionSystem;
  private cameraController?: CameraController;
  private systemManager?: SystemManager;
  private cookingSystem?: CookingSystem;
  private cookingIndicators?: CookingIndicatorSystem;
  private hiddenAt: number | null = null;
  private catalogObjectIndex = 0;
  private restaurantNameIndex = 0;

  private readonly addCoinsKey = (): void => {
    if (!gameContext.ui.modalOpen) gameContext.store.addCoins(100);
  };
  private readonly addXpKey = (): void => {
    if (!gameContext.ui.modalOpen) gameContext.store.addXp(50);
  };
  // T advances wall-clock cooking progress; the dev game-speed multiplier does not affect it.
  private readonly advanceTimeKey = (event: KeyboardEvent): void => {
    if (!gameContext.ui.modalOpen) timeService.advance(event.shiftKey ? 3_600_000 : 60_000);
  };
  private readonly togglePauseKey = (): void => {
    if (gameContext.ui.modalOpen) return;
    if (this.systemManager?.isPaused()) {
      this.systemManager.resume();
    } else {
      this.systemManager?.pause();
    }
  };
  private readonly handlePlacementHotkeys = (event: KeyboardEvent): void => {
    if (
      !this.placementController ||
      gameContext.ui.modalOpen ||
      gameContext.ui.modalPointerBlocked
    ) {
      return;
    }
    if (event.code === 'Digit1') this.placementController.startPlacing('table_small');
    if (event.code === 'Digit2') this.placementController.startPlacing('table_large');
    if (event.code === 'Digit3') this.placementController.startPlacing('chair_basic');
    if (event.code === 'Digit4') this.placementController.startPlacing('stove_basic');
  };
  private readonly handleCatalogHotkeys = (event: KeyboardEvent): void => {
    if (
      !import.meta.env.DEV ||
      gameContext.ui.modalOpen ||
      gameContext.ui.modalPointerBlocked
    ) {
      return;
    }
    if (event.code === 'BracketLeft') {
      this.catalogObjectIndex =
        (this.catalogObjectIndex - 1 + OBJECT_IDS.length) % OBJECT_IDS.length;
    } else if (event.code === 'BracketRight') {
      this.catalogObjectIndex = (this.catalogObjectIndex + 1) % OBJECT_IDS.length;
    } else {
      return;
    }
    this.placementController?.startPlacing(OBJECT_IDS[this.catalogObjectIndex]);
  };
  private readonly logSeatsKey = (): void => {
    if (import.meta.env.DEV) console.log(this.restaurantSystem?.seating.getAllSeats() ?? []);
  };
  private readonly logStationsKey = (): void => {
    if (import.meta.env.DEV) console.log(this.restaurantSystem?.stations.getStations() ?? []);
  };
  private readonly printRecipesKey = (): void => {
    if (import.meta.env.DEV) printRecipeTable();
  };
  private readonly printObjectsKey = (): void => {
    if (import.meta.env.DEV) printObjectTable();
  };
  private readonly inventoryKey = (event: KeyboardEvent): void => {
    if (
      !import.meta.env.DEV ||
      gameContext.ui.modalOpen ||
      gameContext.ui.modalPointerBlocked
    ) {
      return;
    }
    const defId =
      this.placementController?.getCurrentTool() ?? OBJECT_IDS[this.catalogObjectIndex];
    if (event.shiftKey) {
      if (!gameContext.store.removeInventoryObject(defId)) {
        console.info(`[Inventory] No ${getObjectDef(defId).name} to remove.`);
      }
    } else {
      gameContext.store.addInventoryObject(defId);
    }
  };
  private readonly renameRestaurantKey = (): void => {
    if (
      !import.meta.env.DEV ||
      gameContext.ui.modalOpen ||
      gameContext.ui.modalPointerBlocked
    ) {
      return;
    }
    const names = ['My Restaurant', 'The Cozy Spoon', 'Maple & Stone'];
    const name = names[this.restaurantNameIndex % names.length];
    this.restaurantNameIndex += 1;
    if (gameContext.store.setRestaurantName(name)) {
      console.info(`[Profile] Restaurant renamed to "${name}".`);
    }
  };
  private readonly cookingJobsKey = (event: KeyboardEvent): void => {
    if (!import.meta.env.DEV || gameContext.ui.modalOpen || !this.cookingSystem) return;
    if (event.shiftKey) {
      this.cookingSystem.clearJobs();
      return;
    }
    console.table(
      gameContext.store.getAllCookingJobs().map((job) => ({
        station: job.stationObjectId,
        slot: job.slotIndex,
        recipe: getRecipe(job.recipeId).name,
        started: new Date(job.startedAt).toLocaleTimeString(),
        duration: formatDuration(job.durationMs),
        remaining: formatDuration(this.cookingSystem?.getProgress(job.id)?.remainingMs ?? 0),
        status: job.status,
        'ready for':
          job.status === CookingStatus.READY
            ? formatDuration(getTimeSinceReady(job, timeService.now()))
            : '',
      })),
    );
  };
  private readonly collectAllDishesKey = (): void => {
    if (!import.meta.env.DEV || gameContext.ui.modalOpen || !this.cookingSystem) return;
    console.info('[Dishes] Collected all ready dishes:', this.cookingSystem.collectAll());
  };
  private readonly removeDishKey = (): void => {
    if (!import.meta.env.DEV || gameContext.ui.modalOpen) return;
    const stock = gameContext.store.getDishStock();
    const recipeId = RECIPE_IDS.find((id) => (stock[id] ?? 0) > 0);
    if (!recipeId) {
      console.info('[Dishes] The dish counter is empty.');
      return;
    }
    gameContext.store.removeDishFromStock(recipeId);
    console.info(`[Dishes] Removed ${getRecipe(recipeId).name} from stock.`);
  };
  private readonly logLevelUpRecipes = (payload: { level: number; delta: number }): void => {
    if (!import.meta.env.DEV) return;
    const unlocked = getRecipesUnlockedAtLevel(payload.level);
    if (unlocked.length > 0) {
      console.info(`[Recipes] Unlocked at level ${payload.level}:`, unlocked.map(({ name }) => name));
    }
    const newObjects = getObjectsUnlockedAtLevel(payload.level);
    if (newObjects.length > 0) {
      console.info(`[Items] Unlocked at level ${payload.level}:`, newObjects.map(({ name }) => name));
    }
  };
  private readonly handleObjectPointerUp = (pointer: Phaser.Input.Pointer): void => {
    if (
      pointer.button === 0 &&
      !gameContext.ui.modalOpen &&
      !gameContext.ui.modalPointerBlocked &&
      !this.cameraController?.wasDragGesture()
    ) {
      this.objectInteraction?.handleClick(this.gridSystem?.getHoveredCell() ?? null);
    }
  };
  private readonly toggleGridLinesKey = (): void => {
    if (this.gridSystem && !gameContext.ui.modalOpen) {
      this.gridLinesVisible = !this.gridLinesVisible;
      this.gridSystem.renderer.setGridLinesVisible(this.gridLinesVisible);
    }
  };
  private readonly unlockAllKey = (): void => {
    if (gameContext.ui.modalOpen) return;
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
      this.input.keyboard?.off('keydown-M', this.printRecipesKey);
      this.input.keyboard?.off('keydown-O', this.printObjectsKey);
      this.input.keyboard?.off('keydown-I', this.inventoryKey);
      this.input.keyboard?.off('keydown-N', this.renameRestaurantKey);
      this.input.keyboard?.off('keydown-J', this.cookingJobsKey);
      this.input.keyboard?.off('keydown-V', this.collectAllDishesKey);
      this.input.keyboard?.off('keydown-B', this.removeDishKey);
      this.input.keyboard?.off('keydown', this.handleCatalogHotkeys);
      eventBus.off(GameEvents.LEVEL_UP, this.logLevelUpRecipes);
    }
    this.input.keyboard?.off('keydown-G', this.toggleGridLinesKey);
    this.input.keyboard?.off('keydown-U', this.unlockAllKey);
    this.input.keyboard?.off('keydown', this.handlePlacementHotkeys);
    this.input.keyboard?.off('keydown-S', this.logSeatsKey);
    this.input.keyboard?.off('keydown-K', this.logStationsKey);
    this.input.off('pointerup', this.handleObjectPointerUp);
    this.systemManager?.destroyAll();
    gameContext.cameraController = null;
    gameContext.gridSystem = null;
    gameContext.restaurantSystem = null;
    gameContext.placementController = null;
    gameContext.cookingSystem = null;
    gameContext.ui.setModalOpen(false);
    gameContext.ui.modalPointerBlocked = false;
    this.gridSystem = undefined;
    this.restaurantSystem = undefined;
    this.placementController = undefined;
    this.cookingSystem = undefined;
    this.cookingIndicators = undefined;
    this.objectInteraction = undefined;
    this.cameraController = undefined;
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
      new EntityFactory(this, (stationObjectId) =>
        gameContext.store.getCookingJobsForStation(stationObjectId).length,
      ),
    );
    this.cookingSystem = new CookingSystem(gameContext.store, this.restaurantSystem.stations);
    this.cookingIndicators = new CookingIndicatorSystem(
      this,
      gameContext.store,
      this.gridSystem.model,
      this.restaurantSystem.stations,
      this.cookingSystem,
    );
    this.cameraController = new CameraController(
      this,
      () => (this.placementController?.getCurrentTool() ?? null) !== null,
      (pointer) => this.gridSystem?.isPointerOverCell(pointer) ?? false,
    );
    this.placementController = new PlacementController(
      this,
      this.gridSystem,
      this.restaurantSystem,
      gameContext.store,
      this.cameraController,
    );
    gameContext.gridSystem = this.gridSystem;
    gameContext.restaurantSystem = this.restaurantSystem;
    gameContext.placementController = this.placementController;
    gameContext.cameraController = this.cameraController;
    this.objectInteraction = new ObjectInteractionSystem(
      this.gridSystem.model,
      (id) => gameContext.store.getPlacedObject(id),
      () => (this.placementController?.getCurrentTool() ?? null) !== null,
      undefined,
      () => gameContext.ui.modalOpen || gameContext.ui.modalPointerBlocked,
    );
    gameContext.cookingSystem = this.cookingSystem;
    this.systemManager.register(this.cameraController, -10);
    this.systemManager.register(this.gridSystem);
    this.systemManager.register(this.restaurantSystem, 10);
    this.systemManager.register(this.cookingSystem, 15);
    this.systemManager.register(this.cookingIndicators, 20);
    this.systemManager.register(this.placementController, 25);
    this.systemManager.register(this.objectInteraction, 30);
    if (import.meta.env.DEV) {
      this.systemManager.register(new HeartbeatSystem());
      window.__game = {
        store: gameContext.store,
        time: timeService,
        systems: this.systemManager,
        recipes: { all: getAllRecipes(), get: getRecipe, print: printRecipeTable },
        objects: { all: getAllObjectDefs(), get: getObjectDef, print: printObjectTable },
        player: {
          get stats() {
            return gameContext.store.getState().stats;
          },
          get progress() {
            const state = gameContext.store.getState();
            return selectLevelProgress(state);
          },
          get inventory() {
            return gameContext.store.getState().inventory.objects;
          },
          validate: () => {
            const result = validateGameState(gameContext.store.getState());
            console.info('[Game state validation]', result);
            return result;
          },
        },
        cooking: {
          start: (stationObjectId, recipeId) => {
            if (!this.cookingSystem) throw new Error('CookingSystem is not initialized.');
            return this.cookingSystem.startCooking(stationObjectId, recipeId);
          },
          jobs: () => gameContext.store.getAllCookingJobs(),
          progress: (jobId) => this.cookingSystem?.getProgress(jobId) ?? null,
          clear: () => this.cookingSystem?.clearJobs(),
          checkNow: () => this.cookingSystem?.checkNow() ?? 0,
          finishNow: (jobId) => {
            const job = gameContext.store.getCookingJob(jobId);
            if (!job) return false;
            const startedAt = Math.max(0, timeService.now() - job.durationMs - 1);
            if (!gameContext.store.replaceCookingJobForDev({ ...job, startedAt })) return false;
            this.cookingSystem?.checkNow();
            return true;
          },
        },
        dishes: {
          stock: () => gameContext.store.getDishStock(),
          add: (recipeId, count) =>
            gameContext.store.addDishToStock(recipeId, count, getDishStockCapacity()),
          remove: (recipeId, count) => gameContext.store.removeDishFromStock(recipeId, count),
          collectAll: () => this.cookingSystem?.collectAll(),
          capacity: getDishStockCapacity,
        },
      };
      this.input.keyboard?.on('keydown-C', this.addCoinsKey);
      this.input.keyboard?.on('keydown-X', this.addXpKey);
      this.input.keyboard?.on('keydown-T', this.advanceTimeKey);
      this.input.keyboard?.on('keydown-P', this.togglePauseKey);
      this.input.keyboard?.on('keydown-O', this.printObjectsKey);
      this.input.keyboard?.on('keydown-I', this.inventoryKey);
      this.input.keyboard?.on('keydown-N', this.renameRestaurantKey);
      this.input.keyboard?.on('keydown-J', this.cookingJobsKey);
      this.input.keyboard?.on('keydown-V', this.collectAllDishesKey);
      this.input.keyboard?.on('keydown-B', this.removeDishKey);
      this.input.keyboard?.on('keydown', this.handleCatalogHotkeys);
    }
    this.systemManager.initAll();
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup);
    if (import.meta.env.DEV) {
      installCookingStoreDevMethod(gameContext.store);
      verifyIsometricProjection();
    }

    // TEMP: replaced by shop in RG-27
    this.input.keyboard?.on('keydown', this.handlePlacementHotkeys);
    if (import.meta.env.DEV) {
      this.input.keyboard?.on('keydown-S', this.logSeatsKey);
      this.input.keyboard?.on('keydown-K', this.logStationsKey);
      this.input.keyboard?.on('keydown-M', this.printRecipesKey);
      eventBus.on(GameEvents.LEVEL_UP, this.logLevelUpRecipes);
    }
    this.input.on('pointerup', this.handleObjectPointerUp);
    this.input.keyboard?.on('keydown-G', this.toggleGridLinesKey);
    this.input.keyboard?.on('keydown-U', this.unlockAllKey);

    this.scene.launch(SCENE_KEYS.UI);
  }

  update(_time: number, delta: number): void {
    this.systemManager?.update(delta);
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
