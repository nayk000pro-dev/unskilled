import { describe, expect, it } from 'vitest';
import { Character, computeStats, generateItem } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { IDLE, type Commands } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { TILE, TileMap } from '../src/core/map';
import { generateZone } from '../src/core/zone';
import { DATA } from '../src/data';
import { playZone } from './bot';

function arena(loadout: string[] = []): World {
  const cls = Object.values(DATA.heroes).find((h) => loadout[0] && h.skills.includes(loadout[0]))?.id;
  // L'attaque simple et les pouvoirs communs aux styles n'existent que chez l'aventurier.
  const character = new Character(DATA, cls ?? (loadout.length > 0 ? DATA.powers.hero.id : undefined));
  for (const m of character.adventure ? DATA.powers.majors : []) character.claim(m.boss);
  loadout.forEach((id, i) => character.assign(i, id));
  const w = new World(DATA, 1, { character });
  w.autoWaves = false;
  w.obstacles.length = 0;
  w.hero.fury = 100;
  return w;
}
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 200, ...cmd });
}

describe('zone', () => {
  it('relie toutes les salles, meutes, coffre et sortie, pour 200 graines', () => {
    for (let seed = 0; seed < 200; seed++) {
      const z = generateZone(DATA, 'potager', seed);
      z.map.flowTo(z.start.x, z.start.y);
      for (const p of [z.exit, ...z.chests, ...z.spawns]) expect(z.map.reachable(p.x, p.y), `graine ${seed}`).toBe(true);
      expect(z.chests).toHaveLength(1);
      expect(z.spawns.some((s) => s.pack === z.chests[0]!.pack)).toBe(true);
      expect(z.spawns.some((s) => s.pack === z.exitPack && s.elite)).toBe(true);
    }
  });
  it('est identique avec la même graine', () => {
    expect(JSON.stringify(generateZone(DATA, 'potager', 5))).toBe(JSON.stringify(generateZone(DATA, 'potager', 5)));
  });
  it('se termine, aux niveaux 1 à 3, avec un joueur automatique', () => {
    const character = new Character(DATA);
    for (const level of [1, 2, 3]) {
      const r = playZone(40 + level, level, character);
      expect(r.finished).toBe(true);
      expect(r.w.openedChests.size).toBe(1);
    }
    expect(Object.keys(character.equipment).length).toBeGreaterThan(3);
  });
  it('ramène à l’entrée après une mort, sans ressusciter les vaincus', () => {
    const zone = generateZone(DATA, 'potager', 3);
    const w = new World(DATA, 3, { zone });
    const total = w.enemies.length;
    w.enemies.pop();
    w.hero.x += 300; w.hero.life = 0; w.hero.dead = true;
    w.respawn();
    expect(w.enemies).toHaveLength(total - 1);
    expect([w.hero.x, w.hero.life, w.hero.dead]).toEqual([zone.start.x, w.stats.life, false]);
  });
  it('arrête le héros et les tirs contre les haies', () => {
    const zone = generateZone(DATA, 'potager', 3);
    const w = new World(DATA, 3, { zone });
    w.clearEnemies();
    for (const [mx, my] of [[1, 0.2], [-1, -0.3], [0.2, 1], [-0.1, -1]] as const) {
      for (let i = 0; i < 400; i++) {
        w.step({ ...IDLE, moveX: mx, moveY: my, aimX: w.hero.x + mx * 300, aimY: w.hero.y + my * 300, roll: i % 50 === 0, slots: [false, i % 60 === 30, false, i % 90 === 0, false] });
        expect(zone.map.solidAt(w.hero.x, w.hero.y)).toBe(false);
      }
    }
  });
});

