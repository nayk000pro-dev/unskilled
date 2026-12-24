import * as exact from './exact';
import type { GameData } from '../data';
import { call, prize, type Stand, TREASURE } from './events';
import type { Item } from './items';
import { TILE } from './map';
import type { Rng } from './rng';
import type { World } from './world';
import type { Zone } from './zone';

/**
 * Secrets des zones.
 * Une salle se cache derrière une haie fendue, qu'il faut frapper : trésor, source, cachette du navet cousu d'or, goûter de monstres, vitrine, bibliothèque ou piñata.
 * Une énigme attend dans une salle ordinaire : carillon à rejouer ou nain de jardin qui n'en est pas un, et dans une seule région, jeu des pots (Potager), lanternes (Neiges) ou paires de seaux (Plage).
 */
export type HideoutKind = 'tresor' | 'source' | 'magot' | 'gouter' | 'vitrine' | 'bibliotheque' | 'pinata';
export type RiddleKind = 'carillon' | 'intrus' | 'bonneteau' | 'lanternes' | 'paires';
interface Point { x: number; y: number }
export interface HideoutPlan extends Point {
  kind: HideoutKind;
  /** Case de la grille qui l'accueille. */
  gx: number; gy: number;
  /** Case fendue, au bord de la salle voisine, et son centre. */
  door: Point & { tx: number; ty: number };
  /** Cases à creuser quand la haie cède. */
  cells: { tx: number; ty: number }[];
}
export interface RiddlePlan extends Point { kind: RiddleKind; room: number; spots: Point[]; /** Intrus : lequel est vivant. Pots : lequel cache le navet. */ odd: number; /** Lanternes : 1 si allumée. Seaux : ce qui est dessous. */ code?: number[] }
/** Objet exposé dans la vitrine : on n'en prend qu'un. */
export interface Ware extends Stand { item: Item }
export interface SecretsPlan { hideout?: HideoutPlan; riddle?: RiddlePlan }

export interface Hideout extends HideoutPlan {
  /** Coups reçus par la haie, puis passage ouvert. */
  hits: number; open: boolean;
  /** Récompense prise. Goûter : `spoiled` si le héros a frappé un invité. */
  taken: boolean; spoiled: boolean;
  /** Temps passé à table, ou temps restant contre la piñata. */
  t: number;
  /** Coups donnés à la piñata. */
  whacks: number; lock: number;
  wares: Ware[];
}
export interface Riddle extends RiddlePlan {
  state: 'idle' | 'play' | 'listen' | 'won' | 'lost';
  /** Mélodie en cours, note attendue ou jouée, manche. */
  melody: number[]; at: number; round: number;
  t: number;
  /** Lueur de chaque cloche, de 1 à 0. */
  glow: number[];
  /** Nains déjà cassés. */
  broken: boolean[];
  lock: number;
  /** Dernier endroit frappé, et le temps pendant lequel un coup de plus au même endroit ne compte pas. */
  last: number; again: number;
  /** Lanternes allumées, 1 ou 0. */
  lit: number[];
  /** Pots : la place de chacun, l'échange en cours, celui qu'on vient de soulever. `show` : temps où l'on voit dessous. */
  pots: number[]; swap: { a: number; b: number; t: number; time: number } | null; lifted: number; show: number;
  /** Seaux retournés, et ratés. */
  up: boolean[]; paired: boolean[]; misses: number;
}

const far = (a: Point, b: Point) => exact.hypot(a.x - b.x, a.y - b.y);
const DIRS = [[-1, 0], [0, -1], [1, 0], [0, 1]] as const;
/** Repères des coups déjà comptés, à côté des identifiants des monstres. */
const HEDGE = -100, SPOT = -101, PINATA = -102;

// --- Placement ---------------------------------------------------------------------------------

export function placeSecrets(data: GameData, zone: Zone, rng: Rng, level: number): void {
  const def = data.secrets, plan: SecretsPlan = {};
  if (rng.next() < def.rooms) { const h = dig(data, zone, rng, level); if (h) plan.hideout = h; }
  if (rng.next() < def.riddles.chance) { const r = puzzle(data, zone, rng, level); if (r) plan.riddle = r; }
  if (plan.hideout || plan.riddle) zone.secrets = plan;
}

