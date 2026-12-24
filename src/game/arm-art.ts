import type Phaser from 'phaser';
import { DATA } from '../data';
import { type Look, OUTFITS } from './outfit-art';
import { blob, INK, make } from './textures';

type C = CanvasRenderingContext2D;
/**
 * Apparences d'armes. Chacune se dessine exactement dans le cadre de l'arme d'origine, tenue au même endroit :
 * lame et plume : 76 × 28, poignée à gauche, pointe à droite ; faux : 118 × 72, manche en bas, lame en haut à droite ;
 * arc : poignée à droite du cadre, `pull` vrai quand la corde est tirée.
 */
const path = (c: C, color: string, draw: () => void) => { c.beginPath(); draw(); c.closePath(); c.fillStyle = color; c.fill(); c.stroke(); };
const line = (c: C, color: string, w: number, draw: () => void) => { c.save(); c.strokeStyle = color; c.lineWidth = w; c.beginPath(); draw(); c.stroke(); c.restore(); };
/** Un trait coloré cerné d'encre. */
const rod = (c: C, color: string, w: number, draw: () => void) => { line(c, INK, w + 5, draw); line(c, color, w, draw); };

const HANDS: Record<string, (c: C) => void> = {
  baguette: (c) => { path(c, '#e0a45a', () => { c.moveTo(6, 14); c.quadraticCurveTo(8, 5, 24, 5); c.lineTo(60, 5); c.quadraticCurveTo(74, 7, 74, 14); c.quadraticCurveTo(74, 21, 60, 23); c.lineTo(24, 23); c.quadraticCurveTo(8, 23, 6, 14); }); line(c, '#fff0c4', 4, () => { for (const x of [25, 37, 49, 61]) { c.moveTo(x - 3, 18); c.lineTo(x + 3, 10); } }); path(c, '#fff8ee', () => { c.moveTo(3, 7); c.lineTo(18, 5); c.lineTo(20, 23); c.lineTo(3, 21); }); line(c, '#e0506e', 2.5, () => { c.moveTo(7, 11); c.lineTo(16, 10); c.moveTo(7, 17); c.lineTo(16, 18); }); },
  crayon: (c) => { path(c, '#ffb3cf', () => { c.moveTo(3, 7); c.lineTo(11, 6); c.lineTo(11, 22); c.lineTo(3, 21); }); path(c, '#cfc6e6', () => { c.moveTo(11, 6); c.lineTo(18, 6); c.lineTo(18, 22); c.lineTo(11, 22); }); path(c, '#f2c14e', () => { c.moveTo(18, 6); c.lineTo(56, 6); c.lineTo(56, 22); c.lineTo(18, 22); }); line(c, '#d99a2e', 3, () => { c.moveTo(20, 17); c.lineTo(54, 17); }); path(c, '#fbe3bd', () => { c.moveTo(56, 6); c.lineTo(74, 14); c.lineTo(56, 22); }); path(c, '#4a3a70', () => { c.moveTo(67, 11); c.lineTo(74, 14); c.lineTo(67, 17); }); },
  tige: (c) => { path(c, '#d8567e', () => { c.moveTo(4, 9); c.lineTo(54, 7); c.lineTo(58, 14); c.lineTo(54, 21); c.lineTo(4, 19); }); line(c, '#f3a3b8', 2.5, () => { c.moveTo(9, 12); c.lineTo(52, 11); c.moveTo(9, 16); c.lineTo(52, 17); }); path(c, '#7fc45e', () => { c.moveTo(47, 14); c.quadraticCurveTo(50, 0, 60, 4); c.quadraticCurveTo(66, 1, 68, 7); c.quadraticCurveTo(76, 9, 75, 14); c.quadraticCurveTo(76, 19, 68, 21); c.quadraticCurveTo(66, 27, 60, 24); c.quadraticCurveTo(50, 28, 47, 14); }); line(c, '#d8567e', 2.5, () => { c.moveTo(50, 14); c.lineTo(70, 14); c.moveTo(57, 14); c.lineTo(62, 8); c.moveTo(57, 14); c.lineTo(62, 20); }); },
  carotte: (c) => { path(c, '#7fc45e', () => { c.moveTo(18, 14); c.lineTo(3, 5); c.lineTo(8, 13); c.lineTo(1, 16); c.lineTo(9, 18); c.lineTo(5, 25); }); path(c, '#f0954a', () => { c.moveTo(16, 6); c.quadraticCurveTo(24, 2, 34, 6); c.lineTo(74, 14); c.lineTo(34, 22); c.quadraticCurveTo(22, 26, 16, 21); c.quadraticCurveTo(13, 14, 16, 6); }); line(c, '#c96f2a', 2.5, () => { c.moveTo(26, 6); c.lineTo(29, 12); c.moveTo(38, 21); c.lineTo(40, 16); c.moveTo(48, 10); c.lineTo(50, 14); }); path(c, '#3d4194', () => { c.moveTo(64, 11.5); c.lineTo(75, 14); c.lineTo(64, 16.5); }); },
  stylo: (c) => { path(c, '#ffffff', () => { c.moveTo(12, 6); c.lineTo(54, 6); c.lineTo(54, 22); c.lineTo(12, 22); }); path(c, '#8fc4ff', () => { c.moveTo(36, 6); c.lineTo(58, 6); c.lineTo(58, 22); c.lineTo(36, 22); }); path(c, '#cfc6e6', () => { c.moveTo(58, 8); c.lineTo(68, 12); c.lineTo(75, 14); c.lineTo(68, 16); c.lineTo(58, 20); }); c.lineWidth = 2; for (const [y, col] of [[6, '#e0506e'], [11, '#4f8fd0'], [16, '#6fc28a'], [21, '#4a3a70']] as const) { c.fillStyle = col; c.fillRect(4, y - 1, 12, 4); c.strokeRect(4, y - 1, 12, 4); } },
  sceptre: (c) => { rod(c, '#8a5a3a', 4, () => { c.moveTo(5, 14); c.lineTo(52, 14); }); for (const x of [16, 24]) line(c, '#d7b36a', 4, () => { c.moveTo(x, 11); c.lineTo(x, 17); }); path(c, '#d7b36a', () => { c.moveTo(44, 14); c.quadraticCurveTo(48, 2, 62, 4); c.lineTo(58, 9); c.lineTo(68, 14); c.lineTo(58, 19); c.lineTo(62, 24); c.quadraticCurveTo(48, 26, 44, 14); }); blob(c, 65, 14, 7, 7, '#fff8c8'); },
  // Les faux.
  balai: (c) => { rod(c, '#c98a4b', 5, () => { c.moveTo(6, 54); c.quadraticCurveTo(50, 46, 98, 50); }); path(c, '#eccf7f', () => { c.moveTo(92, 57); c.lineTo(82, 40); c.quadraticCurveTo(62, 24, 58, 4); c.lineTo(68, 11); c.lineTo(74, 3); c.lineTo(82, 10); c.lineTo(91, 4); c.lineTo(97, 13); c.lineTo(107, 11); c.quadraticCurveTo(108, 32, 104, 56); }); line(c, '#c9a24e', 2.5, () => { c.moveTo(88, 36); c.lineTo(74, 13); c.moveTo(94, 35); c.lineTo(88, 13); c.moveTo(100, 36); c.lineTo(100, 18); }); line(c, '#e0506e', 5, () => { c.moveTo(82, 42); c.lineTo(104, 41); }); },
  croissant: (c) => { rod(c, '#5a6fb0', 5, () => { c.moveTo(6, 54); c.quadraticCurveTo(50, 46, 100, 53); }); path(c, '#ffe9a0', () => { c.moveTo(103, 60); c.quadraticCurveTo(124, 30, 96, 10); c.quadraticCurveTo(76, -2, 52, 9); c.quadraticCurveTo(76, 10, 86, 26); c.quadraticCurveTo(94, 42, 90, 57); }); for (const [x, y, r] of [[101, 28, 3.4], [96, 45, 2.6], [82, 11, 2.6]] as const) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#e8c566'; c.fill(); } line(c, '#ffffff', 2.5, () => { for (const [x, y] of [[48, 28], [66, 26]] as const) { c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.moveTo(x, y - 4); c.lineTo(x, y + 4); } }); },
  palme: (c) => { rod(c, '#b98a5c', 6, () => { c.moveTo(6, 54); c.quadraticCurveTo(50, 46, 100, 52); }); line(c, '#8a6238', 2, () => { for (const x of [22, 40, 58, 76]) { c.moveTo(x, 47); c.lineTo(x + 2, 54); } }); path(c, '#5fb56a', () => { c.moveTo(100, 60); c.quadraticCurveTo(120, 40, 104, 20); c.quadraticCurveTo(86, 0, 50, 8); c.lineTo(66, 14); c.lineTo(56, 20); c.lineTo(74, 21); c.lineTo(68, 29); c.lineTo(84, 29); c.lineTo(80, 38); c.lineTo(91, 40); c.lineTo(88, 56); }); line(c, '#3f8f52', 3, () => { c.moveTo(98, 54); c.quadraticCurveTo(104, 26, 62, 11); }); blob(c, 95, 56, 7, 7, '#8a5a3a'); },
};

/** Bois d'un arc, entre ses deux pointes. `x` : place des pointes, `k` : creux de la courbe. */
const BOWS: Record<string, { string: string; limb: (c: C, x: number, top: number, k: number) => void }> = {
  cintre: { string: '#cfc6e6', limb: (c, x, y, k) => { rod(c, '#d99a5e', 5, () => { c.moveTo(x, y); c.lineTo(x + k * 0.52, 36); c.lineTo(x, 72 - y); }); rod(c, '#cfc6e6', 2.5, () => { c.moveTo(x + k * 0.52, 36); c.lineTo(x + k * 0.52 + 3, 36); c.arc(x + k * 0.52 + 3, 31, 5, 1.6, -1.8, true); }); } },
  givre: { string: '#d8f4ff', limb: (c, x, y, k) => { rod(c, '#9fdcf5', 6, () => { c.moveTo(x, y); c.quadraticCurveTo(x + k, 36, x, 72 - y); }); for (const [dy, l] of [[-17, 9], [0, 10], [17, 9]] as const) { const px = x + k * (0.5 - (dy * dy) / 2000); path(c, '#e8faff', () => { c.moveTo(px - 1, 36 + dy - 5); c.lineTo(px + l, 36 + dy * 1.25); c.lineTo(px - 1, 36 + dy + 5); }); } } },
  harpe: { string: '#fff8ee', limb: (c, x, y, k) => { rod(c, '#f2d27a', 5, () => { c.moveTo(x, y); c.bezierCurveTo(x + k * 1.15, y - 6, x + k * 0.2, 36, x + k * 0.55, 36); c.bezierCurveTo(x + k * 0.2, 36, x + k * 1.15, 78 - y, x, 72 - y); }); line(c, '#fff8ee', 1.6, () => { for (const dy of [-16, -9, 9, 16]) { c.moveTo(x + 2, 36 + dy); c.lineTo(x + k * 0.5, 36 + dy); } }); blob(c, x + k * 0.55, 36, 4, 5, '#8fcfe8'); } },
};
const arrow = (c: C) => { line(c, INK, 6, () => { c.moveTo(16, 36); c.lineTo(64, 36); }); line(c, '#fff3d6', 3, () => { c.moveTo(16, 36); c.lineTo(64, 36); }); c.lineWidth = 2.5; path(c, '#ffe27a', () => { c.moveTo(76, 36); c.lineTo(62, 29); c.lineTo(62, 43); }); };
const bow = (id: string, pull: boolean) => (c: C) => {
  const b = BOWS[id]!;
  line(c, b.string, 2.2, () => { if (pull) { c.moveTo(41, 9); c.lineTo(16, 36); c.lineTo(41, 63); } else { c.moveTo(12, 6); c.lineTo(12, 66); } });
  b.limb(c, pull ? 41 : 12, pull ? 9 : 6, pull ? 34 : 32);
  if (pull) arrow(c);
};

export const ARM_LOOKS = [...Object.keys(HANDS), ...Object.keys(BOWS)];
const isScythe = (id: string): boolean => DATA.cosmetics.weapons[id]?.type === 'faucheuse';
export function makeArms(scene: Phaser.Scene): void {
  for (const [id, draw] of Object.entries(HANDS)) make(scene, `arme_${id}`, isScythe(id) ? 118 : 78, isScythe(id) ? 72 : 28, draw);
  for (const id of Object.keys(BOWS)) { make(scene, `arme_${id}`, 40, 72, bow(id, false)); make(scene, `arme_${id}_tendu`, 78, 72, bow(id, true)); }
}

/** Dessins d'origine, pour les menus : ceux de `textures.ts` et `shadow-view.ts`, rendus par la scène. */
export interface Stock { canvas: (key: string) => CanvasImageSource }
const PLAIN: Record<string, { key: string; w: number; h: number }> = { briselame: { key: 'sword', w: 76, h: 22 }, tisse_vent: { key: 'bow', w: 40, h: 72 }, encriere: { key: 'plume', w: 74, h: 28 }, faucheuse: { key: 'faux', w: 118, h: 72 }, parapluie: { key: 'parapluie', w: 74, h: 24 } };
const ready = (c: C) => { c.lineJoin = c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = INK; };
const shade = (to: HTMLCanvasElement, c: C) => { c.globalCompositeOperation = 'source-in'; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1a1230'; c.fillRect(0, 0, to.width, to.height); };

/** Dessine une arme, poignée au point (0, 0), pointe vers la droite. `id` nul : son dessin d'origine. */
function drawArm(c: C, type: string, id: string | null, stock: Stock): void {
  const p = PLAIN[type]!, w = id && type !== 'tisse_vent' && type !== 'faucheuse' ? 78 : p.w, h = id && type === 'briselame' ? 28 : p.h;
  const [ox, oy] = type === 'tisse_vent' ? [0.1, 0.5] : type === 'faucheuse' ? [0.3, 0.7] : [0.05, 0.5];
  c.save(); c.translate(-w * ox!, -h * oy!); ready(c);
  if (!id) c.drawImage(stock.canvas(p.key), 0, 0);
  else if (BOWS[id]) bow(id, false)(c);
  else HANDS[id]!(c);
  c.restore();
}

/** Une arme seule, pour sa vignette. */
export function armPortrait(type: string, id: string | null, stock: Stock, hidden = false): HTMLCanvasElement {
  const to = document.createElement('canvas'), c = to.getContext('2d')!, k = 2;
  to.width = 120 * k; to.height = 90 * k;
  c.scale(k, k); c.translate(60, 45); c.rotate(-0.5);
  const [dx, dy] = type === 'tisse_vent' ? [-14, 0] : type === 'faucheuse' ? [-24, 14] : [-34, 0], s = type === 'faucheuse' ? 0.86 : type === 'tisse_vent' ? 1.05 : 1.2;
  c.scale(s, s); c.translate(dx!, dy!);
  drawArm(c, type, id, stock);
  if (hidden) shade(to, c);
  return to;
}

/** Le héros en pied, avec sa tenue et son arme. `back` : de dos. */
export function heroPortrait(outfit: string, arm: { type: string; id: string | null } | null, stock: Stock, back = false, hidden = false): HTMLCanvasElement {
  const to = document.createElement('canvas'), c = to.getContext('2d')!, k = 3, l: Look = OUTFITS[outfit]!, hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  to.width = (arm ? 140 : 107.5) * k; to.height = (arm ? 112 : 86) * k;
  c.scale(k, k); c.translate(arm ? 16 : 23, arm ? 38 : 14);
  const part = (draw: (c: C) => void, x = 0, y = 0) => { c.save(); c.translate(x, y); ready(c); draw(c); c.restore(); };
  const sleeve = (x: number, y: number, tx: number, ty: number) => part((d) => { line(d, INK, 13, () => { d.moveTo(x, y); d.lineTo(tx, ty); }); line(d, hex(l.sleeve), 7, () => { d.moveTo(x, y); d.lineTo(tx, ty); }); d.lineWidth = 3; blob(d, tx, ty, 6, 6, hex(l.skin)); });
  const weapon = () => { if (!arm) return; c.save(); c.translate(56, 50); c.rotate(arm.type === 'tisse_vent' ? -0.15 : -0.75); c.scale(0.88, 0.88); drawArm(c, arm.type, arm.id, stock); c.restore(); };
  if (back) { weapon(); sleeve(42, 45, 56, 50); }
  sleeve(18, 45, 8, 56);
  for (const x of [22, 38]) part((d) => blob(d, x, 64, l.hem, 5, l.boot));
  part(l.body);
  if (!back) { weapon(); sleeve(42, 45, 55, 50); }
  part(back ? l.back : l.head);
  if (!back) for (const x of [24, 37]) { c.fillStyle = INK; c.beginPath(); c.ellipse(x, 29, 3, 4.6, 0, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + 1, 27.2, 1, 0, 7); c.fill(); }
  if (hidden) shade(to, c);
  return to;
}
