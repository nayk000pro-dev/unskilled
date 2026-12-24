import * as exact from './exact';
import type { GameData } from '../data';
import type { Cost } from '../data/schemas';
import { TILE } from './map';
import type { Rng } from './rng';
import type { Commands, Enemy } from './types';
import { bury, courtAt, depart, dig, diggable, kickoff, listen, swing } from './shore';
import { light, line, trackFrom } from './winter';
import { choose, type Ware, wareNear } from './secrets';
import type { World } from './world';
import type { Zone } from './zone';

export type Wager = 'horde' | 'duel' | 'verre' | 'epluchures';
/** Ce qu'un appui maintenu déclenche. `held` : temps d'appui, `swallow` : l'appui qui vient de servir ne doit pas aussi frapper. */
export interface Stand { x: number; y: number; state: 'open' | 'running' | 'won' | 'lost'; held: number; armed: boolean; swallow: boolean }
/** Autel à pari d'une zone. `t` : pause avant la prochaine vague. */
export interface Altar extends Stand { wager: Wager; wave: number; t: number; tries: number }
export interface Prize { items: number; rare: number; gem: number; materials: Cost }
/** Navet cousu d'or : temps avant sa disparition, souffle, sommes déjà lâchées, case visée. */
export interface Treasure { left: number; breath: number; spilled: number; to: { x: number; y: number } | null }

/** Meute des monstres appelés par un pari : ni butin, ni retour après une mort. */
export const WAGERED = -3;
export const TREASURE = 'navet_dor';

type EventKind = 'altar' | 'golden' | 'treasure' | 'ball' | 'camp' | 'race' | 'cart' | 'volley' | 'hunt';

/** Place les événements d'une zone finie. Le hasard est à part : le reste de la zone ne change pas. */
export function placeEvents(data: GameData, zone: Zone, rng: Rng, level: number): void {
  const def = data.events;
  if (level < def.from) return;
  // Certaines régions ont leurs propres événements.
  const weights: Partial<Record<EventKind, number>> = def.regions[zone.id] ?? def.kinds;
  const kinds = (Object.keys(weights) as EventKind[]).map((id) => ({ id, weight: weights[id]! }));
  const first = rng.weighted(kinds);
  const chosen = [first];
  if (level >= def.second.from && rng.next() < def.second.chance) chosen.push(rng.weighted(kinds.filter((k) => k !== first)));
  const rooms = zone.rooms.filter((r) => r.kind === 'normal');
  const roomOf = (p: { x: number; y: number }) => rooms.find((r) => r.gx === Math.floor(p.x / zone.roomSize) && r.gy === Math.floor(p.y / zone.roomSize));
  const taken: { x: number; y: number }[] = [];
  for (const { id } of chosen) {
    if (id === 'golden') {
      const packs = [...new Set(zone.spawns.filter((s) => roomOf(s)).map((s) => s.pack))];
      if (packs.length === 0) continue;
      zone.golden = rng.pick(packs);
      const leader = zone.spawns.find((s) => s.pack === zone.golden)!;
      const pool = Object.keys(data.elites.modifiers).filter((m) => (data.elites.modifiers[m]!.level ?? 1) <= level);
      const mods = [...(leader.elite ?? [])];
      while (mods.length < (level >= def.golden.pairFrom || zone.risk ? 2 : 1)) mods.push(rng.pick(pool.filter((m) => !mods.includes(m))));
      leader.elite = mods;
      continue;
    }
    // Un endroit dégagé, à l'écart des meutes et des rochers.
    const spots: { x: number; y: number }[] = [];
    for (const r of rooms) {
      if (taken.some((p) => roomOf(p) === r)) continue;
      for (let y = (r.gy * zone.roomSize) + TILE * 2.5; y < (r.gy + 1) * zone.roomSize - TILE * 2; y += TILE) {
        for (let x = (r.gx * zone.roomSize) + TILE * 2.5; x < (r.gx + 1) * zone.roomSize - TILE * 2; x += TILE) {
          let open = true;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) open &&= !zone.map.solidAt(x + i * TILE, y + j * TILE);
          if (open && zone.obstacles.every((o) => exact.hypot(o.x - x, o.y - y) > o.r + 80) && zone.spawns.every((s) => exact.hypot(s.x - x, s.y - y) > 110)) spots.push({ x, y });
        }
      }
    }
    if (spots.length === 0) continue;
    if (id === 'race') {
      // Départ et arrivée : assez loin l'un de l'autre pour une vraie course.
      for (let t = 0; t < 12 && !zone.race; t++) zone.race = trackFrom(zone, rng.pick(spots), def.winter.race.near, def.winter.race.far) ?? undefined;
      if (zone.race) taken.push(zone.race[0]!);
      continue;
    }
    // Le chariot part d'ici vers une autre salle ; sans la place d'un terrain ou de trois cachettes, c'est lui qui vient.
    const { cart, volley, hunt } = def.summer;
    if (id === 'volley') {
      const court = courtAt(zone, rooms, rng, volley.length, volley.width);
      if (court) { zone.volley = court; taken.push(court); continue; }
    }
    if (id === 'hunt') {
      const from = rng.pick(spots), holes = bury(zone, from, rng, hunt.near, hunt.far, 3);
      if (holes) { zone.hunt = [from, ...holes]; taken.push(from); continue; }
    }
    if (id === 'cart' || id === 'volley' || id === 'hunt') {
      if (zone.cart) continue;
      for (let t = 0; t < 12 && !zone.cart; t++) zone.cart = trackFrom(zone, rng.pick(spots), cart.near, cart.far) ?? undefined;
      if (zone.cart) taken.push(zone.cart[0]!);
      continue;
    }
    // La boule géante attend près d'une meute à écraser.
    const crowded = id === 'ball' ? spots.filter((p) => zone.spawns.some((s) => exact.hypot(s.x - p.x, s.y - p.y) < 420 && zone.map.clear(p.x, p.y, s.x, s.y, 30))) : [];
    // Le feu, lui, veut de la place tout autour.
    const wide = id === 'camp' ? spots.filter((p) => Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).every((a) => zone.map.clear(p.x, p.y, p.x + exact.cos(a) * 200, p.y + exact.sin(a) * 200))) : [];
    const best = crowded.length > 0 ? crowded : wide;
    const spot = rng.pick(best.length > 0 ? best : spots);
    if (id === 'treasure') { zone.treasure = spot; continue; }
    taken.push(spot);
    if (id === 'ball' || id === 'camp') { zone[id] = spot; continue; }
    const wagers = (Object.keys(def.altar.wagers) as Wager[]).map((w) => ({ id: w, ...def.altar.wagers[w] as { weight: number; from?: number } })).filter((w) => (w.from ?? 1) <= level);
    zone.altar = { ...spot, wager: rng.weighted(wagers).id };
  }
}

