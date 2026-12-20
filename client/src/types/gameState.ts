export interface GameState {
  player: {
    coins: number;
    gems: number;
    xp: number;
    level: number;
  };
  meta: {
    createdAt: number;
    lastSavedAt: number | null;
    saveVersion: number;
  };
  // Future slices: restaurant, inventory, cooking, and customers.
}

export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;
