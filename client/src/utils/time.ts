import type { Milliseconds } from '../types';

export function seconds(value: number): Milliseconds {
  return value * 1000;
}

export function minutes(value: number): Milliseconds {
  return value * 60 * 1000;
}

export function hours(value: number): Milliseconds {
  return value * 60 * 60 * 1000;
}
