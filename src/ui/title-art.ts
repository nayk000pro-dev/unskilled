import { heroPortrait } from '../game/arm-art';
import { OUTFITS } from '../game/outfit-art';
import { type C, CREAM, ease, glow, INK, leaf, SEASONS, seed, SIZE } from './story-art';

const { width: W, height: H } = SIZE;
/** Ce que les plans du décor dépassent de l'écran, de chaque côté : ils glissent un peu les uns devant les autres. */
const SLACK = 46;
const TREE = { x: 640, y: 596 };

type Draw = (c: C, left: number, right: number) => void;
let dice = 0;
const rnd = (a = 0, b = 1): number => a + seed(++dice) * (b - a);
const poly = (c: C, points: readonly (readonly [number, number])[], color: string | CanvasGradient) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = color; c.fill(); };
const disc = (c: C, x: number, y: number, r: number, color: string | CanvasGradient) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); };
const fade = (c: C, y0: number, y1: number, ...stops: string[]): CanvasGradient => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };

/** Relief naturel : quelques vagues de tailles différentes. */
const relief = (x: number, k: number, size: number): number => Math.sin(x / (size * 2.1) + k) * 0.5 + Math.sin(x / size + k * 2.7) * 0.28 + Math.sin(x / (size * 0.43) + k * 5.1) * 0.14 + Math.sin(x / (size * 0.17) + k * 9.3) * 0.08;
function ridge(c: C, l: number, r: number, y: number, swell: number, k: number, size: number, color: string | CanvasGradient): void {
  c.beginPath(); c.moveTo(l, H);
  for (let x = l; x <= r; x += 5) c.lineTo(x, y - relief(x, k, size) * swell);
  c.lineTo(r, H); c.closePath(); c.fillStyle = color; c.fill();
}

/** Nuage en touffes, éclairé par en haut. */
function cloud(c: C, x: number, y: number, size: number, dark: string, light: string, alpha: number): void {
  c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(size, size * 0.5);
  const puffs = Array.from({ length: 13 }, (_, i) => ({ x: (i - 6) * 15 + rnd(-6, 6), y: -Math.cos((i - 6) / 4.6) * 20 + rnd(-6, 6), r: 26 - Math.abs(i - 6) * 2.4 + rnd(0, 6) }));
  c.beginPath(); for (const p of puffs) { c.moveTo(p.x + p.r, p.y); c.arc(p.x, p.y, p.r, 0, 7); } c.fillStyle = dark; c.fill();
  c.beginPath(); for (const p of puffs) { c.moveTo(p.x + p.r * 0.8, p.y - 6); c.arc(p.x, p.y - 6, p.r * 0.8, 0, 7); } c.fillStyle = light; c.fill();
  c.restore();
}

/** Pic enneigé : une face au soleil, une face à l'ombre, et des coulées de neige. */
function peak(c: C, x: number, y: number, w: number, h: number, lit: string, dim: string): void {
  const top = y - h, side = (dir: number) => { const p: [number, number][] = [[x, top]]; for (let i = 1; i <= 9; i++) p.push([x + dir * (w * i) / 9 + rnd(-w, w) * 0.025, top + (h * i) / 9 + rnd(-h, h) * 0.022]); return p; };
  const a = side(-1), b = side(1), spine: [number, number][] = Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * 2.1 + x) * w * 0.05 + (w * 0.1 * i) / 7, top + (h * (i + 1)) / 8]);
  poly(c, [...a, [x, y], ...spine.slice().reverse()], fade(c, top, y, lit, '#b07aa4'));
  poly(c, [...b, [x, y], ...spine.slice().reverse()], fade(c, top, y, dim, '#93659b'));
  const snow = (edge: [number, number][], color: string) => { const p: [number, number][] = [[x, top], ...edge.slice(1, 4)]; for (let i = 0; i < 6; i++) { const k = 1 - (i + 1) / 7, ex = edge[3]![0], ey = edge[3]![1]; p.push([x + (ex - x) * k, ey + (i % 2 ? -h * 0.1 : h * 0.09) * (0.6 + rnd()) - (1 - k) * h * 0.06]); } poly(c, p, color); };
  snow(a, '#fff1e8'); snow(b, '#c9c4ee');
}

