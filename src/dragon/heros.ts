import type * as Phaser from 'phaser';
import type { MountRig } from '../game/mount-rig';
import ARMES from './images/armes.png?url';
import HEROS from './images/heros.png?url';
import MONTURES from './images/montures.png?url';
import PLACES from './heros.json';

/**
 * Le héros, son arme et sa monture, chacun dans sa planche (outils/dessins/heros.mjs).
 * Une image : six nombres, place dans la planche, taille, point d'appui. L'arme est déjà découpée là où le corps la cache.
 */
type Kind = 'heros' | 'armes' | 'montures';
type Img = Phaser.GameObjects.Image;
const ALL = PLACES as unknown as Record<Kind, Record<string, number[]>>, URLS: Record<Kind, string> = { heros: HEROS, armes: ARMES, montures: MONTURES };
export const FAMILIES: Record<string, string> = { briselame: 'lame', parapluie: 'lame', faucheuse: 'faux', tisse_vent: 'arc', encriere: 'plume' };
/** Chaque pas : 4 images de repos, 6 de marche, 5 de coup, dans quatre directions. */
export const REPOS = 0, MARCHE = 4, COUP = 10;
const PAS = 15, ZOOM = 2, HEROS_ID = /^(?:tenue_|hero_)?(.+)$/;
export const step = (dir: number, i: number) => dir * PAS + i;

const lookKey = (id: string, family: string) => (ALL.heros[`${id}_${family}`] ? `${id}_${family}` : `sweat_${family}`);
/** Tenue montrée, d'après l'image du pantin : `hero` est la Briselame. */
export const lookOf = (key: string) => (key === 'hero' ? 'briselame' : HEROS_ID.exec(key)![1]!);
/** Arme montrée, d'après l'image que la scène lui donne. */
export function armOf(texture: string): { id: string; family: string } {
  const plain: Record<string, string> = { sword: 'lame', bow: 'arc', bow_tendu: 'arc', plume: 'plume', faux: 'faux' };
  if (texture === 'parapluie') return { id: 'parapluie', family: 'lame' };
  if (plain[texture]) return { id: 'origine', family: plain[texture] };
  const id = texture.replace(/^arme_|_tendu$/g, ''), family = ['lame', 'faux', 'arc', 'plume'].find((f) => ALL.armes[`${id}_${f}`]);
  return family ? { id, family } : { id: 'origine', family: 'lame' };
}

/** Découpe les trois planches, une fois chargées. */
export function cutHeroes(scene: Phaser.Scene, sheet: (id: string) => string): void {
  for (const kind of Object.keys(ALL) as Kind[]) {
    const tex = scene.textures.get(sheet(kind));
    for (const [key, n] of Object.entries(ALL[kind])) if (!key.endsWith('_place')) for (let i = 0; i < n.length; i += 6) tex.add(`${key}/${i / 6}`, 0, n[i]!, n[i + 1]!, n[i + 2]!, n[i + 3]!);
  }
}
/** Pose l'image `i` de `key`, son point d'appui en (x, y). `lift` : pivot remonté au-dessus des pieds. */
export function show(img: Img, kind: Kind, key: string, i: number, x: number, y: number, lift = 0): void {
  const n = ALL[kind][key]!, k = i * 6;
  img.setFrame(`${key}/${i}`).setOrigin(n[k + 4]! / n[k + 2]!, (n[k + 5]! - lift) / n[k + 3]!).setPosition(Math.round(x), Math.round(y)).setScale(ZOOM).setVisible(true);
}
export { lookKey };

/** La monture dessinée : une couche sous le cavalier, une devant lui. Renvoie sa direction au héros. */
export function wearMount(scene: Phaser.Scene, rig: MountRig, sheet: string, facingOf: (x: number, y: number, was: number) => number): { dir: number; running: boolean } {
  const guts = rig as unknown as { id: string | null; root: Phaser.GameObjects.Container; phase: number; run: number };
  const back = scene.add.image(0, 0, sheet).setVisible(false), front = scene.add.image(0, 0, sheet).setVisible(false), state = { dir: 0, running: false };
  const old = { set: rig.set.bind(rig), pose: rig.pose.bind(rig), tint: rig.tint.bind(rig) };
  let was: { x: number; y: number } | null = null;
  rig.set = (id) => { old.set(id); if (id === null) { back.setVisible(false); front.setVisible(false); was = null; } };
  rig.tint = (color) => { old.tint(color); for (const im of [back, front]) if (color === null) im.clearTint(); else im.setTint(color); };
  rig.pose = (o) => {
    // L'ancien pantin garde la cadence des pas et le côté : bruits, traces et poussière les lisent.
    const seat = old.pose(o), id = guts.id!;
    guts.root.setVisible(false);
    if (was && o.speed > 8) { const dx = o.x - was.x, dy = o.y - was.y, l = Math.hypot(dx, dy); if (l > 0.2 && l < 60) state.dir = facingOf(dx / l, dy / l, state.dir); }
    was = { x: o.x, y: o.y };
    state.running = guts.run > 0.4;
    const i = state.dir * 10 + (o.air > 0 ? 5 : state.running ? 4 + (Math.floor((guts.phase / (Math.PI * 2)) * 6) % 6) : Math.floor(o.clock * 4) % 4), place = ALL.montures[`${id}_place`]!, y = o.y - o.lift;
    show(back, 'montures', id, i * 2, o.x, y); back.setDepth(o.depth);
    show(front, 'montures', id, i * 2 + 1, o.x, y); front.setDepth(o.depth + 1.1);
    return { ...seat, x: Math.round(o.x + place[i * 2]! * ZOOM), y: Math.round(y + place[i * 2 + 1]! * ZOOM), angle: 0 };
  };
  return state;
}

