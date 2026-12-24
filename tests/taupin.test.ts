import { describe, expect, it } from 'vitest';
import { untouchable } from '../src/core/boss';
import { Character, generateItem } from '../src/core/items';
import { IDLE, type Enemy } from '../src/core/types';
import { Rng } from '../src/core/rng';
import { STEP, World } from '../src/core/world';
import { generateLair, stretchAt } from '../src/core/zone';
import { DATA } from '../src/data';
import { FAIRNESS } from '../src/data/schemas';
import { bossText } from '../src/i18n';
import { playZone } from './bot';

const zone = DATA.zones.potager!;
const DEF = DATA.bosses.taupin!;
function until(w: World, done: () => boolean, seconds = 6): void {
  for (let i = 0; i < seconds / STEP && !done(); i++) w.step(IDLE);
  expect(done()).toBe(true);
}
/** Le boss réveillé, à l'instant de lancer cette attaque. */
function casting(name: string, place: (w: World, b: Enemy) => void = (w, b) => { w.hero.x = b.x; w.hero.y = b.y + 150; }) {
  const phase = DEF.phases.findIndex((p) => p.pattern.includes(name));
  const w = new World(DATA, 5, { zone: generateLair(DATA, 'potager', 5, 6), level: 6 });
  const b = w.boss!;
  place(w, b);
  w.step(IDLE);
  b.life = b.def.life * (phase === 0 ? 1 : DEF.phases[phase - 1]!.until);
  Object.assign(b.boss!, { phase, step: DEF.phases[phase]!.pattern.indexOf(name), pause: 0, attack: null });
  b.state = 'approach';
  w.step(IDLE);
  expect(b.boss!.attack).toBe(name);
  return { w, b };
}

