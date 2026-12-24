/**
 * Habillage « dragons » : images en pixel art posées par-dessus les pantins du jeu.
 * Purement visuel : aucune règle, aucun chiffre et aucune sauvegarde ne changent.
 * Trois branchements dans ArenaScene.ts (voir LISEZMOI.md) ; les retirer rend l'ancien dessin.
 */
import * as Phaser from 'phaser';
import type { BossActs, BossRig } from '../game/boss-rig';
import type { HeroRig } from '../game/hero-rig';
import { TILE } from '../core/map';
import { toScreen } from '../game/iso';
import type { MountRig } from '../game/mount-rig';
import type { MonsterActs, MonsterRigs } from '../game/monster-rig';
import { makeRoomFloor as oldFloor } from '../game/textures';
import DECOR from './decor.json';
import { armOf, COUP as HIT, cutHeroes, FAMILIES, idleHero, lookKey, lookOf, MARCHE as WALK, REPOS as REST, show, step, wearMount } from './heros';
import ICONES from './icones.json';
import { paintPools } from './bassins';
import { dressProps, dressShades, isProp } from './objets';
import { dressSpells, isDrawn, wearSpells } from './sorts';
import { dressVillage, inVillage } from './village';

export { faceOf, gait } from './village';

type Stance = Parameters<HeroRig['pose']>[0];
type Img = Phaser.GameObjects.Image;
interface Cut { x: number; y: number; w: number; h: number; ox: number; oy: number }

const FILES = import.meta.glob<string>('./images/*.png', { eager: true, query: '?url', import: 'default' });
/** Taille d'une image de la feuille, et place des pieds dedans. */
const HERO = { w: 96, h: 84, x: 48, y: 64 }; const FOE = { w: 84, h: 80, x: 42, y: 60 }, BOSS = { w: 210, h: 176, x: 105, y: 132 };
type Sheet = typeof FOE;
const SHEETS: Record<string, Sheet> = {};
for (const k of ['navet', 'escargot', 'courge', 'epouvantail', 'luciole', 'boule', 'pingouin', 'bonhomme', 'marmotte', 'crabe', 'mouette', 'meduse', 'chateau',
  'congere', 'pissenlit', 'vesse', 'navet_dor', 'renard', 'thermos', 'noix', 'barbecue', 'bouee', 'cornet', 'tambour', 'compost', 'igloo']) SHEETS[k] = FOE;
for (const k of ['rhubarbe', 'taupin', 'atchoum', 'odile', 'bernard', 'maurice']) SHEETS[k] = BOSS;
/** Un pixel dessiné vaut deux pixels à l'écran. */
const ZOOM = 2;
const REPOS = 0, MARCHE = 1, COUP = 2;

const cell = (dir: number, anim: number, i: number) => (dir * 3 + anim) * 6 + i;
/** 0 vers le bas à droite, 1 bas à gauche, 2 haut à gauche, 3 haut à droite. */
const facingOf = (x: number, y: number, was: number) => {
  const up = y < (was > 1 ? -0.12 : -0.28);
  return x >= 0 ? (up ? 3 : 0) : up ? 2 : 1;
};
const sheet = (id: string) => `dragon_${id}`;
export const ICON_SHEET = 'dragon_icones';
/** Une créature change d'image selon sa phase ou son humeur : même feuille. */
const idOf = (key: string): string => /^(bernard|maurice)\d?(_compte)?$/.exec(key)?.[1] ?? ({ epouvantail_eveil: 'epouvantail', bonhomme_demi: 'bonhomme' } as Record<string, string>)[key] ?? key;

/** Créature ou héros au repos, animé par la feuille de style, pour les écrans hors du jeu. */
export function idleSprite(id: string): HTMLElement {
  if (FAMILIES[id]) {
    const c = idleHero(id);
    c.style.cssText = `width:${HERO.w * 3}px;height:${HERO.h * 3}px;image-rendering:pixelated;margin:${-Math.round(HERO.y * 3 * 0.18)}px 0 ${-Math.round((HERO.h - HERO.y) * 3 * 0.7)}px`;
    return c;
  }
  const s = SHEETS[id]!, k = s === BOSS ? 1.5 : 3, e = document.createElement('div');
  e.className = 'sprite';
  e.style.cssText = `width:${s.w * k}px;height:${s.h * k}px;background:url("${FILES[`./images/${id}.png`]}") 0 0 / ${s.w * k * 6}px auto no-repeat;margin:${-Math.round(s.y * k * (s === BOSS ? 0.22 : 0.18))}px 0 ${-Math.round((s.h - s.y) * k * 0.7)}px;--end:${-s.w * k * 4}px`;
  return e;
}