// --- Images pour les menus ---------------------------------------------------------------------
const loaded = new Map<Kind, Promise<HTMLImageElement>>();
const picture = (kind: Kind) => { let p = loaded.get(kind); if (!p) { const i = new Image(); i.src = URLS[kind]; loaded.set(kind, (p = i.decode().then(() => i))); } return p; };
type Piece = { kind: Kind; key: string; i: number; x: number; y: number };
const NIGHT = '#0c0a18';
/** Une toile à la taille des pixels dessinés ; la feuille de style l'agrandit d'un nombre entier de fois. */
function board(w: number, h: number, pieces: Piece[], hidden: boolean): HTMLCanvasElement {
  const to = document.createElement('canvas'), c = to.getContext('2d')!;
  to.width = w; to.height = h;
  void Promise.all(pieces.map((p) => picture(p.kind))).then((sheets) => {
    pieces.forEach(({ kind, key, i, x, y }, k) => { const n = ALL[kind][key]!.slice(i * 6, i * 6 + 6) as [number, number, number, number, number, number]; c.drawImage(sheets[k]!, n[0], n[1], n[2], n[3], Math.round(x - n[4]), Math.round(y - n[5]), n[2], n[3]); });
    if (hidden) { c.globalCompositeOperation = 'source-in'; c.fillStyle = NIGHT; c.fillRect(0, 0, w, h); }
  });
  return to;
}
/** Le milieu d'une image, pour la centrer. */
const middle = (kind: Kind, key: string, i: number, w: number, h: number): Piece => { const n = ALL[kind][key]!, k = i * 6; return { kind, key, i, x: w / 2 - n[k + 2]! / 2 + n[k + 4]!, y: h / 2 - n[k + 3]! / 2 + n[k + 5]! }; };

/** Le héros en pied, avec sa tenue et son arme. `back` : de dos. */
export function heroPortrait(outfit: string, arm: { type: string; id: string | null } | null, back = false, hidden = false): HTMLCanvasElement {
  const family = FAMILIES[arm?.type ?? 'briselame']!, i = step(back ? 2 : 0, 0), key = lookKey(outfit, family);
  if (!arm) return board(60, 64, [middle('heros', key, i, 60, 64)], hidden);
  const at = { i, x: 44, y: 62 }, id = arm.type === 'parapluie' ? 'parapluie' : arm.id ?? 'origine';
  return board(88, 70, [{ kind: 'heros', key, ...at }, { kind: 'armes', key: `${id}_${family}`, ...at }], hidden);
}
/** Une arme seule, pour sa vignette. */
export const armPortrait = (type: string, id: string | null, hidden = false): HTMLCanvasElement => board(60, 64, [middle('armes', `${type === 'parapluie' ? 'parapluie' : id ?? 'origine'}_${FAMILIES[type]!}_vignette`, 0, 60, 64)], hidden);
export const mountPortrait = (id: string, hidden = false): HTMLCanvasElement => board(76, 90, [middle('montures', id, 0, 76, 90)], hidden);

/** Un héros au repos, animé, pour les écrans hors du jeu. */
export function idleHero(id: string): HTMLCanvasElement {
  const to = document.createElement('canvas'), c = to.getContext('2d')!, family = FAMILIES[id] ?? 'lame', key = lookKey(id, family), n = ALL.heros[key]!, a = ALL.armes[`origine_${family}`]!;
  to.width = 96; to.height = 84;
  void Promise.all([picture('heros'), picture('armes')]).then(([body, arm]) => {
    let seen = false, was = -1;
    const draw = (now: number) => {
      if (to.isConnected) seen = true; else if (seen) return;
      const i = Math.floor(now / 225) % 4;
      if (i !== was) { was = i; c.clearRect(0, 0, 96, 84); for (const [im, q] of [[body, n], [arm, a]] as const) { const k = i * 6; c.drawImage(im, q[k]!, q[k + 1]!, q[k + 2]!, q[k + 3]!, 48 - q[k + 4]!, 64 - q[k + 5]!, q[k + 2]!, q[k + 3]!); } }
      if (seen || now - born < 10000) requestAnimationFrame(draw);
    }, born = performance.now();
    requestAnimationFrame(draw);
  });
  return to;
}
