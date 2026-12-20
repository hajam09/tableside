import Phaser from 'phaser';
import { DepthLayer } from '../constants/depth';
import { GameEvents } from '../constants/events';
import { eventBus } from '../systems/EventBus';

/** Screen-space placeholder toast view, replaced by the full RG-38 implementation. */
export class ToastLayer {
  private readonly text: Phaser.GameObjects.Text;
  private timer?: Phaser.Time.TimerEvent;

  private readonly handleRequested = (payload: { text: string; durationMs: number }): void => {
    this.show(payload.text, payload.durationMs);
  };

  constructor(private readonly scene: Phaser.Scene) {
    this.text = scene.add
      .text(12, 66, '', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '14px',
        color: '#ffffff',
        backgroundColor: '#7a2525',
        padding: { x: 8, y: 5 },
      })
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI)
      .setVisible(false);
    eventBus.on(GameEvents.TOAST_REQUESTED, this.handleRequested);
  }

  show(text: string, durationMs: number): void {
    this.timer?.remove(false);
    this.text.setText(text).setVisible(true);
    this.timer = this.scene.time.delayedCall(durationMs, () => this.text.setVisible(false));
  }

  destroy(): void {
    eventBus.off(GameEvents.TOAST_REQUESTED, this.handleRequested);
    this.timer?.remove(false);
    this.text.destroy();
  }
}
