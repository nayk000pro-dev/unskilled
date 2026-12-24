import type Phaser from 'phaser';
import { blob, eyes, INK, make } from './textures';

/** Taille des images de bâtiments, et point posé au centre de leur emprise au sol. */
export const HOUSE = { width: 300, height: 380, originY: 322 / 380 };

type C = CanvasRenderingContext2D;
type P = readonly [number, number];

export function shape(c: C, points: readonly P[], color: string): void {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.stroke();
}

/** Bloc isométrique : `y` est le coin avant, au sol. */
function block(c: C, x: number, y: number, r: number, h: number, left: string, right: string, top: string): void {
  shape(c, [[x - r, y - r / 2], [x, y], [x, y - h], [x - r, y - r / 2 - h]], left);
  shape(c, [[x + r, y - r / 2], [x, y], [x, y - h], [x + r, y - r / 2 - h]], right);
  shape(c, [[x - r, y - r / 2 - h], [x, y - h], [x + r, y - r / 2 - h], [x, y - r - h]], top);
}

/** Toit à quatre pans, posé sur un bloc de même rayon. `y` est le coin avant du haut des murs. */
function roof(c: C, x: number, y: number, r: number, h: number, left: string, right: string): void {
  const e = r + 13;
  const peak: P = [x, y - r / 2 - h];
  shape(c, [[x - e, y - r / 2 + 3], [x, y + 9], peak], left);
  shape(c, [[x + e, y - r / 2 + 3], [x, y + 9], peak], right);
  // Rangs de tuiles.
  c.save();
  c.lineWidth = 2; c.strokeStyle = 'rgba(43,29,58,0.35)';
  for (const k of [0.3, 0.55, 0.78]) {
    const at = (p: P): P => [p[0] + (peak[0] - p[0]) * k, p[1] + (peak[1] - p[1]) * k];
    const a = at([x - e, y - r / 2 + 3]), b = at([x, y + 9]), d = at([x + e, y - r / 2 + 3]);
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.stroke();
  }
  c.restore();
}

/** Dessine sur un pan de mur : `u` suit le mur vers l'extérieur, `v` monte. */
function onWall(c: C, x: number, y: number, side: -1 | 1, draw: () => void): void {
  c.save();
  c.transform(side, -0.5, 0, 1, x, y);
  draw();
  c.restore();
}

function door(c: C, x: number, y: number, side: -1 | 1, u: number, color: string): void {
  onWall(c, x, y, side, () => {
    c.beginPath(); c.moveTo(u, 0); c.lineTo(u, -38); c.quadraticCurveTo(u + 14, -54, u + 28, -38); c.lineTo(u + 28, 0); c.closePath();
    c.fillStyle = color; c.fill(); c.stroke();
    c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(u + 22, -20, 3, 0, Math.PI * 2); c.fill();
  });
}

function windowAt(c: C, x: number, y: number, side: -1 | 1, u: number, v: number, light: string, size = 22): void {
  onWall(c, x, y, side, () => {
    c.fillStyle = light; c.beginPath(); c.roundRect(u, -v - size, size, size, 4); c.fill(); c.stroke();
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(u + size / 2, -v - size); c.lineTo(u + size / 2, -v); c.moveTo(u, -v - size / 2); c.lineTo(u + size, -v - size / 2); c.stroke(); c.lineWidth = 4;
  });
}

function ground(c: C, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x, y, r, r * 0.52, 0, 0, Math.PI * 2); c.fill();
}

function plank(c: C, x: number, y: number, length: number, angle: number, color: string): void {
  c.save(); c.translate(x, y); c.rotate(angle);
  c.fillStyle = color; c.beginPath(); c.roundRect(-length / 2, -5, length, 10, 3); c.fill(); c.stroke();
  c.restore();
}

function rubble(c: C, list: readonly (readonly [number, number, number])[], color: string): void {
  for (const [x, y, r] of list) blob(c, x, y, r, r * 0.72, color);
}

function sprout(c: C, x: number, y: number, size: number, bloom = ''): void {
  c.save(); c.lineWidth = 3; c.strokeStyle = '#2f6b3f';
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - size); c.stroke();
  c.restore(); c.lineWidth = 2.5;
  blob(c, x - size * 0.4, y - size * 0.55, size * 0.4, size * 0.2, '#8fd06a');
  blob(c, x + size * 0.4, y - size * 0.7, size * 0.4, size * 0.2, '#8fd06a');
  if (bloom) blob(c, x, y - size - 3, size * 0.34, size * 0.34, bloom);
  c.lineWidth = 4;
}

function bottle(c: C, x: number, y: number, color: string): void {
  c.lineWidth = 3;
  c.fillStyle = '#fff8ee'; c.fillRect(x - 3, y - 24, 6, 8); c.strokeRect(x - 3, y - 24, 6, 8);
  blob(c, x, y - 9, 8, 9, color);
  c.lineWidth = 4;
}

function anvil(c: C, x: number, y: number): void {
  c.fillStyle = '#8a5a3c'; c.beginPath(); c.roundRect(x - 13, y - 12, 26, 14, 3); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x - 27, y - 32); c.lineTo(x + 20, y - 32); c.lineTo(x + 20, y - 24); c.lineTo(x + 9, y - 20); c.lineTo(x + 11, y - 12); c.lineTo(x - 11, y - 12); c.lineTo(x - 8, y - 21); c.quadraticCurveTo(x - 22, y - 22, x - 27, y - 32); c.closePath();
  c.fillStyle = '#7d8aa6'; c.fill(); c.stroke();
}

const X = 150, Y = 366;

function forge(c: C, level: number): void {
  ground(c, X, 322, 138, 'rgba(96,74,58,0.5)');
  if (level === 0) {
    block(c, X, 352, 84, 20, '#8d86a0', '#a59fb8', '#6f6884');
    shape(c, [[66, 290], [66, 236], [84, 226], [98, 250], [112, 246], [150, 332], [150, 352], [66, 310]], '#8d86a0');
    plank(c, 188, 296, 120, -0.5, '#9b6a3c'); plank(c, 158, 286, 96, 0.35, '#b98149');
    rubble(c, [[216, 336, 14], [240, 322, 10], [98, 344, 12], [74, 332, 8], [186, 352, 9]], '#a59fb8');
    return;
  }
  // Cheminée derrière le toit.
  const tall = level === 3 ? 44 : 0;
  block(c, X + 54, 236, 20, 96 + tall, '#6f6884', '#8d86a0', '#4a4460');
  if (level === 3) block(c, X + 12, 214, 16, 110, '#6f6884', '#8d86a0', '#4a4460');
  block(c, X, Y - 10, 88, 76, '#a59fb8', '#c0bad0', '#6f6884');
  c.save(); c.lineWidth = 2; c.strokeStyle = 'rgba(43,29,58,0.3)';
  for (const side of [-1, 1] as const) onWall(c, X, Y - 10, side, () => { for (const [u, v] of [[6, 18], [52, 14], [30, 58], [66, 48], [60, 66]] as const) c.strokeRect(u, -v, 16, 9); });
  c.restore();
  door(c, X, Y - 10, 1, 34, '#8a5a3c');
  // Le four : jaune et blanc, jamais orangé comme un danger.
  onWall(c, X, Y - 10, -1, () => {
    c.beginPath(); c.moveTo(24, -4); c.lineTo(24, -32); c.quadraticCurveTo(44, -56, 64, -32); c.lineTo(64, -4); c.closePath();
    c.fillStyle = '#4a4460'; c.fill(); c.stroke();
    c.fillStyle = '#ffd75e'; c.beginPath(); c.moveTo(31, -7); c.quadraticCurveTo(30, -26, 40, -36); c.quadraticCurveTo(42, -26, 48, -30); c.quadraticCurveTo(58, -22, 57, -7); c.closePath(); c.fill();
    c.fillStyle = '#fffbe0'; c.beginPath(); c.ellipse(44, -12, 7, 7, 0, 0, Math.PI * 2); c.fill();
  });
  roof(c, X, Y - 86, 88, 92, '#4a6fa0', '#6f97c9');
  if (level >= 2) {
    // Auvent et râtelier d'armes.
    shape(c, [[236, 262], [290, 288], [252, 312], [198, 284]], '#ffe27a');
    for (const [x, y] of [[290, 288], [252, 312]] as const) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 48); c.stroke(); }
    for (const [i, color] of ['#cfe0ff', '#cfe0ff', '#cfe0ff'].entries()) shape(c, [[258 + i * 11, 350 - i * 6], [255 + i * 11, 318 - i * 6], [260 + i * 11, 308 - i * 6], [265 + i * 11, 318 - i * 6], [262 + i * 11, 350 - i * 6]], color);
    plank(c, 268, 342, 44, -0.5, '#9b6a3c');
  }
  if (level === 3) {
    // Fanion.
    c.beginPath(); c.moveTo(X, 144); c.lineTo(X, 92); c.stroke();
    shape(c, [[X, 92], [X - 44, 104], [X, 118]], '#7c5cc4');
    blob(c, X, 90, 6, 6, '#f2c14e');
  }
}

