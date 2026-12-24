import type Phaser from 'phaser';
import { claw, CRAB, CREAM, slices } from './beach-art';
import { scarf, SHADE, SNOW } from './snow-art';
import { blob, ELEMENT_CSS, eyes, INK, lids, make, shape, shout, type Layer } from './textures';

type Ctx = CanvasRenderingContext2D;
/** Pivot d'un morceau dans le dessin complet, puis le morceau qui le porte : `corps` par défaut, `''` pour ce qui reste au sol. */
export type Pivot = readonly [number, number, string?];
export interface Puppet {
  joints: Record<string, Pivot>;
  /** Angle du bras levé, puis ramené, vers l'extérieur. */
  up?: number;
  down?: number;
  /** Ce qui flotte : amplitude en degrés. */
  soft?: Record<string, number>;
  /** Part de l'inclinaison que suit un corps large, qui ne doit pas quitter le sol. */
  stiff?: number;
}
export interface Built extends Puppet { w: number; h: number; pad: number; parts: { id: string; frame: string; x: number; y: number; w: number; h: number }[] }
/** Les monstres articulés, par image. */
export const PUPPETS = new Map<string, Built>();
export const ATLAS = 'monstres';

const waiting: { key: string; built: Built; ids: string[]; draw: (c: Ctx, on: Layer) => void }[] = [];

/** Dessine l'image entière, et retient ses morceaux pour la planche commune. `pad` élargit le cadre pour les bras. */
function puppet(scene: Phaser.Scene, key: string, w: number, h: number, pad: number, rig: Puppet, draw: (c: Ctx, on: Layer) => void): void {
  const ids: string[] = [];
  make(scene, key, w + pad * 2, h, (c) => { c.translate(pad, 0); draw(c, (id, piece, extra) => { ids.push(id); if (!extra) { c.save(); piece(); c.restore(); } }); });
  waiting.push({ key, ids, draw, built: { ...rig, w: w + pad * 2, h, pad, parts: [] } });
}

/** Range tous les morceaux sur une seule planche : une mêlée entière se dessine sans changer d'image. */
function pack(scene: Phaser.Scene): void {
  const scratch = document.createElement('canvas'), s = scratch.getContext('2d', { willReadFrequently: true })!, W = 1024;
  const cut: { at: Built; id: string; frame: string; x: number; y: number; w: number; h: number; image: HTMLCanvasElement }[] = [];
  for (const { key, built, ids, draw } of waiting) for (const id of ids) {
    scratch.width = built.w; scratch.height = built.h;
    s.lineJoin = s.lineCap = 'round'; s.lineWidth = 4; s.strokeStyle = INK; s.translate(built.pad, 0);
    draw(s, (q, piece) => { if (q === id) { s.save(); piece(); s.restore(); } });
    const data = s.getImageData(0, 0, built.w, built.h).data;
    let left = built.w, top = built.h, right = -1, bottom = -1;
    for (let y = 0; y < built.h; y++) for (let x = 0; x < built.w; x++) if (data[(y * built.w + x) * 4 + 3]! > 0) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
    if (right < 0) continue;
    const w = right - left + 1, h = bottom - top + 1, image = document.createElement('canvas');
    image.width = w; image.height = h; image.getContext('2d')!.drawImage(scratch, -left, -top);
    cut.push({ at: built, id, frame: `${key}#${id}`, x: left, y: top, w, h, image });
  }
  const spots = new Map<string, [number, number]>();
  let x = 2, y = 2, row = 0;
  for (const p of [...cut].sort((a, b) => b.h - a.h)) {
    if (x + p.w + 2 > W) { x = 2; y += row + 3; row = 0; }
    spots.set(p.frame, [x, y]); x += p.w + 3; row = Math.max(row, p.h);
  }
  const tex = scene.textures.exists(ATLAS) ? null : scene.textures.createCanvas(ATLAS, W, y + row + 2);
  for (const p of cut) {
    const [px, py] = spots.get(p.frame)!;
    if (tex) { tex.context.drawImage(p.image, px, py); tex.add(p.frame, 0, px, py, p.w, p.h); }
    p.at.parts.push({ id: p.id, frame: p.frame, x: p.x, y: p.y, w: p.w, h: p.h });
  }
  tex?.refresh();
  for (const { key, built } of waiting) PUPPETS.set(key, built);
  waiting.length = 0;
}

/** Bras : une épaule, un coude souple, une main ronde. */
function limb(c: Ctx, x: number, y: number, dx: number, dy: number, color: string, hand = color, r = 5): void {
  for (const [w, k] of [[9.5, INK], [4, color]] as const) { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx * 0.9, y + dy * 0.2, x + dx, y + dy); c.stroke(); }
  c.strokeStyle = INK; c.lineWidth = 3.5; blob(c, x + dx, y + dy, r, r, hand);
}
const arms = (c: Ctx, on: Layer, l: readonly [number, number], r: readonly [number, number], color: string, hand = color, dx = 9, dy = 11, size = 5): void => {
  on('brasG', () => limb(c, l[0], l[1], -dx, dy, color, hand, size)); on('brasD', () => limb(c, r[0], r[1], dx, dy, color, hand, size));
};
const feet = (c: Ctx, on: Layer, l: number, r: number, y: number, rx: number, ry: number, color: string): void => { on('piedG', () => blob(c, l, y, rx, ry, color)); on('piedD', () => blob(c, r, y, rx, ry, color)); };

/** Visage : yeux ouverts, clos ou plissés, bouche au repos ou grande ouverte. */
function face(c: Ctx, on: Layer, o: { x: number; y: number; gap: number; skin: string; r?: number; eyes?: () => void; mouth?: () => void; cry: readonly [number, number, number, number] }): void {
  const at = [[o.x - o.gap, o.y], [o.x + o.gap, o.y]] as const;
  on('yeux', o.eyes ?? (() => eyes(c, o.x, o.y, o.gap, true)));
  c.save(); c.lineWidth = 3; lids(c, on, at, o.r ?? 4.6, o.skin); c.restore();
  if (o.mouth) on('bouche', o.mouth);
  on('cri', () => { c.lineWidth = 3; shout(c, ...o.cry); }, true);
}

export function makeMonsters(scene: Phaser.Scene): void {
  potager(scene); neiges(scene); plage(scene); nids(scene);
  pack(scene);
}

