import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { Rng } from '../src/core/rng';
import type { Scene } from '../src/core/scenes';
import { type Commands, type Enemy, IDLE } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { generateZone, type Zone } from '../src/core/zone';
import { DATA } from '../src/data';
import type { SceneKind } from '../src/data/schemas';

const REGIONS = Object.keys(DATA.zones);
const zones = (level: number, n = 25): Zone[] => REGIONS.flatMap((id) => Array.from({ length: n }, (_, seed) => generateZone(DATA, id, seed, level)));

/** Un monde où cette situation existe. Les autres meutes s'en vont. */
function stage(kind: SceneKind, level = 6, region = 'potager') {
  for (let seed = 0; seed < 200; seed++) {
    const zone = generateZone(DATA, region, seed, level);
    if (!zone.scenes?.some((s) => s.kind === kind)) continue;
    const w = new World(DATA, seed, { zone, level, character: new Character(DATA) });
    const s = w.scenes.find((q) => q.kind === kind)!;
    const pack = () => w.enemies.filter((e) => e.alive && e.pack === s.pack);
    for (const e of w.enemies) if (e.pack !== s.pack) e.alive = false;
    w.hero.life = w.stats.life = 1e6;
    return { w, s, pack };
  }
  throw new Error(`Situation introuvable : ${kind}`);
}
const go = (w: World, x: number, y: number) => { w.hero.x = w.hero.px = x; w.hero.y = w.hero.py = y; };
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { w.hero.life = 1e6; w.step({ ...IDLE, aimX: w.hero.x + 200, aimY: w.hero.y, ...cmd }); }
}
const said = (w: World, what: string) => w.events.some((e) => e.type === 'scene' && e.what === what);
const strike = (w: World, e: Enemy, damage = 1) => { w.step(IDLE); return w.strike(e.x, e.y, 12, { damage, knockback: 0, stagger: 0.1, fury: 0, hitstopMs: 0 }, new Set(), 0, Math.PI, 1); };

describe('situations : tirage', () => {
  it('laisse le niveau 1 tranquille, puis en met plusieurs par zone', () => {
    expect(zones(1, 20).every((z) => !z.scenes)).toBe(true);
    for (const level of [2, 6, 14]) {
      const counts = zones(level).map((z) => z.scenes?.length ?? 0);
      expect(counts.reduce((a, b) => a + b, 0) / counts.length, `niveau ${level}`).toBeGreaterThan(level > 2 ? 2.5 : 1.2);
    }
  });
  it('ne répète jamais une situation avant d’avoir vu les autres', () => {
    for (const z of zones(8)) {
      const kinds = (z.scenes ?? []).map((s) => s.kind);
      // Le nid manque à la Plage : cinq situations y sont possibles, six ailleurs.
      const all = Object.keys(DATA.scenes.kinds).length - (z.id in DATA.scenes.kinds.nid.monsters ? 0 : 1);
      expect(new Set(kinds).size, kinds.join()).toBe(Math.min(all, kinds.length));
    }
  });
  it('les montre toutes, chacune à partir de son niveau, et le nid seulement dans ses régions', () => {
    for (const level of [2, 3, 4, 5]) for (const z of zones(level, 30)) for (const s of z.scenes ?? []) expect(DATA.scenes.kinds[s.kind].from).toBeLessThanOrEqual(level);
    for (const id of REGIONS) {
      const seen = new Set(Array.from({ length: 40 }, (_, seed) => generateZone(DATA, id, seed, 8).scenes ?? []).flat().map((s) => s.kind));
      for (const k of Object.keys(DATA.scenes.kinds) as SceneKind[]) expect(seen.has(k), `${id}, ${k}`).toBe(k !== 'nid' || id in DATA.scenes.kinds.nid.monsters);
    }
  });
  it('place tous les monstres sur un sol libre et accessible, et respecte la salle des événements', () => {
    for (const z of zones(9)) {
      z.map.flowTo(z.start.x, z.start.y);
      const cell = (v: number) => Math.floor(v / z.roomSize);
      for (const s of z.scenes ?? []) {
        const mine = [...z.spawns.filter((p) => p.pack === s.pack), ...(s.later ?? [])], room = z.rooms[s.room]!;
        expect(mine.length, s.kind).toBeGreaterThanOrEqual(3);
        expect(mine.some((p) => p.pack === z.golden || p.pack === z.exitPack)).toBe(false);
        for (const p of mine) {
          expect(z.map.solidAt(p.x, p.y), s.kind).toBe(false);
          expect(z.map.reachable(p.x, p.y), s.kind).toBe(true);
          expect([cell(p.x), cell(p.y)], s.kind).toEqual([room.gx, room.gy]);
        }
        if (z.altar) expect([cell(z.altar.x), cell(z.altar.y)]).not.toEqual([room.gx, room.gy]);
      }
    }
  });
});

