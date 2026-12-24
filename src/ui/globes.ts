import RINGS from '../dragon/interface/cercles.png';

/** Cercles de vie et de mana, tenus par un dragon et peints pixel par pixel. Rien ici ne touche aux règles du jeu. */
export type GlobeKind = 'life' | 'mana';
/** `bosses` : souverains vaincus, qui sertissent le cercle de mana. `awake` : au moins un pouvoir. */
export interface GlobeState { value: number; max: number; barrier?: number; awake?: boolean; bosses?: readonly string[] }
export const BOSS_MARKS = ['rhubarbe', 'taupin', 'atchoum', 'odile', 'bernard', 'maurice'] as const;

type Ink = readonly [number, number, number];
const hex = (h: string): Ink => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...a: string[]): Ink[] => a.map(hex);
const MARKS: Record<string, Ink[]> = {
  rhubarbe: ramp('#8a2f5c', '#e86fa0', '#ffd8e6'), taupin: ramp('#4b2f88', '#8f6fd6', '#e0d4ff'), atchoum: ramp('#2f7aa8', '#7fc8ee', '#f0fbff'),
  odile: ramp('#6a2ea0', '#c58cff', '#f6e8ff'), bernard: ramp('#1c6f66', '#45bfae', '#d4fff6'), maurice: ramp('#8f6a1c', '#e9c04a', '#fff6c8'),
};
/** Côté du dessin, centre et rayon du verre. */
const SIZE = 92, CX = 46, CY = 48, R = 27.5;
const LIFE = ramp('#3a0a26', '#6d1238', '#a81c50', '#d83a68', '#ff8ca0'), MANA = ramp('#101a4a', '#1e3a94', '#2f66d0', '#5aa6f0', '#b0e4ff'), ASLEEP = ramp('#1a1c2c', '#2c3046', '#434961', '#626a84', '#9aa3b8');
const LOST: Record<GlobeKind, Ink> = { life: hex('#f3adc8'), mana: hex('#a9c6f2') }, EMPTY = ramp('#0d0a18', '#171329', '#221d3b'), WARD = hex('#d8ccff'), WHITE = hex('#ffffff');
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
const FRAME = 1 / 24;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Chargée à la première fois : les tests lisent ce fichier sans navigateur. */
let rings: HTMLImageElement;

export class Globe {
  private readonly c: CanvasRenderingContext2D;
  private readonly glass = document.createElement('canvas');
  private readonly pixels: ImageData;
  private shown = -1; private ghost = 0; private hold = 0; private last = 0; private lastMax = 0; private wait = 0;
  private heal = 0; private hit = 0; private lack = 0; private wake = 0; private t = 0; private slosh = 0;
  private readonly opened = new Map<string, number>();

  constructor(canvas: HTMLCanvasElement, readonly kind: GlobeKind) {
    rings ??= Object.assign(new Image(), { src: RINGS });
    canvas.width = canvas.height = this.glass.width = this.glass.height = SIZE;
    this.c = canvas.getContext('2d')!;
    this.pixels = this.c.createImageData(SIZE, SIZE);
  }

  /** Autre héros : il n'a ni reçu de coup, ni été soigné. */
  reset(): void { this.shown = -1; this.opened.clear(); this.heal = this.hit = this.lack = this.slosh = this.wait = 0; }

  /** La ressource a manqué : le cercle le montre. */
  lacking(): void { this.lack = 1; }

  update(s: GlobeState, dt: number): void {
    const v = clamp(s.value / s.max);
    this.t += dt;
    if (this.shown < 0) { this.shown = this.ghost = this.last = v; this.wake = s.awake ? 1 : 0; this.lastMax = s.max; for (const b of s.bosses ?? []) this.opened.set(b, 1); }
    // Un maximum qui change (objet, niveau) n'est ni un coup ni un soin.
    if (s.max === this.lastMax) {
      if (v < this.last - 0.012) { this.hit = 1; this.hold = 0.35; this.slosh = Math.min(1, this.slosh + (this.last - v) * 4); }
      if (v > this.last + 0.045) { this.heal = 1; this.slosh = Math.min(1, this.slosh + 0.5); }
    }
    this.last = v; this.lastMax = s.max;
    this.shown += (v - this.shown) * (1 - Math.exp(-14 * dt));
    this.hold -= dt;
    this.ghost = Math.max(this.shown, this.hold > 0 ? this.ghost : this.ghost - dt * (0.5 + (this.ghost - this.shown) * 2));
    this.heal = Math.max(0, this.heal - dt * 1.5); this.hit = Math.max(0, this.hit - dt * 3.5);
    this.lack = Math.max(0, this.lack - dt * 2); this.slosh = Math.max(0, this.slosh - dt * 0.9);
    this.wake += ((s.awake ? 1 : 0) - this.wake) * (1 - Math.exp(-2.5 * dt));
    for (const b of this.opened.keys()) if (!s.bosses?.includes(b)) this.opened.delete(b);
    for (const b of s.bosses ?? []) this.opened.set(b, Math.min(1, (this.opened.get(b) ?? 0) + dt * 0.8));
    // Vingt-quatre images par seconde suffisent à un dessin en gros pixels.
    if ((this.wait -= dt) > 0) return;
    this.wait = Math.max(0, this.wait + FRAME);
    this.draw(s);
  }

