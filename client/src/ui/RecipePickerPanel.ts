import Phaser from 'phaser';
import { DepthLayer } from '../constants/depth';
import { GameEvents } from '../constants/events';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants/gameConstants';
import { ImageKeys } from '../data/assetManifest';
import { getObjectDef } from '../data/objects';
import { getRecipe, getRecipesForStation } from '../data/recipeHelpers';
import type { RecipeId } from '../data/recipes';
import type { RecipeDefinition } from '../types/recipes';
import { CookingStatus } from '../types/cooking';
import { formatCoins, formatDuration } from '../utils/format';
import { getTimeSinceReady } from '../systems/cooking/cookingRules';
import { timeService } from '../systems/TimeService';
import { getDishStockCapacity } from '../systems/cooking/collectRules';
import { describeCollectFailure, formatCollectSummary } from '../systems/cooking/collectRules';
import { CollectFailure } from '../types/dishes';
import { selectCanAfford, selectLevel } from '../systems/selectors';
import { gameContext } from '../systems/GameContext';
import { eventBus } from '../systems/EventBus';
import { describeStartFailure } from '../systems/cooking/cookingRules';

interface RecipeRow {
  recipe: RecipeDefinition;
  button: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Image;
  name: Phaser.GameObjects.Text;
  details: Phaser.GameObjects.Text;
  cost: Phaser.GameObjects.Text;
  sell: Phaser.GameObjects.Text;
  state: Phaser.GameObjects.Text;
}

interface CookingLine {
  icon: Phaser.GameObjects.Image;
  name: Phaser.GameObjects.Text;
  text: Phaser.GameObjects.Text;
  collectButton: Phaser.GameObjects.Image;
  collectLabel: Phaser.GameObjects.Text;
  jobId: string;
}

/** Temporary station menu; RG-36 replaces this with the full menu panel. */
export class RecipePickerPanel {
  private backdrop?: Phaser.GameObjects.Rectangle;
  private root?: Phaser.GameObjects.Container;
  private title?: Phaser.GameObjects.Text;
  private slotNote?: Phaser.GameObjects.Text;
  private collectAllButton?: Phaser.GameObjects.Image;
  private collectAllLabel?: Phaser.GameObjects.Text;
  private cookingHeading?: Phaser.GameObjects.Text;
  private readonly rows: RecipeRow[] = [];
  private readonly cookingLines: CookingLine[] = [];
  private stationObjectId: string | null = null;
  private unsubscribeStore: (() => void) | null = null;
  private pointerBlockTimer?: Phaser.Time.TimerEvent;
  private readonly handleJobsChanged = (payload: { stationObjectId: string }): void => {
    if (payload.stationObjectId === this.stationObjectId) this.refresh();
  };
  private readonly handleEscape = (): void => this.close();
  private readonly blockModalPointer = (
    _pointer: Phaser.Input.Pointer,
    _objects: Phaser.GameObjects.GameObject[],
    event: Event,
  ): void => {
    if (gameContext.ui.modalOpen) event.stopPropagation();
  };

  constructor(private readonly scene: Phaser.Scene) {
    eventBus.on(GameEvents.COOKING_JOBS_CHANGED, this.handleJobsChanged);
    this.scene.input.keyboard?.on('keydown-ESC', this.handleEscape);
    this.scene.input.on('pointerdown', this.blockModalPointer);
    this.scene.input.on('pointerup', this.blockModalPointer);
  }