/** Une case vide de la grille, contre une salle : on y creuse une petite pièce, reliée par un passage d'une case. */
function dig(data: GameData, zone: Zone, rng: Rng, level: number): HideoutPlan | null {
  const { size, kinds } = data.secrets, map = zone.map, n = zone.roomSize / TILE, half = (size - 1) / 2, lattice = map.width / n;
  zone.map.flowTo(zone.start.x, zone.start.y);
  const doors: HideoutPlan['door'][] = [], homes: { gx: number; gy: number; dx: number; dy: number }[] = [];
  for (const r of zone.rooms) {
    if (r.kind === 'exit') continue;
    for (const [dx, dy] of DIRS) {
      const gx = r.gx + dx, gy = r.gy + dy;
      if (gx < 0 || gy < 0 || gx >= lattice || gy >= lattice || zone.rooms.some((o) => o.gx === gx && o.gy === gy)) continue;
      for (let k = half + 1; k < n - half - 1; k++) {
        const tx = r.gx * n + (dx ? (dx > 0 ? n - 1 : 0) : k), ty = r.gy * n + (dy ? (dy > 0 ? n - 1 : 0) : k);
        // Il faut du sol libre devant, sur trois cases de large, pour voir la fente et la frapper.
        const open = [-1, 0, 1].every((s) => [1, 2].every((q) => !map.isSolid(tx - dx * q + (dx ? 0 : s), ty - dy * q + (dy ? 0 : s))));
        const at = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
        if (!open || !map.reachable(at.x - dx * TILE, at.y - dy * TILE) || zone.obstacles.some((o) => far(o, at) < 100)) continue;
        doors.push({ ...at, tx, ty });
        homes.push({ gx, gy, dx, dy });
      }
    }
  }
  if (doors.length === 0) return null;
  // Les fentes face au joueur se voient mieux : on les préfère.
  const facing = homes.map((h, i) => (h.dx + h.dy < 0 ? i : -1)).filter((i) => i >= 0);
  const i = facing.length > 0 && rng.next() < 0.75 ? rng.pick(facing) : rng.int(0, doors.length - 1), door = doors[i]!, { gx, gy, dx, dy } = homes[i]!;
  const cells = [{ tx: door.tx, ty: door.ty }, { tx: door.tx + dx, ty: door.ty + dy }], deep = 2 + half, cx = door.tx + dx * deep, cy = door.ty + dy * deep;
  // Coins arrondis.
  for (let b = -half; b <= half; b++) for (let a = -half; a <= half; a++) if (Math.abs(a) + Math.abs(b) < half * 2) cells.push({ tx: cx + a, ty: cy + b });
  const pool = (Object.keys(kinds) as HideoutKind[]).filter((k) => kinds[k].from <= level).map((kind) => ({ kind, weight: kinds[kind].weight }));
  return { kind: rng.weighted(pool).kind, gx, gy, door, cells, x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE };
}

