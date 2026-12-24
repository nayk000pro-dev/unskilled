import Phaser from 'phaser';
import { INK, make, shape } from './textures';

/** Couleurs d'une compétence : jamais de rouge orangé, réservé au danger. */
export interface Flair { color: number; core: number; /** Largeur de la traînée d'arme, de 0 à 1. */ blade: number; /** Une silhouette toutes les tant de secondes. */ ghost: number; /** L'énergie se rassemble pendant l'élan. */ gather?: boolean; bits: string; count: number }
const STEEL = { color: 0xffe27a, core: 0xffffff }, WIND = { color: 0x9ff0d4, core: 0xffffff }, QUILL = { color: 0xc9b6ff, core: 0xffffff }, NIGHT = { color: 0x6b4fb0, core: 0xe9dcff };
export const FLAIRS: Record<string, Flair> = {
  taillade: { ...STEEL, blade: 1, ghost: 0.03, bits: 'brillant', count: 3 },
  coup: { ...STEEL, color: 0xfff3d6, blade: 0.8, ghost: 9, bits: 'brillant', count: 2 },
  carapace: { ...STEEL, color: 0xffb37a, blade: 0.2, ghost: 9, bits: 'brillant', count: 10 },
  sifflet: { color: 0x5fe0c0, core: 0xffffff, blade: 0.3, ghost: 9, gather: true, bits: 'brillant', count: 8 },
  fendoir: { ...STEEL, blade: 1, ghost: 0.03, gather: true, bits: 'copeau', count: 14 },
  ruade: { ...STEEL, blade: 0.6, ghost: 0.028, bits: 'copeau', count: 4 },
  toupie: { ...STEEL, blade: 1, ghost: 0.05, bits: 'feuille_fx', count: 4 },
  sillon: { ...STEEL, blade: 1, ghost: 0.04, gather: true, bits: 'copeau', count: 9 },
  gueulante: { ...STEEL, blade: 0.4, ghost: 9, gather: true, bits: 'brillant', count: 8 },
  enclume: { ...STEEL, blade: 0.8, ghost: 0.04, bits: 'copeau', count: 12 },
  dernier_mot: { ...STEEL, blade: 1, ghost: 0.03, gather: true, bits: 'copeau', count: 20 },
  tir_vif: { ...WIND, blade: 0.45, ghost: 9, bits: 'plume_claire', count: 2 },
  volee: { ...WIND, blade: 0.5, ghost: 0.07, bits: 'plume_claire', count: 7 },
  ricochet: { ...WIND, blade: 0.6, ghost: 0.05, bits: 'brillant', count: 7 },
  perce_vent: { ...WIND, blade: 0.5, ghost: 0.06, gather: true, bits: 'plume_claire', count: 12 },
  piege: { ...WIND, blade: 0.4, ghost: 0.07, bits: 'copeau', count: 7 },
  pas_de_brise: { ...WIND, blade: 0.8, ghost: 0.035, bits: 'plume_claire', count: 10 },
  tourbillon: { ...WIND, blade: 0.9, ghost: 0.05, gather: true, bits: 'feuille_fx', count: 12 },
  pluie_plumes: { ...WIND, blade: 0.5, ghost: 0.08, gather: true, bits: 'plume_claire', count: 14 },
  trait_plume: { ...QUILL, blade: 0.8, ghost: 9, bits: 'glyphe', count: 2 },
  rune: { ...QUILL, blade: 0.9, ghost: 9, bits: 'glyphe', count: 6 },
  flaque: { ...QUILL, blade: 0.6, ghost: 0.08, bits: 'encre_fx', count: 12 },
  gribouillis: { ...QUILL, blade: 0.9, ghost: 9, bits: 'page', count: 7 },
  rature: { ...QUILL, blade: 1, ghost: 0.04, bits: 'encre_fx', count: 10 },
  saut_page: { ...QUILL, blade: 0.6, ghost: 0.025, bits: 'page', count: 9 },
  siphon: { ...QUILL, blade: 0.7, ghost: 0.08, gather: true, bits: 'glyphe', count: 8 },
  paraphe: { ...QUILL, blade: 1, ghost: 0.05, gather: true, bits: 'glyphe', count: 16 },
  fauchage: { ...NIGHT, blade: 1, ghost: 0.05, bits: 'lambeau', count: 4 },
  faux_volante: { ...NIGHT, blade: 1, ghost: 0.05, bits: 'lambeau', count: 9 },
  main_ombre: { ...NIGHT, blade: 0.5, ghost: 0.06, gather: true, bits: 'lambeau', count: 10 },
  pas_ombre: { ...NIGHT, blade: 0.9, ghost: 0.022, bits: 'lambeau', count: 14 },
  ronde: { ...NIGHT, blade: 1, ghost: 0.05, gather: true, bits: 'lambeau', count: 12 },
  recolte: { ...NIGHT, blade: 1, ghost: 0.04, gather: true, bits: 'brillant', count: 12 },
  voile: { ...NIGHT, blade: 0.6, ghost: 0.07, bits: 'lambeau', count: 12 },
  derniere_heure: { ...NIGHT, blade: 1, ghost: 0.03, gather: true, bits: 'lambeau', count: 22 },
};

