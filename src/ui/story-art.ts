/** Tableaux de l'histoire, dessinés par code sur une toile de 1280 x 720, qui déborde de `WIDE` à gauche et à droite. `t` : secondes depuis l'entrée du tableau. */
export type C = CanvasRenderingContext2D;
export type Scene = (c: C, t: number) => void;

const W = 1280, H = 720, GOLD = '#ffe27a';
export const WIDE = 700, INK = '#2b1d3a', CREAM = '#fff8ee';
/** Printemps, été, automne, hiver. */
export const SEASONS = ['#9ee06a', '#ffd84a', '#f08a3c', '#9fdcff'] as const;

export const ease = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
/** Hasard fixe : le même décor à chaque image. */
export const seed = (i: number) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

export function sky(c: C, ...stops: string[]): void {
  const g = c.createLinearGradient(0, 0, 0, H);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.fillStyle = g;
  c.fillRect(-WIDE, 0, W + WIDE * 2, H);
}

export function stars(c: C, n: number, t: number): void {
  for (let i = 0; i < n; i++) {
    c.globalAlpha = 0.35 + 0.4 * Math.sin(t * 1.5 + i * 2.3) ** 2;
    c.fillStyle = CREAM;
    c.beginPath(); c.arc(seed(i) * (W + 900) - 450, seed(i + 99) * H * 0.7, 1 + seed(i + 200) * 1.8, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
}

export function hill(c: C, y: number, swell: number, shift: number, color: string): void {
  c.fillStyle = color;
  c.beginPath(); c.moveTo(-WIDE, H);
  for (let x = -WIDE; x <= W + WIDE; x += 20) c.lineTo(x, y - Math.sin((x + shift) / 210) * swell - Math.sin((x + shift) / 97) * swell * 0.25);
  c.lineTo(W + WIDE, H); c.fill();
}

export function glow(c: C, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, `${color}00`);
  c.globalAlpha = alpha; c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}

function at(c: C, x: number, y: number, angle: number, scale: number, draw: () => void): void {
  c.save(); c.translate(x, y); c.rotate(angle); c.scale(scale, scale); draw(); c.restore();
}

export function leaf(c: C, x: number, y: number, angle: number, size: number, color: string, line = 0): void {
  at(c, x, y, angle, size, () => {
    c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(10, -3, 0, 12); c.quadraticCurveTo(-10, -3, 0, -12);
    c.fillStyle = color; c.fill();
    if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.moveTo(0, -7); c.lineTo(0, 17); c.stroke(); }
  });
}

