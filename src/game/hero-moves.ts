import type { SkillDef } from '../data/schemas';

/** Le geste d'une compétence à un instant donné. Tout s'ajoute à la pose du héros, côté regard positif. */
export interface Move {
  /** Penché, en degrés ; élargi et étiré, en plus de 1. */
  lean: number; wide: number; tall: number;
  /** Hauteur au-dessus du sol, en pixels. */
  rise: number;
  /** Tour sur lui-même (vu de profil puis de dos) et salto, en degrés. */
  yaw: number; flip: number;
  head: number; spread: number;
  /** Main libre, depuis les pieds. */
  off: readonly [number, number] | null;
  /** Direction de l'arme et distance de la main, quand le geste les impose. */
  tip: readonly [number, number] | null; hand: number | null;
  face: 'cri' | 'effort' | 'joie' | 'clin' | null;
}

export type Phase = 'windup' | 'active' | 'recover';
const REST: Move = { lean: 0, wide: 0, tall: 0, rise: 0, yaw: 0, flip: 0, head: 0, spread: 0, off: null, tip: null, hand: null, face: null };
const out = (k: number) => 1 - (1 - k) ** 3;
const arc = (k: number) => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);

type Draw = (phase: Phase, k: number, clock: number, step: number) => Partial<Move>;

