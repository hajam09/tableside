import Phaser from 'phaser';
import { CAMERA } from '../../constants/cameraConstants';
import { STARTING_LAYOUT } from '../../data/layouts';
import type { GridPosition, Vector2Like } from '../../types';
import { gridToWorld, getIsoMapBounds } from '../../utils/math';
import { clampCenterToDiamond, clampZoom, computeFitZoom, zoomAroundPoint } from '../../utils/cameraMath';
import type { ViewSize } from '../../utils/cameraMath';
import { DragGesture, FocusTransition, stepZoom } from '../../utils/cameraMotion';
import { BaseSystem } from '../BaseSystem';

/** Centre-based camera controller; Phaser scroll coordinates stay at the API boundary. */
export class CameraController extends BaseSystem {
  override readonly runWhenPaused = true;

  private targetZoom: number = CAMERA.ZOOM_DEFAULT;
  private currentZoom: number = CAMERA.ZOOM_DEFAULT;
  private center: Vector2Like;
  private zoomAnchorScreen: Vector2Like;
  private minZoom: number = CAMERA.ZOOM_MIN_ABSOLUTE;
  private enabled = true;
  private activePointer: Phaser.Input.Pointer | null = null;
  private lastPointer = { x: 0, y: 0 };
  private pressPointer = { x: 0, y: 0 };
  private dragEligible = false;
  private dragExceeded = false;
  private dragging = false;
  private wasDrag = false;
  private spaceDown = false;
  private readonly dragGesture = new DragGesture(CAMERA.DRAG_THRESHOLD_PX);
  private focus: FocusTransition | null = null;
  private keyboardKeys?: Record<string, Phaser.Input.Keyboard.Key>;
  private readonly mapBounds = getIsoMapBounds();
  private readonly initialCenter: Vector2Like;
  private readonly initialZoom: number;

  private readonly handleWheel = (
    pointer: Phaser.Input.Pointer,
    _objects: Phaser.GameObjects.GameObject[],
    _deltaX: number,
    deltaY: number,
  ): void => {
    if (!this.enabled) return;
    this.cancelFocus();
    this.targetZoom = this.clampTargetZoom(
      this.targetZoom * (deltaY < 0 ? 1 + CAMERA.ZOOM_WHEEL_STEP : 1 - CAMERA.ZOOM_WHEEL_STEP),
    );
    this.zoomAnchorScreen = { x: pointer.x, y: pointer.y };
  };

  private readonly handlePointerDown = (pointer: Phaser.Input.Pointer): void => {
    this.wasDrag = false;
    if (!this.enabled) return;
    const pointerIsMiddle = pointer.button === 1;
    const pointerIsLeft = pointer.button === 0;
    const spaceDrag = pointerIsLeft && this.spaceDown;
    const idleDrag =
      pointerIsLeft && !this.spaceDown && !this.isPlacing() && this.isCellAtPointer(pointer);
    this.dragEligible = pointerIsMiddle || spaceDrag || idleDrag;
    this.activePointer = pointer;
    this.pressPointer = { x: pointer.x, y: pointer.y };
    this.lastPointer = { ...this.pressPointer };
    this.dragGesture.begin(this.pressPointer);
    this.dragExceeded = false;
    this.dragging = false;
  };

  private readonly handlePointerMove = (pointer: Phaser.Input.Pointer): void => {
    if (!this.enabled || pointer !== this.activePointer) return;
    this.dragExceeded = this.dragGesture.move({ x: pointer.x, y: pointer.y });
    if (!this.dragExceeded) return;
    if (!this.dragEligible) return;
    this.dragging = true;
    this.cancelFocus();
    this.center = {
      x: this.center.x - (pointer.x - this.lastPointer.x) / this.currentZoom,
      y: this.center.y - (pointer.y - this.lastPointer.y) / this.currentZoom,
    };
    this.lastPointer = { x: pointer.x, y: pointer.y };
    this.clampCenter();
    this.applyCamera();
  };

