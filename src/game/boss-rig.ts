import Phaser from 'phaser';
import { INK, make, PARTS } from './textures';

/** Un morceau tourne autour de `at` (dans le dessin complet) et suit son parent. */
interface Joint { at: readonly [number, number]; on?: string }
interface Arm { id: string; up: number; down: number; rest?: number }
interface Puppet {
  joints: Record<string, Joint>;
  arms: readonly [Arm, Arm]; head: string; body: string; feet: string[]; crown: string;
  /** Ce qui flotte : feuilles, queue, écharpe. `amp` en degrés. */
  soft: { id: string; amp: number; beat: number }[];
  /** Jusqu'où les pupilles suivent le héros, en pixels. */
  gaze: number;
}

const face = (head: string, at: readonly [number, number], ...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { at, on: head }]));
const BERNARD: Puppet = {
  joints: {
    maison: { at: [112, 160] }, patte0: { at: [118, 168] }, patte1: { at: [146, 168] }, patte2: { at: [176, 168] },
    corps: { at: [158, 182] }, pinceD: { at: [196, 142], on: 'corps' }, pinceG: { at: [134, 160], on: 'corps' }, yeux: { at: [172, 116], on: 'corps' },
    ...face('yeux', [174, 76], 'pupilles', 'paupieres', 'clos', 'aie'), bob: { at: [174, 64], on: 'yeux' }, moustache: { at: [189, 126], on: 'corps' }, bouche: { at: [189, 138], on: 'corps' }, cri: { at: [189, 132], on: 'corps' },
  },
  arms: [{ id: 'pinceG', up: -30, down: 34 }, { id: 'pinceD', up: -26, down: 66, rest: 12 }], head: 'yeux', body: 'corps', feet: ['patte0', 'patte1', 'patte2'], crown: 'bob',
  soft: [{ id: 'maison', amp: 5, beat: 0.5 }, { id: 'moustache', amp: 9, beat: 2 }], gaze: 4,
};
const MAURICE: Puppet = {
  joints: {
    queue: { at: [84, 200] }, pied1: { at: [100, 228] }, pied2: { at: [172, 228] }, corps: { at: [138, 230] },
    brasD: { at: [196, 140], on: 'corps' }, brasG: { at: [82, 126], on: 'corps' }, sifflet: { at: [104, 126], on: 'corps' }, tete: { at: [142, 112], on: 'corps' },
    ...face('tete', [154, 56], 'yeux', 'pupilles', 'clos', 'aie', 'sourcils'), moustache: { at: [154, 90], on: 'tete' }, cri: { at: [154, 108], on: 'tete' }, casquette: { at: [142, 32], on: 'tete' },
  },
  arms: [{ id: 'brasG', up: 128, down: -22 }, { id: 'brasD', up: -104, down: 30 }], head: 'tete', body: 'corps', feet: ['pied1', 'pied2'], crown: 'casquette',
  soft: [{ id: 'queue', amp: 13, beat: 1.4 }, { id: 'sifflet', amp: 16, beat: 1.1 }, { id: 'moustache', amp: 5, beat: 2.2 }], gaze: 3,
};
const PUPPETS: Record<string, Puppet> = {
  rhubarbe: {
    joints: {
      robe: { at: [100, 222] }, f1: { at: [66, 76], on: 'tete' }, f2: { at: [134, 76], on: 'tete' }, f3: { at: [80, 66], on: 'tete' }, f4: { at: [120, 66], on: 'tete' },
      brasG: { at: [70, 118], on: 'robe' }, brasD: { at: [130, 118], on: 'robe' }, tete: { at: [100, 108], on: 'robe' },
      ...face('tete', [100, 78], 'yeux', 'clos', 'aie'), bouche: { at: [100, 96], on: 'tete' }, cri: { at: [100, 92], on: 'tete' }, couronne: { at: [100, 54], on: 'tete' },
    },
    arms: [{ id: 'brasG', up: 98, down: -26 }, { id: 'brasD', up: -98, down: 26 }], head: 'tete', body: 'robe', feet: [], crown: 'couronne',
    soft: [{ id: 'f1', amp: 9, beat: 1.3 }, { id: 'f2', amp: 9, beat: 1.5 }, { id: 'f3', amp: 7, beat: 1.7 }, { id: 'f4', amp: 7, beat: 1.9 }], gaze: 2.4,
  },
  taupin: {
    joints: {
      pied1: { at: [66, 190] }, pied2: { at: [124, 190] }, corps: { at: [95, 194] }, museau: { at: [95, 104], on: 'corps' },
      ...face('museau', [95, 68], 'yeux', 'pupilles', 'clos', 'aie', 'sourcils'), cri: { at: [95, 110], on: 'museau' }, casque: { at: [95, 46], on: 'museau' },
      mainG: { at: [41, 108], on: 'corps' }, mainD: { at: [149, 108], on: 'corps' }, pelle: { at: [161, 142], on: 'mainD' },
    },
    arms: [{ id: 'mainG', up: 142, down: -34 }, { id: 'mainD', up: -142, down: 34 }], head: 'museau', body: 'corps', feet: ['pied1', 'pied2'], crown: 'casque',
    soft: [{ id: 'pelle', amp: 5, beat: 1 }], gaze: 4,
  },
  atchoum: {
    joints: {
      pied1: { at: [78, 218] }, pied2: { at: [146, 218] }, corps: { at: [112, 218] }, brasG: { at: [42, 106], on: 'corps' }, brasD: { at: [182, 106], on: 'corps' }, tete: { at: [112, 124], on: 'corps' },
      ...face('tete', [112, 76], 'yeux', 'pupilles', 'clos', 'aie', 'paupieres'), bouche: { at: [112, 110], on: 'tete' }, cri: { at: [112, 104], on: 'tete' }, thermo: { at: [120, 111], on: 'tete' }, nez: { at: [112, 92], on: 'tete' },
      echarpe: { at: [112, 130], on: 'corps' }, couronne: { at: [112, 38], on: 'tete' },
    },
    arms: [{ id: 'brasG', up: 138, down: -18 }, { id: 'brasD', up: -138, down: 18 }], head: 'tete', body: 'corps', feet: ['pied1', 'pied2'], crown: 'couronne',
    soft: [{ id: 'echarpe', amp: 4, beat: 1.2 }, { id: 'thermo', amp: 9, beat: 2.3 }], gaze: 4,
  },
  odile: {
    joints: {
      jambeG: { at: [84, 170], on: 'corps' }, jambeD: { at: [108, 178] }, corps: { at: [102, 176] }, aileD: { at: [118, 138], on: 'corps' }, aileG: { at: [92, 138], on: 'corps' }, queue: { at: [64, 150], on: 'corps' },
      cou: { at: [122, 128], on: 'corps' }, tete: { at: [128, 58], on: 'cou' }, bec: { at: [154, 48], on: 'tete' }, cri: { at: [154, 50], on: 'tete' }, masque: { at: [160, 41], on: 'tete' },
      ...face('tete', [141, 40], 'yeux', 'pupilles', 'clos', 'aie', 'paupieres'), couronne: { at: [124, 28], on: 'tete' },
    },
    arms: [{ id: 'aileG', up: 34, down: -46, rest: -26 }, { id: 'aileD', up: -32, down: 44, rest: 24 }], head: 'cou', body: 'corps', feet: ['jambeD'], crown: 'couronne',
    soft: [{ id: 'queue', amp: 10, beat: 1.6 }, { id: 'tete', amp: 5, beat: 1.1 }], gaze: 3,
  },
  bernard: BERNARD, bernard2: BERNARD, bernard3: BERNARD, maurice: MAURICE, maurice1: MAURICE, maurice2: MAURICE,
};