function heart(c: C, x: number, y: number, size: number, color: string | null, alpha = 1): void {
  at(c, x, y, 0, size, () => {
    c.beginPath(); c.moveTo(0, 22);
    c.bezierCurveTo(-34, -2, -20, -28, 0, -11); c.bezierCurveTo(20, -28, 34, -2, 0, 22);
    c.globalAlpha = alpha; c.lineWidth = 5; c.strokeStyle = color ? INK : '#8d80ad'; c.lineJoin = 'round';
    if (!color) c.setLineDash([7, 7]);
    c.stroke(); c.setLineDash([]);
    if (color) { c.fillStyle = color; c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-9, -8, 5, 3.4, -0.7, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  });
}

/** L'aventurier : une silhouette encapuchonnée, un sac, une longue écharpe claire. */
export function traveler(c: C, x: number, y: number, size: number, t: number, body = INK, fall = 0): void {
  at(c, x, y, fall, size, () => {
    c.lineWidth = 9; c.strokeStyle = GOLD; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(4, -62);
    for (let i = 1; i <= 7; i++) c.lineTo(4 + i * 9, -62 + Math.sin(t * 3.2 - i * 0.7) * i * 1.5 - i * (fall ? 7 : 1.2));
    c.stroke();
    c.fillStyle = body;
    c.beginPath(); c.roundRect(-9, -10, 8, 14, 3); c.roundRect(2, -10, 8, 14, 3); c.fill();
    c.beginPath(); c.moveTo(-12, -60); c.quadraticCurveTo(-23, -24, -19, -6); c.lineTo(19, -6); c.quadraticCurveTo(22, -26, 12, -60); c.fill();
    c.beginPath(); c.roundRect(-27, -56, 17, 33, 7); c.fill();
    c.beginPath(); c.arc(0, -73, 16, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-14, -80); c.quadraticCurveTo(-8, -97, -20, -99); c.quadraticCurveTo(6, -101, 15, -78); c.fill();
    c.beginPath(); c.strokeStyle = GOLD; c.lineWidth = 8; c.moveTo(-11, -59); c.quadraticCurveTo(0, -54, 11, -59); c.stroke();
  });
}

export function tree(c: C, x: number, y: number, size: number, crown: string[], t: number): void {
  at(c, x, y, 0, size, () => {
    c.fillStyle = INK;
    c.beginPath(); c.moveTo(-24, 0); c.quadraticCurveTo(-8, -90, -14, -190); c.lineTo(14, -190); c.quadraticCurveTo(8, -90, 30, 0); c.fill();
    c.lineWidth = 11; c.strokeStyle = INK; c.lineCap = 'round';
    for (const [a, b] of [[-95, -235], [80, -250], [-40, -290], [45, -305]] as const) { c.beginPath(); c.moveTo(0, -165); c.quadraticCurveTo(a * 0.3, -210, a, b); c.stroke(); }
    [[-95, -250, 62], [80, -262, 66], [-30, -315, 72], [38, -330, 60], [0, -245, 66]].forEach(([a, b, r], i) => {
      c.fillStyle = crown[i % crown.length]!;
      c.beginPath(); c.arc(a! + Math.sin(t * 0.8 + i) * 4, b!, r!, 0, 7); c.fill();
    });
  });
}

function house(c: C, x: number, y: number, size: number, lit: number): void {
  at(c, x, y, 0, size, () => {
    c.fillStyle = '#1f1638';
    c.fillRect(-26, -36, 52, 36);
    c.beginPath(); c.moveTo(-36, -34); c.quadraticCurveTo(-4, -78, 6, -76); c.lineTo(36, -34); c.fill();
    c.globalAlpha = 0.15 + lit * 0.85; c.fillStyle = GOLD; c.fillRect(-8, -26, 15, 14); c.globalAlpha = 1;
  });
}

/** Habitant vu de loin, avec la braise de son Don. */
function folk(c: C, x: number, y: number, size: number, ember: number, color: string, t: number): void {
  at(c, x, y, 0, size, () => {
    c.fillStyle = '#1f1638';
    c.beginPath(); c.moveTo(-13, 0); c.quadraticCurveTo(-12, -36, 0, -38); c.quadraticCurveTo(12, -36, 13, 0); c.fill();
    c.beginPath(); c.arc(0, -44, 11, 0, 7); c.fill();
  });
  const y0 = y - 24 * size;
  if (ember > 0.02) { glow(c, x, y0, 46 * size, color, ember * 0.8); c.globalAlpha = ember; c.fillStyle = CREAM; c.beginPath(); c.arc(x, y0 + Math.sin(t * 4 + x) * 1.5, 5 * size, 0, 7); c.fill(); c.globalAlpha = 1; }
  else if (t > 0.1) { c.fillStyle = '#8d80ad'; c.globalAlpha = 0.5; c.beginPath(); c.arc(x + Math.sin(t * 2 + x) * 3, y0 - ((t * 22 + x) % 40), 3 * size, 0, 7); c.fill(); c.globalAlpha = 1; }
}

/** La Gardienne de l'Automne : un grand manteau de feuilles, sans visage. */
function guardian(c: C, x: number, y: number, size: number, t: number): void {
  at(c, x, y, 0, size, () => {
    c.fillStyle = '#4a2442';
    c.beginPath(); c.moveTo(-26, -190); c.quadraticCurveTo(-74, -80, -98, 0); c.lineTo(98, 0); c.quadraticCurveTo(74, -80, 26, -190); c.fill();
    for (let r = 0; r < 7; r++) for (let i = 0; i <= r + 3; i++) {
      const w = 26 + r * 11, k = i / (r + 3) - 0.5;
      leaf(c, k * w * 1.75, -172 + r * 26 + Math.sin(t + i + r) * 2, k * 0.9 + Math.sin(t * 1.4 + i * 2 + r) * 0.08, 1.5, ['#c8662e', '#a34a3a', '#e0913f', '#7d3a48'][(i + r * 3) % 4]!);
    }
    c.fillStyle = '#2b1d3a'; c.beginPath(); c.ellipse(0, -206, 25, 31, 0, 0, 7); c.fill();
    c.strokeStyle = '#c8662e'; c.lineWidth = 6; c.lineCap = 'round';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 14, -230); c.quadraticCurveTo(s * 34, -256, s * 28, -286); c.moveTo(s * 27, -254); c.quadraticCurveTo(s * 45, -262, s * 52, -280); c.stroke(); }
    c.fillStyle = GOLD; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 9, -204, 4, Math.sin(t * 0.7) > 0.96 ? 0.6 : 2.6, 0, 0, 7); c.fill(); }
  });
}

