import type { AudioKey, ImageKey, SpritesheetKey } from '@data/assetManifest';

export interface SpritesheetFrameConfig {
  frameWidth: number;
  frameHeight?: number;
  startFrame?: number;
  endFrame?: number;
  margin?: number;
  spacing?: number;
}

export interface ImageAssetEntry<K extends string = ImageKey> {
  type: 'image';
  key: K;
  path: string;
}

export interface SpritesheetAssetEntry<K extends string = SpritesheetKey> {
  type: 'spritesheet';
  key: K;
  path: string;
  frameConfig: SpritesheetFrameConfig;
}

export interface AudioAssetEntry<K extends string = AudioKey> {
  type: 'audio';
  key: K;
  path: string;
}

export type AssetEntry<
  I extends string = ImageKey,
  S extends string = SpritesheetKey,
  A extends string = AudioKey,
> = ImageAssetEntry<I> | SpritesheetAssetEntry<S> | AudioAssetEntry<A>;
