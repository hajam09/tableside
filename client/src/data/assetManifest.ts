import type { AssetEntry } from '../types/assets';

// Placeholder keys may be replaced by real files in ASSET_MANIFEST; runtime generation skips loaded keys.
export const ImageKeys = {
  FLOOR_A: 'tile_floor_a',
  FLOOR_B: 'tile_floor_b',
  TILE_HIGHLIGHT: 'tile_highlight',
  TABLE_SMALL: 'table_small',
  TABLE_LARGE: 'table_large',
  CHAIR_FRONT: 'chair_front',
  CHAIR_BACK: 'chair_back',
  STOVE_FRONT: 'stove_front',
  STOVE_BACK: 'stove_back',
  WORK_CELL_MARKER: 'work_cell_marker',
  DISH_FRIED_EGG: 'dish_fried_egg',
  DISH_BUTTERED_TOAST: 'dish_buttered_toast',
  DISH_TOMATO_SOUP: 'dish_tomato_soup',
  DISH_VEGGIE_OMELETTE: 'dish_veggie_omelette',
  DISH_PANCAKE_STACK: 'dish_pancake_stack',
  DISH_MUSHROOM_SOUP: 'dish_mushroom_soup',
  DISH_BEEF_BURGER: 'dish_beef_burger',
  DISH_SPAGHETTI_BOLOGNESE: 'dish_spaghetti_bolognese',
  DISH_ROAST_CHICKEN: 'dish_roast_chicken',
  DISH_LASAGNE: 'dish_lasagne',
  CUSTOMER: 'customer',
  COIN: 'coin',
  BUTTON: 'button',
} as const;

export const LoadingTextureKeys = {
  TRACK: 'loading_track',
  FILL: 'loading_fill',
} as const;

export const SpritesheetKeys = {
  // CUSTOMER: 'customer_sheet',
} as const;
export const AudioKeys = {
  // SERVICE_BELL: 'service_bell',
} as const;

export type ImageKey = (typeof ImageKeys)[keyof typeof ImageKeys];
export type SpritesheetKey = (typeof SpritesheetKeys)[keyof typeof SpritesheetKeys];
export type AudioKey = (typeof AudioKeys)[keyof typeof AudioKeys];

export const ASSET_MANIFEST: readonly AssetEntry<ImageKey, SpritesheetKey, AudioKey>[] = [
  // Image example: { type: 'image', key: ImageKeys.CUSTOMER, path: 'characters/customer.png' }
  // Spritesheet example: { type: 'spritesheet', key: SpritesheetKeys.CUSTOMER, path: 'characters/customer.png', frameConfig: { frameWidth: 48 } }
  // Audio example: { type: 'audio', key: AudioKeys.SERVICE_BELL, path: 'audio/service-bell.mp3' }
] satisfies readonly AssetEntry<ImageKey, SpritesheetKey, AudioKey>[];
