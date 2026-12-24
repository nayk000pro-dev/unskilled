import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { moodOf } from '../src/core/mood';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { Tutorial } from '../src/core/tutorial';
import { IDLE } from '../src/core/types';
import { build, buildCost, BUILDINGS, buy, drinkBrew, endTrip, generateVillage, neighbour, restock, TOP } from '../src/core/village';
import { STEP, World } from '../src/core/world';
import { generateZone } from '../src/core/zone';
import { DATA } from '../src/data';
import { T } from '../src/i18n';

const rich = (cls = 'briselame'): Character => {
  const c = new Character(DATA, cls);
  c.gain({ epluchure: 500, seve: 200, noyau: 30 });
  return c;
};
const refuge = (c = rich()): World => new World(DATA, 1, { zone: generateVillage(DATA), level: 1, character: c });

describe('plan du refuge', () => {
  it('mène à pied de l’entrée à chaque habitant et au portail', () => {
    const w = refuge(), z = w.zone!, h = w.hero;
    expect(z.village!.places.map((p) => p.id).sort()).toEqual([...BUILDINGS].sort());
    for (const goal of [...z.village!.places.map((p) => ({ x: p.npc.x + 40, y: p.npc.y + 40 })), z.exit]) {
      // Le puits est au centre : on le contourne par le chemin.
      for (let i = 0; i < 60 * 14 && Math.hypot(goal.x - h.x, goal.y - h.y) > 30; i++) {
        z.map.flowTo(goal.x, goal.y);
        const n = Math.hypot(goal.x - h.x, goal.y - h.y) < 70 ? goal : z.map.next(h.x, h.y) ?? goal;
        const d = Math.hypot(n.x - h.x, n.y - h.y) || 1, slide = i % 90 < 30 ? 0.8 : 0;
        w.step({ ...IDLE, moveX: (n.x - h.x) / d - ((n.y - h.y) / d) * slide, moveY: (n.y - h.y) / d + ((n.x - h.x) / d) * slide });
      }
      expect(Math.hypot(goal.x - h.x, goal.y - h.y)).toBeLessThan(45);
      if (goal !== z.exit) expect(neighbour(z, h.x, h.y)).not.toBeNull();
    }
    expect(w.finished).toBe(true);
  });
  it('personne n’y attaque, même en maintenant tout appuyé', () => {
    const w = refuge();
    for (let i = 0; i < 120; i++) { w.step({ ...IDLE, attack: true, slots: [true, true, true, true, true] }); expect(w.hero.attack).toBeNull(); }
    expect([w.enemies.length, moodOf(w)]).toEqual([0, 'home']);
    expect(neighbour(w.zone, w.hero.x, w.hero.y)).toBeNull();
  });
});

describe('reconstruction', () => {
  it('se paie, puis s’arrête au dernier niveau', () => {
    const poor = new Character(DATA);
    expect(build(DATA, poor, 'forge')).toBe(false);
    const c = rich();
    for (const id of BUILDINGS) {
      for (let n = 0; n < TOP; n++) {
        const cost = buildCost(DATA, c, id)!, before = { ...c.materials };
        expect(build(DATA, c, id)).toBe(true);
        for (const m of ['epluchure', 'seve', 'noyau'] as const) expect(c.materials[m]).toBe(before[m] - (cost[m] ?? 0));
      }
      expect(buildCost(DATA, c, id)).toBeNull();
      expect(build(DATA, c, id)).toBe(false);
    }
  });
  it('le jardin agrandit les fioles', () => {
    const c = rich(), uses = () => Math.floor(new World(DATA, 1, { character: c }).hero.lifeCharges / c.hero.flasks.cost);
    const before = uses();
    build(DATA, c, 'jardin');
    expect(uses()).toBe(before);
    build(DATA, c, 'jardin');
    expect(uses()).toBe(before + 1);
  });
});

describe('forge', () => {
  it('vend ce qu’elle promet, une seule fois, et se renouvelle avec la progression', () => {
    for (const cls of Object.keys(DATA.heroes)) {
      const c = rich(cls);
      restock(DATA, c, 3, new Rng(1));
      expect(c.village.stock).toEqual([]);
      for (let n = 1; n <= TOP; n++) {
        build(DATA, c, 'forge');
        restock(DATA, c, 3, new Rng(n));
        const kinds = c.village.stock.map((i) => (i!.rarity === 'unique' || i!.rarity === 'set' ? 'special' : i!.rarity));
        expect(kinds).toEqual(DATA.village.stock[n]);
        for (const i of c.village.stock) expect([undefined, cls]).toContain(DATA.bases[i!.base]!.class);
      }
      const first = c.village.stock[0]!;
      restock(DATA, c, 3, new Rng(99));
      expect(c.village.stock[0]).toBe(first);
      expect(c.found.size).toBe(0);
      expect(buy(DATA, c, 0)).toBe('ok');
      expect(c.bag).toContain(first);
      expect(buy(DATA, c, 0)).toBe('poor');
      restock(DATA, c, 3, new Rng(5));
      expect(c.village.stock[0]).toBeNull();
      expect(buy(DATA, c, 3)).toBe('ok');
      expect(c.found.size).toBe(1);
      endTrip(c, 5);
      restock(DATA, c, 4, new Rng(6));
      expect(c.village.stock.every((i) => i !== null)).toBe(true);
    }
  });
  it('ne prend rien quand le sac est plein ou les matériaux absents', () => {
    const c = rich();
    build(DATA, c, 'forge');
    restock(DATA, c, 1, new Rng(1));
    const item = c.village.stock[0]!;
    c.bag.fill(item);
    const before = { ...c.materials };
    expect(buy(DATA, c, 1)).toBe('full');
    expect(c.materials).toEqual(before);
    c.bag.fill(null);
    c.materials.epluchure = 0;
    expect(buy(DATA, c, 1)).toBe('poor');
    expect(c.village.stock[1]).not.toBeNull();
  });
});

