import { GameEvents } from '../constants/events';
import { SCENE_KEYS } from '../constants/gameConstants';
import { eventBus } from '@systems/EventBus';
import { BaseScene } from '@scenes/BaseScene';

export class PreloadScene extends BaseScene {
  constructor() {
    super(SCENE_KEYS.PRELOAD);
  }

  protected override onCreate(): void {
    console.log('PreloadScene started');
    eventBus.once(GameEvents.GAME_READY, () => {
      this.scene.start(SCENE_KEYS.GAME);
    });
    eventBus.emit(GameEvents.GAME_READY, undefined);
  }
}
