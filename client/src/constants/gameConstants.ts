import type { Milliseconds } from '../types';

export const TILE_WIDTH = 128;
export const TILE_HEIGHT = 64;
export const GRID_COLS = 12;
export const GRID_ROWS = 12;
export const MAX_LEVEL = 50;
export const GAME_WIDTH = (GRID_COLS + GRID_ROWS - 2) * (TILE_WIDTH / 2) + TILE_WIDTH;
export const GAME_HEIGHT = (GRID_COLS + GRID_ROWS - 2) * (TILE_HEIGHT / 2) + TILE_HEIGHT;
// Center offsets are half the projected grid span; the half-tile margins include diamond edges.
export const ISO_ORIGIN = {
  x: GAME_WIDTH / 2 - ((GRID_COLS - GRID_ROWS) / 2) * (TILE_WIDTH / 2),
  y: GAME_HEIGHT / 2 - ((GRID_COLS + GRID_ROWS - 2) / 2) * (TILE_HEIGHT / 2),
} as const;
export const CHARACTER_FOOT_OFFSET = 8;
export const CUSTOMER_WALK_DURATION_MS: Milliseconds = 2400;
export const OFFLINE_FINISH_THRESHOLD_MS: Milliseconds = 5000;
export const HOVER_TEXT_OFFSET = 12;
export const DIAMOND_EDGE_INSET = 1;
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
  FLOOR_OUTLINE: 0x7d492c,
  HIGHLIGHT: 0xffffff,
  TABLE: 0x79502f,
  TABLE_LEFT: 0x57371f,
  TABLE_RIGHT: 0x684327,
  CHAIR: 0x513621,
  CHAIR_LEFT: 0x392515,
  CHAIR_RIGHT: 0x462e1c,
  STOVE: 0x8b9299,
  STOVE_LEFT: 0x5d6268,
  STOVE_RIGHT: 0x737a81,
  BURNER: 0x343a40,
  CUSTOMER_SHADOW: 0x30251f,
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
