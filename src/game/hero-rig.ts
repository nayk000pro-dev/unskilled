import Phaser from 'phaser';
import type { Move } from './hero-moves';
import { type Look, OUTFITS } from './outfit-art';
import { blob, hood, INK, make } from './textures';

type C = CanvasRenderingContext2D;

const fill = (c: C, color: string) => { c.closePath(); c.fillStyle = color; c.fill(); c.stroke(); };
const cap = (c: C) => { c.beginPath(); c.arc(30, 24, 20, Math.PI, 0); c.quadraticCurveTo(30, 12, 10, 24); fill(c, '#7c5cc4'); };
const scarf = (c: C) => { c.beginPath(); c.moveTo(14, 39); c.quadraticCurveTo(30, 48, 46, 39); c.lineTo(45, 46); c.quadraticCurveTo(30, 54, 15, 46); fill(c, '#fff3d6'); };
const beret = (c: C) => { c.beginPath(); c.moveTo(11, 21); c.quadraticCurveTo(4, 9, 22, 5); c.quadraticCurveTo(44, 1, 55, 13); c.quadraticCurveTo(55, 22, 46, 21); c.quadraticCurveTo(28, 14, 11, 21); fill(c, '#2b2f77'); blob(c, 34, 6, 3, 3, '#c9b6ff'); };