/** Une énigme veut une salle sans événement ni piège, et des places visibles du centre. */
function puzzle(data: GameData, zone: Zone, rng: Rng, level: number): RiddlePlan | null {
  const def = data.secrets.riddles, cell = (v: number) => Math.floor(v / zone.roomSize);
  const events = [zone.altar, zone.ball, zone.camp, zone.volley, zone.treasure, ...(zone.race ?? []), ...(zone.cart ?? []), ...(zone.hunt ?? [])].filter((p) => !!p);
  const rooms = zone.rooms.map((r, i) => ({ r, i })).filter(({ r, i }) => r.kind === 'normal' && !zone.gadgets?.some((g) => g.room === i) && !events.some((p) => cell(p.x) === r.gx && cell(p.y) === r.gy));
  const kinds = (['carillon', 'intrus', 'bonneteau', 'lanternes', 'paires'] as const).filter((k) => { const d = def[k]; return d.from <= level && (!('region' in d) || d.region === zone.id); }), props: Point[] = [...zone.obstacles, ...(zone.heaps ?? []), ...(zone.shade ?? []), ...(zone.scenes ?? [])];
  if (rooms.length === 0) return null;
  zone.map.flowTo(zone.start.x, zone.start.y);
  // L'énigme de la région sort une fois sur deux.
  const kind = rng.weighted(kinds.map((k) => ({ k, weight: 'region' in def[k] ? 2 : 1 }))).k, count = { carillon: 4, intrus: def.intrus.count, bonneteau: 3, lanternes: def.lanternes.count, paires: 6 }[kind], gap = def[kind].gap, wide = kind === 'paires' ? 3 : count;
  for (let t = 0; t < 300; t++) {
    const { r, i } = rng.pick(rooms), c = { x: (r.gx + rng.range(0.24, 0.76)) * zone.roomSize, y: (r.gy + rng.range(0.24, 0.76)) * zone.roomSize };
    // Carillon : une cloche de chaque côté. Seaux : deux rangs de trois. Les autres : en rang, face au joueur.
    const deep = (k: number) => (kind === 'paires' ? (Math.floor(k / wide) - 0.5) * gap * Math.SQRT1_2 : 0);
    const spots = Array.from({ length: count }, (_, k) => (kind === 'carillon'
      ? { x: c.x + exact.cos((k * Math.PI) / 2) * gap, y: c.y + exact.sin((k * Math.PI) / 2) * gap }
      : { x: c.x + ((k % wide) - (wide - 1) / 2) * gap * Math.SQRT1_2 + deep(k), y: c.y - ((k % wide) - (wide - 1) / 2) * gap * Math.SQRT1_2 + deep(k) }));
    // Une haie devant une cloche ou un nain le cacherait.
    const veiled = (s: Point) => [[1, 0], [0, 1], [1, 1], [-0.5, 1], [1, -0.5]].some(([a, b]) => zone.map.tallAt(s.x + a! * TILE, s.y + b! * TILE));
    if (!zone.map.reachable(c.x, c.y) || props.some((o) => far(o, c) < 80) || spots.some((s) => veiled(s) || (zone.shade ?? []).some((o) => far(o, s) < 140) || !zone.map.clear(c.x, c.y, s.x, s.y, 30) || cell(s.x) !== r.gx || cell(s.y) !== r.gy || props.some((o) => far(o, s) < 75))) continue;
    const code = kind === 'lanternes' ? darken(rng, count) : kind === 'paires' ? shuffle(rng, [0, 0, 1, 1, 2, 2]) : undefined;
    return { kind, room: i, ...c, spots, odd: rng.int(0, count - 1), ...(code && { code }) };
  }
  return null;
}

function shuffle(rng: Rng, list: number[]): number[] {
  for (let i = list.length - 1; i > 0; i--) { const j = rng.int(0, i); [list[i], list[j]] = [list[j]!, list[i]!]; }
  return list;
}

/** Une lanterne frappée change d'état, avec ses voisines. */
export const flip = (lit: number[], i: number): number[] => lit.map((v, k) => (Math.abs(k - i) <= 1 ? 1 - v : v));

/** On part de lanternes toutes allumées et on en frappe deux ou trois : il y a donc toujours une solution. */
function darken(rng: Rng, count: number): number[] {
  for (;;) {
    const lit = shuffle(rng, Array.from({ length: count }, (_, i) => i)).slice(0, rng.int(2, 3)).reduce(flip, Array.from({ length: count }, () => 1));
    if (lit.filter((v) => v === 0).length >= 2) return lit;
  }
}

// --- En jeu ------------------------------------------------------------------------------------

export const wakeHideout = (p: HideoutPlan): Hideout => ({ ...p, hits: 0, open: false, taken: false, spoiled: false, t: 0, whacks: 0, lock: 0, wares: [] });
export const wakeRiddle = (p: RiddlePlan): Riddle => ({ ...p, state: 'idle', melody: [], at: 0, round: 0, t: 0, glow: p.spots.map(() => 0), broken: p.spots.map(() => false), lock: 0, last: -1, again: 0, lit: p.kind === 'lanternes' ? [...p.code!] : [], pots: p.spots.map((_, i) => i), swap: null, lifted: -1, show: 0, up: p.spots.map(() => false), paired: p.spots.map(() => false), misses: 0 });

/** Secrets de la zone : trouvés, et en tout. */
export function tally(w: World): { found: number; total: number } {
  return { found: (w.hideout?.open ? 1 : 0) + (w.riddle?.state === 'won' ? 1 : 0), total: (w.hideout ? 1 : 0) + (w.riddle ? 1 : 0) };
}

