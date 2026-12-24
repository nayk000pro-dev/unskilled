import ICONES from '../dragon/icones.json';

/** Côté d'une icône, en pixels dessinés ; l'écran en montre le double. */
export const ICON = ICONES.size;
const AT = new Map(ICONES.names.map((name, i) => [name, i]));
const frame = (name: string): number | undefined => AT.get(name) ?? AT.get(name.replace(/\d$/, ''));

/** Rang de l'icône dans la planche, ou -1. */
export const iconIndex = (name: string): number => frame(name) ?? -1;
/** Coin haut gauche de l'icône dans la planche. */
export const iconSpot = (i: number): { x: number; y: number } => ({ x: (i % ICONES.cols) * ICON, y: Math.floor(i / ICONES.cols) * ICON });

export function icon(name: string): string {
  const i = iconIndex(name);
  if (i < 0) return '';
  const { x, y } = iconSpot(i);
  return `<span class="pic" aria-hidden="true" style="background-position:${-x * 2}px ${-y * 2}px"></span>`;
}
