/** Refuge, villageois, animaux et portraits, tirés de la planche refaite par `outils/dessins/village.mjs`. */
import * as Phaser from 'phaser';
import FACES from './images/visages.png';
import VILLAGE from './village.json';

/** `at` : place de chaque image. `ox`, `oy` : point d'appui dans l'image. `y` : sa hauteur dans l'image du jeu. */
interface Art { w: number; h: number; ox: number; oy: number; y: number; at: number[] }
const ART = VILLAGE.art as Record<string, Art>, ZOOM = 2;
/** Images de repos, puis de marche. */
const REST = 4, WALK = 6;

export const inVillage = (key: string): boolean => key in ART;

/** Remplace les images au trait. À appeler avant d'en poser une seule. */
export function dressVillage(scene: Phaser.Scene, sheet: string): void {
  const art = scene.textures.get(sheet).getSourceImage() as HTMLImageElement;
  for (const [key, a] of Object.entries(ART)) {
    const n = a.at.length / 2, foot = a.oy * ZOOM, half = Math.max(a.ox, a.w - a.ox) * ZOOM;
    const h = Math.ceil(Math.max(foot / a.y, ((a.h - a.oy) * ZOOM) / (1 - a.y)) / 2) * 2;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, half * 2 * n, h)!, c = tex.context;
    c.imageSmoothingEnabled = false;
    for (let i = 0; i < n; i++) {
      c.drawImage(art, a.at[i * 2]!, a.at[i * 2 + 1]!, a.w, a.h, half * 2 * i + half - a.ox * ZOOM, Math.round(h * a.y) - foot, a.w * ZOOM, a.h * ZOOM);
      if (n > 1) tex.add(i, 0, half * 2 * i, 0, half * 2, h);
    }
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

/** Image d'un habitant : il respire, ou il marche. Rien pour une image seule. */
export function gait(key: string, clock: number, walking: boolean): number | null {
  const n = (ART[key]?.at.length ?? 0) / 2;
  if (n < REST) return null;
  return walking && n >= REST + WALK ? REST + (Math.floor(clock * 9) % WALK) : Math.floor(clock * 4) % REST;
}

/** Portrait d'un habitant, pour les panneaux. */
export function faceOf(id: string): HTMLElement {
  const e = document.createElement('div'), i = Math.max(0, VILLAGE.faces.indexOf(id)), size = 48 * ZOOM, step = 49 * ZOOM;
  e.className = 'visage';
  e.style.cssText = `width:${size}px;height:${size}px;background:url("${FACES}") ${-(i % 7) * step}px ${-Math.floor(i / 7) * step}px / ${step * 7}px auto no-repeat;image-rendering:pixelated`;
  return e;
}
