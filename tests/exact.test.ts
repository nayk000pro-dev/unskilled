import { afterEach, describe, expect, it, vi } from 'vitest';
import { challengeOf, replay, Run } from '../src/core/challenge';
import { atan2, cos, exp, hypot, sin } from '../src/core/exact';
import { Rng } from '../src/core/rng';
import { IDLE, type Commands } from '../src/core/types';
import { DATA } from '../src/data';

afterEach(() => { vi.restoreAllMocks(); });

/** Touches quelconques, sans aucun calcul du navigateur. */
function mash(week: number, steps: number): Run {
  const run = new Run(DATA, challengeOf(DATA, week)), rng = new Rng(week);
  let cmd: Commands = IDLE;
  for (let i = 0; i < steps && !run.over; i++) {
    if (run.state === 'passage') run.next();
    const { hero, enemies } = run.world, foe = enemies.find((e) => e.alive) ?? hero;
    if (i % 12 === 0) cmd = { ...IDLE, moveX: foe.x > hero.x ? 0.7 : -0.7, moveY: foe.y > hero.y ? 0.7 : -0.7, aimX: foe.x, aimY: foe.y, attack: true, slots: [rng.next() < 0.3, rng.next() < 0.3, rng.next() < 0.3, rng.next() < 0.3, false], roll: rng.next() < 0.1 };
    run.step(cmd);
    run.world.events.length = 0;
  }
  return run;
}
const trace = (r: Run) => ({ score: r.score, time: r.time, state: r.state, hero: [r.world.hero.x, r.world.hero.y, r.world.hero.life], foes: r.world.enemies.map((e) => [e.x, e.y, e.life]) });

describe('calculs identiques partout', () => {
  it('donne les mêmes valeurs que le navigateur, au dernier chiffre près', () => {
    const rng = new Rng(5), near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(4e-16 * Math.max(1, Math.abs(b)));
    for (let i = 0; i < 20000; i++) {
      const x = (rng.next() - 0.5) * 200, y = (rng.next() - 0.5) * 200, e = (rng.next() - 0.5) * 30;
      near(sin(x), Math.sin(x)); near(cos(x), Math.cos(x)); near(hypot(x, y), Math.hypot(x, y));
      expect(Math.abs(atan2(y, x) - Math.atan2(y, x))).toBeLessThanOrEqual(9e-16);
      expect(Math.abs(exp(e) / Math.exp(e) - 1)).toBeLessThanOrEqual(1e-15);
    }
    for (const y of [0, -0, 1, -1]) for (const x of [0, -0, 1, -1]) expect(atan2(y, x)).toBeCloseTo(Math.atan2(y, x), 14);
    expect([sin(0), cos(0), exp(0), hypot(3, 4)]).toEqual([0, 1, 1, 5]);
  });
  it('rejoue un défi à l’identique dans un navigateur qui calcule autrement', () => {
    for (const week of [2970, 2971, 2972, 2973, 2976, 2979]) {
      const run = mash(week, 2400), before = trace(run);
      for (const name of ['sin', 'cos', 'tan', 'atan', 'atan2', 'hypot', 'exp', 'log', 'pow', 'cbrt'] as const) {
        const real = Math[name] as (...a: number[]) => number;
        vi.spyOn(Math, name).mockImplementation((...a: number[]) => real(...a) * (1 + 1e-9));
      }
      const again = trace(replay(DATA, run.challenge, run.tape));
      vi.restoreAllMocks();
      expect(again).toEqual(before);
    }
  });
  it('n’emploie nulle part, dans les règles, un calcul propre au navigateur', () => {
    const files = Object.entries(import.meta.glob<string>('../src/core/**/*.ts', { query: '?raw', import: 'default', eager: true })).filter(([f]) => !f.endsWith('exact.ts'));
    expect(files.length).toBeGreaterThan(20);
    const bad = files.filter(([, text]) => /Math\.(sin|cos|tan|asin|acos|atan2?|hypot|exp|log\w*|pow|cbrt|random)\b/.test(text)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
});
