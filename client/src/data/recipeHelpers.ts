import { DEFAULT_HOLD_TIME_MS } from '../constants/recipeConstants';
import { RECIPES, RECIPE_IDS } from './recipes';
import type { RecipeId } from './recipes';
import type { RecipeDefinition, RecipeEconomics } from '../types/recipes';
import type { Milliseconds } from '../types';
import type { StationType } from './objects';

export function getRecipe(id: RecipeId): Readonly<RecipeDefinition> {
  return RECIPES[id];
}

export function getAllRecipes(): ReadonlyArray<RecipeDefinition> {
  return RECIPE_IDS.map((id) => RECIPES[id]);
}

export function getHoldTimeMs(recipe: RecipeDefinition): Milliseconds {
  return recipe.holdTimeMs ?? DEFAULT_HOLD_TIME_MS;
}

export function isRecipeUnlocked(recipe: RecipeDefinition, playerLevel: number): boolean {
  return playerLevel >= recipe.unlockLevel;
}

export function getUnlockedRecipes(
  playerLevel: number,
  stationType?: StationType,
): RecipeDefinition[] {
  return getAllRecipes().filter(
    (recipe) =>
      isRecipeUnlocked(recipe, playerLevel) &&
      (stationType === undefined || recipe.stationType === stationType),
  );
}

export function getRecipesUnlockedAtLevel(level: number): RecipeDefinition[] {
  return getAllRecipes().filter((recipe) => recipe.unlockLevel === level);
}

export function getNextRecipeUnlock(playerLevel: number): RecipeDefinition | null {
  return getAllRecipes().find((recipe) => recipe.unlockLevel > playerLevel) ?? null;
}

export function getRecipesForStation(stationType: StationType): RecipeDefinition[] {
  return getAllRecipes().filter((recipe) => recipe.stationType === stationType);
}

export function getRecipeEconomics(recipe: RecipeDefinition): RecipeEconomics {
  const profit = recipe.sellPrice - recipe.ingredientCost;
  const cookMinutes = recipe.cookTimeMs / 60_000;
  return {
    profit,
    profitPerMinute: profit / cookMinutes,
    xpPerMinute: recipe.xpReward / cookMinutes,
    marginRatio: profit / recipe.ingredientCost,
  };
}

export function canAffordRecipe(recipe: RecipeDefinition, coins: number): boolean {
  return coins >= recipe.ingredientCost;
}