describe('compétences', () => {
  it.each(Object.keys(DATA.skills))('%s part, touche et se termine', (id) => {
    const w = arena([id]);
    const e = w.spawn('epouvantail', 80, 0);
    // La Récolte ne part que s'il y a une ombre à prendre.
    e.shade = { n: 1, t: 9 };
    w.step({ ...IDLE, attack: true, aimX: 80 });
    run(w, 0.4, { attack: DATA.skills[id]!.kind === 'spin', aimX: 80 });
    // On reste une seconde et demie dans la Carapace.
    run(w, DATA.skills[id]!.kind === 'shell' ? 1.6 : 1);
    expect(e.life).toBeLessThan(e.def.life);
    expect(w.hero.attack).toBeNull();
  });
  it('coûte du mana, se recharge et prévient en cas de refus', () => {
    const w = arena(['fendoir']);
    w.hero.mana = 20;
    w.step({ ...IDLE, attack: true });
    w.step({ ...IDLE, attack: true });
    expect(w.hero.mana).toBeLessThan(20 - DATA.skills.fendoir!.mana + 1);
    run(w, 1);
    w.events.length = 0;
    w.step({ ...IDLE, attack: true });
    expect(w.events).toContainEqual({ type: 'denied', slot: 0, reason: 'cooldown' });
  });
  it('Dernier Mot frappe plus fort avec plus de Fureur', () => {
    const damage = (fury: number) => {
      const w = arena(['dernier_mot']);
      w.hero.fury = fury;
      const e = w.spawn('epouvantail', 80, 0);
      e.life = e.def.life = 1000;
      w.step({ ...IDLE, attack: true, aimX: 80 });
      w.step({ ...IDLE, aimX: 80 });
      run(w, 1);
      return 1000 - e.life;
    };
    expect(damage(100)).toBeGreaterThan(damage(45) * 1.4);
  });
  it('la roulade annule toutes les compétences', () => {
    for (const id of Object.keys(DATA.skills)) {
      const w = arena([id]);
      w.spawn('epouvantail', 200, 0).shade = { n: 1, t: 9 };
      w.step({ ...IDLE, attack: true });
      w.step({ ...IDLE, attack: true });
      expect(w.hero.attack, id).not.toBeNull();
      w.step({ ...IDLE, roll: true });
      expect(w.hero.attack, id).toBeNull();
      expect(w.hero.roll, id).not.toBeNull();
    }
  });
});

describe('monstres', () => {
  it.each(['escargot', 'courge', 'epouvantail', 'navet'])('%s annonce son coup au moins 0,6 s avant de blesser', (kind) => {
    const w = arena();
    w.spawn(kind, 60, 0);
    let announced = -1;
    for (let i = 0; i < 900; i++) {
      w.step(IDLE);
      for (const e of w.events.splice(0)) {
        if (e.type === 'telegraph') announced = i;
        if (e.type === 'hurt') { expect((i - announced) * STEP).toBeGreaterThanOrEqual(0.6); expect(announced).toBeGreaterThanOrEqual(0); return; }
      }
    }
    throw new Error(`${kind} n'a jamais touché`);
  });
  it('la courge s’assomme contre un obstacle', () => {
    const w = arena();
    w.obstacles.push({ x: 90, y: 0, r: 30 });
    const e = w.spawn('courge', 200, 0);
    let crashed = false;
    for (let i = 0; i < 400 && !crashed; i++) { w.step(IDLE); crashed = w.events.splice(0).some((x) => x.type === 'crash'); }
    expect(crashed).toBe(true);
    expect(e.state).toBe('stagger');
    expect(w.hero.life).toBe(w.stats.life);
  });
  it('la luciole soigne ses alliés, et un coup l’interrompt', () => {
    const w = arena();
    const hurt = w.spawn('epouvantail', 400, 0);
    const healer = w.spawn('luciole', 400, 100);
    hurt.life = 50;
    run(w, 2.5);
    expect(hurt.life).toBeGreaterThan(50);
    hurt.life = 50; healer.cooldown = 0; healer.state = 'approach';
    w.step(IDLE);
    expect(healer.state).toBe('windup');
    w.hero.x = healer.x - 50; w.hero.y = healer.y;
    w.step({ ...IDLE, attack: true, aimX: healer.x, aimY: healer.y });
    run(w, 0.12, { aimX: healer.x, aimY: healer.y });
    expect(healer.state).toBe('stagger');
  });
  it('un élite entre en rupture 3 s et remplit les fioles', () => {
    const w = arena(['fendoir']);
    const e = w.spawn('navet', 60, 0, ['vif']);
    w.hero.lifeCharges = 0;
    e.elite!.rupture = e.elite!.ruptureMax - 1;
    w.step({ ...IDLE, attack: true, aimX: 60 });
    run(w, 0.6, { aimX: 60 });
    expect(e.state).toBe('broken');
    expect(e.t).toBeGreaterThan(2);
    expect(w.hero.lifeCharges).toBe(DATA.hero.flasks.maxCharges);
  });
});