/** Les Cœurs-Saisons en ronde. `spin` avance l'année, `held` dit lesquels battent encore. */
function wheel(c: C, x: number, y: number, r: number, spin: number, t: number, held: readonly boolean[]): void {
  c.strokeStyle = 'rgba(255,226,122,.35)'; c.lineWidth = 4; c.setLineDash([3, 13]);
  c.beginPath(); c.ellipse(x, y, r, r * 0.42, 0, 0, 7); c.stroke(); c.setLineDash([]);
  held.map((on, i) => ({ on, i, a: spin + (i * Math.PI) / 2 })).sort((p, q) => Math.sin(p.a) - Math.sin(q.a)).forEach(({ on, i, a }) => {
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.42, near = 1.25 + Math.sin(a) * 0.3, beat = 1 + Math.max(0, Math.sin(t * 3 + i)) ** 6 * 0.13;
    if (on) glow(c, px, py, 130 * near, SEASONS[i]!, 0.55);
    heart(c, px, py, near * (on ? beat : 1), on ? SEASONS[i]! : null);
  });
}

function turnip(c: C, x: number, y: number, size: number, t: number): void {
  at(c, x, y, Math.sin(t * 5 + x) * 0.06, size, () => {
    c.fillStyle = '#1f1638';
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-44, -20, -34, -62, 0, -60); c.bezierCurveTo(34, -62, 44, -20, 0, 0); c.fill();
    for (const a of [-0.5, 0, 0.5]) leaf(c, a * 26, -72, a, 1.5, '#1f1638');
    c.fillStyle = CREAM;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 5, -34); c.lineTo(s * 17, -40); c.lineTo(s * 14, -28); c.fill(); }
  });
}

/** Un soir ordinaire, et une feuille qui remonte. */
const evening: Scene = (c, t) => {
  sky(c, '#3a2a5e', '#a0506e', '#f2a35e');
  glow(c, 300, 500, 330, '#ffe27a', 0.55);
  hill(c, 520, 26, 40, '#6b3a63'); hill(c, 590, 20, 380, '#472a55');
  tree(c, 930, 600, 1.25, ['#d9783a', '#e8993f', '#c4603a'], t);
  for (let i = 0; i < 11; i++) {
    const k = (t * (0.07 + seed(i) * 0.05) + seed(i + 20)) % 1;
    leaf(c, 760 + seed(i + 40) * 330 - k * 90 + Math.sin(k * 14 + i) * 24, 270 + k * 330, k * 9 + i, 1.1, ['#d9783a', '#e8993f', '#c4603a'][i % 3]!);
  }
  traveler(c, 640, 612, 1.5, t);
  const k = ease((t - 0.8) / 4.6), x = 720 + Math.sin(k * 7) * 46 + k * 60, y = 590 - k * 300;
  glow(c, x, y, 70 + Math.sin(t * 4) * 8, GOLD, 0.75);
  leaf(c, x, y, Math.sin(t * 2.5) * 0.5, 1.9, CREAM, 3);
  hill(c, 660, 12, 120, '#2b1d3a');
};

