import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { IDLE, type Enemy } from '../src/core/types';
import { Rng } from '../src/core/rng';
import { STEP, World } from '../src/core/world';
import { generateLair, stretchAt } from '../src/core/zone';
import { DATA } from '../src/data';
import { FAIRNESS } from '../src/data/schemas';

const DEF = DATA.bosses.odile!;
/** Odile, à l'instant de lancer cette attaque. */
function casting(name: string, place: (w: World, b: Enemy) => void = (w, b) => { w.hero.x = b.x; w.hero.y = b.y + 150; }, seed = 5) {
  const phase = DEF.phases.findIndex((p) => p.pattern.includes(name));
  const w = new World(DATA, seed, { zone: generateLair(DATA, 'neiges', seed, 12), level: 12, character: new Character(DATA) });
  const b = w.boss!;
  w.invincible = true;
  place(w, b);
  w.step(IDLE);
  place(w, b);
  b.life = b.def.life * (phase === 0 ? 1 : DEF.phases[phase - 1]!.until);
  Object.assign(b.boss!, { phase, step: DEF.phases[phase]!.pattern.indexOf(name), pause: 0, attack: null });
  b.state = 'approach';
  w.step(IDLE);
  expect(b.boss!.attack).toBe(name);
  return { w, b };
}

describe('Odile', () => {
  it('attend au bout des Neiges, puis se relaie avec les autres', () => {
    expect([9, 12, 15, 18, 21, 24, 36].map((l) => stretchAt(DATA, l).boss)).toEqual(['atchoum', 'odile', 'bernard', 'maurice', 'rhubarbe', 'atchoum', 'maurice']);
    expect(generateLair(DATA, 'neiges', 1, 12).boss!.id).toBe('odile');
    const z = generateLair(DATA, 'neiges', 1, 12);
    expect(z.ice!.every((p) => !z.map.solidAt(p.x, p.y) && z.obstacles.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > p.r))).toBe(true);
    expect(generateLair(DATA, 'neiges', 1, 9).ice).toBeUndefined();
  });

  it('annonce chaque danger au moins 0,6 s', () => {
    for (const name of Object.keys(DEF.attacks)) {
      const { w, b } = casting(name);
      expect(b.boss!.telegraph, name).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph);
      for (let i = 0; i < 7 / STEP; i++) { for (const z of w.hazards) expect(z.telegraph, name).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph); w.step(IDLE); }
    }
  });

  it('suit exactement la figure tracée, sans jamais entrer dans un mur', () => {
    let tripped = 0, clean = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rng = new Rng(seed), at = { x: 0, y: 0 };
      const { w, b } = casting(seed % 2 ? 'figure' : 'programme', (w, b) => {
        if (!at.x) for (let i = 0; i < 99; i++) { at.x = rng.range(150, 900); at.y = rng.range(150, 900); if (w.isFree(at.x, at.y, 30) && Math.hypot(at.x - b.x, at.y - b.y) > 90) break; }
        Object.assign(w.hero, at);
      }, seed);
      const points = b.boss!.path.map((p) => ({ ...p })), from = { x: b.x, y: b.y }, last = points[points.length - 1]!, trip = b.boss!.trip;
      const near = (x: number, y: number) => Math.min(...points.map((p, i) => { const a = i ? points[i - 1]! : from, l = Math.hypot(p.x - a.x, p.y - a.y) || 1; const k = Math.max(0, Math.min(1, ((x - a.x) * (p.x - a.x) + (y - a.y) * (p.y - a.y)) / l / l)); return Math.hypot(a.x + (p.x - a.x) * k - x, a.y + (p.y - a.y) * k - y); }));
      let fell = false;
      for (let i = 0; i < 9 / STEP && ['windup', 'active'].includes(b.state); i++) {
        w.step(IDLE);
        expect(w.zone!.map.solidAt(b.x, b.y)).toBe(false);
        if (b.state === 'active') expect(near(b.x, b.y)).toBeLessThan(26);
        fell ||= w.events.splice(0).some((e) => e.type === 'crash');
      }
      expect(Math.hypot(b.x - last.x, b.y - last.y)).toBeLessThan(40);
      expect(fell).toBe(trip);
      if (trip) { tripped++; expect(b.state).toBe('stagger'); } else clean++;
    }
    expect(tripped).toBeGreaterThan(5);
    expect(clean).toBeGreaterThan(5);
  });

  it('trébuche si un rocher sépare le héros de son élan', () => {
    const { w, b } = casting('figure', (w, b) => { const o = w.obstacles[0]!, a = Math.atan2(o.y - b.y, o.x - b.x); Object.assign(w.hero, { x: o.x + Math.cos(a) * 70, y: o.y + Math.sin(a) * 70 }); });
    expect(b.boss!.trip).toBe(true);
    expect(b.boss!.path).toHaveLength(1);
    w.invincible = false;
    const before = w.hero.life;
    for (let i = 0; i < 3 / STEP && b.state !== 'stagger'; i++) w.step(IDLE);
    expect(b.state).toBe('stagger');
    expect(w.hero.life).toBeGreaterThanOrEqual(before);
  });

  it('gèle toute la salle sauf sous le projecteur, et y va poser', () => {
    const run = (inside: boolean) => {
      const { w, b } = casting('projecteur');
      w.invincible = false;
      w.stats.life = w.hero.life = 5000;
      let moved = 0, first: { x: number; y: number } | null = null, gap = 999;
      for (let i = 0; i < 6 / STEP; i++) {
        const z = w.hazards.find((h) => h.light);
        if (!z) { if (first) break; w.step(IDLE); continue; }
        first ??= { x: z.x, y: z.y };
        moved = Math.max(moved, Math.hypot(z.x - first.x, z.y - first.y));
        expect(w.zone!.map.solidAt(z.x, z.y)).toBe(false);
        Object.assign(w.hero, inside ? { x: z.x, y: z.y } : { x: z.x + (z.x > 520 ? -260 : 260), y: z.y });
        w.step(IDLE);
        gap = Math.hypot(b.x - z.x, b.y - z.y);
      }
      return { lost: 5000 - w.hero.life, moved, gap };
    };
    const lit = run(true), dark = run(false);
    expect(lit.lost).toBe(0);
    expect(dark.lost).toBeGreaterThan(50);
    expect(lit.moved).toBeGreaterThan(60);
    expect(dark.gap).toBeLessThan(140);
  });

  it('sème ses plumes en tournant, puis a le tournis', () => {
    const { w, b } = casting('triple_axel');
    let shots = 0, dizzy = false;
    for (let i = 0; i < 7 / STEP && !dizzy; i++) { w.step(IDLE); shots = Math.max(shots, w.projectiles.filter((p) => p.active && p.owner === 'enemy').length); dizzy = b.state === 'stagger'; }
    expect(shots).toBeGreaterThan(20);
    expect(dizzy).toBe(true);
  });

  it('laisse ses patins à la première victoire', () => {
    const c = new Character(DATA);
    expect(c.createItem(new Rng(2), 12, 'unique', 'neiges', 'odile').unique).toBe('patins_odile');
    expect(c.createItem(new Rng(2), 12, 'unique', 'neiges', 'atchoum').unique).toBe('coeur_hiver');
  });
});
