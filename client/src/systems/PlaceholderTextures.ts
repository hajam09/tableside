import type Phaser from 'phaser';
import { ImageKeys } from '@data/assetManifest';
import type { ImageKey } from '@data/assetManifest';
import { PLACEHOLDER_COLORS, TILE_HEIGHT, TILE_WIDTH } from '../constants/gameConstants';

const FLOOR_OUTLINE_WIDTH = 1;
const HIGHLIGHT_OUTLINE_WIDTH = 2;
const HIGHLIGHT_FILL_ALPHA = 0.3;
const TABLE_HEIGHT = 40;
const TABLE_TEXTURE_HEIGHT = TILE_HEIGHT + TABLE_HEIGHT;
const TABLE_RADIUS = 8;
const CHAIR_WIDTH = 64;
const CHAIR_HEIGHT = 96;
const STOVE_HEIGHT = 40;
const STOVE_TEXTURE_HEIGHT = TILE_HEIGHT + STOVE_HEIGHT;
const CUSTOMER_WIDTH = 48;
const CUSTOMER_HEIGHT = 80;
const COIN_SIZE = 24;
const BUTTON_WIDTH = 200;
const BUTTON_HEIGHT = 56;
const BURNER_WIDTH = 24;
const BURNER_HEIGHT = 12;
const BURNER_OFFSET = 20;
const OUTLINE_WIDTH = 2;
const CHAIR_BACK_WIDTH = 36;
const CHAIR_BACK_HEIGHT = 32;
const CHAIR_SEAT_WIDTH = 60;
const CHAIR_SEAT_DEPTH = 32;
const CUSTOMER_HEAD_RADIUS = 12;
const CUSTOMER_BODY_WIDTH = 30;
const CUSTOMER_BODY_HEIGHT = 30;
const CUSTOMER_BODY_CENTER_Y = 48;
const CUSTOMER_SHADOW_WIDTH = 32;
const CUSTOMER_SHADOW_HEIGHT = 8;

