import { SCENE_KEYS } from '../constants/gameConstants';
import { BaseScene } from '@scenes/BaseScene';

export class UIScene extends BaseScene {
  constructor() {
    super(SCENE_KEYS.UI);
  }

  protected override onCreate(): void {
    console.log('UIScene started');
  }
}