  private draw(s: GlobeState): void {
    const { c, t } = this, life = this.kind === 'life';
    const low = life ? clamp((0.32 - this.shown) / 0.1) : 0, beat = low * Math.max(0, Math.sin(t * 6.5)) ** 3;
    this.liquid(s, beat);
    c.clearRect(0, 0, SIZE, SIZE);
    const shake = Math.round((this.lack > 0 ? Math.sin(t * 60) * 2 * this.lack : 0) + (this.hit > 0 ? Math.sin(t * 70) * 1.4 * this.hit : 0));
    this.glass.getContext('2d')!.putImageData(this.pixels, 0, 0);
    c.drawImage(this.glass, shake, 0);
    if (rings.complete && rings.naturalWidth) c.drawImage(rings, life ? 0 : SIZE, 0, SIZE, SIZE, shake, 0, SIZE, SIZE);
    if (!life) this.stones(shake);
  }

  private liquid(s: GlobeState, beat: number): void {
    const { t, kind, slosh } = this, mana = kind === 'mana', still = mana ? this.wake : 1, d = this.pixels.data;
    const from = mana ? ASLEEP : LIFE, to = mana ? MANA : LIFE, ward = s.barrier ? clamp(s.barrier / s.max) : 0;
    const flash = Math.max(this.heal * 0.7, this.lack * 0.4, beat * 0.45);
    for (let x = Math.floor(CX - R); x <= CX + R; x++) {
      const X = x + 0.5 - CX, wave = Math.sin(X * 0.16 + t * 2.1 * still) * (0.9 * still + slosh * 2.6) + Math.sin(X * 0.27 - t * 3 * still) * (0.5 * still + slosh * 1.4);
      const top = this.shown <= 0.003 ? R + 9 : R - this.shown * R * 2 + wave, trace = R - this.ghost * R * 2 + wave, shell = R - ward * R * 2 + wave;
      for (let y = Math.floor(CY - R); y <= CY + R; y++) {
        const Y = y + 0.5 - CY, far = Math.hypot(X, Y), i = (y * SIZE + x) * 4;
        if (far > R) { d[i + 3] = 0; continue; }
        const b = BAYER[(y & 3) * 4 + (x & 3)]!, deep = 1 - far / R;
        let p: Ink;
        if (Y > top) {
          // Courants lents, plus clairs en haut à gauche, sombres au bord.
          const flow = Math.sin(X * 0.21 + Y * 0.13 + t * 0.9 * still) + Math.sin(X * 0.11 - Y * 0.24 - t * 0.7 * still + 2);
          const k = Y < top + 1.6 ? 4 : Math.max(0, Math.min(4, Math.floor(1 + ((-X - Y) / R) * 1.1 + deep * 1.7 + b * 0.7 + flow * 0.42)));
          p = b < this.wake || !mana ? to[k]! : from[k]!;
        } else p = Y > trace && this.ghost > this.shown + 0.004 ? LOST[kind] : EMPTY[Math.max(0, Math.min(2, Math.floor(deep * 2.4 + b)))]!;
        // Barrière et éclats : une trame, jamais une transparence.
        if (ward > 0 && Y > shell && (x + y) % 2 === 0) p = WARD;
        if (b < flash) p = WHITE;
        // Reflet du verre.
        if (Math.abs(far - 21.5) < 1.3 && X < -8 && Y < -7) p = to[4]!;
        d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255;
      }
    }
    // Bulles, ou poussière d'étoiles.
    for (let n = 0; n < 8; n++) {
      const up = (n * 0.37 + t * 0.12 * (0.6 + (n % 3) * 0.3) * still) % 1, x = Math.round(CX + Math.sin(n * 7.3) * R * 0.68 + Math.sin(t * 1.3 + n) * 1.5), y = Math.round(CY + R - up * R * 2);
      if (y - CY < R - this.shown * R * 2 + 3 || Math.hypot(x - CX, y - CY) > R - 3 || (mana && this.wake < 0.5)) continue;
      const i = (y * SIZE + x) * 4;
      d[i] = 255; d[i + 1] = mana ? 255 : 214; d[i + 2] = mana ? 255 : 222;
    }
  }

  /** Six chatons vides, une pierre par souverain vaincu. */
  private stones(shake: number): void {
    const { c, t } = this;
    BOSS_MARKS.forEach((id, i) => {
      const a = -Math.PI / 2 + (i - 2.5) * 0.4, x = Math.round(CX + Math.cos(a) * 33) + shake, y = Math.round(CY + Math.sin(a) * 33), k = this.opened.get(id) ?? 0;
      const dot = (p: Ink | string, dx: number, dy: number, w: number, h: number) => { c.fillStyle = typeof p === 'string' ? p : `rgb(${p.join()})`; c.fillRect(x + dx, y + dy, w, h); };
      dot('#120b18', -3, -2, 7, 5); dot('#120b18', -2, -3, 5, 7);
      if (k <= 0) { dot('#34384f', -2, -1, 5, 3); dot('#34384f', -1, -2, 3, 5); dot('#0a0612', -1, -1, 3, 3); return; }
      const [dark, base, light] = MARKS[id]!;
      dot(dark!, -2, -1, 5, 3); dot(dark!, -1, -2, 3, 5); dot(base!, -1, -1, 3, 2); dot(light!, -1, -1, 1, 1);
      if (k < 1 || Math.sin(t * 2 + i * 1.7) > 0.93) { dot(light!, -5, 0, 11, 1); dot(light!, 0, -5, 1, 11); }
    });
  }
}
