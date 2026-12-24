import { describe, expect, it } from 'vitest';
import { COVER, sheltered } from '../src/core/boss';
import { Character, generatePiece, originOf } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { SNEEZE, STEP, World, volley } from '../src/core/world';
import { generateLair, generateZone, stretchAt } from '../src/core/zone';
import { DATA } from '../src/data';
import { IDLE } from '../src/core/types';
import { playZone } from './bot';

const lair = (seed = 5) => {
  const w = new World(DATA, seed, { zone: generateLair(DATA, 'neiges', seed, 9), level: 9, character: new Character(DATA) });
  return { w, yeti: w.boss! };
};
/** Force le grand éternuement, héros posé en (x, y), et rend la vie perdue. */
function sneeze(w: World, yeti: ReturnType<typeof lair>['yeti'], x: number, y: number): number {
  const b = yeti.boss!, a = b.def.attacks.eternuement!;
  if (a.kind !== 'sneeze') throw new Error('éternuement attendu');
  yeti.state = 'windup'; b.attack = 'eternuement'; b.telegraph = a.telegraph; yeti.t = a.telegraph;
  w.hazards.length = 0;
  w.hazards.push({ x: yeti.x, y: yeti.y, t: a.telegraph, telegraph: a.telegraph, radius: a.radius, inner: 0, screened: true, damage: 40, type: 'cold' });
  Object.assign(w.hero, { x, y, px: x, py: y, life: w.stats.life });
  const before = w.hero.life;
  for (let t = 0; t < a.telegraph + 0.1; t += STEP) { w.hero.x = x; w.hero.y = y; w.step(IDLE); }
  return before - w.hero.life;
}

describe('Neiges Éternuelles', () => {
  it("s'ouvrent au niveau 7, puis se relaient avec les autres régions", () => {
    expect([1, 6, 7, 9, 10, 12, 16, 19].map((l) => stretchAt(DATA, l).zone)).toEqual(['potager', 'potager', 'neiges', 'neiges', 'neiges', 'neiges', 'plage', 'potager']);
  });

  it('ont leurs propres monstres et du verglas sur le sol libre', () => {
    let patches = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const z = generateZone(DATA, 'neiges', seed, 7);
      const w = new World(DATA, seed, { zone: z, level: 7, character: new Character(DATA) });
      expect(w.enemies.every((e) => !['navet', 'escargot', 'courge', 'epouvantail'].includes(e.kind))).toBe(true);
      for (const p of z.ice ?? []) { patches++; expect(z.map.solidAt(p.x, p.y)).toBe(false); }
    }
    expect(patches).toBeGreaterThan(40);
    expect(generateZone(DATA, 'potager', 3, 7).ice).toBeUndefined();
  });

  it('le bonhomme de neige se défait en deux boules de la même meute', () => {
    const w = new World(DATA, 1, { character: new Character(DATA) });
    const e = w.spawn('bonhomme', 200, 0);
    e.pack = 4; e.life = 1;
    w.step(IDLE);
    w.strike(e.x, e.y, 60, { damage: 999, knockback: 0, stagger: 0, fury: 0, hitstopMs: 0 }, new Set());
    const boules = w.enemies.filter((o) => o.alive && o.kind === 'boule');
    expect(boules).toHaveLength(2);
    expect(boules.every((o) => o.pack === 4)).toBe(true);
  });

  it('le renard répartit ses trois postillons autour de sa visée', () => {
    const v = volley(1, { count: 3, spread: 0.7 });
    expect(v).toHaveLength(3); expect(v[1]).toBeCloseTo(1); expect(v[2]! - v[0]!).toBeCloseTo(0.7);
    expect(volley(1, {})).toEqual([1]);
  });

  it('un rocher abrite derrière lui, pas devant ni à côté', () => {
    const rock = [{ x: 200, y: 0, r: 30 }];
    expect(sheltered(rock, 0, 0, { x: 260, y: 0 })).toBe(true);
    expect(sheltered(rock, 0, 0, { x: 120, y: 0 })).toBe(false);
    expect(sheltered(rock, 0, 0, { x: 260, y: 30 * COVER * 1.6 })).toBe(false);
    expect(sheltered(rock, 0, 0, { x: -260, y: 0 })).toBe(false);
  });

  it("l'éternuement touche à découvert, épargne derrière un rocher, puis étourdit le yéti", () => {
    const { w, yeti } = lair();
    const rock = w.obstacles.find((o) => !o.bare)!;
    const d = Math.hypot(rock.x - yeti.x, rock.y - yeti.y), nx = (rock.x - yeti.x) / d, ny = (rock.y - yeti.y) / d;
    expect(sneeze(w, yeti, rock.x + nx * (rock.r + 24), rock.y + ny * (rock.r + 24))).toBeLessThanOrEqual(0);
    expect(yeti.state).toBe('stagger');
    const other = lair();
    expect(sneeze(other.w, other.yeti, other.yeti.x - nx * 100, other.yeti.y - ny * 100)).toBeGreaterThan(0);
  });

  it('chaque salle de boss laisse un abri à portée de course', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { w, yeti } = lair(seed);
      expect(w.obstacles.filter((o) => !o.bare && Math.hypot(o.x - yeti.x, o.y - yeti.y) < 700).length).toBeGreaterThanOrEqual(3);
    }
  });

  it.each([3, 8])('se parcourent de bout en bout (graine %i)', (seed) => {
    expect(playZone(seed, 7, new Character(DATA), 500).finished).toBe(true);
  }, 30000);
});

