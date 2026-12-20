import Phaser from 'phaser';
import { DepthLayer } from '../constants/depth';
import { GameEvents } from '../constants/events';
import {
  CHARACTER_FOOT_OFFSET,
  CUSTOMER_WALK_DURATION_MS,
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
import { IsoPicker } from '@systems/IsoPicker';
import { SystemManager } from '@systems/SystemManager';
import { timeService } from '@systems/TimeService';
import { eventBus } from '@systems/EventBus';
import type { GridPosition } from '../types';
import { getIsoDepth, gridToWorld, isInBounds, worldToGrid } from '@utils/math';
import { placeOnGrid } from '@utils/isoSprite';

const TABLE_POSITION: GridPosition = { col: 5, row: 5 };
const CHAIR_POSITIONS: readonly GridPosition[] = [
  { col: 6, row: 5 },
  { col: 5, row: 6 },
];
const STOVE_POSITION: GridPosition = { col: 3, row: 3 };
const CUSTOMER_START: GridPosition = { col: 3, row: 5 };
const CUSTOMER_END: GridPosition = { col: 7, row: 5 };
const DEBUG_TEXT_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'Arial, sans-serif',
  fontSize: '16px',
  color: '#ffffff',
  backgroundColor: '#1e1e2e',
};

export class GameScene extends BaseScene {
  private picker?: IsoPicker;
  private highlight?: Phaser.GameObjects.Image;
  private hoverText?: Phaser.GameObjects.Text;
  private customer?: Phaser.GameObjects.Image;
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
  private readonly cleanup = (): void => {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (import.meta.env.DEV) {
      this.input.keyboard?.off('keydown-C', this.addCoinsKey);
      this.input.keyboard?.off('keydown-X', this.addXpKey);
      this.input.keyboard?.off('keydown-T', this.advanceTimeKey);
      this.input.keyboard?.off('keydown-P', this.togglePauseKey);
    }
    this.debugUnsubscribe?.();
    this.debugUnsubscribe = undefined;
    this.systemManager?.destroyAll();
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

  constructor() {
    super(SCENE_KEYS.GAME);
  }

  protected override onCreate(): void {
    console.log('GameScene started');
    this.systemManager = new SystemManager(timeService);
    gameContext.systemManager = this.systemManager;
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
    this.picker = new IsoPicker(this.cameras.main);
    if (import.meta.env.DEV) {
      verifyIsometricProjection();
    }

    // TEMP: remove in RG-5
    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        const position = { col, row };
        const key = (col + row) % 2 === 0 ? ImageKeys.FLOOR_A : ImageKeys.FLOOR_B;
        placeOnGrid(this.add.image(0, 0, key), position, 'floor');
      }
    }

    placeOnGrid(this.add.image(0, 0, ImageKeys.TABLE), TABLE_POSITION, 'object');
    for (const position of CHAIR_POSITIONS) {
      placeOnGrid(this.add.image(0, 0, ImageKeys.CHAIR), position, 'object');
    }
    placeOnGrid(this.add.image(0, 0, ImageKeys.STOVE), STOVE_POSITION, 'object');

    this.customer = placeOnGrid(
      this.add.image(0, 0, ImageKeys.CUSTOMER),
      CUSTOMER_START,
      'character',
      DepthLayer.CHARACTER,
    );
    this.startCustomerWalk();

    this.highlight = this.add.image(0, 0, ImageKeys.TILE_HIGHLIGHT).setVisible(false);
    this.hoverText = this.add
      .text(HOVER_TEXT_OFFSET, HOVER_TEXT_OFFSET, '', DEBUG_TEXT_STYLE)
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI);

    this.scene.launch(SCENE_KEYS.UI);
  }

  update(_time: number, delta: number): void {
    this.systemManager?.update(delta);
    if (import.meta.env.DEV && this.debugText) {
      this.currentFps = delta > 0 ? 1_000 / delta : 0;
      this.updateDebugPanel(gameContext.store);
    }
    if (!this.highlight || !this.hoverText) {
      return;
    }

    const position = this.picker?.pick(this.input.activePointer) ?? null;
    if (!position) {
      this.highlight.setVisible(false);
      this.hoverText.setText('outside grid');
      return;
    }

    placeOnGrid(this.highlight, position, 'floor', DepthLayer.FLOOR_DECOR).setVisible(true);
    this.hoverText.setText(`col ${position.col}, row ${position.row}`);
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

  private startCustomerWalk(): void {
    if (!this.customer) {
      return;
    }

    const end = gridToWorld(CUSTOMER_END);
    this.tweens.add({
      targets: this.customer,
      x: end.x,
      y: end.y + CHARACTER_FOOT_OFFSET,
      duration: CUSTOMER_WALK_DURATION_MS,
      yoyo: true,
      repeat: -1,
      onUpdate: () => {
        if (!this.customer) {
          return;
        }
        const gridPosition = worldToGrid(this.customer.x, this.customer.y - CHARACTER_FOOT_OFFSET);
        this.customer.setDepth(getIsoDepth(gridPosition, DepthLayer.CHARACTER));
      },
    });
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
