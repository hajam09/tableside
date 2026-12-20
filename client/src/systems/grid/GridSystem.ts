import { STARTING_LAYOUT } from '../../data/layouts';
import { BaseSystem } from '../BaseSystem';
import { IsoPicker } from '../IsoPicker';
import type { GridPosition } from '../../types';
import { GridModel } from './GridModel';
import { GridRenderer } from './GridRenderer';

/** Owns the pure grid model and its scene-specific renderer. */
export class GridSystem extends BaseSystem {
  override readonly runWhenPaused = true;
  readonly model: GridModel;
  readonly renderer: GridRenderer;
  private readonly picker: IsoPicker;
  private hoveredCell: GridPosition | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    super();
    this.model = new GridModel(STARTING_LAYOUT);
    this.renderer = new GridRenderer(scene, this.model);
    this.picker = new IsoPicker(scene.cameras.main);
  }

  /** Creates the grid floor view. */
  init(): void {
    this.renderer.init();
  }

  /** Updates pointer hover state and its visual highlight. */
  update(): void {
    const position = this.picker.pick(this.scene.input.activePointer);
    this.hoveredCell = position ? { ...position } : null;
    this.renderer.setHoveredCell(this.hoveredCell);
  }

  /** Releases the renderer, picker-owned references, and event subscriptions. */
  destroy(): void {
    this.renderer.destroy();
    this.hoveredCell = null;
  }

  /** Returns a copy of the currently hovered grid position, if any. */
  getHoveredCell(): GridPosition | null {
    return this.hoveredCell ? { ...this.hoveredCell } : null;
  }

  /** Resolves a fresh pointer position for gesture-start decisions. */
  isPointerOverCell(pointer: Phaser.Input.Pointer): boolean {
    return this.picker.pick(pointer) !== null;
  }
}
