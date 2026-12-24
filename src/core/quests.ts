import type { GameData } from '../data';
import type { Cost, QuestDef, StatId } from '../data/schemas';
import type { Character } from './items';
import type { Rng } from './rng';
import type { TileMap } from './map';
import type { Quest } from './village';
import { promised, tame } from './mounts';
import { pledged } from './wardrobe';
import { stageFor, stretchAt, type Zone } from './zone';

export interface Task { goal: QuestDef['goal']; what?: string; count: number; cost: Cost; seeds: number; gem?: boolean; adds?: string; region?: string; gift?: { stat: StatId; value: number }; level?: number }
/** Où en est un villageois : rien à demander, quête à proposer, en cours, ou récompense à donner. */
export type Standing = { state: 'rest' } | { state: 'offer' | 'active' | 'ready'; task: Task; n: number; favour: boolean; step: number };

export const folkOf = (data: GameData): string[] => Object.keys(data.quests.folk);
/** Première étape d'une région sur la route. */
export function opens(data: GameData, region: string): number {
  const per = data.zones[region]!.zonesPerBoss;
  let level = 1;
  while (stretchAt(data, level).zone !== region) level += per;
  return stageFor(level, per);
}
/** Villageois présents. Trois dès le début, un de plus par niveau de maison ; un visiteur vient quand la route mène à sa région. */
export function settled(data: GameData, c: Character): string[] {
  const { visitors } = data.quests, all = folkOf(data);
  const homes = data.village.life.start + Object.values(c.village.levels).reduce((a, b) => a + b, 0);
  return [...all.filter((id) => !visitors[id]).slice(0, homes), ...all.filter((id) => visitors[id] && c.village.best >= opens(data, visitors[id]))];
}

function taskOf(data: GameData, c: Character, q: Quest): Task {
  return q.favour === undefined ? data.quests.folk[q.who]![c.village.told[q.who] ?? 0]! : { ...data.quests.favours[q.favour]!, ...data.quests.favour };
}

/** Prochaine demande d'un villageois, ou null. */
function wish(data: GameData, c: Character, who: string): Quest | null {
  const v = c.village, step = v.told[who] ?? 0, tale = data.quests.folk[who]!;
  if (step < tale.length) return (tale[step]!.level ?? 1) <= v.best + 1 ? { who, n: 0 } : null;
  // Un service par étape gagnée, différent d'un villageois à l'autre.
  if ((v.favoured[who] ?? -1) >= v.best) return null;
  const home = data.quests.visitors[who], list = data.quests.favours.flatMap((f, i) => (f.region === home ? [i] : []));
  return { who, n: 0, favour: list[(v.best + folkOf(data).indexOf(who)) % list.length]! };
}

export function standing(data: GameData, c: Character, who: string): Standing {
  const active = c.village.quests.find((q) => q.who === who), q = active ?? wish(data, c, who);
  if (!q) return { state: 'rest' };
  const task = taskOf(data, c, q);
  return { state: !active ? 'offer' : q.n >= task.count ? 'ready' : 'active', task, n: q.n, favour: q.favour !== undefined, step: c.village.told[who] ?? 0 };
}

export function accept(data: GameData, c: Character, who: string): boolean {
  const s = standing(data, c, who);
  if (s.state !== 'offer' || c.village.quests.length >= data.quests.active) return false;
  c.village.quests.push(wish(data, c, who)!);
  return true;
}

/** Rend une quête pour en prendre une autre. L'avancée est perdue. */
export function giveUp(c: Character, who: string): void {
  const i = c.village.quests.findIndex((q) => q.who === who);
  if (i >= 0) c.village.quests.splice(i, 1);
}

/** Fait avancer les quêtes concernées et renvoie celles qui ont bougé. */
export function advance(data: GameData, c: Character, goal: Task['goal'], what?: string): { who: string; n: number; count: number }[] {
  return c.village.quests.flatMap((q) => {
    const t = taskOf(data, c, q);
    if (t.goal !== goal || (t.what && t.what !== what) || q.n >= t.count) return [];
    q.n++;
    return [{ who: q.who, n: q.n, count: t.count }];
  });
}

/** Donne la récompense. Renvoie la quête payée, la gemme trouvée et la monture gagnée. */
export function claim(data: GameData, c: Character, who: string, rng: Rng): { task: Task; gem: string | null; mount: string | null; looks: string[] } | null {
  const s = standing(data, c, who);
  if (s.state !== 'ready') return null;
  const v = c.village;
  giveUp(c, who);
  if (s.favour) v.favoured[who] = v.best;
  else v.told[who] = s.step + 1;
  c.gain(s.task.cost);
  c.seeds += s.task.seeds;
  const gem = s.task.gem ? c.findGem(rng) : null, mount = s.favour ? null : promised(data, who, s.step + 1);
  const looks = s.favour ? [] : pledged(data, who, s.step + 1).filter((id) => !c.wardrobe.owned.has(id));
  for (const id of looks) c.wardrobe.owned.add(id);
  c.refresh();
  return { task: s.task, gem, mount: mount && tame(c, mount) ? mount : null, looks };
}

/** Bonus durables offerts par les villageois. */
export function gifts(data: GameData, c: Character): { who: string; stat: StatId; value: number }[] {
  return folkOf(data).flatMap((who) => data.quests.folk[who]!.slice(0, c.village.told[who] ?? 0).flatMap((q) => (q.gift ? [{ who, ...q.gift }] : [])));
}

/** Ce que les quêtes terminées ont ajouté au refuge : animaux et objets, avec répétitions. */
export function additions(data: GameData, c: Character): string[] {
  return folkOf(data).flatMap((who) => data.quests.folk[who]!.slice(0, c.village.told[who] ?? 0).flatMap((q) => (q.adds ? [q.adds] : [])));
}

export interface Find { what: string; x: number; y: number; room: number }

/** Place dans la zone ce que les quêtes demandent de retrouver, au milieu des meutes et loin de l'entrée. */
export function hide(data: GameData, c: Character, zone: Zone, rng: Rng): Find[] {
  const finds: Find[] = [];
  const roomAt = (x: number, y: number) => zone.rooms.findIndex((r) => r.gx === Math.floor(x / zone.roomSize) && r.gy === Math.floor(y / zone.roomSize));
  const spots = zone.spawns.filter((s) => roomAt(s.x, s.y) >= 0 && zone.rooms[roomAt(s.x, s.y)]!.kind !== 'start' && free(zone.map, s.x, s.y));
  for (const q of c.village.quests) {
    const t = taskOf(data, c, q);
    if (t.goal !== 'find' || (t.region && t.region !== zone.id)) continue;
    // Deux au plus par zone, chacun dans sa salle.
    for (let k = Math.min(2, t.count - q.n); k > 0; k--) {
      const left = spots.filter((s) => !finds.some((f) => f.room === roomAt(s.x, s.y)));
      if (left.length === 0) return finds;
      const s = rng.pick(left);
      finds.push({ what: t.what!, x: s.x, y: s.y, room: roomAt(s.x, s.y) });
    }
  }
  return finds;
}
const free = (map: TileMap, x: number, y: number): boolean => map.clear(x - 20, y, x + 20, y, 16);
