const FULL = Math.PI * 2;

/** Numéro de l'image pour un angle d'écran. Au sol, l'angle est d'abord redressé : la vue l'écrase de moitié. */
export function frameFor(angle: number, count: number, ground: boolean): number {
  const x = Math.cos(angle), y = Math.sin(angle), a = ground ? Math.atan2(2 * y - x, x + 2 * y) : angle;
  return ((Math.round((a / FULL) * count) % count) + count) % count;
}