function potager(scene: Phaser.Scene): void {
  const leaves = (c: Ctx, on: Layer, x: number, y: number) => { for (const [id, dx, dy, rot, col] of [['feuilleG', -9, 12, -0.6, '#4ea85a'], ['feuilleD', 9, 12, 0.6, '#4ea85a'], ['feuille', 0, 8, 0, '#67c46b']] as const) on(id, () => { c.translate(x + dx, y + dy); c.rotate(rot); blob(c, 0, 0, 6, 12, col); }); };
  puppet(scene, 'navet', 60, 72, 14, { joints: { corps: [30, 65], piedG: [20, 65, ''], piedD: [40, 65, ''], brasG: [11, 47], brasD: [49, 47], feuilleG: [26, 29], feuilleD: [34, 29], feuille: [30, 26], yeux: [30, 46], cri: [30, 58] }, soft: { feuilleG: 15, feuilleD: 15, feuille: 11 } }, (c, on) => {
    leaves(c, on, 30, 8);
    feet(c, on, 20, 40, 65, 7, 4, '#c9b8e8');
    on('corps', () => {
      blob(c, 30, 45, 22, 21, '#f4ecff');
      c.beginPath(); c.ellipse(30, 45, 20, 19, 0, 0, Math.PI * 2); c.clip();
      c.fillStyle = '#a66bd1'; c.beginPath(); c.ellipse(30, 26, 26, 13, 0, 0, Math.PI * 2); c.fill();
    });
    arms(c, on, [11, 48], [49, 48], '#e2d3f5');
    face(c, on, { x: 30, y: 46, gap: 8, skin: '#f4ecff', cry: [30, 58, 6.5, 5], mouth: () => { c.beginPath(); c.arc(30, 59, 6, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); } });
  });

  // Navet cousu d'or : doré, rapiécé, des pièces plein les poches.
  puppet(scene, 'navet_dor', 64, 74, 14, { joints: { corps: [32, 67], piedG: [21, 67, ''], piedD: [43, 67, ''], brasG: [10, 48], brasD: [54, 48], feuilleG: [28, 30], feuilleD: [36, 30], feuille: [32, 27], yeux: [32, 44], cri: [32, 57] }, soft: { feuilleG: 16, feuilleD: 16, feuille: 12 } }, (c, on) => {
    leaves(c, on, 32, 9);
    feet(c, on, 21, 43, 67, 7, 4, '#c98f1e');
    on('corps', () => {
      blob(c, 32, 46, 24, 22, '#f7cf4a');
      c.fillStyle = '#fff0a6'; c.beginPath(); c.ellipse(23, 36, 7, 5, -0.6, 0, Math.PI * 2); c.fill();
      c.lineWidth = 2.5; c.fillStyle = '#e0a52b'; c.beginPath(); c.roundRect(38, 50, 12, 10, 2); c.fill(); c.stroke();
      for (const x of [13, 18, 23]) { c.beginPath(); c.moveTo(x, 54); c.lineTo(x + 2, 60); c.stroke(); }
      c.beginPath(); c.moveTo(11, 57); c.lineTo(27, 57); c.stroke();
    });
    arms(c, on, [10, 48], [54, 48], '#e0a52b', '#f7cf4a');
    // Yeux ronds et bouche ouverte : il a peur.
    face(c, on, { x: 32, y: 44, gap: 8, r: 6, skin: '#f7cf4a', cry: [32, 57, 7, 6], eyes: () => { for (const x of [24, 40]) { blob(c, x, 44, 5, 6, '#ffffff'); c.fillStyle = INK; c.beginPath(); c.arc(x, 45, 2.4, 0, 7); c.fill(); } }, mouth: () => { c.fillStyle = INK; c.beginPath(); c.ellipse(32, 56, 4, 5, 0, 0, Math.PI * 2); c.fill(); } });
  });

  puppet(scene, 'escargot', 76, 72, 6, { stiff: 0.45, joints: { corps: [36, 66], coquille: [30, 56], canon: [36, 26, 'coquille'], antenneG: [60, 40], antenneD: [66, 42], yeux: [62, 50], cri: [65, 59] }, soft: { antenneG: 16, antenneD: 20, coquille: 3 } }, (c, on) => {
    for (const [id, x, d] of [['antenneG', 60, -6], ['antenneD', 66, 5]] as const) on(id, () => { c.lineWidth = 7; c.beginPath(); c.moveTo(x, 42); c.quadraticCurveTo(x + d * 0.2, 34, x + d, 28); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#e6c98f'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; blob(c, x + d, 27, 3.4, 3.4, '#f5dfae'); });
    // Corps, puis coquille en canon tournée vers la droite.
    on('corps', () => shape(c, '#e6c98f', () => { c.moveTo(8, 66); c.quadraticCurveTo(4, 52, 22, 52); c.lineTo(54, 52); c.quadraticCurveTo(58, 34, 66, 40); c.quadraticCurveTo(74, 56, 64, 66); }));
    on('coquille', () => { blob(c, 30, 38, 22, 20, '#7d6bb0'); c.beginPath(); c.arc(30, 38, 11, 0, Math.PI * 1.6); c.stroke(); });
    on('canon', () => { c.translate(40, 24); c.rotate(-0.35); c.fillStyle = '#565075'; c.beginPath(); c.roundRect(-6, -9, 32, 18, 5); c.fill(); c.stroke(); blob(c, 26, 0, 4, 9, '#2b1d3a'); });
    face(c, on, { x: 62, y: 50, gap: 4, r: 3.6, skin: '#e6c98f', cry: [65, 59, 4.5, 3.8], eyes: () => eyes(c, 62, 50, 4, false) });
  });
  // Rentré : rien que la coquille, et deux yeux dans le noir du canon.
  make(scene, 'escargot_coquille', 60, 56, (c) => {
    blob(c, 28, 32, 24, 21, '#7d6bb0');
    c.beginPath(); c.arc(28, 32, 12, 0, Math.PI * 1.6); c.stroke();
    blob(c, 45, 40, 11, 11, '#2b1d3a');
    for (const s of [-1, 1]) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(45 + s * 4, 40, 2.8, 0, 7); c.fill(); }
  });

  // Vesse-de-loup : un gros champignon rond, percé au sommet, qui fume.
  puppet(scene, 'vesse', 80, 78, 10, { joints: { corps: [40, 71], piedG: [27, 71, ''], piedD: [53, 71, ''], tete: [40, 56], brasG: [11, 48], brasD: [69, 48], fumet: [36, 14, 'tete'], yeux: [40, 39, 'tete'], clos: [40, 39, 'tete'], aie: [40, 39, 'tete'], bouche: [40, 55, 'tete'], cri: [40, 53, 'tete'] }, soft: { fumet: 14, tete: 4 } }, (c, on) => {
    feet(c, on, 27, 53, 71, 8, 5, '#8b7a5e');
    on('corps', () => shape(c, '#e9dfc4', () => { c.moveTo(24, 70); c.quadraticCurveTo(26, 56, 22, 50); c.lineTo(58, 50); c.quadraticCurveTo(54, 56, 56, 70); }));
    on('tete', () => {
      blob(c, 40, 37, 33, 27, '#d9cba4'); c.fillStyle = '#a7b45c';
      for (const [x, y, r] of [[18, 32, 5], [60, 28, 6], [64, 46, 4], [24, 50, 4], [50, 17, 4]] as const) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
      blob(c, 38, 13, 10, 5, '#4f6b2a');
    });
    arms(c, on, [11, 48], [69, 48], '#cbbd96', '#e9dfc4');
    on('fumet', () => blob(c, 30, 6, 5, 4, ELEMENT_CSS.poison));
    face(c, on, { x: 40, y: 39, gap: 9, skin: '#d9cba4', cry: [40, 53, 8, 6.5], mouth: () => { c.beginPath(); c.arc(40, 55, 6, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); } });
  });

  puppet(scene, 'courge', 76, 76, 12, { joints: { corps: [38, 69], piedG: [24, 69, ''], piedD: [52, 69, ''], brasG: [7, 48], brasD: [69, 48], queue: [38, 25], yeux: [38, 45], bouche: [38, 58], cri: [38, 58] }, soft: { queue: 14 } }, (c, on) => {
    feet(c, on, 24, 52, 69, 8, 5, '#6b4a2f');
    on('corps', () => {
      blob(c, 20, 46, 15, 20, '#d9a441'); blob(c, 56, 46, 15, 20, '#d9a441'); blob(c, 38, 46, 20, 23, '#e8b955');
      // Cornes de bélier.
      for (const s of [-1, 1]) { c.beginPath(); c.arc(38 + s * 21, 26, 10, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2.4 : -Math.PI * 1.4, s < 0); c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#f1e4c8'; c.stroke(); }
    });
    on('queue', () => { c.fillStyle = '#5b8f4a'; c.beginPath(); c.roundRect(33, 10, 10, 15, 4); c.fill(); c.stroke(); });
    arms(c, on, [8, 48], [68, 48], '#5b8f4a', '#7fb35f');
    face(c, on, { x: 38, y: 45, gap: 9, skin: '#e8b955', cry: [38, 59, 7, 5], mouth: () => { c.beginPath(); c.moveTo(30, 58); c.lineTo(46, 58); c.stroke(); } });
  });

  for (const awake of [false, true]) puppet(scene, awake ? 'epouvantail_eveil' : 'epouvantail', 104, 118, 4, { joints: { corps: [52, 114], brasG: [44, 55], brasD: [60, 55], veste: [52, 50], tete: [52, 47], chapeau: [52, 19, 'tete'], yeux: [52, 31, 'tete'], clos: [52, 31, 'tete'], aie: [52, 31, 'tete'], bouche: [52, 42, 'tete'], cri: [52, 42, 'tete'] }, up: 62, down: 50, soft: { veste: 4, chapeau: 5 } }, (c, on) => {
    on('corps', () => { c.fillStyle = '#8a6540'; c.beginPath(); c.roundRect(46, 60, 12, 54, 4); c.fill(); c.stroke(); });
    for (const s of [-1, 1]) on(s < 0 ? 'brasG' : 'brasD', () => {
      for (const d of [-5, 0, 5]) { c.beginPath(); c.moveTo(52 + s * 40, 54); c.lineTo(52 + s * 52, 58 + d * 1.6); c.stroke(); }
      c.fillStyle = '#8a6540'; c.beginPath(); c.roundRect(s < 0 ? 6 : 52, 50, 46, 9, 4); c.fill(); c.stroke();
      shape(c, '#6f7fb5', () => { c.moveTo(52 + s * 4, 46); c.lineTo(52 + s * 30, 45); c.lineTo(52 + s * 31, 65); c.lineTo(52 + s * 14, 66); });
    });
    on('veste', () => {
      shape(c, '#6f7fb5', () => { c.moveTo(27, 46); c.lineTo(77, 46); c.lineTo(76, 94); c.lineTo(64, 88); c.lineTo(52, 97); c.lineTo(40, 88); c.lineTo(28, 94); });
      c.fillStyle = '#d8b04c'; c.beginPath(); c.roundRect(56, 62, 13, 12, 2); c.fill(); c.stroke();
    });
    on('tete', () => blob(c, 52, 32, 19, 17, '#ecd9ad'));
    face(c, on, {
      x: 52, y: 32, gap: 8, r: awake ? 7 : 5, skin: '#ecd9ad', cry: [52, 42, 7, 5],
      // Dans ton dos, les yeux grands ouverts ; sinon il dort debout.
      eyes: () => { for (const s of [-1, 1]) if (awake) { blob(c, 52 + s * 8, 31, 6.5, 7, '#fff6c9'); c.fillStyle = INK; c.beginPath(); c.arc(52 + s * 7, 32, 2.4, 0, 7); c.fill(); } else { c.beginPath(); c.arc(52 + s * 8, 32, 5, 0.1, Math.PI - 0.1); c.stroke(); } },
      mouth: () => { c.beginPath(); if (!awake) { c.moveTo(45, 42); c.lineTo(59, 42); c.stroke(); return; } c.arc(52, 38, 9, 0.15, Math.PI - 0.15); c.stroke(); c.lineWidth = 2.5; for (const x of [47, 52, 57]) { c.beginPath(); c.moveTo(x, 43); c.lineTo(x, 49); c.stroke(); } },
    });
    on('chapeau', () => { blob(c, 52, 19, 30, 6, '#c79a3c'); shape(c, '#c79a3c', () => { c.moveTo(36, 17); c.lineTo(54, 2); c.lineTo(68, 17); }); });
  });

  puppet(scene, 'luciole', 64, 78, 8, { joints: { corps: [32, 32], tete: [32, 36], aileG: [25, 27], aileD: [39, 27], brasG: [22, 40], brasD: [42, 40], coiffe: [32, 18, 'tete'], yeux: [32, 28, 'tete'], clos: [32, 28, 'tete'], aie: [32, 28, 'tete'], cri: [32, 34, 'tete'] }, soft: { corps: 7, coiffe: 6 } }, (c, on) => {
    for (const s of [-1, 1]) on(s < 0 ? 'aileG' : 'aileD', () => { c.globalAlpha = 0.65; blob(c, 32 + s * 16, 24, 13, 8, '#d9f3ff'); });
    on('corps', () => { blob(c, 32, 44, 12, 14, '#b8f07a'); c.lineWidth = 2.5; for (const y of [44, 50]) { c.beginPath(); c.moveTo(24, y); c.quadraticCurveTo(32, y + 4, 40, y); c.stroke(); } });
    arms(c, on, [23, 40], [41, 40], '#5d5a86', '#7d79ab', 7, 8, 3.6);
    on('tete', () => blob(c, 32, 26, 13, 12, '#5d5a86'));
    on('coiffe', () => { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(21, 9, 22, 10, 3); c.fill(); c.stroke(); c.fillStyle = '#4fb286'; c.fillRect(30, 10, 4, 8); c.fillRect(28, 12, 8, 4); });
    face(c, on, { x: 32, y: 28, gap: 5, r: 3.4, skin: '#8d89bd', cry: [32, 34, 4, 3], eyes: () => { for (const s of [-1, 1]) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(32 + s * 5, 28, 3.6, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(32 + s * 5, 28, 1.8, 0, 7); c.fill(); } } });
  });

  // Pissenlit d'orage : aigrette ébouriffée, tige, et deux feuilles qui lui servent de bras.
  puppet(scene, 'pissenlit', 76, 92, 8, { joints: { corps: [38, 84], brasG: [36, 80], brasD: [40, 80], tete: [38, 58], eclairs: [38, 36, 'tete'], yeux: [38, 38, 'tete'], clos: [38, 38, 'tete'], aie: [38, 38, 'tete'], cri: [38, 48, 'tete'] }, up: 58, down: 16, soft: { tete: 7, eclairs: 8 } }, (c, on) => {
    on('corps', () => { c.lineWidth = 11; c.beginPath(); c.moveTo(38, 54); c.lineTo(38, 84); c.stroke(); c.lineWidth = 5; c.strokeStyle = '#6fb45a'; c.stroke(); });
    for (const s of [-1, 1]) on(s < 0 ? 'brasG' : 'brasD', () => { c.translate(38 + s * 15, 81); c.rotate(s * 0.2); blob(c, 0, 0, 16, 5.5, '#5aa352'); c.lineWidth = 2; c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.stroke(); });
    on('tete', () => {
      shape(c, '#f3f0ff', () => { for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 35 : 26; c.lineTo(38 + Math.cos(a) * r, 36 + Math.sin(a) * r * 0.95); } });
      blob(c, 38, 37, 17, 16, '#8a7fd0');
    });
    on('eclairs', () => { c.lineWidth = 3; c.strokeStyle = ELEMENT_CSS.lightning; for (const [x, y] of [[10, 18], [58, 8], [62, 52]] as const) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5, y + 5); c.lineTo(x + 1, y + 7); c.lineTo(x + 7, y + 13); c.stroke(); } });
    face(c, on, { x: 38, y: 38, gap: 6.5, r: 4.4, skin: '#8a7fd0', cry: [38, 47, 5, 3.6] });
  });
}

