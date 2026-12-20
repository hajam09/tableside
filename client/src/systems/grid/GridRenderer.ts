import Phaser from 'phaser';
import { GameEvents } from '../../constants/events';
import { DepthLayer } from '../../constants/depth';
import { GRID_COLS, GRID_ROWS, TILE_HEIGHT, TILE_WIDTH } from '../../constants/gameConstants';
import { ImageKeys } from '../../data/assetManifest';
import type { ImageKey } from '../../data/assetManifest';
import { CellState } from '../../types/grid';
import type { Footprint, Orientation } from '../../types/grid';
import type { GridPosition } from '../../types';
import { eventBus } from '../EventBus';
import { placeOnGrid } from '../../utils/isoSprite';
import { gridToWorld } from '../../utils/math';
import { GridModel } from './GridModel';

interface Preview {
  origin: GridPosition;
  footprint: Footprint;
  orientation: Orientation;
  affordable: boolean;
}

/** Phaser view of grid cells; all placement and occupancy rules remain in GridModel. */
export class GridRenderer {
  private readonly floorGroup: Phaser.GameObjects.Group;
  private readonly previewGroup: Phaser.GameObjects.Group;
  private readonly markerGroup: Phaser.GameObjects.Group;
  private readonly floorTiles = new Map<string, Phaser.GameObjects.Image>();
  private readonly previewTiles: Phaser.GameObjects.Image[] = [];
  private readonly markers = new Map<string, Phaser.GameObjects.Image>();
  private readonly gridLines: Phaser.GameObjects.Graphics;
  private hoveredCell: GridPosition | null = null;
  private preview: Preview | null = null;