/** Generates simple runtime textures wherever no real asset has been loaded. */
export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  generate(scene, ImageKeys.FLOOR_A, TILE_WIDTH, TILE_HEIGHT, (graphics) => {
    drawFloorTile(graphics, PLACEHOLDER_COLORS.FLOOR_A);
  });
  generate(scene, ImageKeys.FLOOR_B, TILE_WIDTH, TILE_HEIGHT, (graphics) => {
    drawFloorTile(graphics, PLACEHOLDER_COLORS.FLOOR_B);
  });
  generate(scene, ImageKeys.TILE_HIGHLIGHT, TILE_WIDTH, TILE_HEIGHT, (graphics) => {
    graphics.fillStyle(PLACEHOLDER_COLORS.HIGHLIGHT, HIGHLIGHT_FILL_ALPHA);
    drawDiamondPath(graphics);
    graphics.fillPath();
    graphics.lineStyle(HIGHLIGHT_OUTLINE_WIDTH, PLACEHOLDER_COLORS.HIGHLIGHT);
    drawDiamondPath(graphics);
    graphics.strokePath();
  });
  generate(scene, ImageKeys.TABLE, TILE_WIDTH, TABLE_TEXTURE_HEIGHT, (graphics) => {
    drawBlock(
      graphics,
      TABLE_TEXTURE_HEIGHT,
      PLACEHOLDER_COLORS.TABLE_LEFT,
      PLACEHOLDER_COLORS.TABLE_RIGHT,
      PLACEHOLDER_COLORS.TABLE,
    );
    graphics.lineStyle(OUTLINE_WIDTH, PLACEHOLDER_COLORS.TABLE_LEFT);
    drawDiamondPath(graphics, TILE_WIDTH, TILE_HEIGHT);
    graphics.strokePath();
    graphics
      .fillStyle(PLACEHOLDER_COLORS.TABLE)
      .fillRoundedRect(
        TILE_WIDTH / 2 - TABLE_RADIUS,
        TILE_HEIGHT / 2 - TABLE_RADIUS,
        TABLE_RADIUS * 2,
        TABLE_RADIUS * 2,
        TABLE_RADIUS / 2,
      );
  });
  generate(scene, ImageKeys.CHAIR, CHAIR_WIDTH, CHAIR_HEIGHT, (graphics) => {
    const centerX = CHAIR_WIDTH / 2;
    const seatCenterY = CHAIR_HEIGHT - TILE_HEIGHT / 2;
    graphics.fillStyle(PLACEHOLDER_COLORS.CHAIR_LEFT);
    drawPolygon(graphics, [
      { x: centerX - CHAIR_BACK_WIDTH / 2, y: seatCenterY - CHAIR_BACK_HEIGHT },
      { x: centerX, y: seatCenterY - CHAIR_BACK_HEIGHT / 2 },
      { x: centerX + CHAIR_BACK_WIDTH / 2, y: seatCenterY - CHAIR_BACK_HEIGHT },
      { x: centerX + CHAIR_BACK_WIDTH / 2, y: seatCenterY },
      { x: centerX, y: seatCenterY + CHAIR_BACK_HEIGHT / 2 },
      { x: centerX - CHAIR_BACK_WIDTH / 2, y: seatCenterY },
    ]);
    graphics.fillStyle(PLACEHOLDER_COLORS.CHAIR_LEFT);
    drawPolygon(graphics, [
      { x: centerX - CHAIR_SEAT_WIDTH / 2, y: seatCenterY },
      { x: centerX, y: seatCenterY + CHAIR_SEAT_DEPTH / 2 },
      { x: centerX, y: CHAIR_HEIGHT },
      { x: centerX - CHAIR_SEAT_WIDTH / 2, y: CHAIR_HEIGHT - CHAIR_SEAT_DEPTH / 2 },
    ]);
    graphics.fillStyle(PLACEHOLDER_COLORS.CHAIR_RIGHT);
    drawPolygon(graphics, [
      { x: centerX + CHAIR_SEAT_WIDTH / 2, y: seatCenterY },
      { x: centerX, y: seatCenterY + CHAIR_SEAT_DEPTH / 2 },
      { x: centerX, y: CHAIR_HEIGHT },
      { x: centerX + CHAIR_SEAT_WIDTH / 2, y: CHAIR_HEIGHT - CHAIR_SEAT_DEPTH / 2 },
    ]);
    graphics.fillStyle(PLACEHOLDER_COLORS.CHAIR);
    drawPolygon(graphics, [
      { x: centerX, y: seatCenterY - CHAIR_SEAT_DEPTH / 2 },
      { x: centerX + CHAIR_SEAT_WIDTH / 2, y: seatCenterY },
      { x: centerX, y: seatCenterY + CHAIR_SEAT_DEPTH / 2 },
      { x: centerX - CHAIR_SEAT_WIDTH / 2, y: seatCenterY },
    ]);
  });
  generate(scene, ImageKeys.STOVE, TILE_WIDTH, STOVE_TEXTURE_HEIGHT, (graphics) => {
    drawBlock(
      graphics,
      STOVE_TEXTURE_HEIGHT,
      PLACEHOLDER_COLORS.STOVE_LEFT,
      PLACEHOLDER_COLORS.STOVE_RIGHT,
      PLACEHOLDER_COLORS.STOVE,
    );
    graphics.fillStyle(PLACEHOLDER_COLORS.BURNER);
    graphics.fillEllipse(
      TILE_WIDTH / 2 - BURNER_OFFSET,
      TILE_HEIGHT / 2,
      BURNER_WIDTH,
      BURNER_HEIGHT,
    );
    graphics.fillEllipse(
      TILE_WIDTH / 2 + BURNER_OFFSET,
      TILE_HEIGHT / 2,
      BURNER_WIDTH,
      BURNER_HEIGHT,
    );
  });
  generate(scene, ImageKeys.CUSTOMER, CUSTOMER_WIDTH, CUSTOMER_HEIGHT, (graphics) => {
    graphics.fillStyle(PLACEHOLDER_COLORS.CUSTOMER_SHADOW, 0.45);
    graphics.fillEllipse(
      CUSTOMER_WIDTH / 2,
      CUSTOMER_HEIGHT - CUSTOMER_SHADOW_HEIGHT / 2,
      CUSTOMER_SHADOW_WIDTH,
      CUSTOMER_SHADOW_HEIGHT,
    );
    graphics.lineStyle(OUTLINE_WIDTH, PLACEHOLDER_COLORS.CUSTOMER_OUTLINE);
    graphics.fillStyle(PLACEHOLDER_COLORS.CUSTOMER);
    graphics.fillEllipse(
      CUSTOMER_WIDTH / 2,
      CUSTOMER_BODY_CENTER_Y,
      CUSTOMER_BODY_WIDTH,
      CUSTOMER_BODY_HEIGHT,
    );
    graphics.strokeEllipse(
      CUSTOMER_WIDTH / 2,
      CUSTOMER_BODY_CENTER_Y,
      CUSTOMER_BODY_WIDTH,
      CUSTOMER_BODY_HEIGHT,
    );
    graphics.fillCircle(
      CUSTOMER_WIDTH / 2,
      CUSTOMER_HEAD_RADIUS + OUTLINE_WIDTH,
      CUSTOMER_HEAD_RADIUS,
    );
    graphics.strokeCircle(
      CUSTOMER_WIDTH / 2,
      CUSTOMER_HEAD_RADIUS + OUTLINE_WIDTH,
      CUSTOMER_HEAD_RADIUS,
    );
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

function drawFloorTile(graphics: Phaser.GameObjects.Graphics, color: number): void {
  graphics.fillStyle(color);
  drawDiamondPath(graphics);
  graphics.fillPath();
  graphics.lineStyle(FLOOR_OUTLINE_WIDTH, PLACEHOLDER_COLORS.FLOOR_OUTLINE, 0.7);
  drawDiamondPath(graphics);
  graphics.strokePath();
}

function drawBlock(
  graphics: Phaser.GameObjects.Graphics,
  textureHeight: number,
  leftColor: number,
  rightColor: number,
  topColor: number,
): void {
  const halfWidth = TILE_WIDTH / 2;
  const halfHeight = TILE_HEIGHT / 2;
  const baseY = textureHeight;
  const baseSideY = baseY - halfHeight;

  graphics.fillStyle(leftColor);
  drawPolygon(graphics, [
    { x: 0, y: halfHeight },
    { x: halfWidth, y: TILE_HEIGHT },
    { x: halfWidth, y: baseY },
    { x: 0, y: baseSideY },
  ]);
  graphics.fillStyle(rightColor);
  drawPolygon(graphics, [
    { x: TILE_WIDTH, y: halfHeight },
    { x: halfWidth, y: TILE_HEIGHT },
    { x: halfWidth, y: baseY },
    { x: TILE_WIDTH, y: baseSideY },
  ]);
  graphics.fillStyle(topColor);
  drawDiamondPath(graphics);
  graphics.fillPath();
}

function drawDiamondPath(
  graphics: Phaser.GameObjects.Graphics,
  width: number = TILE_WIDTH,
  height: number = TILE_HEIGHT,
): void {
  tracePolygon(graphics, [
    { x: width / 2, y: 0 },
    { x: width, y: height / 2 },
    { x: width / 2, y: height },
    { x: 0, y: height / 2 },
  ]);
}

function drawPolygon(
  graphics: Phaser.GameObjects.Graphics,
  points: readonly { x: number; y: number }[],
): void {
  tracePolygon(graphics, points);
  graphics.fillPath();
}

function tracePolygon(
  graphics: Phaser.GameObjects.Graphics,
  points: readonly { x: number; y: number }[],
): void {
  const [first, ...remaining] = points;
  graphics.beginPath();
  graphics.moveTo(first.x, first.y);
  for (const point of remaining) {
    graphics.lineTo(point.x, point.y);
  }
  graphics.closePath();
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