/** La chute entre deux mondes. */
const falling: Scene = (c, t) => {
  sky(c, '#171030', '#2f2260', '#4b3a8c');
  c.lineCap = 'round';
  for (let i = 0; i < 120; i++) {
    const v = 0.35 + seed(i) * 0.8, y = H * 1.15 - ((t * v + seed(i + 50)) % 1) * H * 1.3;
    c.strokeStyle = i % 9 ? 'rgba(255,248,238,.4)' : SEASONS[i % 4]!; c.lineWidth = 1.5 + seed(i + 9) * 2;
    const x = seed(i + 100) * (W + 900) - 450;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 30 + v * 60); c.stroke();
  }
  glow(c, 640, 760, 420 + t * 12, '#9ee06a', 0.5);
  hill(c, 735 - ease(t / 6) * 40, 14, 60, '#2c5a4a');
  const x = 640 + Math.sin(t * 0.9) * 40, y = 330 + Math.sin(t * 1.3) * 16;
  glow(c, x + 120, y - 70, 80, GOLD, 0.7);
  leaf(c, x + 120, y - 70, t * 1.7, 2, CREAM, 3);
  traveler(c, x, y + 40, 1.7, t * 2.4, '#0e0922', -0.55 + Math.sin(t * 1.1) * 0.25);
};

/** L'année qui tourne, et les braises qui descendent sur les maisons. */
const year: Scene = (c, t) => {
  sky(c, '#2a2160', '#5a4a9c', '#c88a9e');
  stars(c, 60, t);
  hill(c, 600, 22, 200, '#4a3a7a');
  [250, 350, 460, 790, 900, 1010].forEach((x, i) => house(c, x, 602 + seed(i) * 14, 1 + seed(i + 4) * 0.3, 1));
  hill(c, 652, 10, 10, '#2b1d3a');
  wheel(c, 640, 250, 260, t * 0.45, t, [true, true, true, true]);
  for (let i = 0; i < 12; i++) {
    const k = (t * 0.17 + seed(i)) % 1, x = 380 + seed(i + 30) * 520 + (seed(i + 60) - 0.5) * 360 * k, y = 300 + k * 290;
    glow(c, x, y, 24, SEASONS[i % 4]!, 0.9 * Math.sin(k * Math.PI)); c.globalAlpha = Math.sin(k * Math.PI); c.fillStyle = CREAM; c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); c.globalAlpha = 1;
  }
};

/** La Gardienne garde son Cœur et donne les trois autres. */
const stopped: Scene = (c, t) => {
  sky(c, '#1d1636', '#3d2a50', '#7a4550');
  glow(c, 640, 400, 420, '#f08a3c', 0.3);
  hill(c, 610, 16, 300, '#33214a');
  guardian(c, 640, 640, 1.75, t);
  heart(c, 640, 440, 1.5 + Math.sin(t * 2) * 0.04, SEASONS[2]);
  const k = ease((t - 0.6) / 3.2);
  ([[0, 210, 330], [3, 1070, 330], [1, 1000, 520]] as const).forEach(([i, x, y], n) => {
    const px = 640 + (x - 640) * k, py = 380 + (y - 380) * k - Math.sin(k * Math.PI) * 90;
    glow(c, px, py, 90, SEASONS[i], 0.5 * k); heart(c, px, py, 1.15, SEASONS[i], Math.min(1, k * 3));
    // Une couronne pour chaque souverain.
    at(c, px, py - 62 - (1 - k) * 60, Math.sin(t * 2 + n) * 0.06, 1, () => {
      c.globalAlpha = ease((t - 3) / 1); c.fillStyle = '#f2c14e'; c.strokeStyle = INK; c.lineWidth = 5; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-26, 14); c.lineTo(-30, -14); c.lineTo(-13, 0); c.lineTo(0, -20); c.lineTo(13, 0); c.lineTo(30, -14); c.lineTo(26, 14); c.closePath(); c.stroke(); c.fill(); c.globalAlpha = 1;
    });
  });
  for (let i = 0; i < 16; i++) leaf(c, seed(i) * W, 80 + seed(i + 7) * 470, seed(i + 3) * 6, 1.1, '#8a4a3e');
};

