type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
const KEY = 'unskilled.reglages';

export const DAMAGE_NUMBERS = ['all', 'big', 'none'] as const;
export type DamageNumbers = (typeof DAMAGE_NUMBERS)[number];
export const SCALES = [0.85, 1, 1.15, 1.3, 1.5] as const;

/** Réglages communs à toutes les parties : volumes, affichage et conseils déjà vus. */
export class Settings {
  music = 0.5;
  sfx = 0.6;
  /** Pluie, vent, oiseaux… */
  ambience = 0.5;
  /** Secousses et éclairs d'écran, de 0 (aucun) à 1. */
  shake = 1;
  /** Taille des panneaux, des barres et des étiquettes. */
  scale = 1;
  /** Chiffres de dégâts : tous, seulement les gros coups, aucun. */
  numbers: DamageNumbers = 'all';
  /** Images par seconde, nombre d'ennemis et graine, en haut à droite. */
  infos = false;
  /** Le jeu était en plein écran : il y revient au premier appui. */
  full = false;
  /** Null : le joueur n'a encore jamais lancé cette version du jeu. */
  tips: string[] | null = null;

  constructor(private readonly store: Store) {
    try {
      const saved = JSON.parse(store?.getItem(KEY) ?? 'null');
      const level = (v: unknown, other: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : other);
      this.music = level(saved?.music, this.music);
      this.sfx = level(saved?.sfx, this.sfx);
      this.ambience = level(saved?.ambience, this.ambience);
      this.shake = level(saved?.shake, this.shake);
      if (SCALES.includes(saved?.scale)) this.scale = saved.scale;
      if (DAMAGE_NUMBERS.includes(saved?.numbers)) this.numbers = saved.numbers;
      if (typeof saved?.full === 'boolean') this.full = saved.full;
      if (typeof saved?.infos === 'boolean') this.infos = saved.infos;
      if (Array.isArray(saved?.tips)) this.tips = saved.tips.filter((t: unknown) => typeof t === 'string');
    } catch { /* Réglages illisibles : on garde ceux par défaut. */ }
  }

  save(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify({ version: 1, music: this.music, sfx: this.sfx, ambience: this.ambience, shake: this.shake, scale: this.scale, numbers: this.numbers, infos: this.infos, full: this.full, tips: this.tips }));
    } catch { /* Stockage plein ou interdit : le réglage vaut pour la partie en cours. */ }
  }
}
