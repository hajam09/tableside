import { describe, expect, it } from 'vitest';
import { ImageKeys } from './assetManifest';
import { OBJECT_CATALOG, StationType } from './objects';
import { RECIPES, RECIPE_IDS } from './recipes';
import {
  canAffordRecipe,
  getAllRecipes,
  getHoldTimeMs,
  getNextRecipeUnlock,
  getRecipe,
  getRecipeEconomics,
  getRecipesForStation,
  getRecipesUnlockedAtLevel,
  getUnlockedRecipes,
  isRecipeUnlocked,
} from './recipeHelpers';
import { DEFAULT_HOLD_TIME_MS } from '../constants/recipeConstants';
import { getRecipeIconPlaceholderKeys } from '../systems/PlaceholderTextures';

const recipes = getAllRecipes();

describe('recipe catalog', () => {
  it('uses unique snake_case ids that match their catalog keys', () => {
    const ids = Object.keys(RECIPES);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [key, recipe] of Object.entries(RECIPES)) {
      expect(recipe.id).toBe(key);
      expect(key).toMatch(/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/);
    }
  });

  it('keeps recipe economics, levels, times and integer values valid', () => {
    for (const recipe of recipes) {
      expect(recipe.cookTimeMs).toBeGreaterThan(0);
      expect(recipe.ingredientCost).toBeGreaterThanOrEqual(0);
      expect(recipe.sellPrice).toBeGreaterThan(recipe.ingredientCost);
      expect(recipe.xpReward).toBeGreaterThan(0);
      expect(recipe.unlockLevel).toBeGreaterThanOrEqual(1);
      for (const value of [
        recipe.cookTimeMs,
        recipe.ingredientCost,
        recipe.sellPrice,
        recipe.xpReward,
        recipe.unlockLevel,
        ...(recipe.holdTimeMs === undefined ? [] : [recipe.holdTimeMs]),
      ]) {
        expect(Number.isInteger(value)).toBe(true);
      }
    }
    expect(recipes.some((recipe) => recipe.unlockLevel === 1)).toBe(true);
  });

  it('does not unlock slower recipes earlier within a dish category', () => {
    for (const faster of recipes) {
      for (const slower of recipes) {
        if (faster.category === slower.category && faster.cookTimeMs < slower.cookTimeMs) {
          expect(slower.unlockLevel).toBeGreaterThanOrEqual(faster.unlockLevel);
        }
      }
    }
  });

  it('uses an available station type and declared placeholder icon for every recipe', () => {
    const stationTypes = Object.values(OBJECT_CATALOG).flatMap((definition) =>
      'station' in definition ? [definition.station.type] : [],
    );
    const imageKeys = Object.values(ImageKeys);
    const generatedKeys = getRecipeIconPlaceholderKeys();
    for (const recipe of recipes) {
      expect(stationTypes).toContain(recipe.stationType);
      expect(recipe.iconKey).toBe(`dish_${recipe.id}`);
      expect(imageKeys).toContain(recipe.iconKey);
      expect(generatedKeys).toContain(recipe.iconKey);
    }
    expect(stationTypes).toContain(StationType.STOVE);
  });

  it('lists every id once in unlock-level then cook-time order', () => {
    expect(new Set(RECIPE_IDS).size).toBe(recipes.length);
    expect([...RECIPE_IDS].sort()).toEqual(Object.keys(RECIPES).sort());
    expect(RECIPE_IDS).toEqual(
      [...RECIPE_IDS].sort(
        (a, b) =>
          RECIPES[a].unlockLevel - RECIPES[b].unlockLevel ||
          RECIPES[a].cookTimeMs - RECIPES[b].cookTimeMs ||
          a.localeCompare(b),
      ),
    );
    expect(RECIPE_IDS).toHaveLength(10);
  });
});

describe('recipe helpers', () => {
  it.each([
    [1, ['fried_egg', 'buttered_toast']],
    [2, ['fried_egg', 'buttered_toast', 'tomato_soup']],
    [12, RECIPE_IDS],
    [99, RECIPE_IDS],
  ])('returns unlocked recipes at level %i', (level, expected) => {
    expect(getUnlockedRecipes(level).map((recipe) => recipe.id)).toEqual(expected);
    expect(getUnlockedRecipes(level, StationType.STOVE).map((recipe) => recipe.id)).toEqual(expected);
  });

  it('supports direct lookup, exact unlock levels, station lookup and next unlock', () => {
    expect(getRecipe('fried_egg')).toBe(RECIPES.fried_egg);
    expect(getRecipesUnlockedAtLevel(3).map((recipe) => recipe.id)).toEqual(['veggie_omelette']);
    expect(getRecipesUnlockedAtLevel(7)).toEqual([]);
    expect(getNextRecipeUnlock(12)).toBeNull();
    expect(getNextRecipeUnlock(1)?.id).toBe('tomato_soup');
    expect(getRecipesForStation(StationType.STOVE)).toHaveLength(10);
    expect(isRecipeUnlocked(RECIPES.tomato_soup, 1)).toBe(false);
    expect(isRecipeUnlocked(RECIPES.tomato_soup, 2)).toBe(true);
  });

  it('applies hold-time overrides and the default', () => {
    expect(getHoldTimeMs(RECIPES.fried_egg)).toBe(10 * 60 * 1000);
    expect(getHoldTimeMs(RECIPES.tomato_soup)).toBe(DEFAULT_HOLD_TIME_MS);
  });

  it('computes economics and affordability', () => {
    expect(getRecipeEconomics(RECIPES.fried_egg)).toEqual({
      profit: 7,
      profitPerMinute: 14,
      xpPerMinute: 4,
      marginRatio: 1.4,
    });
    expect(canAffordRecipe(RECIPES.fried_egg, 5)).toBe(true);
    expect(canAffordRecipe(RECIPES.fried_egg, 4)).toBe(false);
  });
});
