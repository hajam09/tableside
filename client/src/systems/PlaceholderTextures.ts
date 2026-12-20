import type Phaser from 'phaser';
import { ImageKeys } from '@data/assetManifest';
import type { ImageKey } from '@data/assetManifest';
import { getAllRecipes } from '@data/recipeHelpers';
import { getAllObjectDefs } from '@data/objectHelpers';
import { PLACEHOLDER_COLORS, TILE_HEIGHT, TILE_WIDTH } from '../constants/gameConstants';
import { hslToHex, stringToHue } from '../utils/color';

const FLOOR_OUTLINE_WIDTH = 1;
const HIGHLIGHT_OUTLINE_WIDTH = 2;
const HIGHLIGHT_FILL_ALPHA = 0.3;
const TABLE_HEIGHT = 40;
const TABLE_TEXTURE_HEIGHT = TILE_HEIGHT + TABLE_HEIGHT;
const TABLE_RADIUS = 8;
const CHAIR_WIDTH = 40;
const CHAIR_HEIGHT = 56;
const STOVE_HEIGHT = 48;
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
const CUSTOMER_HEAD_RADIUS = 12;
const CUSTOMER_BODY_WIDTH = 30;
const CUSTOMER_BODY_HEIGHT = 30;
const CUSTOMER_BODY_CENTER_Y = 48;
const CUSTOMER_SHADOW_WIDTH = 32;
const CUSTOMER_SHADOW_HEIGHT = 8;
const DISH_ICON_SIZE = 64;
const TABLE_FAMILY_WIDTH = TILE_WIDTH * 2;
const TABLE_FAMILY_HEIGHT = TILE_HEIGHT * 2;
const PLANT_WIDTH = TILE_WIDTH;
const PLANT_HEIGHT = 64;
const LAMP_WIDTH = 24;
const LAMP_HEIGHT = 96;
const FOUNTAIN_WIDTH = TILE_WIDTH * 2;
const FOUNTAIN_HEIGHT = TILE_HEIGHT * 2;
const OBJECT_ICON_SIZE = 64;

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
  generate(scene, ImageKeys.WORK_CELL_MARKER, TILE_WIDTH, TILE_HEIGHT, (graphics) => {
    graphics.fillStyle(0x2980ff, 0.3);
    drawDiamondPath(graphics);
    graphics.fillPath();
    graphics.lineStyle(HIGHLIGHT_OUTLINE_WIDTH, 0x55aaff, 0.95);
    drawDiamondPath(graphics);
    graphics.strokePath();
  });
  generate(scene, ImageKeys.TABLE_SMALL, TILE_WIDTH, TABLE_TEXTURE_HEIGHT, (graphics) => {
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
  generate(
    scene,
    ImageKeys.TABLE_LARGE,
    TILE_WIDTH * 1.5,
    TILE_HEIGHT * 1.5 + TABLE_HEIGHT,
    (graphics) => {
      drawBlock(
        graphics,
        TILE_HEIGHT * 1.5 + TABLE_HEIGHT,
        PLACEHOLDER_COLORS.TABLE_LEFT,
        PLACEHOLDER_COLORS.TABLE_RIGHT,
        PLACEHOLDER_COLORS.TABLE,
        TILE_WIDTH * 1.5,
        TILE_HEIGHT * 1.5,
      );
    },
  );
  generate(
    scene,
    ImageKeys.TABLE_FAMILY,
    TABLE_FAMILY_WIDTH,
    TABLE_FAMILY_HEIGHT + TABLE_HEIGHT,
    (graphics) => {
      drawBlock(
        graphics,
        TABLE_FAMILY_HEIGHT + TABLE_HEIGHT,
        PLACEHOLDER_COLORS.TABLE_LEFT,
        PLACEHOLDER_COLORS.TABLE_RIGHT,
        PLACEHOLDER_COLORS.TABLE,
        TABLE_FAMILY_WIDTH,
        TABLE_FAMILY_HEIGHT,
      );
    },
  );
  generate(scene, ImageKeys.CHAIR_FRONT, CHAIR_WIDTH, CHAIR_HEIGHT, (graphics) => {
    drawChair(graphics, false);
  });
  generate(scene, ImageKeys.CHAIR_BACK, CHAIR_WIDTH, CHAIR_HEIGHT, (graphics) => {
    drawChair(graphics, true);
  });
  generate(scene, ImageKeys.STOVE_FRONT, TILE_WIDTH, STOVE_TEXTURE_HEIGHT, (graphics) => {
    drawStove(graphics, false);
  });
  generate(scene, ImageKeys.STOVE_BACK, TILE_WIDTH, STOVE_TEXTURE_HEIGHT, (graphics) => {
    drawStove(graphics, true);
  });
  generate(scene, ImageKeys.PLANT_SMALL, PLANT_WIDTH, PLANT_HEIGHT, (graphics) => {
    drawPlant(graphics);
  });
  generate(scene, ImageKeys.FLOOR_LAMP, LAMP_WIDTH, LAMP_HEIGHT, (graphics) => {
    drawFloorLamp(graphics);
  });
  generate(scene, ImageKeys.FOUNTAIN, FOUNTAIN_WIDTH, FOUNTAIN_HEIGHT, (graphics) => {
    drawFountain(graphics);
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
  for (const recipe of getAllRecipes()) {
    generate(scene, recipe.iconKey, DISH_ICON_SIZE, DISH_ICON_SIZE, (graphics) => {
      drawDishIcon(graphics, recipe.id);
    });
  }
  for (const definition of getAllObjectDefs()) {
    generate(scene, definition.iconKey, OBJECT_ICON_SIZE, OBJECT_ICON_SIZE, (graphics) => {
      drawObjectIcon(graphics, definition.id);
    });
  }
}

/** Lists all keys generated by this module without requiring a Phaser scene. */
export function getPlaceholderTextureKeys(): ImageKey[] {
  return [...new Set(Object.values(ImageKeys))];
}

function drawDishIcon(graphics: Phaser.GameObjects.Graphics, recipeId: string): void {
  const foodColor = hslToHex(stringToHue(recipeId), 0.62, 0.48);
  graphics.fillStyle(0xd8d8d8, 0.28);
  graphics.fillEllipse(32, 36, 54, 46);
  graphics.fillStyle(0xffffff);
  graphics.fillEllipse(32, 32, 52, 48);
  graphics.lineStyle(2, 0xd9dfe4, 1);
  graphics.strokeEllipse(32, 32, 46, 42);
  graphics.fillStyle(foodColor);
  graphics.fillEllipse(32, 31, 27, 21);
  graphics.fillStyle(0xffffff, 0.3);
  graphics.fillEllipse(27, 27, 7, 4);
}

function drawObjectIcon(graphics: Phaser.GameObjects.Graphics, objectId: string): void {
  const baseColor = hslToHex(stringToHue(objectId), 0.55, 0.48);
  graphics.fillStyle(0x282c34);
  graphics.fillRoundedRect(2, 2, 60, 60, 11);
  graphics.fillStyle(0xffffff, 0.16);
  graphics.fillRoundedRect(5, 5, 54, 54, 8);
  graphics.fillStyle(shadeColor(baseColor, 0.68));
  drawPolygon(graphics, [
    { x: 13, y: 32 },
    { x: 32, y: 21 },
    { x: 51, y: 32 },
    { x: 32, y: 43 },
  ]);
  graphics.fillStyle(shadeColor(baseColor, 0.48));
  drawPolygon(graphics, [
    { x: 13, y: 32 },
    { x: 32, y: 43 },
    { x: 32, y: 53 },
    { x: 13, y: 42 },
  ]);
  graphics.fillStyle(baseColor);
  drawPolygon(graphics, [
    { x: 51, y: 32 },
    { x: 32, y: 43 },
    { x: 32, y: 53 },
    { x: 51, y: 42 },
  ]);
}

function shadeColor(color: number, factor: number): number {
  const red = Math.round(((color >> 16) & 0xff) * factor);
  const green = Math.round(((color >> 8) & 0xff) * factor);
  const blue = Math.round((color & 0xff) * factor);
  return (red << 16) | (green << 8) | blue;
}

function drawPlant(graphics: Phaser.GameObjects.Graphics): void {
  const centerX = PLANT_WIDTH / 2;
  graphics.fillStyle(0x302a25, 0.35);
  graphics.fillEllipse(centerX, PLANT_HEIGHT - 4, 50, 11);
  graphics.fillStyle(0x9b5938);
  graphics.fillRoundedRect(centerX - 16, 43, 32, 17, 4);
  graphics.fillStyle(0x68402d);
  graphics.fillRect(centerX - 15, 43, 30, 4);
  graphics.fillStyle(0x3e9b55);
  graphics.fillEllipse(centerX, 26, 13, 30);
  graphics.fillEllipse(centerX - 12, 31, 20, 12);
  graphics.fillEllipse(centerX + 12, 31, 20, 12);
  graphics.fillEllipse(centerX - 8, 19, 16, 11);
  graphics.fillEllipse(centerX + 8, 19, 16, 11);
}

function drawFloorLamp(graphics: Phaser.GameObjects.Graphics): void {
  graphics.fillStyle(0x302a25, 0.35);
  graphics.fillEllipse(LAMP_WIDTH / 2, LAMP_HEIGHT - 4, 23, 8);
  graphics.fillStyle(0x4d5963);
  graphics.fillRoundedRect(10, 23, 4, 68, 2);
  graphics.fillStyle(0xe4b84f);
  graphics.fillEllipse(LAMP_WIDTH / 2, 19, 22, 18);
  graphics.fillStyle(0xffe6a3, 0.55);
  graphics.fillEllipse(LAMP_WIDTH / 2, 20, 11, 8);
  graphics.fillStyle(0x4d5963);
  graphics.fillEllipse(LAMP_WIDTH / 2, 91, 18, 5);
}

function drawFountain(graphics: Phaser.GameObjects.Graphics): void {
  graphics.fillStyle(0x344c5c);
  drawDiamondPath(graphics, FOUNTAIN_WIDTH, TILE_HEIGHT * 2);
  graphics.fillPath();
  graphics.lineStyle(4, 0x7d929d);
  drawDiamondPath(graphics, FOUNTAIN_WIDTH - 8, TILE_HEIGHT * 2 - 8);
  graphics.strokePath();
  graphics.fillStyle(0x4a9fc2, 0.85);
  graphics.fillEllipse(FOUNTAIN_WIDTH / 2, TILE_HEIGHT, 96, 42);
  graphics.fillStyle(0xd0eaf2);
  graphics.fillEllipse(FOUNTAIN_WIDTH / 2, TILE_HEIGHT - 4, 45, 18);
  graphics.fillStyle(0x9aabb3);
  graphics.fillRect(FOUNTAIN_WIDTH / 2 - 6, 28, 12, TILE_HEIGHT - 22);
  graphics.fillStyle(0x6bb6d1);
  graphics.fillEllipse(FOUNTAIN_WIDTH / 2, 30, 28, 10);
  graphics.fillStyle(0xbde9f5, 0.8);
  graphics.fillEllipse(FOUNTAIN_WIDTH / 2 - 21, TILE_HEIGHT - 8, 9, 5);
  graphics.fillEllipse(FOUNTAIN_WIDTH / 2 + 25, TILE_HEIGHT + 9, 7, 4);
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
  width = TILE_WIDTH,
  footprintHeight = TILE_HEIGHT,
): void {
  const halfWidth = width / 2;
  const halfHeight = footprintHeight / 2;
  const baseY = textureHeight;
  const baseSideY = baseY - halfHeight;

  graphics.fillStyle(leftColor);
  drawPolygon(graphics, [
    { x: 0, y: halfHeight },
    { x: halfWidth, y: footprintHeight },
    { x: halfWidth, y: baseY },
    { x: 0, y: baseSideY },
  ]);
  graphics.fillStyle(rightColor);
  drawPolygon(graphics, [
    { x: width, y: halfHeight },
    { x: halfWidth, y: footprintHeight },
    { x: halfWidth, y: baseY },
    { x: width, y: baseSideY },
  ]);
  graphics.fillStyle(topColor);
  drawDiamondPath(graphics, width, footprintHeight);
  graphics.fillPath();
}

function drawStove(graphics: Phaser.GameObjects.Graphics, back: boolean): void {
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
  if (back) return;

  graphics.fillStyle(0xadb3b8);
  drawPolygon(graphics, [
    { x: 7, y: 76 },
    { x: 27, y: 86 },
    { x: 27, y: 98 },
    { x: 7, y: 88 },
  ]);
  drawPolygon(graphics, [
    { x: 101, y: 86 },
    { x: 121, y: 76 },
    { x: 121, y: 88 },
    { x: 101, y: 98 },
  ]);
  graphics.fillStyle(0x24282c);
  graphics.fillCircle(17, 83, 3);
  graphics.fillCircle(111, 83, 3);
  graphics.fillStyle(0xd5d9dc);
  graphics.fillCircle(17, 83, 1);
  graphics.fillCircle(111, 83, 1);
}

function drawChair(graphics: Phaser.GameObjects.Graphics, showBackrest: boolean): void {
  const centerX = CHAIR_WIDTH / 2;
  graphics.fillStyle(PLACEHOLDER_COLORS.CUSTOMER_SHADOW, 0.35);
  graphics.fillEllipse(centerX, CHAIR_HEIGHT - 3, 30, 7);
  graphics.fillStyle(PLACEHOLDER_COLORS.CHAIR_LEFT);
  graphics.fillRect(centerX - 2, 35, 4, 17);
  graphics.fillRect(centerX - 11, 40, 4, 12);
  graphics.fillRect(centerX + 7, 40, 4, 12);
  graphics.fillStyle(PLACEHOLDER_COLORS.CHAIR);
  drawPolygon(graphics, [
    { x: centerX - 15, y: 29 },
    { x: centerX, y: 22 },
    { x: centerX + 15, y: 29 },
    { x: centerX, y: 36 },
  ]);
  if (showBackrest) {
    graphics.fillStyle(PLACEHOLDER_COLORS.CHAIR_LEFT);
    graphics.fillRoundedRect(centerX - 13, 5, 26, 18, 3);
    graphics.fillStyle(PLACEHOLDER_COLORS.CHAIR_RIGHT);
    graphics.fillRect(centerX + 8, 7, 4, 13);
  }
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