/** Île suspendue, avec ses arbres et sa cascade. */
function isle(c: C, x: number, y: number, s: number): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  const under: [number, number][] = [[-70, 0]]; for (let i = 0; i <= 12; i++) { const k = i / 12; under.push([-62 + k * 124, Math.sin(k * Math.PI) * 56 + (i % 2 ? 16 : 0) + rnd(-4, 4)]); } under.push([70, 0]);
  poly(c, under, fade(c, 0, 74, '#7d568f', '#a66f9a'));
  c.fillStyle = '#8f7a8e'; c.beginPath(); c.ellipse(0, 0, 71, 9, 0, 0, 7); c.fill();
  for (let i = 0; i < 9; i++) { const tx = rnd(-54, 40), r = rnd(6, 13); c.fillStyle = '#5b4470'; c.fillRect(tx - 1, -r - 6, 2, r + 6); disc(c, tx, -r - 8, r, '#74628a'); disc(c, tx + 2, -r - 11, r * 0.66, '#a98a97'); }
  const g = c.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, 'rgba(255,240,225,.85)'); g.addColorStop(1, 'rgba(255,240,225,0)'); c.fillStyle = g; c.fillRect(46, 1, 5, 120);
  c.restore();
}

/** Un bois : des sapins ou des boules serrées le long d'une pente. */
function wood(c: C, x0: number, x1: number, y: (x: number) => number, h: number, colors: readonly string[], pine: boolean, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + rnd())) / n, s = h * rnd(0.6, 1.15), b = y(x) + rnd(0, h * 0.5), color = colors[Math.floor(rnd(0, colors.length))]!;
    if (pine) { c.beginPath(); c.moveTo(x, b - s * 1.7); for (let j = 1; j <= 4; j++) { const wj = s * 0.13 * j; c.lineTo(x + wj, b - s * 1.7 + s * 0.42 * j); c.lineTo(x + wj * 0.5, b - s * 1.7 + s * 0.42 * j - 1); } for (let j = 4; j >= 1; j--) { const wj = s * 0.13 * j; c.lineTo(x - wj * 0.5, b - s * 1.7 + s * 0.42 * j - 1); c.lineTo(x - wj, b - s * 1.7 + s * 0.42 * j); } c.fillStyle = color; c.fill(); }
    else { disc(c, x, b - s * 0.6, s * 0.55, color); c.globalAlpha *= 0.3; disc(c, x + s * 0.12, b - s * 0.78, s * 0.33, '#ffe2b4'); c.globalAlpha /= 0.3; }
  }
}

function house(c: C, x: number, y: number, s: number, roof: string): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#5c4168'; c.fillRect(-9, -12, 18, 13); poly(c, [[-13, -11], [0, -25], [13, -11]], roof); c.fillStyle = '#4a3358'; c.fillRect(5, -25, 4, 9);
  c.fillStyle = '#ffd98a'; c.fillRect(-5, -8, 4, 5); c.fillRect(2, -8, 4, 5); c.restore();
  glow(c, x, y - 5 * s, 17 * s, '#ffd98a', 0.45);
}