export const wakeAltar = (at: { x: number; y: number; wager: Wager }): Altar => ({ ...at, state: 'open', held: 0, armed: false, swallow: false, wave: 0, t: 0, tries: 0 });

/** Autel, feu de camp, ligne de départ, chariot, terrain, détecteur et cachettes : tout ce qui s'accepte d'un appui maintenu. */
export const stands = (w: World): Stand[] => [w.altar, w.camp, w.race, w.cart, w.match, w.hunt, wareNear(w), ...diggable(w)].filter((s) => s !== null);

/** Ce que l'autel répond à un héros proche. */
export function altarMood(w: World, a: Stand | null = w.altar): 'far' | 'busy' | 'poor' | 'ready' {
  const def = w.data.events.altar, h = w.hero;
  if (!a || a.state !== 'open' || h.dead || exact.hypot(a.x - h.x, a.y - h.y) > def.reach) return 'far';
  const size = w.zone!.roomSize, cell = (v: number) => Math.floor(v / size);
  // Les monstres de sa salle, et ceux qui poursuivent le héros. Une meute endormie derrière la haie ne gêne pas.
  if (w.enemies.some((e) => e.alive && !e.treasure && (e.state === 'sleep' ? cell(e.x) === cell(a.x) && cell(e.y) === cell(a.y) : exact.hypot(e.x - a.x, e.y - a.y) < def.calm))) return 'busy';
  return a === w.altar && w.altar.wager === 'epluchures' && !affordable(w, def.wagers.epluchures.price) ? 'poor' : 'ready';
}

const affordable = (w: World, cost: Cost) => Object.entries(cost).every(([m, n]) => w.character.materials[m as keyof Cost]! >= n);

/** Un appui maintenu accepte le pari. L'appui hérité d'un combat ne compte pas. Rend la commande sans l'attaque détournée. */
export function offer(w: World, cmd: Commands, dt: number): Commands {
  for (const s of stands(w)) cmd = hold(w, s, cmd, dt);
  swing(w, cmd);
  return cmd;
}

