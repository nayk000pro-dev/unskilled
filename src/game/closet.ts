import { merge, packed, type Wardrobe, type Wardrobed } from '../core/wardrobe';
import { DATA } from '../data';

type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
const KEY = 'unskilled.garde-robe';

/** Relit la garde-robe commune à toutes les parties. Illisible ou absente, elle reste neuve. */
export function readWardrobe(store: Store, w: Wardrobe): void {
  try {
    const s = JSON.parse(store?.getItem(KEY) ?? 'null') as Partial<Wardrobed> | null;
    if (!s || !Array.isArray(s.owned)) return;
    merge(DATA, w, { owned: s.owned.filter((id) => typeof id === 'string'), outfit: String(s.outfit), weapons: s.weapons && typeof s.weapons === 'object' ? s.weapons : {} }, true);
  } catch { /* On repart de la tenue d'origine ; les sauvegardes en gardent une copie. */ }
}

export function writeWardrobe(store: Store, w: Wardrobe): void {
  try {
    store?.setItem(KEY, JSON.stringify(packed(w)));
  } catch { /* Stockage plein ou interdit : les choix valent pour la partie en cours. */ }
}
