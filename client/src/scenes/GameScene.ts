import { GRID_COLS, GRID_ROWS, SCENE_KEYS, TILE_SIZE } from '../constants/gameConstants';
import { ImageKeys } from '@data/assetManifest';
import type { ImageKey } from '@data/assetManifest';
import { BaseScene } from '@scenes/BaseScene';
import { gridToWorld } from '@utils/math';
import type { GridPosition } from '../types';

const TEMP_OBJECTS: readonly { key: ImageKey; position: GridPosition }[] = [
  { key: ImageKeys.TABLE, position: { col: 5, row: 4 } },
  { key: ImageKeys.CHAIR, position: { col: 6, row: 4 } },
  { key: ImageKeys.STOVE, position: { col: 10, row: 4 } },
  { key: ImageKeys.CUSTOMER, position: { col: 8, row: 6 } },
];

export class GameScene extends BaseScene {
  constructor() {
    super(SCENE_KEYS.GAME);
  }

  protected override onCreate(): void {
    console.log('GameScene started');
    // TEMP: remove in RG-5
    const offsetX = this.centerX - (GRID_COLS * TILE_SIZE) / 2;
    const offsetY = this.centerY - (GRID_ROWS * TILE_SIZE) / 2;
    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        const world = gridToWorld({ col, row });
        const key = (col + row) % 2 === 0 ? ImageKeys.FLOOR_A : ImageKeys.FLOOR_B;
        this.add.image(offsetX + world.x, offsetY + world.y, key);
      }
    }

    for (const { key, position } of TEMP_OBJECTS) {
      const world = gridToWorld(position);
      this.add.image(offsetX + world.x, offsetY + world.y, key);
    }
    this.scene.launch(SCENE_KEYS.UI);
  }
}