/** Ce que chaque boss perd en changeant de phase. */
export const LOSSES: Record<string, readonly (readonly [number, string])[]> = {
  rhubarbe: [[1, 'f1'], [2, 'f4']], taupin: [[1, 'sourcils'], [2, 'pelle']], atchoum: [[1, 'thermo'], [2, 'echarpe']], odile: [[1, 'couronne'], [2, 'queue']],
};

/** Signe de colère, au-dessus de la tête. */
export function makeBossFx(scene: Phaser.Scene): void {
  make(scene, 'colere', 56, 56, (c) => { c.translate(28, 28); for (const [w, color] of [[13, INK], [6.5, '#e8407c']] as const) { c.lineWidth = w; c.strokeStyle = color; for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * Math.PI) / 2); c.beginPath(); c.moveTo(6, -19); c.quadraticCurveTo(6, -6, 19, -6); c.stroke(); c.restore(); } } });
}

export interface BossActs {
  kind: string; act: string | null; state: string;
  /** Avancée de l'annonce, de 0 à 1. */
  k: number;
  moving: boolean; look: { x: number; y: number }; hurt: boolean; stunned: boolean; roaring: boolean; tired: boolean; laughing: boolean; phase: number;
  /** Vitesse à l'écran, dans le sens du regard. */
  speed: number;
  /** Entrée en scène, de 0 à 1. */
  intro: number | null;
  /** Défaite, de 0 à 1. */
  end: number | null;
  tint: number | null; solid: boolean; clock: number; dt: number;
}

