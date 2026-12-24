import { describe, expect, it } from 'vitest';
import { rollAt, wakeGadget, type GadgetPlan } from '../src/core/gadgets';
import { TILE, TileMap } from '../src/core/map';
import { IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { generateZone, opens, type Zone } from '../src/core/zone';
import { DATA } from '../src/data';

const K = DATA.gadgets.kinds;
/** Une seule grande salle vide, avec le piège voulu et, au besoin, un bassin. */
const room = (plan: Omit<GadgetPlan, 'room'> | null, pond: [number, number][] = [], level = 1) => {
  const map = new TileMap(13, 13);
  for (let j = 1; j < 12; j++) for (let i = 1; i < 12; i++) map.set(i, j, false, pond.some(([a, b]) => a === i && b === j));
  const zone: Zone = { id: 'potager', map, roomSize: 13 * TILE, rooms: [{ gx: 0, gy: 0, kind: 'normal', links: [] }], start: { x: 200, y: 200 }, exit: { x: 700, y: 700 }, exitPack: -1, boss: null, chests: [], obstacles: [], spawns: [], ...(plan && { gadgets: [{ ...plan, room: 0 }] }) };
  return new World(DATA, 3, { zone, level });
};
const run = (w: World, s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { w.step(IDLE); each?.(); } };
const place = (w: World, x: number, y: number) => Object.assign(w.hero, { x, y, px: x, py: y });
const foe = (w: World, kind: string, x: number, y: number, mods: string[] | null = null) => { const e = w.spawn(kind, x, y, mods); e.state = 'approach'; e.cooldown = 99; e.pulse = 99; e.def = { ...e.def, speed: 0 }; return e; };
const hurts = (w: World) => w.events.filter((e) => e.type === 'hurt').length;

describe('formes des salles', () => {
  it('chaque forme garde ses meutes, son coffre et ses sorties reliés, pour au moins un côté', () => {
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, { start, exit, chest, normal, halls } = DATA.rooms;
    for (const t of [...start, ...exit, ...chest, ...normal, ...halls]) expect(sides.filter((s) => opens(t.map((r) => [...r]), [s])).length, t.join('\n')).toBeGreaterThan(0);
    // Il faut toujours une forme qui s'ouvre partout.
    for (const pool of [start, exit, chest, normal, halls]) expect(pool.some((t) => opens(t.map((r) => [...r]), sides))).toBe(true);
  });
  it('tout reste accessible, dans les trois régions, pour 120 graines', () => {
    for (const id of ['potager', 'neiges', 'plage']) for (let seed = 0; seed < 120; seed++) {
      const z = generateZone(DATA, id, seed, 1 + (seed % 12));
      z.map.flowTo(z.start.x, z.start.y);
      const later = (z.scenes ?? []).flatMap((s) => s.later ?? []);
      for (const p of [z.exit, ...z.chests, ...z.spawns, ...later, ...(z.gadgets ?? []).flatMap((g) => g.spots)]) expect(z.map.reachable(p.x, p.y), `${id} ${seed}`).toBe(true);
    }
  });
  it('une grande salle est ouverte d\'un bord à l\'autre', () => {
    let seen = 0;
    for (let seed = 0; seed < 40; seed++) {
      const z = generateZone(DATA, 'potager', seed, 5), a = z.rooms.find((r) => r.hall !== undefined);
      if (!a) continue;
      seen++;
      const b = z.rooms[a.hall!]!, dx = b.gx - a.gx, dy = b.gy - a.gy;
      for (let k = -4; k <= 4; k++) expect(z.map.isSolid(a.gx * 13 + 6 + (dx ? dx * 6 : k), a.gy * 13 + 6 + (dy ? dy * 6 : k))).toBe(false);
      expect(z.scenes?.some((s) => s.kind === 'barrage' && z.rooms[s.room]!.hall !== undefined) ?? false).toBe(false);
    }
    expect(seen).toBeGreaterThan(10);
  });
  it('on ne marche pas sur l\'eau, mais on voit et on tire par-dessus', () => {
    const w = room(null, [[5, 3], [6, 3], [5, 4], [6, 4]]), m = w.zone!.map;
    expect([m.clear(200, 230, 500, 230), m.sees(200, 230, 500, 230), m.solidAt(340, 230), m.tallAt(340, 230), m.sees(200, 230, 200, 5)]).toEqual([false, true, true, false, false]);
    place(w, 230, 230);
    const e = foe(w, 'escargot', 500, 230);
    e.cooldown = 0;
    run(w, 4);
    expect(hurts(w)).toBeGreaterThan(0);
  });
});

describe('pièges du terrain', () => {
  it('un seul genre par salle, jamais avec un événement, et de plus en plus variés', () => {
    const kinds = (level: number) => { const s = new Set<string>(); for (let seed = 0; seed < 60; seed++) for (const g of generateZone(DATA, 'plage', seed, level).gadgets ?? []) s.add(g.kind); return s.size; };
    expect([kinds(1), kinds(2), kinds(3)]).toEqual([1, 2, 3]);
    for (let seed = 0; seed < 60; seed++) {
      const z = generateZone(DATA, 'neiges', seed, 6), rooms = (z.gadgets ?? []).map((g) => g.room);
      expect(new Set(rooms).size).toBe(rooms.length);
      for (const i of rooms) expect(z.rooms[i]!.kind).toBe('normal');
    }
  });
  it('un râteau se relève sous le héros, après l\'annonce', () => {
    const w = room({ kind: 'claque', spots: [{ x: 400, y: 400 }] });
    run(w, 1);
    expect(w.hazards).toHaveLength(0);
    place(w, 400, 400);
    run(w, K.claque.telegraph - 0.1);
    expect([w.hazards.length, hurts(w)]).toEqual([1, 0]);
    run(w, 0.3);
    expect(hurts(w)).toBe(1);
    run(w, K.claque.rest - 1);
    expect(hurts(w)).toBe(1);
  });
  it('un monstre qui marche dessus est sonné et blessé ; un dormeur ou un boss, non', () => {
    const w = room({ kind: 'claque', spots: [{ x: 500, y: 500 }] }), e = foe(w, 'courge', 500, 500), z = foe(w, 'courge', 540, 500);
    z.state = 'sleep';
    run(w, K.claque.telegraph + 0.1);
    expect([e.state, z.life]).toEqual(['stagger', z.def.life]);
    expect(e.life).toBeLessThan(e.def.life);
  });
  it('une élite prise dedans remplit sa jauge au lieu de chanceler', () => {
    const w = room({ kind: 'claque', spots: [{ x: 500, y: 500 }] }), e = foe(w, 'courge', 500, 500, ['toxique']);
    run(w, K.claque.telegraph + 0.1);
    expect(e.state).not.toBe('stagger');
    expect(e.elite!.rupture).toBeGreaterThan(0);
  });
  it('les jets partent chacun leur tour, et se taisent quand le héros est ailleurs', () => {
    const spots = [250, 400, 550].map((x) => ({ x, y: 600 })), w = room({ kind: 'jets', spots }, [], 2), at: number[] = [];
    run(w, K.jets.every + 1, () => { for (const z of w.hazards) if (!at.includes(z.x)) at.push(z.x); });
    expect(at).toEqual([250, 400, 550]);
    w.hazards.length = 0; w.hero.dead = true;
    run(w, K.jets.every);
    expect(w.hazards).toHaveLength(0);
  });
  it('le rouleau annonce son allée, renverse tout le monde une fois, puis repart dans l\'autre sens', () => {
    const lane = { x: 90, y: 500, toX: 700, toY: 500 }, w = room({ kind: 'rouleau', spots: [], lane }, [], 3), g = w.gadgets[0]!, e = foe(w, 'courge', 400, 500);
    place(w, 550, 500);
    run(w, 1.7);
    expect(g.roll!.t).toBeGreaterThan(0);
    run(w, K.rouleau.telegraph - 0.2);
    expect(hurts(w)).toBe(0);
    run(w, 610 / K.rouleau.speed + 0.3);
    expect([g.roll, hurts(w), e.state]).toEqual([null, 1, 'stagger']);
    place(w, 550, 200);
    run(w, K.rouleau.every);
    expect(g.turn).toBe(2);
    expect(hurts(w)).toBe(1);
  });
  it('le rouleau suit son allée d\'un bout à l\'autre', () => {
    const g = wakeGadget({ kind: 'rouleau', room: 0, spots: [], lane: { x: 0, y: 0, toX: 100, toY: 0 } }, DATA);
    g.roll = { t: 0, d: 25, back: false, seen: new Set() };
    expect(rollAt(g).x).toBe(25);
    g.roll.back = true;
    expect(rollAt(g).x).toBe(75);
  });
});
