import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { edges, gap, hatch, inside, outline, STEP, type Shape } from '../src/game/danger-shapes';

const some = (rng: Rng, n: number): Shape[] => Array.from({ length: n }, () => {
  const x = rng.next() * 300, y = rng.next() * 300, k = rng.next(), a = rng.next() * Math.PI * 2, r = 40 + rng.next() * 90;
  return rng.next() < 0.5 ? { x, y, k, r, inner: rng.next() < 0.3 ? r * 0.5 : 0, len: 0 } : { x, y, k, len: 60 + rng.next() * 250, half: 8 + rng.next() * 30, cos: Math.cos(a), sin: Math.sin(a) };
});

describe('zones de danger fondues', () => {
  it('une zone est à distance nulle de tout ce qu’elle couvre', () => {
    const rng = new Rng(8);
    for (let t = 0; t < 40; t++) for (const s of some(rng, 4)) {
      const x = rng.next() * 400 - 50, y = rng.next() * 400 - 50;
      if (inside(s, x, y)) expect(gap(s, x, y)).toBe(0);
    }
    expect(gap({ x: 0, y: 0, k: 1, r: 50, inner: 0, len: 0 }, 80, 0)).toBe(30);
    expect(gap({ x: 0, y: 0, k: 1, len: 100, half: 10, cos: 1, sin: 0 }, 50, 25)).toBe(15);
  });

  it('la trame couvre exactement les zones, sans jamais repasser', () => {
    const rng = new Rng(4);
    for (let t = 0; t < 40; t++) {
      const shapes = some(rng, 7), rows = new Map<number, [number, number][]>();
      hatch(shapes, (x, a, b) => { rows.set(x, [...(rows.get(x) ?? []), [a, b]]); });
      for (const row of rows.values()) for (let i = 1; i < row.length; i++) expect(row[i]![0]).toBeGreaterThan(row[i - 1]![1]);
      for (let q = 0; q < 200; q++) {
        const x = Math.round((rng.next() * 500 - 100) / STEP) * STEP, y = rng.next() * 500 - 100;
        const near = [-2, 2].some((d) => shapes.some((s) => inside(s, x, y + d)) !== shapes.some((s) => inside(s, x, y)));
        if (near) continue;
        expect((rows.get(x) ?? []).some(([a, b]) => y > a && y < b)).toBe(shapes.some((s) => inside(s, x, y)));
      }
    }
  });
  it('le contour ne passe jamais dans une autre zone', () => {
    const rng = new Rng(9);
    for (let t = 0; t < 40; t++) {
      const shapes = some(rng, 6);
      for (const s of shapes) for (const l of outline(s, shapes)) for (let i = 2; i < l.length - 2; i += 2) expect(shapes.some((o) => o !== s && inside(o, l[i]!, l[i + 1]!))).toBe(false);
    }
  });
  it('une zone seule garde tout son bord, deux zones identiques aussi', () => {
    const s: Shape = { x: 10, y: 20, k: 0.5, r: 70, inner: 0, len: 0 };
    expect(outline(s, [s])).toEqual(edges(s));
    expect(outline(s, [s, { ...s }])).toHaveLength(1);
  });
});
