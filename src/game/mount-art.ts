import type Phaser from 'phaser';
import { blob, INK, make } from './textures';

type C = CanvasRenderingContext2D;
/** Morceau d'une monture : son image, son articulation (px, py) et sa place au repos. Sol à y = 0, avant vers la droite. */
interface Part { id: string; w: number; h: number; px: number; py: number; x: number; y: number; draw: (c: C) => void }
interface Shift { x?: number; y?: number; a?: number; sx?: number; sy?: number }
/** Allure : phase de la foulée, élan de 0 à 1, saut de 0 à 1 (`air`) et sens du saut (1 il monte, -1 il retombe). */
interface Gait { phase: number; run: number; air: number; climb: number; clock: number }
interface Look { seat: { x: number; y: number }; parts: Part[]; move: (g: Gait) => { all: Shift; parts: Record<string, Shift>; feet?: { x: number; y: number }[] } }

const deg = (r: number): number => (r * 180) / Math.PI;
const fill = (c: C, color: string) => { c.closePath(); c.fillStyle = color; c.fill(); c.stroke(); };
const dot = (c: C, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(x + r * 0.35, y - r * 0.4, r * 0.34, 0, 7); c.fillStyle = '#ffffff'; c.fill(); };
const leaf = (c: C, x: number, y: number, a: number, color: string, k = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.lineWidth = 2.6; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(0, -8, 9, 0); c.quadraticCurveTo(0, 8, -8, 0); fill(c, color); c.restore(); };

// --- La poule --------------------------------------------------------------------------------
const henLeg = (c: C) => { c.lineWidth = 8; c.beginPath(); c.moveTo(0, 0); c.lineTo(2, 15); c.moveTo(-6, 17); c.lineTo(11, 17); c.stroke(); c.strokeStyle = '#f0a040'; c.lineWidth = 3.6; c.stroke(); };
const HEN: Look = {
  seat: { x: -5, y: -57 },
  parts: [
    { id: 'patte1', w: 34, h: 34, px: 15, py: 6, x: -5, y: -19, draw: henLeg },
    { id: 'queue', w: 50, h: 56, px: 42, py: 40, x: -30, y: -44, draw: (c) => { for (const [a, col] of [[-2.5, '#e6d3bd'], [-2.05, '#fff3d6'], [-1.6, '#e6d3bd']] as const) { c.save(); c.rotate(a); blob(c, 19, 0, 19, 9, col); c.restore(); } } },
    { id: 'corps', w: 100, h: 72, px: 50, py: 36, x: 0, y: -40, draw: (c) => { blob(c, 0, 0, 41, 27, '#fff3d6'); c.globalAlpha = 0.5; c.beginPath(); c.ellipse(-2, 16, 27, 7, 0, 0, 7); c.fillStyle = '#e6d3bd'; c.fill(); c.globalAlpha = 1; } },
    { id: 'patte2', w: 34, h: 34, px: 15, py: 6, x: 7, y: -18, draw: henLeg },
    { id: 'aile', w: 58, h: 38, px: 44, py: 14, x: 8, y: -44, draw: (c) => { c.beginPath(); c.moveTo(6, -6); c.quadraticCurveTo(-14, -12, -36, 6); c.quadraticCurveTo(-27, 8, -27, 13); c.quadraticCurveTo(-17, 12, -14, 18); c.quadraticCurveTo(8, 16, 6, -6); fill(c, '#e6d3bd'); } },
    { id: 'tete', w: 66, h: 74, px: 18, py: 58, x: 27, y: -44, draw: (c) => {
      c.beginPath(); c.moveTo(-10, 8); c.quadraticCurveTo(-8, -20, 0, -32); c.lineTo(20, -30); c.quadraticCurveTo(18, -8, 14, 10); c.fillStyle = '#fff3d6'; c.fill(); c.stroke(); c.beginPath(); c.ellipse(1, 9, 11, 6, 0.1, 0, 7); c.fill();
      for (const [x, y] of [[3, -46], [11, -49], [19, -45]] as const) blob(c, x, y, 5.5, 6.5, '#e0506e');
      blob(c, 11, -31, 16, 15, '#fff3d6');
      c.beginPath(); c.moveTo(24, -36); c.lineTo(40, -29); c.lineTo(24, -23); fill(c, '#f0a040');
      blob(c, 23, -16, 4.5, 6.5, '#e0506e');
      dot(c, 16, -32, 4);
      // Le sourcil de quelqu'un qui juge.
      c.lineWidth = 3.4; c.beginPath(); c.moveTo(9, -39); c.lineTo(21, -36); c.stroke();
    } },
  ],
  move: ({ phase, run, air, clock }) => {
    const s = Math.sin(phase), up = Math.abs(s), flap = air > 0 ? Math.sin(clock * 38) : 0, peck = run ? 0 : Math.max(0, Math.sin(clock * 0.9) - 0.93) * 8;
    return {
      all: { y: -up * 7 * run, a: s * 4 * run },
      parts: {
        patte1: air > 0 ? { a: 40, y: -4 } : { a: s * 44 * run, y: -Math.max(0, s) * 7 * run }, patte2: air > 0 ? { a: -30, y: -4 } : { a: -s * 44 * run, y: -Math.max(0, -s) * 7 * run },
        corps: { sy: 1 + Math.sin(clock * 3) * 0.02 }, queue: { a: s * 8 * run + Math.sin(clock * 2.2) * 3 },
        aile: { a: air > 0 ? 35 + flap * 45 : up * 14 * run, sy: 1 }, tete: { x: Math.cos(phase * 2) * 5 * run, a: peck * 22 + (run ? Math.cos(phase * 2) * 4 : Math.sin(clock * 1.7) * 4) },
      },
    };
  },
};