/** À appeler dans `preload()`. */
export function loadDragons(scene: Phaser.Scene): void {
  for (const [path, url] of Object.entries(FILES)) {
    const id = path.slice(path.lastIndexOf('/') + 1, -4), s = SHEETS[id];
    if (id === 'icones') scene.load.spritesheet(ICON_SHEET, url, { frameWidth: ICONES.size, frameHeight: ICONES.size });
    else if (s) scene.load.spritesheet(sheet(id), url, { frameWidth: s.w, frameHeight: s.h });
    else scene.load.image(sheet(id), url);
  }
}

/** Remplace la texture `key` par un morceau d'image agrandi, son point d'appui placé à `at` de la hauteur. */
function swap(scene: Phaser.Scene, key: string, from: string, cut: Cut, at: number): void {
  const image = scene.textures.get(sheet(from)).getSourceImage() as HTMLImageElement;
  const foot = cut.oy * ZOOM, below = (cut.h - cut.oy) * ZOOM;
  const h = Math.ceil(Math.max(foot / at, below / (1 - at))), half = Math.max(cut.ox, cut.w - cut.ox) * ZOOM;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, half * 2, h)!, c = tex.context;
  c.imageSmoothingEnabled = false;
  c.drawImage(image, cut.x, cut.y, cut.w, cut.h, half - cut.ox * ZOOM, Math.round(h * at) - foot, cut.w * ZOOM, cut.h * ZOOM);
  tex.refresh();
}

/** À appeler après tous les `make…Textures` et avant la première image posée : décors, et image fixe de chaque créature. */
export function dressTextures(scene: Phaser.Scene): void {
  for (const id of [...Object.keys(SHEETS), 'decor', 'sols', 'sorts', 'village', 'icones', 'heros', 'armes', 'montures', 'objets']) scene.textures.get(sheet(id)).setFilter(Phaser.Textures.FilterMode.NEAREST);
  cutHeroes(scene, sheet);
  dressSpells(scene, sheet('sorts'));
  dressVillage(scene, sheet('village'));
  const at: Record<string, number> = { rock: 0.66, rock_neiges: 0.66, rock_plage: 0.66, haie: 71 / 104, haie_neiges: 83 / 116, haie_plage: 79 / 112, coffre: 0.5, coffre_ouvert: 0.5, portail: 0.5 };
  for (const [key, foot] of Object.entries(at)) swap(scene, key, 'decor', (DECOR as Record<string, Cut>)[key]!, foot);
  dressProps(scene, sheet('objets'));
  for (const key of scene.textures.getTextureKeys()) {
    const id = idOf(key), s = SHEETS[id];
    if (!s) continue;
    // Les feuilles n'ont pas d'image aux yeux clos.
    if (scene.textures.exists(`${key}_clin`)) scene.textures.remove(`${key}_clin`);
    // Bords vides retirés : le jeu place les barres de vie d'après la hauteur de cette image.
    const probe = document.createElement('canvas'); probe.width = s.w; probe.height = s.h;
    const p = probe.getContext('2d', { willReadFrequently: true })!; p.drawImage(scene.textures.get(sheet(id)).getSourceImage() as HTMLImageElement, 0, 0, s.w, s.h, 0, 0, s.w, s.h);
    const data = p.getImageData(0, 0, s.w, s.h).data; let left = s.w, right = 0, top = s.h, bottom = 0;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (data[(y * s.w + x) * 4 + 3]! > 0) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
    swap(scene, key, id, { x: left, y: top, w: right - left + 1, h: bottom - top + 1, ox: s.x - left, oy: s.y - top }, 0.92);
  }
}

