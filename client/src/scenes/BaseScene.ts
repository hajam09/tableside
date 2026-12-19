import Phaser from 'phaser';

/** Shared scene helpers and a single overridable creation hook. */
export abstract class BaseScene extends Phaser.Scene {
  protected get centerX(): number {
    return this.scale.width / 2;
  }

  protected get centerY(): number {
    return this.scale.height / 2;
  }

  create(): void {
    this.onCreate();
  }

  protected onCreate(): void {}
}
