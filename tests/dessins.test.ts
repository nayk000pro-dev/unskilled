import { describe, expect, it } from 'vitest';
import SORTS from '../src/dragon/sorts.json';
import { frameFor } from '../src/dragon/angle';

describe('images des sorts', () => {
  it('un tir au sol prend l’image de sa vraie direction, vue écrasée de moitié', () => {
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2, x = Math.cos(a) - Math.sin(a), y = (Math.cos(a) + Math.sin(a)) / 2;
      expect(frameFor(Math.atan2(y, x), 32, true)).toBe(i);
    }
  });
  it('un angle négatif ou de plusieurs tours reste dans la planche', () => {
    for (const a of [-20, -0.01, 0, 6.28, 400]) { const f = frameFor(a, 24, false); expect(f).toBeGreaterThanOrEqual(0); expect(f).toBeLessThan(24); }
  });
  it('chaque image de rechange existe', () => {
    for (const a of Object.values(SORTS) as { small?: unknown[]; big?: unknown[] }[]) for (const o of [a.small, a.big]) if (o) expect(SORTS).toHaveProperty(String(o[0]));
  });
});
