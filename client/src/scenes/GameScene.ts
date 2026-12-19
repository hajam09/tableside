import { SCENE_KEYS } from '../constants/gameConstants';
import { BaseScene } from '@scenes/BaseScene';

export class GameScene extends BaseScene {
  constructor() {
    super(SCENE_KEYS.GAME);
  }

  protected override onCreate(): void {
    console.log('GameScene started');
    this.scene.launch(SCENE_KEYS.UI);
  }
}