describe('butin des Neiges', () => {
  const draw = (n: number, rarity: 'unique' | 'set', from?: string, boss?: string, c = new Character(DATA)) => { const rng = new Rng(9); return Array.from({ length: n }, () => c.createItem(rng, 9, rarity, from, boss)); };
  it("ne tombe jamais ailleurs, ni chez le marchand", () => {
    for (const from of [undefined, 'potager', 'refuge']) for (const r of ['unique', 'set'] as const) expect(draw(120, r, from).every((i) => !originOf(DATA, i))).toBe(true);
  });
  it('fait environ la moitié des trouvailles là-bas, sans le trophée du yéti', () => {
    const got = draw(300, 'unique', 'neiges'), local = got.filter((i) => originOf(DATA, i));
    expect(local.length / 300).toBeGreaterThan(0.35); expect(local.length / 300).toBeLessThan(0.65);
    expect(got.some((i) => i.unique === 'coeur_hiver')).toBe(false);
  });
  it('Atchoum donne son Cœur dès la première victoire, et une pièce du Gros Rhume à chaque fois', () => {
    const c = new Character(DATA);
    expect(draw(1, 'unique', 'neiges', 'atchoum', c)[0]!.unique).toBe('coeur_hiver');
    expect(new Set(draw(4, 'set', 'neiges', 'atchoum', c).map((i) => i.piece)).size).toBe(4);
    expect(draw(1, 'unique', 'neiges', 'atchoum', c)[0]!.unique).not.toBe('coeur_hiver');
  });
  it("Le Gros Rhume : dix coups, puis un éternuement qui gèle et protège", () => {
    const test = (n: number) => {
      const c = new Character(DATA);
      for (const p of Object.keys(DATA.sets.gros_rhume!.pieces).slice(0, n)) { const i = generatePiece(DATA, new Rng(3), 1, p); c.equipment[i.type as 'casque'] = i; }
      c.refresh();
      const w = new World(DATA, 1, { character: c });
      w.autoWaves = false; w.obstacles.length = 0; w.stats.cold = 0;
      const e = w.spawn('epouvantail', 50, 0), far = w.spawn('epouvantail', 0, 150);
      for (const o of [e, far]) { o.def = { ...o.def, life: 90000, weight: 1e9 }; Object.assign(o, { life: 90000, state: 'stagger', t: 999 }); }
      for (let i = 0; i < 900 && w.hero.relief <= 0; i++) w.step({ ...IDLE, attack: true, aimX: 50 });
      for (let i = 0; i < 10; i++) w.step(IDLE);
      return [w.hero.relief > 0, far.life < 90000, far.ail.chill > 0, w.hero.tickle < SNEEZE.hits];
    };
    expect(test(3)).toEqual([false, false, false, true]);
    expect(test(4)).toEqual([true, true, true, true]);
  });
});