/** Ne dessine que la partie peinte de l'image : le vide autour coûte aussi cher que le reste. */
function trim(img: Phaser.GameObjects.Image): void {
  const canvas = img.texture.getSourceImage() as HTMLCanvasElement, { width: w, height: h } = canvas, data = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  let left = w, top = h, right = 0, bottom = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]! > 0) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  if (right > left) img.setCrop(left, top, right - left + 1, bottom - top + 1);
}

type Eyes = 'yeux' | 'clos' | 'aie';
interface Goal { aL: number; aR: number; head: number; hy: number; tall: number; body: number; brow: number; cy: number; cr: number; nose: number; leg: number }
const REST: Goal = { aL: 0, aR: 0, head: 0, hy: 0, tall: 0, body: 0, brow: 0, cy: 0, cr: 0, nose: 1, leg: 0 };
interface Placed { x: number; y: number; a: number; sx: number; sy: number }

/** Boss en pantin : ses morceaux suivent l'image d'origine, qui garde la place, l'écrasement et l'inclinaison. Purement visuel. */
export class BossRig {
  private readonly built = new Map<string, { root: Phaser.GameObjects.Container; parts: Map<string, Phaser.GameObjects.Image> }>();
  private shown: string | null = null;
  private now: Goal = { ...REST };
  private last: string | null = null;
  private wound = false;
  /** Temps depuis que le coup est parti. */
  private since = 9;
  private wag = 0;
  private wagSpeed = 0;
  private act = { n: 0, t: 0, wait: 3 };

  constructor(private readonly scene: Phaser.Scene) {}

  static knows(key: string): boolean { return key in PUPPETS && PARTS.has(key); }

  reset(): void { this.hide(); this.now = { ...REST }; this.last = null; this.since = 9; this.wag = this.wagSpeed = 0; this.act = { n: 0, t: 0, wait: 3 }; }

  hide(): void { if (this.shown) this.built.get(this.shown)!.root.setVisible(false); this.shown = null; }

  private build(key: string) {
    let b = this.built.get(key);
    if (!b) {
      const { joints } = PUPPETS[key]!, parts = new Map<string, Phaser.GameObjects.Image>(), size = this.scene.textures.get(key).getSourceImage();
      for (const id of PARTS.get(key)!) parts.set(id, this.scene.add.image(0, 0, `${key}#${id}`).setOrigin(joints[id]!.at[0] / size.width, joints[id]!.at[1] / size.height));
      for (const img of parts.values()) trim(img);
      this.built.set(key, (b = { root: this.scene.add.container(0, 0, [...parts.values()]), parts }));
    }
    if (this.shown !== key) { this.hide(); b.root.setVisible(true); this.shown = key; }
    return b;
  }