/** Les héros, en morceaux. Tout est dessiné dans le même cadre de 60 × 72, pieds à y = 66. */
const LOOKS: Record<string, Look> = {
  ...Object.fromEntries(Object.entries(OUTFITS).map(([id, l]) => [`tenue_${id}`, l])),
  hero: {
    boot: '#5a3b2e', sleeve: 0x2f8fb8, skin: 0xf6c9a0, hem: 8,
    body: (c) => { blob(c, 30, 48, 17, 16, '#2f8fb8'); c.fillStyle = '#f2c14e'; c.fillRect(15, 50, 30, 6); c.fillStyle = INK; c.fillRect(27, 51, 6, 4); },
    head: (c) => { blob(c, 30, 25, 19, 18, '#f6c9a0'); cap(c); },
    back: (c) => { blob(c, 30, 25, 19, 18, '#8a5a3c'); c.lineWidth = 2; for (const x of [21, 30, 39]) { c.beginPath(); c.moveTo(x, 32); c.lineTo(x + (x - 30) * 0.1, 40); c.stroke(); } c.lineWidth = 4; c.beginPath(); c.arc(30, 24, 20, Math.PI, 0); c.quadraticCurveTo(30, 34, 10, 24); fill(c, '#7c5cc4'); },
  },
  hero_tisse_vent: {
    boot: '#6b4a34', sleeve: 0x3f9d7a, skin: 0xd9a47c, hem: 7,
    body: (c) => { c.beginPath(); c.moveTo(18, 40); c.lineTo(42, 40); c.lineTo(45, 60); c.quadraticCurveTo(30, 66, 15, 60); fill(c, '#3f9d7a'); c.lineWidth = 3; c.beginPath(); c.moveTo(20, 44); c.lineTo(41, 57); c.strokeStyle = '#8a5a34'; c.stroke(); },
    head: (c) => { blob(c, 30, 26, 17, 17, '#d9a47c'); c.beginPath(); c.moveTo(11, 30); c.quadraticCurveTo(8, 6, 32, 3); c.quadraticCurveTo(53, 8, 49, 30); c.quadraticCurveTo(44, 16, 30, 16); c.quadraticCurveTo(16, 16, 11, 30); fill(c, '#2f7f68'); scarf(c); },
    back: (c) => { c.beginPath(); c.moveTo(11, 34); c.quadraticCurveTo(7, 6, 30, 3); c.quadraticCurveTo(53, 6, 49, 34); c.quadraticCurveTo(30, 50, 11, 34); fill(c, '#2f7f68'); c.lineWidth = 2.5; c.beginPath(); c.moveTo(30, 8); c.quadraticCurveTo(33, 24, 30, 40); c.stroke(); c.lineWidth = 4; scarf(c); },
  },
  hero_encriere: {
    boot: '#3d3052', sleeve: 0x3d4194, skin: 0xf3cfae, hem: 5,
    body: (c) => { c.beginPath(); c.moveTo(20, 40); c.lineTo(40, 40); c.quadraticCurveTo(46, 52, 48, 63); c.quadraticCurveTo(30, 68, 12, 63); c.quadraticCurveTo(14, 52, 20, 40); fill(c, '#3d4194'); c.beginPath(); c.moveTo(19, 40); c.lineTo(41, 40); c.lineTo(30, 51); fill(c, '#c9b6ff'); },
    head: (c) => { blob(c, 30, 27, 17, 16, '#f3cfae'); c.beginPath(); c.moveTo(13, 22); c.quadraticCurveTo(8, 34, 13, 41); c.quadraticCurveTo(19, 36, 18, 22); fill(c, '#c9b6ff'); beret(c); },
    back: (c) => { c.beginPath(); c.moveTo(12, 20); c.quadraticCurveTo(6, 42, 17, 47); c.quadraticCurveTo(30, 53, 43, 47); c.quadraticCurveTo(54, 42, 48, 20); fill(c, '#c9b6ff'); c.lineWidth = 2; for (const x of [22, 30, 38]) { c.beginPath(); c.moveTo(x, 26); c.quadraticCurveTo(x + (x - 30) * 0.3, 36, x, 45); c.stroke(); } c.lineWidth = 4; beret(c); },
  },
  hero_faucheuse: {
    boot: '#2b1d3a', sleeve: 0x5b3c96, skin: 0xf8e4ee, hem: 5,
    body: (c) => { c.beginPath(); c.moveTo(20, 38); c.lineTo(40, 38); c.quadraticCurveTo(47, 52, 51, 63); c.lineTo(44, 60); c.lineTo(39, 66); c.lineTo(34, 61); c.lineTo(29, 66); c.lineTo(22, 61); c.lineTo(16, 65); c.lineTo(9, 62); c.quadraticCurveTo(13, 52, 20, 38); fill(c, '#5b3c96'); c.save(); c.strokeStyle = '#d7c2ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 48); c.lineTo(30, 58); c.stroke(); c.restore(); c.lineWidth = 2; blob(c, 30, 45, 5, 4.6, '#ffffff'); c.fillStyle = INK; for (const x of [28, 32]) { c.beginPath(); c.arc(x, 45, 1.3, 0, 7); c.fill(); } },
    head: (c) => { blob(c, 30, 27, 16, 15, '#f8e4ee'); hood(c); },
    back: (c) => { c.beginPath(); c.moveTo(10, 36); c.quadraticCurveTo(5, 10, 24, 5); c.quadraticCurveTo(33, 1, 47, 2); c.quadraticCurveTo(42, 7, 45, 11); c.quadraticCurveTo(56, 22, 49, 38); c.quadraticCurveTo(30, 50, 10, 36); fill(c, '#41296f'); c.lineWidth = 2; c.beginPath(); c.moveTo(31, 10); c.quadraticCurveTo(34, 26, 30, 42); c.stroke(); },
  },
};

type Face = 'calme' | 'clin' | 'effort' | 'aie' | 'joie' | 'ko' | 'las' | 'boit' | 'cri';

export const HEAD_MARGIN = 14;
export function makeHeroParts(scene: Phaser.Scene): void {
  for (const [key, l] of Object.entries(LOOKS)) {
    make(scene, `${key}_corps`, 60, 72, l.body);
    // Têtes avec une marge tout autour : les coiffes des tenues dépassent du cadre.
    const roomy = (draw: (c: C) => void) => (c: C) => { c.translate(HEAD_MARGIN, HEAD_MARGIN); if (!key.startsWith('tenue_')) { c.beginPath(); c.rect(0, 0, 60, 72); c.clip(); } draw(c); };
    make(scene, `${key}_tete`, 60 + HEAD_MARGIN * 2, 72 + HEAD_MARGIN, roomy(l.head));
    make(scene, `${key}_dos`, 60 + HEAD_MARGIN * 2, 72 + HEAD_MARGIN, roomy(l.back));
    make(scene, `${key}_pied`, 24, 16, (c) => blob(c, 12, 8, l.hem, 5, l.boot));
  }
  const face = (id: Face, draw: (c: C) => void) => make(scene, `face_${id}`, 40, 34, (c) => { c.lineWidth = 3; draw(c); });
  const both = (f: (x: number, s: number) => void) => { for (const s of [-1, 1]) f(20 + s * 7, s); };
  const dot = (c: C, x: number, ry: number) => { c.fillStyle = INK; c.beginPath(); c.ellipse(x, 12, 3, ry, 0, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + 1, 12 - ry * 0.4, 1, 0, 7); c.fill(); };
  face('calme', (c) => both((x) => dot(c, x, 4.6)));
  face('clin', (c) => both((x) => { c.beginPath(); c.arc(x, 10.5, 3.8, 0.35, 2.8); c.stroke(); }));
  face('effort', (c) => { both((x, s) => { dot(c, x, 4); c.beginPath(); c.moveTo(x + s * 5, 4.5); c.lineTo(x - s * 3.5, 7.5); c.stroke(); }); c.beginPath(); c.moveTo(16.5, 22); c.lineTo(23.5, 22); c.stroke(); });
  face('aie', (c) => { both((x, s) => { c.beginPath(); c.moveTo(x + s * 3.5, 8); c.lineTo(x - s * 3, 12); c.lineTo(x + s * 3.5, 16); c.stroke(); }); blob(c, 20, 23, 3.5, 3.5, '#a03a58'); });
  face('joie', (c) => { both((x) => { c.beginPath(); c.arc(x, 14, 4, Math.PI + 0.25, -0.25); c.stroke(); }); c.beginPath(); c.arc(20, 19, 5, 0, Math.PI); c.closePath(); c.fillStyle = '#a03a58'; c.fill(); c.stroke(); });
  face('cri', (c) => { both((x, s) => { c.beginPath(); c.moveTo(x + s * 4, 7); c.lineTo(x - s * 3.5, 11); c.lineTo(x + s * 3.5, 13.5); c.stroke(); }); c.beginPath(); c.ellipse(20, 23.5, 6.5, 7, 0, 0, 7); c.fillStyle = '#a03a58'; c.fill(); c.stroke(); c.fillStyle = '#ff9fb4'; c.beginPath(); c.ellipse(20, 27, 3.6, 2.4, 0, 0, 7); c.fill(); });
  face('ko', (c) => { both((x) => { c.beginPath(); c.moveTo(x - 3, 9); c.lineTo(x + 3, 15); c.moveTo(x + 3, 9); c.lineTo(x - 3, 15); c.stroke(); }); c.beginPath(); c.moveTo(16, 23); c.quadraticCurveTo(20, 19, 24, 23); c.stroke(); });
  face('las', (c) => { both((x, s) => { c.fillStyle = INK; c.beginPath(); c.ellipse(x, 13, 3, 3, 0, 0, Math.PI); c.fill(); c.beginPath(); c.moveTo(x - 4, 12.5); c.lineTo(x + 4, 12.5); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(x + s * 4, 7.5); c.lineTo(x - s * 3, 5.5); c.stroke(); c.lineWidth = 3; }); blob(c, 20, 23, 2.6, 2.2, '#a03a58'); });
  face('boit', (c) => both((x) => { c.beginPath(); c.moveTo(x - 3.5, 12); c.lineTo(x + 3.5, 12); c.stroke(); }));
  make(scene, 'fiole_main', 22, 28, (c) => { c.lineWidth = 3; c.fillStyle = '#b98a5c'; c.fillRect(8, 2, 6, 6); c.strokeRect(8, 2, 6, 6); blob(c, 11, 17, 8.5, 8.5, '#e8407c'); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(8, 14, 2, 0, 7); c.fill(); });
  make(scene, 'carnet', 30, 24, (c) => { c.lineWidth = 3; c.beginPath(); c.moveTo(15, 6); c.lineTo(3, 3); c.lineTo(3, 18); c.lineTo(15, 21); c.lineTo(27, 18); c.lineTo(27, 3); fill(c, '#fff3d6'); c.beginPath(); c.moveTo(15, 6); c.lineTo(15, 21); c.stroke(); c.lineWidth = 1.5; for (const y of [9, 13]) { c.beginPath(); c.moveTo(6, y); c.lineTo(12, y + 1.5); c.moveTo(18, y + 1.5); c.lineTo(24, y); c.stroke(); } });
}

/** Le héros est dessiné un peu plus grand que ses morceaux : ses gestes se lisent mieux. Sa taille de jeu ne change pas. */
export const HERO_SIZE = 1.2;

/** Ce que fait le héros à cet instant, vu à l'écran. */
export interface Stance {
  x: number; y: number; depth: number; facing: number;
  /** Visée et marche, à l'écran, de longueur 1 (ou 0 à l'arrêt). */
  aim: { x: number; y: number }; move: { x: number; y: number };
  lean: number; wide: number; tall: number; push: number;
  /** Où en est l'attaque, et comment les mains s'y tiennent. */
  act: 'none' | 'windup' | 'active' | 'recover'; grip: 'epee' | 'arc' | 'plume'; spin: boolean; airborne: boolean;
  /** Poignée de l'arme à l'écran, et son sens. */
  hand: { x: number; y: number }; tip: { x: number; y: number }; weapon: boolean; drawn: boolean;
  /** Roulade, de 0 à 1. */
  roll: number | null; /** Le geste de la compétence. */ gesture: Move; /** Des ennemis sont là : il se tient prêt. */ ready: boolean; dead: boolean; tired: boolean; idle: number; alpha: number; clock: number; dt: number;
  /** En selle : penché avec la monture, les pieds sur les pédales ou le long de son flanc. */
  ride: { angle: number; feet: { x: number; y: number }[] | null } | null;
}

/** Le héros en pantin : chaque morceau bouge pour lui-même. Purement visuel. */
export class HeroRig {
  readonly root: Phaser.GameObjects.Container;
  private readonly feet: Phaser.GameObjects.Image[];
  private readonly body: Phaser.GameObjects.Image;
  private readonly head: Phaser.GameObjects.Image;
  private readonly face: Phaser.GameObjects.Image;
  private readonly near: Phaser.GameObjects.Graphics;
  private readonly far: Phaser.GameObjects.Graphics;
  private readonly item: Phaser.GameObjects.Image;
  private key = 'hero';
  private back = false;
  private flash = false;
  /** Tête à la traîne : décalage et vitesse. */
  private lag = { x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0 };
  private fall = 0;
  private sit = 0;
  /** Marche lissée : l'écart avec la vraie donne l'élan et le dérapage. */
  private gait = { x: 0, y: 0 };
  private readonly ghosts: { root: Phaser.GameObjects.Container; parts: Phaser.GameObjects.Image[]; t: number; life: number; alpha: number }[] = [];
  /** Durées restantes : joie, fiole, douleur. */
  cheer = 0;
  /** Hauteur du bond de joie : l'arme levée suit. */
  hop = 0;
  drink = 0;
  ouch = 0;
  /** Où nouer l'écharpe, et faut-il la dessiner devant. */
  readonly neck = { x: 0, y: 0, front: false };

  constructor(scene: Phaser.Scene) {
    const add = (key: string, oy: number) => scene.add.image(0, 0, key).setOrigin(0.5, oy);
    this.feet = [add('hero_pied', 0.5), add('hero_pied', 0.5)];
    this.body = add('hero_corps', 62 / 72); this.head = add('hero_tete', (42 + HEAD_MARGIN) / (72 + HEAD_MARGIN)); this.face = add('face_calme', 12 / 34);
    this.root = scene.add.container(0, 0, [...this.feet, this.body, this.head, this.face]);
    this.far = scene.add.graphics(); this.near = scene.add.graphics();
    this.item = scene.add.image(0, 0, 'carnet').setVisible(false);
  }

  set(key: string): void {
    this.key = key;
    for (const f of this.feet) f.setTexture(`${key}_pied`);
    this.body.setTexture(`${key}_corps`); this.head.setTexture(`${key}_tete`);
    this.reset();
  }

  reset(): void {
    for (const g of this.ghosts) { g.t = 0; g.root.setVisible(false); }
    this.cheer = this.drink = this.ouch = this.fall = this.sit = 0; this.gait = { x: 0, y: 0 };
    this.lag = { x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0 };
  }

  /** Laisse derrière lui sa silhouette exacte, qui s'efface. */
  ghost(color: number, life = 0.22, alpha = 0.55): void {
    let g = this.ghosts.find((q) => q.t <= 0);
    const own = [...this.feet, this.body, this.head];
    if (!g) {
      if (this.ghosts.length >= 9) return;
      const scene = this.root.scene, parts = own.map(() => scene.add.image(0, 0, 'hero_corps'));
      this.ghosts.push((g = { root: scene.add.container(0, 0, parts), parts, t: 0, life: 1, alpha: 1 }));
    }
    Object.assign(g, { t: life, life, alpha });
    for (const [i, p] of own.entries()) g.parts[i]!.setTexture(p.texture.key).setOrigin(p.originX, p.originY).setPosition(p.x, p.y).setAngle(p.angle).setScale(p.scaleX, p.scaleY).setTint(color).setTintMode(Phaser.TintModes.FILL);
    const r = this.root;
    g.root.setPosition(r.x, r.y).setAngle(r.angle).setScale(r.scaleX, r.scaleY).setDepth(r.depth - 2.5).setAlpha(alpha).setVisible(true);
  }

  fade(dt: number): void { for (const g of this.ghosts) if (g.t > 0) { g.t -= dt; g.root.setAlpha(Math.max(0, g.t / g.life) * g.alpha).setVisible(g.t > 0); } }

  /** Teinte de tout le corps ; `solid` remplit d'une seule couleur, comme un éclair. */
  tint(color: number | null, solid = false): void {
    this.flash = solid;
    for (const p of [...this.feet, this.body, this.head, this.face]) {
      if (color === null) p.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      else p.setTint(color).setTintMode(solid ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY);
    }
  }

  pose(s: Stance): void {
    const m = s.gesture, yaw = Phaser.Math.DegToRad(m.yaw), turn2 = Math.cos(yaw), slim = m.yaw === 0 ? 1 : 0.5 + 0.5 * Math.abs(turn2);
    // En tournant sur lui-même, il montre son dos puis l'autre profil.
    const facing = turn2 < 0 ? -s.facing : s.facing, { clock, dt } = s, look = LOOKS[this.key]!, going = s.move.x !== 0 || s.move.y !== 0;
    this.cheer = Math.max(0, this.cheer - dt); this.drink = Math.max(0, this.drink - dt); this.ouch = Math.max(0, this.ouch - dt);
    const fighting = s.act !== 'none', free = !fighting && s.roll === null && !s.dead, cheering = this.cheer > 0 && free && !going;
    // De dos quand il regarde vers le haut de l'écran ; un peu de marge pour ne pas hésiter entre les deux.
    if (s.dead || s.roll !== null) this.back = false; else this.back = s.aim.y < (this.back ? -0.5 : -0.66) && !cheering;
    if (m.yaw !== 0) this.back = Math.sin(yaw) > 0.3;
    const phase = clock * 12, step = Math.sin(phase), run = going && s.roll === null && !s.dead ? 1 : 0, mx = s.move.x * facing, my = s.move.y;
    this.sit += ((free && s.idle > 14 ? 1 : 0) - this.sit) * Math.min(1, dt * 5);
    const calm = s.idle > 5 && free, breathe = Math.sin(clock * (s.tired ? 6.5 : 3)) * (s.tired ? 1.8 : 1), hop = cheering ? Math.abs(Math.sin(this.cheer * 9)) : 0;
    this.hop = hop * 24 * HERO_SIZE;
    // Prêt à bondir : genoux fléchis, il sautille d'un pied sur l'autre.
    const ready = s.ready && free && !going && !cheering ? 1 : 0, sway = Math.sin(clock * 7.5) * ready;
    const ease = 1 - Math.exp(-8 * dt), rushX = s.move.x * run - this.gait.x, rushY = s.move.y * run - this.gait.y, skid = run ? 0 : Math.hypot(this.gait.x, this.gait.y);
    this.gait.x += rushX * ease; this.gait.y += rushY * ease;

    // Jambes : le pied levé avance, l'autre pousse. En frappe, il se campe.
    const stance = (fighting ? 3 + Math.min(4, Math.abs(s.push) * 0.35) : 0) + m.spread + ready * 5;
    this.feet.forEach((f, i) => {
      const side = i ? 1 : -1, a = phase + (i ? Math.PI : 0), up = Math.max(0, Math.sin(a)) * run;
      let x = side * (8 + stance) - Math.cos(a) * 14 * mx * run, y = -2 - up * 14 - Math.cos(a) * 4 * my * run, turn = (Math.cos(a) * 24 - up * 30) * run * Math.abs(mx);
      // Il freine des deux talons.
      if (skid > 0.1 && free) { x += this.gait.x * facing * (i ? 13 : 6); turn = -24 * skid; }
      if (ready) y -= Math.max(0, sway * side) * 5;
      if (fighting && s.act === 'active' && side === 1) x += 4;
      if (s.airborne || m.rise > 9) { y -= 7; x *= 0.7; turn = 22; }
      if (s.roll !== null) { x = side * 6 + 3; y = -9; }
      if (this.sit > 0.05) { x += this.sit * 5; y += this.sit * 1; turn = -30 * this.sit; }
      if (s.dead) { turn = side * 25; }
      f.setVisible(!s.ride || !!s.ride.feet || side === 1);
      if (s.ride) {
        const p = s.ride.feet?.[i ? 0 : 1];
        x = p ? ((p.x - s.x) * facing) / HERO_SIZE : 7; y = p ? (p.y - s.y) / HERO_SIZE : 9; turn = p ? 0 : 12;
      }
      f.setPosition(x, y).setAngle(turn);
    });

    // Tête : elle suit le corps avec un temps de retard, et regarde la visée.
    const l = this.lag, vx = l.px === 0 && l.py === 0 ? 0 : s.x - l.px, vy = l.px === 0 && l.py === 0 ? 0 : s.y - l.py;
    l.px = s.x; l.py = s.y;
    if (dt > 0) {
      const k = Math.min(dt, 0.033);
      l.vx += (-l.x * 260 - l.vx * 17) * k - Math.max(-6, Math.min(6, vx)) * 5; l.vy += (-l.y * 260 - l.vy * 17) * k - Math.max(-6, Math.min(6, vy)) * 4;
      l.x = Math.max(-5, Math.min(5, l.x + l.vx * k)); l.y = Math.max(-4, Math.min(4, l.y + l.vy * k));
    }
    const nod = Math.abs(Math.sin(phase - 0.5)) * 2.4 * run, droop = (s.tired && free ? 2.5 : 0) + this.sit * 2, curl = s.roll !== null ? 12 : 0;
    let hx = l.x * facing + step * 1.6 * run + s.push * 0.22 + mx * 4 * run, hy = -24 + l.y + nod - breathe * 1.1 + droop + curl;
    let tilt = step * 3 * run + (s.act === 'windup' ? -5 : s.act === 'active' ? 7 : 0) + (s.tired && free ? 5 : 0) + (calm ? Math.sin(clock * 1.3) * 11 : 0) + m.head;
    hx += m.head * 0.22;
    if (this.ouch > 0) { hx -= 7; tilt -= 28 * Math.min(1, this.ouch * 5); }
    if (this.drink > 0) { hy -= 1; tilt -= 16; }
    this.body.setPosition(step * 0.8 * run, -4 + this.sit * 3 - (s.airborne ? 2 : 0)).setAngle(-step * 8 * run * (0.4 + Math.abs(mx) * 0.6) + (calm ? Math.sin(clock * 1.3 + 0.6) * 2 : 0)).setScale(1 + breathe * 0.015, 1 + breathe * 0.028);
    const tex = `${this.key}_${this.back ? 'dos' : 'tete'}`;
    if (this.head.texture.key !== tex) this.head.setTexture(tex);
    this.head.setPosition(hx, hy).setAngle(tilt);

    // Visage.
    const blink = clock % 3.1 < 0.13, nap = this.sit > 0.7 && s.idle > 22;
    const face: Face = s.dead ? 'ko' : this.ouch > 0 ? 'aie' : this.drink > 0 ? 'boit' : cheering || (this.cheer > 0 && !fighting) ? 'joie' : nap || blink ? 'clin' : m.face ? m.face : fighting ? 'effort' : s.tired ? 'las' : calm && Math.sin(clock * 0.9) > 0.35 ? 'clin' : 'calme';
    if (this.face.texture.key !== `face_${face}`) this.face.setTexture(`face_${face}`);
    const a = Phaser.Math.DegToRad(tilt), gx = s.aim.x * facing * 4.6, gy = -13 + Math.max(-1, s.aim.y) * 2.2;
    this.face.setPosition(hx + gx * Math.cos(a) - gy * Math.sin(a), hy + gx * Math.sin(a) + gy * Math.cos(a)).setAngle(tilt).setScale(1 - Math.abs(s.aim.x) * 0.1, 1).setVisible(!this.back);

    // Corps entier.
    const bounce = Math.abs(step), squash = run * (bounce - 0.55) * 0.13, hurt = Math.min(1, this.ouch * 3.2);
    let angle = s.lean + sway * 4 + ready * 5 * s.facing + m.lean * facing + s.move.x * 11 * run + rushX * 20 - s.facing * hurt * 20, x = s.x, y = s.y - hop * 24 - bounce * 9 * run + this.sit * 2 - m.rise - Math.abs(sway) * 4;
    let sx = s.wide * (1 + hop * -0.05) * slim * (1 + m.wide - squash + hurt * 0.1), sy = s.tall * (1 + hop * 0.08) * (1 + m.tall + squash - hurt * 0.12 - ready * 0.05 + Math.abs(sway) * 0.05);
    if (s.dead) {
      // Il chancelle, bascule, puis rebondit une fois.
      this.fall = Math.min(1, this.fall + dt * 2.4);
      const k = this.fall, drop = k < 0.6 ? (k / 0.6) ** 2 : 1 - Math.sin(((k - 0.6) / 0.4) * Math.PI) * 0.13;
      angle = -facing * 90 * drop; y -= Math.sin(Math.min(1, k * 1.4) * Math.PI) * 14; sx = sy = 1;
    } else this.fall = 0;
    if (s.ride) angle += s.ride.angle * 0.7;
    sx *= HERO_SIZE; sy *= HERO_SIZE;
    if (s.roll !== null) {
      // En boule, il tourne autour de son milieu.
      const r = Phaser.Math.DegToRad(facing * s.roll * 360), high = 20 * HERO_SIZE;
      angle = facing * s.roll * 360; sx = 0.95 * HERO_SIZE; sy = 0.86 * HERO_SIZE; x = s.x - Math.sin(r) * high; y = s.y - 17 + Math.cos(r) * high - Math.sin(s.roll * Math.PI) * 9;
    }
    if (m.flip !== 0 && !s.dead && s.roll === null) {
      // Salto autour de sa taille.
      const r = Phaser.Math.DegToRad(s.facing * m.flip), high = 24 * HERO_SIZE;
      angle = s.facing * m.flip; x = s.x - Math.sin(r) * high; y += -high + Math.cos(r) * high; sy *= 0.9;
    }
    this.root.setPosition(x, y).setAngle(angle).setScale(sx * facing, sy).setDepth(s.depth).setAlpha(s.alpha);

    // Du repère du corps à l'écran, pour les épaules et le cou.
    const r = Phaser.Math.DegToRad(angle), at = (lx: number, ly: number) => { const px = lx * sx * facing, py = ly * sy; return { x: x + px * Math.cos(r) - py * Math.sin(r), y: y + px * Math.sin(r) + py * Math.cos(r) }; };
    const neck = at(-6, -25 + nod * 0.5 + droop * 0.5 + curl * 0.6);
    this.neck.x = neck.x; this.neck.y = neck.y; this.neck.front = this.back;

    // Bras.
    this.near.clear(); this.far.clear(); this.item.setVisible(false);
    if (s.roll !== null) return;
    const front = this.back ? s.depth - 0.7 : s.depth + 0.4, behind = this.back ? s.depth - 0.8 : s.depth - 0.2;
    const right = at(12, -24), left = at(-12, -24);
    let off = at(-17 - step * 10 * run * (mx || 0.6), -11 - Math.max(0, -step) * 11 * run - skid * 12 - (going ? 3 : 0) + breathe * 0.8), above = false;
    if (s.dead) { this.arm(this.near, right, at(24, -30), look); this.arm(this.near, left, at(-25, -20), look); this.near.setDepth(s.depth + 0.2).setAlpha(s.alpha); return; }
    if (s.ride) {
      // Les deux mains sur les rênes, ou sur le guidon.
      const hold = this.drink > 0 ? null : at(23, -15);
      this.arm(this.near, right, hold ?? at(21, -15), look); this.near.setDepth(s.depth + 1.2).setAlpha(s.alpha);
      if (hold) { this.arm(this.far, left, at(20, -18), look); this.far.setDepth(behind).setAlpha(s.alpha); return; }
    }
    if (this.drink > 0) { off = at(5 + s.aim.x * facing * 4, -29); above = true; this.item.setTexture('fiole_main').setScale(1).setPosition(off.x + facing * 2, off.y - 5).setAngle(facing * -125).setDepth(s.depth + 1.3).setVisible(!this.back); }
    else if (this.ouch > 0) { off = at(-17, -38); above = true; }
    else if (cheering) { off = at(-19, -54 + Math.sin(clock * 22) * 3); above = true; }
    else if (m.off) { off = at(m.off[0], m.off[1]); above = true; if (s.grip === 'plume') this.item.setTexture('carnet').setPosition(off.x + facing, off.y - 5).setScale(0.8 * HERO_SIZE).setAngle(facing * -10).setDepth(front + 0.15).setVisible(!this.back); }
    else if (s.grip === 'arc') { if (s.drawn) { off = { x: s.hand.x - s.tip.x * 25 * HERO_SIZE, y: s.hand.y - s.tip.y * 25 * HERO_SIZE }; above = true; } else if (s.act === 'recover' || s.act === 'active') { off = { x: s.x - s.tip.x * 26, y: s.y - 36 - s.tip.y * 17 }; above = true; } }
    else if (s.grip === 'plume') { if (free || fighting) { off = at(-15, -9 + breathe * 0.7 + step * 1.5 * run); this.item.setTexture('carnet').setPosition(off.x + facing * 1, off.y - 5).setScale(0.8 * HERO_SIZE).setAngle(facing * (fighting ? -14 : -6)).setDepth(front + 0.15).setVisible(!this.back); above = true; } }
    else if (s.spin) { off = { x: s.x - s.tip.x * 36, y: s.y - 31 - s.tip.y * 22 }; above = s.tip.y < 0; }
    else if (fighting) { off = { x: s.hand.x - s.tip.x * 7, y: s.hand.y - s.tip.y * 7 }; above = s.tip.y >= 0; }
    this.arm(this.far, left, off, look);
    this.far.setDepth(above ? front : behind).setAlpha(s.alpha);
    if (s.weapon) this.arm(this.near, right, s.hand, look);
    this.near.setDepth(s.tip.y >= 0 && !this.back ? s.depth + 1.2 : s.depth - 0.6).setAlpha(s.alpha);
  }

  /** Une manche qui plie un peu au coude, et une main ronde. */
  private arm(g: Phaser.GameObjects.Graphics, from: { x: number; y: number }, to: { x: number; y: number }, look: Look): void {
    const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1, bend = Math.max(0, 1 - d / 31) * 8 + 1.5;
    const ex = (from.x + to.x) / 2 - (dy / d) * bend * Math.sign(dx || 1), ey = (from.y + to.y) / 2 + Math.abs(dx / d) * bend + bend * 0.4;
    for (const [w, color] of [[13.5, 0x2b1d3a], [7.4, this.flash ? 0xff7aa0 : look.sleeve]] as const) g.lineStyle(w, color, 1).lineBetween(from.x, from.y, ex, ey).lineBetween(ex, ey, to.x, to.y).fillStyle(color, 1).fillCircle(from.x, from.y, w / 2).fillCircle(ex, ey, w / 2);
    g.fillStyle(0x2b1d3a, 1).fillCircle(to.x, to.y, 7.9).fillStyle(this.flash ? 0xff7aa0 : look.skin, 1).fillCircle(to.x, to.y, 5);
  }
}
