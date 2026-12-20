export const CAMERA = {
  ZOOM_MIN_ABSOLUTE: 0.4,
  ZOOM_MAX: 2,
  ZOOM_DEFAULT: 1,
  // Each wheel notch changes zoom by ten percent, scaled from the current target.
  ZOOM_WHEEL_STEP: 0.1,
  ZOOM_KEY_STEP: 0.15,
  ZOOM_SMOOTHING: 12,
  PAN_KEY_SPEED: 700,
  DRAG_THRESHOLD_PX: 6,
  MAP_PADDING: 160,
} as const;
