import { GRID_COLS, GRID_ROWS, SCENE_KEYS } from '../constants/gameConstants';
import { gridToWorld, worldToGrid } from '@utils/math';
import { BaseScene } from '@scenes/BaseScene';

export class BootScene extends BaseScene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  protected override onCreate(): void {
    console.log('BootScene started');
    const gridPosition = { col: GRID_COLS - 1, row: GRID_ROWS - 1 };
    const worldPosition = gridToWorld(gridPosition);
    const roundTrip = worldToGrid(worldPosition.x, worldPosition.y);
    console.assert(
      roundTrip.col === gridPosition.col && roundTrip.row === gridPosition.row,
      'Grid conversion round-trip failed',
    );
    this.add
      .text(this.centerX, this.centerY, 'Restaurant Game: it works!', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '32px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.scene.start(SCENE_KEYS.PRELOAD);
  }
}