/** Décors repeints en sombre. Tout le reste garde ses couleurs : tirs, butin et signaux doivent se lire. */
const SCENERY = /^(muret_|pl_|brin_|fleur|barrage_|cachette_|motte|claque_|rouleau_|jets_|faille_|table_|nain_|cache_|cloche_|socle|pupitre|potence|pot|seau|panier|parasol|serviette|chaise|chariot|fanion|filet|croix_|trou_|bouee_|bernard|escargot_|boule_|feu_|juge|piquet|arrivee|bete_|oiseau_|house|maison|forge|jardin|tour|puits|banc|linge|caisses|igloo_|cabine|transat|piscine|marmite|chaudron|enclume|potager|foyer|lampe|neige_sol|sable_sol|tas_|coco|luge|brouette|verglas|flaque_pluie)/;
/** Dégradés doux ou chiffres : rien à découper. */
const SOFT = /^(dragon_|chiffres|monstres|shadow|ombre|lueur|halo|rai$|brume|nuage|rideau|etoile_loin|room-|__)/;

/** Un bloc de pixels par carré de ZOOM, peu de teintes, contours francs. */
function grid({ width: w, height: h, data: d }: ImageData, dark: (x: number, y: number) => boolean): void {
  for (let y = 0; y < h; y += ZOOM) for (let x = 0; x < w; x += ZOOM) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = y; j < y + ZOOM; j++) for (let i = x; i < x + ZOOM; i++) { const q = (j * w + i) * 4, k = d[q + 3]!; if (k > 0) { r += d[q]! * k; g += d[q + 1]! * k; b += d[q + 2]! * k; a += k; } }
    if (a === 0) continue;
    r /= a; g /= a; b /= a; a /= ZOOM * ZOOM;
    const night = dark(x, y);
    if (night) {
      const l = r * 0.3 + g * 0.59 + b * 0.11;
      r = (l + (r - l) * 0.7) * 0.62 + 4; g = (l + (g - l) * 0.7) * 0.58 + 3; b = (l + (b - l) * 0.7) * 0.66 + 12;
    }
    // Un tramage régulier entre deux teintes voisines.
    const grain = ((x + y) / ZOOM) % 2 ? 5 : -5, step = (v: number) => Math.max(0, Math.min(255, Math.round((v + grain) / 20) * 20));
    r = step(r); g = step(g); b = step(b); a = a > 200 ? 255 : a < 40 ? 0 : night ? (a > 110 ? 255 : 0) : Math.round(a / 64) * 64;
    for (let j = y; j < y + ZOOM; j++) for (let i = x; i < x + ZOOM; i++) { const q = (j * w + i) * 4; d[q] = r; d[q + 1] = g; d[q + 2] = b; d[q + 3] = a; }
  }
}

/**
 * Remet les images dessinées au trait sur la même grille de pixels, sans changer leur taille.
 * Elles passent toutes par de grandes planches : relire la carte graphique image par image prendrait près de trente secondes.
 */