/** Le grand arbre : un tronc noueux qui se divise, et un feuillage qui passe du printemps à l'hiver. */
const CROWN: readonly (readonly [string, string, string, string])[] = [
  ['#4b6a4c', '#7cae58', '#b4dc78', '#ffc6d9'],
  ['#8c6d30', '#d3a63c', '#f7d768', '#fff3b0'],
  ['#8a3f35', '#cf6b38', '#f29a4c', '#ffd08a'],
  ['#6b76ad', '#a3bfe4', '#d8ebfb', '#ffffff'],
];
function giant(c: C): void {
  const tips: { x: number; y: number }[] = [];
  const limb = (x: number, y: number, a: number, len: number, w: number, deep: number): void => {
    const bend = rnd(-0.22, 0.22), mx = x + Math.cos(a) * len * 0.5 + Math.cos(a + 1.57) * bend * len, my = y + Math.sin(a) * len * 0.5 + Math.sin(a + 1.57) * bend * len, ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    for (const [dx, k, color] of [[0, 1, '#38223f'], [w * 0.14, 0.5, '#6d4450'], [w * 0.27, 0.16, '#d08f6c']] as const) { c.strokeStyle = color; c.lineWidth = Math.max(0.6, w * k); c.lineCap = 'round'; c.beginPath(); c.moveTo(x + dx, y); c.quadraticCurveTo(mx + dx, my, ex + dx * 0.7, ey); c.stroke(); }
    if (deep === 0) { tips.push({ x: ex, y: ey }); return; }
    if (deep < 3) tips.push({ x: ex, y: ey });
    const n = deep > 3 ? 3 : 2;
    for (let i = 0; i < n; i++) limb(ex, ey, a + (i - (n - 1) / 2) * (deep > 3 ? 0.82 : 0.72) + rnd(-0.16, 0.16), len * rnd(0.68, 0.84), w * 0.62, deep - 1);
  };
  c.save(); c.translate(TREE.x, TREE.y);
  // Racines.
  for (const [a, l] of [[-74, 13], [-46, 8], [48, 9], [82, 14], [20, 11]] as const) { c.strokeStyle = '#38223f'; c.lineCap = 'round'; c.lineWidth = 11; c.beginPath(); c.moveTo(a * 0.12, -30); c.quadraticCurveTo(a * 0.25, -4, a, l); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(a * 0.5, 4); c.lineTo(a * 1.35, l + 3); c.stroke(); }
  poly(c, [[-22, 6], [-13, -40], [-12, -92], [12, -92], [15, -40], [26, 6]], '#38223f');
  poly(c, [[4, 4], [2, -40], [3, -92], [10, -92], [12, -40], [20, 4]], '#6d4450');
  for (let i = 0; i < 9; i++) { c.strokeStyle = i % 3 ? '#4d3047' : '#d08f6c'; c.lineWidth = 1.3; const x = -9 + i * 2.7; c.beginPath(); c.moveTo(x * 1.5, 0); c.quadraticCurveTo(x * 0.7, -45 + rnd(-8, 8), x, -88); c.stroke(); }
  limb(0, -84, -1.57, 34, 22, 5);
  limb(-6, -70, -2.62, 50, 11, 3); limb(6, -74, -0.52, 52, 11, 3);
  const season = (x: number, y: number): number => Math.max(0, Math.min(3, Math.floor((x + rnd(-26, 26) + 172 + (y + 150) * 0.1) / 86)));
  // Le cœur du feuillage, pour une couronne pleine et non une arche.
  for (let i = 0; i < 34; i++) { const a = rnd(-3.05, -0.09), d = Math.sqrt(rnd()); tips.push({ x: Math.cos(a) * 118 * d, y: -128 + Math.sin(a) * 88 * d }); }
  const leafs = tips.flatMap((p) => { const n = 5; return Array.from({ length: n }, () => { const a = rnd(0, 6.3), r = rnd(0, 24); return { x: p.x + Math.cos(a) * r * 1.15, y: p.y + Math.sin(a) * r * 0.8 }; }); });
  // Du fond vers la lumière : masses sombres, feuilles, puis éclats du côté de la lune.
  for (const p of leafs) { c.globalAlpha = 0.9; disc(c, p.x, p.y + 2, rnd(5, 10), CROWN[season(p.x, p.y)]![0]); }
  const spray = (count: number, tone: number, up: number, size: number, spread: number) => { for (const p of leafs) for (let i = 0; i < count; i++) { const x = p.x + rnd(-spread, spread), y = p.y - up + rnd(-spread, spread) * 0.75; c.save(); c.translate(x, y); c.rotate(rnd(0, 6.3)); c.globalAlpha = rnd(0.75, 1); c.fillStyle = CROWN[season(x, y)]![tone]!; c.beginPath(); c.ellipse(0, 0, size * rnd(0.8, 1.4), size * 0.55, 0, 0, 7); c.fill(); c.restore(); } };
  spray(5, 1, 0, 3.6, 13); spray(4, 2, 5, 2.9, 11); spray(1, 3, 9, 2.1, 10);
  c.globalAlpha = 1; c.restore();
}