// --- L'escargot de course --------------------------------------------------------------------
const SNAIL: Look = {
  seat: { x: -11, y: -63 },
  parts: [
    { id: 'oeil1', w: 26, h: 40, px: 9, py: 34, x: 40, y: -36, draw: (c) => { c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.lineTo(4, -18); c.stroke(); c.strokeStyle = '#c9a7d8'; c.lineWidth = 4; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3.4; blob(c, 5, -22, 7.5, 7.5, '#ffffff'); dot(c, 7, -22, 3.4); } },
    { id: 'corps', w: 132, h: 62, px: 66, py: 56, x: 0, y: 0, draw: (c) => {
      c.beginPath(); c.moveTo(-58, 0); c.quadraticCurveTo(-40, -19, -12, -18); c.quadraticCurveTo(16, -18, 24, -34); c.quadraticCurveTo(32, -50, 48, -42); c.quadraticCurveTo(60, -34, 52, -17); c.quadraticCurveTo(48, -5, 54, 0); fill(c, '#c9a7d8');
      c.lineWidth = 3; c.beginPath(); c.arc(47, -23, 6, 0.2, 2); c.stroke();
      c.strokeStyle = '#a582b8'; c.beginPath(); for (const x of [-36, -20, -4, 12, 28]) { c.moveTo(x, -5); c.lineTo(x + 5, -10); } c.stroke();
    } },
    { id: 'coquille', w: 84, h: 84, px: 42, py: 74, x: -11, y: -6, draw: (c) => {
      blob(c, 0, -32, 33, 31, '#4f8fd0');
      c.save(); c.beginPath(); c.ellipse(0, -32, 31, 29, 0, 0, 7); c.clip(); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-40, -52); c.lineTo(-24, -66); c.lineTo(40, -16); c.lineTo(28, 2); c.fill(); c.fillStyle = '#3b74b4'; c.beginPath(); c.ellipse(0, -2, 30, 9, 0, 0, 7); c.fill(); c.restore();
      c.beginPath(); c.ellipse(0, -32, 33, 31, 0, 0, 7); c.stroke();
      blob(c, 1, -31, 14, 14, '#fff3d6');
      c.lineWidth = 4.6; c.beginPath(); c.moveTo(-3, -36); c.lineTo(2, -40); c.lineTo(2, -23); c.stroke();
    } },
    { id: 'oeil2', w: 26, h: 40, px: 9, py: 34, x: 49, y: -35, draw: (c) => { c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.lineTo(4, -18); c.stroke(); c.strokeStyle = '#c9a7d8'; c.lineWidth = 4; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3.4; blob(c, 5, -22, 7.5, 7.5, '#ffffff'); dot(c, 7, -22, 3.4); } },
  ],
  move: ({ phase, run, air, climb, clock }) => {
    // Il s'étire et se ramasse, très vite.
    const s = Math.sin(phase * 0.8), wave = Math.sin(clock * 2.4), back = -26 * run;
    return {
      all: { y: -Math.max(0, s) * 2 * run },
      parts: {
        corps: { sx: 1 + s * 0.13 * run + air * 0.12, sy: 1 - s * 0.14 * run + wave * 0.015 }, coquille: { a: -7 * run + s * 4 * run - climb * air * 8, x: -s * 4 * run, y: Math.abs(s) * -2 * run },
        oeil1: { a: back + wave * 5 + s * 6 * run, x: s * 6 * run }, oeil2: { a: back - wave * 6 + s * 6 * run, x: s * 6 * run },
      },
    };
  },
};

