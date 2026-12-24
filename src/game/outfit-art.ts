import { blob, INK } from './textures';

type C = CanvasRenderingContext2D;
/** Un héros en morceaux, dans un cadre de 60 × 72, pieds à y = 66. `scarf` : couleur de l'écharpe. */
export interface Look { boot: string; sleeve: number; skin: number; hem: number; scarf?: number; body: (c: C) => void; head: (c: C) => void; back: (c: C) => void }

const fill = (c: C, color: string) => { c.closePath(); c.fillStyle = color; c.fill(); c.stroke(); };
const path = (c: C, color: string, draw: () => void) => { c.beginPath(); draw(); fill(c, color); };
const line = (c: C, color: string, w: number, draw: () => void) => { c.save(); c.strokeStyle = color; c.lineWidth = w; c.beginPath(); draw(); c.stroke(); c.restore(); };
const spot = (c: C, x: number, y: number, r: number, color: string) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); };
const leaf = (c: C, x: number, y: number, a: number, color: string, k = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.lineWidth = 2.4; c.beginPath(); c.moveTo(-7, 0); c.quadraticCurveTo(0, -7, 9, 0); c.quadraticCurveTo(0, 7, -7, 0); fill(c, color); c.restore(); };

/** L'aventurier : capuche, cheveux en bataille, sac à dos et cordons blancs. Des habits de chez lui. */
const HOODIE = '#5a6fb0', CAPE = '#46589a', HAIR = '#6a3f2c';
const collar = (c: C) => { c.beginPath(); c.moveTo(12, 38); c.quadraticCurveTo(30, 50, 48, 38); c.quadraticCurveTo(50, 45, 44, 47); c.quadraticCurveTo(30, 55, 16, 47); c.quadraticCurveTo(10, 45, 12, 38); fill(c, CAPE); };
const tufts = (c: C) => { c.beginPath(); c.moveTo(11, 27); c.quadraticCurveTo(6, 12, 17, 9); c.lineTo(16, 2); c.lineTo(26, 6); c.lineTo(33, 0); c.lineTo(36, 6); c.quadraticCurveTo(52, 6, 50, 27); };

const SKIN = '#f0bf94', TINT = 0xf0bf94;
const face = (c: C) => blob(c, 30, 26, 18, 17, SKIN);
const hair = (c: C) => { tufts(c); c.quadraticCurveTo(45, 16, 38, 17); c.lineTo(33, 22); c.lineTo(28, 15); c.lineTo(21, 21); c.quadraticCurveTo(14, 18, 11, 27); fill(c, HAIR); };
const nape = (c: C) => { blob(c, 30, 25, 19, 17, HAIR); tufts(c); c.quadraticCurveTo(30, 42, 11, 27); fill(c, HAIR); };
/** Mèches qui dépassent sous un chapeau. */
const fringe = (c: C, y = 17) => path(c, HAIR, () => { c.moveTo(11, 28); c.quadraticCurveTo(10, 14, 30, 13); c.quadraticCurveTo(50, 14, 49, 28); c.quadraticCurveTo(46, 20, 40, y); c.lineTo(34, y + 5); c.lineTo(28, y - 1); c.lineTo(20, y + 4); c.quadraticCurveTo(14, 21, 11, 28); });
const under = (c: C) => path(c, HAIR, () => { c.moveTo(12, 20); c.quadraticCurveTo(10, 38, 18, 40); c.quadraticCurveTo(30, 46, 42, 40); c.quadraticCurveTo(50, 38, 48, 20); });
const tunic = (c: C, color: string, flare = 0) => path(c, color, () => { c.moveTo(19, 39); c.lineTo(41, 39); c.quadraticCurveTo(47, 50, 45 + flare, 60); c.quadraticCurveTo(30, 66, 15 - flare, 60); c.quadraticCurveTo(13, 50, 19, 39); });
const ring = (c: C, color: string) => path(c, color, () => { c.moveTo(13, 38); c.quadraticCurveTo(30, 48, 47, 38); c.quadraticCurveTo(49, 44, 44, 46); c.quadraticCurveTo(30, 53, 16, 46); c.quadraticCurveTo(11, 44, 13, 38); });