/** Personne ne poursuit le héros, et la salle de l'énigme est vide. */
export function quiet(w: World, r: Riddle): boolean {
  const size = w.zone!.roomSize, cell = (v: number) => Math.floor(v / size);
  return !w.enemies.some((e) => e.alive && !e.treasure && (e.state === 'sleep' ? cell(e.x) === cell(r.x) && cell(e.y) === cell(r.y) : far(e, r) < w.data.events.altar.calm));
}

/** Un coup du héros peut fendre la haie, sonner une cloche ou casser un nain. */
export function tap(w: World, x: number, y: number, range: number, seen: Set<number>, angle = 0, half = Math.PI): void {
  const within = (p: Point, r: number) => {
    const d = far(p, { x, y }), turn = exact.atan2(p.y - y, p.x - x) - angle;
    return d <= range + r && (half >= Math.PI || d <= r || Math.abs(exact.atan2(exact.sin(turn), exact.cos(turn))) <= half + 0.2);
  };
  const h = w.hideout, r = w.riddle;
  if (h && !h.open && !seen.has(HEDGE) && within(h.door, 36)) { seen.add(HEDGE); knockHedge(w, h); }
  if (h && h.open && h.kind === 'pinata' && !h.taken && h.lock <= 0 && !seen.has(PINATA) && within(h, 34)) { seen.add(PINATA); whack(w, h); }
  // Seule l'attaque de base compte : un grand coup de zone sonnerait toutes les cloches.
  if (!r || r.lock > 0 || r.state === 'won' || r.state === 'lost' || w.source !== w.character.loadout[0]) return;
  const near = r.spots.map((s, i) => ({ s, i })).filter(({ s, i }) => !r.broken[i] && within(s, 24) && w.zone!.map.sees(x, y, s.x, s.y)).sort((a, b) => far(a.s, w.hero) - far(b.s, w.hero))[0];
  if (!near || seen.has(SPOT)) return;
  if (!quiet(w, r)) {
    // Hors combat, on dit pourquoi rien ne se passe.
    if (w.enemies.some((e) => e.alive && e.state !== 'sleep')) return;
    r.lock = 1.5;
    w.events.push({ type: 'secret', what: 'busy', x: near.s.x, y: near.s.y });
    return;
  }
  seen.add(SPOT);
  r.lock = 0.28;
  // Un coup de trop, ou un tir déjà parti, ne doit pas défaire ce qu'on vient de faire.
  const twice = near.i === r.last && r.again > 0;
  if (twice) return;
  r.last = near.i; r.again = 0.8;
  ({ carillon: ring, intrus: unmask, bonneteau: guess, lanternes: toggle, paires: peek })[r.kind](w, r, near.i);
}

export function knockHedge(w: World, h: Hideout): void {
  if (h.open) return;
  h.hits++;
  if (h.hits < w.data.secrets.hits) { w.events.push({ type: 'secret', what: 'crack', x: h.door.x, y: h.door.y }); return; }
  h.open = true;
  for (const c of h.cells) w.zone!.map.set(c.tx, c.ty, false);
  w.zone!.map.refresh();
  w.events.push({ type: 'secret', what: 'open', x: h.door.x, y: h.door.y });
  if (h.kind === 'magot') w.spawn(TREASURE, h.x, h.y).state = 'sleep';
  if (h.kind === 'gouter') seat(w, h);
  if (h.kind === 'vitrine') display(w, h);
}

/** Les invités : des monstres du coin, autour de la table. Ils ne se lèvent que si on les frappe. */
function seat(w: World, h: Hideout): void {
  const zone = w.data.zones[w.zone!.id]!, ok = (k: string) => { const m = w.data.monsters[k]!; return !m.rooted && m.attack.kind !== 'heal' && m.attack.kind !== 'cheer' && m.attack.kind !== 'summon'; };
  const kinds = [...new Set(zone.packs.filter((p) => (p.level ?? 1) <= w.level).flatMap((p) => p.monsters))].filter(ok), n = w.data.secrets.kinds.gouter.guests;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2, e = w.spawn(kinds[(i + w.rng.int(0, 1)) % kinds.length]!, h.x + exact.cos(a) * 84, h.y + exact.sin(a) * 84);
    e.state = 'sleep'; e.guest = true; e.pack = TABLE; e.angle = a + Math.PI;
  }
}
/** Meute des invités du goûter. */
export const TABLE = -7;