  private readonly handleGridChange = (): void => this.refreshAll();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly model: GridModel,
  ) {
    this.floorGroup = scene.add.group();
    this.previewGroup = scene.add.group();
    this.markerGroup = scene.add.group();
    this.gridLines = scene.add.graphics().setDepth(DepthLayer.FLOOR_DECOR).setVisible(false);
    this.subscribeToModel();
  }

  /** Creates the static floor and reusable hover sprites once. */
  init(): void {
    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        const pos = { col, row };
        const key = (col + row) % 2 === 0 ? ImageKeys.FLOOR_A : ImageKeys.FLOOR_B;
        const tile = placeOnGrid(this.scene.add.image(0, 0, key), pos, 'floor');
        this.floorGroup.add(tile);
        this.floorTiles.set(positionKey(pos), tile);
      }
    }
    this.ensurePreviewTiles(1);
    this.refreshAll();
    this.drawGridLines();
  }

  /** Reuses the hover tiles to preview a candidate footprint at the current pointer cell. */
  showPreview(
    origin: GridPosition,
    footprint: Footprint,
    orientation: Orientation,
    affordable = true,
  ): void {
    this.preview = { origin: { ...origin }, footprint: { ...footprint }, orientation, affordable };
    this.renderHover();
  }

  /** Hides placement preview and restores the ordinary one-tile hover highlight. */
  hidePreview(): void {
    this.preview = null;
    this.renderHover();
  }

  /** Shows a reusable marker sprite identified by a caller-owned id. */
  showMarker(
    cell: GridPosition,
    textureKey: ImageKey,
    id: string,
    tint = 0xffffff,
  ): void {
    let marker = this.markers.get(id);
    if (!marker) {
      marker = this.scene.add.image(0, 0, textureKey);
      this.markerGroup.add(marker);
      this.markers.set(id, marker);
    }
    marker.setTexture(textureKey).setTint(tint).setAlpha(0.7);
    placeOnGrid(marker, cell, 'floor', DepthLayer.FLOOR_DECOR);
    marker.setVisible(true);
  }

  hideMarker(id: string): void {
    this.markers.get(id)?.setVisible(false);
  }

  /** Updates the current hovered cell and redraws its preview or single-tile highlight. */
  setHoveredCell(pos: GridPosition | null): void {
    this.hoveredCell = pos ? { ...pos } : null;
    this.renderHover();
  }

  /** Refreshes one floor tile's visibility and open/locked tint from the model. */
  refreshCell(pos: GridPosition): void {
    const tile = this.floorTiles.get(positionKey(pos));
    const cell = this.model.getCell(pos);
    if (!tile || !cell || cell.state === CellState.VOID) {
      tile?.setVisible(false);
      return;
    }
    tile.setVisible(true);
    if (cell.state === CellState.LOCKED) {
      tile.setTint(0x777777).setAlpha(0.55);
    } else {
      tile.clearTint().setAlpha(1);
    }
  }

  /** Refreshes all floor cells after a layout change. */
  refreshAll(): void {
    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        this.refreshCell({ col, row });
      }
    }
    this.renderHover();
  }

  /** Shows or hides the optional tile-diamond outlines. */
  setGridLinesVisible(visible: boolean): void {
    this.gridLines.setVisible(visible);
  }

  /** Releases event listeners and all Phaser objects owned by this renderer. */
  destroy(): void {
    eventBus.off(GameEvents.GRID_OBJECT_PLACED, this.handleGridChange);
    eventBus.off(GameEvents.GRID_OBJECT_REMOVED, this.handleGridChange);
    eventBus.off(GameEvents.GRID_OBJECT_MOVED, this.handleGridChange);
    eventBus.off(GameEvents.GRID_AREA_UNLOCKED, this.handleGridChange);
    this.floorGroup.clear(true, true);
    this.previewGroup.clear(true, true);
    this.markerGroup.clear(true, true);
    this.gridLines.destroy();
    this.floorTiles.clear();
    this.previewTiles.length = 0;
    this.markers.clear();
  }

  private subscribeToModel(): void {
    eventBus.on(GameEvents.GRID_OBJECT_PLACED, this.handleGridChange);
    eventBus.on(GameEvents.GRID_OBJECT_REMOVED, this.handleGridChange);
    eventBus.on(GameEvents.GRID_OBJECT_MOVED, this.handleGridChange);
    eventBus.on(GameEvents.GRID_AREA_UNLOCKED, this.handleGridChange);
  }

  private renderHover(): void {
    if (!this.hoveredCell) {
      this.previewTiles.forEach((tile) => tile.setVisible(false));
      return;
    }

    if (!this.preview) {
      this.ensurePreviewTiles(1);
      this.setPreviewTile(0, this.hoveredCell, 0xffffff);
      for (let index = 1; index < this.previewTiles.length; index += 1) {
        this.previewTiles[index].setVisible(false);
      }
      return;
    }

    const positions = this.model.getFootprintCells(
      this.preview.origin,
      this.preview.footprint,
      this.preview.orientation,
    );
    const inBoundsPositions = positions.filter((pos) => this.model.getCell(pos) !== null);
    this.ensurePreviewTiles(inBoundsPositions.length);
    const result = this.model.canPlace(
      this.preview.origin,
      this.preview.footprint,
      this.preview.orientation,
    );
    const tint = result.success && this.preview.affordable ? 0x43d17a : 0xf04444;
    inBoundsPositions.forEach((pos, index) => this.setPreviewTile(index, pos, tint));
    for (let index = inBoundsPositions.length; index < this.previewTiles.length; index += 1) {
      this.previewTiles[index].setVisible(false);
    }
  }

  private ensurePreviewTiles(count: number): void {
    while (this.previewTiles.length < count) {
      const tile = this.scene.add
        .image(0, 0, ImageKeys.TILE_HIGHLIGHT)
        .setDepth(DepthLayer.FLOOR_DECOR)
        .setAlpha(0.65);
      this.previewGroup.add(tile);
      this.previewTiles.push(tile);
    }
  }

  private setPreviewTile(index: number, pos: GridPosition, tint: number): void {
    const tile = this.previewTiles[index];
    placeOnGrid(tile, pos, 'floor', DepthLayer.FLOOR_DECOR);
    tile.setTint(tint).setAlpha(0.65).setVisible(true);
  }

  private drawGridLines(): void {
    this.gridLines.clear();
    this.gridLines.lineStyle(1, 0x251d1a, 0.35);
    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        const center = gridToWorld({ col, row });
        this.gridLines.strokePoints(
          [
            { x: center.x, y: center.y - TILE_HEIGHT / 2 },
            { x: center.x + TILE_WIDTH / 2, y: center.y },
            { x: center.x, y: center.y + TILE_HEIGHT / 2 },
            { x: center.x - TILE_WIDTH / 2, y: center.y },
          ],
          true,
        );
      }
    }
  }
}

function positionKey(pos: GridPosition): string {
  return `${pos.col},${pos.row}`;
}
