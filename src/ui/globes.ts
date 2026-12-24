/** Cercles de vie et de mana, dessinés en continu sur un canevas. Rien ici ne touche aux règles du jeu. */
export type GlobeKind = 'life' | 'mana';
/** `bosses` : souverains vaincus, qui enrichissent le cercle de mana. `awake` : au moins un pouvoir. */
export interface GlobeState { value: number; max: number; barrier?: number; awake?: boolean; bosses?: readonly string[] }

const INK = '#2b1d3a', TAU = Math.PI * 2;
/** Côté du canevas et rayon de la matière, en pixels d'interface. */
export const GLOBE = { size: 176, r: 52 };
export const BOSS_MARKS = ['rhubarbe', 'taupin', 'atchoum', 'odile', 'bernard', 'maurice'] as const;
const MARKS: Record<string, { color: string; light: string }> = {
  rhubarbe: { color: '#e86fa0', light: '#ffc2d8' }, taupin: { color: '#8f6fd6', light: '#d3c2ff' }, atchoum: { color: '#7fc8ee', light: '#e4f7ff' },
  odile: { color: '#c58cff', light: '#f0dcff' }, bernard: { color: '#45bfae', light: '#c2f5ea' }, maurice: { color: '#e9c04a', light: '#fff0b0' },
};
type C = CanvasRenderingContext2D;