function neiges(scene: Phaser.Scene): void {
  // Escargot-congère : la même bête sous une coquille de glace hérissée.
  puppet(scene, 'congere', 80, 76, 6, { stiff: 0.45, joints: { corps: [38, 70], coquille: [30, 57], canon: [30, 30, 'coquille'], antenneG: [62, 44], antenneD: [68, 46], yeux: [65, 54], cri: [68, 63] }, soft: { antenneG: 16, antenneD: 20, coquille: 3 } }, (c, on) => {
    for (const [id, x, d] of [['antenneG', 62, -5], ['antenneD', 68, 6]] as const) on(id, () => { c.lineWidth = 7; c.beginPath(); c.moveTo(x, 46); c.quadraticCurveTo(x + d * 0.2, 38, x + d, 32); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#c9d6ea'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; blob(c, x + d, 31, 3.4, 3.4, '#e4f8ff'); });
    on('corps', () => shape(c, '#c9d6ea', () => { c.moveTo(8, 70); c.quadraticCurveTo(4, 56, 22, 56); c.lineTo(56, 56); c.quadraticCurveTo(60, 38, 68, 44); c.quadraticCurveTo(77, 60, 66, 70); }));
    on('coquille', () => {
      shape(c, '#7cc6ea', () => { c.moveTo(6, 56); c.lineTo(9, 34); c.lineTo(2, 22); c.lineTo(17, 24); c.lineTo(22, 6); c.lineTo(34, 20); c.lineTo(48, 8); c.lineTo(49, 27); c.lineTo(58, 38); c.lineTo(52, 57); });
      c.fillStyle = '#e4f8ff'; c.beginPath(); c.moveTo(17, 24); c.lineTo(22, 6); c.lineTo(34, 20); c.lineTo(28, 38); c.closePath(); c.fill();
      c.lineWidth = 3; c.beginPath(); c.moveTo(17, 24); c.lineTo(28, 38); c.lineTo(34, 20); c.moveTo(28, 38); c.lineTo(49, 27); c.moveTo(28, 38); c.lineTo(24, 56); c.stroke();
    });
    face(c, on, { x: 65, y: 54, gap: 4, r: 3.6, skin: '#c9d6ea', cry: [68, 63, 4.5, 3.8] });
  });

  puppet(scene, 'boule', 56, 58, 6, { joints: { corps: [28, 54], brasG: [11, 37], brasD: [45, 37], nez: [27, 39], yeux: [28, 31], bouche: [25, 46], cri: [28, 47] }, up: 24, down: 95 }, (c, on) => {
    // Bras en brindilles, poings levés.
    for (const s of [-1, 1]) on(s < 0 ? 'brasG' : 'brasD', () => { c.lineWidth = 5; c.beginPath(); c.moveTo(28 + s * 17, 37); c.lineTo(28 + s * 26, 20); c.moveTo(28 + s * 23, 26); c.lineTo(28 + s * 17, 19); c.moveTo(28 + s * 24, 24); c.lineTo(28 + s * 31, 22); c.stroke(); });
    on('corps', () => { blob(c, 28, 35, 20, 19, SNOW); c.fillStyle = SHADE; c.beginPath(); c.ellipse(28, 35, 18, 17, 0, 0.15, Math.PI - 0.5); c.quadraticCurveTo(26, 46, 45, 38); c.fill(); });
    face(c, on, { x: 28, y: 31, gap: 8, skin: SNOW, cry: [27, 48, 6.5, 4.2], mouth: () => { c.beginPath(); c.moveTo(18, 47); c.lineTo(23, 44); c.lineTo(27, 48); c.lineTo(32, 45); c.stroke(); } });
    on('nez', () => shape(c, '#f0913f', () => { c.moveTo(25, 36); c.lineTo(42, 40); c.lineTo(25, 42); }));
  });

  const lean = (c: Ctx) => { c.translate(38, 38); c.rotate(0.32); };
  puppet(scene, 'pingouin', 88, 82, 6, { stiff: 0.7, joints: { corps: [30, 64], luge: [38, 74, ''], brasG: [31, 30], brasD: [50, 38], tete: [43, 32], lunettes: [48, 6, 'tete'], bec: [55, 24, 'tete'], yeux: [53, 20, 'tete'], clos: [53, 20, 'tete'], aie: [53, 20, 'tete'], cri: [60, 30, 'tete'] }, up: 105, down: 10, soft: { lunettes: 5 } }, (c, on) => {
    on('brasD', () => { lean(c); shape(c, '#2f3b63', () => { c.moveTo(10, -8); c.quadraticCurveTo(30, 0, 32, 16); c.quadraticCurveTo(20, 16, 10, 6); }); });
    // Il se tient penché en avant, ailes plaquées.
    on('corps', () => { lean(c); blob(c, 0, 4, 21, 27, '#3b4a78'); blob(c, 6, 8, 13, 20, '#f6f8ff'); });
    // Luge de bois, patins recourbés.
    on('luge', () => {
      c.lineWidth = 9; c.beginPath(); c.moveTo(8, 74); c.lineTo(68, 74); c.quadraticCurveTo(84, 72, 80, 56); c.stroke();
      c.lineWidth = 3.5; c.strokeStyle = '#c9ced8'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
      c.fillStyle = '#b87a45'; c.beginPath(); c.roundRect(8, 60, 64, 9, 3); c.fill(); c.stroke();
    });
    on('brasG', () => { lean(c); shape(c, '#2f3b63', () => { c.moveTo(-14, -6); c.quadraticCurveTo(-32, 6, -26, 24); c.quadraticCurveTo(-14, 18, -10, 6); }); });
    on('tete', () => { lean(c); blob(c, 3, -20, 17, 15, '#3b4a78'); c.fillStyle = '#f6f8ff'; c.beginPath(); c.ellipse(9, -18, 10, 9, 0, 0, 7); c.fill(); });
    on('cri', () => { lean(c); c.lineWidth = 3; shape(c, '#e8902a', () => { c.moveTo(12, -11); c.lineTo(26, -3); c.lineTo(12, -4); }); blob(c, 15, -11, 4, 4.5, '#7a2344'); }, true);
    on('bec', () => { lean(c); shape(c, '#ffb43d', () => { c.moveTo(14, -19); c.lineTo(30, -13); c.lineTo(14, -10); }); });
    on('yeux', () => { lean(c); eyes(c, 9, -22, 5.5, true); });
    c.save(); c.lineWidth = 3; lids(c, on, [[48.5, 17.5], [58.9, 21]], 4, '#f6f8ff'); c.restore();
    // Lunettes de descente relevées.
    on('lunettes', () => { lean(c); c.lineWidth = 3; c.fillStyle = '#7fe0d0'; c.beginPath(); c.roundRect(-10, -38, 24, 9, 4); c.fill(); c.stroke(); });
  });

  // Renard polaire, truffe enflée, mouchoir à la patte.
  puppet(scene, 'renard', 84, 82, 6, { joints: { corps: [42, 75], queue: [27, 61], piedG: [32, 75, ''], piedD: [54, 75, ''], brasD: [57, 58], brasG: [28, 57], tete: [43, 50], oreilleG: [28, 20, 'tete'], oreilleD: [58, 20, 'tete'], nez: [43, 44, 'tete'], yeux: [43, 32, 'tete'], clos: [43, 32, 'tete'], aie: [43, 32, 'tete'], cri: [43, 52, 'tete'] }, up: 95, down: 30, soft: { queue: 17, oreilleG: 8, oreilleD: 8 } }, (c, on) => {
    on('queue', () => {
      shape(c, '#cfd4ea', () => { c.moveTo(24, 66); c.quadraticCurveTo(-4, 62, 5, 32); c.quadraticCurveTo(12, 22, 16, 34); c.quadraticCurveTo(18, 50, 34, 52); });
      shape(c, '#ffffff', () => { c.moveTo(4, 40); c.quadraticCurveTo(4, 24, 11, 25); c.quadraticCurveTo(17, 30, 15, 39); c.quadraticCurveTo(10, 36, 4, 40); });
    });
    feet(c, on, 32, 54, 75, 8, 5, '#8f94b8');
    on('corps', () => shape(c, '#e3e6f6', () => { c.moveTo(28, 44); c.quadraticCurveTo(20, 74, 30, 74); c.lineTo(56, 74); c.quadraticCurveTo(66, 70, 58, 44); }));
    for (const s of [-1, 1]) on(s < 0 ? 'oreilleG' : 'oreilleD', () => shape(c, '#e3e6f6', () => { c.moveTo(43 + s * 8, 16); c.lineTo(43 + s * 21, 2); c.lineTo(43 + s * 23, 26); }));
    on('tete', () => shape(c, '#e3e6f6', () => { c.moveTo(18, 26); c.quadraticCurveTo(43, 6, 68, 26); c.quadraticCurveTo(66, 42, 47, 50); c.lineTo(39, 50); c.quadraticCurveTo(20, 42, 18, 26); }));
    // Yeux mi-clos et cernés.
    face(c, on, { x: 43, y: 32, gap: 11, r: 5.4, skin: '#d3cbe9', cry: [43, 53, 6, 5], eyes: () => { for (const s of [-1, 1]) { c.fillStyle = '#b9a6d6'; c.beginPath(); c.ellipse(43 + s * 11, 33, 7, 4, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(43 + s * 16, 28); c.lineTo(43 + s * 6, 30); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(43 + s * 11, 32, 2.6, 0, 7); c.fill(); } } });
    on('echarpe', () => scarf(c, 43, 55, 19, '#4aa27e', '#d9f2dc'));
    on('nez', () => { blob(c, 43, 44, 8, 7, '#e8607c'); c.fillStyle = '#ffd3dc'; c.beginPath(); c.arc(40, 41, 2, 0, 7); c.fill(); c.fillStyle = ELEMENT_CSS.poison; c.beginPath(); c.moveTo(45, 51); c.quadraticCurveTo(51, 60, 46, 62); c.quadraticCurveTo(41, 60, 45, 51); c.fill(); });
    on('brasG', () => limb(c, 28, 57, -8, 9, '#cfd4ea', '#e3e6f6', 4.5));
    on('brasD', () => { shape(c, '#ffffff', () => { c.moveTo(66, 60); c.lineTo(82, 54); c.lineTo(79, 64); c.lineTo(85, 74); c.lineTo(67, 71); }); limb(c, 57, 58, 9, 8, '#cfd4ea', '#e3e6f6', 4.5); });
  });

  // Marmotte et sa cuillère à neige.
  puppet(scene, 'marmotte', 90, 84, 4, { joints: { corps: [37, 77], piedG: [27, 77, ''], piedD: [47, 77, ''], brasD: [55, 52], main: [55, 52, 'brasD'], brasG: [17, 50], tete: [37, 44], oreilleG: [20, 15, 'tete'], oreilleD: [54, 15, 'tete'], bonnet: [37, 14, 'tete'], yeux: [37, 23, 'tete'], clos: [37, 23, 'tete'], aie: [37, 23, 'tete'], cri: [37, 43, 'tete'] }, up: 48, down: 62, soft: { oreilleG: 9, oreilleD: 9, bonnet: 4 } }, (c, on) => {
    on('brasD', () => {
      c.translate(70, 66); c.rotate(-0.35);
      c.lineWidth = 11; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -40); c.stroke(); c.lineWidth = 5; c.strokeStyle = '#c98a4b'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
      blob(c, 0, -48, 14, 8, '#a5703c'); blob(c, 0, -54, 11, 10, SNOW);
    });
    feet(c, on, 27, 47, 77, 9, 5, '#6d4a33');
    on('corps', () => { shape(c, '#a37452', () => { c.moveTo(18, 34); c.quadraticCurveTo(6, 78, 37, 77); c.quadraticCurveTo(68, 78, 56, 34); }); blob(c, 37, 60, 14, 14, '#e6c79d'); });
    for (const s of [-1, 1]) on(s < 0 ? 'oreilleG' : 'oreilleD', () => blob(c, 37 + s * 17, 13, 6, 6, '#8a5f42'));
    on('tete', () => { blob(c, 37, 28, 22, 20, '#a37452'); blob(c, 37, 36, 13, 9, '#e6c79d'); c.fillStyle = '#ffffff'; c.fillRect(33, 40, 8, 8); c.lineWidth = 2.5; c.strokeRect(33, 40, 8, 8); });
    face(c, on, { x: 37, y: 23, gap: 9, skin: '#a37452', cry: [37, 43, 7, 5.5] });
    on('nez', () => blob(c, 37, 31, 5, 4, '#e8607c'));
    // Bonnet à pompon.
    on('bonnet', () => shape(c, '#d9577a', () => { c.moveTo(17, 17); c.quadraticCurveTo(22, -1, 37, 1); c.quadraticCurveTo(52, -1, 57, 17); c.quadraticCurveTo(37, 9, 17, 17); }));
    on('brasG', () => limb(c, 17, 50, -6, 10, '#8a5f42'));
    on('main', () => blob(c, 60, 48, 7, 6, '#8a5f42'));
  });

  for (const half of [false, true]) puppet(scene, half ? 'bonhomme_demi' : 'bonhomme', 112, half ? 100 : 132, 4, { joints: { corps: [50, half ? 86 : 124], brasD: [77, 74], brasG: [23, 72], piedG: [38, 90, ''], piedD: [62, 90, ''], torse: [50, half ? 86 : 84], echarpe: [50, 74, 'torse'], tete: [50, 62, 'torse'], chapeau: [50, 23, 'tete'], nez: [48, 47, 'tete'], yeux: [50, 38, 'tete'], clos: [50, 38, 'tete'], aie: [50, 38, 'tete'], bouche: [48, 56, 'tete'], cri: [48, 57, 'tete'] }, up: 34, down: 46, soft: { chapeau: 5, echarpe: 4 } }, (c, on) => {
    // Balai tenu comme une hallebarde.
    on('brasD', () => {
      c.lineWidth = 10; c.beginPath(); c.moveTo(98, half ? 96 : 124); c.lineTo(92, 40); c.stroke(); c.lineWidth = 4.5; c.strokeStyle = '#b87a45'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
      shape(c, '#e0b45a', () => { c.moveTo(86, 42); c.lineTo(98, 41); c.lineTo(108, 10); c.lineTo(78, 12); });
      c.lineWidth = 6; c.beginPath(); c.moveTo(74, 75); c.lineTo(95, 68); c.stroke();
    });
    on('brasG', () => { c.lineWidth = 6; c.beginPath(); c.moveTo(25, 74); c.lineTo(4, 52); c.moveTo(10, 60); c.lineTo(3, 64); c.stroke(); });
    on('corps', () => {
      if (half) return;
      blob(c, 50, 98, 39, 31, SNOW); c.fillStyle = SHADE; c.beginPath(); c.ellipse(50, 98, 37, 29, 0, 0.2, Math.PI - 0.4); c.quadraticCurveTo(48, 116, 86, 104); c.fill();
      c.fillStyle = INK; for (const y of [96, 110]) { c.beginPath(); c.arc(51, y, 4, 0, 7); c.fill(); }
    });
    if (half) feet(c, on, 38, 62, 90, 9, 6, SNOW);
    on('torse', () => {
      blob(c, 50, 62, 29, 25, SNOW); c.fillStyle = SHADE; c.beginPath(); c.ellipse(50, 64, 27, 22, 0, 0.3, Math.PI - 0.5); c.fill();
      c.fillStyle = INK; c.beginPath(); c.arc(51, half ? 82 : 81, 4, 0, 7); c.fill();
    });
    on('echarpe', () => scarf(c, 50, half ? 72 : 75, 27, '#5f66b8', '#ffe9a8', half ? 0.9 : 1.1));
    on('tete', () => blob(c, 50, 42, 24, 22, SNOW));
    face(c, on, { x: 50, y: 38, gap: 9, skin: SNOW, cry: [47, 57, 8, 5], mouth: () => { c.beginPath(); c.moveTo(38, 57); c.quadraticCurveTo(48, 51, 58, 58); c.stroke(); } });
    on('nez', () => shape(c, '#f0913f', () => { c.moveTo(47, 43); c.lineTo(76, 50); c.lineTo(47, 52); }));
    // Haut-de-forme cabossé.
    on('chapeau', () => { shape(c, '#3b3357', () => { c.moveTo(30, 22); c.lineTo(27, 3); c.lineTo(66, 1); c.lineTo(70, 21); }); blob(c, 50, 23, 31, 6, '#3b3357'); c.fillStyle = '#b84a72'; c.beginPath(); c.moveTo(30, 13); c.lineTo(68, 11); c.lineTo(69, 18); c.lineTo(31, 20); c.closePath(); c.fill(); });
  });

  // Thermos : écossais, croix verte des soigneurs, bonnet-gobelet et fumet.
  puppet(scene, 'thermos', 60, 86, 10, { joints: { corps: [30, 79], piedG: [22, 80, ''], piedD: [38, 80, ''], couvercle: [15, 34], fumet: [30, 18], brasG: [12, 54], brasD: [48, 54], yeux: [30, 50], bouche: [30, 60], cri: [30, 62] }, soft: { fumet: 14 } }, (c, on) => {
    on('fumet', () => { c.lineWidth = 5; c.strokeStyle = '#ffffff'; for (const x of [22, 34]) { c.beginPath(); c.moveTo(x, 16); c.quadraticCurveTo(x - 7, 10, x, 6); c.quadraticCurveTo(x + 5, 3, x + 1, 2); c.stroke(); } });
    feet(c, on, 22, 38, 80, 7, 4, '#4c5a86');
    on('corps', () => {
      c.fillStyle = '#4b86b8'; c.beginPath(); c.roundRect(12, 32, 36, 46, 8); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(14, 34, 32, 42, 6); c.clip(); c.fillStyle = 'rgba(255,255,255,0.3)'; for (const x of [18, 36]) c.fillRect(x, 32, 5, 46); for (const y of [40, 68]) c.fillRect(12, y, 36, 5);
    });
    on('couvercle', () => { c.fillStyle = '#e4e9f4'; c.beginPath(); c.roundRect(14, 17, 32, 17, 5); c.fill(); c.stroke(); c.fillStyle = '#4fb286'; c.fillRect(27, 19, 6, 13); c.fillRect(23, 23, 14, 5); });
    arms(c, on, [12, 54], [48, 54], '#c9ced8', '#ffffff');
    face(c, on, { x: 30, y: 50, gap: 7, r: 4.4, skin: '#6f9fc9', cry: [30, 62, 6, 5], eyes: () => { c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(30 + s * 7, 50, 3, 4.5, 0, 0, 7); c.fill(); } }, mouth: () => { c.beginPath(); c.arc(30, 57, 6, 0.2, Math.PI - 0.2); c.stroke(); } });
  });
}

function plage(scene: Phaser.Scene): void {
  puppet(scene, 'crabe', 80, 62, 4, { stiff: 0.6, joints: { corps: [40, 54], piedG: [28, 44, ''], piedD: [52, 44, ''], brasG: [22, 38], brasD: [58, 38], tigeG: [32, 31], tigeD: [48, 31], yeux: [40, 16], clos: [40, 16], aie: [40, 16], bouche: [40, 46], cri: [40, 46] }, up: 26, down: 60 }, (c, on) => {
    c.translate(2, 3);
    for (const s of [-1, 1]) on(s < 0 ? 'piedG' : 'piedD', () => { c.lineWidth = 5; for (const k of [0, 1, 2]) { c.beginPath(); c.moveTo(38 + s * 14, 40 + k * 3); c.lineTo(38 + s * (27 - k * 3), 38 + k * 6); c.lineTo(38 + s * (31 - k * 5), 50 + k * 2); c.stroke(); } });
    on('brasG', () => { c.lineWidth = 7; c.beginPath(); c.moveTo(20, 36); c.lineTo(12, 31); c.stroke(); c.lineWidth = 4; claw(c, 12, 27, -0.35, 0.72); });
    on('brasD', () => { c.lineWidth = 7; c.beginPath(); c.moveTo(56, 36); c.lineTo(64, 31); c.stroke(); c.lineWidth = 4; claw(c, 64, 27, 0.35, 0.72, CRAB, -1); });
    for (const s of [-1, 1]) on(s < 0 ? 'tigeG' : 'tigeD', () => { c.beginPath(); c.moveTo(38 + s * 8, 28); c.lineTo(38 + s * 9, 15); c.stroke(); });
    on('corps', () => { blob(c, 38, 38, 21, 14, CRAB); c.fillStyle = '#f08fae'; c.beginPath(); c.ellipse(32, 31, 10, 4, -0.2, 0, 7); c.fill(); });
    face(c, on, { x: 38, y: 13, gap: 9, r: 6, skin: '#f08fae', cry: [38, 43, 7, 5.5], eyes: () => { for (const s of [-1, 1]) { blob(c, 38 + s * 9, 13, 6.5, 6.5, '#ffffff'); c.fillStyle = INK; c.beginPath(); c.arc(38 + s * 8 + 1, 14, 2.8, 0, 7); c.fill(); c.beginPath(); c.moveTo(38 + s * 16, 5); c.lineTo(38 + s * 4, 9); c.stroke(); } }, mouth: () => { c.beginPath(); c.moveTo(30, 44); c.lineTo(34, 41); c.lineTo(38, 45); c.lineTo(42, 41); c.lineTo(46, 44); c.stroke(); } });
  });

  // Noix de coco qui roule, fibres hérissées, paille et petit parasol plantés dedans.
  puppet(scene, 'noix', 80, 84, 8, { joints: { corps: [40, 80], piedG: [30, 79, ''], piedD: [50, 79, ''], paille: [30, 28], parasol: [48, 30], brasG: [12, 54], brasD: [68, 54], yeux: [42, 49], bouche: [43, 63], cri: [43, 65] }, soft: { paille: 9, parasol: 12 } }, (c, on) => {
    on('paille', () => { c.lineWidth = 8; c.beginPath(); c.moveTo(30, 28); c.lineTo(20, 6); c.lineTo(8, 4); c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#ffffff'; c.stroke(); });
    on('parasol', () => { c.lineWidth = 3; c.beginPath(); c.moveTo(48, 30); c.lineTo(58, 6); c.stroke(); c.lineWidth = 4; shape(c, '#e58ab5', () => { c.moveTo(42, 12); c.quadraticCurveTo(58, -6, 76, 16); c.quadraticCurveTo(60, 12, 42, 12); }); });
    feet(c, on, 30, 50, 79, 7, 4, '#6b4430');
    on('corps', () => {
      shape(c, '#8a5a3a', () => { for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, r = i % 2 ? 29 : 25.5; c.lineTo(40 + Math.cos(a) * r, 51 + Math.sin(a) * r); } });
      c.fillStyle = '#a87350'; c.beginPath(); c.ellipse(31, 40, 14, 9, -0.5, 0, 7); c.fill();
      shape(c, CREAM, () => { c.moveTo(18, 32); c.lineTo(26, 36); c.lineTo(33, 30); c.lineTo(41, 35); c.lineTo(49, 30); c.lineTo(56, 36); c.lineTo(63, 32); c.quadraticCurveTo(54, 22, 40, 23); c.quadraticCurveTo(26, 22, 18, 32); });
    });
    arms(c, on, [12, 54], [68, 54], '#8a5a3a', '#a87350');
    face(c, on, { x: 42, y: 49, gap: 10, skin: '#9a6845', cry: [43, 65, 8, 6], mouth: () => { c.beginPath(); c.moveTo(32, 66); c.quadraticCurveTo(42, 58, 54, 65); c.stroke(); } });
  });

  // Mouette chapardeuse : une frite au bec, l'œil vide.
  puppet(scene, 'mouette', 96, 84, 6, { stiff: 0.6, joints: { corps: [44, 64], piedG: [38, 62], piedD: [52, 62], queue: [24, 52], aileG: [50, 46], aileD: [46, 42], bec: [71, 27], yeux: [62, 21], clos: [62, 21], aie: [62, 21], cri: [74, 33] }, soft: { queue: 12, piedG: 14, piedD: 14 } }, (c, on) => {
    on('aileD', () => shape(c, '#8793b5', () => { c.moveTo(50, 46); c.quadraticCurveTo(38, 26, 14, 26); c.quadraticCurveTo(24, 44, 40, 54); }));
    for (const x of [38, 52]) on(x < 45 ? 'piedG' : 'piedD', () => { c.lineWidth = 5; c.beginPath(); c.moveTo(x, 62); c.lineTo(x + 1, 77); c.lineTo(x + 9, 77); c.stroke(); });
    on('queue', () => shape(c, '#5b6380', () => { c.moveTo(22, 46); c.lineTo(1, 40); c.lineTo(10, 50); c.lineTo(3, 56); c.lineTo(24, 58); }));
    on('corps', () => {
      shape(c, '#ffffff', () => { c.moveTo(16, 50); c.quadraticCurveTo(20, 70, 46, 68); c.quadraticCurveTo(70, 66, 68, 40); c.quadraticCurveTo(78, 34, 74, 20); c.quadraticCurveTo(68, 6, 52, 11); c.quadraticCurveTo(42, 17, 45, 36); c.quadraticCurveTo(28, 38, 16, 50); });
      c.fillStyle = ELEMENT_CSS.poison; for (const [x, y] of [[26, 68], [18, 74]] as const) { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); }
    });
    on('aileG', () => shape(c, '#a9b4cf', () => { c.moveTo(20, 48); c.quadraticCurveTo(38, 36, 56, 44); c.quadraticCurveTo(50, 60, 32, 60); c.quadraticCurveTo(16, 60, 8, 52); }));
    on('cri', () => { shape(c, '#d99a2b', () => { c.moveTo(70, 31); c.lineTo(86, 44); c.lineTo(69, 38); }); }, true);
    on('bec', () => {
      shape(c, '#f2bd45', () => { c.moveTo(72, 21); c.quadraticCurveTo(90, 20, 93, 30); c.lineTo(88, 34); c.quadraticCurveTo(82, 30, 72, 32); });
      c.translate(84, 33); c.rotate(0.7); c.fillStyle = '#ffe08a'; c.beginPath(); c.roundRect(-4, -9, 7, 24, 2); c.fill(); c.lineWidth = 3; c.stroke();
    });
    on('yeux', () => { blob(c, 62, 21, 7.5, 7.5, '#fff6b8'); c.fillStyle = INK; c.beginPath(); c.arc(64, 22, 2.6, 0, 7); c.fill(); c.beginPath(); c.moveTo(51, 12); c.lineTo(69, 15); c.stroke(); });
    c.save(); c.lineWidth = 3; lids(c, on, [[62, 21]], 6.5, '#ffffff'); c.restore();
  });

  // Méduse à lunettes de soleil, filaments chargés.
  puppet(scene, 'meduse', 78, 92, 4, { joints: { corps: [39, 44], filet1: [20, 44], filet2: [32, 44], filet3: [46, 44], filet4: [58, 44], yeux: [41, 32], clos: [41, 32], aie: [41, 32], cri: [41, 45] }, soft: { filet1: 15, filet2: 11, filet3: 11, filet4: 15 } }, (c, on) => {
    [[20, -5], [32, 4], [46, -4], [58, 5]].forEach(([x, d], i) => on(`filet${i + 1}`, () => { for (const [w, color] of [[8, INK], [3.5, ELEMENT_CSS.lightning]] as const) { c.lineWidth = w; c.strokeStyle = color; c.beginPath(); c.moveTo(x!, 44); c.lineTo(x! + d!, 58); c.lineTo(x! - d!, 70); c.lineTo(x! + d! * 0.6, 84); c.stroke(); } }));
    on('corps', () => {
      shape(c, '#b99af0', () => { c.moveTo(5, 42); c.quadraticCurveTo(6, 6, 39, 5); c.quadraticCurveTo(72, 6, 73, 42); for (let i = 0; i < 4; i++) c.quadraticCurveTo(73 - i * 17 - 8.5, 58, 73 - (i + 1) * 17, 43); });
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(25, 17, 12, 6, -0.6, 0, 7); c.fill();
    });
    face(c, on, { x: 41, y: 32, gap: 11, r: 6, skin: '#b99af0', cry: [41, 45, 6, 4], eyes: () => {
      for (const s of [-1, 1]) shape(c, '#2d2550', () => { c.moveTo(41 + s * 3, 27); c.lineTo(41 + s * 22, 25); c.quadraticCurveTo(41 + s * 21, 40, 41 + s * 11, 39); c.quadraticCurveTo(41 + s * 3, 38, 41 + s * 3, 27); });
      c.beginPath(); c.moveTo(36, 28); c.lineTo(46, 28); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; for (const x of [25, 49]) { c.beginPath(); c.moveTo(x, 34); c.lineTo(x + 5, 29); c.stroke(); }
    } });
  });

  // Barbecue sur trois pattes, une saucisse brandie.
  puppet(scene, 'barbecue', 102, 94, 6, { stiff: 0.6, joints: { corps: [42, 68], piedG: [28, 60, ''], pied3: [42, 60, ''], piedD: [56, 60, ''], brasD: [70, 54], brasG: [13, 55], braises: [42, 41], couvercle: [8, 34], yeux: [45, 55], cri: [45, 65] }, up: 36, down: 70 }, (c, on) => {
    ([['piedG', 28, 16], ['pied3', 42, 43], ['piedD', 56, 68]] as const).forEach(([id, a, b]) => on(id, () => { c.lineWidth = 6; c.beginPath(); c.moveTo(a, 58); c.lineTo(b, 88); c.stroke(); c.lineWidth = 4; if (a === 28) blob(c, 16, 87, 6, 6, '#8d93a8'); }));
    // Fourchette et saucisse.
    on('brasD', () => { c.lineWidth = 5; c.beginPath(); c.moveTo(68, 54); c.lineTo(82, 26); c.stroke(); c.lineWidth = 4; c.translate(82, 19); c.rotate(-0.5); c.fillStyle = '#b5603f'; c.beginPath(); c.roundRect(-13, -6, 26, 12, 6); c.fill(); c.stroke(); });
    on('corps', () => { shape(c, '#3f3d55', () => { c.moveTo(8, 42); c.quadraticCurveTo(10, 70, 42, 70); c.quadraticCurveTo(74, 70, 76, 42); }); blob(c, 42, 41, 35, 9, '#2c2940'); });
    on('braises', () => { c.fillStyle = '#ffb02e'; for (const [x, r] of [[22, 5], [36, 6], [51, 5], [62, 4]] as const) { c.beginPath(); c.ellipse(x, 40, r + 2, r * 0.6, 0, 0, 7); c.fill(); } });
    // Couvercle entrouvert.
    on('couvercle', () => { shape(c, '#4d6fa8', () => { c.moveTo(6, 34); c.quadraticCurveTo(6, 6, 38, 5); c.quadraticCurveTo(68, 5, 74, 27); c.quadraticCurveTo(40, 26, 6, 34); }); c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(26, 15, 10, 4, -0.5, 0, 7); c.fill(); blob(c, 38, 5, 6, 4, '#8d93a8'); });
    on('brasG', () => limb(c, 13, 56, -9, 9, '#8d93a8', '#5d5b78'));
    face(c, on, { x: 45, y: 55, gap: 10, r: 5.6, skin: '#5d5b78', cry: [45, 65, 6, 3.6], eyes: () => { for (const s of [-1, 1]) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(45 + s * 10, 55, 5, 6, 0, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(46 + s * 10, 56, 2.6, 0, 7); c.fill(); c.beginPath(); c.moveTo(45 + s * 17, 46); c.lineTo(45 + s * 5, 51); c.stroke(); } } });
  });

  // Bouée-canard gonflée à bloc : valve dans le dos, muscles d'air.
  puppet(scene, 'bouee', 122, 122, 6, { joints: { corps: [58, 114], anneau: [58, 108, ''], queue: [22, 78], brasG: [38, 72], brasD: [82, 73], tete: [62, 60], bec: [82, 42, 'tete'], valve: [32, 60], yeux: [70, 29, 'tete'], clos: [70, 29, 'tete'], aie: [70, 29, 'tete'], cri: [90, 47, 'tete'] }, up: 75, down: 45, soft: { queue: 12, valve: 10 } }, (c, on) => {
    on('anneau', () => {
      blob(c, 58, 92, 54, 25, '#ffd94f');
      slices(c, () => c.ellipse(58, 92, 52, 23, 0, 0, 7), 58, 86, 14, 80, '#fff4dc', 0.5);
      c.beginPath(); c.ellipse(58, 92, 54, 25, 0, 0, 7); c.stroke();
      blob(c, 58, 82, 27, 10, '#c98f3a');
    });
    on('queue', () => shape(c, '#ffd94f', () => { c.moveTo(10, 84); c.lineTo(0, 58); c.quadraticCurveTo(20, 62, 28, 76); }));
    on('valve', () => { c.lineWidth = 3; c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(28, 48, 9, 13, 3); c.fill(); c.stroke(); });
    // Ailes en poings.
    on('brasG', () => blob(c, 24, 72, 15, 12, '#ffe27a')); on('brasD', () => blob(c, 94, 74, 15, 12, '#ffe27a'));
    on('corps', () => { shape(c, '#ffd94f', () => { c.moveTo(44, 84); c.quadraticCurveTo(40, 58, 46, 46); c.lineTo(80, 46); c.quadraticCurveTo(84, 62, 80, 82); c.quadraticCurveTo(62, 90, 44, 84); }); c.strokeStyle = '#d99a2b'; c.lineWidth = 3; for (const [x, y] of [[48, 66], [68, 68]] as const) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 5, y + 5, x + 11, y + 2); c.stroke(); } });
    on('tete', () => { blob(c, 64, 34, 30, 27, '#ffd94f'); c.fillStyle = '#fff6c4'; c.beginPath(); c.ellipse(50, 19, 11, 6, -0.6, 0, 7); c.fill(); });
    on('cri', () => { shape(c, '#c9702c', () => { c.moveTo(80, 44); c.quadraticCurveTo(100, 50, 108, 62); c.quadraticCurveTo(90, 66, 78, 54); }); }, true);
    on('bec', () => { shape(c, '#f29a4a', () => { c.moveTo(80, 36); c.quadraticCurveTo(102, 28, 116, 38); c.quadraticCurveTo(118, 46, 108, 48); c.quadraticCurveTo(94, 54, 80, 48); }); c.beginPath(); c.moveTo(84, 43); c.lineTo(110, 42); c.stroke(); });
    on('yeux', () => eyes(c, 70, 29, 10, true));
    c.save(); c.lineWidth = 3; lids(c, on, [[60, 29], [80, 29]], 4.6, '#ffd94f'); c.restore();
  });

  // Château de sable : trois tours, une porte qui sert de bouche, un drapeau.
  puppet(scene, 'chateau', 116, 128, 6, { stiff: 0.2, joints: { corps: [58, 120], drapeau: [58, 34, 'donjon'], donjon: [58, 92], brasG: [23, 112], brasD: [93, 112], yeux: [60, 63, 'donjon'], clos: [60, 63, 'donjon'], aie: [60, 63, 'donjon'], cri: [58, 118] }, up: 13, down: 6, soft: { drapeau: 7 } }, (c, on) => {
    const S = '#e8c88e', D = '#c79f62';
    const tower = (x: number, y: number, w: number, h: number) => shape(c, S, () => { c.moveTo(x, y + h); c.lineTo(x + 3, y); for (let i = 0; i < 3; i++) { const p = x + 3 + (i * (w - 6)) / 3, q = (w - 6) / 6; c.lineTo(p, y - 8); c.lineTo(p + q, y - 8); c.lineTo(p + q, y); c.lineTo(p + q * 2, y); } c.lineTo(x + w - 3, y - 8); c.lineTo(x + w, y + h); });
    on('drapeau', () => { c.beginPath(); c.moveTo(58, 34); c.lineTo(58, 4); c.stroke(); shape(c, '#5fb7e8', () => { c.moveTo(58, 5); c.lineTo(84, 12); c.lineTo(58, 21); }); });
    on('donjon', () => tower(36, 42, 44, 50));
    const grain = (at: readonly (readonly [number, number, number])[]) => { c.fillStyle = D; for (const [x, y, r] of at) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } };
    on('brasG', () => { tower(6, 60, 34, 54); grain([[16, 76, 3]]); }); on('brasD', () => { tower(76, 60, 34, 54); grain([[98, 74, 3]]); });
    const gate = (up: number) => { shape(c, '#4b3048', () => { c.moveTo(38, 120); c.lineTo(38, 102 - up); c.quadraticCurveTo(58, 82 - up, 78, 102 - up); c.lineTo(78, 120); }); c.fillStyle = CREAM; for (const x of [44, 54, 64]) { c.beginPath(); c.moveTo(x, 96 - up + Math.abs(x - 54) * 0.25); c.lineTo(x + 8, 96 - up); c.lineTo(x + 4, 104 - up); c.fill(); } };
    on('corps', () => { shape(c, S, () => { c.moveTo(4, 120); c.quadraticCurveTo(10, 88, 24, 86); c.lineTo(92, 86); c.quadraticCurveTo(106, 88, 112, 120); }); grain([[18, 98, 5], [98, 104, 6], [30, 112, 4], [88, 94, 3]]); gate(0); blob(c, 22, 106, 6, 5, '#f0a9c0'); blob(c, 96, 90, 5, 4, '#ffffff'); });
    // Bouche-pont-levis, d'où sortent les crabes.
    face(c, on, { x: 60, y: 63, gap: 11, r: 5, skin: S, cry: [58, 109, 15, 9], eyes: () => eyes(c, 60, 63, 11, true) });
  });

  // Cornet deux boules, croix verte sur la gaufrette. Il fond à vue d'œil.
  puppet(scene, 'cornet', 62, 96, 10, { joints: { corps: [31, 92], brasG: [16, 58], brasD: [46, 58], boule1: [31, 50], boule2: [31, 25, 'boule1'], yeux: [32, 38, 'boule1'], clos: [32, 38, 'boule1'], aie: [32, 38, 'boule1'], bouche: [32, 47, 'boule1'], cri: [32, 48, 'boule1'] }, soft: { boule1: 6, boule2: 10 } }, (c, on) => {
    on('corps', () => { shape(c, '#e0a860', () => { c.moveTo(12, 50); c.lineTo(50, 50); c.lineTo(33, 93); c.lineTo(29, 93); }); c.strokeStyle = '#b57a3b'; c.lineWidth = 2.5; for (const [a, b, d, e] of [[20, 52, 38, 78], [32, 52, 42, 68], [42, 52, 24, 78], [30, 52, 20, 68]] as const) { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); } });
    arms(c, on, [15, 58], [47, 58], '#b57a3b', '#e0a860', 10, 8);
    on('boule1', () => shape(c, '#bfe9d2', () => { c.moveTo(6, 44); c.quadraticCurveTo(8, 20, 31, 20); c.quadraticCurveTo(54, 20, 56, 44); c.quadraticCurveTo(52, 58, 47, 50); c.quadraticCurveTo(43, 66, 38, 52); c.quadraticCurveTo(30, 58, 24, 52); c.quadraticCurveTo(18, 62, 14, 51); c.quadraticCurveTo(8, 54, 6, 44); }));
    on('boule2', () => {
      shape(c, '#ffc4da', () => { c.moveTo(12, 23); c.quadraticCurveTo(12, 3, 31, 3); c.quadraticCurveTo(50, 3, 50, 23); c.quadraticCurveTo(46, 32, 42, 26); c.quadraticCurveTo(36, 34, 30, 27); c.quadraticCurveTo(22, 34, 18, 26); c.quadraticCurveTo(13, 30, 12, 23); });
      c.fillStyle = '#4fb286'; c.fillRect(28, 7, 6, 14); c.fillRect(24, 11, 14, 6); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(20, 11, 4, 2.5, -0.5, 0, 7); c.fill();
    });
    face(c, on, { x: 32, y: 38, gap: 8, skin: '#bfe9d2', cry: [32, 48, 5.5, 4], eyes: () => { c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(32 + s * 8, 38, 3, 4.5, 0, 0, 7); c.fill(); } }, mouth: () => { c.beginPath(); c.arc(32, 44, 5, 0.2, Math.PI - 0.2); c.stroke(); } });
  });
}