describe('Taupin', () => {
  it('se relaie avec la Rhubarbe, et chacun a tous ses textes', () => {
    expect([3, 6, 9, 12, 15, 18, 21, 24].map((l) => stretchAt(DATA, l).boss)).toEqual(['rhubarbe', 'taupin', 'atchoum', 'odile', 'bernard', 'maurice', 'rhubarbe', 'atchoum']);
    expect(generateLair(DATA, 'potager', 1, 6).boss!.id).toBe('taupin');
    for (const id of Object.keys(DATA.bosses)) expect(Object.values(bossText(id)).filter(Boolean)).toHaveLength(7);
  });

  it('annonce chaque danger au moins 0,6 s', () => {
    for (const name of Object.keys(DEF.attacks)) {
      const { w } = casting(name);
      w.invincible = true;
      const seen = new Set<object>();
      for (let i = 0; i < 5 / STEP; i++) {
        for (const z of w.hazards) if (!seen.has(z)) { seen.add(z); expect(z.telegraph, name).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph); expect(z.t).toBeGreaterThanOrEqual(z.telegraph - STEP * 1.5); }
        w.step(IDLE);
      }
    }
  });

  it('ne tue jamais d’un seul coup un héros du niveau attendu', () => {
    for (const level of [6, 12]) {
      const c = new Character(DATA);
      c.level = level * 2; c.refresh();
      for (const a of Object.values(DEF.attacks)) if (a.kind !== 'summon') expect((a.damage * (1 + zone.levelDamage * (level - 1))) / c.stats.life).toBeLessThan(0.6);
    }
  });

  it('sous terre, rien ne le touche, puis il sort là où sa motte s’est arrêtée', () => {
    const { w, b } = casting('galerie');
    until(w, () => b.boss!.buried);
    expect(untouchable(b)).toBe(true);
    const life = b.life;
    w.burst(b.x, b.y, 200, 500, 0);
    w.harm(b, 500, 'poison');
    expect(b.life).toBe(life);
    until(w, () => w.hazards.length > 0);
    const z = w.hazards[0]!;
    expect(Math.hypot(z.x - w.hero.x, z.y - w.hero.y)).toBeLessThan(40);
    const spot = { x: z.x, y: z.y };
    w.hero.x += 180;
    const before = w.hero.life;
    until(w, () => !b.boss!.buried);
    expect(w.hero.life).toBe(before);
    expect(Math.hypot(b.x - spot.x, b.y - spot.y)).toBeLessThan(5);
    w.burst(b.x, b.y, 200, 50, 0);
    expect(b.life).toBeLessThan(life);
  });

  it('blesse celui qui reste sur la motte', () => {
    const { w, b } = casting('galerie');
    until(w, () => b.boss!.buried);
    const before = w.hero.life;
    until(w, () => !b.boss!.buried);
    expect(w.hero.life).toBeLessThan(before);
  });

  it('se cogne s’il sort près d’un rocher, et sa série s’arrête', () => {
    const { w, b } = casting('taupiniere', (w, b) => { const o = w.obstacles[0]!; w.hero.x = o.x; w.hero.y = o.y + o.r + 18; b.x = o.x; b.y = o.y + 220; });
    w.invincible = true;
    until(w, () => b.state === 'stagger');
    expect(b.boss!.buried).toBe(false);
    expect(b.t).toBeGreaterThan(2);
    expect(b.boss!.charges).toBe(0);
  });

  it('enchaîne trois plongées loin des rochers', () => {
    const { w, b } = casting('taupiniere');
    w.invincible = true;
    w.obstacles.length = 0;
    let digs = 0;
    for (let i = 0; i < 12 / STEP && b.boss!.attack === 'taupiniere'; i++) { w.step(IDLE); digs += w.events.splice(0).filter((e) => e.type === 'dig').length; }
    expect(digs).toBe(3);
  });

  it('laisse un passage entre les failles, et un rocher les arrête', () => {
    const { w, b } = casting('etoile');
    const a = DEF.attacks.etoile!;
    if (a.kind !== 'rift') throw new Error();
    const gap = a.spread / (a.arms - 1) / 2, far = 260;
    const safe = { x: b.x + Math.cos(b.angle + gap) * far, y: b.y + Math.sin(b.angle + gap) * far };
    for (const z of w.hazards) {
      expect(Math.hypot(z.x - safe.x, z.y - safe.y)).toBeGreaterThan(z.radius);
      expect(w.isFree(z.x, z.y, 6)).toBe(true);
    }
  });

  it('l’éboulement offre toujours un refuge proche et libre', () => {
    for (const name of ['eboulement', 'effondrement']) {
      const { w } = casting(name);
      let from = { x: w.hero.x, y: w.hero.y };
      expect(w.hazards.length).toBe(name === 'eboulement' ? 1 : 2);
      for (const z of w.hazards) {
        expect(w.isFree(z.x, z.y, 30)).toBe(true);
        // Le temps d'y aller en marchant.
        expect((Math.hypot(z.x - from.x, z.y - from.y) - z.inner) / DATA.hero.speed).toBeLessThan(z.telegraph - 0.5);
        from = z;
      }
      const first = w.hazards[0]!, life = w.hero.life;
      w.hero.x = first.x; w.hero.y = first.y;
      until(w, () => !w.hazards.includes(first));
      expect(w.hero.life).toBe(life);
    }
  });

  it('se bat jusqu’au bout avec chaque classe, et repart de zéro après une mort', () => {
    for (const cls of Object.keys(DATA.heroes)) {
      const c = new Character(DATA, cls);
      const rng = new Rng(4);
      c.level = 12; c.refresh();
      for (let i = 0; i < 40; i++) { const it = generateItem(DATA, rng, 6, 'rare', cls); if (!c.equipment[c.slotFor(it, false)] && c.add(it)) c.equip(c.bag.indexOf(it)); }
      expect(playZone(11, 6, c, 900, true).finished, cls).toBe(true);
    }
    const { w, b } = casting('galerie');
    until(w, () => b.boss!.buried);
    w.hurt(99999, 'fire');
    w.respawn();
    expect([b.life, b.boss!.buried, b.state]).toEqual([b.def.life, false, 'sleep']);
  }, 30000);
});