// --- La bicyclette ---------------------------------------------------------------------------
const WHEEL = 21, CRANK = { x: 1, y: -20 };
const wheel = (c: C) => {
  c.lineWidth = 2; c.strokeStyle = '#cfc6e6'; c.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; c.moveTo(Math.cos(a) * 17, Math.sin(a) * 17); c.lineTo(-Math.cos(a) * 17, -Math.sin(a) * 17); } c.stroke();
  c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.stroke(); c.strokeStyle = '#fff3d6'; c.lineWidth = 2.2; c.stroke();
  // Un catadioptre : on voit la roue tourner.
  c.strokeStyle = INK; c.lineWidth = 2.4; blob(c, 9, 0, 4.4, 3.4, '#ffe27a'); blob(c, 0, 0, 4, 4, '#8f86ad');
};
const tube = (c: C, ps: readonly (readonly [number, number])[], color: string, w = 6) => { for (const [lw, col] of [[w + 5, INK], [w, color]] as const) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); ps.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } c.strokeStyle = INK; };
const BIKE: Look = {
  seat: { x: -13, y: -57 },
  parts: [
    { id: 'roue1', w: 50, h: 50, px: 25, py: 25, x: -32, y: -WHEEL, draw: wheel },
    { id: 'roue2', w: 50, h: 50, px: 25, py: 25, x: 34, y: -WHEEL, draw: wheel },
    { id: 'cadre', w: 124, h: 92, px: 62, py: 84, x: 0, y: 0, draw: (c) => {
      const green = '#7cc27a';
      tube(c, [[-32, -21], [-10, -46], [22, -48], [1, -20], [-32, -21]], green, 5);
      tube(c, [[1, -20], [-12, -52]], green, 5);
      tube(c, [[34, -21], [21, -60]], green, 5);
      tube(c, [[21, -60], [12, -66]], '#8f86ad', 4);
      // Selle, panier et la feuille qui l'a guidée jusqu'ici.
      c.lineWidth = 4; c.beginPath(); c.moveTo(-25, -57); c.quadraticCurveTo(-12, -60, 0, -55); c.quadraticCurveTo(-10, -49, -22, -50); fill(c, '#8a5a3a');
      c.beginPath(); c.moveTo(24, -64); c.lineTo(52, -64); c.lineTo(48, -44); c.lineTo(28, -44); fill(c, '#c98a3c'); c.lineWidth = 2.4; c.beginPath(); c.moveTo(27, -57); c.lineTo(50, -57); c.moveTo(28, -51); c.lineTo(49, -51); c.stroke();
      leaf(c, 34, -69, -0.9, '#e2a052', 1.1); leaf(c, 44, -68, -0.3, '#c9764a', 1);
      blob(c, 30, -36, 5, 5, '#ffe27a');
    } },
    { id: 'pedale', w: 36, h: 36, px: 18, py: 18, x: CRANK.x, y: CRANK.y, draw: (c) => { tube(c, [[-10, 0], [10, 0]], '#8f86ad', 3); c.lineWidth = 3; blob(c, 0, 0, 5, 5, '#8f86ad'); } },
  ],
  move: ({ phase, run, air, climb, clock }) => {
    const turn = phase * 0.62, roll = deg(phase * 1.25);
    return {
      all: { y: -Math.abs(Math.sin(phase)) * 2 * run, a: -climb * air * 6 + Math.sin(clock * 1.6) * (1 - run) * 1.5 },
      parts: { roue1: { a: roll }, roue2: { a: roll }, pedale: { a: deg(turn) }, cadre: {} },
      feet: [1, -1].map((s) => ({ x: CRANK.x + Math.cos(turn) * 10 * s, y: CRANK.y + Math.sin(turn) * 10 * s - 2 })),
    };
  },
};

