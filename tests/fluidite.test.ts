import { expect, it } from 'vitest';
import { IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { DATA } from '../src/data';

const HIT = { damage: 1, knockback: 0, stagger: 0, fury: 0, hitstopMs: 60 };

/** Part du temps figée quand un coup lourd touche toutes les demi-secondes. */
function frozen(crowd: number, seconds: number): number {
  const w = new World(DATA, 3);
  w.autoWaves = false;
  w.invincible = true;
  for (let i = 0; i < crowd; i++) { const a = i * 2.4, e = w.spawn('navet', Math.cos(a) * 60, Math.sin(a) * 60); e.def = { ...e.def, life: 1e6 }; e.life = 1e6; }
  w.step(IDLE);
  let still = 0;
  for (let n = 0; n < seconds * 60; n++) {
    if (n % 30 === 0) w.strike(w.hero.x, w.hero.y, 200, HIT, new Set());
    const before = w.time;
    w.step(IDLE);
    if (w.time === before) still++;
  }
  return still / (seconds * 60);
}

it('un coup lourd isolé garde tout son arrêt sur image', () => {
  expect(frozen(1, 0.5) * 30).toBeGreaterThanOrEqual(3);
});

it('en pleine mêlée, les arrêts sur image ne hachent plus le combat', () => {
  expect(frozen(12, 10)).toBeLessThan(0.05);
});