function hold(w: World, a: Stand, cmd: Commands, dt: number): Commands {
  if (a.swallow && cmd.attack) return { ...cmd, attack: false };
  a.swallow = false;
  if (a.state !== 'open') return cmd;
  if (altarMood(w, a) !== 'ready') { a.armed = false; a.held = 0; return cmd; }
  if (!cmd.attack) { a.armed = true; a.held = 0; return cmd; }
  if (!a.armed) return cmd;
  a.held += dt;
  if (a.held >= w.data.events.altar.hold) {
    a.held = 0; a.armed = false; a.swallow = true;
    if (a === w.camp) light(w, w.camp);
    else if (a === w.race) line(w, w.race);
    else if (a === w.cart) depart(w, w.cart);
    else if (a === w.match) kickoff(w, w.match);
    else if (a === w.hunt) listen(w, w.hunt);
    else if (w.hideout?.wares.includes(a as Ware)) choose(w, a as Ware);
    else if (a === w.altar) accept(w, w.altar);
    else dig(w, a);
  }
  return { ...cmd, attack: false };
}

function accept(w: World, a: Altar): void {
  const def = w.data.events.altar.wagers;
  const say = (what: 'taken' | 'wave' | 'won' | 'lost' | 'nothing') => w.events.push({ type: 'altar', what, x: a.x, y: a.y });
  if (a.wager === 'epluchures') {
    const g = def.epluchures;
    for (const [m, n] of Object.entries(g.price)) w.character.materials[m as keyof Cost]! -= n;
    a.tries++;
    if (a.tries >= g.tries) a.state = 'won';
    if (w.lootRng.next() < g.nothing) { say('nothing'); return; }
    const roll = w.lootRng.next();
    w.drop(w.loot(roll < g.unique ? 'unique' : roll < g.unique + g.set ? 'set' : 'rare'), a.x, a.y);
    say('won');
    return;
  }
  a.state = 'running';
  say('taken');
  if (a.wager === 'verre') { w.pact = true; return; }
  if (a.wager === 'duel') { w.hero.lifeCharges = w.hero.manaCharges = 0; a.t = 0.8; return; }
  a.t = 0.6;
}

/** Fait naître les monstres d'un pari autour de l'autel, jamais sur le héros. */
export function call(w: World, a: { x: number; y: number }, kinds: readonly string[], elite: number): void {
  const h = w.hero, mods = Object.keys(w.data.elites.modifiers).filter((m) => (w.data.elites.modifiers[m]!.level ?? 1) <= w.level);
  kinds.forEach((kind, i) => {
    let x = a.x, y = a.y;
    for (let t = 0; t < 60; t++) {
      const angle = w.rng.range(0, Math.PI * 2), d = w.rng.range(130, 300);
      x = a.x + exact.cos(angle) * d; y = a.y + exact.sin(angle) * d;
      if (w.zone!.map.clear(a.x, a.y, x, y, 24) && exact.hypot(x - h.x, y - h.y) > 170) break;
      x = a.x; y = a.y;
    }
    const chosen: string[] = [];
    while (i === 0 && chosen.length < elite) chosen.push(w.rng.pick(mods.filter((m) => !chosen.includes(m))));
    const e = w.spawn(kind, x, y, chosen.length > 0 ? chosen : null);
    e.pack = WAGERED;
    // Le temps de le voir sortir de terre.
    e.cooldown = Math.max(e.cooldown, 0.9);
    w.events.push({ type: 'slam', x, y, radius: 34 });
  });
}

/** Récompense d'un événement réussi, posée sur place. */
export function prize(w: World, at: { x: number; y: number }, p: Prize): void {
  for (let i = p.rare; i > 0; i--) w.drop(w.loot('rare'), at.x, at.y);
  for (let i = p.items; i > 0; i--) w.dropRandom(at.x, at.y, 0.35, 0.14, 0.03);
  w.character.gain(p.materials);
  w.events.push({ type: 'materials', found: p.materials });
  if (w.lootRng.next() < p.gem) w.addGem(at.x, at.y);
}