  /** Les gestes voulus, selon ce que fait le boss. Bras : 1 en l'air, -1 en bas et ramenés devant. */
  private aim(s: BossActs): { g: Goal; eyes: Eyes; open: boolean; rate: number } {
    const g: Goal = { ...REST }, c = s.clock, k = s.k, up = 1 - (1 - k) ** 2, breath = Math.sin(c * (s.tired ? 5 : 2.4));
    let eyes: Eyes = c % 3.4 < 0.13 ? 'clos' : 'yeux', open = false, rate = 11;
    Object.assign(g, { aL: 0.06 + breath * 0.07, aR: 0.06 - breath * 0.07, head: Math.sin(c * 1.5) * 3.5, tall: breath * 0.022, hy: breath * 1.6, brow: s.phase * 1.5 });
    if (s.moving) { const w = c * 8; g.aL = Math.sin(w) * 0.26 + 0.06; g.aR = -Math.sin(w) * 0.26 + 0.06; g.head = Math.sin(w) * 6 + 4; g.body = Math.sin(w) * 4; g.tall = Math.abs(Math.cos(w)) * 0.05 - 0.02; }
    if (s.intro !== null) return this.enter(s, g);
    if (s.end !== null) return this.fall(s, g);
    if (s.state === 'sleep') return { g: { ...REST, aL: -0.35, aR: -0.35, head: 11 + breath * 2, hy: 5, tall: -0.05 + Math.sin(c * 1.7) * 0.035, cr: 9 }, eyes: 'clos', open: false, rate: 6 };
    if (s.roaring) return { g: { ...g, aL: 0.95 + Math.sin(c * 31) * 0.08, aR: 0.95 + Math.cos(c * 29) * 0.08, head: -12 + Math.sin(c * 46) * 5, hy: -5, tall: 0.11, cy: -10 - Math.abs(Math.sin(c * 15)) * 9, cr: Math.sin(c * 21) * 12, brow: 5, nose: 1.15 }, eyes: 'yeux', open: true, rate: 24 };
    if (s.stunned) return { g: { ...g, aL: -0.55 + Math.sin(c * 7) * 0.1, aR: -0.55 - Math.sin(c * 7) * 0.1, head: Math.sin(c * 6.5) * 17, hy: 6, tall: -0.07, body: Math.sin(c * 6.5 + 1) * 6, cr: 27, cy: -3 }, eyes: 'aie', open: Math.sin(c * 3) > 0, rate: 12 };
    if (s.laughing) return { g: { ...g, aL: 0.55 + Math.sin(c * 11) * 0.35, aR: 0.55 - Math.sin(c * 11) * 0.35, head: -9 + Math.sin(c * 22) * 4, tall: Math.sin(c * 22) * 0.06, cy: -Math.abs(Math.sin(c * 11)) * 9 }, eyes: 'clos', open: true, rate: 18 };
    const held = s.state === 'windup' ? s.act : s.state === 'active' ? s.act : null, shake = k > 0.65 ? Math.sin(c * 58) * 0.06 : 0;
    if (s.state === 'windup' && held) {
      rate = 13; g.brow = 4; eyes = 'yeux';
      switch (held) {
        case 'slam': Object.assign(g, { aL: up + shake, aR: up - shake, head: -13 * up, tall: 0.1 * up, hy: -4 * up }); break;
        case 'fan': case 'boomerang': Object.assign(g, { aR: 0.95 * up + shake, aL: -0.4 * up, body: -9 * up, head: -9 * up, tall: 0.04 * up }); break;
        case 'charge': case 'skate': case 'ricochet': Object.assign(g, { aL: -0.7 * up, aR: -0.7 * up, head: 15 * up, tall: -0.11 * up + shake * 0.3, body: -7 * up, leg: Math.sin(c * 32) * k }); break;
        case 'sneeze': Object.assign(g, { aL: 0.25 * up, aR: 0.25 * up, head: -24 * up + shake * 40, hy: -9 * up, nose: 1 + 0.95 * k + Math.sin(c * 34) * 0.12 * k, tall: 0.12 * up, cy: -5 * k, cr: -10 * k }); eyes = 'clos'; open = k > 0.35; break;
        case 'burrow': case 'shelter': Object.assign(g, { aL: Math.sin(c * 24) * 0.55 - 0.1, aR: -Math.sin(c * 24) * 0.55 - 0.1, head: 13 + Math.sin(c * 24) * 5, tall: -0.08 * up }); break;
        case 'summon': Object.assign(g, { aL: 0.85 * up, aR: 0.85 * up + Math.sin(c * 26) * 0.18, head: -15 * up, hy: -4, tall: 0.06 * up }); open = Math.sin(c * 17) > -0.4; break;
        case 'spin': Object.assign(g, { aL: 0.75 * up, aR: 0.75 * up, head: -7 * up, tall: -0.12 * k, body: Math.sin(c * 9) * 5 }); break;
        case 'statue': Object.assign(g, { aL: 0.4 + 0.25 * Math.sin(c * 9), aR: 0.4 - 0.25 * Math.sin(c * 9), head: Math.sin(c * 9) * 8 }); break;
        default: Object.assign(g, { aL: 0.72 * up + Math.sin(c * 13) * 0.24, aR: 0.72 * up - Math.sin(c * 13) * 0.24, head: -10 * up + Math.sin(c * 13) * 5, hy: -3 * up, tall: 0.07 * up }); open = k > 0.7;
      }
      return { g, eyes, open, rate };
    }
    if (held) {
      rate = 18; eyes = 'yeux'; g.brow = 5;
      if (held === 'spin') { Object.assign(g, { aL: 0.9, aR: 0.9, head: -9, tall: 0.05 }); eyes = 'clos'; }
      else if (held === 'spotlight' || held === 'statue') { Object.assign(g, { aL: 0.95, aR: held === 'statue' ? 0.95 : 0.2, head: -11, leg: 0.6, tall: 0.05 }); eyes = 'clos'; }
      else if (held === 'whirl') Object.assign(g, { aL: Math.sin(c * 15), aR: Math.cos(c * 15), head: Math.sin(c * 15) * 7 });
      else { Object.assign(g, { aL: -0.85, aR: -0.85 + Math.sin(c * 20) * 0.15, head: 17, body: 5, leg: Math.sin(c * 26) }); open = true; }
      return { g, eyes, open, rate };
    }
    // Le coup vient de partir : tout le corps suit.
    if (this.since < 0.34 && this.last) {
      rate = 38; g.brow = 5;
      switch (this.last) {
        case 'fan': case 'boomerang': Object.assign(g, { aR: -1, aL: 0.4, body: 11, head: 12 }); open = true; break;
        case 'sneeze': Object.assign(g, { aL: -0.8, aR: -0.8, head: 30, hy: 9, nose: 0.75, tall: -0.18, cy: -34, cr: 40 }); eyes = 'aie'; open = true; break;
        case 'summon': Object.assign(g, { aL: 0.95, aR: 0.95, head: -8, tall: 0.1 }); open = true; break;
        default: Object.assign(g, { aL: -1, aR: -1, head: 18, hy: 7, tall: -0.13, cy: -13 }); open = true;
      }
      return { g, eyes, open, rate };
    }
    if (this.act.t > 0) return this.antic(s, g);
    if (s.hurt) { g.head -= 13; g.body -= 5; g.cy = -7; eyes = 'aie'; rate = 30; }
    return { g, eyes, open, rate };
  }

