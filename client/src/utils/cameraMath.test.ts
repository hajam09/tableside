import { describe, expect, it } from 'vitest';
import {
  clampCenterToDiamond,
  clampZoom,
  computeFitZoom,
  zoomAroundPoint,
} from './cameraMath';
import type { Vector2Like } from '../types';

describe('camera maths', () => {
  it('fits maps smaller and larger than a view with padding', () => {
    expect(computeFitZoom(1000, 800, 400, 200, 50)).toBeCloseTo(2);
    expect(computeFitZoom(1000, 800, 2000, 1200, 100)).toBeCloseTo(1000 / 2200);
  });

  it('clamps zoom', () => {
    expect(clampZoom(0.1, 0.4, 2)).toBe(0.4);
    expect(clampZoom(3, 0.4, 2)).toBe(2);
    expect(clampZoom(1, 0.4, 2)).toBe(1);
  });

  it.each([
    [{ x: 100, y: 120 }, 0.5, 1],
    [{ x: 900, y: 650 }, 1, 1.8],
    [{ x: 500, y: 400 }, 0.8, 1.5],
  ])('keeps the world point fixed during zoom', (pointer, zoom, newZoom) => {
    const center = { x: 120, y: 240 };
    const viewSize = { w: 1000, h: 800 };
    const nextCenter = zoomAroundPoint({
      center,
      zoom,
      newZoom,
      pointerScreen: pointer as Vector2Like,
      viewSize,
    });
    const offset = { x: pointer.x - viewSize.w / 2, y: pointer.y - viewSize.h / 2 };
    expect(center.x + offset.x / zoom).toBeCloseTo(nextCenter.x + offset.x / newZoom);
    expect(center.y + offset.y / zoom).toBeCloseTo(nextCenter.y + offset.y / newZoom);
  });

  it('does not move the centre when zooming at the view centre', () => {
    expect(
      zoomAroundPoint({
        center: { x: 20, y: 30 },
        zoom: 1,
        newZoom: 2,
        pointerScreen: { x: 400, y: 300 },
        viewSize: { w: 800, h: 600 },
      }),
    ).toEqual({ x: 20, y: 30 });
  });

  it('keeps centres inside the diamond and projects outside points onto its edge', () => {
    const params = {
      center: { x: 50, y: 50 },
      zoom: 1,
      viewSize: { w: 40, h: 40 },
      mapBounds: { x: 0, y: 0, width: 100, height: 100 },
      padding: 0,
    };
    expect(clampCenterToDiamond({ ...params, center: { x: 50, y: 50 } })).toEqual({
      x: 50,
      y: 50,
    });
    expect(clampCenterToDiamond({ ...params, center: { x: 100, y: 50 } })).toEqual({
      x: 100,
      y: 50,
    });
    expect(clampCenterToDiamond({ ...params, center: { x: 100, y: 100 } })).toEqual({
      x: 75,
      y: 75,
    });
  });

  it('locks axes when the visible area exceeds the padded map and expands bounds with padding', () => {
    const params = {
      center: { x: 300, y: 50 },
      zoom: 1,
      viewSize: { w: 300, h: 80 },
      mapBounds: { x: 0, y: 0, width: 100, height: 100 },
      padding: 0,
    };
    expect(clampCenterToDiamond(params).x).toBe(50);
    expect(
      clampCenterToDiamond({ ...params, padding: 20, viewSize: { w: 10, h: 10 } }),
    ).toEqual({ x: 120, y: 50 });
  });
});
