import Phaser from 'phaser';
import { SCENE_KEYS } from '../constants/gameConstants';
import { BaseScene } from '@scenes/BaseScene';
import { DebugOverlay } from '../ui/DebugOverlay';
import { ToastLayer } from '../ui/ToastLayer';
import { gameContext } from '../systems/GameContext';
import { GameEvents } from '../constants/events';
import { eventBus } from '../systems/EventBus';
import { ObjectCategory } from '../data/objects';
import { RecipePickerPanel } from '../ui/RecipePickerPanel';
import { getRecipe } from '../data/recipeHelpers';
import { StationClickHandler } from '../systems/cooking/StationClickHandler';
import { DishCounterStrip } from '../ui/DishCounterStrip';

export class UIScene extends BaseScene {
  private overlay?: DebugOverlay;
  private toastLayer?: ToastLayer;
  private recipePicker?: RecipePickerPanel;
  private dishCounter?: DishCounterStrip;
  private stationClickHandler?: StationClickHandler;
  private readonly handleObjectClicked = (payload: {
    objectId: string;
    category: ObjectCategory;
  }): void => {
    if (payload.category !== ObjectCategory.STOVE || gameContext.ui.modalOpen) return;
    const outcome = this.stationClickHandler?.handleStationClick(payload.objectId);
    if (outcome?.type === 'OPEN_PANEL') this.recipePicker?.open(payload.objectId);
  };
  private readonly handleCookingFinished = (payload: {
    recipeId: Parameters<typeof getRecipe>[0];
    stationObjectId: string;
    wasOffline: boolean;
  }): void => {
    if (payload.wasOffline) return;
    // RG-38 may call CameraController.focusOn for the station when a dish finishes.
    eventBus.emit(GameEvents.TOAST_REQUESTED, {
      text: `${getRecipe(payload.recipeId).name} is ready!`,
      durationMs: 2_500,
    });
  };
  private readonly handleCookingCatchup = (payload: { count: number }): void => {
    eventBus.emit(GameEvents.TOAST_REQUESTED, {
      text: `${payload.count} ${payload.count === 1 ? 'dish' : 'dishes'} finished while you were away`,
      durationMs: 3_000,
    });
  };
  private readonly cleanup = (): void => {
    this.recipePicker?.destroy();
    this.recipePicker = undefined;
    this.dishCounter?.destroy();
    this.dishCounter = undefined;
    this.stationClickHandler = undefined;
    eventBus.off(GameEvents.OBJECT_CLICKED, this.handleObjectClicked);
    eventBus.off(GameEvents.COOKING_FINISHED, this.handleCookingFinished);
    eventBus.off(GameEvents.COOKING_CATCHUP, this.handleCookingCatchup);
    this.overlay?.destroy();
    this.overlay = undefined;
    this.toastLayer?.destroy();
    if (gameContext.toastLayer === this.toastLayer) gameContext.toastLayer = null;
    this.toastLayer = undefined;
    this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.off(Phaser.Scenes.Events.DESTROY, this.cleanup);
  };

  constructor() {
    super(SCENE_KEYS.UI);
  }

  protected override onCreate(): void {
    console.log('UIScene started');
    this.toastLayer = new ToastLayer(this);
    this.recipePicker = new RecipePickerPanel(this);
    this.dishCounter = new DishCounterStrip(this);
    const stations = gameContext.restaurantSystem?.stations;
    const cooking = gameContext.cookingSystem;
    if (stations && cooking) this.stationClickHandler = new StationClickHandler(cooking, stations);
    eventBus.on(GameEvents.OBJECT_CLICKED, this.handleObjectClicked);
    eventBus.on(GameEvents.COOKING_FINISHED, this.handleCookingFinished);
    eventBus.on(GameEvents.COOKING_CATCHUP, this.handleCookingCatchup);
    gameContext.toastLayer = this.toastLayer;
    if (import.meta.env.DEV) this.overlay = new DebugOverlay(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup);
  }

  update(_time: number, delta: number): void {
    this.overlay?.update(delta);
    this.recipePicker?.update();
  }
}