  /** Entre deux attaques, chacun ses manies. */
  private antic(s: BossActs, g: Goal): { g: Goal; eyes: Eyes; open: boolean; rate: number } {
    const c = s.clock, k = 1 - this.act.t / 1.1, bell = Math.sin(k * Math.PI);
    let eyes: Eyes = 'yeux', open = false;
    if (this.act.n === 0) {
      // Il se moque : épaules qui sautent, bouche ouverte.
      Object.assign(g, { aL: 0.35 * bell, aR: 0.35 * bell, head: -10 * bell + Math.sin(c * 24) * 4 * bell, tall: Math.sin(c * 24) * 0.05 * bell }); eyes = 'clos'; open = true;
    } else if (this.act.n === 1) { Object.assign(g, { aR: 0.95 * bell + Math.sin(c * 21) * 0.13 * bell, head: 8 * bell, body: 4 * bell, brow: 6 }); open = Math.sin(c * 15) > 0; }
    else switch (s.kind) {
      case 'rhubarbe': case 'taupin': Object.assign(g, { aR: 0.86 * bell, cy: -26 * Math.abs(Math.sin(k * Math.PI * 2)), cr: k * 360, head: -5 * bell }); break;
      case 'atchoum': Object.assign(g, { head: -20 * bell + (k > 0.75 ? 16 : 0), nose: 1 + 0.55 * bell + Math.sin(c * 40) * 0.1 * bell, aR: 0.3 * bell }); eyes = 'clos'; open = bell > 0.6; break;
      case 'odile': Object.assign(g, { aL: 0.9 * bell, aR: -0.7 * bell, head: -14 * bell, leg: 0.9 * bell, body: -7 * bell }); eyes = 'clos'; break;
      case 'bernard': Object.assign(g, { aL: 0.6 * bell + Math.sin(c * 30) * 0.12, aR: 0.5 * bell - Math.sin(c * 30) * 0.16, cy: -12 * bell }); break;
      default: Object.assign(g, { aL: 0.9 * bell, aR: 0.9 * bell + Math.sin(c * 14) * 0.1, tall: 0.07 * bell, head: 7 * Math.sin(c * 7) }); eyes = k > 0.5 ? 'clos' : 'yeux';
    }
    return { g, eyes, open, rate: 16 };
  }