/** Ciel, lune, nuages, îles et montagnes. */
const far: Draw = (c, l, r) => {
  c.fillStyle = fade(c, 0, 600, '#0d0a2c', '#231d5c', '#55408c', '#a55f8f', '#ef9a86', '#ffd3a0'); c.fillRect(l, 0, r - l, H);
  // Voie lactée, en travers du ciel.
  for (let i = 0; i < 520; i++) { const x = rnd(l, r), y = 30 + (r - x) * 0.09 + (rnd() + rnd() + rnd() - 1.5) * 150; c.globalAlpha = rnd(0.12, 0.5) * Math.max(0, 1 - y / 400); disc(c, x, y, rnd(0.5, 1.3), i % 5 ? CREAM : '#c7b4ff'); }
  c.globalAlpha = 1;
  for (let i = 0; i < 9; i++) { const x = l + ((r - l) * i) / 8; glow(c, x, 40 + (r - x) * 0.09, 150, '#7a62c8', 0.13); }
  const m = c.createRadialGradient(600, 190, 20, 640, 235, 162); m.addColorStop(0, '#fffaf0'); m.addColorStop(0.7, '#ffe9c6'); m.addColorStop(1, '#f7c9a0');
  glow(c, 640, 235, 430, '#ffdcb4', 0.5); disc(c, 640, 235, 158, m);
  c.save(); c.beginPath(); c.arc(640, 235, 158, 0, 7); c.clip();
  for (const [x, y, q] of [[575, 165, 26], [705, 305, 34], [598, 322, 19], [735, 178, 17], [660, 130, 12], [540, 245, 22], [650, 250, 13], [760, 250, 20]] as const) { c.globalAlpha = 0.2; disc(c, x + 2, y + 2, q, '#fff6e4'); c.globalAlpha = 0.28; disc(c, x, y, q, '#dca384'); }
  c.globalAlpha = 0.1; for (let i = 0; i < 26; i++) disc(c, rnd(490, 790), rnd(85, 385), rnd(6, 34), i % 2 ? '#dca384' : '#fffdf6');
  c.restore(); c.globalAlpha = 1;
  for (const [x, y, s, a] of [[120, 300, 1.7, 0.55], [330, 372, 1.3, 0.6], [985, 262, 1.6, 0.5], [1180, 345, 2, 0.6], [-240, 345, 2, 0.5], [1530, 300, 1.8, 0.5], [770, 392, 1.5, 0.55]] as const) cloud(c, x, y, s, '#a2648f', '#f2a994', a);
  isle(c, 232, 262, 0.92); isle(c, 1052, 196, 0.66); isle(c, 372, 196, 0.36); isle(c, -170, 220, 0.8); isle(c, 1420, 240, 0.9);
  ridge(c, l, r, 478, 62, 1.4, 150, fade(c, 410, 560, '#c17c9c', '#f0a994'));
  peak(c, 1180, 560, 205, 236, '#c58eb4', '#77588f'); peak(c, 968, 560, 150, 158, '#c58eb4', '#80609a'); peak(c, 1370, 560, 190, 176, '#b981ad', '#75588f'); peak(c, 1068, 565, 170, 206, '#d29ab6', '#7f5f9c');
  peak(c, -190, 560, 200, 150, '#b67da8', '#80609a'); peak(c, -400, 560, 220, 210, '#b67da8', '#80609a');
  // La mer, à gauche, sous la lumière.
  c.fillStyle = fade(c, 498, 560, '#ffd9ab', '#d98a92'); c.fillRect(l, 500, 660 - l, 70);
  c.fillStyle = '#fff3d6'; for (let i = 0; i < 90; i++) { const y = rnd(503, 548); c.globalAlpha = rnd(0.2, 0.7); c.fillRect(rnd(l, 650), y, rnd(6, 30) * (1 + (y - 500) / 60), 1.2); }
  c.globalAlpha = 1;
};

/** Collines, bois, serres, refuge, rivière et grand arbre. */
const middle: Draw = (c, l, r) => {
  const y1 = (x: number) => 548 - relief(x, 3.2, 120) * 22;
  ridge(c, l, r, 548, 22, 3.2, 120, fade(c, 525, 640, '#9c6690', '#7a5288'));
  wood(c, 800, 1010, y1, 23, ['#b45f55', '#c97a55', '#9d5260'], false, 46);
  wood(c, 1010, r, y1, 25, ['#6a4d85', '#76578f', '#5f467c'], true, 90);
  // Les serres du Potager.
  for (const [x, w, h] of [[44, 58, 52], [118, 84, 76], [196, 54, 46]] as const) {
    const y = 556; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * 0.45); c.quadraticCurveTo(x - w / 2, y - h, x, y - h); c.quadraticCurveTo(x + w / 2, y - h, x + w / 2, y - h * 0.45); c.lineTo(x + w / 2, y); c.closePath();
    c.fillStyle = fade(c, y - h, y, '#d8e8b0', '#7fae8c'); c.fill(); c.strokeStyle = '#5e4a78'; c.lineWidth = 2; c.stroke();
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x - w / 2 + (w * i) / 5, y); c.quadraticCurveTo(x - w / 2 + (w * i) / 5, y - h * 0.7, x, y - h); c.stroke(); }
    c.beginPath(); c.moveTo(x - w / 2, y - h * 0.42); c.lineTo(x + w / 2, y - h * 0.42); c.stroke(); disc(c, x, y - h - 3, 3, '#ffd98a'); glow(c, x, y - h * 0.4, w * 0.8, '#d8f0a0', 0.4);
  }
  wood(c, l, 330, (x) => y1(x) + 8, 18, ['#6f7a68', '#7f8b6c', '#5f6a68'], false, 70);
  ridge(c, l, r, 588, 18, 5.6, 170, fade(c, 565, 700, '#6d4b80', '#4b356c'));
  const y2 = (x: number) => 588 - relief(x, 5.6, 170) * 18;
  wood(c, l, 480, y2, 24, ['#54406f', '#604a78', '#4b3a68'], false, 70);
  wood(c, 860, r, y2, 30, ['#4d3a6e', '#574278', '#443263'], true, 80);
  // Le Refuge, au pied de l'arbre.
  for (const [x, y, s, roof] of [[748, 596, 0.95, '#c96a5c'], [778, 604, 1.15, '#8a5f9c'], [812, 598, 0.9, '#d08a4e'], [716, 603, 0.8, '#8a5f9c'], [548, 604, 0.95, '#c96a5c'], [518, 598, 0.8, '#d08a4e']] as const) house(c, x, y, s, roof);
  glow(c, TREE.x, 460, 240, '#ffe2a0', 0.4);
  // La butte de l'arbre, puis la rivière qui en descend.
  c.beginPath(); c.moveTo(430, 640); c.quadraticCurveTo(560, 588, 640, 592); c.quadraticCurveTo(740, 590, 870, 640); c.closePath(); c.fillStyle = fade(c, 588, 640, '#6e5a78', '#4b356c'); c.fill();
  giant(c);
  ridge(c, l, r, 636, 14, 8.1, 210, fade(c, 620, 720, '#46315f', '#2a1c46'));
  c.beginPath(); c.moveTo(655, 606); c.bezierCurveTo(700, 622, 610, 634, 660, 650); c.bezierCurveTo(730, 672, 600, 690, 560, 724); c.lineTo(760, 724); c.bezierCurveTo(780, 690, 800, 668, 700, 648); c.bezierCurveTo(650, 634, 730, 622, 663, 606); c.closePath();
  c.fillStyle = fade(c, 604, 720, '#ffe2b4', '#e39a94', '#6a4a86'); c.fill();
  c.fillStyle = '#fff6e0'; for (let i = 0; i < 34; i++) { const y = rnd(624, 716), k = (y - 620) / 100; c.globalAlpha = rnd(0.3, 0.8); c.fillRect(655 + rnd(-20, 40) * (0.4 + k) + k * 5, y, rnd(6, 24) * (0.5 + k), 1.4); }
  c.globalAlpha = 1;
  wood(c, 880, r, (x) => 646 - relief(x, 8.1, 210) * 14, 40, ['#33234f', '#3b2a5a', '#2c1e47'], true, 56);
};

