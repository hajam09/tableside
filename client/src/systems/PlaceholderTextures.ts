import type Phaser from 'phaser';
import { ImageKeys } from '@data/assetManifest';
import type { ImageKey } from '@data/assetManifest';
import { PLACEHOLDER_COLORS, TILE_SIZE } from '../constants/gameConstants';

const CUSTOMER_SIZE = 48;
const COIN_SIZE = 24;
const BUTTON_WIDTH = 200;
const BUTTON_HEIGHT = 56;
const OBJECT_PADDING = 6;
const TABLE_RADIUS = 8;
const CHAIR_RADIUS = 12;
const BURNER_RADIUS = 9;
const BURNER_OFFSET = 15;
const OUTLINE_WIDTH = 3;

/** Generates simple runtime textures wherever no real asset has been loaded. */
export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  generate(scene, ImageKeys.FLOOR_A, TILE_SIZE, TILE_SIZE, (graphics) => {
    graphics.fillStyle(PLACEHOLDER_COLORS.FLOOR_A).fillRect(0, 0, TILE_SIZE, TILE_SIZE);
  });
  generate(scene, ImageKeys.FLOOR_B, TILE_SIZE, TILE_SIZE, (graphics) => {
    graphics.fillStyle(PLACEHOLDER_COLORS.FLOOR_B).fillRect(0, 0, TILE_SIZE, TILE_SIZE);
  });
  generate(scene, ImageKeys.TABLE, TILE_SIZE, TILE_SIZE, (graphics) => {
    graphics
      .fillStyle(PLACEHOLDER_COLORS.TABLE)
      .fillRoundedRect(
        OBJECT_PADDING,
        OBJECT_PADDING,
        TILE_SIZE - OBJECT_PADDING * 2,
        TILE_SIZE - OBJECT_PADDING * 2,
        TABLE_RADIUS,
      );
  });
  generate(scene, ImageKeys.CHAIR, TILE_SIZE, TILE_SIZE, (graphics) => {
    graphics
      .fillStyle(PLACEHOLDER_COLORS.CHAIR)
      .fillCircle(TILE_SIZE / 2, TILE_SIZE / 2, CHAIR_RADIUS);
  });
  generate(scene, ImageKeys.STOVE, TILE_SIZE, TILE_SIZE, (graphics) => {
    graphics.fillStyle(PLACEHOLDER_COLORS.STOVE).fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    graphics
      .fillStyle(PLACEHOLDER_COLORS.BURNER)
      .fillCircle(TILE_SIZE / 2 - BURNER_OFFSET, TILE_SIZE / 2, BURNER_RADIUS)
      .fillCircle(TILE_SIZE / 2 + BURNER_OFFSET, TILE_SIZE / 2, BURNER_RADIUS);
  });
  generate(scene, ImageKeys.CUSTOMER, CUSTOMER_SIZE, CUSTOMER_SIZE, (graphics) => {
    graphics.lineStyle(OUTLINE_WIDTH, PLACEHOLDER_COLORS.CUSTOMER_OUTLINE);
    graphics
      .fillStyle(PLACEHOLDER_COLORS.CUSTOMER)
      .fillCircle(CUSTOMER_SIZE / 2, CUSTOMER_SIZE / 2, CUSTOMER_SIZE / 2 - OUTLINE_WIDTH);
    graphics.strokeCircle(CUSTOMER_SIZE / 2, CUSTOMER_SIZE / 2, CUSTOMER_SIZE / 2 - OUTLINE_WIDTH);
  });
  generate(scene, ImageKeys.COIN, COIN_SIZE, COIN_SIZE, (graphics) => {
    graphics
      .fillStyle(PLACEHOLDER_COLORS.COIN)
      .fillCircle(COIN_SIZE / 2, COIN_SIZE / 2, COIN_SIZE / 2);
  });
  generate(scene, ImageKeys.BUTTON, BUTTON_WIDTH, BUTTON_HEIGHT, (graphics) => {
    graphics
      .fillStyle(PLACEHOLDER_COLORS.BUTTON)
      .fillRoundedRect(0, 0, BUTTON_WIDTH, BUTTON_HEIGHT, TABLE_RADIUS);
  });
}

function generate(
  scene: Phaser.Scene,
  key: ImageKey,
  width: number,
  height: number,
  draw: (graphics: Phaser.GameObjects.Graphics) => void,
): void {
  if (scene.textures.exists(key)) {
    return;
  }

  const graphics = scene.make.graphics({}, false);
  draw(graphics);
  graphics.generateTexture(key, width, height);
  graphics.destroy();
}
