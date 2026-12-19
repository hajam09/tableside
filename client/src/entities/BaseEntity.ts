import Phaser from 'phaser';

let nextEntityId = 0;

/** Base container for game entities with a unique per-session identifier. */
export abstract class BaseEntity extends Phaser.GameObjects.Container {
  readonly id: string;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    this.id = String(++nextEntityId);
    scene.add.existing(this);
  }

  destroyEntity(): void {
    this.destroy();
  }
}