// --- Le cerf de l'automne --------------------------------------------------------------------
const COAT = '#c07a4a', DARK = '#97583a', LIGHT = '#f0d2a4';
const stagLeg = (color: string, hind: boolean) => (c: C) => {
  c.beginPath(); c.moveTo(-9, -8); c.quadraticCurveTo(hind ? -12 : -7, 10, hind ? -8 : -4, 18); c.lineTo(-4, 33); c.lineTo(5, 33); c.lineTo(4, 17); c.quadraticCurveTo(10, 4, 9, -8); fill(c, color);
  c.beginPath(); c.moveTo(-5, 31); c.lineTo(6, 31); c.lineTo(8, 39); c.lineTo(-5, 39); fill(c, '#4a3350');
};
const antler = (c: C, k: number, color: string) => {
  const branch = [[[0, 0], [-7, -17], [-3, -34]], [[-6, -13], [-18, -23]], [[-6, -21], [7, -31]], [[-3, -34], [-14, -43]]] as const;
  for (const [w, col] of [[8.5, INK], [4, color]] as const) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); for (const b of branch) b.forEach(([x, y], i) => (i ? c.lineTo(x * k, y) : c.moveTo(x * k, y))); c.stroke(); }
  c.strokeStyle = INK;
};
const STAG: Look = {
  seat: { x: -7, y: -72 },
  parts: [
    { id: 'jambe1', w: 40, h: 62, px: 20, py: 16, x: -22, y: -39, draw: stagLeg(DARK, true) },
    { id: 'jambe3', w: 40, h: 62, px: 20, py: 16, x: 26, y: -39, draw: stagLeg(DARK, false) },
    { id: 'queue', w: 34, h: 34, px: 26, py: 24, x: -37, y: -60, draw: (c) => { leaf(c, -8, -4, 0.5, '#e2a052', 1.5); blob(c, 0, 0, 6, 6, LIGHT); } },
    { id: 'corps', w: 104, h: 60, px: 52, py: 30, x: 0, y: -52, draw: (c) => {
      c.beginPath(); c.moveTo(-40, -8); c.quadraticCurveTo(-32, -23, -8, -18); c.quadraticCurveTo(20, -22, 38, -14); c.quadraticCurveTo(47, 2, 36, 15); c.quadraticCurveTo(6, 20, -26, 17); c.quadraticCurveTo(-46, 14, -40, -8); fill(c, COAT);
      c.beginPath(); c.moveTo(-26, 14); c.quadraticCurveTo(4, 7, 32, 12); c.quadraticCurveTo(4, 18, -26, 14); c.fillStyle = LIGHT; c.fill();
      c.fillStyle = LIGHT; for (const [x, y] of [[-31, -7], [-24, -1], [-32, 3], [26, -6], [31, 1]] as const) { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
      // Un tapis de feuilles pour s'asseoir.
      c.beginPath(); c.moveTo(-24, -20); c.quadraticCurveTo(-7, -13, 12, -20); c.lineTo(14, 2); c.quadraticCurveTo(-6, 10, -25, 2); fill(c, '#7a4a78');
      for (const [x, a, col] of [[-20, 1.4, '#e2a052'], [-6, 1.6, '#f0c878'], [9, 1.8, '#c9764a']] as const) leaf(c, x, 5, a, col, 0.9);
    } },
    { id: 'jambe2', w: 40, h: 62, px: 20, py: 16, x: -29, y: -39, draw: stagLeg(COAT, true) },
    { id: 'jambe4', w: 40, h: 62, px: 20, py: 16, x: 31, y: -39, draw: stagLeg(COAT, false) },
    { id: 'tete', w: 104, h: 126, px: 34, py: 106, x: 30, y: -56, draw: (c) => {
      c.save(); c.translate(21, -46); antler(c, 1, '#a89080'); c.restore();
      c.beginPath(); c.moveTo(-11, 8); c.quadraticCurveTo(-3, -20, 9, -40); c.lineTo(28, -32); c.quadraticCurveTo(20, -12, 14, 12); c.quadraticCurveTo(0, 18, -11, 8); fill(c, COAT);
      c.beginPath(); c.moveTo(16, 6); c.quadraticCurveTo(12, -8, 21, -24); c.quadraticCurveTo(22, -4, 16, 6); c.fillStyle = LIGHT; c.fill();
      c.beginPath(); c.moveTo(6, -44); c.quadraticCurveTo(-10, -48, -12, -40); c.quadraticCurveTo(-4, -32, 8, -36); fill(c, COAT);
      c.beginPath(); c.moveTo(6, -36); c.quadraticCurveTo(8, -52, 24, -50); c.quadraticCurveTo(36, -46, 46, -37); c.quadraticCurveTo(50, -29, 41, -26); c.quadraticCurveTo(20, -22, 6, -36); fill(c, COAT);
      c.beginPath(); c.moveTo(24, -27); c.quadraticCurveTo(36, -30, 46, -32); c.quadraticCurveTo(44, -26, 38, -26); c.fillStyle = LIGHT; c.fill();
      blob(c, 45, -36, 4, 3.6, INK); dot(c, 24, -40, 4);
      c.save(); c.translate(13, -48); antler(c, 1, LIGHT);
      for (const [x, y, a, col] of [[-18, -26, 3.6, '#e2a052'], [-14, -45, 4, '#f0c878'], [-2, -40, 4.9, '#c9764a'], [9, -34, -0.7, '#e2a052'], [-9, -20, 2.9, '#c9764a']] as const) leaf(c, x, y, a, col, 0.95);
      c.restore();
    } },
  ],
  move: ({ phase, run, air, climb, clock }) => {
    // Un galop : l'arrière pousse, l'avant s'étend.
    const p = phase * 0.75, s = Math.sin(p), t = Math.sin(p + 0.7), breath = Math.sin(clock * 2);
    const leg = (k: number) => (air > 0 ? k : 0);
    return {
      all: { y: -Math.max(0, s) * 11 * run, a: Math.cos(p) * 6 * run },
      parts: {
        jambe1: { a: air > 0 ? leg(48) : s * 42 * run }, jambe2: { a: air > 0 ? leg(36) : t * 42 * run }, jambe3: { a: air > 0 ? leg(-52) : -s * 44 * run }, jambe4: { a: air > 0 ? leg(-38) : -t * 44 * run },
        corps: { sy: 1 + breath * 0.012 }, queue: { a: breath * 8 + s * 14 * run }, tete: { a: 12 * run - Math.cos(p) * 9 * run + breath * 2 * (1 - run) - climb * air * 6 },
      },
    };
  },
};

export const LOOKS: Record<string, Look> = { cunegonde: HEN, fulgurant: SNAIL, bicyclette: BIKE, sire_roux: STAG };
export const MOUNT_LOOKS = Object.keys(LOOKS);

export function makeMounts(scene: Phaser.Scene): void {
  for (const [id, l] of Object.entries(LOOKS)) for (const p of l.parts) make(scene, `monture_${id}_${p.id}`, p.w, p.h, (c) => { c.translate(p.px, p.py); p.draw(c); });
}

/** Portrait d'une monture pour les menus. `hidden` : on n'en voit que l'ombre. */
export function mountPortrait(id: string, hidden = false): HTMLCanvasElement {
  const to = document.createElement('canvas'), c = to.getContext('2d')!, k = 2, l = LOOKS[id]!;
  to.width = 150 * k; to.height = 170 * k;
  c.scale(k, k); c.translate(68, 162);
  for (const p of l.parts) { c.save(); c.translate(p.x, p.y); c.lineJoin = c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = INK; p.draw(c); c.restore(); }
  if (hidden) { c.globalCompositeOperation = 'source-in'; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1a1230'; c.fillRect(0, 0, to.width, to.height); }
  return to;
}
