import { describe, expect, it } from 'vitest';
import { Character, DODGE_CAP, generateItem, generatePiece, setCounts } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { IDLE, type Commands } from '../src/core/types';
import { HARVEST, ICE, STEP, World, ZENITH } from '../src/core/world';
import { DATA } from '../src/data';
import type { ItemType, StatId } from '../src/data/schemas';
import { T } from '../src/i18n';

/** Héros portant un objet qui n'a que ces statistiques. */
const hero = (stats: Partial<Record<StatId, number>> = {}, sets: [string, number][] = []) => {
  const c = new Character(DATA);
  c.assign(0, 'taillade');
  c.equipment.torse = { base: 'tablier', type: 'torse', rarity: 'rare', level: 1, nameSeed: 0, implicit: { stat: 'armour', value: 0 }, affixes: Object.entries(stats).map(([stat, value]) => ({ id: 'vigueur', stat: stat as StatId, value })) };
  for (const [id, n] of sets) for (const p of Object.keys(DATA.sets[id]!.pieces).slice(0, n)) { const i = generatePiece(DATA, new Rng(3), 1, p); c.equipment[i.type === 'anneau' ? (c.equipment.anneau1 ? 'anneau2' : 'anneau1') : i.type] = i; }
  c.refresh();
  return c;
};
const arena = (c: Character) => {
  const w = new World(DATA, 1, { character: c });
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
};
const run = (w: World, seconds: number, cmd: Partial<Commands> = {}) => { for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, ...cmd }); };
const count = (w: World, type: string) => w.events.filter((e) => e.type === type).length;
/** Ennemi solide et immobile, collé au héros. */
const dummy = (w: World, x = 50, life = 100000) => {
  const e = w.spawn('navet', x, 0);
  e.def = { ...e.def, life, steadfast: true, weight: 1e9 }; e.life = life; e.state = 'recover'; e.t = 1e6;
  return e;
};
const dealt = (c: Character, seconds = 4, tune: (w: World, e: ReturnType<typeof dummy>) => void = () => {}) => {
  const w = arena(c), e = dummy(w);
  tune(w, e);
  const from = e.life;
  run(w, seconds, { attack: true, aimX: 50 });
  return from - e.life;
};

describe('nouveaux bonus', () => {
  it('sont quarante, tous nommés, et tombent sur leurs emplacements', () => {
    expect(Object.keys(DATA.affixes)).toHaveLength(40);
    expect(Object.keys(T.items.affixes).sort()).toEqual(Object.keys(DATA.affixes).sort());
    const rng = new Rng(2), seen = new Set<string>();
    for (let i = 0; i < 1500; i++) for (const a of generateItem(DATA, rng, 9, 'rare').affixes) seen.add(a.id);
    expect(seen.size).toBe(40);
  });
  it('dégâts soumis à condition : seulement quand elle est remplie', () => {
    const base = dealt(hero());
    const low = (_: World, e: ReturnType<typeof dummy>) => { e.life = 20000; };
    expect(dealt(hero({ execute: 1 }))).toBeCloseTo(base, -1);
    expect(dealt(hero({ execute: 1 }), 4, low)).toBeGreaterThan(base * 1.6);
    expect(dealt(hero({ eliteDamage: 1 }))).toBeCloseTo(base, -1);
    expect(dealt(hero({ momentum: 1 }))).toBeCloseTo(base, -1);
    expect(dealt(hero({ momentum: 1 }), 2, (w) => { w.hero.momentum = 9; })).toBeGreaterThan(dealt(hero(), 2) * 1.6);
    const first = (o: Partial<Record<StatId, number>>) => { const w = arena(hero(o)); dummy(w); run(w, 0.3, { attack: true, aimX: 50 }); return w.events.flatMap((e) => (e.type === 'hit' ? [e.amount] : []))[0]!; };
    expect(first({ opener: 1 })).toBeGreaterThan(first({}) * 1.6);
  });
  it('un critique fait saigner, deux fois plus vite si la victime bouge', () => {
    const lost = (bleed: number, state: 'recover' | 'approach') => {
      const w = arena(hero({ bleed, critChance: 1 })), e = dummy(w);
      run(w, 0.3, { attack: true, aimX: 50 });
      w.hero.x = 5000;
      const from = e.life;
      e.state = state;
      run(w, 1.2);
      return from - e.life;
    };
    expect(lost(0, 'recover')).toBe(0);
    expect(lost(1, 'recover')).toBeGreaterThan(0);
    expect(lost(1, 'approach')).toBeGreaterThan(lost(1, 'recover') * 1.5);
  });
  it('le bouclier encaisse d’abord, puis se remplit après un répit', () => {
    const w = arena(hero({ barrier: 30 })), h = w.hero;
    expect(h.barrier).toBe(30);
    w.hurt(20, 'fire');
    expect(h.life).toBe(w.stats.life);
    expect(count(w, 'hurt')).toBe(0);
    w.hurt(30, 'fire');
    expect([h.barrier, h.life]).toEqual([0, w.stats.life - 20]);
    run(w, 3.5);
    expect(h.barrier).toBe(0);
    run(w, 2.5);
    expect(h.barrier).toBe(30);
  });
  it('l’esquive évite une part des coups, sous son plafond', () => {
    const c = hero({ dodge: 0.9 });
    expect(c.stats.dodge).toBe(DODGE_CAP);
    const w = arena(c);
    for (let i = 0; i < 400; i++) { w.hurt(1, 'fire'); w.hero.life = 100; }
    expect(count(w, 'evaded') / 400).toBeCloseTo(DODGE_CAP, 1);
  });
  it('épines, vol de vie, mana, fioles et roulade', () => {
    const w = arena(hero({ thorns: 20, leech: 0.1, flaskPower: 0.5, manaOnKill: 7, rollCooldown: 0.25 })), h = w.hero, e = dummy(w);
    run(w, STEP);
    w.hurt(5, 'fire');
    expect(e.life).toBeLessThan(100000);
    h.life = 10;
    run(w, 1, { attack: true, aimX: 50 });
    expect(h.life).toBeGreaterThan(10);
    h.life = 1;
    run(w, STEP, { lifeFlask: true });
    expect(h.life).toBeGreaterThan(w.stats.life * 0.59);
    expect(w.rollCooldown).toBeCloseTo(0.6);
    h.mana = 0; e.life = 1; h.x = 0;
    run(w, 0.6, { attack: true, aimX: 50 });
    expect(h.mana).toBeGreaterThan(7);
    const cost = (c: Character) => c.skill('fendoir').def.mana + c.skill('enclume').def.mana + c.skill('gueulante').def.mana;
    expect(cost(hero({ manaCost: 0.4 }))).toBeLessThan(cost(hero()));
  });
});

