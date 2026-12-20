import { describe, expect, it } from 'vitest';
import { DragGesture, FocusTransition, stepZoom } from './cameraMotion';

describe('camera motion helpers', () => {
  it('distinguishes a drag from a short pointer movement', () => {
    const gesture = new DragGesture(6);
    gesture.begin({ x: 20, y: 30 });
    expect(gesture.move({ x: 24, y: 32 })).toBe(false);
    expect(gesture.end()).toBe(false);
    gesture.begin({ x: 20, y: 30 });
    expect(gesture.move({ x: 27, y: 30 })).toBe(true);
    expect(gesture.end()).toBe(true);
  });

  it('smooths zoom toward its target without overshooting', () => {
    let zoom = 0.5;
    for (let frame = 0; frame < 120; frame += 1) {
      zoom = stepZoom(zoom, 1.8, 16, 12, 0.001);
      expect(zoom).toBeLessThanOrEqual(1.8);
    }
    expect(zoom).toBe(1.8);
  });

  it('cancels a focus transition when user input interrupts it', () => {
    const focus = new FocusTransition({ x: 0, y: 0 }, { x: 100, y: 50 }, 500);
    expect(focus.advance(100).center).not.toEqual({ x: 0, y: 0 });
    focus.cancel();
    expect(focus.advance(100).complete).toBe(true);
    expect(focus.advance(100).center).toEqual({ x: 0, y: 0 });
  });
});