/** Au Refuge, les braises s'éteignent. Le nouveau venu n'en a jamais eu. */
const giftless: Scene = (c, t) => {
  sky(c, '#1b1536', '#3a2f68', '#5f5088');
  stars(c, 40, t);
  hill(c, 560, 16, 30, '#33275c');
  [180, 300, 1000, 1120].forEach((x, i) => house(c, x, 568, 1.5, ease((5 + i * 0.4 - t) / 1.5) * 0.8));
  hill(c, 624, 8, 200, '#2b1d3a');
  [330, 430, 530, 750, 850, 950].forEach((x, i) => folk(c, x, 628 + (i % 2) * 10, 1.5, i === 4 ? 0.7 + Math.sin(t * 6) * 0.2 : ease((1.8 + i * 0.7 - t) / 1), SEASONS[i % 4]!, t));
  glow(c, 640, 560, 190, '#d8ccff', 0.35);
  traveler(c, 640, 640, 1.9, t, '#120c26');
  heart(c, 640, 570, 0.62 + Math.sin(t * 2) * 0.03, null);
};

/** La première étincelle. */
const spark: Scene = (c, t) => {
  sky(c, '#1f3a4a', '#2f6a5c', '#8cc46a');
  hill(c, 540, 20, 90, '#2c5a4a'); hill(c, 612, 10, 300, '#23413f');
  [[880, 628, 1.7], [1010, 610, 1.3], [1110, 632, 1.6]].forEach(([x, y, s]) => turnip(c, x!, y!, s!, t));
  const k = ease((t - 1) / 1.8), full = ease((t - 2.8) / 1);
  glow(c, 480, 540, 120 + full * 210 + Math.sin(t * 3) * 10, GOLD, 0.2 + full * 0.55);
  traveler(c, 480, 640, 2, t, '#170f2c');
  if (full > 0) heart(c, 480, 566, 0.66 + Math.sin(t * 4) * 0.05, GOLD, full); else heart(c, 480, 566, 0.66, null);
  if (k > 0 && full < 1) for (let i = 0; i < 9; i++) {
    const q = Math.max(0, k - i * 0.035), x = 870 + (480 - 870) * q, y = 560 + 6 * q - Math.sin(q * Math.PI) * 170;
    glow(c, x, y, 44 - i * 3.6, i ? GOLD : CREAM, (1 - i / 9) * (1 - full));
  }
  hill(c, 676, 8, 0, '#1a2a30');
};

/** Fin provisoire : trois Cœurs sur quatre. */
const three: Scene = (c, t) => {
  sky(c, '#241c56', '#6b4f9c', '#f0b088');
  stars(c, 40, t);
  hill(c, 600, 22, 200, '#5a4384');
  [220, 330, 450, 800, 920, 1030].forEach((x, i) => house(c, x, 604 + seed(i) * 12, 1.1 + seed(i + 4) * 0.3, ease((t - i * 0.4) / 1)));
  [560, 720].forEach((x, i) => folk(c, x, 650, 1.4, ease((t - 1 - i) / 1), SEASONS[i * 3]!, t));
  traveler(c, 640, 660, 1.6, t);
  hill(c, 672, 8, 10, '#2b1d3a');
  // La ronde repart, hésite, et bute sur la place vide.
  wheel(c, 640, 250, 260, Math.sin(t * 0.8) * 0.16 + 0.4, t, [true, true, false, true]);
};

/** Quelque part, l'Automne attend. */
const waiting: Scene = (c, t) => {
  sky(c, '#231634', '#5e2f4a', '#c4683c');
  glow(c, 640, 470, 460, '#f08a3c', 0.4);
  hill(c, 600, 40, 520, '#4a2442');
  tree(c, 360, 610, 1.1, ['#c8662e', '#a34a3a', '#e0913f'], 0);
  // Des feuilles arrêtées en plein vol.
  for (let i = 0; i < 26; i++) leaf(c, 120 + seed(i) * 1040, 90 + seed(i + 7) * 460, seed(i + 3) * 6, 1.3, ['#c8662e', '#e0913f', '#a34a3a'][i % 3]!);
  guardian(c, 790, 640, 1.3, t);
  heart(c, 790, 490, 1.05 + Math.sin(t * 1.6) * 0.04, SEASONS[2]);
  hill(c, 668, 10, 40, '#2b1d3a');
};

export const SCENES = { evening, falling, year, stopped, giftless, spark, three, waiting } as const satisfies Record<string, Scene>;
export type SceneId = keyof typeof SCENES;
export const SIZE = { width: W, height: H };