export const MOVES: Record<string, Draw> = {
  // --- Briselame
  taillade: (p, k, _c, step) => step === 2
    ? p === 'windup' ? { yaw: 200 * out(k), rise: 16 * k, tall: 0.08, lean: -8 } : p === 'active' ? { yaw: 200 + 160 * k, rise: 16 * (1 - k), lean: 16, wide: 0.12, spread: 5 } : { lean: 14 * (1 - k), tall: -0.14 * (1 - k), wide: 0.12 * (1 - k), spread: 6, head: 8 }
    : p === 'windup' ? { lean: -9, head: -9, spread: 2 } : p === 'active' ? { lean: 9, head: 12, spread: 6, rise: 3 } : { lean: 9 * (1 - k), head: 9 * (1 - k), spread: 4 },
  fendoir: (p, k) => p === 'windup'
    ? { tip: [-0.35, -0.94], hand: 34, rise: 24 * out(k), lean: -20 * k, tall: 0.16 * k, head: -12 * k, off: [2, -56] }
    : p === 'active' ? { lean: 26, tall: -0.2, wide: 0.18, spread: 7, head: 14 } : { lean: 20 * (1 - k * k), tall: -0.2 * (1 - k), wide: 0.16 * (1 - k), spread: 6, head: 12 * (1 - k) + Math.sin(k * 30) * 3 },
  ruade: () => ({ lean: 34, wide: 0.12, tall: -0.08, head: -22, off: [-24, -26], spread: 3 }),
  toupie: (_p, _k, c) => ({ yaw: (c * 1375) % 360, lean: Math.sin(c * 8) * 9, off: [-26, -28], spread: 3, rise: 2 + Math.sin(c * 16) * 2, face: 'cri' }),
  sillon: (p, k) => p === 'windup' ? { tall: -0.26 * out(k), wide: 0.14 * k, lean: 16 * k, tip: [-0.8, 0.6], hand: 18, spread: 6, head: -6 } : { tall: 0.2 * (1 - k), rise: 18 * arc(k * 0.8 + 0.2), lean: -12 * (1 - k), tip: [0.55, -0.84], hand: 26, head: -10 * (1 - k), off: [-22, -36] },
  gueulante: (p, k, c) => p === 'windup' ? { tall: 0.2 * k, wide: -0.08 * k, lean: -20 * k, head: -20 * k, off: [-18, -30] } : { tall: -0.08, wide: 0.14 * (1 - k * 0.6), lean: 10 + Math.sin(c * 70) * 3 * (1 - k), head: 10 + Math.sin(c * 85) * 5 * (1 - k), off: [-27, -42], tip: [0.75, -0.66], hand: 27, spread: 7, face: 'cri' },
  enclume: (p, k) => p === 'windup' ? { flip: 360 * out(Math.min(1, k * 1.15)), tip: k > 0.62 ? [0.1, -1] : null, hand: k > 0.62 ? 32 : null, off: [2, -52], tall: k > 0.8 ? 0.14 : -0.06 } : { tall: -0.3 * (1 - k), wide: 0.26 * (1 - k), lean: 18 * (1 - k), spread: 8, head: 14 * (1 - k) },
  dernier_mot: (p, k) => p === 'windup' ? { yaw: 360 * k * k, rise: 30 * out(k), tip: [-0.4, -0.92], hand: 34, off: [4, -56], lean: -14 * k, tall: 0.14 } : p === 'active' ? { yaw: 360 * k, lean: 20, wide: 0.2, tall: -0.12, spread: 8, face: 'cri' } : { lean: 16 * (1 - k), tall: -0.22 * (1 - k), wide: 0.18 * (1 - k), spread: 8, head: 12 * (1 - k), face: 'cri' },
  // --- Tisse-Vent
  // Trois tirs de suite, trois postures : debout, genou à terre, puis en tournant.
  tir_vif: (p, k, _c, step) => step === 1 ? { tall: -0.24, wide: 0.1, spread: 9, lean: p === 'windup' ? -5 : -10 * (1 - k), off: p === 'windup' ? null : [-26, -38] }
    : step === 2 ? p === 'windup' ? { rise: 14 * out(k), lean: -12 * k } : { yaw: 360 * out(k), rise: 18 * (1 - k), off: [-26, -36] }
    : p === 'windup' ? { lean: -7 * k, head: 5, spread: 4 } : { lean: -13 * (1 - k), rise: 7 * arc(k * 1.4), head: -9 * (1 - k), spread: 3, off: [-25, -30] },
  volee: (p, k) => p === 'windup' ? { tall: -0.24 * out(k), wide: 0.1 * k, lean: -10 * k, spread: 8 } : { tall: 0.13 * (1 - k), rise: 16 * arc(k), lean: -9 * (1 - k), off: [-26, -40], spread: 5 },
  ricochet: (p, k) => p === 'windup' ? { yaw: 360 * out(k), rise: 9 * arc(k) } : { lean: 13 * (1 - k), head: 12 * (1 - k), spread: 6, off: [-25, -26] },
  perce_vent: (p, k, c) => p === 'windup' ? { lean: -19 * out(k), tall: -0.13 * k, wide: 0.08 * k, spread: 10 * k, head: 9 + Math.sin(c * 60) * 2 * k } : { lean: -30 * (1 - k), rise: 15 * arc(k), head: -20 * (1 - k), spread: 7, off: [-27, -44], tall: 0.08 * (1 - k) },
  piege: (p, k) => p === 'windup' ? { tall: -0.32 * out(k), wide: 0.14 * k, lean: 22 * k, off: [21, -4], head: 13 * k, spread: 6 } : { tall: -0.32 * (1 - k), rise: 12 * arc(k), lean: 22 * (1 - k), off: [20, -8 - k * 18] },
  pas_de_brise: (_p, k) => ({ flip: -360 * k, rise: 34 * arc(k), off: [-22, -44], tall: -0.08 }),
  tourbillon: (p, k) => p === 'windup' ? { yaw: 720 * k * k, rise: 14 * k, tip: [0.2, -0.98], hand: 30, off: [-22, -48], face: 'effort' } : { yaw: 0, lean: 17 * (1 - k), off: [27, -36], rise: 14 * (1 - k), spread: 6, head: 8 * (1 - k) },
  pluie_plumes: (p, k, c) => p === 'windup' ? { tip: [0.24, -0.97], hand: 27, lean: -23 * out(k), head: -22 * k, spread: 7, tall: -0.08 * k + Math.sin(c * 55) * 0.01 } : { tip: [0.3, -0.95], hand: 25, lean: -15 * (1 - k), rise: 14 * arc(k), head: -20 * (1 - k), off: [-25, -30], spread: 5 },
  // --- Encrière
  trait_plume: (p, k, _c, step) => step === 1 ? p === 'windup' ? { tip: [-0.8, 0.6], hand: 24, tall: -0.18 * k, lean: 10 * k } : { tip: [0.7, -0.7], hand: 28, rise: 12 * arc(k), lean: -11 * (1 - k), off: [-24, -30] }
    : step === 2 ? p === 'windup' ? { yaw: 180 * out(k), rise: 8 * k, tip: [-0.5, -0.86], hand: 28 } : { yaw: 180 + 180 * out(Math.min(1, k * 2)), lean: 18 * (1 - k), spread: 7, hand: 28 }
    : p === 'windup' ? { lean: -8 * k, head: -7 * k, tip: [-0.3, -0.95], hand: 24 } : { lean: 13 * (1 - k), head: 9 * (1 - k), hand: 24 - 7 * k, spread: 5 },
  rune: (p, k) => { const a = k * Math.PI * 2 - 1.4; return p === 'windup' ? { tip: [Math.cos(a) * 0.9, Math.sin(a) * 0.75], hand: 26, head: Math.sin(a) * 9, rise: 4 * k } : { lean: 11 * (1 - k), off: [24, -19], rise: 6 * arc(k), head: 7 * (1 - k) }; },
  flaque: (p, k, c) => p === 'windup' ? { off: [15, -56], lean: -11 * k, head: -13 * k, rise: 6 * k } : { off: [27, -20 + Math.sin(c * 50) * 3], lean: 17 * (1 - k), head: 11 * (1 - k), tall: -0.08 * (1 - k), spread: 5 },
  gribouillis: (p, k, c) => p === 'windup' ? { tip: [0.2 + Math.sin(c * 62) * 0.55, 0.45 + Math.cos(c * 47) * 0.4], hand: 13, off: [11, -11], head: 13 + Math.sin(c * 40) * 7, lean: 9, tall: -0.12 + Math.sin(c * 34) * 0.04, spread: 3 } : { tall: 0.16 * (1 - k), rise: 20 * arc(k), off: [-23, -56], tip: [0.45, -0.9], hand: 30, face: 'joie' },
  rature: (p, k) => p === 'windup' ? { yaw: 170 * out(k), tip: [-0.65, -0.76], hand: 29, lean: -14 * k } : { yaw: k < 0.3 ? 170 + (190 * k) / 0.3 : 0, tip: [0.8, 0.6], hand: 28, lean: 21 * (1 - k), wide: 0.12 * (1 - k), spread: 8, head: 13 * (1 - k), off: [-26, -34] },
  saut_page: (_p, k) => ({ wide: -0.82 * arc(k), tall: 0.3 * arc(k), rise: 16 * arc(k), lean: 14 }),
  siphon: (p, k, c) => p === 'windup' ? { rise: 20 * out(k), tip: [Math.cos(c * 26) * 0.6, -0.8], hand: 30, off: [-25, -46], lean: Math.sin(c * 18) * 6, head: -9 } : { rise: 20 * (1 - k), lean: 11 * (1 - k), off: [27, -21], tip: [0.75, -0.6], hand: 28 },
  paraphe: (p, k) => { const a = k * Math.PI * 4 - 1.2; return p === 'windup' ? { rise: 32 * out(k), tip: [Math.cos(a) * 0.9, -0.35 + Math.sin(a) * 0.6], hand: 31, off: [-25, -48], lean: Math.cos(a) * 11, head: Math.sin(a) * 9, tall: 0.1 } : { rise: 32 * Math.max(0, 1 - k * 3.4), tip: [0.5, 0.86], hand: 26, tall: -0.3 * arc(k), wide: 0.22 * arc(k), lean: 23 * (1 - k), spread: 8, head: 13 * (1 - k), face: k > 0.5 ? 'joie' : 'effort' }; },
  // --- Faucheuse
  // Un grand balayage, le retour, puis un tour complet sur elle-même.
  fauchage: (p, k, _c, step) => step === 2
    ? p === 'windup' ? { yaw: 180 * out(k), rise: 12 * k, lean: -10 * k, tall: 0.08 } : p === 'active' ? { yaw: 180 + 180 * k, lean: 18, wide: 0.12, spread: 7, rise: 8 * (1 - k), face: 'cri' } : { lean: 15 * (1 - k), tall: -0.12 * (1 - k), spread: 7, head: 10 * (1 - k) }
    : p === 'windup' ? { lean: -14 * k, head: -9 * k, spread: 4, tall: -0.05 * k } : p === 'active' ? { lean: 14, head: 11, spread: 8, rise: 2 } : { lean: 12 * (1 - k), head: 8 * (1 - k), spread: 6 },
  faux_volante: (p, k) => p === 'windup' ? { yaw: 200 * out(k), tip: [-0.7, -0.7], hand: 28, lean: -14 * k, tall: -0.1 * k } : { yaw: k < 0.3 ? 200 + (160 * k) / 0.3 : 0, tip: [0.95, -0.3], hand: 34, lean: 22 * (1 - k), spread: 8, off: [-24, -34], head: 10 * (1 - k) },
  main_ombre: (p, k, c) => p === 'windup' ? { off: [-20, -44], lean: -16 * out(k), head: -10 * k, tall: -0.12 * k, tip: [-0.5, 0.85], hand: 18 } : k < 0.4 ? { off: [34, -34], lean: 24, tall: -0.06, spread: 8, tip: [-0.7, 0.7], hand: 18, face: 'cri' } : { off: [14 + Math.sin(c * 60) * 2, -30], lean: 24 - 40 * Math.min(1, (k - 0.4) * 2), spread: 9, tip: [-0.6, 0.8], hand: 18 },
  pas_ombre: (_p, k) => ({ wide: -0.55 * arc(k), tall: -0.3 * arc(k), lean: 26 * arc(k), rise: 4 * arc(k), off: [-24, -20] }),
  ronde: (p, k, c) => p === 'windup' ? { yaw: 540 * k * k, rise: 22 * out(k), tip: [0.15, -0.98], hand: 32, off: [-24, -46] } : { rise: 22 * (1 - k), tip: [0.3, -0.95], hand: 32, off: [26, -40], lean: Math.sin(c * 26) * 4 * (1 - k), spread: 6, face: 'joie' },
  recolte: (p, k) => p === 'windup' ? { tip: [0.95, 0.3], hand: 34, lean: 24 * out(k), tall: -0.16 * k, spread: 9, head: 8 * k } : { yaw: k < 0.4 ? (360 * k) / 0.4 : 0, tip: [-0.8, -0.6], hand: 30, lean: -22 * (1 - k), rise: 14 * arc(k), off: [24, -46], head: -14 * (1 - k), face: 'cri' },
  voile: (p, k) => p === 'windup' ? { off: [-14, -56], lean: -12 * k, wide: 0.1 * k, rise: 6 * k, head: -9 * k } : { off: [30, -14], wide: 0.24 * (1 - k), lean: 18 * (1 - k), tall: -0.1 * (1 - k), spread: 7 },
  derniere_heure: (p, k) => p === 'windup' ? { rise: 34 * out(k), tip: [-0.55, -0.84], hand: 36, off: [-6, -58], lean: -22 * k, tall: 0.18 * k, head: -14 * k } : p === 'active' ? { yaw: 360 * k, lean: 26, wide: 0.22, tall: -0.16, spread: 10, face: 'cri' } : { lean: 24 * (1 - k * k), tall: -0.22 * (1 - k), wide: 0.18 * (1 - k), spread: 9, head: 14 * (1 - k) },
};