  /** Entrée en scène : il s'éveille, se dresse, puis fait son numéro. */
  private enter(s: BossActs, g: Goal): { g: Goal; eyes: Eyes; open: boolean; rate: number } {
    const u = s.intro!, c = s.clock;
    if (u < 0.22) return { g: { ...REST, aL: -0.4, aR: -0.4, head: 12, hy: 5, tall: -0.06 + Math.sin(c * 40) * 0.012 }, eyes: u > 0.12 ? 'yeux' : 'clos', open: false, rate: 14 };
    if (s.kind === 'atchoum') {
      if (u < 0.6) { const k = (u - 0.22) / 0.38; return { g: { ...g, aL: 0.4 * k, aR: 0.4 * k, head: -27 * k + Math.sin(c * 38) * 3 * k, hy: -9 * k, nose: 1 + 1.1 * k + Math.sin(c * 34) * 0.14 * k, tall: 0.13 * k }, eyes: 'clos', open: k > 0.25, rate: 20 }; }
      if (u < 0.76) return { g: { ...g, aL: -0.9, aR: -0.9, head: 30, hy: 9, nose: 0.7, tall: -0.2, cy: -130 * Math.sin(((u - 0.6) / 0.16) * Math.PI), cr: ((u - 0.6) / 0.16) * 360 }, eyes: 'aie', open: true, rate: 44 };
    }
    if (u < 0.5) { const k = (u - 0.22) / 0.28; return { g: { ...g, aL: 0.3 * k, aR: 0.3 * k, head: -8 + Math.sin(c * 8) * 7, tall: 0.07 * k, cy: -46 * Math.sin(k * Math.PI), cr: k * 360 }, eyes: 'yeux', open: false, rate: 26 }; }
    if (s.kind === 'odile') return { g: { ...g, aL: 0.95, aR: u > 0.8 ? 0.95 : 0.3, head: -15, leg: 1, body: -6 + Math.sin(c * 5) * 3 }, eyes: u > 0.75 ? 'yeux' : 'clos', open: u > 0.82, rate: 18 };
    if (s.kind === 'maurice') return { g: { ...g, aL: 0.95 + Math.sin(c * 9) * 0.08, aR: 0.95 - Math.sin(c * 9) * 0.08, head: Math.sin(c * 6) * 9, tall: 0.08, brow: 4 }, eyes: 'yeux', open: Math.sin(c * 12) > 0.2, rate: 18 };
    return { g: { ...g, aL: 0.95 + Math.sin(c * 31) * 0.08, aR: 0.95 + Math.cos(c * 29) * 0.08, head: -12 + Math.sin(c * 44) * 4, hy: -5, tall: 0.12, cy: -9 * Math.abs(Math.sin(c * 14)), brow: 6 }, eyes: 'yeux', open: true, rate: 22 };
  }