const mix = (a: string, b: string, k: number): string => {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)).join(',')})`;
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export class Globe {
  private readonly c: C;
  private scale = 0;
  private shown = -1; private ghost = 0; private hold = 0; private last = 0; private lastMax = 0;
  private heal = 0; private hit = 0; private lack = 0; private wake = 0; private t = 0; private slosh = 0;
  private readonly opened = new Map<string, number>();
  private readonly bits = Array.from({ length: 9 }, (_, i) => ({ x: Math.sin(i * 7.3), y: (i * 0.37) % 1, s: 0.5 + ((i * 0.61) % 1) * 0.7 }));

  constructor(readonly canvas: HTMLCanvasElement, readonly kind: GlobeKind) {
    this.c = canvas.getContext('2d')!;
  }

  /** Netteté : pixels réels par pixel d'interface. */
  resize(scale: number): void {
    if (scale === this.scale) return;
    this.scale = scale;
    this.canvas.width = this.canvas.height = Math.round(GLOBE.size * scale);
  }

  /** Autre héros : il n'a ni reçu de coup, ni été soigné. */
  reset(): void { this.shown = -1; this.opened.clear(); this.heal = this.hit = this.lack = this.slosh = 0; }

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
    this.draw(s);
  }

  private draw(s: GlobeState): void {
    const { c, kind, t } = this, m = GLOBE.size / 2, low = kind === 'life' ? clamp((0.32 - this.shown) / 0.1) : 0;
    const beat = low * Math.max(0, Math.sin(t * 6.5)) ** 3;
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.clearRect(0, 0, GLOBE.size, GLOBE.size);
    c.translate(m + (this.lack > 0 ? Math.sin(t * 60) * 4 * this.lack : 0) + (this.hit > 0 ? Math.sin(t * 70) * 2 * this.hit : 0), m);
    c.scale(1 + beat * 0.045 + this.heal * 0.03, 1 + beat * 0.045 + this.heal * 0.03);
    c.lineJoin = c.lineCap = 'round';
    if (beat > 0.02) { c.beginPath(); c.arc(0, 0, GLOBE.r + 15 + beat * 5, 0, TAU); c.fillStyle = `rgba(255,96,150,${beat * 0.45})`; c.fill(); }
    this.metalBack();
    this.matter(s, low);
    this.metalFront();
  }

  // --- Matière ------------------------------------------------------------------------------

  private matter(s: GlobeState, low: number): void {
    const { c, kind, t, wake } = this, r = GLOBE.r, mana = kind === 'mana', still = mana ? wake : 1;
    const deep = mana ? mix('#4a5270', '#2553bd', wake) : '#b32660', base = mana ? mix('#69728f', '#3d7be0', wake) : '#e0407b', light = mana ? mix('#8b93ab', '#83bcff', wake) : '#ff86ae';
    c.save();
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
    const bed = c.createRadialGradient(0, -r * 0.2, 4, 0, 0, r);
    bed.addColorStop(0, '#5a4a86'); bed.addColorStop(1, '#30244d');
    c.fillStyle = bed; c.fillRect(-r, -r, r * 2, r * 2);
    this.emblem('rgba(255,255,255,0.09)');
    const wave = (k: number, level: number) => r - level * r * 2 + Math.sin(k * 0.075 + t * 2.1 * still) * (1.6 * still + this.slosh * 5) + Math.sin(k * 0.12 - t * 3 * still) * (0.9 * still + this.slosh * 2.5);
    const body = (level: number, lift: number) => { c.beginPath(); c.moveTo(-r, r + 2); for (let x = -r; x <= r; x += 4) c.lineTo(x, wave(x, level) + lift); c.lineTo(r, r + 2); c.closePath(); };
    // Ce qui vient d'être perdu s'attarde, en clair.
    if (this.ghost > this.shown + 0.004) { body(this.ghost, 0); c.fillStyle = mana ? '#a9c6f2' : '#f3adc8'; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; }
    if (this.shown > 0.003) {
      body(this.shown, -4); c.fillStyle = light; c.globalAlpha = 0.6; c.fill(); c.globalAlpha = 1;
      body(this.shown, 0);
      const g = c.createLinearGradient(0, r - this.shown * r * 2, 0, r);
      g.addColorStop(0, base); g.addColorStop(1, deep);
      c.fillStyle = g; c.fill();
      c.save(); c.clip();
      this.stream(light, still, low);
      this.emblem(mana ? `rgba(225,240,255,${0.12 + wake * 0.34})` : 'rgba(255,220,232,0.3)');
      c.restore();
      c.beginPath(); for (let x = -r; x <= r; x += 4) c.lineTo(x, wave(x, this.shown)); c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 2; c.stroke();
    }
    if (s.barrier) { body(clamp(s.barrier / s.max), 0); c.fillStyle = 'rgba(216,204,255,0.5)'; c.fill(); }
    if (this.heal > 0) { c.fillStyle = `rgba(255,255,255,${this.heal * 0.5})`; c.fillRect(-r, -r, r * 2, r * 2); }
    if (this.lack > 0) { c.fillStyle = `rgba(255,255,255,${this.lack * 0.3})`; c.fillRect(-r, -r, r * 2, r * 2); }
    // Verre : ombre au bord, reflets.
    const glass = c.createRadialGradient(0, 0, r * 0.68, 0, 0, r);
    glass.addColorStop(0, 'rgba(30,16,48,0)'); glass.addColorStop(1, 'rgba(30,16,48,0.5)');
    c.fillStyle = glass; c.fillRect(-r, -r, r * 2, r * 2);
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, r - 9, Math.PI * 1.13, Math.PI * 1.36); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r - 9, Math.PI * 1.42, Math.PI * 1.45); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r - 7, Math.PI * 0.14, Math.PI * 0.4); c.stroke();
    c.restore();
  }

  /** Cœur pour la vie, croissant de lune pour le mana : on les reconnaît sans la couleur. */
  private emblem(color: string): void {
    const { c } = this;
    c.fillStyle = color; c.beginPath();
    if (this.kind === 'life') { heart(c, 0, 2, 30); c.fill(); }
    else { crescent(c, 0, 0, 30); c.fill(); }
  }

  /** Courants et bulles (vie) ou poussière d'étoiles (mana). */
  private stream(light: string, still: number, low: number): void {
    const { c, t, kind } = this, r = GLOBE.r;
    c.strokeStyle = light; c.globalAlpha = 0.45; c.lineWidth = 4;
    for (let k = 0; k < 3; k++) { c.beginPath(); for (let a = 0; a < 2.2; a += 0.2) { const q = a + k * 2.1 + t * 0.35 * still, d = 14 + k * 11 + Math.sin(a * 2 + t) * 2 * still; c.lineTo(Math.cos(q) * d, Math.sin(q) * d * 0.8 + 6); } c.stroke(); }
    c.globalAlpha = 1;
    this.bits.forEach((b, i) => {
      const up = (b.y + t * 0.11 * b.s * still * (1 + low)) % 1, x = b.x * r * 0.75 + Math.sin(t * 1.3 + i) * 3 * still, y = r - up * r * 2;
      c.fillStyle = `rgba(255,255,255,${(kind === 'mana' ? this.wake * 0.95 : 0.5) * Math.sin(up * Math.PI)})`;
      c.beginPath(); if (kind === 'mana') star(c, x, y, 5 * b.s, t + i); else c.arc(x, y, 3.4 * b.s, 0, TAU); c.fill();
    });
  }

  // --- Métal ciselé, pierres serties --------------------------------------------------

  private metal(): { base: string; light: string; dark: string } {
    return this.kind === 'life' ? { base: '#b98a6a', light: '#f0cfae', dark: '#7d5648' } : { base: mix('#77748c', '#8fa6cf', this.wake), light: mix('#a5a2b8', '#e2efff', this.wake), dark: mix('#55516b', '#5a6da3', this.wake) };
  }

  private metalBack(): void {
    const { c, kind, t } = this, r = GLOBE.r, { base, dark } = this.metal();
    c.fillStyle = base; c.strokeStyle = INK; c.lineWidth = 3;
    if (kind === 'life') {
      // Deux ailes de feuilles ciselées.
      for (const s of [-1, 1]) for (const [a, l] of [[-0.1, 24], [0.2, 27], [0.5, 28], [0.8, 24]] as const) { c.save(); c.scale(s, 1); c.rotate(a); c.translate(r + 5, 0); leaf(c, l, 8); c.fillStyle = base; c.fill(); c.stroke(); c.beginPath(); c.moveTo(3, 0); c.lineTo(l - 6, 0); c.strokeStyle = dark; c.lineWidth = 2; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; c.restore(); }
      return;
    }
    // Rayons de lune, qui tournent à peine une fois éveillés.
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + Math.sin(t * 0.4) * 0.05 * this.wake, l = i % 2 ? 10 : 17; c.beginPath(); c.moveTo(Math.cos(a - 0.09) * (r + 9), Math.sin(a - 0.09) * (r + 9)); c.lineTo(Math.cos(a) * (r + 10 + l), Math.sin(a) * (r + 10 + l)); c.lineTo(Math.cos(a + 0.09) * (r + 9), Math.sin(a + 0.09) * (r + 9)); c.closePath(); c.fillStyle = base; c.fill(); c.stroke(); }
  }

  private metalFront(): void {
    const { c, kind, t } = this, r = GLOBE.r, { base, light, dark } = this.metal();
    ring(c, r + 5.5, 17, INK); ring(c, r + 5.5, 11.5, base); ring(c, r + 8.6, 2.6, light); ring(c, r + 2, 2.4, dark);
    // Gravure.
    c.strokeStyle = dark; c.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4)); c.lineTo(Math.cos(a + 0.05) * (r + 7.4), Math.sin(a + 0.05) * (r + 7.4)); c.stroke(); }
    // Un éclat fait le tour du cercle.
    const run = (t * 0.7) % TAU; c.strokeStyle = `rgba(255,255,255,${kind === 'mana' ? this.wake * 0.8 : 0.7})`; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r + 6, run, run + 0.35); c.stroke();
    if (kind === 'life') {
      c.save(); c.translate(0, -r - 8); const k = 1 + Math.max(0, Math.sin(t * 2.4)) ** 6 * 0.08; c.scale(k, k);
      c.beginPath(); heart(c, 0, 1, 15); c.fillStyle = '#e0407b'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3.5; c.stroke();
      c.beginPath(); c.ellipse(-5, -4, 3.4, 2.2, -0.6, 0, TAU); c.fillStyle = '#ffd0e0'; c.fill(); c.restore();
      return;
    }
    // Six chatons vides, une pierre par souverain vaincu.
    BOSS_MARKS.forEach((id, i) => {
      const a = -Math.PI / 2 + (i - 2.5) * 0.52, x = Math.cos(a) * (r + 6), y = Math.sin(a) * (r + 6), k = this.opened.get(id) ?? 0, m = MARKS[id]!;
      c.beginPath(); c.arc(x, y, 9.5, 0, TAU); c.fillStyle = dark; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      if (k <= 0) { c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.fillStyle = INK; c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1; return; }
      const glow = 0.25 + 0.2 * Math.sin(t * 2 + i), pop = 1 + Math.sin(k * Math.PI) * 0.9;
      c.globalAlpha = glow; c.fillStyle = m.light; c.beginPath(); c.arc(x, y, 14 * pop, 0, TAU); c.fill(); c.globalAlpha = 1;
      c.save(); c.translate(x, y); c.scale(k * pop, k * pop);
      c.beginPath(); for (let j = 0; j < 6; j++) { const q = (j / 6) * TAU; c.lineTo(Math.cos(q) * 8.4, Math.sin(q) * 8.4); } c.closePath(); c.fillStyle = m.color; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.moveTo(-5, -1); c.lineTo(-2, -5.4); c.lineTo(3.4, -5.4); c.closePath(); c.fillStyle = m.light; c.fill();
      c.restore();
    });
  }
}

function heart(c: C, x: number, y: number, r: number): void {
  c.moveTo(x, y + r * 0.85); c.bezierCurveTo(x - r * 1.35, y - r * 0.05, x - r * 0.75, y - r * 1.05, x, y - r * 0.38); c.bezierCurveTo(x + r * 0.75, y - r * 1.05, x + r * 1.35, y - r * 0.05, x, y + r * 0.85); c.closePath();
}
function crescent(c: C, x: number, y: number, r: number): void {
  c.arc(x, y, r, Math.PI * 0.32, Math.PI * 1.68); c.bezierCurveTo(x - r * 0.35, y - r * 0.6, x - r * 0.35, y + r * 0.6, x + Math.cos(Math.PI * 0.32) * r, y + Math.sin(Math.PI * 0.32) * r); c.closePath();
}
function star(c: C, x: number, y: number, r: number, turn: number): void {
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + turn * 0.3, d = i % 2 ? r * 0.35 : r; if (i) c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath();
}
function leaf(c: C, l: number, w: number): void { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.45, -w * 1.3, l, 0); c.quadraticCurveTo(l * 0.45, w * 1.3, 0, 0); c.closePath(); }
function ring(c: C, r: number, w: number, color: string): void { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = color; c.lineWidth = w; c.stroke(); }