  open(stationObjectId: string): void {
    this.closeView();
    const station = gameContext.restaurantSystem?.stations.getStation(stationObjectId);
    const record = gameContext.store.getPlacedObject(stationObjectId);
    const stationType = record ? getObjectDef(record.defId).station?.type : undefined;
    if (!station || !stationType) return;

    this.stationObjectId = stationObjectId;
    gameContext.ui.setModalOpen(true);
    gameContext.cameraController?.setEnabled(false);
    this.backdrop = this.scene.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.62)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI - 2)
      .setInteractive();
    this.backdrop.on('pointerdown', () => this.close(true));
    this.root = this.scene.add
      .container(GAME_WIDTH / 2, GAME_HEIGHT / 2)
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI + 10);
    this.root.add(
      this.scene.add.rectangle(0, 0, 700, 680, 0x272331, 0.99).setStrokeStyle(3, 0x9a704e),
    );
    this.title = this.scene.add
      .text(-320, -320, '', { fontFamily: 'Arial', fontSize: '22px', color: '#ffffff' })
      .setOrigin(0, 0.5);
    this.root.add(this.title);
    this.collectAllButton = this.scene.add
      .image(205, -320, ImageKeys.BUTTON)
      .setDisplaySize(150, 28)
      .setInteractive({ useHandCursor: true });
    this.collectAllLabel = this.scene.add
      .text(205, -320, '', { fontFamily: 'Arial', fontSize: '12px', color: '#ffffff' })
      .setOrigin(0.5);
    this.collectAllButton.on('pointerdown', () => this.collectAllAtStation());
    this.root.add([this.collectAllButton, this.collectAllLabel]);
    const closeButton = this.scene.add
      .text(322, -320, 'X', { fontFamily: 'Arial', fontSize: '20px', color: '#ffffff' })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    closeButton.on('pointerdown', () => this.close(true));
    this.root.add(closeButton);
    this.slotNote = this.scene.add
      .text(-320, -287, '', { fontFamily: 'Arial', fontSize: '13px', color: '#e5d6c6' })
      .setOrigin(0, 0.5);
    this.root.add(this.slotNote);
    this.root.add([
      this.scene.add.text(-320, -263, 'Recipe', { fontSize: '12px', color: '#c9b8a6' }),
      this.scene.add.text(5, -263, 'Cook', { fontSize: '12px', color: '#c9b8a6' }),
      this.scene.add.text(80, -263, 'Cost', { fontSize: '12px', color: '#c9b8a6' }),
      this.scene.add.text(158, -263, 'Sell', { fontSize: '12px', color: '#c9b8a6' }),
    ]);

    this.rows.length = 0;
    getRecipesForStation(stationType).forEach((recipe, index) => {
      this.rows.push(this.createRecipeRow(recipe, -241 + index * 34));
    });
    this.cookingHeading = this.scene.add
      .text(-320, 112, 'Currently cooking / ready', {
        fontFamily: 'Arial',
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);
    this.root.add(this.cookingHeading);
    this.cookingLines.length = 0;
    this.refresh();
    this.unsubscribeStore = gameContext.store.subscribe(
      (state) => state,
      () => this.refresh(),
    );
  }

  update(): void {
    const cooking = gameContext.cookingSystem;
    for (const line of this.cookingLines) {
      const job = gameContext.store.getCookingJob(line.jobId);
      if (!job) continue;
      if (job.status === CookingStatus.READY) {
        line.text
          .setText(`Ready! · ready for ${formatDuration(getTimeSinceReady(job, timeService.now()))}`)
          .setColor('#73e58c');
        continue;
      }
      const progress = cooking?.getProgress(line.jobId);
      if (!progress) continue;
      line.text
        .setText(`finishing in ${formatDuration(progress.remainingMs)}`)
        .setColor('#ffffff');
    }
  }

  close(fromPointer = false): void {
    this.closeView();
    this.stationObjectId = null;
    gameContext.ui.setModalOpen(false);
    if (fromPointer) {
      gameContext.ui.modalPointerBlocked = true;
      this.pointerBlockTimer?.remove(false);
      this.pointerBlockTimer = this.scene.time.delayedCall(250, () => {
        gameContext.ui.modalPointerBlocked = false;
        this.pointerBlockTimer = undefined;
      });
    }
    gameContext.cameraController?.setEnabled(true);
  }

  destroy(): void {
    this.close();
    this.pointerBlockTimer?.remove(false);
    this.pointerBlockTimer = undefined;
    gameContext.ui.modalPointerBlocked = false;
    this.scene.input.keyboard?.off('keydown-ESC', this.handleEscape);
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, this.handleJobsChanged);
    this.scene.input.off('pointerdown', this.blockModalPointer);
    this.scene.input.off('pointerup', this.blockModalPointer);
  }

  private createRecipeRow(recipe: RecipeDefinition, y: number): RecipeRow {
    const button = this.scene.add
      .image(0, y, ImageKeys.BUTTON)
      .setDisplaySize(660, 32)
      .setInteractive({ useHandCursor: true });
    const icon = this.scene.add.image(-310, y, recipe.iconKey).setDisplaySize(26, 26);
    const name = this.scene.add
      .text(-288, y, recipe.name, { fontFamily: 'Arial', fontSize: '13px', color: '#ffffff' })
      .setOrigin(0, 0.5);
    const details = this.scene.add
      .text(5, y, formatDuration(recipe.cookTimeMs), {
        fontFamily: 'Arial',
        fontSize: '12px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);
    const cost = this.scene.add
      .text(80, y, formatCoins(recipe.ingredientCost), {
        fontFamily: 'Arial',
        fontSize: '12px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);
    const sell = this.scene.add
      .text(158, y, formatCoins(recipe.sellPrice), {
        fontFamily: 'Arial',
        fontSize: '12px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);
    const state = this.scene.add
      .text(260, y, '', { fontFamily: 'Arial', fontSize: '12px', color: '#ffffff' })
      .setOrigin(0, 0.5);
    button.on('pointerdown', () => this.startRecipe(recipe));
    this.root?.add([button, icon, name, details, cost, sell, state]);
    return { recipe, button, icon, name, details, cost, sell, state };
  }

  private refresh(): void {
    if (!this.stationObjectId || !this.root) return;
    const stationId = this.stationObjectId;
    const station = gameContext.restaurantSystem?.stations.getStation(stationId);
    if (!station) {
      this.close();
      return;
    }
    const jobs = gameContext.cookingSystem?.getJobsForStation(stationId) ?? [];
    const freeSlots = gameContext.cookingSystem?.getFreeSlots(stationId).length ?? station.slots;
    const record = gameContext.store.getPlacedObject(stationId);
    this.title?.setText(record ? getObjectDef(record.defId).name : 'Stove');
    this.slotNote?.setText(
      `Slots in use: ${jobs.length}/${station.slots}${freeSlots === 0 ? ' — No free burner' : ''}  |  Dish counter: ${gameContext.store.getTotalDishCount()}/${getDishStockCapacity()}`,
    );
    const readyJobs = gameContext.cookingSystem?.getReadyJobsForStation(stationId) ?? [];
    const stockFull = gameContext.store.getTotalDishCount() >= getDishStockCapacity();
    this.collectAllButton?.setVisible(readyJobs.length > 0);
    this.collectAllLabel?.setVisible(readyJobs.length > 0);
    this.collectAllButton?.setAlpha(stockFull ? 0.55 : 1);
    if (this.collectAllButton?.input) this.collectAllButton.input.enabled = !stockFull;
    this.collectAllLabel?.setText(`Collect all (${readyJobs.length})`);
    for (const row of this.rows) {
      let label: string;
      let color = '#ffffff';
      let enabled = true;
      let isTooExpensive = false;
      if (gameContext.store.select(selectLevel) < row.recipe.unlockLevel) {
        label = `Level ${row.recipe.unlockLevel}`;
        color = '#999999';
        enabled = false;
      } else if (freeSlots === 0) {
        label = 'No free burner';
        color = '#999999';
        enabled = false;
      } else if (
        !gameContext.store.select((currentState) =>
          selectCanAfford(currentState, row.recipe.ingredientCost),
        )
      ) {
        label = 'Not enough coins';
        color = '#ff7777';
        enabled = false;
        isTooExpensive = true;
      } else {
        label = 'Available';
      }
      row.state.setText(label).setColor(color);
      row.button.setAlpha(enabled ? 1 : 0.55);
      row.button.input!.enabled = enabled;
      row.icon.setAlpha(enabled ? 1 : 0.55);
      row.name.setAlpha(enabled ? 1 : 0.55);
      row.details.setAlpha(enabled ? 1 : 0.55);
      row.cost.setAlpha(enabled ? 1 : 0.55).setColor(isTooExpensive ? '#ff7777' : '#ffffff');
      row.sell.setAlpha(enabled ? 1 : 0.55);
    }

    this.cookingLines.forEach((line) => {
      this.root?.remove(
        [line.icon, line.name, line.text, line.collectButton, line.collectLabel],
        true,
      );
    });
    this.cookingLines.length = 0;
    jobs.forEach((job, index) => {
      const recipe = getRecipe(job.recipeId);
      const y = 138 + index * 29;
      const icon = this.scene.add.image(-310, y, recipe.iconKey).setDisplaySize(24, 24);
      const name = this.scene.add
        .text(-288, y, recipe.name, {
          fontFamily: 'Arial',
          fontSize: '13px',
          color: '#ffffff',
        })
        .setOrigin(0, 0.5);
      const text = this.scene.add
        .text(60, y, '', { fontFamily: 'Arial', fontSize: '13px', color: '#ffffff' })
        .setOrigin(0, 0.5);
      const collectButton = this.scene.add
        .image(270, y, ImageKeys.BUTTON)
        .setDisplaySize(112, 24)
        .setInteractive({ useHandCursor: true });
      const collectLabel = this.scene.add
        .text(270, y, 'Collect', {
          fontFamily: 'Arial',
          fontSize: '12px',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      collectButton.on('pointerdown', () => this.collectJob(job.id));
      this.root?.add([icon, name, text, collectButton, collectLabel]);
      this.cookingLines.push({ icon, name, text, collectButton, collectLabel, jobId: job.id });
    });
    for (const line of this.cookingLines) {
      const job = gameContext.store.getCookingJob(line.jobId);
      const canCollect = job?.status === CookingStatus.READY;
      line.collectButton.setVisible(canCollect);
      line.collectLabel.setVisible(canCollect);
      line.collectButton.setAlpha(stockFull ? 0.55 : 1);
      line.collectLabel.setText(stockFull ? 'Counter full' : 'Collect');
      if (line.collectButton.input) line.collectButton.input.enabled = canCollect && !stockFull;
    }
    this.update();
  }

  private startRecipe(recipe: RecipeDefinition): void {
    if (!this.stationObjectId) return;
    const result = gameContext.cookingSystem?.startCooking(
      this.stationObjectId,
      recipe.id as RecipeId,
    );
    if (!result) return;
    if (result.success) {
      eventBus.emit(GameEvents.TOAST_REQUESTED, {
        text: `Started cooking ${recipe.name}`,
        durationMs: 1_500,
      });
      this.refresh();
    } else {
      eventBus.emit(GameEvents.TOAST_REQUESTED, {
        text: describeStartFailure(result.reason),
        durationMs: 1_500,
      });
    }
  }

  private collectJob(jobId: string): void {
    const result = gameContext.cookingSystem?.collectJob(jobId);
    if (!result) return;
    if (!result.success) {
      if (result.reason !== CollectFailure.UNKNOWN_JOB) {
        eventBus.emit(GameEvents.TOAST_REQUESTED, {
          text: describeCollectFailure(result.reason),
          durationMs: 2_000,
        });
      }
      return;
    }
    eventBus.emit(GameEvents.TOAST_REQUESTED, {
      text: formatCollectSummary([result.recipeId]),
      durationMs: 2_000,
    });
  }

  private collectAllAtStation(): void {
    if (!this.stationObjectId) return;
    const result = gameContext.cookingSystem?.collectAtStation(this.stationObjectId);
    if (!result) return;
    if (result.collected.length > 0) {
      const text =
        result.leftOnStove > 0
          ? `Collected ${result.collected.length}, counter is full`
          : formatCollectSummary(result.collected.map((dish) => dish.recipeId));
      eventBus.emit(GameEvents.TOAST_REQUESTED, { text, durationMs: 2_000 });
    } else if (result.failure) {
      eventBus.emit(GameEvents.TOAST_REQUESTED, {
        text: describeCollectFailure(result.failure),
        durationMs: 2_000,
      });
    }
  }

  private closeView(): void {
    this.unsubscribeStore?.();
    this.unsubscribeStore = null;
    this.rows.length = 0;
    this.cookingLines.length = 0;
    this.root?.destroy(true);
    this.root = undefined;
    this.backdrop?.destroy();
    this.backdrop = undefined;
    this.title = undefined;
    this.slotNote = undefined;
    this.collectAllButton = undefined;
    this.collectAllLabel = undefined;
    this.cookingHeading = undefined;
  }
}
