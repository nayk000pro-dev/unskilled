import { describe, expect, it } from 'vitest';
import { STEP, World } from '../src/core/world';
import { IDLE } from '../src/core/types';
import { DATA } from '../src/data';
import { fill } from '../src/i18n';
import text from '../src/i18n/fr.json';

describe('textes', () => {
  it('accorde les pluriels', () => {
    expect(fill('{n} {n|mort|morts}', { n: 1 })).toBe('1 mort');
    expect(fill('{n} {n|mort|morts}', { n: 0 })).toBe('0 mort');
    expect(fill('{n} {n|mort|morts}', { n: 2 })).toBe('2 morts');
  });

  it('tutoie partout et n\'écrit plus « (s) »', () => {
    const all = JSON.stringify(text).replace('À vos marques', '');
    expect(all).not.toMatch(/\b(vous|votre|vos)\b/i);
    expect(all).not.toMatch(/\(s\)/);
  });
});

it('une soigneuse restée seule vient au contact', () => {
  const kind = Object.keys(DATA.monsters).find((k) => DATA.monsters[k]!.role === 'soigneur')!;
  const w = new World(DATA, 3);
  w.enemies.length = 0; w.invincible = true;
  const e = w.spawn(kind, w.hero.x + 420, w.hero.y);
  for (let i = 0; i < 15 / STEP; i++) w.step(IDLE);
  expect(Math.hypot(e.x - w.hero.x, e.y - w.hero.y)).toBeLessThan(90);
});