export function pixelate(scene: Phaser.Scene): void {
  const SIDE = 4096, todo: { tex: Phaser.Textures.CanvasTexture; w: number; h: number; dark: boolean; x: number; y: number }[] = [];
  for (const key of scene.textures.getTextureKeys()) {
    const tex = scene.textures.get(key), base = key.split('#')[0]!;
    if (isDrawn(base) || inVillage(base) || isProp(base) || SOFT.test(key) || !(tex instanceof Phaser.Textures.CanvasTexture) || SHEETS[idOf(base)] || ['rock', 'haie', 'coffre', 'portail'].some((k) => base === k || base.startsWith(`${k}_`))) continue;
    const { width: w, height: h } = tex.canvas;
    if (w <= SIDE && h <= SIDE) todo.push({ tex, w, h, dark: SCENERY.test(base), x: 0, y: 0 });
  }
  todo.sort((a, b) => Number(b.dark) - Number(a.dark) || b.h - a.h);
  while (todo.length > 0) {
    // Rangées successives ; une planche ne mêle pas décors sombres et couleurs intactes dans une même rangée.
    const page: typeof todo = []; let x = 0, y = 0, row = 0, was = todo[0]!.dark;
    while (todo.length > 0) {
      const q = todo[0]!;
      if (x + q.w > SIDE || q.dark !== was) { x = 0; y += row; row = 0; was = q.dark; }
      if (y + q.h > SIDE) break;
      q.x = x; q.y = y; page.push(todo.shift()!); x += (q.w + ZOOM + 1) & ~1; row = Math.max(row, (q.h + ZOOM + 1) & ~1);
    }
    const board = document.createElement('canvas'); board.width = SIDE; board.height = Math.min(SIDE, y + row);
    const c = board.getContext('2d')!, edge = Math.max(0, ...page.filter((q) => q.dark).map((q) => q.y + q.h));
    for (const q of page) c.drawImage(q.tex.canvas, q.x, q.y);
    const image = c.getImageData(0, 0, board.width, board.height);
    grid(image, (_x, at) => at < edge);
    c.putImageData(image, 0, 0);
    for (const q of page) {
      q.tex.context.setTransform(1, 0, 0, 1, 0, 0);
      q.tex.context.clearRect(0, 0, q.w, q.h);
      q.tex.context.drawImage(board, q.x, q.y, q.w, q.h, 0, 0, q.w, q.h);
      q.tex.refresh();
      q.tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }
}

/** Cases du sol, éclaircies une fois pour toutes : le jeu ajoute la nuit et la pluie par-dessus, et le héros doit se détacher. */
let lit: HTMLCanvasElement | null = null;
function tiles(scene: Phaser.Scene): HTMLCanvasElement {
  if (lit) return lit;
  const art = scene.textures.get(sheet('sols')).getSourceImage() as HTMLImageElement, board = document.createElement('canvas');
  board.width = art.width; board.height = art.height;
  const c = board.getContext('2d')!;
  c.drawImage(art, 0, 0);
  const image = c.getImageData(0, 0, art.width, art.height), d = image.data;
  // Trois rangées de 32 pixels par région ; les Neiges, au milieu, sont déjà claires.
  for (let y = 0; y < art.height; y++) if (Math.floor(y / 96) !== 1) for (let q = y * art.width * 4; q < (y + 1) * art.width * 4; q += 4) for (let k = 0; k < 3; k++) d[q + k] = Math.min(255, d[q + k]! * 1.55);
  c.putImageData(image, 0, 0);
  return (lit = board);
}

/** Même signature que l'ancien sol, mêmes tirages au sort. */
export const makeRoomFloor: typeof oldFloor = (scene, key, size, solid, random, path = () => false, region = 'potager', pond = () => false) => {
  if (scene.textures.exists(key)) return;
  const row = Math.max(0, ['potager', 'neiges', 'plage'].indexOf(region)) * 3, w = size * TILE * 2, h = size * TILE;
  const tex = scene.textures.createCanvas(key, w, h)!, c = tex.context, art = tiles(scene);
  c.imageSmoothingEnabled = false;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    if (solid(i, j)) continue;
    const m = toScreen((i + 0.5) * TILE, (j + 0.5) * TILE), kind = pond(i, j) ? 2 : path(i, j) ? 1 : 0;
    c.drawImage(art, Math.floor(random() * 4) * 62, (row + kind) * 32, 62, 32, Math.round(w / 2 + m.x) - 62, Math.round(m.y) - 32, 124, 64);
  }
  paintPools(c, size, region, pond);
  tex.refresh();
};

/** Ce que l'habillage cache dans la scène. */
export interface Hosts { hero: HeroRig; monsterRigs: MonsterRigs; bossRig: BossRig; sword: Img; mount: MountRig; scarf: { render: (...a: never[]) => void } }

/** Teinte une image comme le pantin l'aurait été : touchée, gelée, empoisonnée. */
function paint(img: Img, tint: number | null, solid: boolean): void {
  if (tint === null) img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  else img.setTint(tint).setTintMode(solid ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY);
}

/** Le geste d'un monstre ou d'un boss, image par image. */
class Gesture {
  dir = 0;
  private wound = false;
  private since = 9;
  /** L'annonce arme le coup ; il part quand elle finit. */
  frame(s: { state: string; k: number; moving: boolean; stunned: boolean; clock: number; dt: number }, x: number, y: number, asleep: boolean, seed: number): number {
    if (s.dt > 0) this.dir = facingOf(x, y, this.dir);
    this.since += s.dt;
    if (s.state === 'windup') { this.wound = true; return cell(this.dir, COUP, s.k < 0.35 ? 0 : 1); }
    if (this.wound) { this.wound = false; if (!s.stunned) this.since = 0; }
    if (this.since < 0.36) return cell(this.dir, COUP, 2 + Math.min(2, Math.floor(this.since / 0.12)));
    if (s.stunned) return cell(this.dir, REPOS, 0);
    return s.moving ? cell(this.dir, MARCHE, Math.floor(s.clock * 9 + seed) % 6) : cell(this.dir, REPOS, Math.floor(s.clock * (asleep ? 2 : 4.5) + seed) % 4);
  }
}

