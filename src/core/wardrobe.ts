import type { GameData } from '../data';
import type { Character } from './items';
import type { World } from './world';

/**
 * Les cosmétiques : tenues du héros et apparences d'armes. Purement visuels, rien ici ne touche aux statistiques.
 * La garde-robe est commune à toutes les parties du joueur, et chaque sauvegarde en garde une copie.
 */
export interface Wardrobe {
  readonly owned: Set<string>;
  outfit: string;
  /** Apparence choisie pour chaque type d'arme ; absente, l'arme garde son dessin d'origine. */
  readonly weapons: Record<string, string>;
}
export interface Wardrobed { owned: string[]; outfit: string; weapons: Record<string, string> }

export const cosmetic = (data: GameData, id: string) => data.cosmetics.outfits[id] ?? data.cosmetics.weapons[id];
export const cosmeticsOf = (data: GameData): string[] => [...Object.keys(data.cosmetics.outfits), ...Object.keys(data.cosmetics.weapons)];
const first = (data: GameData): string => Object.keys(data.cosmetics.outfits).find((id) => data.cosmetics.outfits[id]!.from.start)!;

export const newWardrobe = (data: GameData): Wardrobe => ({ owned: new Set(cosmeticsOf(data).filter((id) => cosmetic(data, id)!.from.start)), outfit: first(data), weapons: {} });

/** Porte une tenue ou une apparence. Faux si elle n'est pas encore à soi. */
export function dress(data: GameData, w: Wardrobe, id: string): boolean {
  if (!w.owned.has(id)) return false;
  const arm = data.cosmetics.weapons[id];
  if (arm) w.weapons[arm.type] = id;
  else w.outfit = id;
  return true;
}
/** Rend à un type d'arme son dessin d'origine. */
export const undress = (w: Wardrobe, type: string): void => { delete w.weapons[type]; };

export const packed = (w: Wardrobe): Wardrobed => ({ owned: [...w.owned], outfit: w.outfit, weapons: { ...w.weapons } });

/** Ajoute ce que contient une copie. Rien ne se perd ; avec `choices`, la copie décide aussi de ce qui est porté. Ce que le jeu ne connaît plus est écarté. */
export function merge(data: GameData, w: Wardrobe, from: Wardrobed, choices: boolean): void {
  for (const id of from.owned) if (cosmetic(data, id)) w.owned.add(id);
  if (!choices) return;
  if (data.cosmetics.outfits[from.outfit]) dress(data, w, from.outfit);
  for (const [type, id] of Object.entries(from.weapons)) if (data.cosmetics.weapons[id]?.type === type) dress(data, w, id);
}

/** Ce que promet la quête `step` (comptée à partir de 1) d'un villageois. */
export const pledged = (data: GameData, who: string, step: number): string[] => cosmeticsOf(data).filter((id) => { const f = cosmetic(data, id)!.from; return f.quest === who && f.step === step; });

/** Quêtes déjà payées dans une ancienne partie. */
export function reclaim(data: GameData, c: Character): void {
  for (const id of cosmeticsOf(data)) { const f = cosmetic(data, id)!.from; if (f.quest && (c.village.told[f.quest] ?? 0) >= f.step!) c.wardrobe.owned.add(id); }
}

/** Tirage rare sur un ennemi, une élite, un coffre ou un boss. Une trouvaille au plus, jamais deux fois la même. */
export function rummage(w: World, where: 'enemy' | 'elite' | 'chest' | 'boss', boss?: string): void {
  const { owned } = w.character.wardrobe;
  for (const id of cosmeticsOf(w.data)) {
    const { from } = cosmetic(w.data, id)!, chance = where === 'boss' ? (from.boss === boss ? from.chance : 0) : from[where];
    if (!chance || owned.has(id) || w.styleRng.next() >= chance) continue;
    owned.add(id);
    w.events.push({ type: 'cosmetic', id });
    return;
  }
}
