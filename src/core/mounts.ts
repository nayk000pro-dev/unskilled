import type { GameData } from '../data';
import type { Character } from './items';
import { conquered } from './powers';
import type { Commands } from './types';
import type { World } from './world';

/**
 * Les montures. Vitesses, chances et règles dans `mounts.json`.
 * Une seule à la fois : son bonus multiplie la course tant qu'on est dessus, et disparaît en descendant.
 */
export type Off = 'self' | 'attack' | 'hurt' | 'roll' | 'indoors' | 'race';
/** Pourquoi on ne peut pas monter : aucune monture, à l'intérieur, en pleine course de luge, ou à l'instant. */
export type Refusal = 'none' | 'indoors' | 'race' | 'busy';

export const mountsOf = (data: GameData): string[] => Object.keys(data.mounts.list);
/** Part de vitesse en plus que donne une monture. */
export const boost = (data: GameData, id: string): number => data.mounts.speed[data.mounts.list[id]!.rarity];

/** Antres des boss et salles cachées : on y entre à pied. */
export function indoors(w: World): boolean {
  const z = w.zone, room = w.hideout;
  if (!z || !w.data.mounts.dismount.indoors) return false;
  return !!z.boss || (!!room && Math.floor(w.hero.x / z.roomSize) === room.gx && Math.floor(w.hero.y / z.roomSize) === room.gy);
}
const racing = (w: World): boolean => w.race?.state === 'running';

export function refusal(w: World): Refusal | null {
  const h = w.hero;
  if (!w.character.mount) return 'none';
  if (indoors(w)) return 'indoors';
  if (racing(w)) return 'race';
  return h.dead || h.roll || h.attack || h.jump || h.saddleRest > 0 ? 'busy' : null;
}

export function dismount(w: World, why: Off): void {
  const h = w.hero, id = h.riding;
  if (!id) return;
  h.riding = null;
  if (why !== 'self') h.saddleRest = w.data.mounts.rest;
  w.events.push({ type: 'dismount', mount: id, why, x: h.x, y: h.y });
}

/** Touche de monture, et endroits où elle attend dehors. */
export function stepMount(w: World, cmd: Commands, dt: number): void {
  const h = w.hero;
  h.saddleRest = Math.max(0, h.saddleRest - dt);
  if (h.riding && indoors(w)) dismount(w, 'indoors');
  if (h.riding && racing(w)) dismount(w, 'race');
  if (!cmd.mount) return;
  if (h.riding) { dismount(w, 'self'); return; }
  const no = refusal(w);
  if (no) { w.events.push({ type: 'noMount', why: no }); return; }
  h.riding = w.character.mount;
  h.sled = 0;
  h.buffer = null;
  w.events.push({ type: 'mount', mount: h.riding!, x: h.x, y: h.y });
}

/** Multiplicateur de course du moment. Lu à chaque pas : rien ne s'ajoute, rien ne reste. */
export const pace = (w: World): number => (w.hero.riding ? 1 + boost(w.data, w.hero.riding) : 1);

/** Ajoute une monture. La première est aussitôt choisie. Faux si on l'avait déjà. */
export function tame(c: Character, id: string): boolean {
  if (c.mounts.has(id)) return false;
  c.mounts.add(id);
  c.mount ??= id;
  return true;
}

function gain(w: World, id: string): void {
  if (tame(w.character, id)) w.events.push({ type: 'tamed', mount: id });
}

/** Un coffre ouvert ou une élite vaincue peut en cacher une. Celles qu'on a déjà ne retombent pas. */
export function search(w: World, where: 'chest' | 'elite'): void {
  for (const [id, m] of Object.entries(w.data.mounts.list)) {
    const chance = m.from[where];
    if (!chance || w.character.mounts.has(id) || w.mountRng.next() >= chance) continue;
    gain(w, id);
    return;
  }
}

/** Le souverain vaincu cède sa monture à coup sûr. */
export function conquer(w: World, boss: string): void {
  for (const [id, m] of Object.entries(w.data.mounts.list)) if (m.from.boss === boss) gain(w, id);
}

/** Monture promise par la quête `step` (comptée à partir de 1) d'un villageois. */
export const promised = (data: GameData, who: string, step: number): string | null => mountsOf(data).find((id) => { const { quest, step: n } = data.mounts.list[id]!.from; return quest === who && n === step; }) ?? null;

/** Anciennes sauvegardes : les quêtes déjà payées et les souverains déjà vaincus donnent aussi leur monture. */
export function catchUp(data: GameData, c: Character): void {
  const beaten = conquered(c, data);
  for (const [id, { from }] of Object.entries(data.mounts.list)) {
    if ((from.quest && (c.village.told[from.quest] ?? 0) >= from.step!) || (from.boss && beaten.includes(from.boss))) tame(c, id);
  }
}