/** Pose une image de feuille à la place de `body`. */
function follow(img: Img, body: Img): void {
  img.setPosition(Math.round(body.x), Math.round(body.y)).setAngle(body.angle).setScale(Math.abs(body.scaleX) * ZOOM, body.scaleY * ZOOM).setDepth(body.depth).setAlpha(body.alpha).setVisible(true);
}

const newSprite = (scene: Phaser.Scene, id: string) => { const s = SHEETS[id]!; return scene.add.image(0, 0, sheet(id)).setOrigin(s.x / s.w, s.y / s.h); };

/** À appeler une fois les pantins construits. `pens` : les couches de tracés à remettre sur la grille de pixels. Les créatures sans feuille gardent leur ancien dessin. */
export function wearDragons(scene: Phaser.Scene, on: Hosts, pens: Phaser.GameObjects.Graphics[]): void {
  pixelate(scene);
  dressShades(scene, sheet('heros'), sheet('armes'));
  wearMonsters(scene, on.monsterRigs);
  wearBosses(scene, on.bossRig);
  wearHero(scene, on);
  wearSpells(scene, pens);
}

function wearMonsters(scene: Phaser.Scene, rigs: MonsterRigs): void {
  const live = new Map<number, { img: Img; key: string; g: Gesture; used: boolean }>(), old = { pose: rigs.pose.bind(rigs), begin: rigs.begin.bind(rigs), sweep: rigs.sweep.bind(rigs), clear: rigs.clear.bind(rigs) };
  const spare: Img[] = [];
  const drop = (id: number) => { spare.push(live.get(id)!.img.setVisible(false)); live.delete(id); };
  rigs.begin = () => { old.begin(); for (const v of live.values()) v.used = false; };
  rigs.sweep = () => { old.sweep(); for (const [id, v] of live) if (!v.used) drop(id); };
  rigs.clear = () => { old.clear(); for (const id of [...live.keys()]) drop(id); };
  rigs.pose = (id: number, key: string, body: Img, s: MonsterActs) => {
    const look = idOf(key);
    if (SHEETS[look] !== FOE) return old.pose(id, key, body, s);
    let v = live.get(id);
    if (v && v.key !== look) { drop(id); v = undefined; }
    if (!v) live.set(id, (v = { img: (spare.pop() ?? newSprite(scene, look)).setTexture(sheet(look)), key: look, g: new Gesture(), used: true }));
    v.used = true;
    const side = body.flipX ? -1 : 1;
    v.img.setFrame(v.g.frame(s, s.look.x * side, s.look.y, s.asleep, s.seed));
    paint(v.img, s.tint, s.solid);
    follow(v.img, body);
    return true;
  };
}

function wearBosses(scene: Phaser.Scene, rig: BossRig): void {
  let img: Img | null = null, g = new Gesture();
  const old = { pose: rig.pose.bind(rig), hide: rig.hide.bind(rig), reset: rig.reset.bind(rig) };
  rig.hide = () => { old.hide(); img?.setVisible(false); };
  rig.reset = () => { old.reset(); img?.setVisible(false); g = new Gesture(); };
  rig.pose = (body: Img, key: string, s: BossActs) => {
    const id = idOf(key);
    if (SHEETS[id] !== BOSS) { img?.setVisible(false); old.pose(body, key, s); return; }
    img = (img ?? newSprite(scene, id)).setTexture(sheet(id));
    const side = body.flipX ? -1 : 1;
    // Entrée en scène et changement de phase : il rugit, gueule ouverte.
    const roar = s.roaring || (s.intro !== null && s.intro > 0.45 && s.intro < 0.85);
    const frame = g.frame(s, s.end !== null ? side : s.look.x * side, s.look.y, s.state === 'sleep', 0);
    img.setFrame(roar ? cell(g.dir, COUP, 2) : frame);
    paint(img, s.tint, s.solid);
    follow(img, body);
  };
}