  /** Défaite : il encaisse, chancelle, puis chacun s'en va à sa manière. */
  private fall(s: BossActs, g: Goal): { g: Goal; eyes: Eyes; open: boolean; rate: number } {
    const u = s.end!, c = s.clock, w = Math.sin(c * 8);
    if (u < 0.14) return { g: { ...g, aL: 0.8, aR: 0.8, head: -22, hy: -4, tall: 0.1, cy: -24, cr: 25 }, eyes: 'aie', open: true, rate: 40 };
    if (u < 0.42) return { g: { ...g, aL: -0.3 + w * 0.35, aR: -0.3 - w * 0.35, head: w * 21, hy: 4, tall: -0.05, body: Math.sin(c * 8 + 1) * 10, cr: 24 + w * 14 }, eyes: 'aie', open: Math.sin(c * 5) > 0, rate: 16 };
    switch (s.kind) {
      case 'rhubarbe': return { g: { ...g, aL: -0.9, aR: -0.9, head: 32, hy: 14, tall: -0.12, cr: 48, cy: 4 }, eyes: 'clos', open: false, rate: 5 };
      case 'taupin': return { g: { ...g, aL: 0.8 + Math.sin(c * 14) * 0.25, aR: 0.2, head: -4 }, eyes: 'clos', open: false, rate: 10 };
      case 'atchoum': return u < 0.64 ? { g: { ...g, aL: 0.4, aR: 0.4, head: -28 + Math.sin(c * 40) * 3, hy: -9, nose: 2.1 + Math.sin(c * 36) * 0.2, tall: 0.15 }, eyes: 'clos', open: true, rate: 12 } : { g: { ...g, aL: 0.9, aR: 0.9, head: 24, nose: 0.7, cy: -20 }, eyes: 'aie', open: true, rate: 40 };
      case 'odile': return { g: { ...g, aL: 0.9, aR: -0.9, head: -24, leg: 1, tall: -0.05 }, eyes: 'clos', open: u < 0.7, rate: 7 };
      case 'bernard': return { g: { ...g, aL: Math.sin(c * 22) * 0.9, aR: 0.6 + Math.sin(c * 24) * 0.4, head: -8, cy: -8 * Math.abs(Math.sin(c * 16)), leg: 1 }, eyes: 'yeux', open: true, rate: 24 };
      default: return { g: { ...g, aL: 0.9 + Math.sin(c * 26) * 0.2, aR: 0.9 - Math.sin(c * 26) * 0.2, head: Math.sin(c * 30) * 7, leg: 1 }, eyes: 'aie', open: true, rate: 20 };
    }
  }