  private readonly handlePointerUp = (pointer: Phaser.Input.Pointer): void => {
    if (pointer !== this.activePointer) return;
    this.wasDrag = this.dragGesture.end();
    this.dragging = false;
    this.dragEligible = false;
    this.activePointer = null;
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.code === 'Space') this.spaceDown = true;
    if (!this.enabled) return;
    if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') {
      this.zoomBy(CAMERA.ZOOM_KEY_STEP);
    } else if (event.key === '-' || event.code === 'NumpadSubtract') {
      this.zoomBy(-CAMERA.ZOOM_KEY_STEP);
    } else if (event.code === 'Home') {
      this.cancelFocus();
      this.focusTo(this.initialCenter, this.initialZoom, 500);
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    if (event.code === 'Space') this.spaceDown = false;
  };

  private readonly handleResize = (): void => this.recomputeZoomBounds();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly isPlacing: () => boolean,
    private readonly isCellAtPointer: (pointer: Phaser.Input.Pointer) => boolean,
  ) {
    super();
    const bounds = STARTING_LAYOUT.unlockedBounds;
    this.initialCenter = gridToWorld({
      col: (bounds.minCol + bounds.maxCol) / 2,
      row: (bounds.minRow + bounds.maxRow) / 2,
    });
    this.initialZoom = clampZoom(CAMERA.ZOOM_DEFAULT, CAMERA.ZOOM_MIN_ABSOLUTE, CAMERA.ZOOM_MAX);
    this.center = { ...this.initialCenter };
    this.zoomAnchorScreen = this.viewCenter();
  }

  init(): void {
    const keyboard = this.scene.input.keyboard;
    if (!keyboard) throw new Error('CameraController requires a keyboard input plugin.');
    this.keyboardKeys = keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      down: Phaser.Input.Keyboard.KeyCodes.DOWN,
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
    }) as Record<string, Phaser.Input.Keyboard.Key>;
    keyboard.on('keydown', this.handleKeyDown);
    keyboard.on('keyup', this.handleKeyUp);
    this.scene.input.on('wheel', this.handleWheel);
    this.scene.input.on('pointerdown', this.handlePointerDown);
    this.scene.input.on('pointermove', this.handlePointerMove);
    this.scene.input.on('pointerup', this.handlePointerUp);
    this.scene.input.on('pointerupoutside', this.handlePointerUp);
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize);
    this.recomputeZoomBounds();
    this.currentZoom = this.clampTargetZoom(CAMERA.ZOOM_DEFAULT);
    this.targetZoom = this.currentZoom;
    this.applyCamera();
  }

  update(delta: number): void {
    const dt = Math.max(0, delta) / 1000;
    this.updateKeyboardPan(dt);
    this.updateFocus(delta);

    const nextZoom = stepZoom(
      this.currentZoom,
      this.targetZoom,
      delta,
      CAMERA.ZOOM_SMOOTHING,
      0.001,
    );
    if (nextZoom !== this.currentZoom) {
      this.center = zoomAroundPoint({
        center: this.center,
        zoom: this.currentZoom,
        newZoom: nextZoom,
        pointerScreen: this.zoomAnchorScreen,
        viewSize: this.viewSize(),
      });
      this.currentZoom = nextZoom;
    }
    this.clampCenter();
    this.applyCamera();
  }

  private clampCenter(): void {
    this.center = clampCenterToDiamond({
      center: this.center,
      zoom: this.currentZoom,
      viewSize: this.viewSize(),
      mapBounds: this.mapBounds,
      padding: CAMERA.MAP_PADDING,
    });
  }

  destroy(): void {
    const keyboard = this.scene.input.keyboard;
    keyboard?.off('keydown', this.handleKeyDown);
    keyboard?.off('keyup', this.handleKeyUp);
    if (keyboard && this.keyboardKeys) {
      for (const key of Object.values(this.keyboardKeys)) keyboard.removeKey(key);
    }
    this.scene.input.off('wheel', this.handleWheel);
    this.scene.input.off('pointerdown', this.handlePointerDown);
    this.scene.input.off('pointermove', this.handlePointerMove);
    this.scene.input.off('pointerup', this.handlePointerUp);
    this.scene.input.off('pointerupoutside', this.handlePointerUp);
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize);
    this.focus = null;
    this.activePointer = null;
    this.dragging = false;
  }

  getZoom(): number {
    return this.currentZoom;
  }

  getCenter(): Vector2Like {
    return { ...this.center };
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.dragging = false;
      this.dragEligible = false;
      this.activePointer = null;
      this.cancelFocus();
    }
  }

  focusOn(
    target: GridPosition | Vector2Like,
    opts?: { zoom?: number; durationMs?: number },
  ): void {
    const center = 'col' in target ? gridToWorld(target) : { ...target };
    const zoom = opts?.zoom === undefined ? this.targetZoom : this.clampTargetZoom(opts.zoom);
    this.focusTo(center, zoom, opts?.durationMs ?? 500);
  }

  wasDragGesture(): boolean {
    return this.wasDrag;
  }

  isDragging(): boolean {
    return this.dragging;
  }

  private zoomBy(delta: number): void {
    this.cancelFocus();
    this.targetZoom = this.clampTargetZoom(this.targetZoom + delta);
    this.zoomAnchorScreen = this.viewCenter();
  }

  private updateKeyboardPan(dt: number): void {
    if (!this.enabled || !this.keyboardKeys || dt <= 0) return;
    const keys = this.keyboardKeys;
    let dx = Number(keys.right.isDown) - Number(keys.left.isDown);
    let dy = Number(keys.down.isDown) - Number(keys.up.isDown);
    if (dx === 0 && dy === 0) return;
    this.cancelFocus();
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    const distance = (CAMERA.PAN_KEY_SPEED * dt) / this.currentZoom;
    this.center = { x: this.center.x + dx * distance, y: this.center.y + dy * distance };
  }

  private updateFocus(delta: number): void {
    if (!this.focus) return;
    const step = this.focus.advance(delta);
    this.center = step.center;
    if (step.complete) this.focus = null;
  }

  private focusTo(center: Vector2Like, zoom: number, durationMs: number): void {
    this.focus = new FocusTransition(
      { ...this.center },
      { ...center },
      Math.max(0, durationMs),
    );
    this.targetZoom = this.clampTargetZoom(zoom);
    this.zoomAnchorScreen = this.viewCenter();
  }

  private cancelFocus(): void {
    this.focus?.cancel();
    this.focus = null;
  }

  private recomputeZoomBounds(): void {
    const view = this.viewSize();
    const fitZoom = computeFitZoom(
      view.w,
      view.h,
      this.mapBounds.width,
      this.mapBounds.height,
      CAMERA.MAP_PADDING,
    );
    this.minZoom = Math.min(
      CAMERA.ZOOM_MAX,
      Math.max(CAMERA.ZOOM_MIN_ABSOLUTE, fitZoom),
    );
    this.currentZoom = this.clampTargetZoom(this.currentZoom);
    this.targetZoom = this.clampTargetZoom(this.targetZoom);
    this.zoomAnchorScreen = this.viewCenter();
  }

  private clampTargetZoom(zoom: number): number {
    return clampZoom(zoom, this.minZoom, CAMERA.ZOOM_MAX);
  }

  private viewSize(): ViewSize {
    const camera = this.scene.cameras.main;
    return { w: camera.width, h: camera.height };
  }

  private viewCenter(): Vector2Like {
    const view = this.viewSize();
    return { x: view.w / 2, y: view.h / 2 };
  }

  private applyCamera(): void {
    const camera = this.scene.cameras.main;
    camera.setZoom(this.currentZoom);
    camera.centerOn(this.center.x, this.center.y);
  }
}
