import type { Vector2Like } from '../types';

export interface ViewSize {
  w: number;
  h: number;
}

export interface MapBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Returns the zoom needed to fit the padded map rectangle inside the view. */
export function computeFitZoom(
  viewW: number,
  viewH: number,
  mapW: number,
  mapH: number,
  padding: number,
): number {
  const paddedWidth = mapW + padding * 2;
  const paddedHeight = mapH + padding * 2;
  if (paddedWidth <= 0 || paddedHeight <= 0) return 1;
  return Math.min(viewW / paddedWidth, viewH / paddedHeight);
}

/** Constrains zoom to an inclusive range. */
export function clampZoom(zoom: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, zoom));
}

/** Adjusts camera centre so the world point under a screen pointer remains stationary. */
export function zoomAroundPoint(params: {
  center: Vector2Like;
  zoom: number;
  newZoom: number;
  pointerScreen: Vector2Like;
  viewSize: ViewSize;
}): Vector2Like {
  const offset = {
    x: params.pointerScreen.x - params.viewSize.w / 2,
    y: params.pointerScreen.y - params.viewSize.h / 2,
  };
  const worldPoint = {
    x: params.center.x + offset.x / params.zoom,
    y: params.center.y + offset.y / params.zoom,
  };
  return {
    x: worldPoint.x - offset.x / params.newZoom,
    y: worldPoint.y - offset.y / params.newZoom,
  };
}

/** Clamps the camera centre to an inscribed playable diamond and its world-space padding. */
export function clampCenterToDiamond(params: {
  center: Vector2Like;
  zoom: number;
  viewSize: ViewSize;
  mapBounds: MapBounds;
  padding: number;
}): Vector2Like {
  const mapCenter = {
    x: params.mapBounds.x + params.mapBounds.width / 2,
    y: params.mapBounds.y + params.mapBounds.height / 2,
  };
  const halfWidth = params.mapBounds.width / 2 + params.padding;
  const halfHeight = params.mapBounds.height / 2 + params.padding;
  const visibleWidth = params.viewSize.w / params.zoom;
  const visibleHeight = params.viewSize.h / params.zoom;
  let dx = params.center.x - mapCenter.x;
  let dy = params.center.y - mapCenter.y;

  if (visibleWidth >= halfWidth * 2) dx = 0;
  if (visibleHeight >= halfHeight * 2) dy = 0;

  const normalizedDistance = Math.abs(dx) / halfWidth + Math.abs(dy) / halfHeight;
  if (normalizedDistance > 1) {
    dx /= normalizedDistance;
    dy /= normalizedDistance;
  }
  return { x: mapCenter.x + dx, y: mapCenter.y + dy };
}
