import Phaser from 'phaser';
import { SCENE_KEYS } from '../constants/gameConstants';
import { BaseScene } from '@scenes/BaseScene';
import { DebugOverlay } from '../ui/DebugOverlay';
import { ToastLayer } from '../ui/ToastLayer';
import { gameContext } from '../systems/GameContext';

export class UIScene extends BaseScene {
  private overlay?: DebugOverlay;
  private toastLayer?: ToastLayer;
  private readonly cleanup = (): void => {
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
    gameContext.toastLayer = this.toastLayer;
    if (import.meta.env.DEV) this.overlay = new DebugOverlay(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup);
  }

  update(_time: number, delta: number): void {
    this.overlay?.update(delta);
  }
}