export function stepAltar(w: World, dt: number): void {
  const a = w.altar;
  if (!a || a.state !== 'running' || a.wager === 'verre' || a.wager === 'epluchures') return;
  if (w.enemies.some((e) => e.alive && e.pack === WAGERED)) return;
  a.t -= dt;
  const def = w.data.events.altar.wagers, zone = w.data.zones[w.zone!.id]!;
  const waves = a.wager === 'horde' ? def.horde.waves : 1;
  if (a.wave >= waves) {
    a.state = 'won';
    const p = def[a.wager];
    if (a.wager === 'horde') for (let i = def.horde.rare; i > 0; i--) w.drop(w.loot('rare'), a.x, a.y);
    else {
      const roll = w.lootRng.next();
      w.drop(w.loot(roll < def.duel.unique ? 'unique' : roll < def.duel.unique + def.duel.set ? 'set' : 'rare'), a.x, a.y);
    }
    for (let i = p.items; i > 0; i--) w.dropRandom(a.x, a.y, 0.35, 0.14, 0.03);
    w.character.gain(p.materials);
    w.events.push({ type: 'materials', found: p.materials }, { type: 'altar', what: 'won', x: a.x, y: a.y });
    if (w.lootRng.next() < p.gem) w.addGem(a.x, a.y);
    return;
  }
  if (a.t > 0) return;
  a.wave++;
  a.t = def.horde.rest;
  if (a.wager === 'horde') {
    const pack = w.rng.weighted(zone.packs.filter((p) => (p.level ?? 1) <= w.level)).monsters;
    // Le meneur de la dernière vague est une élite.
    call(w, a, pack, a.wave === waves ? 1 : 0);
  } else {
    const strong = zone.guards.filter((k) => w.data.monsters[k]!.attack.kind !== 'heal');
    call(w, a, [strong[0]!], w.level >= w.data.events.golden.pairFrom ? 2 : 1);
  }
  w.events.push({ type: 'altar', what: 'wave', x: a.x, y: a.y });
}

/** Une mort perd le pari en cours. */
export function forfeit(w: World): void {
  w.pact = false;
  if (w.altar?.state !== 'running') return;
  w.altar.state = 'lost';
  w.events.push({ type: 'altar', what: 'lost', x: w.altar.x, y: w.altar.y });
}

// --- Navet cousu d'or ------------------------------------------------------------------------

export const hoard = (w: World): Treasure => ({ left: w.data.events.treasure.seconds, breath: w.data.events.treasure.run, spilled: 0, to: null });

/** Il s'enfuit par le chemin qui l'éloigne le plus, reprend son souffle de temps en temps, et finit par creuser son trou. */
export function stepTreasure(w: World, e: Enemy, dt: number): void {
  const t = e.treasure!, def = w.data.events.treasure, h = w.hero, map = w.zone?.map;
  t.left -= dt;
  spill(w, e);
  if (t.left <= 0) {
    e.alive = false;
    w.events.push({ type: 'treasure', what: 'gone', x: e.x, y: e.y });
    return;
  }
  t.breath -= dt;
  if (t.breath < -def.breath) t.breath = def.run;
  if (e.state === 'stagger') { e.t -= dt; if (e.t <= 0) e.state = 'approach'; return; }
  if (t.breath < 0) return;
  if (t.to && exact.hypot(t.to.x - e.x, t.to.y - e.y) < 8) t.to = null;
  if (!t.to || (map && map.distanceAt(t.to.x, t.to.y) < map.distanceAt(e.x, e.y))) t.to = map ? map.away(e.x, e.y, h) : { x: e.x * 2 - h.x, y: e.y * 2 - h.y };
  if (!t.to) return;
  const dx = t.to.x - e.x, dy = t.to.y - e.y, d = exact.hypot(dx, dy) || 1, go = Math.min(d, e.def.speed * w.grip(e) * dt);
  e.x += (dx / d) * go; e.y += (dy / d) * go;
}

/** Il sème son or à mesure qu'on le frappe. */
export function spill(w: World, e: Enemy): void {
  const t = e.treasure!, def = w.data.events.treasure;
  const due = Math.min(def.spills, Math.floor((1 - Math.max(0, e.life) / e.def.life) * def.spills));
  while (t.spilled < due) {
    t.spilled++;
    w.character.gain(def.spill);
    if (w.lootRng.next() < def.spillItem) w.dropRandom(e.x, e.y, 0.2, 0.03, 0.01);
    w.events.push({ type: 'materials', found: def.spill }, { type: 'treasure', what: 'spill', x: e.x, y: e.y });
  }
}

export function burstTreasure(w: World, e: Enemy): void {
  const def = w.data.events.treasure;
  e.life = 0;
  spill(w, e);
  w.drop(w.loot('rare'), e.x, e.y);
  for (let i = def.items; i > 0; i--) w.dropRandom(e.x, e.y, 0.35, 0.1, 0.03);
  w.addSeeds(def.seeds);
  w.addGem(e.x, e.y);
  w.events.push({ type: 'treasure', what: 'caught', x: e.x, y: e.y });
}