/** On a frappé un invité : toute la table se lève. */
export function spoil(w: World): void {
  const h = w.hideout;
  for (const e of w.enemies) delete e.guest;
  if (!h || h.spoiled) return;
  h.spoiled = true;
  w.events.push({ type: 'secret', what: h.taken ? 'rude' : 'spoiled', x: h.x, y: h.y });
}

/** Trois objets en rang au fond de la salle, face au joueur. */
function display(w: World, h: Hideout): void {
  const def = w.data.secrets.kinds.vitrine, d = far(h, h.door), bx = h.x + ((h.x - h.door.x) / d) * 40, by = h.y + ((h.y - h.door.y) / d) * 40;
  const star = w.lootRng.int(0, 2), roll = w.lootRng.next();
  h.wares = [0, 1, 2].map((i) => ({
    x: bx + (i - 1) * def.spread, y: by - (i - 1) * def.spread, state: 'open', held: 0, armed: false, swallow: false,
    item: w.loot(i !== star ? 'rare' : roll < def.unique ? 'unique' : roll < def.unique + def.set ? 'set' : 'rare'),
  }));
}

/** Socle le plus proche du héros : un seul s'accepte à la fois. */
export function wareNear(w: World): Ware | null {
  const h = w.hideout;
  if (!h || h.taken || h.wares.length === 0) return null;
  return [...h.wares].sort((a, b) => far(a, w.hero) - far(b, w.hero))[0]!;
}

/** L'objet choisi tombe aux pieds du héros, les autres disparaissent. */
export function choose(w: World, ware: Ware): void {
  const h = w.hideout!;
  h.taken = true;
  for (const o of h.wares) o.state = o === ware ? 'won' : 'lost';
  w.drop(ware.item, w.hero.x, w.hero.y);
  w.events.push({ type: 'secret', what: 'chosen', x: ware.x, y: ware.y });
}

/** Chaque coup fait tomber quelque chose. Assez de coups à temps, et elle éclate pleine. */
function whack(w: World, h: Hideout): void {
  const def = w.data.secrets.kinds.pinata;
  if (h.whacks === 0) h.t = def.seconds;
  h.whacks++;
  h.lock = 0.15;
  w.character.gain(def.each);
  w.events.push({ type: 'secret', what: 'whack', x: h.x, y: h.y, n: h.whacks });
  if (h.whacks < def.goal) return;
  h.taken = true;
  w.events.push({ type: 'secret', what: 'candy', x: h.x, y: h.y });
  prize(w, h, def.prize);
}

/** Jeu des pots : on montre du doigt, enfin, de l'épée. */
function guess(w: World, r: Riddle, i: number): void {
  if (r.state !== 'listen') return;
  const def = w.data.secrets.riddles.bonneteau, s = r.spots[i]!;
  r.lifted = r.pots.indexOf(i);
  const right = r.lifted === r.odd;
  if (right && ++r.round >= def.rounds.length) { r.show = 1; win(w, r, s); return; }
  w.events.push({ type: 'secret', what: right ? 'peekaboo' : 'empty', x: s.x, y: s.y });
  r.state = 'play'; r.show = def.show + 0.3; r.at = def.rounds[r.round]!.swaps;
}

function toggle(w: World, r: Riddle, i: number): void {
  r.lit = flip(r.lit, i);
  w.events.push({ type: 'secret', what: 'lamp', x: r.spots[i]!.x, y: r.spots[i]!.y, n: r.lit[i]! });
  if (r.lit.every((v) => v === 1)) win(w, r, r);
}

function peek(w: World, r: Riddle, i: number): void {
  if (r.show > 0 || r.up[i]) return;
  const def = w.data.secrets.riddles.paires, s = r.spots[i]!, other = r.up.findIndex((u, k) => u && !r.paired[k]);
  r.up[i] = true;
  w.events.push({ type: 'secret', what: 'lift', x: s.x, y: s.y });
  if (other < 0) return;
  if (r.code![i] === r.code![other]) {
    r.paired[i] = r.paired[other] = true;
    w.events.push({ type: 'secret', what: 'pair', x: s.x, y: s.y });
    if (r.paired.every(Boolean)) win(w, r, r);
    return;
  }
  r.show = def.show;
  // À force de se tromper, on dérange un locataire.
  if (++r.misses % def.pinch === 0) { w.events.push({ type: 'secret', what: 'pinch', x: s.x, y: s.y }); call(w, s, [def.guard], 0); }
}