function nids(scene: Phaser.Scene): void {
  // Tambour : grosse caisse sur trois pieds, une bouche sous la peau, deux mailloches.
  puppet(scene, 'tambour', 104, 112, 8, { stiff: 0.5, joints: { corps: [52, 100], pieds: [52, 108, ''], brasG: [8, 42], brasD: [96, 42], yeux: [52, 63], bouche: [52, 79], cri: [52, 82] }, up: 26, down: 78 }, (c, on) => {
    on('pieds', () => { for (const [x, y] of [[26, 106], [52, 109], [78, 106]] as const) { c.lineWidth = 9; c.beginPath(); c.moveTo(52 + (x - 52) * 0.8, 82); c.lineTo(x, y); c.stroke(); } });
    on('corps', () => {
      shape(c, '#6f8be0', () => { c.moveTo(16, 34); c.lineTo(20, 84); c.quadraticCurveTo(52, 104, 84, 84); c.lineTo(88, 34); });
      c.strokeStyle = '#fff3e0'; c.beginPath(); c.moveTo(20, 48); for (const [x, y] of [[30, 82], [41, 54], [52, 90], [63, 54], [74, 82], [84, 48]] as const) c.lineTo(x, y); c.stroke();
      c.strokeStyle = INK; blob(c, 52, 34, 36, 15, '#fff3e0'); c.lineWidth = 3; c.beginPath(); c.ellipse(52, 34, 27, 10, 0, 0, 7); c.stroke();
    });
    face(c, on, { x: 52, y: 62, gap: 14, r: 9, skin: '#8fa6ec', cry: [52, 82, 12, 8], eyes: () => { blob(c, 38, 62, 9, 10, '#ffffff'); blob(c, 66, 62, 9, 10, '#ffffff'); eyes(c, 52, 63, 13, true); }, mouth: () => blob(c, 52, 79, 9, 6, '#4b3048') });
    for (const s of [-1, 1]) on(s < 0 ? 'brasG' : 'brasD', () => { c.lineWidth = 8; c.beginPath(); c.moveTo(52 + s * 46, 40); c.lineTo(52 + s * 24, 14); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#e8c88e'; c.stroke(); c.strokeStyle = INK; blob(c, 52 + s * 23, 13, 8, 8, '#e58ab5'); blob(c, 52 + s * 46, 41, 6, 6, '#6f8be0'); });
  });

  // Tas de compost : quatre planches, des épluchures, une gueule entre deux lattes.
  puppet(scene, 'compost', 136, 124, 8, { stiff: 0.2, joints: { corps: [68, 120], tas: [68, 62], pousse: [63, 22, 'tas'], brasG: [14, 66], brasD: [122, 66], yeux: [68, 67], cri: [68, 100] }, soft: { pousse: 18 } }, (c, on) => {
    on('pousse', () => shape(c, '#6fb872', () => { c.moveTo(62, 24); c.quadraticCurveTo(48, 6, 58, 2); c.quadraticCurveTo(68, 6, 66, 22); }));
    on('tas', () => { shape(c, '#7b5a3c', () => { c.moveTo(14, 62); c.quadraticCurveTo(22, 26, 48, 30); c.quadraticCurveTo(68, 4, 90, 26); c.quadraticCurveTo(116, 26, 122, 62); }); blob(c, 44, 42, 11, 7, '#f29a4a'); blob(c, 88, 36, 10, 6, '#9ec95f'); blob(c, 66, 24, 7, 5, '#e9dff5'); blob(c, 106, 50, 7, 5, '#a66bd1'); });
    const maw = (up: number) => { shape(c, '#3a2238', () => { c.moveTo(42, 116); c.lineTo(42, 92 - up); c.quadraticCurveTo(68, 74 - up, 94, 92 - up); c.lineTo(94, 116); }); c.fillStyle = '#fff3e0'; for (const x of [50, 63, 76]) { c.beginPath(); c.moveTo(x, 88 - up); c.lineTo(x + 10, 88 - up); c.lineTo(x + 5, 97 - up); c.fill(); } };
    on('corps', () => { for (const [y, k] of [[56, '#c08a52'], [76, '#b07c46'], [96, '#a06f3e']] as const) { c.fillStyle = k; c.beginPath(); c.roundRect(8, y, 120, 19, 5); c.fill(); c.stroke(); } c.fillStyle = '#8a5d3b'; for (const x of [12, 112]) { c.beginPath(); c.roundRect(x, 48, 13, 72, 4); c.fill(); c.stroke(); } maw(0); });
    for (const s of [-1, 1]) on(s < 0 ? 'brasG' : 'brasD', () => limb(c, 68 + s * 54, 66, s * 13, 16, '#6fb872', '#8ed08f', 6.5));
    face(c, on, { x: 68, y: 67, gap: 16, r: 9, skin: '#c08a52', cry: [68, 104, 19, 9], eyes: () => { blob(c, 52, 67, 9, 9, '#ffffff'); blob(c, 84, 67, 9, 9, '#ffffff'); eyes(c, 68, 68, 15, true); } });
  });

  // Igloo : blocs de neige bleutés, tunnel sombre d'où sortent les boules, moufles aux murs.
  puppet(scene, 'igloo', 144, 116, 14, { stiff: 0.2, joints: { corps: [72, 110], brasG: [10, 78], brasD: [134, 78], yeux: [72, 48], cri: [72, 98] } }, (c, on) => {
    for (const s of [-1, 1]) on(s < 0 ? 'brasG' : 'brasD', () => limb(c, 72 + s * 62, 78, s * 12, 14, '#4f8fc0', '#e8607c', 7));
    on('corps', () => {
      shape(c, '#e3eefb', () => { c.moveTo(6, 104); c.quadraticCurveTo(8, 10, 72, 10); c.quadraticCurveTo(136, 10, 138, 104); c.quadraticCurveTo(72, 118, 6, 104); });
      c.save(); c.strokeStyle = '#9fb7d8'; c.lineWidth = 3;
      for (const y of [38, 64, 88]) { c.beginPath(); c.moveTo(y < 50 ? 26 : 12, y); c.quadraticCurveTo(72, y - 10, y < 50 ? 118 : 132, y); c.stroke(); }
      for (const [x, y, d] of [[52, 14, 20], [92, 14, 20], [34, 38, 24], [72, 32, 0], [110, 38, 24], [22, 66, 22], [122, 66, 22]] as const) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + d); c.stroke(); }
      c.restore();
      shape(c, '#cfdff3', () => { c.moveTo(34, 110); c.quadraticCurveTo(32, 62, 72, 62); c.quadraticCurveTo(112, 62, 110, 110); });
      shape(c, '#2f3560', () => { c.moveTo(46, 111); c.quadraticCurveTo(46, 74, 72, 74); c.quadraticCurveTo(98, 74, 98, 111); });
      c.fillStyle = '#ffffff'; for (const x of [56, 67, 78]) { c.beginPath(); c.moveTo(x, 76 + Math.abs(x - 67) * 0.3); c.lineTo(x + 9, 76); c.lineTo(x + 4, 87); c.fill(); }
    });
    face(c, on, { x: 72, y: 47, gap: 18, r: 9, skin: '#d3e2f5', cry: [72, 100, 16, 9], eyes: () => { blob(c, 54, 47, 9, 9, '#ffffff'); blob(c, 90, 47, 9, 9, '#ffffff'); eyes(c, 72, 48, 16, true); } });
  });
}
