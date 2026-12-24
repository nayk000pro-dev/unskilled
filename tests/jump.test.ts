import { describe, expect, it } from 'vitest';
import { landing, placeFences } from '../src/core/jump';
import { TILE, TileMap } from '../src/core/map';
import { Rng } from '../src/core/rng';
import { IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { generateLair, generateZone, type Zone } from '../src/core/zone';
import { DATA } from '../src/data';

const HERO = DATA.jump.hero;
/** Une salle vide de 11 cases, entourée de haies, avec un muret au milieu. */
const room = (paint: (m: TileMap) => void = (m) => { for (let y = 4; y < 9; y++) m.setFence(6, y); }): Zone => {
  const map = new TileMap(13, 13);
  for (let y = 1; y < 12; y++) for (let x = 1; x < 12; x++) map.set(x, y, false);
  paint(map);
  return { id: 'potager', map, roomSize: 13 * TILE, rooms: [{ gx: 0, gy: 0, kind: 'start', links: [] }], start: { x: 5.2 * TILE, y: 6.5 * TILE }, exit: { x: 1.5 * TILE, y: 1.5 * TILE }, exitPack: -1, boss: null, chests: [], obstacles: [], spawns: [] };
};
const world = (zone: Zone) => { const w = new World(DATA, 3, { zone, level: 1 }); w.step(IDLE); return w; };
const run = (w: World, moveX: number, moveY: number, steps = 40, press = true) => { for (let i = 0; i < steps; i++) w.step({ ...IDLE, jump: press && i === 0, moveX, moveY, aimX: w.hero.x + moveX * 100, aimY: w.hero.y + moveY * 100 }); };
const free = (w: World) => !w.zone!.map.collide({ x: w.hero.x, y: w.hero.y }, w.character.hero.radius - 0.5);

describe('saut', () => {
  it('franchit un muret, que la marche ne franchit pas', () => {
    const w = world(room());
    run(w, 1, 0, 60, false);
    expect(w.hero.x).toBeLessThan(6 * TILE);
    run(w, 1, 0, 26);
    expect(w.hero.x).toBeGreaterThan(7 * TILE);
    expect(free(w)).toBe(true);
    expect(w.hero.jump).toBeNull();
  });

  it('tolère un départ en biais et un peu loin', () => {
    for (const deg of [-50, -35, -20, 20, 35, 50]) for (const x of [4.75, 5, 5.3, 5.7]) {
      const zone = room(); zone.start = { x: x * TILE, y: 6.5 * TILE };
      const w = world(zone), a = (deg * Math.PI) / 180;
      const to = landing(zone.map, [], w.hero, a, 16, HERO);
      expect(to && to.x > 7 * TILE, `${deg} ${x}`).toBe(true);
    }
  });

  it('ne passe ni une haie, ni l\'eau, ni une maison', () => {
    for (const paint of [(m: TileMap) => { for (let y = 1; y < 12; y++) m.set(6, y, true); }, (m: TileMap) => { for (let y = 1; y < 12; y++) m.set(6, y, false, true); }]) {
      const w = world(room(paint));
      for (let k = 0; k < 6; k++) run(w, 1, 0);
      expect(w.hero.x).toBeLessThan(6 * TILE);
    }
    expect(landing(room(() => {}).map, [{ x: 6.5 * TILE, y: 6.5 * TILE, r: 30, bare: true }], { x: 5.6 * TILE, y: 6.5 * TILE }, 0, 16, HERO)).toBeNull();
  });

  it('refuse une arrivée occupée ou fermée', () => {
    // Une haie juste derrière le muret, puis une salle close de l'autre côté.
    const w = world(room((m) => { for (let y = 1; y < 12; y++) { m.setFence(6, y); m.set(7, y, true); } }));
    run(w, 1, 0);
    expect(w.hero.x).toBeLessThan(6 * TILE);
    const shut = world(room((m) => { for (let y = 1; y < 12; y++) m.setFence(6, y); }));
    run(shut, 1, 0);
    expect(shut.hero.x).toBeLessThan(6 * TILE);
  });

  it('passe un petit rocher', () => {
    const zone = room(() => {}); zone.obstacles.push({ x: 6.5 * TILE, y: 6.5 * TILE, r: 28 });
    zone.start = { x: 5.7 * TILE, y: 6.5 * TILE };
    const w = world(zone);
    run(w, 1, 0, 26);
    expect(w.hero.x).toBeGreaterThan(6.5 * TILE + 28);
    expect(Math.abs(w.hero.y - 6.5 * TILE)).toBeLessThan(3);
  });

  it('sans rien à franchir, garde la vitesse de la course', () => {
    const w = world(room(() => {}));
    const from = w.hero.y; run(w, 0, -1, 25);
    const v = world(room(() => {}));
    run(v, 0, -1, 25, false);
    expect(from - w.hero.y).toBeCloseTo(from - v.hero.y, 0);
  });

  it('ne protège pas des coups et n\'annule pas un coup en cours', () => {
    const w = world(room());
    run(w, 1, 0, 5);
    expect(w.hero.invulnerable).toBe(0);
    const life = w.hero.life; w.hurt(5, 'physical');
    expect(w.hero.life).toBeLessThan(life);
    const v = world(room(() => {}));
    v.step({ ...IDLE, attack: true, aimX: v.hero.x + 50, aimY: v.hero.y });
    v.step({ ...IDLE, jump: true, aimX: v.hero.x + 50, aimY: v.hero.y });
    expect(v.hero.attack).not.toBeNull();
    expect(v.hero.jump).toBeNull();
  });
});

describe('murets', () => {
  const zones = Array.from({ length: 90 }, (_, i) => ({ zone: generateZone(DATA, ['potager', 'neiges', 'plage'][i % 3]!, i + 1, 1 + (i % 12)), seed: i }));

  it('laissent toute la zone accessible sans sauter, loin des portes et des monstres', () => {
    let total = 0;
    for (const { zone, seed } of zones) {
      zone.map.flowTo(zone.start.x, zone.start.y);
      for (const p of [zone.exit, ...zone.chests, ...zone.spawns]) expect(zone.map.reachable(p.x, p.y), `graine ${seed}`).toBe(true);
      for (const f of zone.fences ?? []) for (const c of f.cells) {
        total++;
        const x = (c.tx + 0.5) * TILE, y = (c.ty + 0.5) * TILE;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (zone.map.isSolid(c.tx + i, c.ty + j)) expect(zone.map.isFence(c.tx + i, c.ty + j)).toBe(true);
        for (const p of [...zone.spawns, ...zone.chests, ...zone.obstacles, zone.start, zone.exit]) expect(Math.hypot(p.x - x, p.y - y)).toBeGreaterThan(70);
      }
    }
    expect(total / zones.length).toBeGreaterThan(8);
  });

  it('ne changent rien d\'autre à la zone, et la même graine rend les mêmes', () => {
    const a = generateZone(DATA, 'potager', 12, 5), b = generateZone(DATA, 'potager', 12, 5);
    expect(a.fences).toEqual(b.fences);
    expect(generateLair(DATA, 'potager', 4).fences).toBeUndefined();
    const c = room(() => {}); placeFences(DATA, c, new Rng(1));
    expect((c.fences?.length ?? 0) <= DATA.jump.fences.most).toBe(true);
  });

  it('un saut au hasard, n\'importe où, ne coince jamais et ne sort jamais de la zone', () => {
    const rng = new Rng(77);
    for (const { zone, seed } of zones.slice(0, 24)) {
      zone.spawns = []; zone.scenes = []; zone.gadgets = [];
      const w = world(zone), rooms = zone.fences?.flatMap((f) => f.cells) ?? [];
      for (let k = 0; k < 25; k++) {
        const c = rooms.length ? rng.pick(rooms) : { tx: 0, ty: 0 };
        for (let t = 0; t < 30; t++) { const x = (c.tx + rng.range(-3, 4)) * TILE, y = (c.ty + rng.range(-3, 4)) * TILE; if (w.isFree(x, y, 16) && zone.map.reachable(x, y)) { w.hero.x = x; w.hero.y = y; break; } }
        const a = rng.range(0, Math.PI * 2);
        run(w, Math.cos(a), Math.sin(a), 48);
        expect(free(w), `graine ${seed}`).toBe(true);
        zone.map.flowTo(zone.start.x, zone.start.y);
        expect(zone.map.reachable(w.hero.x, w.hero.y), `graine ${seed}`).toBe(true);
        zone.map.refresh(); zone.map.flowTo(w.hero.x, w.hero.y);
      }
    }
  });
});

describe('ennemis et murets', () => {
  const chase = (kind: string, y = 6.5) => {
    const zone = room(); zone.start = { x: 8.5 * TILE, y: 6.5 * TILE };
    zone.spawns.push({ kind, x: 4.3 * TILE, y: y * TILE, pack: 1, elite: null });
    const w = world(zone), e = w.enemies[0]!;
    e.state = 'approach';
    let jumped = false, t = 0, close = -1;
    for (; t < 60 * 7; t++) {
      w.hero.life = w.stats.life;
      w.step(IDLE);
      jumped ||= !!e.vault;
      if (close < 0 && Math.hypot(e.x - w.hero.x, e.y - w.hero.y) < 95) close = t;
    }
    return { jumped, close, e, w };
  };

  it('sautent le muret derrière le héros au lieu de rester devant', () => {
    const kinds = ['navet', 'vesse', 'courge', 'bonhomme', 'crabe', 'bouee', 'epouvantail'];
    for (const kind of kinds) {
      const { jumped, close, e, w } = chase(kind);
      expect(jumped, kind).toBe(true);
      expect(close, kind).toBeGreaterThan(0);
      expect(close, kind).toBeLessThan(60 * 5);
      expect(w.zone!.map.solidAt(e.x, e.y), kind).toBe(false);
    }
  });

  it('ne frappent pas aussitôt retombés', () => {
    const { w, e } = chase(Object.keys(DATA.monsters)[0]!);
    e.vault = { t: 0, time: 0.02, vx: 0, vy: 0, over: true }; e.state = 'approach'; e.cooldown = 0;
    w.step(IDLE); w.step(IDLE);
    expect(e.cooldown).toBeGreaterThan(0.2);
  });
});
