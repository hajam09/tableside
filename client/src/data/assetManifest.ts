import type { AssetEntry } from '../types/assets';

// Placeholder keys may be replaced by real files in ASSET_MANIFEST; runtime generation skips loaded keys.
export const ImageKeys = {
  FLOOR_A: 'tile_floor_a',
  FLOOR_B: 'tile_floor_b',
  TILE_HIGHLIGHT: 'tile_highlight',
  TABLE_SMALL: 'table_small',
  TABLE_LARGE: 'table_large',
  TABLE_FAMILY: 'table_family',
  CHAIR_FRONT: 'chair_front',
  CHAIR_BACK: 'chair_back',
  STOVE_FRONT: 'stove_front',
  STOVE_BACK: 'stove_back',
  WORK_CELL_MARKER: 'work_cell_marker',
  PLANT_SMALL: 'plant_small',
  FLOOR_LAMP: 'floor_lamp',
  FOUNTAIN: 'fountain',
  ICON_TABLE_SMALL: 'icon_table_small',
  ICON_TABLE_LARGE: 'icon_table_large',
  ICON_TABLE_FAMILY: 'icon_table_family',
  ICON_CHAIR_BASIC: 'icon_chair_basic',
  ICON_CHAIR_CUSHIONED: 'icon_chair_cushioned',
  ICON_STOVE_BASIC: 'icon_stove_basic',
  ICON_STOVE_DOUBLE: 'icon_stove_double',
  ICON_PLANT_SMALL: 'icon_plant_small',
  ICON_FLOOR_LAMP: 'icon_floor_lamp',
  ICON_FOUNTAIN: 'icon_fountain',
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
