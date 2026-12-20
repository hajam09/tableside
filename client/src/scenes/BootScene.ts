import { LoadingTextureKeys } from '@data/assetManifest';
import {
  LOADING_BAR_FILL_COLOR,
  LOADING_BAR_TRACK_COLOR,
  SCENE_KEYS,
} from '../constants/gameConstants';
import { BaseScene } from '@scenes/BaseScene';

export class BootScene extends BaseScene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  protected override onCreate(): void {
    const graphics = this.make.graphics({}, false);
    graphics.fillStyle(LOADING_BAR_TRACK_COLOR).fillRect(0, 0, 1, 1);
    graphics.generateTexture(LoadingTextureKeys.TRACK, 1, 1);
    graphics.clear().fillStyle(LOADING_BAR_FILL_COLOR).fillRect(0, 0, 1, 1);
    graphics.generateTexture(LoadingTextureKeys.FILL, 1, 1);
    graphics.destroy();
    this.scene.start(SCENE_KEYS.PRELOAD);
  }
}