describe('objets', () => {
  it('respectent rareté, niveau et emplacement, sans affixe en double', () => {
    const rng = new Rng(1);
    for (let i = 0; i < 3000; i++) {
      const level = 1 + (i % 9);
      const rarity = (['normal', 'magic', 'rare'] as const)[i % 3]!;
      const item = generateItem(DATA, rng, level, rarity);
      expect(DATA.bases[item.base]!.level).toBeLessThanOrEqual(level);
      const n = item.affixes.length;
      if (rarity === 'normal') expect(n).toBe(0);
      if (rarity === 'magic') expect(n >= 1 && n <= 2).toBe(true);
      if (rarity === 'rare') expect(n >= 3 && n <= 6, item.base).toBe(true);
      expect(new Set(item.affixes.map((a) => a.id)).size).toBe(n);
      for (const a of item.affixes) {
        const def = DATA.affixes[a.id]!;
        expect(def.slots).toContain(item.type);
        expect(def.tiers.some((t) => t.level <= level && a.value >= t.min - 0.05 && a.value <= t.max + 0.05)).toBe(true);
      }
    }
  });
  it('s’équipent, se comparent et se retirent sans perte', () => {
    const c = new Character(DATA);
    const rng = new Rng(2);
    const rings = [];
    while (rings.length < 3) { const i = generateItem(DATA, rng, 5, 'rare'); if (i.type === 'anneau') rings.push(i); }
    for (const r of rings) c.add(r);
    const expected = c.preview(rings[0]!);
    c.equip(0);
    expect(c.stats).toEqual(expected);
    c.equip(1);
    expect([c.equipment.anneau1, c.equipment.anneau2]).toEqual([rings[0], rings[1]]);
    c.equip(2);
    expect(c.bag[2]).toBe(rings[0]);
    c.unequip('anneau1'); c.unequip('anneau2');
    expect(c.stats).toEqual(computeStats(DATA, {}));
    expect(c.bag.filter(Boolean)).toHaveLength(3);
  });
  it('se ramassent en marchant dessus, sauf filtrés ou jetés sur place', () => {
    const w = arena();
    const item = generateItem(DATA, new Rng(3), 1, 'normal');
    w.lootFilter = 'magic';
    w.drop(item, 0, 0);
    run(w, 0.1);
    expect(w.items).toHaveLength(1);
    w.lootFilter = 'normal';
    run(w, 0.1);
    expect(w.items).toHaveLength(0);
    w.character.bag[0] = null;
    w.drop(item, w.hero.x, w.hero.y, true);
    run(w, 0.3);
    expect(w.items).toHaveLength(1);
    run(w, 0.6, { moveX: 1 });
    run(w, 0.8, { moveX: -1 });
    expect(w.character.bag[0]).toBe(item);
  });
});

it('un rocher collé à une haie ne pousse personne dedans, et un corps pris dans une haie en ressort', () => {
  const zone = generateZone(DATA, 'potager', 5, 1), w = new World(DATA, 5, { zone, level: 1 });
  let tried = 0;
  for (let ty = 0; ty < zone.map.height; ty++) for (let tx = 0; tx < zone.map.width; tx++) {
    if (zone.map.isSolid(tx, ty) || !zone.map.isSolid(tx + 1, ty)) continue;
    tried++;
    const x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE;
    w.obstacles.splice(0, w.obstacles.length, { x, y, r: 30 });
    for (const dx of [-9, 0, 9, 40]) { const b = { x: x + dx, y }; w.collide(b, 16); expect(zone.map.solidAt(b.x, b.y)).toBe(false); }
  }
  expect(tried).toBeGreaterThan(20);
  const deep = { x: 1, y: 1 };
  w.collide(deep, 16);
  expect(zone.map.solidAt(deep.x, deep.y)).toBe(false);
});

it('un gros monstre passe par un couloir d\'une case au lieu de rester coincé à l\'entrée', () => {
  // Deux salles reliées par un couloir étroit : ce bonhomme de neige d'élite est plus large qu'une case.
  const map = new TileMap(16, 9);
  for (let j = 1; j < 8; j++) for (let i = 1; i < 15; i++) map.set(i, j, i > 4 && i < 11 && j !== 1);
  const zone = { id: 'neiges', map, roomSize: 16 * TILE, rooms: [{ gx: 0, gy: 0, kind: 'normal' as const, links: [] }], start: { x: 2.5 * TILE, y: 6.5 * TILE }, exit: { x: 90, y: 90 }, exitPack: -1, boss: null, chests: [], obstacles: [], spawns: [] };
  const w = new World(DATA, 2, { zone, level: 9 });
  w.invincible = true;
  const e = w.spawn('bonhomme', 13 * TILE, 5.5 * TILE, ['vif', 'cuirasse']);
  expect(e.def.radius * 2).toBeGreaterThan(TILE);
  e.state = 'approach';
  for (let i = 0; i < 60 * 30 && e.x > 5 * TILE; i++) w.step(IDLE);
  expect(e.x).toBeLessThan(5 * TILE);
});