/** Le bord de la falaise : roche, herbe et fleurs. */
const front: Draw = (c, l) => {
  const top = (x: number) => 584 + Math.sin(x / 90) * 5 - Math.max(0, -x) * 0.02;
  const edge: [number, number][] = [[l, H], [l, top(l)]]; for (let x = l; x <= 448; x += 8) edge.push([x, top(x)]);
  edge.push([468, 592], [474, 606], [458, 618], [464, 634], [440, 648], [446, 668], [420, 684], [428, 702], [410, H]);
  poly(c, edge, fade(c, 580, 720, '#4a3156', '#1a1030'));
  // Facettes de la roche, la lumière vient de droite.
  for (let i = 0; i < 34; i++) { const x = rnd(l, 440), y = rnd(612, 712), s = rnd(10, 34); if (x > 425 - (y - 610) * 0.4) continue; c.globalAlpha = 0.2; poly(c, [[x, y], [x + s, y - s * 0.3], [x + s * 1.3, y + s * 0.3], [x + s * 0.4, y + s * 0.55]], i % 3 ? '#2a1a40' : '#7a4f6a'); }
  c.globalAlpha = 1; c.strokeStyle = '#e09a80'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(452, 588); c.lineTo(470, 594); c.lineTo(475, 606); c.lineTo(460, 617); c.moveTo(465, 634); c.lineTo(442, 647); c.moveTo(447, 668); c.lineTo(422, 683); c.stroke();
  const rock = (x: number, y: number, s: number) => { poly(c, [[x - s, y], [x - s * 0.7, y - s * 0.7], [x, y - s], [x + s * 0.8, y - s * 0.6], [x + s, y]], '#3a2748'); poly(c, [[x, y - s], [x + s * 0.8, y - s * 0.6], [x + s, y], [x + s * 0.3, y - s * 0.2]], '#a86f74'); };
  rock(188, 594, 22); rock(214, 596, 13); rock(-40, 590, 28); rock(428, 594, 11);
  for (let i = 0; i < 900; i++) {
    const x = rnd(l, 462), back = i < 450, y = top(Math.min(x, 448)) + (back ? rnd(-1, 5) : rnd(5, 26)), h = rnd(7, back ? 17 : 21), a = rnd(-5, 7);
    if (x > 440 && y > 594) continue;
    c.strokeStyle = back ? ['#6c5a5c', '#8a7558', '#c79a64'][i % 3]! : ['#3a3350', '#4d4458', '#64545c'][i % 3]!; c.lineWidth = rnd(1.2, 2.3); c.beginPath(); c.moveTo(x, y + 3); c.quadraticCurveTo(x, y - h * 0.6, x + a, y - h); c.stroke();
  }
  for (let i = 0; i < 44; i++) { const x = rnd(l, 440), y = top(x) + rnd(-10, 14), color = ['#ffd6e4', '#ffe9a0', '#c9b8ff', '#fff6ec'][i % 4]!; for (let j = 0; j < 5; j++) disc(c, x + Math.cos(j * 1.26) * 2.4, y + Math.sin(j * 1.26) * 2.4, 1.7, color); disc(c, x, y, 1.4, '#e8903c'); }
};