export function makeHeroFx(scene: Phaser.Scene): void {
  make(scene, 'brillant', 26, 26, (c) => { c.translate(13, 13); for (const [size, color] of [[12, INK], [9.5, '#ffffff']] as const) { c.fillStyle = color; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, r = i % 2 ? size * 0.42 : size; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); } });
  make(scene, 'copeau', 26, 14, (c) => { c.lineWidth = 1.6; c.strokeStyle = '#8a5a34'; shape(c, '#f0c98a', () => { c.moveTo(3, 9); c.lineTo(9, 3); c.lineTo(23, 5); c.lineTo(17, 11); }); });
  make(scene, 'feuille_fx', 28, 18, (c) => { c.lineWidth = 1.8; c.strokeStyle = '#3f7a45'; shape(c, '#c3ea7c', () => { c.moveTo(3, 9); c.quadraticCurveTo(13, 0, 25, 8); c.quadraticCurveTo(14, 18, 3, 9); }); c.beginPath(); c.moveTo(6, 9); c.lineTo(20, 9); c.stroke(); });
  make(scene, 'plume_claire', 36, 18, (c) => { c.lineWidth = 1.8; c.strokeStyle = '#4f9a86'; shape(c, '#f4fff9', () => { c.moveTo(3, 11); c.quadraticCurveTo(14, 0, 33, 5); c.quadraticCurveTo(25, 17, 3, 11); }); c.beginPath(); c.moveTo(3, 11); c.lineTo(25, 8); c.stroke(); });
  make(scene, 'encre_fx', 20, 26, (c) => { c.lineWidth = 2; c.strokeStyle = '#2b2f77'; shape(c, '#7f84e6', () => { c.moveTo(10, 2); c.quadraticCurveTo(19, 14, 16, 20); c.quadraticCurveTo(10, 27, 4, 20); c.quadraticCurveTo(1, 14, 10, 2); }); });
  make(scene, 'page', 30, 36, (c) => { c.lineWidth = 2; c.strokeStyle = '#6b5f9a'; shape(c, '#fff8e6', () => { c.moveTo(4, 5); c.lineTo(24, 2); c.lineTo(27, 30); c.lineTo(6, 34); }); c.lineWidth = 2; for (const y of [11, 17, 23]) { c.beginPath(); c.moveTo(9, y); c.lineTo(21, y - 2); c.stroke(); } });
  // Quatre signes d'une écriture qui n'existe pas.
  const signs: ((c: CanvasRenderingContext2D) => void)[] = [
    (c) => { c.moveTo(8, 26); c.quadraticCurveTo(8, 6, 18, 8); c.quadraticCurveTo(28, 12, 14, 20); c.quadraticCurveTo(22, 22, 27, 28); },
    (c) => { c.moveTo(8, 8); c.lineTo(26, 8); c.lineTo(9, 27); c.lineTo(27, 27); c.moveTo(13, 17); c.lineTo(23, 17); },
    (c) => { c.arc(17, 17, 9, 0.6, 5.6); c.moveTo(17, 17); c.lineTo(28, 8); },
    (c) => { c.moveTo(17, 6); c.lineTo(17, 28); c.moveTo(8, 12); c.quadraticCurveTo(17, 20, 26, 12); c.moveTo(10, 23); c.lineTo(24, 23); },
  ];
  signs.forEach((draw, i) => make(scene, `glyphe${i}`, 34, 34, (c) => { for (const [w, color] of [[8, '#4a4fa8'], [4.5, '#f0e9ff']] as const) { c.lineWidth = w; c.strokeStyle = color; c.beginPath(); draw(c); c.stroke(); } }));
}

