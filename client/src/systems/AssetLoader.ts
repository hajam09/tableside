import type Phaser from 'phaser';
import type { AssetEntry } from '../types/assets';
import { ASSET_BASE_PATH } from '../constants/gameConstants';

/** Adds every manifest entry to a scene's Phaser loader queue. */
export function queueAssets(scene: Phaser.Scene, manifest: readonly AssetEntry[]): void {
  for (const asset of manifest) {
    const path = `${ASSET_BASE_PATH}${asset.path}`;

    switch (asset.type) {
      case 'image':
        scene.load.image(asset.key, path);
        break;
      case 'spritesheet':
        scene.load.spritesheet(asset.key, path, asset.frameConfig);
        break;
      case 'audio':
        scene.load.audio(asset.key, path);
        break;
      default:
        assertNever(asset);
    }
  }
}

function assertNever(value: never): never {
  throw new Error(`Unsupported asset type: ${String(value)}`);
}