function jardin(c: C, level: number): void {
  ground(c, X, 322, 138, level === 0 ? 'rgba(96,74,58,0.4)' : 'rgba(122,84,52,0.55)');
  if (level === 0) {
    // Serre effondrée.
    c.strokeStyle = INK;
    for (const [a, b, d, e] of [[84, 330, 90, 240], [90, 240, 150, 214], [150, 356, 150, 250], [216, 330, 206, 268]] as const) { c.lineWidth = 9; c.strokeStyle = INK; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#b9d8c8'; c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 4;
    shape(c, [[92, 252], [120, 238], [112, 280]], 'rgba(200,235,245,0.7)');
    shape(c, [[170, 350], [206, 330], [190, 356]], 'rgba(200,235,245,0.7)');
    for (const [x, y, s] of [[70, 340, 26], [122, 348, 34], [186, 330, 40], [232, 340, 24], [160, 318, 22]] as const) sprout(c, x, y, s);
    return;
  }
  // Cabane au toit de mousse.
  block(c, X - 14, 320, 66, 58, '#c99a62', '#e0b57c', '#8a5a3c');
  door(c, X - 14, 320, 1, 20, '#5f8f5a');
  windowAt(c, X - 14, 320, -1, 24, 20, '#fff0a8');
  roof(c, X - 14, 262, 66, 84, '#4f8f55', '#74b86a');
  for (const [x, y] of [[104, 230], [150, 206], [176, 236], [120, 252]] as const) blob(c, x, y, 6, 5, '#f7b7d2');
  if (level >= 2) {
    // Petite serre de verre, sur la droite.
    const gx = 234, gy = 344;
    block(c, gx, gy, 46, 34, 'rgba(190,232,240,0.85)', 'rgba(222,246,250,0.85)', '#8fd06a');
    sprout(c, gx - 14, gy - 34, 20, '#c58cff'); sprout(c, gx + 12, gy - 36, 24, '#ffe27a');
    shape(c, [[gx - 46, gy - 57], [gx, gy - 34], [gx, gy - 92]], 'rgba(190,232,240,0.55)');
    shape(c, [[gx + 46, gy - 57], [gx, gy - 34], [gx, gy - 92]], 'rgba(222,246,250,0.55)');
  }
  // Rangs de légumes sages.
  shape(c, [[30, 330], [94, 362], [66, 376], [4, 344]], '#7a5434');
  for (const [i, b] of ['#f7b7d2', '#ffffff', '#f7b7d2'].entries()) sprout(c, 32 + i * 20, 348 + i * 9, 20, level >= 2 ? b : '');
  if (level >= 2) for (const [x, y, col] of [[128, 366, '#7fdcc0'], [148, 372, '#c58cff'], [168, 366, '#ffe27a']] as const) bottle(c, x, y, col);
  if (level === 3) {
    // Fleur géante au-dessus du toit.
    c.lineWidth = 13; c.strokeStyle = INK; c.beginPath(); c.moveTo(80, 300); c.quadraticCurveTo(38, 190, 92, 104); c.stroke();
    c.lineWidth = 6; c.strokeStyle = '#5fa06a'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    blob(c, 52, 220, 22, 10, '#8fd06a');
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; blob(c, 94 + Math.cos(a) * 34, 92 + Math.sin(a) * 28, 17, 15, i % 2 ? '#f7b7d2' : '#ffffff'); }
    blob(c, 94, 92, 20, 17, '#ffe27a');
  }
}