describe('panoplies des saisons', () => {
  it('ont quatre pièces nommées qui se portent ensemble', () => {
    for (const [id, set] of Object.entries(DATA.sets)) {
      const types = Object.values(set.pieces).map((p) => DATA.bases[p.base]!.slot);
      const room = (t: ItemType) => (t === 'anneau' ? 2 : 1);
      for (const t of types) expect(types.filter((x) => x === t).length).toBeLessThanOrEqual(room(t));
      expect(setCounts(DATA, hero({}, [[id, 4]]).equipment).get(id)).toBe(4);
      expect(Object.keys(T.items.sets[id as keyof typeof T.items.sets].pieces).sort()).toEqual(Object.keys(set.pieces).sort());
    }
  });
  it('deux anneaux identiques ne comptent qu’une fois', () => {
    const c = hero();
    c.equipment.anneau1 = c.equipment.anneau2 = generatePiece(DATA, new Rng(1), 1, 'anneau_flocon');
    expect(setCounts(DATA, c.equipment).get('long_hiver')).toBe(1);
  });
  it('été : le soleil se lève après un répit, éclate au prochain coup, et une blessure le couche', () => {
    const test = (n: number) => {
      const w = arena(hero({}, [['plein_soleil', n]]));
      dummy(w);
      const far = dummy(w, 160);
      run(w, ZENITH.seconds + 0.1);
      const up = w.hero.sun >= ZENITH.seconds;
      run(w, 0.4, { attack: true, aimX: 50 });
      return [up, far.life < 100000, w.hero.sun < 1];
    };
    expect(test(3)).toEqual([false, false, true]);
    expect(test(4)).toEqual([true, true, true]);
    const w = arena(hero({}, [['plein_soleil', 4]]));
    run(w, 3);
    w.hurt(5, 'fire');
    expect([w.hero.barrier > 0, w.hero.sun > 2]).toEqual([true, true]);
    w.hurt(200, 'fire');
    expect(w.hero.sun).toBe(0);
  });
  it('automne : tous les quatre critiques, la faux touche les voisins et les fait saigner', () => {
    const w = arena(hero({ critChance: 1 }, [['moisson', 4]]));
    dummy(w);
    // Hors de portée de l'épée, pas de la faux.
    const far = dummy(w);
    far.y = 135;
    let blasts = 0;
    for (let i = 0; i < 600 && far.life === 100000; i++) { w.step({ ...IDLE, attack: true, aimX: 50 }); }
    blasts = w.events.filter((e) => e.type === 'blast' && e.skill === 'moisson').length;
    expect(blasts).toBe(1);
    expect(w.events.filter((e) => e.type === 'hit' && e.crit && e.skill === 'taillade').length).toBeGreaterThanOrEqual(HARVEST.crits - 1);
    expect(far.life).toBeLessThan(100000);
    expect(far.ail.blood).toBeGreaterThan(0);
  });
  it('hiver : la roulade laisse un verglas qui blesse, gèle, puis fond', () => {
    const w = arena(hero({}, [['long_hiver', 4]])), e = dummy(w, 40, 200);
    run(w, STEP, { roll: true, moveX: -1 });
    expect(w.ices).toHaveLength(1);
    w.hero.x = -5000;
    run(w, 2.6);
    expect(count(w, 'freeze')).toBe(1);
    expect(e.life).toBeLessThan(200);
    run(w, ICE.seconds);
    expect(w.ices).toHaveLength(0);
  });
});

describe('panoplies renforcées', () => {
  it('l’éclat du soleil laisse un temps de dégâts augmentés', () => {
    const w = arena(hero({}, [['plein_soleil', 4]]));
    dummy(w);
    w.hero.sun = ZENITH.seconds;
    run(w, 0.4, { attack: true, aimX: 50 });
    expect(w.hero.buff?.more).toBe(ZENITH.more);
    run(w, ZENITH.glow);
    expect(w.hero.buff).toBeNull();
  });
  it('un ennemi sur le verglas subit plus de dégâts', () => {
    const hit = (ice: boolean) => {
      const w = arena(hero());
      dummy(w);
      if (ice) w.ices.push({ x: 50, y: 0, t: 9 });
      run(w, 0.3, { attack: true, aimX: 50 });
      return w.events.flatMap((e) => (e.type === 'hit' ? [e.amount] : []))[0]!;
    };
    expect(hit(true) / hit(false)).toBeCloseTo(1 + ICE.more, 1);
  });
});
