/** XP required to advance from the supplied level; XP carries over after each level-up. */
export function xpForLevel(level: number): number {
  return Math.round(100 * level ** 1.5);
}