/** Branche au premier plan, floue de proximité, qui encadre l'image. */
const frame: Draw = (c, l, r) => {
  const bough = (x: number, y: number, dir: number, n: number) => {
    c.strokeStyle = '#150d2a'; c.lineCap = 'round';
    c.lineWidth = 13; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dir * 110, y + 24, x + dir * 235, y + 6); c.stroke();
    for (let i = 0; i < n; i++) { const k = i / n, bx = x + dir * k * 245, by = y + Math.sin(k * 3.1) * 17, a = rnd(0.2, 2.9), len = rnd(16, 58); c.lineWidth = 2.4; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a) * len, by + Math.sin(a) * len); c.stroke(); leaf(c, bx + Math.cos(a) * len, by + Math.sin(a) * len, a - 1.57 + rnd(-0.5, 0.5), rnd(0.9, 1.6), ['#1d1236', '#2a1840', '#4a2540', '#6b3440'][i % 4]!); }
  };
  bough(l - 10, 34, 1, 46); bough(r + 10, 14, -1, 46);
};

/** Un plan fixe : son dessin, combien il glisse, et la bande de hauteur qu'il occupe. */
interface Plane { draw: Draw; drift: number; y0: number; y1: number }
const PLANES: readonly Plane[] = [{ draw: far, drift: 0.12, y0: -400, y1: 575 }, { draw: middle, drift: 0.38, y0: 200, y1: H }, { draw: front, drift: 0.8, y0: 540, y1: H }, { draw: frame, drift: 1.35, y0: -400, y1: 130 }];
interface Painted { image: HTMLCanvasElement; y: number }

/** Nappe de brume qui glisse lentement. */
function mist(c: C, l: number, r: number, y: number, h: number, color: string, alpha: number, shift: number): void {
  const g = c.createLinearGradient(0, y - h, 0, y + h); g.addColorStop(0, `${color}00`); g.addColorStop(0.5, color); g.addColorStop(1, `${color}00`);
  c.globalAlpha = alpha; c.fillStyle = g; c.beginPath(); c.moveTo(l, y + h);
  for (let x = l; x <= r + 30; x += 30) c.lineTo(x, y - h * (0.62 + 0.38 * Math.sin((x + shift) / 130) * Math.sin((x - shift * 0.6) / 310)));
  c.lineTo(r, y + h); c.fill(); c.globalAlpha = 1;
}

/** Écran titre : le héros, seul au bord d'une falaise, devant Brindelune et son grand arbre. Les plans fixes sont peints une fois par taille d'écran. */
export class TitleScene {
  private planes: Painted[] = [];
  private size = '';
  private hero: HTMLCanvasElement | null = null;
  private worn = '';
  private scarf = '#f2c14e';
  private look = 0;

