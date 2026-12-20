import Phaser from 'phaser';
import { SCENE_KEYS } from '../constants/gameConstants';
import { BaseScene } from '@scenes/BaseScene';
import { DebugOverlay } from '../ui/DebugOverlay';
import { ToastLayer } from '../ui/ToastLayer';
import { gameContext } from '../systems/GameContext';
import { GameEvents } from '../constants/events';
import { eventBus } from '../systems/EventBus';
import { ObjectCategory } from '../data/objects';
import { StationStatus } from '../systems/restaurant/StationModel';
import { RecipePickerPanel } from '../ui/RecipePickerPanel';

export class UIScene extends BaseScene {
  private overlay?: DebugOverlay;
  private toastLayer?: ToastLayer;
  private recipePicker?: RecipePickerPanel;
  private readonly handleObjectClicked = (payload: {
    objectId: string;
    category: ObjectCategory;
  }): void => {
    if (payload.category !== ObjectCategory.STOVE || gameContext.ui.modalOpen) return;
    const station = gameContext.restaurantSystem?.stations.getStation(payload.objectId);
    if (!station) return;
    if (station.status === StationStatus.BLOCKED) {
      eventBus.emit(GameEvents.TOAST_REQUESTED, {
        text: 'Clear the space in front of the stove',
        durationMs: 1_500,
      });
      return;
    }
    this.recipePicker?.open(payload.objectId);
  };
  private readonly cleanup = (): void => {
    this.recipePicker?.destroy();
    this.recipePicker = undefined;
    eventBus.off(GameEvents.OBJECT_CLICKED, this.handleObjectClicked);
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
    eventBus.on(GameEvents.OBJECT_CLICKED, this.handleObjectClicked);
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
