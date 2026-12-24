import VILLAGE from './village.json';
import ART from './tableaux.json';
import TABLEAUX from './images/tableaux.png?url';
import REFUGE from './images/village.png?url';
import NAVET from './images/navet.png?url';

/** Paysages peints pixel par pixel, pour l'écran titre et les récits. Une unité est un pixel dessiné. */
export type C = CanvasRenderingContext2D;
type Ink = readonly [number, number, number];
const hex = (h: string): Ink => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const grain = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)]!;
/** Hasard fixe : le même décor à chaque image. */
export const seed = (i: number) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
export const ease = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export const hash = (x: number, y: number, z: number) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x: number, y: number, z = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), a = s(x - X), b = s(y - Y);
  const p = hash(X, Y, z), q = hash(X + 1, Y, z), r = hash(X, Y + 1, z), t = hash(X + 1, Y + 1, z);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}

/** Une toile fixe : ciel, reliefs, châteaux. */
export class Paint {
  private readonly d: Uint8ClampedArray;
  private readonly image: ImageData;
  constructor(readonly w: number, readonly h: number) { this.image = new ImageData(w, h); this.d = this.image.data; }

  set(x: number, y: number, c: Ink): void {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255;
  }
  rect(x: number, y: number, w: number, h: number, color: string): void { const c = hex(color); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }

  /** Ciel tramé, du haut vers l'horizon `end`, brouillé de nuages. */
  sky(ramp: readonly string[], end: number, z = 2, clouds = 2.2, starry = 0): this {
    const inks = ramp.map(hex), top = inks.length - 1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const k = (y / end) * (top - 0.4) + grain(x, y) * 0.9 + (noise(x * 0.012, y * 0.045, z) - 0.5) * clouds;
      this.set(x, y, starry && y < end * 0.7 && hash(x, y, 3) > 1 - starry ? [240, 230, 255] : inks[Math.max(0, Math.min(top, Math.floor(k)))]!);
    }
    return this;
  }
  moon(cx: number, cy: number, r: number, ramp = ['#a99ab8', '#c9bccb', '#e8dfdc', '#fbf6ea']): this {
    const inks = ramp.map(hex);
    for (let y = -r - 26; y <= r + 26; y++) for (let x = -r - 26; x <= r + 26; x++) {
      const d = Math.hypot(x, y), X = cx + x, Y = cy + y;
      if (d < r) this.set(X, Y, inks[Math.max(0, Math.min(3, Math.floor((noise(x * 0.06 + 40, y * 0.06 + 40, 4) * 0.6 + noise(x * 0.16 + 40, y * 0.16 + 40, 5) * 0.4) * 5 + grain(X, Y) * 0.5 - 0.4 - ((x + y) / r) * 0.8)))]!);
      else if (d < r + 26 && grain(X, Y) > (d - r) / 26 && (X + Y) % 2 === 0) this.set(X, Y, [92, 70, 120]);
    }
    return this;
  }
  /** Relief : une crête, puis des tons qui s'enfoncent. `rim` : liseré de lumière. */
  ridge(y0: number, swell: number, f: number, ramp: readonly string[], z: number, rim = '', bend: (x: number) => number = () => 0, step = 22): this {
    const inks = ramp.map(hex), edge = rim ? hex(rim) : null;
    for (let x = 0; x < this.w; x++) {
      const top = Math.floor(this.top(x, y0, swell, f, z) + bend(x));
      for (let y = Math.max(0, top); y < this.h; y++) this.set(x, y, edge && y < top + 2 ? edge : inks[Math.max(0, Math.min(inks.length - 1, Math.floor((y - top) / step + grain(x, y) * 0.8 - 0.4 + (noise(x * 0.08, y * 0.12, z) - 0.5) * 1.6)))]!);
    }
    return this;
  }
  top(x: number, y0: number, swell: number, f: number, z: number): number { return y0 - noise(x * f, z * 7.3, z) * swell - noise(x * f * 4, z * 3.1, z + 3) * swell * 0.3; }

  /** Forêt de pointes le long d'une hauteur. */
  pines(y: (x: number) => number, size: number, every: number, color: string, z: number): this {
    const c = hex(color);
    for (let x = 0; x < this.w; x += every * (0.6 + hash(x | 0, 1, z) * 0.9)) {
      const h = size * (0.6 + hash(x | 0, 2, z) * 0.8), b = y(x) + 3;
      for (let j = 0; j < h; j++) { const half = Math.floor(((j % (h / 3)) / 3 + j * 0.16)); for (let i = -half; i <= half; i++) this.set(x + i, b - h + j, c); }
    }
    return this;
  }
  /** Château lointain : flèches, créneaux et fenêtres froides. */
  castle(x: number, y: number, dark = '#241538', light = '#2a1840', lit = '#74dcff', deep = '#2350c8'): this {
    const spire = (dx: number, dy: number, w: number, color: string) => {
      this.rect(x + dx, y + dy, w, 140, color);
      for (let k = 0; k < w * 1.8; k++) { const q = Math.max(0, Math.floor(w / 2 - k * 0.3)); this.rect(x + dx + w / 2 - q, y + dy - k, q * 2 + 1, 1, color); }
    };
    const wall = (dx: number, dy: number, w: number, color: string) => { this.rect(x + dx, y + dy, w, 130, color); for (let k = 0; k < w; k += 4) this.rect(x + dx + k, y + dy - 3, 2, 3, color); };
    spire(10, 0, 14, light); spire(72, -18, 18, light); spire(44, 18, 12, light); wall(0, 38, 104, dark); wall(22, 24, 26, light); spire(94, 14, 10, dark);
    for (const [a, b] of [[15, 14], [79, -2], [82, 14], [48, 32], [31, 38], [62, 54], [12, 56], [90, 50], [97, 28]] as const) { this.rect(x + a, y + b, 2, 3, lit); this.rect(x + a, y + b + 3, 1, 1, deep); }
    return this;
  }
  done(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.w; canvas.height = this.h;
    canvas.getContext('2d')!.putImageData(this.image, 0, 0);
    return canvas;
  }
}

