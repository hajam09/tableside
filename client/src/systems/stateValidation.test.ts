import { describe, expect, it, vi } from 'vitest';
import { MAX_LEVEL } from '../constants/gameConstants';
import { createInitialState } from '../data/initialState';
import { xpForLevel } from '../data/progression';
import type { GameState } from '../types/gameState';
import type { ObjectDefId } from '../data/objects';
import { GameStore } from './GameStore';
import { validateGameState } from './stateValidation';
import { CookingStatus } from '../types/cooking';

function mutableInitialState(): GameState {
  return JSON.parse(JSON.stringify(createInitialState(0))) as GameState;
}

describe('validateGameState', () => {
  it('accepts a fresh state and a JSON round-trip', () => {
    const state = createInitialState(123);
    expect(validateGameState(state).ok).toBe(true);
    const roundTrip = JSON.parse(JSON.stringify(state)) as unknown;
    expect(validateGameState(roundTrip).ok).toBe(true);
  });

  it('rejects level zero and XP at the current threshold', () => {
    const state = mutableInitialState();
    state.player.level = 0;
    state.player.xp = 0;
    const result = validateGameState(state);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain('player.level must be between 1 and 50');

    const thresholdState = mutableInitialState();
    thresholdState.player.xp = xpForLevel(1);
    const thresholdResult = validateGameState(thresholdState);
    expect(thresholdResult.ok).toBe(false);
    if (!thresholdResult.ok) {
      expect(thresholdResult.errors).toContain(
        'player.xp must be below the current level threshold (or 0 at max level)',
      );
    }
  });

  it('reports invalid cooking references, slots, recipes, durations and duplicate jobs', () => {
    const state = mutableInitialState();
    const job = {
      id: 'job-one',
      stationObjectId: 'starter-stove',
      slotIndex: 2,
      recipeId: 'not_a_recipe',
      startedAt: 0,
      durationMs: 0,
      ingredientCostPaid: 5,
      status: 'COOKING',
    };
    state.cooking.jobs = [
      job as unknown as GameState['cooking']['jobs'][number],
      { ...job, slotIndex: 2 } as unknown as GameState['cooking']['jobs'][number],
      {
        ...job,
        id: 'missing-station',
        stationObjectId: 'unknown-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        durationMs: 1,
      } as unknown as GameState['cooking']['jobs'][number],
    ];

    const result = validateGameState(state);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual(
      expect.arrayContaining([
        'cooking.jobs[0].slotIndex must be within the station slot range',
        'cooking.jobs[0].recipeId is unknown',
        'cooking.jobs[0].durationMs must be a positive integer',
        'cooking.jobs has duplicate station slot "starter-stove:2"',
        'cooking.jobs[2] references unknown station "unknown-stove"',
      ]),
    );
  });

  it('accepts READY as a known status without comparing it to the current clock', () => {
    const state = mutableInitialState();
    state.cooking.jobs = [
      {
        id: 'ready-from-another-clock',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: 1_000_000,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.READY,
      },
    ];

    expect(validateGameState(state).ok).toBe(true);
  });

  it('reports invalid amounts, levels, inventory ids, XP and missing slices together', () => {
    const state = mutableInitialState();
    state.player.coins = -1;
    state.player.gems = 1.5;
    state.player.level = MAX_LEVEL + 1;
    state.player.xp = 1_000_000;
    state.inventory.objects = { unknown_item: 1, table_small: 0 } as unknown as Partial<
      Record<ObjectDefId, number>
    >;
    const stateWithoutProfile = { ...state } as Partial<GameState>;
    delete stateWithoutProfile.profile;

    const result = validateGameState(stateWithoutProfile);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual(
      expect.arrayContaining([
        'profile must be an object',
        'player.coins must be a non-negative integer',
        'player.gems must be a non-negative integer',
        `player.level must be between 1 and ${MAX_LEVEL}`,
        'inventory.objects has unknown object "unknown_item"',
        'inventory.objects.table_small must be a positive integer',
      ]),
    );
  });

  it('reports duplicate ids, overlaps, and out-of-layout footprints', () => {
    const state = mutableInitialState();
    const first = state.restaurant.objects[0];
    state.restaurant.objects.push({ ...first, origin: { col: 5, row: 5 } });
    state.restaurant.objects.push({
      id: 'outside',
      defId: 'table_large',
      origin: { col: 11, row: 11 },
      orientation: 0,
      facing: null,
    });

    const result = validateGameState(state);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual(
      expect.arrayContaining([
        `restaurant.objects has duplicate id "${first.id}"`,
        expect.stringContaining('footprint overlaps placed object'),
        expect.stringContaining('footprint does not fit inside'),
      ]),
    );
  });

  it('refuses invalid replacements without changing the existing state', () => {
    const store = new GameStore();
    const before = store.getState();
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const invalid = mutableInitialState();
    invalid.player.coins = -10;

    expect(store.replaceState(invalid)).toBe(false);
    expect(store.getState()).toBe(before);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});