function wearHero(scene: Phaser.Scene, on: Hosts): void {
  const { hero } = on, guts = hero as unknown as { key: string; far: Phaser.GameObjects.Graphics; near: Phaser.GameObjects.Graphics; item: Img };
  const img = scene.add.image(0, 0, sheet('heros')), arm = scene.add.image(0, 0, sheet('armes')).setVisible(false), ride = wearMount(scene, on.mount, sheet('montures'), facingOf), ghosts: { img: Img; t: number; life: number; alpha: number }[] = [];
  const old = { pose: hero.pose.bind(hero), tint: hero.tint.bind(hero), ghost: hero.ghost.bind(hero), fade: hero.fade.bind(hero), reset: hero.reset.bind(hero) };
  let dir = 0, act = 'none', since = 0, last: { tint: number | null; solid: boolean } = { tint: null, solid: false };
  // L'écharpe et l'arme sont déjà dessinées dans les feuilles.
  on.scarf.render = () => {};
  hero.tint = (tint, solid = false) => { old.tint(tint, solid); last = { tint, solid }; };
  hero.reset = () => { old.reset(); for (const q of ghosts) { q.t = 0; q.img.setVisible(false); } };
  hero.ghost = (color, life = 0.22, alpha = 0.55) => {
    let q = ghosts.find((v) => v.t <= 0);
    if (!q) { if (ghosts.length >= 9) return; ghosts.push((q = { img: scene.add.image(0, 0, sheet('heros')), t: 0, life: 1, alpha: 1 })); }
    Object.assign(q, { t: life, life, alpha });
    q.img.setFrame(img.frame.name).setOrigin(img.originX, img.originY).setPosition(img.x, img.y).setAngle(img.angle).setScale(img.scaleX, img.scaleY).setDepth(img.depth - 2.5).setAlpha(alpha).setVisible(true);
    paint(q.img, color, true);
  };
  hero.fade = (dt) => { old.fade(dt); for (const q of ghosts) if (q.t > 0) { q.t -= dt; q.img.setAlpha(Math.max(0, q.t / q.life) * q.alpha).setVisible(q.t > 0); } };
  hero.pose = (s: Stance) => {
    // L'ancien pantin calcule toujours ses gestes : le reste du jeu lit sa place.
    old.pose(s);
    hero.root.setVisible(false); guts.far.setVisible(false); guts.near.setVisible(false); guts.item.setVisible(false); on.sword.setVisible(false);
    if (s.ride) dir = ride.dir; else if (s.dt > 0) dir = facingOf(s.aim.x, s.aim.y, dir);
    if (s.act !== act) { act = s.act; since = 0; } else since += s.dt;
    const going = s.move.x !== 0 || s.move.y !== 0;
    let frame = step(dir, REST + Math.floor(s.clock * 4.5) % 4), angle = 0, lift = 0;
    if (s.dead) { frame = step(dir % 3 === 0 ? 0 : 1, REST); angle = s.facing * 90; }
    else if (s.roll !== null) { angle = s.facing * Math.floor(s.roll * 8) * 45; lift = 20; frame = step(dir, WALK + 1); }
    else if (s.act !== 'none' && !s.ride) {
      const turn = s.spin && s.act === 'active' ? Math.floor(s.clock * 16) % 4 : dir;
      frame = step(turn, HIT + (s.act === 'windup' ? (since < 0.05 ? 0 : 1) : s.act === 'active' ? 2 + (since < 0.06 ? 0 : 1) : since < 0.06 ? 3 : 4));
    } else if (going && !s.ride) frame = step(dir, WALK + Math.floor(s.clock * 11) % 6);
    const look = lookOf(guts.key), held = armOf(on.sword.texture.key), x = s.x, y = s.y - lift * ZOOM - hero.hop;
    // En selle, l'appui est le bassin ; la scène ajoute quatre pixels pour l'ancien pantin.
    if (s.ride) show(img, 'heros', lookKey(look, 'selle'), dir * 2 + (ride.running ? 1 : 0), s.x, s.y - 4);
    else show(img, 'heros', lookKey(look, held.family), frame, x, y, lift);
    img.setAngle(angle).setDepth(s.depth).setAlpha(s.alpha);
    arm.setVisible(false);
    if (!s.ride && (s.weapon || s.dead)) {
      // La Briselame est un peu plus grande : ses mains aussi sont plus hautes.
      show(arm, 'armes', `${held.id}_${held.family}`, frame, x, y, lift + (look === 'briselame' ? 1 : 0));
      arm.setAngle(angle).setDepth(s.depth + 0.05).setAlpha(s.alpha * (s.dead ? 1 : on.sword.alpha));
      paint(arm, last.tint, last.solid);
    }
    paint(img, last.tint, last.solid);
  };
}
