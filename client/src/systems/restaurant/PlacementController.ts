import Phaser from 'phaser';
import { getObjectDef, ObjectCategory } from '../../data/objects';
import type { ObjectDefId } from '../../data/objects';
import { ImageKeys } from '../../data/assetManifest';
import type { GridPosition } from '../../types';
import type { Orientation } from '../../types/grid';
import {
  Direction,
  DIRECTION_DELTA,
  getFacingTexture,
  rotateDirectionCW,
} from '../../utils/direction';
import { placeOnGrid } from '../../utils/isoSprite';
import { BaseSystem } from '../BaseSystem';
import type { GameStore } from '../GameStore';
import { GridSystem } from '../grid/GridSystem';
import {
  RestaurantRemovalFailure,
  RestaurantSystem,
  type RestaurantPlacementResult,
} from './RestaurantSystem';
import { StationStatus } from './StationModel';
import { eventBus } from '../EventBus';
import { GameEvents } from '../../constants/events';
import type { CameraController } from '../camera/CameraController';
import { selectCanAfford, selectLevel } from '../selectors';
import { gameContext } from '../GameContext';

type PlacementMode = { kind: 'IDLE' } | { kind: 'PLACING'; defId: ObjectDefId };

export class PlacementController extends BaseSystem {
  private mode: PlacementMode = { kind: 'IDLE' };
  private orientation: Orientation = 0;
  private facing = Direction.SE;
  private ghost?: Phaser.GameObjects.Image;
  private lastHoverKey: string | null = null;

  private readonly handlePointerUp = (pointer: Phaser.Input.Pointer): void => {
    if (gameContext.ui.modalOpen || gameContext.ui.modalPointerBlocked) return;
    if (this.camera.wasDragGesture()) return;
    if (this.mode.kind === 'PLACING') {
      if (pointer.button === 2) {
        this.cancel();
      } else if (pointer.button === 0) {
        this.placeAtHover();
      }
      return;
    }

    if (pointer.button === 2) {
      const position = this.gridSystem.getHoveredCell();
      const occupant = position && this.gridSystem.model.getOccupant(position);
      if (occupant) {
        const result = this.restaurant.remove(occupant);
        if (!result.success && result.reason === RestaurantRemovalFailure.STATION_BUSY) {
          this.showMessage('Finish cooking first');
        }
      }
    }
  };

