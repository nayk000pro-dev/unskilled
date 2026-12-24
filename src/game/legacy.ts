/** Le jeu s'appelait « Les Cœurs d'Orvale » : ses parties, touches et réglages passent sous le nom « Unskilled », sans effacer les anciens. */
const OLD = 'orvale.', NEW = 'unskilled.';
/** Ce que l'ancien fichier du jeu ajoute à l'adresse du nouveau, pour les navigateurs qui rangent les parties fichier par fichier. */
const BRIDGE = '#reprise=';

type Store = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>;

/** Reprend ce qui n'existe pas encore sous le nouveau nom. Renvoie le nombre d'éléments repris. */
export function adopt(store: Store | null, hash = ''): number {
  if (!store) return 0;
  const found = new Map<string, string>();
  try {
    if (hash.startsWith(BRIDGE)) {
      for (const [key, text] of Object.entries(JSON.parse(decodeURIComponent(hash.slice(BRIDGE.length))) as object)) if (typeof text === 'string') found.set(key, text);
    }
  } catch {
    // Une adresse abîmée n'empêche pas de jouer.
  }
  let n = 0;
  try {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i), text = key?.startsWith(OLD) ? store.getItem(key) : null;
      if (key && text !== null) found.set(key, text);
    }
    for (const [key, text] of found) {
      if (!key.startsWith(OLD)) continue;
      const name = NEW + key.slice(OLD.length);
      if (store.getItem(name) === null) { store.setItem(name, text); n++; }
    }
  } catch {
    // Navigateur sans mémoire : `Saves` le signale déjà.
  }
  return n;
}