// L'attaque de l'aventurier et les pouvoirs de boss.
MOVES.coup = MOVES.taillade!;
MOVES.carapace = (p, k) => p === 'windup' ? { tall: -0.34 * out(Math.min(1, k * 6)), wide: 0.1, spread: 4, head: 14, off: [6, -20], tip: [0.1, 0.99], hand: 12 } : { tall: 0.16 * (1 - k), wide: 0.14 * (1 - k), rise: 16 * arc(k), off: [-22, -46], spread: 8, face: 'cri' };
MOVES.sifflet = (p, k, c) => p === 'windup' ? { off: [12, -36], lean: -14 * k, head: -12 * k, tall: 0.1 * k } : { off: [14, -37], lean: 12 * (1 - k), head: 8 + Math.sin(c * 60) * 3, wide: 0.1 * (1 - k), spread: 5, face: 'effort' };

export const gesture = (skill: string, phase: Phase, k: number, clock: number, step = 0): Move => ({ ...REST, ...MOVES[skill]?.(phase, Math.min(1, Math.max(0, k)), clock, step) });

const EASED = ['lean', 'wide', 'tall', 'rise', 'head', 'spread'] as const;

/** Enchaîne les gestes sans à-coup, et prolonge le dernier un instant après la fin du coup. */
export class MoveBlend {
  now: Move = { ...REST };
  private last: { skill: string; step: number; left: number } | null = null;
  /** Coups de suite avec la même compétence, temps depuis le dernier, et pirouette quand on change de compétence. */
  private chain = 0;
  private since = 9;
  private before = '';
  private at = 9;
  private whirl = 0;
  /** Vrai à l'image où une compétence commence, et quand elle en suit une autre de près. */
  started = false;
  linked = false;