  private readonly handleRotate = (): void => {
    if (!gameContext.ui.modalOpen && !gameContext.ui.modalPointerBlocked) this.rotate();
  };
  private readonly handleCancel = (): void => {
    if (!gameContext.ui.modalOpen && !gameContext.ui.modalPointerBlocked) this.cancel();
  };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly gridSystem: GridSystem,
    private readonly restaurant: RestaurantSystem,
    private readonly store: GameStore,
    private readonly camera: CameraController,
  ) {
    super();
  }

  init(): void {
    this.scene.input.mouse?.disableContextMenu();
    this.scene.input.on('pointerup', this.handlePointerUp);
    this.scene.input.keyboard?.on('keydown-R', this.handleRotate);
    this.scene.input.keyboard?.on('keydown-ESC', this.handleCancel);
  }

  update(): void {
    if (gameContext.ui.modalOpen || gameContext.ui.modalPointerBlocked) return;
    const position = this.gridSystem.getHoveredCell();
    if (this.mode.kind !== 'PLACING') {
      this.gridSystem.renderer.hideMarker('placement-work-cell');
      const occupant = position && this.gridSystem.model.getOccupant(position);
      const station = occupant ? this.restaurant.stations.getStation(occupant) : undefined;
      if (station) {
        this.showWorkCell(
          station.workCell,
          station.status === StationStatus.READY,
          'hover-work-cell',
        );
      } else {
        this.gridSystem.renderer.hideMarker('hover-work-cell');
      }
      return;
    }

    this.gridSystem.renderer.hideMarker('hover-work-cell');
    if (!position) {
      this.ghost?.setVisible(false);
      this.gridSystem.renderer.hidePreview();
      this.gridSystem.renderer.hideMarker('placement-work-cell');
      this.lastHoverKey = null;
      return;
    }

    const key = `${position.col},${position.row}`;
    if (key !== this.lastHoverKey) {
      this.lastHoverKey = key;
      if (getObjectDef(this.mode.defId).category === ObjectCategory.CHAIR) {
        this.facing = this.findAdjacentTableFacing(position) ?? this.facing;
        this.updateGhostTexture();
      }
    }

    const definition = getObjectDef(this.mode.defId);
    const inventoryCount = this.store.getInventoryCount(this.mode.defId);
    const hasInventoryItem = inventoryCount > 0;
    const state = this.store.getState();
    const canAfford = hasInventoryItem || selectCanAfford(state, definition.cost);
    const hasLevel = selectLevel(state) >= definition.unlockLevel;
    this.gridSystem.renderer.showPreview(
      position,
      definition.footprint,
      this.orientation,
      canAfford && hasLevel,
    );
    if (this.ghost) {
      placeOnGrid(this.ghost, position, 'object');
      this.ghost.setVisible(true);
    }
    if (definition.station) {
      const delta = DIRECTION_DELTA[this.facing];
      const workCell = { col: position.col + delta.col, row: position.row + delta.row };
      this.showWorkCell(
        workCell,
        this.gridSystem.model.isWalkable(workCell),
        'placement-work-cell',
      );
    } else {
      this.gridSystem.renderer.hideMarker('placement-work-cell');
    }
  }

  destroy(): void {
    this.mode = { kind: 'IDLE' };
    this.ghost?.destroy();
    this.ghost = undefined;
    this.scene.input.off('pointerup', this.handlePointerUp);
    this.scene.input.keyboard?.off('keydown-R', this.handleRotate);
    this.scene.input.keyboard?.off('keydown-ESC', this.handleCancel);
  }

  startPlacing(defId: ObjectDefId): void {
    if (gameContext.ui.modalOpen || gameContext.ui.modalPointerBlocked) return;
    this.cancel();
    this.mode = { kind: 'PLACING', defId };
    this.orientation = 0;
    this.facing = Direction.SE;
    this.lastHoverKey = null;
    const definition = getObjectDef(defId);
    this.ghost = this.scene.add.image(0, 0, definition.textureKey).setAlpha(0.5);
    if (definition.tint !== undefined) this.ghost.setTint(definition.tint);
    this.updateGhostTexture();
  }

  cancel(): void {
    this.mode = { kind: 'IDLE' };
    this.lastHoverKey = null;
    this.ghost?.destroy();
    this.ghost = undefined;
    this.gridSystem.renderer.hideMarker('placement-work-cell');
    this.gridSystem.renderer.hideMarker('hover-work-cell');
    this.gridSystem.renderer.hidePreview();
  }

  rotate(): void {
    if (
      this.mode.kind !== 'PLACING' ||
      gameContext.ui.modalOpen ||
      gameContext.ui.modalPointerBlocked
    ) {
      return;
    }
    const definition = getObjectDef(this.mode.defId);
    if (definition.category === ObjectCategory.CHAIR || definition.station) {
      this.facing = rotateDirectionCW(this.facing);
      this.updateGhostTexture();
    } else if (
      definition.footprint.cols !== definition.footprint.rows ||
      definition.footprint.cols > 1 ||
      definition.footprint.rows > 1
    ) {
      this.orientation = this.orientation === 0 ? 1 : 0;
      this.updateGhostTexture();
    }
  }

  getCurrentTool(): ObjectDefId | null {
    return this.mode.kind === 'PLACING' ? this.mode.defId : null;
  }

  private placeAtHover(): void {
    if (this.mode.kind !== 'PLACING') return;
    const position = this.gridSystem.getHoveredCell();
    if (!position) return;
    const definition = getObjectDef(this.mode.defId);
    const result = this.restaurant.tryPlace(
      this.mode.defId,
      position,
      this.orientation,
      definition.category === ObjectCategory.CHAIR || definition.station
        ? this.facing
        : undefined,
      {
        source: this.store.getInventoryCount(this.mode.defId) > 0 ? 'inventory' : 'purchase',
      },
    );
    if (!result.success) {
      this.showFailure(result);
    } else if (definition.station) {
      const objectId = this.gridSystem.model.getOccupant(position);
      const station = objectId ? this.restaurant.stations.getStation(objectId) : undefined;
      if (station?.status === StationStatus.BLOCKED) {
        this.showMessage('Stove placed, but its work cell is blocked');
      }
    }
  }

  private findAdjacentTableFacing(position: GridPosition): Direction | null {
    for (const direction of Object.values(Direction)) {
      const delta = DIRECTION_DELTA[direction];
      const target = { col: position.col + delta.col, row: position.row + delta.row };
      const occupant = this.gridSystem.model.getOccupant(target);
      const record = occupant ? this.store.getPlacedObject(occupant) : undefined;
      if (record && getObjectDef(record.defId).category === ObjectCategory.TABLE) {
        return direction;
      }
    }
    return null;
  }

  private updateGhostTexture(): void {
    if (!this.ghost || this.mode.kind !== 'PLACING') return;
    const definition = getObjectDef(this.mode.defId);
    if (definition.category !== ObjectCategory.CHAIR && !definition.station) {
      this.ghost
        .setTexture(definition.textureKey)
        .setFlipX(
          definition.footprint.cols !== definition.footprint.rows && this.orientation === 1,
        )
        .clearTint();
      if (definition.tint !== undefined) this.ghost.setTint(definition.tint);
      return;
    }
    const texture = definition.station
      ? getFacingTexture(this.facing, ImageKeys.STOVE_FRONT, ImageKeys.STOVE_BACK)
      : getFacingTexture(this.facing);
    this.ghost.setTexture(texture.textureKey).setFlipX(texture.flipX).clearTint();
    if (definition.tint !== undefined) this.ghost.setTint(definition.tint);
  }

  private showFailure(result: Exclude<RestaurantPlacementResult, { success: true }>): void {
    const message =
      result.reason === 'INSUFFICIENT_FUNDS'
        ? 'Not enough coins'
        : result.reason === 'LEVEL_TOO_LOW'
          ? 'Level too low'
          : result.reason === 'NOT_IN_INVENTORY'
            ? 'Item is not in inventory'
          : `Cannot place here: ${result.reason.toLowerCase().replaceAll('_', ' ')}`;
    this.showMessage(message);
  }

  private showMessage(message: string): void {
    eventBus.emit(GameEvents.TOAST_REQUESTED, { text: message, durationMs: 1_500 });
  }

  private showWorkCell(cell: GridPosition, walkable: boolean, id: string): void {
    this.gridSystem.renderer.showMarker(
      cell,
      ImageKeys.WORK_CELL_MARKER,
      id,
      walkable ? 0x318cff : 0xf04444,
    );
  }
}
