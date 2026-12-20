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
import { ImageKeys } from '@data/assetManifest';
import { BaseScene } from '@scenes/BaseScene';
import { gameContext } from '@systems/GameContext';
import { GameStore } from '@systems/GameStore';
import { HeartbeatSystem } from '@systems/HeartbeatSystem';
import { GridSystem } from '@systems/grid/GridSystem';
import { CellState } from '../types/grid';
import type { Footprint, Orientation } from '../types/grid';
import type { GridPosition } from '../types';
import { SystemManager } from '@systems/SystemManager';
import { timeService } from '@systems/TimeService';
import { eventBus } from '@systems/EventBus';
import { getIsoDepth, gridToWorld, isInBounds, worldToGrid } from '@utils/math';
import { placeOnGrid } from '@utils/isoSprite';

const DEMO_FOOTPRINTS: readonly Footprint[] = [
  { cols: 1, rows: 1 },
  { cols: 2, rows: 1 },
  { cols: 2, rows: 2 },
];
const DEBUG_TEXT_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'Arial, sans-serif',
  fontSize: '16px',
  color: '#ffffff',
  backgroundColor: '#1e1e2e',
};

export class GameScene extends BaseScene {
  private gridSystem?: GridSystem;
  private hoverText?: Phaser.GameObjects.Text;
  private debugText?: Phaser.GameObjects.Text;
  private systemManager?: SystemManager;
  private readonly placedSprites = new Map<string, Phaser.GameObjects.Image>();
  private previewFootprintIndex = 0;
  private previewOrientation: Orientation = 0;
  private nextObjectId = 1;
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
  private readonly rotatePreviewKey = (): void => {
    this.previewOrientation = this.previewOrientation === 0 ? 1 : 0;
  };
  private readonly cycleFootprintKey = (): void => {
    this.previewFootprintIndex = (this.previewFootprintIndex + 1) % DEMO_FOOTPRINTS.length;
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
  private readonly handlePointerDown = (pointer: Phaser.Input.Pointer): void => {
    const position = this.gridSystem?.getHoveredCell();
    if (!position || !this.gridSystem) {
      return;
    }
    if (pointer.button === 2) {
      const occupantId = this.gridSystem.model.getOccupant(position);
      if (occupantId && this.gridSystem.model.remove(occupantId)) {
        this.placedSprites.get(occupantId)?.destroy();
        this.placedSprites.delete(occupantId);
      }
      return;
    }
    if (pointer.button !== 0) {
      return;
    }

    const footprint = DEMO_FOOTPRINTS[this.previewFootprintIndex];
    const id = `table-${this.nextObjectId}`;
    const result = this.gridSystem.model.place({
      id,
      origin: position,
      footprint,
      orientation: this.previewOrientation,
      blocksMovement: true,
    });
    if (result.success) {
      this.nextObjectId += 1;
      this.renderPlacedObject(id, position, footprint, this.previewOrientation);
    }
  };
  private readonly cleanup = (): void => {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (import.meta.env.DEV) {
      this.input.keyboard?.off('keydown-C', this.addCoinsKey);
      this.input.keyboard?.off('keydown-X', this.addXpKey);
      this.input.keyboard?.off('keydown-T', this.advanceTimeKey);
      this.input.keyboard?.off('keydown-P', this.togglePauseKey);
    }
    this.input.keyboard?.off('keydown-R', this.rotatePreviewKey);
    this.input.keyboard?.off('keydown-F', this.cycleFootprintKey);
    this.input.keyboard?.off('keydown-G', this.toggleGridLinesKey);
    this.input.keyboard?.off('keydown-U', this.unlockAllKey);
    this.input.off('pointerdown', this.handlePointerDown);
    this.debugUnsubscribe?.();
    this.debugUnsubscribe = undefined;
    this.systemManager?.destroyAll();
    for (const sprite of this.placedSprites.values()) {
      sprite.destroy();
    }
    this.placedSprites.clear();
    this.gridSystem = undefined;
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
    this.systemManager.register(this.gridSystem);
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

    this.hoverText = this.add
      .text(HOVER_TEXT_OFFSET, HOVER_TEXT_OFFSET, '', DEBUG_TEXT_STYLE)
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI);

    // TEMP: remove in RG-6
    this.gridSystem.renderer.showPreview(
      { col: 0, row: 0 },
      DEMO_FOOTPRINTS[this.previewFootprintIndex],
      this.previewOrientation,
    );
    this.input.on('pointerdown', this.handlePointerDown);
    this.input.keyboard?.on('keydown-R', this.rotatePreviewKey);
    this.input.keyboard?.on('keydown-F', this.cycleFootprintKey);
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
    if (!this.hoverText) {
      return;
    }

    const position = this.gridSystem?.getHoveredCell() ?? null;
    this.gridSystem?.renderer.showPreview(
      position ?? { col: 0, row: 0 },
      DEMO_FOOTPRINTS[this.previewFootprintIndex],
      this.previewOrientation,
    );
    if (!position) {
      this.hoverText.setText('outside grid');
      return;
    }

    const cell = this.gridSystem?.model.getCell(position);
    const occupant = cell?.occupantId ?? 'none';
    const state = cell?.state ?? CellState.VOID;
    this.hoverText.setText(
      `col ${position.col}, row ${position.row}  ${state}  occupant: ${occupant}`,
    );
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

  private renderPlacedObject(
    id: string,
    origin: GridPosition,
    footprint: Footprint,
    orientation: Orientation,
  ): void {
    if (!this.gridSystem) {
      return;
    }
    const front = this.gridSystem.model.getFrontCell(origin, footprint, orientation);
    const sprite = placeOnGrid(this.add.image(0, 0, ImageKeys.TABLE), origin, 'object').setDepth(
      getIsoDepth(front, DepthLayer.OBJECT),
    );
    this.placedSprites.set(id, sprite);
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