  /** `body` : l'image d'origine, déjà placée. */
  pose(body: Phaser.GameObjects.Image, key: string, s: BossActs): void {
    const { root, parts } = this.build(key), p = PUPPETS[key]!, { dt } = s, winding = s.state === 'windup';
    if (winding) { this.last = s.act; this.wound = true; } else if (this.wound) { this.wound = false; this.since = 0; }
    this.since += dt;
    const free = !winding && s.state !== 'active' && s.state !== 'sleep' && !s.stunned && !s.roaring && s.intro === null && s.end === null;
    if (this.act.t > 0) this.act.t = free ? Math.max(0, this.act.t - dt) : 0;
    else if (free && (this.act.wait -= dt) <= 0) this.act = { n: Math.floor(Math.random() * 4), t: 1.1, wait: 1.6 + Math.random() * 2.4 };
    const { g, eyes, open, rate } = this.aim(s), k = 1 - Math.exp(-rate * dt), n = this.now;
    for (const id of Object.keys(REST) as (keyof Goal)[]) n[id] += (g[id] - n[id]) * k;
    if (g.cr < 40 && n.cr > 300) n.cr -= 360;
    // Ce qui flotte part à la traîne de la marche et des coups de tête.
    if (dt > 0) { const f = Math.min(dt, 0.033); this.wagSpeed += ((-Math.max(-1, Math.min(1, s.speed / 160)) - n.head * 0.03 - this.wag) * 130 - this.wagSpeed * 9) * f; this.wag += this.wagSpeed * f; }

    const turn = new Map<string, Partial<Placed>>(), arm = (a: Arm, v: number) => turn.set(a.id, { a: (a.rest ?? 0) + (v > 0 ? a.up * v : -a.down * v) });
    arm(p.arms[0], n.aL); arm(p.arms[1], n.aR);
    turn.set(p.body, { a: n.body, sx: 1 - n.tall * 0.7, sy: 1 + n.tall });
    turn.set(p.head, { a: n.head, y: n.hy });
    turn.set(p.crown, { a: n.cr, y: n.cy });
    for (const f of p.soft) turn.set(f.id, { a: (turn.get(f.id)?.a ?? 0) + this.wag * f.amp + Math.sin(s.clock * f.beat * 2 + f.amp) * f.amp * 0.4 });
    p.feet.forEach((id, i) => { const w = s.clock * 12 + (i * Math.PI * 2) / Math.max(2, p.feet.length), live = s.moving ? 1 : Math.min(1, Math.abs(n.leg)); turn.set(id, { x: Math.cos(w) * 7 * live * (s.kind === 'odile' ? 0 : 1), y: -Math.max(0, Math.sin(w)) * 11 * live, a: s.kind === 'odile' ? n.leg * 4 : Math.cos(w) * 7 * live }); });
    if (s.kind === 'odile') turn.set('jambeG', { a: n.leg * 38 + (s.moving ? Math.sin(s.clock * 5) * 14 : Math.sin(s.clock * 2) * 3) });
    turn.set('nez', { sx: n.nose, sy: n.nose });
    turn.set('sourcils', { y: n.brow, a: 0 });
    const gx = s.look.x * p.gaze, gy = s.look.y * p.gaze * 0.8;
    turn.set(parts.has('pupilles') ? 'pupilles' : 'yeux', { x: gx, y: gy });
    if (parts.has('paupieres')) turn.set('paupieres', { y: n.brow * 0.7 - (s.roaring ? 4 : 0) });
    turn.set('cri', { sy: 0.85 + Math.sin(s.clock * 27) * 0.16 });

    const at = new Map<string, Placed>(), ox = body.width * 0.5, oy = body.height * 0.92;
    const place = (id: string): Placed => {
      const seen = at.get(id);
      if (seen) return seen;
      const j = p.joints[id]!, t = turn.get(id) ?? {}, up = j.on ? place(j.on) : null;
      let x = j.at[0] + (t.x ?? 0), y = j.at[1] + (t.y ?? 0), a = t.a ?? 0, sx = t.sx ?? 1, sy = t.sy ?? 1;
      if (up) {
        const q = p.joints[j.on!]!.at, dx = (x - q[0]) * up.sx, dy = (y - q[1]) * up.sy, r = Phaser.Math.DegToRad(up.a);
        x = up.x + dx * Math.cos(r) - dy * Math.sin(r); y = up.y + dx * Math.sin(r) + dy * Math.cos(r); a += up.a; sx *= up.sx; sy *= up.sy;
      }
      const out = { x, y, a, sx, sy };
      at.set(id, out);
      return out;
    };
    for (const [id, img] of parts) {
      const q = place(id);
      img.setPosition(q.x - ox, q.y - oy).setAngle(q.a).setScale(q.sx, q.sy);
      if (s.tint === null) img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY); else img.setTint(s.tint).setTintMode(s.solid ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY);
    }
    // Ce qu'il a perdu en route ne revient pas.
    for (const [phase, id] of LOSSES[s.kind] ?? []) parts.get(id)?.setVisible(s.phase < phase);
    // Un seul visage à la fois.
    const show = (id: string, on: boolean) => parts.get(id)?.setVisible(on);
    show('yeux', eyes === 'yeux' || s.kind === 'bernard' || s.kind === 'taupin'); show('pupilles', eyes === 'yeux'); show('paupieres', eyes === 'yeux'); show('clos', eyes === 'clos'); show('aie', eyes === 'aie');
    show('cri', open); show('bouche', !open); show('bec', !open);
    root.setPosition(body.x, body.y).setAngle(body.angle).setScale(body.scaleX * (body.flipX ? -1 : 1), body.scaleY).setDepth(body.depth).setAlpha(body.alpha);
  }
}