describe('ronde', () => {
  it('fait le tour sans traverser un mur, et ne voit pas derrière elle', () => {
    const { w, pack } = stage('ronde');
    go(w, w.zone!.start.x, w.zone!.start.y);
    const e = pack()[0]!, from = { x: e.x, y: e.y };
    let far = 0;
    for (let i = 0; i < 60 * 30; i++) { w.step(IDLE); far = Math.max(far, Math.hypot(e.x - from.x, e.y - from.y)); for (const o of pack()) expect(w.zone!.map.solidAt(o.x, o.y)).toBe(false); }
    expect(far).toBeGreaterThan(300);
    expect(pack().every((o) => o.state === 'sleep')).toBe(true);
    const last = pack().at(-1)!;
    const back = { x: last.x - Math.cos(last.angle) * 190, y: last.y - Math.sin(last.angle) * 190 };
    if (!w.zone!.map.solidAt(back.x, back.y)) { go(w, back.x, back.y); w.step(IDLE); expect(last.state).toBe('sleep'); }
    const head = pack()[0]!;
    go(w, head.x + Math.cos(head.angle) * 150, head.y + Math.sin(head.angle) * 150);
    // Un doute d'abord : elle s'arrête, puis attaque.
    run(w, DATA.scenes.ronde.doubt * 0.6);
    expect(said(w, 'doubt')).toBe(true);
    expect(pack().every((o) => o.state === 'sleep')).toBe(true);
    run(w, DATA.scenes.ronde.doubt * 0.6);
    expect(pack().every((o) => o.state !== 'sleep')).toBe(true);
    expect(said(w, 'surprise')).toBe(false);
  });
  it('reste étourdie tout entière si le héros frappe le premier', () => {
    const { w, pack } = stage('ronde');
    strike(w, pack()[1]!);
    expect(said(w, 'surprise')).toBe(true);
    expect(pack().every((e) => e.state === 'stagger' && e.t >= DATA.scenes.ronde.stun - 0.01)).toBe(true);
  });
});

describe('embuscade', () => {
  it('attend près du panier, bondit, puis laisse au moins 0,6 s avant le moindre coup', () => {
    const { w, s, pack } = stage('embuscade');
    go(w, w.zone!.start.x, w.zone!.start.y);
    run(w, 1);
    expect(pack().every((e) => e.hidden && e.state === 'sleep')).toBe(true);
    go(w, s.x, s.y);
    w.step(IDLE);
    expect(said(w, 'ambush')).toBe(true);
    // La moitié jaillit, l'autre attend.
    expect(pack().every((e) => e.state === 'recover')).toBe(true);
    expect(pack().filter((e) => e.hidden).length).toBe(Math.floor(pack().length / 2));
    const life = w.hero.life;
    for (let i = 0; i < 0.6 / STEP; i++) { w.step(IDLE); expect(pack().every((e) => e.state !== 'windup')).toBe(true); }
    expect(w.hero.life).toBe(life);
    run(w, DATA.scenes.embuscade.late);
    expect(pack().some((e) => e.hidden)).toBe(false);
  });
  it('se déjoue en frappant une cachette, et le panier rend des fioles une seule fois', () => {
    const { w, s, pack } = stage('embuscade');
    strike(w, pack()[1]!);
    expect(said(w, 'foiled')).toBe(true);
    expect(pack().every((e) => !e.hidden && e.state === 'stagger')).toBe(true);
    for (const e of pack()) e.alive = false;
    w.hero.lifeCharges = 0;
    run(w, 0.1);
    go(w, s.x, s.y);
    run(w, 0.1);
    expect(w.hero.lifeCharges).toBe(DATA.scenes.embuscade.flask);
    w.hero.lifeCharges = 0;
    run(w, 0.1);
    expect(w.hero.lifeCharges).toBe(0);
  });
});