describe('breuvages', () => {
  it('chacun aide, un puis deux à la fois, jusqu’à la fin de la sortie', () => {
    const c = rich();
    const bare = { ...c.stats };
    expect(drinkBrew(DATA, c, 'soupe')).toBe(false);
    build(DATA, c, 'jardin');
    expect(drinkBrew(DATA, c, 'soupe')).toBe(true);
    expect(c.stats.life).toBeGreaterThan(bare.life);
    expect(drinkBrew(DATA, c, 'soupe')).toBe(false);
    expect(drinkBrew(DATA, c, 'bouillon')).toBe(false);
    expect(drinkBrew(DATA, c, 'tisane')).toBe(true);
    expect(c.village.brews).toEqual(['tisane']);
    build(DATA, c, 'jardin'); build(DATA, c, 'jardin');
    for (const id of Object.keys(DATA.village.brews)) {
      c.village.brews.length = 0;
      c.refresh();
      const before = { ...c.stats };
      expect(drinkBrew(DATA, c, id)).toBe(true);
      expect(c.stats).not.toEqual(before);
    }
    drinkBrew(DATA, c, 'soupe');
    expect(c.village.brews.length).toBe(2);
    endTrip(c, 1);
    expect([c.village.brews, c.village.best, c.stats.life]).toEqual([[], 1, bare.life]);
  });
});

describe('route risquée', () => {
  it('double au moins les élites, avec deux modificateurs différents', () => {
    let calm = 0, risky = 0;
    for (let seed = 1; seed <= 60; seed++) {
      calm += generateZone(DATA, 'potager', seed, 4).spawns.filter((s) => s.elite).length;
      const z = generateZone(DATA, 'potager', seed, 4, true);
      for (const s of z.spawns) if (s.elite) { risky++; expect(new Set(s.elite).size).toBe(2); }
    }
    expect(risky).toBeGreaterThan(calm * 1.8);
  });
});

describe('sauvegarde et conseils du refuge', () => {
  it('garde le refuge, et une ancienne sauvegarde en reçoit un neuf', () => {
    const a = rich();
    build(DATA, a, 'forge'); build(DATA, a, 'jardin');
    restock(DATA, a, 2, new Rng(3));
    drinkBrew(DATA, a, 'soupe');
    Object.assign(a.village, { best: 4, here: true, risk: true });
    const save = JSON.parse(JSON.stringify(toSave(a, { stage: 2, filter: 'normal' })));
    const b = new Character(DATA);
    applySave(parseSave(JSON.stringify(save))!, b, DATA);
    expect(JSON.parse(JSON.stringify(b.village))).toEqual(JSON.parse(JSON.stringify(a.village)));
    expect(b.stats.life).toBe(a.stats.life);
    delete save.character.village;
    applySave(parseSave(JSON.stringify(save))!, b, DATA);
    expect(b.village).toMatchObject({ levels: { forge: 0, jardin: 0, tour: 0 }, best: 2, brews: [], stock: [], here: false });
  });
  it('les conseils du refuge ne parlent que du refuge', () => {
    const c = rich(), w = refuge(c), t = new Tutorial();
    const step = (s: number) => { for (let i = 0; i < s / STEP; i++) t.step(w, STEP); };
    step(1);
    expect(t.current?.id).toBe('refuge');
    build(DATA, c, 'tour');
    step(2);
    expect(t.current?.id).toBe('quete');
    c.village.quests.push({ who: 'margote', n: 0 });
    step(2);
    expect(t.current?.id).toBe('depart');
    step(12);
    expect(t.current).toBeNull();
    const out = new World(DATA, 1, { character: c });
    for (let i = 0; i < 60; i++) t.step(out, STEP);
    expect(t.current?.id).toBe('marcher');
    t.step(w, STEP);
    expect(t.current).toBeNull();
  });
  it('chaque niveau, chaque breuvage et chaque villageois a son texte', () => {
    for (const id of BUILDINGS) expect([T.village.places[id].quips.length, T.village.places[id].levels.length]).toEqual([4, 3]);
    expect(Object.keys(T.village.brews)).toEqual(Object.keys(DATA.village.brews));
    expect(generateVillage(DATA).village!.spots.length).toBe(Object.keys(DATA.quests.folk).length - Object.keys(DATA.quests.visitors).length);
  });
});
