import Phaser from 'phaser';
import { BootScene } from '@scenes/BootScene';
import { GameScene } from '@scenes/GameScene';
import { PreloadScene } from '@scenes/PreloadScene';
import { UIScene } from '@scenes/UIScene';
import { GAME_HEIGHT, GAME_WIDTH, TARGET_FPS } from '../constants/gameConstants';

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#1e1e2e',
  pixelArt: false,
  roundPixels: false,
  antialias: true,
  antialiasGL: true,
  fps: {
    target: TARGET_FPS,
  },
  input: {
    mouse: {
      preventDefaultWheel: true,
    },
  },
  disableContextMenu: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // Phaser's default visibility handler pauses on HIDDEN and resumes on VISIBLE, preserving loop timing.
  // No physics system is configured; Phaser therefore does not start one.
  scene: [BootScene, PreloadScene, GameScene, UIScene],
};