describe('tambour', () => {
  it('rend sa meute plus dure, puis la laisse étourdie quand il crève', () => {
    const { w, s, pack } = stage('tambour');
    const drum = pack().find((e) => e.kind === 'tambour')!, at = { x: drum.x, y: drum.y };
    go(w, s.x + 60, s.y);
    run(w, 3);
    const other = pack().find((e) => e !== drum && !e.elite && e.cheered)!;
    expect(other).toBeDefined();
    expect([drum.x, drum.y]).toEqual([at.x, at.y]);
    const lost = (cheered: boolean) => { const e = w.spawn('epouvantail', s.x, s.y); e.def = { ...e.def, armour: 0, life: 1e5 }; e.life = 1e5; if (cheered) e.cheered = 9; w.rng.next(); strike(w, e, 1000); const d = 1e5 - e.life; e.alive = false; return d; };
    expect(lost(true) / lost(false)).toBeLessThan(0.95);
    drum.life = 0.1;
    strike(w, drum, 50);
    expect(drum.alive).toBe(false);
    expect(said(w, 'silence')).toBe(true);
    expect(pack().every((e) => !e.cheered && e.state === 'stagger')).toBe(true);
  });
});

describe('chamaillerie', () => {
  it('s’use toute seule sous les yeux du héros, sans mort, puis se réconcilie', () => {
    const { w, s, pack } = stage('chamaillerie');
    const spot = Array.from({ length: 72 }, (_, i) => ({ x: s.x + Math.cos(i / 5) * (300 + i * 3), y: s.y + Math.sin(i / 5) * (300 + i * 3) })).find((p) => w.zone!.map.clear(s.x, s.y, p.x, p.y) && pack().every((e) => Math.hypot(e.x - p.x, e.y - p.y) > DATA.scenes.chamaillerie.sight + 5))!;
    expect(spot).toBeDefined();
    go(w, spot.x, spot.y);
    const n = pack().length;
    run(w, 90);
    expect(pack()).toHaveLength(n);
    for (const e of pack()) { const k = e.life / e.def.life, floor = e.elite ? DATA.scenes.chamaillerie.elite : DATA.scenes.chamaillerie.floor; expect(k).toBeGreaterThan(floor - 0.06); expect(k).toBeLessThanOrEqual(floor + 0.001); }
    go(w, s.x, s.y);
    w.step(IDLE);
    expect(said(w, 'truce')).toBe(true);
    expect(pack().every((e) => e.state !== 'sleep')).toBe(true);
  });
});

describe('nid', () => {
  it.each(['potager', 'neiges'])('%s : fait sortir des monstres sans butin, en nombre limité, et ne bouge pas', (region) => {
    const { w, s, pack } = stage('nid', 6, region);
    const nest = pack().find((e) => e.def.rooted)!, at = { x: nest.x, y: nest.y }, atk = nest.def.attack;
    if (atk.kind !== 'summon') throw new Error('un nid fait naître des monstres');
    go(w, s.x + 70, s.y);
    let most = 0;
    for (let i = 0; i < 60; i++) { run(w, 1); const kids = pack().filter((e) => e.mother === nest.id); most = Math.max(most, kids.length); for (const k of kids) { expect(k.def.loot).toBe(0); if (i % 4 === 0) k.alive = false; } }
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(atk.limit);
    expect(nest.brood).toBeLessThanOrEqual(atk.total);
    expect([nest.x, nest.y]).toEqual([at.x, at.y]);
  });
});

