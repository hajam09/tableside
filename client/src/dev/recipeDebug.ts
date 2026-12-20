import { getAllRecipes } from '../data/recipeHelpers';
import { getRecipeEconomics } from '../data/recipeHelpers';
import { formatCoins, formatDuration } from '../utils/format';

export function printRecipeTable(): void {
  const rows = getAllRecipes().map((recipe) => {
    const economics = getRecipeEconomics(recipe);
    return {
      name: recipe.name,
      category: recipe.category,
      cookTime: formatDuration(recipe.cookTimeMs),
      cost: formatCoins(recipe.ingredientCost),
      sell: formatCoins(recipe.sellPrice),
      profit: formatCoins(economics.profit),
      profitPerMinute: formatCoins(economics.profitPerMinute),
      xpPerMinute: Number(economics.xpPerMinute.toFixed(2)),
      unlockLevel: recipe.unlockLevel,
    };
  });
  console.table(rows);
}