  /** `pointer` : place de la souris, de -1 à 1. `s` : échelle du décor. */
  draw(c: C, w: number, h: number, t: number, outfit: string, pointer: number): void {
    const s = Math.max(h / H, w / (W + 1400)), left = (W - w / s) / 2, right = W - left, top = H - h / s;
    // À l'arrivée, un plan par image pour ne rien figer. Après un changement de taille, tous d'un coup pour ne pas clignoter.
    const size = `${w}x${h}`, again = this.size !== '' && this.size !== size;
    if (this.size !== size) { this.size = size; this.planes = []; }
    do if (this.planes.length < PLANES.length) this.planes.push(this.paint(PLANES[this.planes.length]!, w, s, left, right, top));
    while (again && this.planes.length < PLANES.length);
    if (this.worn !== outfit) this.dress(outfit);
    this.look += (pointer - this.look) * 0.04;
    const sway = (this.look * 0.7 + Math.sin(t * 0.11) * 0.3) * -30;
    const plane = (i: number) => { c.setTransform(1, 0, 0, 1, 0, 0); const p = this.planes[i]; if (p) c.drawImage(p.image, (sway * PLANES[i]!.drift - SLACK) * s, p.y); };
    const at = (drift: number) => c.setTransform(s, 0, 0, s, (sway * drift - left) * s, -top * s), l = left - SLACK, r = right + SLACK;
    plane(0);
    at(0.12);
    for (let i = 0; i < 70; i++) { const x = l + seed(i) * (r - l), y = seed(i + 99) * 330; c.globalAlpha = (0.25 + 0.75 * Math.sin(t * (0.8 + seed(i + 7)) + i * 2.3) ** 2) * (1 - y / 420); disc(c, x, y, 0.8 + seed(i + 200) * 1.3, CREAM); }
    c.globalAlpha = 1;
    // Une étoile filante, de temps en temps.
    const f = (t % 11) / 0.9;
    if (f < 1) { const x = 1010 + seed(Math.floor(t / 11)) * 200 - f * 260, y = 50 + f * 100, g = c.createLinearGradient(x, y, x + 80, y - 31); g.addColorStop(0, CREAM); g.addColorStop(1, 'rgba(255,248,238,0)'); c.globalAlpha = Math.sin(f * Math.PI); c.strokeStyle = g; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 80, y - 31); c.stroke(); c.globalAlpha = 1; }
    mist(c, l, r, 520, 34, '#ffd0ae', 0.5, t * 8);
    plane(1);
    at(0.38);
    // Rayons de lune à travers le feuillage.
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const a = -0.62 + i * 0.25 + Math.sin(t * 0.13 + i) * 0.03, x = 640 + Math.sin(a) * 120, g = c.createLinearGradient(0, 400, 0, 640); g.addColorStop(0, 'rgba(255,214,150,.08)'); g.addColorStop(1, 'rgba(255,214,150,0)'); c.globalAlpha = 0.55 + 0.45 * Math.sin(t * 0.5 + i * 1.8); c.fillStyle = g; c.beginPath(); c.moveTo(x - 7, 400); c.lineTo(x + 7, 400); c.lineTo(640 + Math.sin(a) * 400 + 34, 640); c.lineTo(640 + Math.sin(a) * 400 - 34, 640); c.fill(); }
    c.restore();
    mist(c, l, r, 618, 20, '#e8a5a4', 0.32, -t * 13); mist(c, l, r, 672, 34, '#8b5f97', 0.42, t * 19);
    // Oiseaux, au loin.
    c.strokeStyle = '#4a3264'; c.lineWidth = 1.8; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const x = l + ((t * 11 + i * 23 + (i % 3) * 16) % (r - l)), y = 408 + (i % 3) * 13 + Math.sin(t * 0.5 + i) * 7, b = Math.sin(t * 6 + i * 1.4) * 4; c.beginPath(); c.moveTo(x - 8, y - b); c.quadraticCurveTo(x - 3, y - 3, x, y); c.quadraticCurveTo(x + 3, y - 3, x + 8, y - b); c.stroke(); }
    plane(2);
    at(0.8);
    this.traveler(c, t);
    // Les feuilles quittent la falaise et remontent vers leur branche.
    for (let i = 0; i < 26; i++) {
      const life = 15 + seed(i) * 9, k = ((t + seed(i + 40) * life) % life) / life, e = ease(k), x0 = -60 + seed(i + 80) * 760, y0 = 660 + seed(i + 60) * 60;
      const x = x0 + (TREE.x - x0) * e + Math.sin(t * 0.9 + i) * 34 * (1 - k), y = y0 + (440 - y0) * e - Math.sin(k * Math.PI) * 120;
      c.globalAlpha = Math.min(1, k * 8, (1 - k) * 5);
      leaf(c, x, y, t * 0.7 + i, 1.05 - k * 0.7, [...SEASONS, '#e0913f'][i % 5]!, k < 0.45 ? 1.6 : 0);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 20; i++) { const x = seed(i + 5) * 1500 - 120 + Math.sin(t * 0.4 + i) * 40, y = 540 + seed(i + 25) * 160 + Math.sin(t * 0.7 + i * 2) * 14, k = Math.sin(t * 1.4 + i * 1.9) ** 2; glow(c, x, y, 12, '#ffe9a0', 0.2 + 0.6 * k); c.globalAlpha = k; disc(c, x, y, 1.5, '#fffbe0'); c.globalAlpha = 1; }
    plane(3);
  }

  private paint(p: Plane, w: number, s: number, left: number, right: number, top: number): Painted {
    const image = document.createElement('canvas'), c = image.getContext('2d')!, y = Math.max(0, Math.floor((p.y0 - top) * s));
    image.width = Math.ceil(w + SLACK * 2 * s); image.height = Math.ceil((p.y1 - top) * s) - y;
    c.setTransform(s, 0, 0, s, (SLACK - left) * s, -top * s - y);
    dice = PLANES.indexOf(p) * 5000;
    p.draw(c, left - SLACK, right + SLACK);
    if (p.draw !== frame) return { image, y };
    const soft = document.createElement('canvas'), d = soft.getContext('2d')!;
    soft.width = image.width; soft.height = image.height;
    d.filter = `blur(${(1.6 * s).toFixed(1)}px)`;
    d.drawImage(image, 0, 0);
    return { image: soft, y };
  }

  /** Le héros de dos, dans la tenue choisie, bordé par la lumière de la lune. */
  private dress(outfit: string): void {
    this.worn = outfit;
    const from = heroPortrait(outfit, null, { canvas: () => document.createElement('canvas') }, true), to = document.createElement('canvas'), rim = document.createElement('canvas');
    to.width = rim.width = from.width; to.height = rim.height = from.height;
    const r = rim.getContext('2d')!, c = to.getContext('2d')!;
    r.drawImage(from, 0, 0); r.globalCompositeOperation = 'source-in'; r.fillStyle = '#ffdca6'; r.fillRect(0, 0, rim.width, rim.height);
    c.drawImage(from, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = fade(c, 0, to.height, 'rgba(60,30,90,.12)', 'rgba(40,20,80,.42)'); c.fillRect(0, 0, to.width, to.height);
    c.globalCompositeOperation = 'destination-over'; c.drawImage(rim, 4, -3);
    this.hero = to;
    this.scarf = `#${(OUTFITS[outfit]?.scarf ?? 0xf2c14e).toString(16).padStart(6, '0')}`;
  }

  private traveler(c: C, t: number): void {
    const x = 335, y = 594, k = 1.95, breath = Math.sin(t * 1.6);
    c.save(); c.translate(x, y);
    c.globalAlpha = 0.4; c.fillStyle = '#160d2a'; c.beginPath(); c.ellipse(-16, 0, 62, 9, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    c.scale(k, k * (1 + breath * 0.008));
    // L'écharpe flotte derrière lui, en deux pans.
    for (const [off, len] of [[5, 6], [0, 8]] as const) for (const [wide, color] of [[11, INK], [6.4, this.scarf]] as const) {
      c.strokeStyle = color; c.lineWidth = wide; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-6, -24 + off * 0.4);
      for (let i = 1; i <= len; i++) c.lineTo(-6 - i * 6.5, -24 + off + Math.sin(t * 2.6 - i * 0.75 + off) * i * 1.05 - i * 0.9);
      c.stroke();
    }
    // Portrait : 107,5 x 86, le héros centré à 53, les pieds à 83.
    c.drawImage(this.hero!, -53, -83 + breath * 0.3, 107.5, 86);
    c.restore();
  }
}