function ring(w: World, r: Riddle, i: number): void {
  // Pendant la mélodie, on écoute.
  if (r.state === 'play') return;
  const s = r.spots[i]!;
  r.glow[i] = 1;
  if (r.state !== 'listen') { w.events.push({ type: 'secret', what: 'note', x: s.x, y: s.y, n: i }); return; }
  if (r.melody[r.at] !== i) {
    // Une nouvelle mélodie, de la même longueur : la recommencer au hasard ne sert à rien.
    w.events.push({ type: 'secret', what: 'wrong', x: r.x, y: r.y });
    compose(w, r);
    r.state = 'play'; r.at = -1; r.t = 1.4;
    return;
  }
  w.events.push({ type: 'secret', what: 'note', x: s.x, y: s.y, n: i });
  r.at++; r.t = 0;
  if (r.at < r.melody.length) return;
  r.round++;
  if (r.round >= w.data.secrets.riddles.carillon.rounds.length) { win(w, r, r); return; }
  w.events.push({ type: 'secret', what: 'round', x: r.x, y: r.y });
  compose(w, r);
  r.state = 'play'; r.at = -1; r.t = 1.2;
}

function compose(w: World, r: Riddle): void {
  const n = w.data.secrets.riddles.carillon.rounds[r.round]!;
  // Jamais deux fois la même cloche de suite : on les confondrait.
  r.melody = [];
  while (r.melody.length < n) { const k = w.rng.int(0, r.spots.length - 1); if (k !== r.melody[r.melody.length - 1]) r.melody.push(k); }
}

function win(w: World, r: Riddle, at: Point): void {
  r.state = 'won';
  w.events.push({ type: 'secret', what: ({ carillon: 'sung', intrus: 'unmasked', bonneteau: 'keen', lanternes: 'bright', paires: 'matched' } as const)[r.kind], x: at.x, y: at.y });
  prize(w, at, w.data.secrets.riddles[r.kind].prize);
}

function unmask(w: World, r: Riddle, i: number): void {
  const def = w.data.secrets.riddles.intrus, s = r.spots[i]!;
  r.broken[i] = true;
  if (i === r.odd) { win(w, r, s); return; }
  r.at++;
  w.events.push({ type: 'secret', what: 'smashed', x: s.x, y: s.y });
  // Le vacarme attire du monde. À la dernière erreur, l'intrus file.
  const kinds = w.rng.weighted(w.data.zones[w.zone!.id]!.packs.filter((p) => (p.level ?? 1) <= w.level)).monsters;
  call(w, s, Array.from({ length: def.guards }, (_, k) => kinds[(k + 1) % kinds.length]!), 0);
  if (r.at < def.tries) return;
  r.state = 'lost';
  r.broken[r.odd] = true;
  w.events.push({ type: 'secret', what: 'escaped', ...r.spots[r.odd]! });
}

/** L'intrus suit le héros des yeux, sauf quand on s'approche trop. */
export const peeks = (w: World, r: Riddle, i: number): boolean => i === r.odd && r.state === 'idle' && far(r.spots[i]!, w.hero) > w.data.secrets.riddles.intrus.shy;

export function stepSecrets(w: World, dt: number): void {
  if (w.hideout?.open && !w.hideout.taken) stepHideout(w, w.hideout, dt);
  if (w.hideout) w.hideout.lock = Math.max(0, w.hideout.lock - dt);
  const r = w.riddle;
  if (!r) return;
  r.lock = Math.max(0, r.lock - dt);
  r.again = Math.max(0, r.again - dt);
  for (let i = 0; i < r.glow.length; i++) r.glow[i] = Math.max(0, r.glow[i]! - dt * 2.6);
  if (r.kind === 'bonneteau') { stepPots(w, r, dt); return; }
  if (r.kind === 'paires' && r.show > 0 && (r.show -= dt) <= 0) { r.show = 0; r.up = [...r.paired]; }
  if (r.kind !== 'carillon' || r.state === 'won') return;
  const def = w.data.secrets.riddles.carillon, d = far(w.hero, r);
  if (r.state !== 'idle' && (d > def.leave || !quiet(w, r))) { r.state = 'idle'; r.t = 0; return; }
  r.t += r.state === 'play' ? -dt : dt;
  if (r.state === 'idle') {
    if (d > def.reach || !quiet(w, r)) { r.t = 0; return; }
    if (r.t < 0.6) return;
    compose(w, r);
    r.state = 'play'; r.at = -1; r.t = 0.5;
  } else if (r.state === 'play') {
    if (r.t > 0) return;
    r.at++;
    if (r.at >= r.melody.length) { r.state = 'listen'; r.at = 0; r.t = 0; w.events.push({ type: 'secret', what: 'turn', x: r.x, y: r.y }); return; }
    const k = r.melody[r.at]!, s = r.spots[k]!;
    r.glow[k] = 1; r.t = def.note + (r.at === r.melody.length - 1 ? 0.1 : 0);
    w.events.push({ type: 'secret', what: 'note', x: s.x, y: s.y, n: k });
  } else if (r.t > 7) { r.state = 'play'; r.at = -1; r.t = 0.2; }
}

