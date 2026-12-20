export const TILE_SIZE = 64;
export const GRID_COLS = 16;
export const GRID_ROWS = 10;
export const TITLE = 'Restaurant Game';
export const TARGET_FPS = 60;
export const MIN_LOADING_SCREEN_MS = 400;
export const LOADING_BAR_WIDTH = 400;
export const LOADING_BAR_HEIGHT = 24;
export const LOADING_BAR_TRACK_COLOR = 0x343a40;
export const LOADING_BAR_FILL_COLOR = 0xf2c94c;
export const ASSET_BASE_PATH = '/assets/';

export const PLACEHOLDER_COLORS = {
  FLOOR_A: 0xc98b55,
  FLOOR_B: 0xb97846,
  TABLE: 0x79502f,
  CHAIR: 0x513621,
  STOVE: 0x8b9299,
  BURNER: 0x343a40,
  CUSTOMER: 0xe88a75,
  CUSTOMER_OUTLINE: 0x8e463f,
  COIN: 0xf2c94c,
  BUTTON: 0x79502f,
} as const;

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  GAME: 'GameScene',
  UI: 'UIScene',
} as const;