function tour(c: C, level: number): void {
  ground(c, X, 322, 124, 'rgba(96,74,58,0.45)');
  if (level === 0) {
    block(c, X, 350, 58, 46, '#a08fb0', '#bdaecb', '#5c4f70');
    shape(c, [[92, 275], [92, 246], [108, 254], [116, 240], [130, 262], [150, 268], [150, 304], [92, 275]], '#a08fb0');
    plank(c, 214, 330, 84, 0.45, '#9b6a3c'); plank(c, 206, 344, 70, -0.2, '#b98149');
    rubble(c, [[76, 346, 13], [98, 362, 9], [238, 316, 11]], '#bdaecb');
    return;
  }
  const height = [0, 96, 146, 178][level]!;
  block(c, X, 350, 58, height, '#a08fb0', '#cbbdd8', '#5c4f70');
  c.save(); c.lineWidth = 2; c.strokeStyle = 'rgba(43,29,58,0.3)';
  for (const side of [-1, 1] as const) onWall(c, X, 350, side, () => { for (let v = 24; v < height - 14; v += 30) { c.strokeRect(8 + (v % 4) * 5, -v, 17, 10); c.strokeRect(36, -v - 14, 14, 9); } });
  c.restore();
  door(c, X, 350, 1, 14, '#5b7f9e');
  windowAt(c, X, 350, -1, 18, 44, '#fff0a8');
  if (level >= 2) windowAt(c, X, 350, 1, 18, 92, '#fff0a8');
  const top = 350 - height;
  if (level >= 2) {
    // Balcon et cartes qui sèchent.
    block(c, X, top + 12, 72, 12, '#8a5a3c', '#b98149', '#d9a566');
    block(c, X, top, 46, 34, '#a08fb0', '#cbbdd8', '#5c4f70');
    roof(c, X, top - 34, 46, 74, '#5a4a9a', '#7c6cc4');
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(X + 62, top - 30); c.quadraticCurveTo(X + 86, top + 40, X + 118, 318); c.stroke(); c.lineWidth = 4;
    for (const [x, y, r] of [[X + 82, top + 30, 0.2], [X + 98, top + 84, 0.1]] as const) { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = '#fff3d6'; c.fillRect(-13, 0, 26, 32); c.strokeRect(-13, 0, 26, 32); c.lineWidth = 2.5; c.strokeStyle = '#d6577f'; c.beginPath(); c.moveTo(-6, 8); c.lineTo(3, 15); c.lineTo(-2, 23); c.stroke(); c.restore(); }
  } else roof(c, X, top, 58, 78, '#5a4a9a', '#7c6cc4');
  if (level === 3) {
    // Longue-vue et étoile.
    c.save(); c.translate(X - 62, top - 2); c.rotate(-2.55);
    c.fillStyle = '#f2c14e'; c.beginPath(); c.roundRect(-8, -9, 44, 18, 4); c.fill(); c.stroke();
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.roundRect(30, -12, 14, 24, 4); c.fill(); c.stroke(); c.restore();
    const y = top - 142;
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 9 : 20; c.lineTo(X + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ffe27a'; c.fill(); c.stroke();
  }
}

function legs(c: C, color: string): void {
  blob(c, 22, 65, 8, 5, color);
  blob(c, 38, 65, 8, 5, color);
}

/** Habitants, bâtiments et décor du refuge. Remplaçables par des sprites sous les mêmes clés. */
export function makeVillage(scene: Phaser.Scene): void {
  for (const [id, draw] of [['forge', forge], ['jardin', jardin], ['tour', tour]] as const) {
    for (let level = 0; level <= 3; level++) make(scene, `${id}_${level}`, HOUSE.width, HOUSE.height, (c) => draw(c, level));
  }
  make(scene, 'puits', 110, 120, (c) => {
    for (const x of [22, 88]) { c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(x - 4, 34, 8, 54, 2); c.fill(); c.stroke(); }
    blob(c, 55, 90, 42, 22, '#a59fb8'); c.fillStyle = '#a59fb8'; c.fillRect(13, 74, 84, 16);
    c.beginPath(); c.moveTo(13, 74); c.lineTo(13, 90); c.moveTo(97, 74); c.lineTo(97, 90); c.stroke();
    blob(c, 55, 74, 42, 20, '#c0bad0'); blob(c, 55, 75, 31, 13, '#3f7fb0');
    shape(c, [[6, 38], [55, 6], [104, 38]], '#6f97c9');
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(55, 38); c.lineTo(55, 58); c.stroke(); c.fillStyle = '#b98149'; c.fillRect(47, 56, 16, 12); c.strokeRect(47, 56, 16, 12);
  });
  make(scene, 'pot', 44, 60, (c) => {
    for (const [x, y, col] of [[12, 20, '#f7b7d2'], [31, 16, '#ffffff'], [22, 9, '#ffe27a']] as const) { c.strokeStyle = '#2f6b3f'; c.lineWidth = 3; c.beginPath(); c.moveTo(22, 36); c.lineTo(x, y); c.stroke(); c.strokeStyle = INK; blob(c, x, y, 7, 7, col); }
    c.lineWidth = 4; shape(c, [[7, 34], [37, 34], [32, 56], [12, 56]], '#b87a52');
  });
  make(scene, 'npc_forge', 72, 80, (c) => {
    c.translate(6, 8); legs(c, '#4a3a34');
    blob(c, 30, 47, 22, 19, '#6d5a86');
    c.fillStyle = '#8a5a3c'; c.beginPath(); c.roundRect(18, 38, 24, 27, 5); c.fill(); c.stroke();
    blob(c, 30, 24, 18, 17, '#d99a6c');
    c.beginPath(); c.moveTo(11, 23); c.quadraticCurveTo(14, 1, 30, 1); c.quadraticCurveTo(46, 1, 49, 23); c.quadraticCurveTo(30, 13, 11, 23); c.closePath(); c.fillStyle = '#5f8fc9'; c.fill(); c.stroke();
    eyes(c, 30, 29, 7, true);
  });
  make(scene, 'npc_jardin', 72, 80, (c) => {
    c.translate(6, 8); legs(c, '#6b4a34');
    shape(c, [[17, 38], [43, 38], [48, 61], [12, 61]], '#5fa06a');
    blob(c, 30, 26, 16, 16, '#f3d3b3');
    for (const [x, y, r] of [[13, 19, 9], [20, 9, 9], [32, 6, 9], [44, 12, 8], [48, 21, 7]] as const) blob(c, x, y, r, r, '#e6e0f0');
    c.fillStyle = '#e6e0f0'; c.beginPath(); c.ellipse(30, 13, 17, 8, 0, 0, Math.PI * 2); c.fill();
    blob(c, 36, -1, 8, 5, '#8fd06a');
    eyes(c, 31, 29, 7, false);
    bottle(c, 54, 56, '#c58cff');
  });
  make(scene, 'npc_tour', 72, 80, (c) => {
    c.translate(6, 8); legs(c, '#5a3b2e');
    blob(c, 30, 48, 17, 16, '#5b7f9e');
    blob(c, 30, 27, 16, 16, '#f6cfa6');
    shape(c, [[8, 21], [14, 8], [30, 3], [46, 8], [52, 21]], '#8a5a3c');
    c.lineWidth = 3; blob(c, 23, 29, 7, 7, '#ffffff'); blob(c, 38, 29, 7, 7, '#ffffff'); c.lineWidth = 4;
    eyes(c, 30.5, 30, 7, false);
    c.save(); c.strokeStyle = '#8a5a3c'; c.beginPath(); c.moveTo(22, 40); c.quadraticCurveTo(26, 36, 30, 40); c.quadraticCurveTo(34, 36, 38, 40); c.stroke(); c.restore();
    c.save(); c.translate(48, 52); c.rotate(-0.5); c.fillStyle = '#fff3d6'; c.beginPath(); c.roundRect(-14, -6, 28, 12, 5); c.fill(); c.stroke(); c.restore();
  });
  // Les six villageois : même silhouette, un détail qui les distingue.
  const person = (id: string, coat: string, skin: string, detail: (c: C) => void, beard = '') => make(scene, `folk_${id}`, 64, 80, (c) => {
    c.translate(2, 8); legs(c, '#5a3b2e');
    shape(c, [[18, 40], [42, 40], [47, 62], [13, 62]], coat);
    blob(c, 30, 28, 15, 15, skin);
    if (beard) { c.beginPath(); c.moveTo(17, 32); c.quadraticCurveTo(30, 60, 43, 32); c.quadraticCurveTo(30, 40, 17, 32); c.closePath(); c.fillStyle = beard; c.fill(); c.stroke(); }
    detail(c);
    eyes(c, 30, 30, 6, false);
  });
  const hair = (c: C, color: string): void => { c.beginPath(); c.arc(30, 25, 16, Math.PI, 0); c.quadraticCurveTo(30, 14, 14, 25); c.closePath(); c.fillStyle = color; c.fill(); c.stroke(); };
  person('margote', '#c98a4b', '#f3d3b3', (c) => { hair(c, '#7a4b9a'); blob(c, 30, 7, 7, 6, '#7a4b9a'); c.fillStyle = '#fff8ee'; c.beginPath(); c.roundRect(22, 43, 16, 18, 3); c.fill(); c.stroke(); });
  person('anselme', '#4f8f9a', '#c98a5c', (c) => { shape(c, [[6, 21], [22, 17], [24, 4], [36, 4], [38, 17], [54, 21]], '#e6c98a'); c.save(); c.lineWidth = 3; c.beginPath(); c.moveTo(24, 38); c.quadraticCurveTo(30, 34, 36, 38); c.stroke(); c.restore(); });
  person('prune', '#d6577f', '#f6cfa6', (c) => { hair(c, '#e6c15a'); for (const x of [11, 49]) blob(c, x, 26, 6, 8, '#e6c15a'); blob(c, 30, 48, 4, 4, '#ffe27a'); });
  person('gedeon', '#7a6a58', '#e8bf98', (c) => { shape(c, [[12, 22], [15, 10], [45, 10], [52, 22]], '#5f6b4a'); }, '#e9e4f2');
  person('celeste', '#3f4a8a', '#a9714b', (c) => { c.beginPath(); c.moveTo(12, 34); c.quadraticCurveTo(8, 4, 30, 4); c.quadraticCurveTo(52, 4, 48, 34); c.quadraticCurveTo(44, 16, 30, 16); c.quadraticCurveTo(16, 16, 12, 34); c.closePath(); c.fillStyle = '#2f3870'; c.fill(); c.stroke(); blob(c, 30, 8, 3.5, 3.5, '#ffe27a'); });
  person('barnabe', '#fff3d6', '#f3c9a5', (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(17, 9, 26, 11, 3); c.fill(); c.stroke(); for (const x of [20, 30, 40]) blob(c, x, 4, 8, 7, '#ffffff'); c.save(); c.lineWidth = 3; c.beginPath(); c.moveTo(21, 38); c.quadraticCurveTo(26, 34, 30, 38); c.quadraticCurveTo(34, 34, 39, 38); c.stroke(); c.restore(); });

  // Joséphine : capuche de fourrure, nez rouge, écharpe jusqu'aux oreilles et bonnet à pompon par-dessus.
  person('josephine', '#c8503f', '#f6cfa6', (c) => {
    c.beginPath(); c.arc(30, 28, 20, Math.PI * 0.86, Math.PI * 0.14); c.quadraticCurveTo(43, 18, 30, 16); c.quadraticCurveTo(17, 18, 12, 36); c.closePath(); c.fillStyle = '#fff3e0'; c.fill(); c.stroke();
    shape(c, [[16, 15], [22, 2], [38, 2], [44, 15]], '#4f8fc0'); blob(c, 30, -1, 6, 5, '#ffffff');
    c.fillStyle = '#ffe27a'; c.beginPath(); c.roundRect(14, 38, 32, 9, 4); c.fill(); c.stroke(); c.beginPath(); c.roundRect(36, 42, 9, 18, 3); c.fill(); c.stroke();
    c.save(); c.lineWidth = 2.5; blob(c, 31, 35, 4, 3.5, '#e8607c'); c.restore();
    for (const x of [12, 48]) blob(c, x, 54, 5, 5, '#4f8fc0');
  });

  // Marcel : bob, lunettes relevées, coup de soleil, chemise à fleurs et bouée-canard.
  person('marcel', '#58b8b4', '#f2a98c', (c) => {
    for (const [x, y] of [[23, 46], [36, 44], [31, 51]] as const) { c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
    shape(c, [[7, 21], [16, 16], [19, 4], [41, 4], [44, 16], [53, 21]], '#fff4dc'); c.lineWidth = 3; c.strokeStyle = '#e58ab5'; c.beginPath(); c.moveTo(18, 13); c.lineTo(42, 13); c.stroke(); c.strokeStyle = INK;
    c.save(); c.lineWidth = 2.5; blob(c, 23, 20, 6, 4.5, '#5a4a86'); blob(c, 37, 20, 6, 4.5, '#5a4a86'); blob(c, 31, 34, 3.6, 3.2, '#e8607c'); c.restore();
    c.beginPath(); c.ellipse(30, 58, 23, 9, 0, 0, 7); c.fillStyle = '#ffd94f'; c.fill(); c.stroke();
    shape(c, [[49, 52], [57, 56], [50, 58]], '#f29a4a'); blob(c, 46, 50, 7, 7, '#ffd94f'); c.fillStyle = INK; c.beginPath(); c.arc(48, 48, 1.8, 0, 7); c.fill();
  });

  person('basile', '#8a5fb8', '#c98a5c', (c) => { shape(c, [[14, 20], [18, 5], [44, 8], [48, 20]], '#4f8f55'); c.lineWidth = 3; c.beginPath(); c.moveTo(42, 10); c.quadraticCurveTo(54, 0, 58, -6); c.quadraticCurveTo(58, 8, 46, 14); c.closePath(); c.fillStyle = '#ffe27a'; c.fill(); c.stroke(); c.lineWidth = 4; });
  person('noisette', '#6f97c9', '#d99a6c', (c) => { hair(c, '#7a4a34'); for (const x of [14, 46]) blob(c, x, 9, 7, 7, '#7a4a34'); });
  person('colin', '#8fbf5a', '#f6cfa6', (c) => { hair(c, '#5a3b2e'); shape(c, [[13, 18], [24, 0], [30, 12], [38, -1], [47, 18]], '#5a3b2e'); });

  // Outils tenus en main, pivot près du manche.
  make(scene, 'balai', 30, 74, (c) => { plank(c, 15, 28, 48, Math.PI / 2, '#b98149'); shape(c, [[9, 48], [21, 48], [27, 70], [3, 70]], '#e6c15a'); c.lineWidth = 2; for (const x of [11, 19]) { c.beginPath(); c.moveTo(15, 54); c.lineTo(x, 69); c.stroke(); } });
  make(scene, 'arrosoir', 58, 42, (c) => { c.lineWidth = 7; c.beginPath(); c.moveTo(34, 26); c.lineTo(52, 12); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#6fa8c9'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(10, 20, 8, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#6fa8c9'; c.beginPath(); c.roundRect(12, 12, 24, 24, 4); c.fill(); c.stroke(); });
  make(scene, 'sac', 34, 38, (c) => { shape(c, [[8, 12], [26, 12], [31, 34], [3, 34]], '#d9b98a'); blob(c, 17, 11, 9, 5, '#ffe27a'); });
  make(scene, 'louche', 30, 56, (c) => { plank(c, 15, 22, 34, Math.PI / 2, '#b98149'); blob(c, 15, 44, 10, 8, '#e8b955'); });
  make(scene, 'bol', 34, 26, (c) => { c.beginPath(); c.moveTo(4, 9); c.quadraticCurveTo(6, 23, 17, 23); c.quadraticCurveTo(28, 23, 30, 9); c.closePath(); c.fillStyle = '#6f97c9'; c.fill(); c.stroke(); blob(c, 17, 9, 13, 5, '#e8b955'); });
  make(scene, 'luth', 72, 36, (c) => { plank(c, 50, 14, 34, -0.2, '#8a5a3c'); blob(c, 22, 20, 18, 13, '#d9a566'); c.fillStyle = INK; c.beginPath(); c.arc(24, 19, 4.5, 0, Math.PI * 2); c.fill(); c.lineWidth = 1.5; c.beginPath(); c.moveTo(12, 22); c.lineTo(64, 11); c.stroke(); });
  make(scene, 'note', 28, 34, (c) => { c.lineWidth = 7; c.beginPath(); c.moveTo(15, 26); c.lineTo(15, 5); c.lineTo(24, 11); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.stroke(); c.strokeStyle = INK; blob(c, 10, 26, 6, 5, '#ffffff'); });
  make(scene, 'zzz', 26, 26, (c) => { for (const [w, col] of [[9, INK], [4, '#ffffff']] as const) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(6, 6); c.lineTo(20, 6); c.lineTo(6, 20); c.lineTo(20, 20); c.stroke(); } });
  // Mobilier du refuge.
  make(scene, 'banc', 96, 52, (c) => { for (const x of [16, 72]) { c.fillStyle = '#8a5a3c'; c.fillRect(x, 26, 9, 20); c.strokeRect(x, 26, 9, 20); } c.fillStyle = '#b98149'; for (const [y, h] of [[4, 9], [22, 11]] as const) { c.beginPath(); c.roundRect(5, y, 86, h, 3); c.fill(); c.stroke(); } });
  make(scene, 'linge', 190, 122, (c) => {
    for (const x of [10, 180]) { c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(x - 4, 10, 8, 106, 2); c.fill(); c.stroke(); }
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(10, 18); c.quadraticCurveTo(95, 42, 180, 18); c.stroke(); c.lineWidth = 4;
    shape(c, [[30, 25], [60, 30], [58, 66], [32, 64]], '#ffffff'); shape(c, [[74, 32], [80, 32], [88, 38], [96, 32], [102, 32], [112, 46], [103, 50], [102, 72], [74, 72], [73, 50], [64, 46]], '#6f97c9');
    shape(c, [[122, 30], [152, 26], [150, 52], [142, 52], [138, 40], [134, 54], [125, 54]], '#d6577f');
  });
  make(scene, 'caisses', 100, 92, (c) => { block(c, 30, 84, 24, 26, '#9b6a3c', '#b98149', '#d9a566'); block(c, 70, 80, 24, 26, '#8a5a3c', '#a8743f', '#cf9a5c'); block(c, 48, 58, 22, 22, '#9b6a3c', '#b98149', '#d9a566'); for (const [x, y, col] of [[42, 24, '#8fd06a'], [54, 22, '#f7b7d2'], [48, 28, '#ffe27a']] as const) blob(c, x, y, 7, 6, col); });
  make(scene, 'fanions', 260, 150, (c) => { for (const x of [6, 254]) { c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(x - 4, 3, 8, 138, 2); c.fill(); c.stroke(); } c.lineWidth = 2.5; c.beginPath(); c.moveTo(4, 6); c.quadraticCurveTo(130, 54, 256, 6); c.stroke(); c.lineWidth = 3; for (let i = 0; i < 8; i++) { const k = (i + 0.7) / 8.4, x = 4 + 252 * k, y = 6 + 96 * k * (1 - k); shape(c, [[x - 10, y], [x + 10, y], [x, y + 20]], ['#d6577f', '#ffe27a', '#6f97c9', '#8fd06a'][i % 4]!); } });

  // Animaux.
  make(scene, 'chien', 78, 64, (c) => {
    c.lineWidth = 10; c.beginPath(); c.moveTo(14, 34); c.quadraticCurveTo(2, 26, 6, 12); c.stroke(); c.lineWidth = 5; c.strokeStyle = '#e0b57c'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    for (const x of [19, 27, 43, 51]) { c.fillStyle = '#e0b57c'; c.beginPath(); c.roundRect(x - 4, 44, 9, 16, 3); c.fill(); c.stroke(); }
    blob(c, 34, 38, 23, 13, '#e0b57c'); c.fillStyle = '#9b6a3c'; c.beginPath(); c.ellipse(28, 33, 10, 6, 0, 0, Math.PI * 2); c.fill();
    blob(c, 56, 22, 14, 13, '#e0b57c'); blob(c, 68, 27, 8, 6, '#fff3d6'); blob(c, 74, 24, 3, 2.5, INK);
    shape(c, [[44, 14], [52, 10], [50, 30], [42, 32]], '#9b6a3c');
    c.fillStyle = INK; c.beginPath(); c.arc(60, 19, 2.4, 0, Math.PI * 2); c.fill();
    shape(c, [[46, 34], [62, 34], [54, 44]], '#d6577f');
  });
  make(scene, 'moineau', 30, 26, (c) => { c.lineWidth = 3; shape(c, [[8, 14], [1, 8], [3, 17]], '#8a6a4c'); blob(c, 14, 16, 9, 7, '#b08a62'); blob(c, 21, 9, 6, 6, '#8a6a4c'); shape(c, [[26, 8], [29, 10], [26, 11]], '#f2c14e'); c.fillStyle = INK; c.beginPath(); c.arc(22, 8, 1.4, 0, Math.PI * 2); c.fill(); });
  make(scene, 'poule', 60, 58, (c) => {
    c.strokeStyle = '#c9933a'; c.lineWidth = 3; c.beginPath(); c.moveTo(24, 46); c.lineTo(24, 55); c.moveTo(33, 46); c.lineTo(33, 55); c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    shape(c, [[14, 34], [3, 18], [14, 22], [18, 14], [24, 28]], '#ffffff');
    blob(c, 28, 35, 18, 14, '#ffffff'); blob(c, 43, 20, 9, 10, '#ffffff');
    c.lineWidth = 3; for (const [x, y] of [[39, 9], [44, 7], [49, 10]] as const) blob(c, x, y, 3.5, 4, '#d6577f');
    shape(c, [[51, 19], [59, 22], [51, 25]], '#f2c14e'); c.fillStyle = INK; c.beginPath(); c.arc(45, 19, 2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(18, 33); c.quadraticCurveTo(27, 44, 35, 33); c.stroke();
  });
  make(scene, 'poussin', 32, 34, (c) => {
    c.lineWidth = 3; blob(c, 14, 20, 10, 9, '#ffe27a'); blob(c, 21, 11, 7, 7, '#ffe27a'); shape(c, [[27, 10], [31, 12], [27, 14]], '#c9933a');
    c.fillStyle = INK; c.beginPath(); c.arc(22, 10, 1.7, 0, Math.PI * 2); c.fill();
  });
  make(scene, 'chat', 66, 56, (c) => {
    c.lineWidth = 9; c.beginPath(); c.moveTo(12, 40); c.quadraticCurveTo(-2, 26, 9, 12); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#a98fb8'; c.stroke(); c.strokeStyle = INK;
    for (const x of [18, 25, 37, 44]) { c.fillStyle = '#a98fb8'; c.beginPath(); c.roundRect(x - 3, 40, 7, 13, 3); c.fill(); c.stroke(); }
    blob(c, 30, 36, 20, 11, '#a98fb8');
    shape(c, [[37, 20], [37, 4], [46, 12]], '#a98fb8'); shape(c, [[62, 20], [62, 4], [53, 12]], '#a98fb8');
    blob(c, 49, 22, 13, 11, '#a98fb8'); c.lineWidth = 2.5;
    c.fillStyle = '#c8f0a8'; for (const x of [45, 55]) { c.beginPath(); c.ellipse(x, 21, 2.8, 3.6, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
    c.beginPath(); c.moveTo(47, 27); c.lineTo(50, 29); c.lineTo(53, 27); c.moveTo(22, 28); c.lineTo(22, 34); c.moveTo(29, 27); c.lineTo(29, 33); c.stroke();
  });
  make(scene, 'papillon', 26, 22, (c) => { c.lineWidth = 2.5; for (const s of [-1, 1]) { blob(c, 13 + s * 6, 8, 6, 6, '#ffffff'); blob(c, 13 + s * 5, 16, 4, 4, '#f7b7d2'); } c.beginPath(); c.moveTo(13, 5); c.lineTo(13, 19); c.stroke(); });

  // Glaçon, pingouin repenti, et son bonnet.
  make(scene, 'glacon', 56, 66, (c) => {
    blob(c, 21, 60, 7, 4, '#ffb43d'); blob(c, 35, 60, 7, 4, '#ffb43d');
    blob(c, 28, 38, 19, 22, '#3b4a78'); blob(c, 31, 42, 12, 16, '#f6f8ff');
    shape(c, [[12, 30], [3, 46], [12, 48]], '#2f3b63'); shape(c, [[45, 30], [53, 45], [45, 47]], '#2f3b63');
    c.fillStyle = '#f6f8ff'; c.beginPath(); c.ellipse(32, 25, 10, 8, 0, 0, 7); c.fill();
    shape(c, [[36, 25], [48, 29], [36, 32]], '#ffb43d'); eyes(c, 32, 23, 5, false);
    shape(c, [[13, 17], [20, 6], [36, 6], [43, 17]], '#d6577f'); c.lineWidth = 3; blob(c, 28, 5, 5, 4, '#ffffff');
  });
  // Campement des Neiges : plaque de neige, igloo, et ce que les quêtes y ajoutent.
  make(scene, 'neige_sol', 380, 210, (c) => {
    c.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, r = 1 + 0.05 * Math.sin(a * 5) + 0.04 * Math.sin(a * 8 + 1); c.lineTo(190 + Math.cos(a) * 168 * r, 105 + Math.sin(a) * 86 * r); }
    c.closePath(); c.fillStyle = '#eef6ff'; c.fill(); c.strokeStyle = '#a9c3df'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#d3e4f5'; for (const [x, y, r] of [[90, 120, 26], [250, 70, 30], [220, 150, 22], [140, 66, 18]] as const) { c.beginPath(); c.ellipse(x, y, r, r * 0.32, 0, 0, 7); c.fill(); }
    c.strokeStyle = INK; c.lineWidth = 4;
  });
  make(scene, 'igloo_refuge', 180, 140, (c) => {
    c.beginPath(); c.moveTo(14, 112); c.bezierCurveTo(10, -14, 156, -14, 152, 112); c.quadraticCurveTo(83, 142, 14, 112); c.closePath(); c.fillStyle = '#eef6ff'; c.fill(); c.stroke();
    c.save(); c.clip(); c.fillStyle = '#cfe0f3'; c.beginPath(); c.ellipse(140, 90, 46, 90, 0.2, 0, 7); c.fill();
    c.strokeStyle = '#8fa9cc'; c.lineWidth = 2.5;
    for (const y of [44, 72, 98]) { c.beginPath(); c.moveTo(4, y - 6); c.quadraticCurveTo(83, y + 22, 164, y - 6); c.stroke(); }
    for (const [x, y] of [[60, 24], [102, 24], [36, 54], [80, 60], [126, 54], [24, 84], [62, 90], [142, 80]] as const) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + (x - 83) * 0.05, y + 24); c.stroke(); }
    c.restore();
    c.beginPath(); c.moveTo(30, 126); c.bezierCurveTo(26, 62, 92, 62, 90, 130); c.quadraticCurveTo(60, 140, 30, 126); c.closePath(); c.fillStyle = '#dcebfa'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(42, 127); c.bezierCurveTo(40, 80, 80, 80, 78, 130); c.quadraticCurveTo(60, 135, 42, 127); c.closePath(); c.fillStyle = '#33406b'; c.fill(); c.stroke();
    // Cheminée optimiste et petit drapeau.
    c.lineWidth = 6; c.beginPath(); c.moveTo(112, 22); c.lineTo(112, -2 + 4); c.stroke(); c.lineWidth = 3; shape(c, [[113, 2], [140, 9], [113, 17]], '#d6577f');
  });
  make(scene, 'luge', 100, 58, (c) => {
    c.lineWidth = 9; c.beginPath(); c.moveTo(8, 50); c.lineTo(78, 50); c.quadraticCurveTo(96, 48, 92, 28); c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#c9ced8'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    for (const x of [22, 62]) { c.fillStyle = '#8a5a3c'; c.fillRect(x, 34, 8, 14); c.strokeRect(x, 34, 8, 14); }
    c.fillStyle = '#d6577f'; c.beginPath(); c.roundRect(8, 24, 76, 11, 4); c.fill(); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(82, 28); c.quadraticCurveTo(98, 8, 74, 12); c.stroke();
  });
  const mitten = (c: C, x: number, y: number, color: string): void => { c.save(); c.translate(x, y); c.lineWidth = 3; blob(c, 11, 4, 6, 5, color); blob(c, 0, 4, 10, 13, color); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-10, -14, 20, 8, 3); c.fill(); c.stroke(); c.restore(); };
  make(scene, 'moufle', 44, 44, (c) => mitten(c, 18, 22, '#4f8fc0'));
  make(scene, 'moufles', 130, 92, (c) => {
    for (const x of [8, 122]) { c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(x - 4, 8, 8, 78, 2); c.fill(); c.stroke(); }
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(8, 14); c.quadraticCurveTo(65, 34, 122, 14); c.stroke();
    mitten(c, 32, 38, '#4f8fc0'); mitten(c, 62, 42, '#d6577f'); mitten(c, 92, 38, '#8fbf5a');
  });
  make(scene, 'bonhomme_poli', 74, 100, (c) => {
    c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(36 + s * 18, 58); c.lineTo(36 + s * 32, s < 0 ? 66 : 38); c.stroke(); } c.lineWidth = 4;
    blob(c, 36, 78, 24, 19, '#f2f8ff'); blob(c, 36, 55, 18, 15, '#f2f8ff'); blob(c, 36, 32, 15, 14, '#f2f8ff');
    eyes(c, 36, 30, 6, false); shape(c, [[36, 34], [55, 38], [36, 40]], '#f0913f');
    c.fillStyle = '#5fa06a'; c.beginPath(); c.roundRect(20, 43, 32, 8, 4); c.fill(); c.stroke();
    blob(c, 36, 19, 19, 5, '#7d7694'); c.fillStyle = '#7d7694'; c.beginPath(); c.roundRect(24, 4, 24, 15, 4); c.fill(); c.stroke();
    c.fillStyle = INK; for (const y of [58, 72, 82]) { c.beginPath(); c.arc(38, y, 2.3, 0, 7); c.fill(); }
  });
  make(scene, 'foyer', 84, 78, (c) => {
    for (const [x, y] of [[14, 62], [28, 70], [46, 72], [64, 68], [74, 60]] as const) blob(c, x, y, 9, 6, '#a59fb8');
    plank(c, 42, 60, 52, 0.35, '#8a5a3c'); plank(c, 42, 60, 52, -0.35, '#9b6a3c');
    c.beginPath(); c.moveTo(20, 56); c.quadraticCurveTo(16, 34, 30, 26); c.quadraticCurveTo(32, 36, 38, 30); c.quadraticCurveTo(36, 12, 48, 4); c.quadraticCurveTo(50, 24, 60, 30); c.quadraticCurveTo(70, 44, 60, 57); c.quadraticCurveTo(42, 66, 20, 56); c.closePath(); c.fillStyle = '#ffb43d'; c.fill(); c.stroke();
    c.fillStyle = '#fff0a8'; c.beginPath(); c.moveTo(30, 54); c.quadraticCurveTo(30, 42, 42, 32); c.quadraticCurveTo(54, 44, 52, 55); c.quadraticCurveTo(42, 60, 30, 54); c.fill();
  });

  // Pincette, crabe repenti, et son nœud papillon.
  make(scene, 'pincette', 72, 58, (c) => {
    c.translate(-1, 0);
    c.lineWidth = 5; for (const s of [-1, 1]) for (const k of [0, 1, 2]) { c.beginPath(); c.moveTo(37 + s * 13, 38 + k * 3); c.lineTo(37 + s * (25 - k * 3), 38 + k * 5); c.lineTo(37 + s * (28 - k * 5), 49 + k * 2); c.stroke(); }
    c.lineWidth = 4;
    for (const s of [-1, 1]) { blob(c, 37 + s * 25, 24, 8, 8, '#f08fae'); shape(c, [[37 + s * 25, 24], [37 + s * 21, 12], [37 + s * 29, 12]], '#3b2a50'); c.beginPath(); c.moveTo(37 + s * 8, 26); c.lineTo(37 + s * 8, 15); c.stroke(); }
    blob(c, 37, 36, 20, 13, '#f08fae');
    for (const s of [-1, 1]) { blob(c, 37 + s * 8, 13, 7, 7, '#ffffff'); c.fillStyle = INK; c.beginPath(); c.arc(37 + s * 7 + 1, 14, 3, 0, 7); c.fill(); }
    c.save(); c.lineWidth = 3; c.beginPath(); c.moveTo(31, 33); c.quadraticCurveTo(37, 39, 43, 33); c.stroke();
    shape(c, [[37, 45], [26, 39], [26, 51]], '#6f97c9'); shape(c, [[37, 45], [48, 39], [48, 51]], '#6f97c9'); blob(c, 37, 45, 3.5, 3.5, '#ffe27a'); c.restore();
  });
  // Campement de la Plage : carré de sable, cabine rayée, et ce que les quêtes y ajoutent.
  make(scene, 'sable_sol', 350, 196, (c) => {
    c.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, r = 1 + 0.04 * Math.sin(a * 4 + 1) + 0.04 * Math.sin(a * 7); c.lineTo(175 + Math.cos(a) * 156 * r, 98 + Math.sin(a) * 82 * r); }
    c.closePath(); c.fillStyle = '#f0d6a2'; c.fill(); c.strokeStyle = '#cda868'; c.lineWidth = 5; c.stroke();
    c.strokeStyle = '#dcbb80'; c.lineWidth = 4; for (const [x, y, w] of [[80, 84, 40], [210, 50, 46], [150, 142, 50], [250, 116, 34]] as const) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 4, y - 7, x + w / 2, y); c.quadraticCurveTo(x + w * 0.75, y + 7, x + w, y); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 3; blob(c, 118, 60, 5, 4, '#f7b7d2'); blob(c, 268, 86, 5, 4, '#ffffff'); c.lineWidth = 4;
  });
  make(scene, 'cabine', 120, 164, (c) => {
    const left: P[] = [[14, 58], [58, 80], [58, 154], [14, 132]], right: P[] = [[58, 80], [102, 58], [102, 132], [58, 154]];
    shape(c, left, '#fff4dc'); shape(c, right, '#e6d5b4');
    c.save(); c.lineWidth = 0.1;
    for (let k = 0; k < 4; k += 2) for (const [side, x0, tilt, color] of [[left, 14, 0.5, '#6fb7d9'], [right, 58, -0.5, '#5596ba']] as const) { const x = x0 + k * 11, y = side[0]![1] + (x - x0) * tilt; c.fillStyle = color; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 11, y + 11 * tilt); c.lineTo(x + 11, y + 11 * tilt + 74); c.lineTo(x, y + 74); c.fill(); }
    c.restore();
    for (const side of [left, right]) { c.beginPath(); for (const [x, y] of side) c.lineTo(x, y); c.closePath(); c.stroke(); }
    // Porte à cœur, et maillot qui sèche.
    shape(c, [[24, 82], [47, 93], [47, 148], [24, 137]], '#e58ab5'); c.fillStyle = '#fff4dc'; c.beginPath(); c.moveTo(35, 112); c.bezierCurveTo(24, 100, 32, 94, 35.5, 102); c.bezierCurveTo(40, 98, 46, 108, 35, 112); c.fill();
    c.lineWidth = 3; shape(c, [[70, 98], [90, 88], [92, 104], [83, 104], [80, 110], [71, 114]], '#ffe27a'); c.lineWidth = 4;
    shape(c, [[4, 58], [58, 86], [58, 42], [36, 18]], '#f28fb5'); shape(c, [[58, 86], [112, 58], [80, 18], [36, 18], [58, 42]], '#d6779f');
    c.lineWidth = 5; c.beginPath(); c.moveTo(58, 18); c.lineTo(58, 2); c.stroke(); c.lineWidth = 3; shape(c, [[59, 2], [82, 8], [59, 14]], '#ffe27a');
  });
  make(scene, 'transat', 104, 84, (c) => {
    c.lineWidth = 9; for (const color of [INK, '#c08a55']) { c.strokeStyle = color; c.beginPath(); c.moveTo(12, 14); c.lineTo(74, 78); c.moveTo(38, 78); c.lineTo(62, 44); c.lineTo(98, 56); c.moveTo(94, 56); c.lineTo(94, 78); c.stroke(); c.lineWidth = 4; }
    c.strokeStyle = INK; c.beginPath(); c.moveTo(6, 10); c.lineTo(26, 6); c.quadraticCurveTo(50, 46, 100, 42); c.lineTo(94, 58); c.quadraticCurveTo(40, 66, 6, 10); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.save(); c.clip();
    c.strokeStyle = '#58b8b4'; c.lineWidth = 7; for (const d of [18, 40, 62, 84]) { c.beginPath(); c.moveTo(d - 14, d + 14); c.lineTo(d + 14, d * 0.55 - 14); c.stroke(); } c.restore(); c.stroke();
  });
  const shell = (c: C, x: number, y: number, k: number, color: string): void => {
    c.save(); c.translate(x, y); c.scale(k, k); c.lineWidth = 3.5 / k;
    shape(c, [[-6, 12], [6, 12], [4, 6], [-4, 6]], color); c.beginPath(); c.moveTo(0, 11); c.quadraticCurveTo(-20, 4, -16, -8); c.quadraticCurveTo(-8, -18, 0, -15); c.quadraticCurveTo(8, -18, 16, -8); c.quadraticCurveTo(20, 4, 0, 11); c.closePath(); c.fillStyle = color; c.fill(); c.stroke();
    c.lineWidth = 2 / k; for (const d of [-9, 0, 9]) { c.beginPath(); c.moveTo(0, 8); c.lineTo(d, -9); c.stroke(); } c.restore();
  };
  make(scene, 'coquillage', 48, 44, (c) => shell(c, 23, 23, 1.15, '#f7b7d2'));
  make(scene, 'coquillages', 130, 92, (c) => {
    for (const x of [8, 122]) { c.fillStyle = '#c08a55'; c.beginPath(); c.roundRect(x - 4, 8, 8, 78, 2); c.fill(); c.stroke(); }
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(8, 14); c.quadraticCurveTo(65, 34, 122, 14); c.stroke();
    for (const [x, y, color] of [[34, 20, '#f7b7d2'], [65, 24, '#fff4dc'], [96, 20, '#b99af0']] as const) { c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 14); c.stroke(); shell(c, x, y + 26, 0.85, color); }
  });
  make(scene, 'chateau_poli', 96, 96, (c) => {
    const S = '#f3d79c';
    c.lineWidth = 3; c.beginPath(); c.moveTo(47, 30); c.lineTo(47, 4); c.stroke(); shape(c, [[48, 4], [70, 10], [48, 17]], '#9ee06a'); c.lineWidth = 4;
    const tower = (x: number, y: number, w: number, h: number) => { const q = (w - 4) / 5, p: P[] = [[x, y + h], [x + 2, y - 7]]; for (let i = 0; i < 2; i++) p.push([x + 2 + q * (2 * i + 1), y - 7], [x + 2 + q * (2 * i + 1), y], [x + 2 + q * (2 * i + 2), y], [x + 2 + q * (2 * i + 2), y - 7]); p.push([x + w - 2, y - 7], [x + w, y + h]); shape(c, p, S); };
    tower(30, 36, 34, 40); tower(6, 52, 27, 36); tower(61, 52, 27, 36);
    c.beginPath(); c.moveTo(4, 90); c.quadraticCurveTo(12, 68, 26, 68); c.lineTo(68, 68); c.quadraticCurveTo(82, 68, 90, 90); c.closePath(); c.fillStyle = S; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(36, 90); c.lineTo(36, 82); c.quadraticCurveTo(47, 68, 58, 82); c.lineTo(58, 90); c.closePath(); c.fillStyle = '#7a4b6a'; c.fill(); c.stroke();
    eyes(c, 47, 49, 6, false); c.lineWidth = 2.5; c.beginPath(); c.moveTo(43, 56); c.quadraticCurveTo(47, 60, 51, 56); c.stroke(); shell(c, 18, 80, 0.45, '#f7b7d2'); shell(c, 78, 80, 0.45, '#ffffff');
  });
  make(scene, 'piscine', 170, 104, (c) => {
    blob(c, 85, 66, 80, 34, '#e58ab5'); c.save(); c.beginPath(); c.ellipse(85, 66, 78, 32, 0, 0, 7); c.clip(); c.fillStyle = '#fff4dc'; for (let i = 0; i < 6; i++) c.fillRect(8 + i * 28, 30, 13, 74); c.restore();
    c.beginPath(); c.ellipse(85, 66, 80, 34, 0, 0, 7); c.stroke();
    blob(c, 85, 55, 80, 33, '#f7b7d2'); blob(c, 85, 55, 64, 24, '#5fb7e8');
    c.save(); c.strokeStyle = '#d8f4ff'; c.lineWidth = 3.5; for (const [x, y, w] of [[42, 52, 24], [58, 68, 30], [104, 64, 24]] as const) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y + 6, x + w, y); c.stroke(); } c.restore();
    // Le canard. Il a réservé.
    blob(c, 92, 47, 19, 12, '#ffd94f'); shape(c, [[73, 46], [67, 34], [82, 38]], '#ffd94f'); shape(c, [[115, 26], [128, 30], [115, 34]], '#f29a4a'); blob(c, 105, 28, 12, 11, '#ffd94f'); c.fillStyle = INK; c.beginPath(); c.arc(109, 25, 2.4, 0, 7); c.fill();
  });
  make(scene, 'coco', 34, 40, (c) => { c.lineWidth = 3; c.beginPath(); c.moveTo(18, 18); c.lineTo(26, 3); c.stroke(); shape(c, [[4, 12], [13, 3], [18, 14]], '#e58ab5'); c.beginPath(); c.arc(17, 22, 13, -0.35, Math.PI + 0.35); c.closePath(); c.fillStyle = '#9b6a3c'; c.fill(); c.stroke(); blob(c, 17, 18, 12, 4.5, '#ffffff'); });

  // Objets perdus, puis rendus au refuge.
  make(scene, 'ballon', 50, 96, (c) => {
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(25, 54); c.quadraticCurveTo(18, 72, 26, 92); c.stroke(); c.lineWidth = 4;
    blob(c, 25, 28, 20, 24, '#f28fb5'); shape(c, [[20, 57], [30, 57], [25, 50]], '#f28fb5');
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.ellipse(17, 19, 4, 7, 0.5, 0, Math.PI * 2); c.fill(); eyes(c, 27, 29, 5, false);
  });
  make(scene, 'brouette', 96, 66, (c) => {
    c.lineWidth = 9; c.beginPath(); c.moveTo(6, 26); c.lineTo(42, 40); c.lineTo(36, 58); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#b98149'; c.stroke(); c.strokeStyle = INK;
    blob(c, 74, 50, 12, 12, '#8b9cb8'); blob(c, 74, 50, 4, 4, '#4a4460');
    shape(c, [[24, 18], [90, 18], [74, 44], [38, 44]], '#9b6a3c');
    for (const [x, col] of [[38, '#8fd06a'], [54, '#f7b7d2'], [70, '#ffe27a']] as const) blob(c, x, 14, 10, 8, col);
  });
  make(scene, 'marmite', 84, 84, (c) => {
    for (const [x, y, a] of [[22, 74, 0.4], [60, 74, -0.4]] as const) plank(c, x, y, 34, a, '#9b6a3c');
    blob(c, 42, 46, 32, 26, '#5b5470'); blob(c, 42, 26, 30, 11, '#7d7694'); blob(c, 42, 27, 23, 7, '#e8b955');
    for (const s of [-1, 1]) { c.beginPath(); c.arc(42 + s * 32, 40, 7, 0, Math.PI * 2); c.stroke(); }
  });
  make(scene, 'etoile', 48, 48, (c) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 9 : 20; c.lineTo(24 + Math.cos(a) * r, 24 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ffe27a'; c.fill(); c.stroke(); c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(24, 25, 5, 0, Math.PI * 2); c.fill(); });
  make(scene, 'lampe', 40, 110, (c) => {
    c.fillStyle = '#6d5a86'; c.beginPath(); c.roundRect(16, 34, 8, 72, 3); c.fill(); c.stroke();
    c.fillStyle = '#fff6b8'; c.beginPath(); c.roundRect(8, 14, 24, 26, 6); c.fill(); c.stroke(); shape(c, [[4, 15], [20, 3], [36, 15]], '#4a4460');
    c.fillStyle = '#b8f07a'; for (const [x, y] of [[15, 30], [24, 24], [19, 21]] as const) { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
  });
  make(scene, 'potager', 150, 84, (c) => {
    shape(c, [[4, 42], [75, 6], [146, 42], [75, 78]], '#7a5434');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = 75 + (i - j) * 23, y = 26 + (i + j) * 11.5; c.lineWidth = 3; blob(c, x, y + 4, 7, 6, '#f0b85a'); for (const s of [-5, 0, 5]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y - 13); c.stroke(); c.strokeStyle = '#8fd06a'; c.lineWidth = 2; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; } }
  });
  make(scene, 'marteau', 26, 56, (c) => { c.fillStyle = '#b98149'; c.fillRect(10, 14, 6, 38); c.strokeRect(10, 14, 6, 38); c.fillStyle = '#8b9cb8'; c.beginPath(); c.roundRect(2, 3, 22, 14, 3); c.fill(); c.stroke(); });
  make(scene, 'enclume', 60, 46, (c) => anvil(c, 33, 42));
  make(scene, 'chaudron', 62, 60, (c) => {
    plank(c, 31, 52, 44, 0.1, '#9b6a3c'); blob(c, 31, 33, 23, 18, '#5b5470'); blob(c, 31, 19, 21, 8, '#7d7694'); blob(c, 31, 20, 16, 5, '#c58cff');
  });
  make(scene, 'coeur', 26, 24, (c) => { c.lineWidth = 3; c.beginPath(); c.moveTo(13, 21); c.bezierCurveTo(-4, 9, 5, -2, 13, 7); c.bezierCurveTo(21, -2, 30, 9, 13, 21); c.closePath(); c.fillStyle = '#f28fb5'; c.fill(); c.stroke(); });
  make(scene, 'halo', 220, 220, (c) => { const g = c.createRadialGradient(110, 110, 6, 110, 110, 108); g.addColorStop(0, 'rgba(255,236,160,0.75)'); g.addColorStop(0.4, 'rgba(255,220,130,0.28)'); g.addColorStop(1, 'rgba(255,220,130,0)'); c.fillStyle = g; c.fillRect(0, 0, 220, 220); });
}