function stepPots(w: World, r: Riddle, dt: number): void {
  const def = w.data.secrets.riddles.bonneteau, d = far(w.hero, r);
  r.show = Math.max(0, r.show - dt);
  if (r.state === 'won') return;
  if (r.state !== 'idle' && (d > def.leave || !quiet(w, r))) { Object.assign(r, { state: 'idle', t: 0, swap: null, show: 0, lifted: -1 }); return; }
  if (r.state === 'idle') {
    r.t = d > def.reach || !quiet(w, r) ? 0 : r.t + dt;
    if (r.t >= 0.6) { r.state = 'play'; r.show = def.show; r.lifted = r.odd; r.at = def.rounds[r.round]!.swaps; }
    return;
  }
  if (r.state !== 'play' || r.show > 0) return;
  r.lifted = -1;
  if (r.swap) {
    const s = r.swap;
    if ((s.t += dt) < s.time) return;
    [r.pots[s.a], r.pots[s.b]] = [r.pots[s.b]!, r.pots[s.a]!];
    r.swap = null;
  }
  if (r.at <= 0) { r.state = 'listen'; w.events.push({ type: 'secret', what: 'guess', x: r.x, y: r.y }); return; }
  r.at--;
  const a = w.rng.int(0, 2), b = (a + w.rng.int(1, 2)) % 3;
  r.swap = { a, b, t: 0, time: def.rounds[r.round]!.time };
  w.events.push({ type: 'secret', what: 'swap', x: r.x, y: r.y });
}

function stepHideout(w: World, h: Hideout, dt: number): void {
  const def = w.data.secrets.kinds, hero = w.hero, d = far(hero, h);
  const give = (what: 'chest' | 'spring' | 'served' | 'read' | 'gone') => { h.taken = true; w.events.push({ type: 'secret', what, x: h.x, y: h.y }); };
  switch (h.kind) {
    case 'tresor':
      if (d > 70) return;
      give('chest');
      w.quest('chest');
      prize(w, h, def.tresor.prize);
      return;
    case 'source':
      if (d > def.source.reach) return;
      give('spring');
      hero.life = w.stats.life; hero.mana = w.stats.mana;
      hero.lifeCharges = hero.manaCharges = w.character.flaskMax;
      hero.poison = hero.chilled = hero.shocked = 0;
      hero.buff = { more: Math.max(hero.buff?.more ?? 0, def.source.more), t: Math.max(hero.buff?.t ?? 0, def.source.seconds) };
      prize(w, { x: h.x, y: h.y + 70 }, def.source.prize);
      return;
    case 'gouter':
      if (h.spoiled) return;
      h.t = d < def.gouter.reach ? h.t + dt : 0;
      if (h.t < def.gouter.wait) return;
      give('served');
      prize(w, hero, def.gouter.prize);
      return;
    case 'bibliotheque': {
      if (d > def.bibliotheque.reach) return;
      give('read');
      w.learn(w.character.xpNext * def.bibliotheque.xp);
      prize(w, hero, def.bibliotheque.prize);
      return;
    }
    case 'pinata':
      if (h.whacks === 0 || (h.t -= dt) > 0) return;
      // Trop tard : elle s'en va, mais chaque coup a déjà rapporté.
      give('gone');
      w.dropRandom(h.x, h.y, 0.35, 0.14, 0.03);
      return;
    case 'vitrine': return;
    // Le navet cousu d'or donne lui-même son butin.
    case 'magot': h.taken = true;
  }
}
