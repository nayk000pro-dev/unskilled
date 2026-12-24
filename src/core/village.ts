import * as exact from './exact';
import type { GameData } from '../data';
import { type Cost, type Material, type StatId } from '../data/schemas';
import { canPay } from './crafting';
import type { Character, Item, Rarity } from './items';
import { TILE, TileMap } from './map';
import type { Life } from './life';
import { settled } from './quests';
import type { Rng } from './rng';
import type { Zone } from './zone';

/** Bâtiments du refuge : forge de Bourrasse, jardin de Distrel, tour de Tremblin. */
export const BUILDINGS = ['forge', 'jardin', 'tour'] as const;
export type Building = (typeof BUILDINGS)[number];
export const TOP = 3;

/** Le refuge d'un héros. Il est rangé avec son personnage. */
export interface VillageState {
  levels: Record<Building, number>;
  /** Étape la plus lointaine atteinte. */
  best: number;
  /** Breuvages bus pour la prochaine sortie. */
  brews: string[];
  /** Prochaine sortie par la route risquée. */
  risk: boolean;
  /** Objets de la forge, renouvelés quand on progresse. Null : vendu. */
  stock: (Item | null)[];
  stocked: { best: number; level: number };
  /** Le héros est au refuge, et non en route. */
  here: boolean;
  /** Quêtes acceptées. `favour` : service à répéter, au lieu d'une étape de son histoire. */
  quests: Quest[];
  /** Quêtes terminées par villageois. */
  told: Record<string, number>;
  /** Étape la plus lointaine au dernier service rendu. */
  favoured: Record<string, number>;
  /** Passages au refuge : l'heure du jour en dépend. */
  visits: number;
  /** Dernier fait marquant de la sortie, dont on parle au refuge. */
  news: News;
}
export interface Quest { who: string; n: number; favour?: number }
export type News = 'none' | 'zone' | 'boss' | 'death' | 'risk';
export const NEWS: readonly News[] = ['none', 'zone', 'boss', 'death', 'risk'];
export const newVillage = (): VillageState => ({ levels: { forge: 0, jardin: 0, tour: 0 }, best: 0, brews: [], risk: false, stock: [], stocked: { best: -1, level: 0 }, here: false, quests: [], told: {}, favoured: {}, visits: 0, news: 'none' });

const pay = (c: Character, cost: Cost): void => { for (const [m, n] of Object.entries(cost) as [Material, number][]) c.materials[m] -= n; };

/** Prix du prochain niveau, ou null si le bâtiment est terminé. */
export function buildCost(data: GameData, c: Character, id: Building): Cost | null {
  return data.village.costs[id][c.village.levels[id]] ?? null;
}

export function build(data: GameData, c: Character, id: Building): boolean {
  const cost = buildCost(data, c, id);
  if (!cost || !canPay(c, cost)) return false;
  pay(c, cost);
  c.village.levels[id]++;
  c.refresh();
  return true;
}

/** Remplit l'étal de la forge, une fois par étape gagnée ou niveau de forge. */
export function restock(data: GameData, c: Character, level: number, rng: Rng): void {
  const v = c.village, forge = v.levels.forge;
  if (v.stocked.best === v.best && v.stocked.level === forge) return;
  v.stocked = { best: v.best, level: forge };
  // Un unique exposé mais pas acheté ne compte pas comme trouvé.
  const found = new Set(c.found);
  v.stock = data.village.stock[forge]!.map((kind) => c.createItem(rng, level, kind === 'special' ? (rng.next() < 0.5 ? 'unique' : 'set') : (kind as Rarity)));
  c.found.clear();
  for (const id of found) c.found.add(id);
}

export function buy(data: GameData, c: Character, index: number): 'ok' | 'poor' | 'full' {
  const item = c.village.stock[index];
  if (!item || !canPay(c, data.village.prices[item.rarity])) return 'poor';
  if (!c.add(item)) return 'full';
  pay(c, data.village.prices[item.rarity]);
  c.village.stock[index] = null;
  if (item.unique) c.found.add(item.unique);
  if (item.piece) c.found.add(item.piece);
  return 'ok';
}