/** Les tenues de l'aventurier. */
export const OUTFITS: Record<string, Look> = {
  // Son sweat, ses cordons et son sac : ses habits de chez lui.
  sweat: {
    boot: '#fff3d6', sleeve: 0x5a6fb0, skin: 0xf0bf94, hem: 8,
    body: (c) => {
      blob(c, 13, 47, 7, 12, '#c98a3c');
      c.beginPath(); c.moveTo(19, 39); c.lineTo(41, 39); c.quadraticCurveTo(47, 50, 45, 60); c.quadraticCurveTo(30, 66, 15, 60); c.quadraticCurveTo(13, 50, 19, 39); fill(c, HOODIE);
      c.lineWidth = 2; c.beginPath(); c.moveTo(22, 59); c.lineTo(24, 52); c.lineTo(36, 52); c.lineTo(38, 59); c.stroke();
      c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(26, 45); c.lineTo(25, 52); c.moveTo(34, 45); c.lineTo(35, 51); c.stroke();
    },
    head: (c) => { blob(c, 30, 26, 18, 17, '#f0bf94'); tufts(c); c.quadraticCurveTo(45, 16, 38, 17); c.lineTo(33, 22); c.lineTo(28, 15); c.lineTo(21, 21); c.quadraticCurveTo(14, 18, 11, 27); fill(c, HAIR); collar(c); },
    back: (c) => { blob(c, 30, 25, 19, 17, HAIR); tufts(c); c.quadraticCurveTo(30, 42, 11, 27); fill(c, HAIR); c.beginPath(); c.moveTo(12, 36); c.quadraticCurveTo(30, 30, 48, 36); c.quadraticCurveTo(46, 52, 30, 53); c.quadraticCurveTo(14, 52, 12, 36); fill(c, CAPE); },
  },
  cire: {
    boot: '#5fa06a', sleeve: 0xf2cd45, skin: TINT, hem: 9, scarf: 0x4f8fd0,
    body: (c) => { tunic(c, '#f2cd45', 5); line(c, INK, 2, () => { c.moveTo(30, 43); c.lineTo(30, 62); }); for (const y of [46, 52, 58]) spot(c, 34, y, 2, INK); },
    head: (c) => { face(c); fringe(c); path(c, '#f2cd45', () => { c.moveTo(10, 38); c.quadraticCurveTo(3, 6, 30, 3); c.quadraticCurveTo(57, 6, 50, 38); c.quadraticCurveTo(50, 18, 42, 14); c.quadraticCurveTo(30, 9, 18, 14); c.quadraticCurveTo(10, 18, 10, 38); }); ring(c, '#d9ae2c'); },
    back: (c) => { path(c, '#f2cd45', () => { c.moveTo(9, 38); c.quadraticCurveTo(3, 6, 30, 3); c.quadraticCurveTo(57, 6, 51, 38); c.quadraticCurveTo(30, 52, 9, 38); }); line(c, '#d9ae2c', 3, () => { c.moveTo(30, 8); c.lineTo(30, 41); }); },
  },
  jardinier: {
    boot: '#7a5236', sleeve: 0xfff3d6, skin: TINT, hem: 8, scarf: 0xe0506e,
    body: (c) => { tunic(c, '#fff3d6'); path(c, '#5f9a5c', () => { c.moveTo(20, 47); c.lineTo(40, 47); c.quadraticCurveTo(46, 54, 45, 60); c.quadraticCurveTo(30, 66, 15, 60); c.quadraticCurveTo(14, 54, 20, 47); }); line(c, '#5f9a5c', 4, () => { c.moveTo(22, 40); c.lineTo(22, 48); c.moveTo(38, 40); c.lineTo(38, 48); }); c.lineWidth = 2; c.strokeRect(25, 51, 10, 7); leaf(c, 30, 50, -1.5, '#a5e07a', 0.6); },
    head: (c) => { face(c); fringe(c, 18); path(c, '#eccf7f', () => { c.moveTo(1, 19); c.quadraticCurveTo(14, 10, 16, 6); c.quadraticCurveTo(30, -3, 44, 6); c.quadraticCurveTo(46, 10, 59, 19); c.quadraticCurveTo(30, 10, 1, 19); }); line(c, '#e0506e', 4, () => { c.moveTo(15, 11); c.quadraticCurveTo(30, 5, 45, 11); }); },
    back: (c) => { under(c); path(c, '#eccf7f', () => { c.moveTo(1, 21); c.quadraticCurveTo(14, 14, 15, 7); c.quadraticCurveTo(30, -3, 45, 7); c.quadraticCurveTo(46, 14, 59, 21); c.quadraticCurveTo(30, 33, 1, 21); }); line(c, '#e0506e', 4, () => { c.moveTo(15, 13); c.quadraticCurveTo(30, 20, 45, 13); }); },
  },
  pyjama: {
    boot: '#ffb3cf', sleeve: 0x9fc4ee, skin: TINT, hem: 9, scarf: 0xffffff,
    body: (c) => { tunic(c, '#9fc4ee'); for (const [x, y] of [[22, 54], [36, 47], [38, 58]] as const) { spot(c, x - 3, y + 1, 2.6, '#ffffff'); spot(c, x, y, 3.4, '#ffffff'); spot(c, x + 3, y + 1, 2.6, '#ffffff'); } for (const y of [47, 54]) spot(c, 29, y, 1.8, INK); },
    head: (c) => { face(c); fringe(c); path(c, '#6f9bd8', () => { c.moveTo(11, 19); c.quadraticCurveTo(14, 1, 34, 3); c.quadraticCurveTo(54, 6, 56, 28); c.quadraticCurveTo(48, 18, 46, 18); c.quadraticCurveTo(28, 9, 11, 19); }); line(c, '#ffffff', 5, () => { c.moveTo(13, 18); c.quadraticCurveTo(29, 9, 46, 18); }); blob(c, 54, 30, 5, 5, '#ffffff'); ring(c, '#6f9bd8'); },
    back: (c) => { under(c); path(c, '#6f9bd8', () => { c.moveTo(11, 24); c.quadraticCurveTo(12, 1, 32, 3); c.quadraticCurveTo(50, 4, 49, 24); c.quadraticCurveTo(30, 32, 11, 24); }); path(c, '#6f9bd8', () => { c.moveTo(24, 6); c.quadraticCurveTo(4, 12, 5, 32); c.quadraticCurveTo(16, 24, 24, 20); }); blob(c, 6, 34, 5, 5, '#ffffff'); ring(c, '#6f9bd8'); },
  },
  carton: {
    boot: '#cfc6e6', sleeve: 0xcfc6e6, skin: TINT, hem: 9, scarf: 0xe0506e,
    body: (c) => { path(c, '#c99a62', () => { c.moveTo(16, 40); c.lineTo(44, 40); c.lineTo(46, 62); c.lineTo(14, 62); }); path(c, '#e0506e', () => { c.moveTo(14, 52); c.lineTo(5, 64); c.lineTo(14, 63); }); path(c, '#e0506e', () => { c.moveTo(46, 52); c.lineTo(55, 64); c.lineTo(46, 63); }); for (const [x, col] of [[23, '#e0506e'], [30, '#ffe27a'], [37, '#6fc28a']] as const) { c.lineWidth = 2; blob(c, x, 53, 2.8, 2.8, col); } },
    head: (c) => { path(c, '#c99a62', () => { c.moveTo(9, 14); c.lineTo(30, -1); c.lineTo(51, 14); c.lineTo(50, 43); c.lineTo(10, 43); }); line(c, '#a87a48', 2.5, () => { c.moveTo(12, 14); c.lineTo(48, 14); }); blob(c, 30, 28, 16, 13.5, SKIN); c.save(); c.beginPath(); c.ellipse(30, 28, 14, 11.5, 0, 0, 7); c.clip(); path(c, HAIR, () => { c.moveTo(12, 22); c.lineTo(20, 24); c.lineTo(26, 18); c.lineTo(33, 23); c.lineTo(38, 18); c.lineTo(48, 22); c.lineTo(48, 8); c.lineTo(12, 8); }); c.restore(); line(c, '#cfc6e6', 3, () => { c.ellipse(30, 28, 16, 13.5, 0, 0, 7); }); },
    back: (c) => { path(c, '#c99a62', () => { c.moveTo(9, 14); c.lineTo(30, -1); c.lineTo(51, 14); c.lineTo(50, 43); c.lineTo(10, 43); }); line(c, '#a87a48', 2.5, () => { c.moveTo(12, 14); c.lineTo(48, 14); }); line(c, '#fff3d6', 5, () => { c.moveTo(14, 30); c.lineTo(46, 30); }); path(c, '#e0506e', () => { c.moveTo(27, 20); c.lineTo(33, 20); c.lineTo(35, 42); c.lineTo(25, 42); }); },
  },
  rhubarbe: {
    boot: '#6fa65a', sleeve: 0xd8567e, skin: TINT, hem: 8, scarf: 0x8fce6b,
    body: (c) => { tunic(c, '#d8567e', 3); line(c, '#f3a3b8', 3, () => { for (const x of [21, 30, 39]) { c.moveTo(x, 46); c.lineTo(x + (x - 30) * 0.25, 61); } }); line(c, '#8fce6b', 4, () => { c.moveTo(16, 56); c.quadraticCurveTo(30, 61, 44, 56); }); },
    head: (c) => { for (const [x, a] of [[17, -2.1], [43, -1.05], [30, -1.57]] as const) leaf(c, x, 6, a, '#7fc45e', 1.7); face(c); hair(c); path(c, '#d8567e', () => { c.moveTo(13, 16); c.lineTo(14, 6); c.lineTo(22, 11); c.lineTo(30, 4); c.lineTo(38, 11); c.lineTo(46, 6); c.lineTo(47, 16); c.quadraticCurveTo(30, 10, 13, 16); }); ring(c, '#7fc45e'); },
    back: (c) => { for (const [x, a] of [[17, -2.1], [43, -1.05], [30, -1.57]] as const) leaf(c, x, 6, a, '#7fc45e', 1.7); nape(c); path(c, '#d8567e', () => { c.moveTo(12, 17); c.lineTo(14, 6); c.lineTo(22, 11); c.lineTo(30, 4); c.lineTo(38, 11); c.lineTo(46, 6); c.lineTo(48, 17); c.quadraticCurveTo(30, 25, 12, 17); }); ring(c, '#7fc45e'); },
  },
  taupin: {
    boot: '#3d3052', sleeve: 0x5a4a78, skin: TINT, hem: 9, scarf: 0xd7b36a,
    body: (c) => { tunic(c, '#5a4a78'); path(c, '#8a5a3a', () => { c.moveTo(15, 53); c.quadraticCurveTo(30, 59, 45, 53); c.lineTo(45, 58); c.quadraticCurveTo(30, 64, 15, 58); }); spot(c, 30, 58, 3, '#d7b36a'); line(c, '#d7b36a', 2.5, () => { c.moveTo(22, 42); c.lineTo(38, 53); }); },
    head: (c) => { face(c); fringe(c); path(c, '#d7b36a', () => { c.moveTo(9, 18); c.quadraticCurveTo(12, 1, 30, 1); c.quadraticCurveTo(48, 1, 51, 18); c.quadraticCurveTo(30, 10, 9, 18); }); c.save(); c.globalAlpha = 0.35; spot(c, 30, 7, 11, '#ffffff'); c.restore(); blob(c, 30, 7, 6, 6, '#fff8c8'); ring(c, '#3d3052'); },
    back: (c) => { under(c); path(c, '#d7b36a', () => { c.moveTo(9, 22); c.quadraticCurveTo(12, 1, 30, 1); c.quadraticCurveTo(48, 1, 51, 22); c.quadraticCurveTo(30, 30, 9, 22); }); line(c, '#8a5a3a', 3.5, () => { c.moveTo(12, 16); c.quadraticCurveTo(30, 23, 48, 16); }); ring(c, '#3d3052'); },
  },
  atchoum: {
    boot: '#ffffff', sleeve: 0xf2f7ff, skin: TINT, hem: 10, scarf: 0xe0506e,
    body: (c) => { path(c, '#f2f7ff', () => { c.moveTo(19, 39); c.lineTo(41, 39); c.quadraticCurveTo(49, 50, 47, 58); for (const x of [41, 34, 27, 20]) { c.lineTo(x + 3, 65); c.lineTo(x, 60); } c.lineTo(13, 58); c.quadraticCurveTo(11, 50, 19, 39); }); path(c, '#e0506e', () => { c.moveTo(24, 48); c.lineTo(36, 48); c.quadraticCurveTo(38, 57, 30, 59); c.quadraticCurveTo(22, 57, 24, 48); }); line(c, '#ffffff', 2, () => { c.moveTo(27, 52); c.lineTo(33, 52); }); },
    head: (c) => { for (const s of [-1, 1]) { blob(c, 30 + s * 17, 9, 6.5, 6.5, '#f2f7ff'); spot(c, 30 + s * 17, 9, 3, '#ffb3cf'); } face(c); fringe(c); path(c, '#f2f7ff', () => { c.moveTo(9, 39); c.quadraticCurveTo(2, 4, 30, 3); c.quadraticCurveTo(58, 4, 51, 39); c.lineTo(47, 33); c.lineTo(47, 24); c.lineTo(42, 19); c.lineTo(37, 14); c.lineTo(30, 17); c.lineTo(23, 14); c.lineTo(18, 19); c.lineTo(13, 24); c.lineTo(13, 33); }); ring(c, '#e0506e'); },
    back: (c) => { for (const s of [-1, 1]) blob(c, 30 + s * 17, 9, 6.5, 6.5, '#f2f7ff'); path(c, '#f2f7ff', () => { c.moveTo(9, 38); c.quadraticCurveTo(2, 4, 30, 3); c.quadraticCurveTo(58, 4, 51, 38); c.quadraticCurveTo(30, 50, 9, 38); }); line(c, '#b9cbe8', 2.5, () => { for (const [x, y] of [[20, 18], [34, 14], [27, 28], [40, 27]] as const) { c.moveTo(x, y); c.lineTo(x + 3, y + 5); c.lineTo(x + 6, y); } }); ring(c, '#e0506e'); },
  },
  odile: {
    boot: '#ffffff', sleeve: 0xbfe6f5, skin: TINT, hem: 7, scarf: 0xffffff,
    body: (c) => { path(c, '#ffffff', () => { c.moveTo(20, 52); c.lineTo(40, 52); c.quadraticCurveTo(54, 56, 53, 61); c.lineTo(46, 58); c.lineTo(41, 64); c.lineTo(35, 59); c.lineTo(30, 65); c.lineTo(25, 59); c.lineTo(19, 64); c.lineTo(14, 58); c.lineTo(7, 61); c.quadraticCurveTo(6, 56, 20, 52); }); path(c, '#8fcfe8', () => { c.moveTo(19, 39); c.lineTo(41, 39); c.quadraticCurveTo(43, 48, 41, 54); c.quadraticCurveTo(30, 59, 19, 54); c.quadraticCurveTo(17, 48, 19, 39); }); for (const [x, y] of [[25, 47], [31, 51], [36, 46]] as const) spot(c, x, y, 1.6, '#ffffff'); },
    head: (c) => { for (const s of [-1, 1]) for (const [a, k] of [[0.25, 1.5], [0.7, 1.2]] as const) leaf(c, 30 + s * 19, 14, s > 0 ? -a : Math.PI + a, '#ffffff', k); face(c); hair(c); path(c, '#8fcfe8', () => { c.moveTo(14, 15); c.quadraticCurveTo(22, 6, 30, 1); c.quadraticCurveTo(38, 6, 46, 15); c.quadraticCurveTo(30, 9, 14, 15); }); spot(c, 30, 8, 2.6, '#ffffff'); ring(c, '#ffffff'); },
    back: (c) => { for (const s of [-1, 1]) for (const [a, k] of [[0.25, 1.5], [0.7, 1.2]] as const) leaf(c, 30 + s * 19, 14, s > 0 ? -a : Math.PI + a, '#ffffff', k); nape(c); line(c, INK, 7, () => { c.moveTo(12, 15); c.quadraticCurveTo(30, 23, 48, 15); }); line(c, '#8fcfe8', 3.5, () => { c.moveTo(12, 15); c.quadraticCurveTo(30, 23, 48, 15); }); ring(c, '#ffffff'); },
  },
  bernard: {
    boot: '#f0bf94', sleeve: 0x3fa7a0, skin: TINT, hem: 7, scarf: 0xffb37a,
    body: (c) => { blob(c, 11, 47, 10, 13, '#ffb37a'); line(c, '#fff3d6', 3, () => { c.arc(11, 47, 5, 0.4, 5); }); tunic(c, '#3fa7a0'); for (const [x, y] of [[21, 56], [38, 48], [37, 59], [24, 46]] as const) { for (let i = 0; i < 5; i++) spot(c, x + Math.cos(i * 1.26) * 2.6, y + Math.sin(i * 1.26) * 2.6, 1.7, '#ffffff'); spot(c, x, y, 1.5, '#ffe27a'); } line(c, INK, 2, () => { c.moveTo(30, 42); c.lineTo(30, 61); }); },
    head: (c) => { face(c); hair(c); for (const s of [-1, 1]) blob(c, 30 + s * 8.5, 11, 7.5, 5.5, '#4a3a70'); line(c, INK, 4, () => { c.moveTo(27, 10); c.lineTo(33, 10); }); line(c, '#c9b6ff', 2, () => { c.moveTo(18, 10); c.lineTo(22, 8); c.moveTo(35, 10); c.lineTo(39, 8); }); path(c, '#3fa7a0', () => { c.moveTo(15, 40); c.lineTo(30, 49); c.lineTo(45, 40); c.lineTo(42, 51); c.lineTo(30, 49); c.lineTo(18, 51); }); },
    back: (c) => { nape(c); path(c, '#ffb37a', () => { c.moveTo(9, 58); c.quadraticCurveTo(4, 36, 30, 34); c.quadraticCurveTo(56, 36, 51, 58); c.quadraticCurveTo(30, 66, 9, 58); }); line(c, '#fff3d6', 3.5, () => { c.arc(30, 49, 8, 0.4, 5.4); }); },
  },
  maurice: {
    boot: '#f0bf94', sleeve: 0xe0506e, skin: TINT, hem: 7, scarf: 0xffffff,
    body: (c) => { tunic(c, '#ffffff'); path(c, '#e0506e', () => { c.moveTo(19, 39); c.lineTo(41, 39); c.lineTo(44, 49); c.lineTo(16, 49); }); c.lineWidth = 11; c.beginPath(); c.ellipse(30, 56, 19, 6, 0, 0, 7); c.stroke(); line(c, '#ffffff', 5.5, () => { c.ellipse(30, 56, 19, 6, 0, 0, 7); }); c.save(); c.setLineDash([9, 11]); line(c, '#e0506e', 5.5, () => { c.ellipse(30, 56, 19, 6, 0, 0, 7); }); c.restore(); },
    head: (c) => { face(c); fringe(c, 19); path(c, '#e0506e', () => { c.moveTo(12, 17); c.quadraticCurveTo(12, 1, 30, 1); c.quadraticCurveTo(48, 1, 48, 17); c.quadraticCurveTo(30, 11, 12, 17); }); path(c, '#c23c5a', () => { c.moveTo(24, 14); c.quadraticCurveTo(48, 10, 60, 21); c.quadraticCurveTo(44, 21, 24, 14); }); line(c, '#ffffff', 3.5, () => { c.moveTo(30, 4); c.lineTo(30, 11); c.moveTo(26, 7.5); c.lineTo(34, 7.5); }); line(c, INK, 2, () => { c.moveTo(20, 40); c.quadraticCurveTo(30, 54, 40, 40); }); blob(c, 30, 49, 4, 3, '#ffe27a'); },
    back: (c) => { under(c); path(c, '#e0506e', () => { c.moveTo(11, 23); c.quadraticCurveTo(12, 1, 30, 1); c.quadraticCurveTo(48, 1, 49, 23); c.quadraticCurveTo(30, 30, 11, 23); }); line(c, INK, 2, () => { c.moveTo(30, 3); c.lineTo(30, 26); }); },
  },
  feuilles: {
    boot: '#7a4a3a', sleeve: 0xa8583c, skin: TINT, hem: 8, scarf: 0x9a3f5a,
    body: (c) => { tunic(c, '#8a4636', 6); for (const [x, y, a, col] of [[13, 58, 1.9, '#e2a052'], [22, 61, 1.7, '#c9764a'], [31, 62, 1.5, '#f0c878'], [40, 60, 1.3, '#c9764a'], [47, 57, 1.1, '#e2a052'], [18, 50, 1.9, '#f0c878'], [27, 52, 1.6, '#e2a052'], [36, 51, 1.4, '#c9764a'], [43, 49, 1.1, '#f0c878']] as const) leaf(c, x, y, a, col, 0.85); },
    head: (c) => { face(c); hair(c); for (const [x, y, a, col] of [[13, 15, -2.4, '#c9764a'], [21, 9, -2, '#f0c878'], [30, 7, -1.57, '#e2a052'], [39, 9, -1.1, '#c9764a'], [47, 15, -0.7, '#f0c878']] as const) leaf(c, x, y, a, col, 1.05); ring(c, '#9a3f5a'); leaf(c, 30, 48, 1.5, '#f0c878', 0.8); },
    back: (c) => { nape(c); for (const [x, y, a, col] of [[13, 15, -2.4, '#c9764a'], [21, 9, -2, '#f0c878'], [30, 7, -1.57, '#e2a052'], [39, 9, -1.1, '#c9764a'], [47, 15, -0.7, '#f0c878']] as const) leaf(c, x, y, a, col, 1.05); path(c, '#8a4636', () => { c.moveTo(12, 36); c.quadraticCurveTo(30, 31, 48, 36); c.lineTo(51, 58); c.quadraticCurveTo(30, 64, 9, 58); }); for (const [x, y, a, col] of [[16, 55, 1.9, '#e2a052'], [26, 58, 1.6, '#c9764a'], [35, 58, 1.5, '#f0c878'], [44, 55, 1.2, '#e2a052'], [20, 45, 1.8, '#f0c878'], [31, 47, 1.6, '#e2a052'], [41, 45, 1.3, '#c9764a']] as const) leaf(c, x, y, a, col, 0.95); },
  },
};