/** Lettres du logo, sur 100 de haut : traits épais, traits fins, largeur. */
const LETTERS: Record<string, readonly [string, string, number]> = {
  U: ['M10 0V62Q10 97 38 97', 'M38 97Q65 97 65 62V0M-3 1H23M54 1H76', 76],
  N: ['M9 0L67 99', 'M9 100V0M67 100V0M-4 1H14M-3 99H21M56 1H78', 78],
  S: ['M55 24C51 -4 10 -2 11 25C12 52 60 46 60 74C60 104 13 104 8 73', 'M56 5V27M7 71V95', 66],
  K: ['M12 0V100M29 44L66 98', 'M64 1L13 60M-1 1H25M-1 99H25M53 1H73M56 99H78', 76],
  I: ['M12 22V100', 'M-1 23H17M-1 99H25', 24],
  L: ['M12 0V100', 'M-1 1H25M-1 98H56V80', 56],
  E: ['M12 0V100', 'M-1 2H54V19M12 49H42M42 40V58M-1 98H57V80', 58],
  D: ['M12 0V100M34 3C86 6 86 94 34 97', 'M-1 2H36M-1 98H36', 76],
};

/** Logo « Unskilled » : une feuille à la place du point du i. */
export function logo(): string {
  let x = 0;
  const parts = [...'UNSKILLED'].map((l) => { const [thick, thin, w] = LETTERS[l]!, s = `<g transform="translate(${x} 0)"><path d="${thick}" stroke-width="11"/><path d="${thin}" stroke-width="4"/></g>`; const at0 = x; x += w + 20; return { s, at0, l }; });
  const i = parts.find((p) => p.l === 'I')!.at0 + 12, body = parts.map((p) => p.s).join('');
  return `<svg viewBox="-26 -34 ${x + 32} 168" role="img" aria-label="Unskilled"><defs><linearGradient id="or" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="#fffdf4"/><stop offset=".55" stop-color="#ffeebf"/><stop offset="1" stop-color="#f0b95e"/></linearGradient></defs>
  <g fill="none" stroke-linejoin="round"><g class="edge">${body.replace(/stroke-width="(\d+)"/g, (_, n) => `stroke-width="${Number(n) + 8}"`)}</g><g stroke="url(#or)">${body}</g></g>
  <g class="spark" transform="translate(${i} 2)"><path d="M0 15Q-14 2 0 -21Q14 2 0 15Z" fill="#f08a3c" stroke="#2b1d3a" stroke-width="4"/><path d="M0 -10V17" stroke="#2b1d3a" stroke-width="2.4"/></g></svg>`;
}