/** Bonus d'un breuvage, selon le niveau du héros. */
export function brewMod(data: GameData, c: Character, id: string): { stat: StatId; value: number } {
  const b = data.village.brews[id]!;
  return { stat: b.stat, value: Math.round((b.value + b.perLevel * (c.level - 1)) * 100) / 100 };
}

/** Boit un breuvage. S'il n'y a plus de place, il remplace le plus ancien. */
export function drinkBrew(data: GameData, c: Character, id: string): boolean {
  const v = c.village, def = data.village.brews[id];
  if (!def || def.level > v.levels.jardin || v.brews.includes(id) || !canPay(c, data.village.brewPrice)) return false;
  pay(c, data.village.brewPrice);
  v.brews.push(id);
  while (v.brews.length > data.village.brewSlots[v.levels.jardin]!) v.brews.shift();
  c.refresh();
  return true;
}

/** Une sortie s'achève : breuvages et route risquée ne valaient que pour elle. */
export function endTrip(c: Character, reached: number, news: News = 'zone'): void {
  const v = c.village;
  v.best = Math.max(v.best, reached);
  v.brews.length = 0;
  v.risk = false;
  v.news = news;
  c.refresh();
}

/** Plan du refuge. Aucun monstre n'y entre. Un campement n'est là qu'avec son visiteur. */
export function generateVillage(data: GameData, c?: Character): Zone {
  const template = data.village.map;
  const size = template.length;
  const zone: Zone = {
    id: 'village', map: new TileMap(size, size), roomSize: size * TILE, rooms: [{ gx: 0, gy: 0, kind: 'start', links: [] }],
    start: { x: 0, y: 0 }, exit: { x: 0, y: 0 }, exitPack: -1, boss: null, chests: [], obstacles: [], spawns: [],
    village: { places: [], well: { x: 0, y: 0 }, spots: [], camps: {} },
  };
  const v = zone.village!;
  template.forEach((row, ty) => [...row].forEach((mark, tx) => {
    const x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE;
    zone.map.set(tx, ty, mark === '#');
    if (mark === 'S') zone.start = { x, y };
    if (mark === 'X') zone.exit = { x, y };
    if (mark === 'v') v.spots.push({ x, y });
    const region = ({ I: 'neiges', P: 'plage' } as const)[mark];
    if (region && c && settled(data, c).some((id) => data.quests.visitors[id] === region)) { v.camps[region] = { x, y }; zone.obstacles.push({ x, y, r: region === 'neiges' ? 56 : 44, bare: true }); }
    if (mark === 'W') { v.well = { x, y }; zone.obstacles.push({ x, y, r: 34, bare: true }); }
    const id = ({ F: 'forge', J: 'jardin', T: 'tour' } as const)[mark];
    if (!id) return;
    // L'habitant se tient devant sa porte, côté écran.
    v.places.push({ id, x, y, npc: { x: x + 78, y: y + 78 } });
    zone.obstacles.push({ x, y, r: 62, bare: true });
    zone.obstacles.push({ x: x + 78, y: y + 78, r: 14, bare: true });
  }));
  return zone;
}

const REACH = 105;
/** Habitant, villageois ou chat à qui le héros peut parler. */
export function neighbour(zone: Zone | null, x: number, y: number, life: Life | null = null): string | null {
  let best: string | null = null, d = REACH;
  for (const p of zone?.village?.places ?? []) {
    const far = exact.hypot(p.npc.x - x, p.npc.y - y);
    // L'artisan devant sa porte passe avant les promeneurs.
    if (far < REACH && far - 45 < d) { d = far - 45; best = p.id; }
  }
  for (const a of life?.actors ?? []) {
    const far = exact.hypot(a.x - x, a.y - y) + (a.kind === 'chien' ? 50 : 12); // Le chien suit partout : il passe après les autres.
    if ((a.kind === 'folk' || a.kind === 'chat' || a.kind === 'chien' || a.kind === 'pingouin' || a.kind === 'crabe') && far < d) { d = far; best = a.id; }
  }
  return best;
}
export const isBuilding = (id: string): id is Building => (BUILDINGS as readonly string[]).includes(id);
