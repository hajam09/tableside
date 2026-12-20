import Phaser from 'phaser';
import { GameEvents } from '../constants/events';
import {
  ASSET_BASE_PATH,
  LOADING_BAR_HEIGHT,
  LOADING_BAR_WIDTH,
  MIN_LOADING_SCREEN_MS,
  SCENE_KEYS,
  TITLE,
} from '../constants/gameConstants';
import { ASSET_MANIFEST, LoadingTextureKeys } from '@data/assetManifest';
import { eventBus } from '@systems/EventBus';
import { queueAssets } from '@systems/AssetLoader';
import { generatePlaceholderTextures } from '@systems/PlaceholderTextures';
import { BaseScene } from '@scenes/BaseScene';

export class PreloadScene extends BaseScene {
  private progressFill?: Phaser.GameObjects.Image;
  private progressText?: Phaser.GameObjects.Text;
  private hasLoaded = false;
  private minimumTimeElapsed = false;
  private readonly loadedAssetKeys = new Set<string>();
  private readonly failedAssetKeys = new Set<string>();

  constructor() {
    super(SCENE_KEYS.PRELOAD);
  }

  protected override onCreate(): void {
    console.log('PreloadScene started');
    this.time.delayedCall(MIN_LOADING_SCREEN_MS, () => {
      this.minimumTimeElapsed = true;
      this.startGameWhenReady();
    });
    this.add
      .text(this.centerX, this.centerY - LOADING_BAR_HEIGHT * 2, TITLE, {
        fontFamily: 'Arial, sans-serif',
        fontSize: '32px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.add
      .image(this.centerX, this.centerY, LoadingTextureKeys.TRACK)
      .setDisplaySize(LOADING_BAR_WIDTH, LOADING_BAR_HEIGHT);
    this.progressFill = this.add
      .image(this.centerX - LOADING_BAR_WIDTH / 2, this.centerY, LoadingTextureKeys.FILL)
      .setOrigin(0, 0.5)
      .setDisplaySize(0, LOADING_BAR_HEIGHT);
    this.progressText = this.add
      .text(this.centerX, this.centerY + LOADING_BAR_HEIGHT, '0%', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '18px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0);

    this.load.on(Phaser.Loader.Events.PROGRESS, this.updateProgress, this);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, this.onLoadError, this);
    this.load.on(Phaser.Loader.Events.FILE_COMPLETE, this.onFileComplete, this);
    this.load.once(Phaser.Loader.Events.COMPLETE, this.onLoadComplete, this);
    queueAssets(this, ASSET_MANIFEST);
    this.load.start();
  }

  private updateProgress(progress: number): void {
    this.progressFill?.setDisplaySize(LOADING_BAR_WIDTH * progress, LOADING_BAR_HEIGHT);
    this.progressText?.setText(`${Math.round(progress * 100)}%`);
  }

  private onLoadError(file: Phaser.Loader.File): void {
    this.failedAssetKeys.add(file.key);
    console.error(`Failed to load asset "${file.key}" from "${file.url}"`);
  }

  private onFileComplete(key: string): void {
    this.loadedAssetKeys.add(key);
  }

  private onLoadComplete(): void {
    this.load.off(Phaser.Loader.Events.PROGRESS, this.updateProgress, this);
    this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.onLoadError, this);
    this.load.off(Phaser.Loader.Events.FILE_COMPLETE, this.onFileComplete, this);
    for (const asset of ASSET_MANIFEST) {
      if (!this.loadedAssetKeys.has(asset.key) && !this.failedAssetKeys.has(asset.key)) {
        console.error(`Failed to load asset "${asset.key}" from "${ASSET_BASE_PATH}${asset.path}"`);
      }
    }
    this.updateProgress(1);
    generatePlaceholderTextures(this);
    eventBus.emit(GameEvents.GAME_READY, undefined);
    this.hasLoaded = true;
    this.startGameWhenReady();
  }

  private startGameWhenReady(): void {
    if (this.hasLoaded && this.minimumTimeElapsed) {
      this.scene.start(SCENE_KEYS.GAME);
    }
  }
}