  reset(): void { this.now = { ...REST }; this.last = null; this.chain = 0; this.since = 9; this.before = ''; this.whirl = 0; this.started = this.linked = false; }

  /** `a` : l'attaque en cours, ou null. */
  update(a: { skill: string; step: number; phase: Phase; k: number } | null, clock: number, dt: number, cut: boolean): Move {
    let goal = REST;
    const order = a ? (a.phase === 'windup' ? 0 : a.phase === 'active' ? 1 : 2) + Math.min(0.99, a.k) : 9;
    this.started = a !== null && a.skill !== 'toupie' ? order < this.at - 0.001 || a.skill !== this.before && this.since === 0 : a !== null && this.since > 0;
    this.linked = false;
    if (this.started) {
      this.linked = this.since < 0.8 && a!.skill !== this.before && this.before !== '';
      this.chain = this.since < 0.8 && a!.skill === this.before ? this.chain + 1 : 0;
      if (this.linked) this.whirl = WHIRL;
      this.before = a!.skill;
    }
    this.at = order; this.since = a ? 0 : this.since + dt; this.whirl = Math.max(0, this.whirl - dt);
    if (a) { const step = a.skill === 'tir_vif' || a.skill === 'trait_plume' ? this.chain % 3 : a.step; goal = gesture(a.skill, a.phase, a.k, clock, step); this.last = { skill: a.skill, step, left: AFTER }; }
    else if (this.last && !cut && (this.last.left -= dt) > 0) {
      const w = Math.min(1, (this.last.left / AFTER) * 1.7), g = gesture(this.last.skill, 'recover', 0.55, clock, this.last.step);
      goal = { ...g, yaw: 0, flip: 0, face: g.face };
      for (const n of EASED) goal[n] = g[n] * w;
    } else this.last = null;
    // Changer de compétence sans pause : il pivote pour passer d'un geste à l'autre.
    if (this.whirl > 0 && goal.yaw === 0 && goal.flip === 0) goal = { ...goal, yaw: 360 * out(1 - this.whirl / WHIRL), rise: goal.rise + 9 * arc(1 - this.whirl / WHIRL) };
    const k = 1 - Math.exp(-(a ? 34 : 13) * dt), next = { ...goal };
    for (const n of EASED) next[n] = this.now[n] + (goal[n] - this.now[n]) * k;
    return (this.now = next);
  }
}
/** Durée, en secondes, pendant laquelle le geste se prolonge. */
const AFTER = 0.46, WHIRL = 0.3;

/** Durée d'une phase de la compétence, pour savoir où en est le geste. */
export function phaseSeconds(def: SkillDef, phase: Phase, step: number): number {
  switch (def.kind) {
    case 'combo': return def.steps[step]![phase];
    case 'strike': return def.swing[phase];
    case 'dash': return def.distance / def.speed;
    case 'spin': return def.tick;
    case 'vault': case 'fade': return def.duration;
    case 'shell': return phase === 'recover' ? def.recover : def.duration;
    case 'leap': return phase === 'recover' ? def.recover : def.duration;
    default: return phase === 'recover' ? def.recover : def.windup;
  }
}