interface Blade { x: number; y: number; a: number; from: number; to: number; t: number; color: number; core: number }
interface Ring { x: number; y: number; from: number; to: number; t: number; life: number; color: number; a: number; half: number; flat: number }

/** Traînée de l'arme et ondes autour du héros. Purement visuel. */
export class HeroTrail {
  private readonly blades: Blade[] = [];
  private readonly rings: Ring[] = [];

  clear(): void { this.blades.length = this.rings.length = 0; }

  ring(x: number, y: number, from: number, to: number, life: number, color: number, o: { a?: number; half?: number; flat?: number } = {}): void {
    if (this.rings.length < 24) this.rings.push({ x, y, from, to, t: life, life, color, a: o.a ?? 0, half: o.half ?? Math.PI, flat: o.flat ?? 1 });
  }

  /** L'arme à cet instant : poignée, angle, et la partie de la lame qui laisse une trace. */
  mark(x: number, y: number, a: number, from: number, to: number, f: Flair): void {
    this.blades.push({ x, y, a, from, to, t: LASTS, color: f.color, core: f.core });
    if (this.blades.length > 30) this.blades.shift();
  }

  render(g: Phaser.GameObjects.Graphics, dt: number): void {
    for (const b of this.blades) b.t -= dt;
    while (this.blades[0] && this.blades[0].t <= 0) this.blades.shift();
    for (let i = 1; i < this.blades.length; i++) {
      const p = this.blades[i - 1]!, q = this.blades[i]!;
      if (q.t - p.t > 0.09) continue;
      // Entre deux images, la lame a tourné : on repasse par tous les angles.
      const turn = Phaser.Math.Angle.Wrap(q.a - p.a), n = Math.max(1, Math.ceil(Math.abs(turn) / 0.22)), v = (r: number, k: number, inner: number) => {
        const a = p.a + turn * k, x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k;
        return new Phaser.Math.Vector2(x + Math.cos(a) * r * inner, y + Math.sin(a) * r * inner);
      };
      for (let j = 0; j < n; j++) {
        const a = j / n, b = (j + 1) / n, w = (k: number) => Math.max(0, (p.t + (q.t - p.t) * k) / LASTS), far = p.to + (q.to - p.to) * b, near = q.from;
        const band = (k: number) => far - (far - near) * w(k);
        g.fillStyle(q.color, 0.62 * w(b)).fillPoints([v(far, a, 1), v(far, b, 1), v(band(b), b, 1), v(band(a), a, 1)], true);
        g.fillStyle(q.core, 0.85 * w(b)).fillPoints([v(far, a, 1), v(far, b, 1), v(far - (far - band(b)) * 0.38, b, 1), v(far - (far - band(a)) * 0.38, a, 1)], true);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]!;
      r.t -= dt;
      if (r.t <= 0) { this.rings.splice(i, 1); continue; }
      const k = 1 - r.t / r.life, size = r.from + (r.to - r.from) * (1 - (1 - k) ** 2), pts: Phaser.Math.Vector2[] = [];
      for (let j = 0; j <= 20; j++) { const a = r.a - r.half + (r.half * 2 * j) / 20; pts.push(new Phaser.Math.Vector2(r.x + Math.cos(a) * size, r.y + Math.sin(a) * size * r.flat)); }
      g.lineStyle(9 * (1 - k) + 2, INK_LINE, 0.35 * (1 - k)).strokePoints(pts).lineStyle(6 * (1 - k) + 1, r.color, 1 - k * k).strokePoints(pts);
    }
  }
}
const INK_LINE = 0x2b1d3a;
/** Durée de la traînée, en secondes. */
const LASTS = 0.17;
