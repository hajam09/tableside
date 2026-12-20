import Phaser from 'phaser';
import { DepthLayer } from '../constants/depth';
import { GameEvents } from '../constants/events';
import { GAME_HEIGHT } from '../constants/gameConstants';
import { getDishStockCapacity, getTotalDishCount } from '../systems/cooking/collectRules';
import { eventBus } from '../systems/EventBus';
import { gameContext } from '../systems/GameContext';
import { getRecipe } from '../data/recipeHelpers';
import type { RecipeId } from '../data/recipes';

interface StockEntry {
  recipeId: RecipeId;
  count: number;
}

/** TEMP: replaced by the HUD in RG-35 and the inventory panel in RG-37. */
export class DishCounterStrip {
  private readonly container: Phaser.GameObjects.Container;
  private readonly background: Phaser.GameObjects.Rectangle;
  private readonly totalText: Phaser.GameObjects.Text;
  private lastVisible = false;
  private readonly handleStockChanged = (): void => this.refresh();

  constructor(private readonly scene: Phaser.Scene) {
    this.background = scene.add
      .rectangle(0, 0, 700, 52, 0x1e1e2e, 0.88)
      .setOrigin(0);
    this.totalText = scene.add
      .text(12, 17, '', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '14px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);
    this.container = scene.add
      .container(12, GAME_HEIGHT - 64, [this.background, this.totalText])
      .setScrollFactor(0)
      .setDepth(DepthLayer.UI)
      .setVisible(false)
      .setAlpha(0);
    eventBus.on(GameEvents.DISH_STOCK_CHANGED, this.handleStockChanged);
    this.refresh();
  }

  destroy(): void {
    eventBus.off(GameEvents.DISH_STOCK_CHANGED, this.handleStockChanged);
    this.scene.tweens.killTweensOf(this.container);
    this.container.destroy(true);
  }

  private refresh(): void {
    const stock = gameContext.store.getDishStock();
    const entries = Object.entries(stock)
      .filter((entry): entry is [RecipeId, number] => typeof entry[1] === 'number' && entry[1] > 0)
      .map(([recipeId, count]) => ({ recipeId, count }));
    const total = getTotalDishCount(stock);
    const capacity = getDishStockCapacity();
    const isFull = total >= capacity;
    this.totalText
      .setText(`${total}/${capacity}`)
      .setColor(isFull ? '#ff6565' : '#ffffff');

    for (const child of [...this.container.list]) {
      if (child !== this.background && child !== this.totalText) {
        this.container.remove(child, true);
      }
    }

    entries.forEach((entry: StockEntry, index) => {
      const x = 70 + index * 56;
      const recipe = getRecipe(entry.recipeId);
      const icon = this.scene.add.image(x, 26, recipe.iconKey).setDisplaySize(28, 28);
      const count = this.scene.add
        .text(x + 18, 38, `x${entry.count}`, {
          fontFamily: 'Arial, sans-serif',
          fontSize: '11px',
          color: '#ffffff',
          stroke: '#1e1e2e',
          strokeThickness: 2,
        })
        .setOrigin(0, 1);
      this.container.add([icon, count]);
    });

    const isVisible = total > 0;
    if (isVisible === this.lastVisible) return;
    this.lastVisible = isVisible;
    this.scene.tweens.killTweensOf(this.container);
    if (isVisible) this.container.setVisible(true);
    this.scene.tweens.add({
      targets: this.container,
      alpha: isVisible ? 1 : 0,
      duration: 140,
      onComplete: () => {
        if (!isVisible) this.container.setVisible(false);
      },
    });
  }
}