describe('barrage', () => {
  const centre = (w: World, s: Scene) => { const r = w.zone!.rooms[s.room]!; return { x: (r.gx + 0.5) * w.zone!.roomSize, y: (r.gy + 0.5) * w.zone!.roomSize }; };
  it('ferme les portes, envoie une seconde vague, puis rouvre', () => {
    const { w, s, pack } = stage('barrage');
    const c = centre(w, s), shut = () => s.doors!.every((d) => w.zone!.map.isSolid(d.tx, d.ty));
    go(w, w.zone!.start.x, w.zone!.start.y);
    run(w, 1);
    expect(shut()).toBe(false);
    const more = s.later!.length;
    go(w, c.x, c.y);
    w.step(IDLE);
    expect([shut(), s.shut]).toEqual([true, true]);
    for (const e of pack()) e.alive = false;
    run(w, DATA.scenes.barrage.rest + 0.1);
    expect(pack()).toHaveLength(more);
    expect(pack().every((e) => e.state === 'recover' && Math.hypot(e.x - w.hero.x, e.y - w.hero.y) > 100)).toBe(true);
    for (const e of pack()) e.alive = false;
    run(w, DATA.scenes.barrage.rest + 0.1);
    expect([shut(), s.state]).toEqual([false, 'over']);
    expect(said(w, 'open')).toBe(true);
  });
  it('rouvre si un monstre de la meute se retrouve dehors, sinon on resterait enfermé', () => {
    const { w, s, pack } = stage('barrage');
    const c = { ...centre(w, s) };
    w.collide(c, 20);
    go(w, c.x, c.y);
    w.step(IDLE);
    expect(s.shut).toBe(true);
    const e = pack()[0]!, r = w.zone!.rooms[s.room]!, door = s.doors![0]!, size = w.zone!.roomSize;
    const u = (door.tx + 0.5) * 62 - r.gx * size, v = (door.ty + 0.5) * 62 - r.gy * size;
    Object.assign(e, { x: (door.tx + 0.5) * 62 + (u < 70 ? -70 : u > size - 70 ? 70 : 0), y: (door.ty + 0.5) * 62 + (v < 70 ? -70 : v > size - 70 ? 70 : 0) });
    run(w, 0.1);
    expect([s.shut, w.zone!.map.isSolid(door.tx, door.ty)]).toEqual([false, false]);
  });
  it('rouvre après une chute du héros, et recommence sans rien perdre', () => {
    const { w, s, pack } = stage('barrage');
    const c = { ...centre(w, s) };
    // Certaines salles ont un bassin en leur milieu.
    w.collide(c, 20);
    go(w, c.x, c.y);
    w.step(IDLE);
    const n = pack().length;
    w.hero.dead = true;
    w.respawn();
    expect([s.shut, s.state, pack().length]).toEqual([false, 'idle', n]);
    w.zone!.map.flowTo(w.hero.x, w.hero.y);
    expect(w.zone!.map.reachable(c.x, c.y)).toBe(true);
    go(w, c.x, c.y);
    w.step(IDLE);
    expect(s.shut).toBe(true);
  });
  it('ne ferme jamais le chemin d’une course ou d’un chariot', () => {
    for (const z of zones(10)) {
      const s = z.scenes?.find((q) => q.kind === 'barrage');
      if (!s) continue;
      const r = z.rooms[s.room]!, here = (p: { x: number; y: number }) => Math.floor(p.x / z.roomSize) === r.gx && Math.floor(p.y / z.roomSize) === r.gy;
      expect([...(z.race ?? []), ...(z.cart ?? [])].some(here)).toBe(false);
    }
  });
});

it('même graine, mêmes situations', () => {
  const rng = new Rng(4);
  for (let i = 0; i < 10; i++) { const seed = rng.int(0, 1e6); expect(JSON.stringify(generateZone(DATA, 'neiges', seed, 9).scenes)).toBe(JSON.stringify(generateZone(DATA, 'neiges', seed, 9).scenes)); }
});