const load = (src: string) => { const i = new Image(); i.src = src; return i; };
const SHEETS = typeof Image === 'undefined' ? null : { tableaux: load(TABLEAUX), refuge: load(REFUGE), navet: load(NAVET) };
type Art = Record<string, { w: number; h: number; ox: number; oy: number; at: number[] }>;
const FOLK = VILLAGE.art as unknown as Art, OWN = ART as Art;

/** Pose un dessin, son point d'appui en (x, y). `t` choisit l'image d'une animation. */
export function pose(c: C, key: string, x: number, y: number, t = 0, flip = false): void {
  const a = OWN[key] ?? FOLK[key], sheet = OWN[key] ? SHEETS?.tableaux : SHEETS?.refuge;
  if (!a || !sheet?.naturalWidth) return;
  // Un villageois respire sur ses quatre premières images.
  const i = Math.floor(t) % (OWN[key] ? a.at.length / 2 : Math.min(4, a.at.length / 2));
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (flip) c.scale(-1, 1);
  c.drawImage(sheet, a.at[i * 2]!, a.at[i * 2 + 1]!, a.w, a.h, -Math.round(a.ox), -Math.round(a.oy), a.w, a.h);
  c.restore();
}
export function turnip(c: C, x: number, y: number, t: number): void {
  if (SHEETS?.navet.naturalWidth) c.drawImage(SHEETS.navet, (Math.floor(t) % 4) * 84, 80 * 3, 84, 80, Math.round(x) - 42, Math.round(y) - 60, 84, 80);
}

export const dot = (c: C, x: number, y: number, color: string, w = 1, h = w): void => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };

const halos = new Map<string, HTMLCanvasElement>();
/** Lueur tramée : des points de plus en plus rares, jamais de flou. */
export function halo(c: C, x: number, y: number, r: number, color: string, power = 1): void {
  r = Math.max(2, Math.round(r / 2) * 2);
  const level = Math.round(Math.max(0, Math.min(1, power)) * 8), key = `${r}${color}${level}`;
  if (level === 0) return;
  let h = halos.get(key);
  if (!h) {
    h = document.createElement('canvas'); h.width = h.height = r * 2;
    const g = h.getContext('2d')!;
    g.fillStyle = color;
    for (let j = 0; j < r * 2; j++) for (let i = 0; i < r * 2; i++) {
      const k = (1 - Math.hypot(i + 0.5 - r, j + 0.5 - r) / r) * (level / 8);
      if (k <= 0) continue;
      g.globalAlpha = 0.28 + k * 0.14;
      if (k * 1.25 > grain(i, j)) g.fillRect(i, j, 1, 1);
    }
    if (halos.size > 300) halos.clear();
    halos.set(key, h);
  }
  // Calée sur la trame : la lueur ne grésille pas en bougeant.
  c.drawImage(h, Math.round((x - r) / 2) * 2, Math.round((y - r) / 2) * 2);
}

const LEAF = [['.##', '###', '#+.'], ['##.', '+##', '.##'], ['.#.', '###', '.+.'], ['...', '###', '+#+']];
export const EMBERS = ['#4ccf5a', '#f0c040', '#e07a2c', '#3f9bf5'] as const;
export const AUTUMN = ['#d06c30', '#f2a850', '#9c3b26'] as const;
/** Une feuille de trois pixels, qui tournoie avec `turn`. */
export function leaf(c: C, x: number, y: number, turn: number, color: string, size = 1): void {
  const rows = LEAF[Math.abs(Math.floor(turn)) % 4]!;
  rows.forEach((row, j) => [...row].forEach((p, i) => { if (p !== '.') dot(c, Math.round(x) + (i - 1) * size, Math.round(y) + (j - 1) * size, p === '+' ? '#4a1826' : color, size); }));
}
/** Maison de nuit : une masse, un toit, une fenêtre allumée ou non. */
export function hut(c: C, x: number, y: number, lit: number, k = 1): void {
  const w = Math.round(22 * k), h = Math.round(14 * k);
  dot(c, x - w / 2 - 1, y - h, '#0a0612', w + 2, h + 1); dot(c, x - w / 2, y - h, '#3a2c48', w, h); dot(c, x + w / 4, y - h, '#2a2038', w / 4, h);
  for (let i = 0; i < 3; i++) dot(c, x - w / 2 + (i * (w - 2)) / 2, y - h, '#5e4a5b', 2, h);
  dot(c, x + w / 4, y - h * 2, '#5a5563', 4, 9); dot(c, x + w / 4 + 3, y - h * 2, '#2c2835', 1, 9);
  for (let j = 0; j < h; j++) dot(c, x - w / 2 - 3 + j, y - h - j, j === 0 ? '#0a0612' : j % 3 === 2 ? '#3a2136' : '#54304a', Math.max(2, w + 6 - j * 2), 1);
  for (let j = 1; j < h; j++) dot(c, x - w / 2 - 3 + j, y - h - j, '#8a5468', 2, 1);
  if (lit > 0.3) { halo(c, x, y - h / 2, 14 * k, '#f0c040', lit * 0.8); dot(c, x - 3, y - h * 0.7, '#ffe880', 6, 5); dot(c, x, y - h * 0.7, '#5c1f22', 1, 5); } else dot(c, x - 3, y - h * 0.7, '#0a0612', 6, 5);
}
