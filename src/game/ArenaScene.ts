import Phaser from 'phaser';
import type { Sfx } from '../audio/sfx';
import type { Element } from '../core/elements';
import { compare } from '../core/gear';
import { Character, type HeroStats } from '../core/items';
import { TILE } from '../core/map';
import { Rng } from '../core/rng';
import { human, PASS, type Act, type Actor } from '../core/life';
import { additions, standing } from '../core/quests';
import { type Building, buildCost, generateVillage, neighbour } from '../core/village';
import { person, sayText } from '../i18n/village';
import { canPay } from '../core/crafting';
import type { Enemy, Hazard, Mark, Minion, Rune, Storm } from '../core/types';
import { FISSURE, HARVEST, ICE, SNARE, SNEEZE, STEP, World, ZENITH, volley } from '../core/world';
import { height } from '../core/jump';
import type { Run } from '../core/challenge';
import { generateLair, generateZone, stageAt, stageFor, stretchAt, type Zone } from '../core/zone';
import { DATA } from '../data';
import type { DamageType, Minor } from '../data/schemas';
import { fill, T } from '../i18n';
import { itemName, materialsText } from '../i18n/items';
import type { Hud } from '../ui/hud';
import { itemFrame } from '../ui/panels';
import type { Bindings } from './bindings';
import { Input } from './input';
import type { DamageNumbers } from './settings';
import { BOMB } from '../core/champions';
import { toScreen, toWorld } from './iso';
import type { Stand } from '../core/events';
import type { Scene } from '../core/scenes';
import { diggable, onCourt, resting, scoops, signal } from '../core/shore';
import { warmth } from '../core/winter';
import { HOUSE, makeVillage } from './village-art';
import { COVER } from '../core/boss';
import { HEAT } from '../core/summer';
import { makeBeachTextures } from './beach-art';
import { makeSceneTextures } from './scene-art';
import { makePoolTextures } from './pool-art';
import { makeGadgetTextures } from './gadget-art';
import { makeNatureTextures } from './nature-art';
import { BossRig, LOSSES, makeBossFx } from './boss-rig';
import { makeMonsters } from './monster-art';
import { MonsterRigs } from './monster-rig';
import { MoveBlend, phaseSeconds } from './hero-moves';
import { DUSK, GLOW, makeShadowArt, makeSilhouette, NIGHT, ShadowView } from './shadow-view';
import { FLAIRS, HeroTrail, makeHeroFx, type Flair } from './hero-fx';
import { HERO_SIZE, HeroRig, makeHeroParts } from './hero-rig';
import { makeMounts } from './mount-art';
import { makeArms, type Stock } from './arm-art';
import { OUTFITS } from './outfit-art';
import { MountRig } from './mount-rig';
import { NatureView, Scarf } from './nature-view';
import { makeSkyTextures, SkyView, type WeatherId } from './sky-view';
import { GadgetView } from './gadget-view';
import { BELLS, makeSecretTextures } from './secret-art';
import { bounds, SecretView } from './secret-view';
import { WHISTLE } from '../core/lifeguard';
import { HolidayView } from './holiday-view';
import { PoolView } from './pool-view';
import { makeSnowTextures } from './snow-art';
import { FENCE, makeFences } from './fence-art';
import { DangerLayer } from './danger-view';
import { DIGIT, makeBlinks, makeDigits, makeFloor, makeTextures } from './textures';
import { dressTextures, faceOf, gait, ICON_SHEET, loadDragons, makeRoomFloor, wearDragons, type Hosts } from '../dragon';

const DANGER = 0xff5a1f;
/** Étincelles des Dons. */
const EMBER = 0xffc4f4;
const FLOOR_DEPTH = -100000;
/** Réserve d'arrêts sur image, en secondes, et ce qui en revient par seconde. */
const BREATH = { max: 0.15, back: 0.06, packed: 0.015, least: 0.018 };
/** Taille à laquelle les chiffres sont dessinés : ensuite, on ne fait que les agrandir ou les réduire. */
const NUMBER = 34;
const RARITY_COLORS = { normal: '#ffffff', magic: '#8fb4ff', rare: '#ffe27a', set: '#b9f26b', unique: '#5fe0c0' };
/** Couleur des éclats selon le monstre vaincu. */
const DEBRIS: Record<string, number> = { tambour: 0x6f8be0, compost: 0xc08a52, igloo: 0xe3eefb, crabe: 0xd8577f, noix: 0x8a5a3a, mouette: 0xffffff, meduse: 0xb99af0, barbecue: 0x4d6fa8, bouee: 0xffd94f, chateau: 0xe8c88e, cornet: 0xffc4da, bernard: 0xd8577f, maurice: 0x8296b4, odile: 0x7d70b8, navet: 0xa66bd1, escargot: 0x7d6bb0, courge: 0xe8b955, epouvantail: 0xd8b04c, luciole: 0xb8f07a, congere: 0x7cc6ea, pissenlit: 0xf3f0ff, vesse: 0xd9cba4, boule: 0xf2f8ff, pingouin: 0x5a6aa0, renard: 0xcfd4ea, marmotte: 0xa37452, bonhomme: 0xf2f8ff, thermos: 0x4b86b8, atchoum: 0xa7c3e2, navet_dor: 0xf7cf4a, rhubarbe: 0xc4478c, taupin: 0x8a6d9c };
const ELEMENT_COLORS: Record<Element, number> = { cold: 0x9be7ff, lightning: 0xffee5c, poison: 0x8ed63f };
const elemental = (type: DamageType | undefined): Element | null => (type === 'cold' || type === 'lightning' || type === 'poison' ? type : null);
const PER_BOSS = DATA.zones.potager!.zonesPerBoss;

/** Décor de chaque région : bordure des salles, hauteur de son pied, rocher, et éclats quand un boss se cogne. */
const LOOKS: Record<string, { wall: string; foot: number; rock: string; chips: number }> = {
  potager: { wall: 'haie', foot: 71 / 104, rock: 'rock', chips: 0x6fb872 },
  neiges: { wall: 'haie_neiges', foot: 83 / 116, rock: 'rock_neiges', chips: 0xf2f8ff },
  plage: { wall: 'haie_plage', foot: 79 / 112, rock: 'rock_plage', chips: 0xe9cfa0 },
};
const lookOf = (id: string | undefined) => LOOKS[id ?? ''] ?? LOOKS.potager!;

/** Outil de chaque occupation, et sa place à côté du personnage. */
const TOOLS: Partial<Record<Act, readonly [string, number, number]>> = { balaie: ['balai', 22, -28], arrose: ['arrosoir', 26, -26], graines: ['sac', 18, -22], goute: ['louche', 22, -32], luth: ['luth', 6, -20], mange: ['bol', 10, -24], bronze: ['coco', 19, -26] };
/** Lumière du refuge, dans l'ordre des passages. Au soir et la nuit, fenêtres et lanternes s'allument. */
const HOURS = [{ color: 0xffffff, alpha: 0, lit: false }, { color: 0xb0609a, alpha: 0.17, lit: true }, { color: 0x141450, alpha: 0.48, lit: true }, { color: 0xfff0b8, alpha: 0.16, lit: false }];

/** Chemins du refuge : du puits à chaque porte, à l'entrée et au portail. */
function trodden(zone: Zone, i: number, j: number): boolean {
  const { well, places } = zone.village!, x = (i + 0.5) * TILE, y = (j + 0.5) * TILE;
  return [...places.map((p) => p.npc), zone.start, zone.exit].some((to) => {
    const dx = to.x - well.x, dy = to.y - well.y;
    const k = Math.max(0, Math.min(1, ((x - well.x) * dx + (y - well.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - well.x - dx * k, y - well.y - dy * k) < TILE * 0.62;
  }) || Math.hypot(x - well.x, y - well.y) < TILE * 1.6;
}

interface EnemyView {
  body: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  flash: number;
  seen: boolean;
  /** Décalage à l'écran d'un ennemi secoué par une flèche. Purement visuel. */
  shoveX: number;
  shoveY: number;
  /** Dormait-il à l'image d'avant ? Et l'humeur qu'il montre. Purement visuel. */
  slept?: boolean;
  /** L'image du moment, paupières mises à part. */
  look?: string;
  mood?: { kind: 'surprise' | 'rire' | 'peur'; t: number } | null;
  /** Hauteur et vitesse d'un ennemi soulevé par une explosion d'encre. Purement visuel. */
  toss: number;
  tossSpeed: number;
  /** Gelée : le corps s'écrase puis rebondit après un coup. Secondes depuis le choc, et force. */
  jolt: number;
  joltForce: number;
  /** Angle de ce qui roule sur soi-même. */
  roll?: number;
  /** Bascule du corps dans le sens du coup, en degrés. */
  tilt: number;
  /** Flèches plantées dans le corps. */
  stuck: { x: number; h: number; angle: number; t: number }[];
}

/** Durée de l'entrée en scène d'un boss, en secondes. */
const INTRO = 2.8;
/** Durée de sa sortie. */
const FAREWELL = 3.4;

/** Traînée de chaque tir : couleur, largeur et durée. */
const TAILS: Record<string, { color: number; width: number; time: number; core?: number }> = {
  tir_vif: { color: 0x7fdcc0, width: 9, time: 0.12 },
  volee: { color: 0x7fdcc0, width: 9, time: 0.14 },
  ricochet: { color: 0xb8ffe6, width: 11, time: 0.34 },
  perce_vent: { color: 0xffe27a, width: 26, time: 0.24 },
  trait_plume: { color: 0x3d4194, width: 15, time: 0.15, core: 0xc9b6ff },
  rature: { color: 0x2b2f77, width: 74, time: 0.3, core: 0x5a5fc0 },
};
const TAIL = TAILS.tir_vif!;
/** Encre : bleu nuit et lilas. */
const INK_DARK = 0x2b2f77, INK_LIGHT = 0xc9b6ff;
const isInk = (skill: string): boolean => skill === 'encre' || DATA.heroes.encriere!.skills.includes(skill);
const isShade = (skill: string): boolean => skill === 'ombre' || DATA.heroes.faucheuse!.skills.includes(skill);
const isArrow = (skill: string): boolean => { if (isInk(skill) || isShade(skill)) return false; const k = DATA.skills[skill]?.kind; return k === 'shot' || k === 'vault'; };

export class ArenaScene extends Phaser.Scene {
  world!: World;
  paused = true;
  shake = 1;
  /** Taille des étiquettes au sol, et chiffres de dégâts à montrer. */
  uiScale = 1;
  numbersShown: DamageNumbers = 'all';
  showHitboxes = false;
  seed = Date.now() % 100000;

  private controls!: Input;
  private acc = 0;
  private clock = 0;
  private heroKey = 'hero';
  /** Apparence choisie pour l'arme en main, ou null pour son dessin d'origine. */
  private armKey: string | null = null;
  /** Boss dont le Don attend d'être montré, et étincelles en vol vers le héros. */
  private award: string | null = null;
  private readonly embers: { x: number; y: number; t: number; wait: number; side: number }[] = [];
  private shell!: Phaser.GameObjects.Image;
  /** Le boss a fini sa sortie : son pouvoir peut se dévoiler. */
  onAward: (boss: string) => void = () => {};
  private nature!: NatureView;
  private scarf!: Scarf;
  weather!: SkyView;
  /** Délai avant qu'un monstre se moque ou s'affole de nouveau. */
  private gossip = 0;
  onThunder: () => void = () => {};
  /** Temps passé sans bouger ni frapper. */
  private idle = 0;
  private hero!: HeroRig;
  private readonly moves = new MoveBlend();
  private readonly heroTrail = new HeroTrail();
  private anger!: Phaser.GameObjects.Image;
  private said = '-';
  /** Silhouettes : temps avant la prochaine. Et la phase déjà fêtée de la compétence en cours. */
  private ghostIn = 0;
  private flaired = '';
  /** Se tient-il prêt ? Et le moulinet qu'il fait quand le combat est fini. */
  private ready = false;
  private twirl = 0;
  private bossRig!: BossRig;
  private monsterRigs!: MonsterRigs;
  /** Entrée en scène d'un boss, une fois par boss et par partie ouverte. Le combat attend. */
  private intro: { kind: string; x: number; y: number; t: number; cue: number } | null = null;
  private readonly met = new Set<string>();
  /** Réplique du boss : sa bulle, le temps qu'il lui reste, et le silence avant la prochaine. */
  private bossSay!: Phaser.GameObjects.Text;
  private talk = { t: 0, quiet: 6, last: '' };
  /** Le boss vaincu, qui s'en va. Il n'existe plus que pour l'œil. */
  private farewell: { kind: string; key: string; x: number; y: number; phase: number; flip: boolean; t: number; cue: number; img: Phaser.GameObjects.Image } | null = null;
  private heroShadow!: Phaser.GameObjects.Image;
  private mount!: MountRig;
  /** Le bond pour se mettre en selle, de 1 à 0. */
  private saddling = 0;
  private sword!: Phaser.GameObjects.Image;
  private marks!: Phaser.GameObjects.Graphics;
  private fx!: Phaser.GameObjects.Graphics;
  /** Flaques, sous les annonces de danger. */
  private ink!: Phaser.GameObjects.Graphics;
  private runeImages: Phaser.GameObjects.Image[] = [];
  private pets: Phaser.GameObjects.Image[] = [];
  private views = new Map<number, EnemyView>();
  private free: EnemyView[] = [];
  private danger!: DangerLayer;
  /** Signes d'élément au centre des dangers, blocs de glace et éclairs. */
  private signs: Phaser.GameObjects.Image[] = [];
  private signCount = 0;
  private ice: Phaser.GameObjects.Image[] = [];
  private iceCount = 0;
  private bombs: Phaser.GameObjects.Image[] = [];
  private plates: Phaser.GameObjects.Image[] = [];
  private plateCount = 0;
  private arcs: { from: { x: number; y: number }; to: { x: number; y: number }; high: number; t: number; seed: number; thin?: boolean }[] = [];
  private bolts: Phaser.GameObjects.Image[] = [];
  private tails: { x: number; y: number; t: number }[][] = [];
  private planted: Phaser.GameObjects.Image[] = [];
  private plantedCount = 0;
  /** Recul de l'arc après un tir, de 1 à 0. */
  private recoil = 0;
  /** Posture du héros : inclinaison, étirement et avancée à l'écran, qui suivent ses gestes. */
  private pose = { lean: 0, wide: 1, tall: 1, push: 0 };
  /** Héros bousculé par un coup, et écrasement à l'atterrissage. */
  private heroShove = { x: 0, y: 0 };
  private landing = 0;
  /** Ralenti en cours, en secondes réelles, et vitesse du jeu pendant ce temps. */
  private slow = { t: 0, speed: 1 };
  /** Arrêt sur image : tout se fige, sauf la caméra. `rest` évite de hacher les coups légers en rafale. */
  private stop = 0;
  private rest = 0;
  /** Temps d'arrêt encore permis. Il se vide à chaque impact et remonte doucement : seul un coup isolé fige l'image, pas une mêlée. */
  private breath = BREATH.max;
  /** Morts rapprochées : chacune sonne un peu plus haut que la précédente. */
  private streak = { n: 0, t: 0 };
  private marked: Record<'fissure' | 'fleur' | 'piege' | 'givre_sol', Phaser.GameObjects.Image[]> = { fissure: [], fleur: [], piege: [], givre_sol: [] };
  character = new Character(DATA);
  /** Avancée de la partie : zones et boss dans l'ordre. */
  stage = 0;
  level = 1;
  arena = false;
  /** Au refuge. `stage` est alors la prochaine étape, pas encore commencée. */
  village = false;
  /** Défi en cours : c'est lui qui fait avancer son monde. */
  run: Run | null = null;
  deaths = 0;
  private scenery: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  private walls: Phaser.GameObjects.Image[] = [];
  private chests: Phaser.GameObjects.Image[] = [];
  private altar: { img: Phaser.GameObjects.Image } | null = null;
  /** Neiges : boule géante (neige, ombre, fentes), feu de camp, coureur et son drapeau. */
  /** Parasols de la Plage, avec l'ombre qu'ils suivent. `hop` : temps d'envol restant. */
  private parasols: { s: { x: number; y: number; r: number }; shade: Phaser.GameObjects.Image; top: Phaser.GameObjects.Image; towel: Phaser.GameObjects.Image; hop: number; fromX: number; fromY: number }[] = [];
  private holiday!: HolidayView;
  private pool!: PoolView;
  private readonly gadgets = new GadgetView();
  private night!: ShadowView;
  private readonly secrets = new SecretView();
  /** Dernier mot compté par Maurice : un, deux, trois. */
  private counted = -1;
  private puddles: Phaser.GameObjects.Image[] = [];
  private strikes = -9;
  private toc = 0;
  private winter: { ball?: Phaser.GameObjects.Image[]; camp?: Phaser.GameObjects.Image; runner?: Phaser.GameObjects.Image; flag?: Phaser.GameObjects.Image } = {};
  /** Plage : chariot et son fanion, otarie, ballon et filet, détecteur, croix et trous. */
  private shore: { cart?: Phaser.GameObjects.Image; shade?: Phaser.GameObjects.Image; seal?: Phaser.GameObjects.Image; ball?: Phaser.GameObjects.Image; detector?: Phaser.GameObjects.Image; holes?: Phaser.GameObjects.Image[]; beep: number } = { beep: 0 };
  private floorKeys: string[] = [];
  /** Situations : panier de l'embuscade, et barrages avec leur hauteur (0 rentrés, 1 dressés). */
  private readonly falling = new Map<number, number>();
  private sets: { s: Scene; bait?: Phaser.GameObjects.Image; bars: Phaser.GameObjects.Image[]; up: number }[] = [];
  /** Refuge : maisons, habitants et leurs étiquettes. */
  private homes: { id: Building; x: number; y: number; house: Phaser.GameObjects.Image; npc: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; bang: Phaser.GameObjects.Text }[] = [];
  private folk: { a: Actor; img: Phaser.GameObjects.Image; tool: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; say: Phaser.GameObjects.Text; bang: Phaser.GameObjects.Text }[] = [];
  /** Animaux et objets perdus de la zone. */
  private lost: { x: number; y: number; img: Phaser.GameObjects.Image }[] = [];
  /** Outils des habitants, décor qui bouge et lumières du refuge. */
  private props: Partial<Record<'marteau' | 'chaudron' | 'enclume' | 'ballon' | 'marmite' | 'foyer' | 'balle', Phaser.GameObjects.Image>> = {};
  private stars: Phaser.GameObjects.Image[] = [];
  private halos: { img: Phaser.GameObjects.Image; of: Building | null }[] = [];
  /** Moineaux : posés, ou en vol jusqu'à `up` secondes. */
  private birds: { img: Phaser.GameObjects.Image; x: number; y: number; up: number; dx: number; dy: number; wait: number }[] = [];
  private flyers: { img: Phaser.GameObjects.Image; x: number; y: number; phase: number }[] = [];
  private sky: Phaser.GameObjects.Rectangle | null = null;
  private strike = 0;
  private gate: Phaser.GameObjects.Text | null = null;
  private attackHeld = false;
  private glow: Phaser.GameObjects.Image | null = null;
  private drops = new Map<number, { icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; stats: HeroStats | null }>();
  /** Textes qui jaillissent. Les dégâts utilisent des chiffres déjà dessinés (`digits`) : écrire un vrai texte à chaque coup faisait sauter des images. */
  private numbers: { text: Phaser.GameObjects.Text | Phaser.GameObjects.BitmapText; digits: boolean; w: number; h: number; t: number; y: number; age: number; size: number }[] = [];
  private chunks: { img: Phaser.GameObjects.Image; t: number; x: number; y: number; vx: number; vy: number; h: number; vh: number }[] = [];
  private sunbeams: { x: number; y: number; t: number }[] = [];
  private swings: { x: number; y: number; angle: number; half: number; range: number; t: number; life: number; heavy: boolean; special: boolean; /** Sens du balayage. */ dir: 1 | -1; /** Coup d'ombre. */ dark?: boolean }[] = [];
  /** Images éphémères : éclats, poussière, silhouettes, corps projetés. */
  private sprites: { img: Phaser.GameObjects.Image; t: number; life: number; x: number; y: number; h: number; vx: number; vy: number; vh: number; spin: number; from: number; to: number; alpha: number }[] = [];
  /** Fissures laissées au sol. */
  private cracks: { lines: { x: number; y: number }[][]; t: number; life: number; /** Sillon de patin, clair et net. */ groove?: boolean }[] = [];
  /** Combo en cours : réactions, dégâts et temps depuis la dernière. */
  private combo = { n: 0, total: 0, idle: 0, x: 0, y: 0 };
  private punch = 0;
  private kickX = 0;
  private kickY = 0;
  private trail = 0;
  private waves: { x: number; y: number; r: number; t: number; color: number }[] = [];
  private impacts: { x: number; y: number; r: number; t: number; color: number }[] = [];
  private heroFlash = 0;
  private flash = 0;
  onReady: () => void = () => {};
  onExit: () => void = () => {};
  /** Le héros s'adresse à un habitant du refuge. */
  onTalk: (id: string) => void = () => {};

  constructor(private readonly sfx: Sfx, private readonly hud: Hud, private readonly bindings: Bindings) {
    super('arena');
  }

  preload(): void { loadDragons(this); }

  create(): void {
    makeTextures(this);
    makeSnowTextures(this);
    makeFences(this);
    makeBeachTextures(this);
    makeSceneTextures(this);
    makeMonsters(this);
    makePoolTextures(this);
    makeGadgetTextures(this);
    makeSecretTextures(this);
    makeVillage(this);
    makeNatureTextures(this);
    makeSkyTextures(this);
    makeHeroFx(this);
    makeShadowArt(this);
    this.night = new ShadowView(this, (key, x, y, o) => this.sprite(key, x, y, o));
    makeBossFx(this);
    makeBlinks(this);
    dressTextures(this);
    this.controls = new Input(this.game.canvas, this.bindings);
    this.cameras.main.setBackgroundColor('#2a2348');
    this.marks = this.add.graphics().setDepth(FLOOR_DEPTH + 1);
    this.fx = this.add.graphics().setDepth(100000);
    this.danger = new DangerLayer(this, FLOOR_DEPTH);
    this.holiday = new HolidayView(this, (key, x, y, o) => this.sprite(key, x, y, o), FLOOR_DEPTH);
    this.pool = new PoolView(this);
    this.nature = new NatureView(this, FLOOR_DEPTH);
    this.scarf = new Scarf(this);
    this.weather = new SkyView(this, FLOOR_DEPTH);
    this.weather.onStrike = () => this.onThunder();
    this.ink = this.add.graphics().setDepth(FLOOR_DEPTH + 0.35);
    this.heroShadow = this.add.image(0, 0, 'shadow').setDepth(FLOOR_DEPTH + 2);
    makeHeroParts(this);
    makeMounts(this);
    makeArms(this);
    makeSilhouette(this);
    this.mount = new MountRig(this);
    this.hero = new HeroRig(this);
    this.bossRig = new BossRig(this);
    this.monsterRigs = new MonsterRigs(this);
    this.anger = this.add.image(0, 0, 'colere').setDepth(98950).setVisible(false);
    this.bossSay = this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: '17px', color: '#2b1d3a', backgroundColor: '#fff8ee', padding: { x: 11, y: 6 }, align: 'center', wordWrap: { width: 260 } }).setOrigin(0.5, 1).setDepth(150001).setVisible(false);
    window.addEventListener('keydown', (e) => { if (this.intro && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) this.intro.t = INTRO; });
    this.sword = this.add.image(0, 0, 'sword').setOrigin(0.05, 0.5);
    wearDragons(this, this as unknown as Hosts, [this.ink, this.marks, this.fx, ...this.danger.pens, ...this.weather.pens]);
    this.shell = this.add.image(0, 0, 'coquille_heros').setOrigin(0.5, 0.94).setVisible(false);
    for (let i = 0; i < 300; i++) { this.bolts.push(this.add.image(0, 0, 'bolt').setVisible(false)); this.tails.push([]); }
    for (let i = 0; i < 80; i++) this.planted.push(this.add.image(0, 0, 'fleche_plantee').setOrigin(1, 0.5).setVisible(false));
    for (let i = 0; i < 40; i++) {
      const text = this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: `${NUMBER}px`, stroke: '#2b1d3a', strokeThickness: 7 })
        .setOrigin(0.5).setDepth(200000).setVisible(false);
      this.numbers.push({ text, digits: false, w: 0, h: 0, t: 0, y: 0, age: 0, size: 1 });
    }
    makeDigits(this, NUMBER);
    this.cache.bitmapFont.add('chiffres', Phaser.GameObjects.RetroFont.Parse(this, { image: 'chiffres', width: DIGIT.w, height: DIGIT.h, chars: '0123456789', charsPerRow: 10, 'offset.x': 0, 'offset.y': 0, 'spacing.x': 0, 'spacing.y': 0, lineSpacing: 0 }));
    for (let i = 0; i < 60; i++) {
      const text = this.add.bitmapText(0, 0, 'chiffres', '').setLetterSpacing(DIGIT.step - DIGIT.w).setOrigin(0.5).setDepth(200000).setVisible(false);
      this.numbers.push({ text, digits: true, w: 0, h: DIGIT.h, t: 0, y: 0, age: 0, size: 1 });
    }
    for (let i = 0; i < 160; i++) {
      const img = this.add.image(0, 0, 'chunk').setVisible(false);
      this.chunks.push({ img, t: 0, x: 0, y: 0, vx: 0, vy: 0, h: 0, vh: 0 });
    }
    for (let i = 0; i < 320; i++) {
      this.sprites.push({ img: this.add.image(0, 0, 'eclat').setVisible(false), t: 0, life: 1, x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, spin: 0, from: 1, to: 1, alpha: 1 });
    }
    this.restart(this.seed);
    this.onReady();
  }

  get input_(): Input {
    return this.controls;
  }

  /** Lance une zone, l'antre du boss ou l'arène d'entraînement. Le personnage est conservé. */
  restart(seed: number, options: { stage?: number; level?: number; arena?: boolean; boss?: boolean; village?: boolean; weather?: WeatherId; run?: Run } = {}): void {
    const run = this.run = options.run ?? null;
    this.seed = seed;
    this.village = options.village ?? false;
    this.arena = !this.village && !run && (options.arena ?? this.arena);
    this.character.village.here = this.village;
    if (options.stage !== undefined) this.stage = options.stage;
    else if (!this.arena && options.level !== undefined) this.stage = stageFor(options.level, PER_BOSS, options.boss);
    const stage = stageAt(this.stage, PER_BOSS);
    this.level = run ? run.world.level : this.arena ? options.level ?? this.level : stage.level;
    this.deaths = 0;
    const filter = this.world?.lootFilter;
    const region = run?.world.zone?.id ?? stretchAt(DATA, this.level).zone;
    const zone = run ? run.world.zone! : this.village ? generateVillage(DATA, this.character) : this.arena ? undefined : stage.boss ? generateLair(DATA, region, seed, this.level) : generateZone(DATA, region, seed, this.level, this.character.village.risk);
    this.world = run?.world ?? new World(DATA, seed, { zone, level: this.level, character: this.character });
    if (filter) this.world.lootFilter = filter;
    for (const [id, v] of this.views) this.release(id, v);
    this.monsterRigs.clear();
    for (const o of this.scenery) o.destroy();
    for (const v of this.drops.values()) { v.icon.destroy(); v.label.destroy(); }
    this.drops.clear();
    for (const key of this.floorKeys) this.textures.remove(key);
    for (const h of this.homes) { h.label.destroy(); h.bang.destroy(); }
    for (const f of this.folk) for (const o of [f.img, f.tool, f.shadow, f.label, f.say, f.bang]) o.destroy();
    this.lost.length = this.stars.length = this.halos.length = this.flyers.length = this.birds.length = 0;
    this.props = {};
    this.sky?.destroy();
    this.sky = null;
    this.gate?.destroy();
    this.gate = null;
    this.homes.length = this.folk.length = 0;
    this.scenery.length = 0;
    this.walls.length = 0;
    this.chests.length = 0;
    this.altar = null;
    this.winter = {};
    this.shore = { beep: 0 };
    this.parasols.length = 0;
    this.sets.length = 0;
    this.falling.clear();
    this.floorKeys.length = 0;
    this.glow = null;
    for (const o of this.world.obstacles) {
      if (o.bare) continue;
      const p = toScreen(o.x, o.y);
      this.place(this.arena || this.village ? 'rock' : lookOf(region).rock, o.x, o.y).setOrigin(0.5, 0.66).setScale((o.r * 2.6) / 92).setDepth(p.y);
    }
    if (zone) this.drawZone(zone);
    else this.place(makeFloor(this), 0, 0).setDepth(FLOOR_DEPTH);
    this.nature.settle(this.village ? null : zone ?? null, seed, this.walls, (key, x, y) => this.place(key, x, y));
    this.weather.settle(this.village ? null : zone ?? null, seed, (key, x, y) => this.place(key, x, y), FLOOR_DEPTH, options.weather);
    this.nature.wind = this.weather.weather.wind; this.nature.dry = this.weather.weather.dry;
    for (const n of this.numbers) n.text.setVisible(false);
    for (const c of this.chunks) c.img.setVisible(false);
    for (const n of this.numbers) n.t = 0;
    for (const c of this.chunks) c.t = 0;
    for (const p of this.sprites) { p.t = 0; p.img.setVisible(false); }
    this.cracks.length = 0;
    this.punch = this.kickX = this.kickY = this.flash = 0;
    this.combo.n = this.combo.total = 0;
    this.swings.length = this.sunbeams.length = 0;
    this.night.clear();
    this.hero.reset(); this.moves.reset(); this.bossRig.reset(); this.heroTrail.clear(); this.flaired = ''; this.twirl = 0; this.ready = false; this.endIntro(); this.farewell?.img.destroy(); this.farewell = null; this.talk = { t: 0, quiet: 6, last: '' }; this.bossSay.setVisible(false); this.idle = 0;
    this.impacts.length = this.waves.length = this.arcs.length = 0;
    for (const t of this.tails) t.length = 0;
    this.recoil = this.landing = this.heroShove.x = this.heroShove.y = this.slow.t = this.streak.n = this.stop = this.rest = 0;
    this.breath = BREATH.max;
    this.embers.length = 0;
    this.acc = 0;
    if (zone?.village) this.drawVillage(zone);
    // Le clic qui a mené ici ne doit pas aussi ouvrir une conversation.
    this.attackHeld = true;
  }

  /** Change de héros. La zone est à relancer ensuite. */
  play(character: Character): void {
    this.character = character;
    this.award = null;
    this.outfit();
  }

  /** Silhouette et arme du style porté. L'aventurier garde la même tête avec tous les styles. */
  outfit(): void {
    const { kin: id, adventure } = this.character;
    this.heroKey = id === 'briselame' ? 'hero' : `hero_${id}`;
    this.hero.set(adventure ? `tenue_${this.character.wardrobe.outfit}` : this.heroKey);
    const look = this.character.wardrobe.weapons[id];
    this.armKey = look ? `arme_${look}` : null;
    this.sword.setTexture(this.armKey ?? (id === 'tisse_vent' ? 'bow' : id === 'encriere' ? 'plume' : id === 'faucheuse' ? 'faux' : 'sword')).setOrigin(id === 'tisse_vent' ? 0.1 : id === 'faucheuse' ? 0.3 : 0.05, id === 'faucheuse' ? 0.7 : 0.5).setAlpha(1);
  }

  /** Élément de décor, détruit au changement de zone. */
  private place(key: string, x: number, y: number): Phaser.GameObjects.Image {
    const p = toScreen(x, y);
    const image = this.add.image(p.x, p.y, key);
    this.scenery.push(image);
    return image;
  }

  /** Haie d'une case. Seules celles qui bordent une case libre se voient. */
  private hedge(zone: Zone, tx: number, ty: number): void {
    if (!zone.map.isSolid(tx, ty) || zone.map.isLow(tx, ty)) return;
    let edge = false;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) edge ||= !zone.map.isSolid(tx + i, ty + j);
    if (!edge) return;
    const look = lookOf(zone.id), wall = this.place(look.wall, (tx + 0.5) * TILE, (ty + 0.5) * TILE);
    this.walls.push(wall.setOrigin(0.5, look.foot).setDepth(wall.y));
  }

  private wallAt(tx: number, ty: number): Phaser.GameObjects.Image | null {
    const p = toScreen((tx + 0.5) * TILE, (ty + 0.5) * TILE);
    return this.walls.find((i) => i.x === p.x && i.y === p.y) ?? null;
  }

  /** La haie a cédé : le passage et la salle cachée apparaissent, avec leurs propres haies autour. */
  private uncover(zone: Zone): void {
    const { tx, ty, size } = bounds(this.world.hideout!.cells);
    for (let j = ty - 2; j < ty + size + 2; j++) for (let i = tx - 2; i < tx + size + 2; i++) {
      const wall = this.wallAt(i, j);
      if (!wall) this.hedge(zone, i, j);
      else if (!zone.map.isSolid(i, j)) { this.walls.splice(this.walls.indexOf(wall), 1); wall.setVisible(false); }
    }
    this.secrets.reveal(this.world, (item) => ({ text: itemName(item), color: RARITY_COLORS[item.rarity] }));
  }

  private drawZone(zone: Zone): void {
    const size = zone.roomSize / TILE;
    const rng = new Rng(this.seed);
    for (const p of zone.ice ?? []) this.place('verglas', p.x, p.y).setScale((p.r * Math.SQRT2) / 136).setDepth(FLOOR_DEPTH + 0.1);
    zone.rooms.forEach((r, k) => {
      const key = `room-${k}`;
      const tx = r.gx * size, ty = r.gy * size;
      makeRoomFloor(this, key, size, (i, j) => zone.map.isSolid(tx + i, ty + j) && !zone.map.isFence(tx + i, ty + j), () => rng.next(), zone.village && ((i, j) => trodden(zone, i, j)), zone.id, (i, j) => zone.map.isWater(tx + i, ty + j));
      this.floorKeys.push(key);
      this.place(key, tx * TILE, ty * TILE).setOrigin(0.5, 0).setDepth(FLOOR_DEPTH);
    });
    for (let ty = 0; ty < zone.map.height; ty++) {
      for (let tx = 0; tx < zone.map.width; tx++) {
        this.hedge(zone, tx, ty);
      }
    }
    for (const f of zone.fences ?? []) f.cells.forEach((c, i) => {
      const key = `muret_${zone.id in LOOKS ? zone.id : 'potager'}_${f.flat ? 'x' : 'y'}${i === 0 ? 'a' : i === f.cells.length - 1 ? 'c' : 'b'}`, wall = this.place(key, (c.tx + 0.5) * TILE, (c.ty + 0.5) * TILE);
      wall.setOrigin(0.5, FENCE.foot).setDepth(wall.y);
    });
    this.pool.settle(null);
    if (zone.boss?.id === 'maurice') {
      const perch = (key: string, x: number, y: number) => { const j = this.place(key, (x + 0.5) * TILE, (y + 0.5) * TILE); return j.setOrigin(0.5, 0.96).setY(j.y - 28).setDepth(j.y + 32); };
      perch('chaise_mns', 2, 2);
      this.pool.settle(perch('drapeau0', 1, 4).setOrigin(0.14, 0.96));
    }
    zone.shade?.forEach((s, i) => {
      const towel = this.place('serviette', s.x, s.y), shade = this.place('ombre_parasol', s.x, s.y), top = this.place(`parasol${i % 3}`, s.x, s.y);
      towel.setPosition(towel.x + (i % 2 ? 26 : -26), towel.y + 20).setDepth(FLOOR_DEPTH + 0.1).setFlipX(i % 2 === 1);
      this.parasols.push({ s, towel, shade: shade.setScale((s.r * Math.SQRT2) / 138).setDepth(FLOOR_DEPTH + 0.6), top: top.setOrigin(0.5, 0.95).setScale(Math.max(1, s.r / 105)).setDepth(top.y), hop: 0, fromX: s.x, fromY: s.y });
    });
    // Le jury d'Odile, perché sur la haie du fond.
    if (zone.boss?.id === 'odile') [[1, 3], [2, 2], [3, 1]].forEach(([x, y], i) => { const j = this.place(`juge${i}`, (x! + 0.5) * TILE, (y! + 0.5) * TILE); j.setOrigin(0.45, 0.95).setY(j.y - 30).setDepth(j.y + 32); });
    for (const c of zone.chests) {
      const chest = this.place('coffre', c.x, c.y);
      this.chests.push(chest.setOrigin(0.5, 0.75).setDepth(chest.y));
    }
    if (zone.altar) {
      const img = this.place('autel', zone.altar.x, zone.altar.y);
      this.altar = { img: img.setOrigin(0.5, 0.88).setDepth(img.y) };
    }
    if (zone.ball) this.winter.ball = ['boule_geante', 'boule_ombre', 'boule_fente1'].map((key) => this.place(key, zone.ball!.x, zone.ball!.y));
    if (zone.camp) this.winter.camp = this.prop('feu_eteint', zone.camp.x, zone.camp.y);
    if (zone.race) this.drawTrack(zone.race);
    if (zone.cart || zone.volley || zone.hunt) this.drawShore(zone);
    for (const f of this.world.finds) {
      const img = this.place(f.what, f.x, f.y);
      this.lost.push({ x: f.x, y: f.y, img: img.setOrigin(0.5, 0.92).setDepth(img.y) });
    }
    for (const p of zone.heaps ?? []) this.prop(`cachette_${zone.id in LOOKS ? zone.id : 'potager'}_vide`, p.x, p.y);
    for (const s of this.world.scenes) {
      const bars = (s.doors ?? []).map((d) => { const b = this.place(`barrage_${zone.id in LOOKS ? zone.id : 'potager'}`, (d.tx + 0.5) * TILE, (d.ty + 0.5) * TILE); return b.setOrigin(0.5, 0.8).setDepth(b.y + 4).setVisible(false); });
      this.sets.push({ s, bars, up: 0, ...(s.bait && { bait: this.prop(s.pack % 2 ? 'panier' : 'gateau', s.x, s.y) }) });
    }
    this.gadgets.settle(this.world, (key, x, y) => this.place(key, x, y), FLOOR_DEPTH);
    const den = this.world.hideout;
    let floor: Phaser.GameObjects.Image | null = null;
    if (den) {
      const b = bounds(den.cells), dug = new Set(den.cells.map((c) => c.ty * zone.map.width + c.tx)), key = 'room-secret';
      makeRoomFloor(this, key, b.size, (i, j) => !dug.has((b.ty + j) * zone.map.width + b.tx + i), () => rng.next(), undefined, zone.id);
      this.floorKeys.push(key);
      floor = this.place(key, b.tx * TILE, b.ty * TILE).setOrigin(0.5, 0).setDepth(FLOOR_DEPTH);
    }
    this.secrets.settle(this.world, (key, x, y) => this.place(key, x, y), (text, x, y, color) => {
      const t = this.add.text(x, y, text, { fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: '13px', color, backgroundColor: 'rgba(25,18,45,0.8)', padding: { x: 6, y: 3 } }).setOrigin(0.5).setDepth(150000);
      this.scenery.push(t);
      return t;
    }, den && this.wallAt(den.door.tx, den.door.ty), floor, FLOOR_DEPTH);
    this.glow = this.place('lueur', zone.exit.x, zone.exit.y).setDepth(FLOOR_DEPTH + 0.2);
    const arch = this.place('portail', zone.exit.x, zone.exit.y); arch.setDepth(arch.y);
  }

  private sign(size: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: `${size}px`, color, stroke: '#2b1d3a', strokeThickness: 5, align: 'center', wordWrap: { width: 230 } }).setOrigin(0.5, 1).setDepth(150000);
  }

  private drawVillage(zone: Zone): void {
    const v = zone.village!, levels = this.character.village.levels;
    const well = this.place('puits', v.well.x, v.well.y);
    well.setOrigin(0.5, 0.75).setDepth(well.y);
    for (const p of v.places) {
      const house = this.place(`${p.id}_${levels[p.id]}`, p.x, p.y);
      house.setOrigin(0.5, HOUSE.originY).setDepth(house.y);
      const npc = this.place(`npc_${p.id}`, p.npc.x, p.npc.y);
      this.place('shadow', p.npc.x, p.npc.y).setDepth(FLOOR_DEPTH + 2);
      this.homes.push({ id: p.id, x: p.npc.x, y: p.npc.y, house, npc: npc.setOrigin(0.5, 0.92).setDepth(npc.y), label: this.sign(15, '#fff8ee'), bang: this.sign(34, '#ffe27a').setText('!') });
      for (const [dx, dy] of [[96, -40], [-40, 96]] as const) {
        const pot = this.place('pot', p.x + dx, p.y + dy);
        pot.setOrigin(0.5, 0.88).setDepth(pot.y).setVisible(levels[p.id] >= 2);
        pot.setData('of', p.id);
      }
    }
    this.gate = this.sign(15, '#cfe9ff');
    this.furnish(zone);
  }

  /** Pose un objet près d'un point du refuge, décalé à l'écran. */
  private prop(key: string, x: number, y: number, sx = 0, sy = 0): Phaser.GameObjects.Image {
    const img = this.place(key, x, y);
    return img.setPosition(img.x + sx, img.y + sy).setOrigin(0.5, 0.92).setDepth(img.y);
  }

  /** Outils, cadeaux des quêtes, papillons et lumière de l'heure. */
  private furnish(zone: Zone): void {
    const v = zone.village!, npc = (id: Building) => v.places.find((p) => p.id === id)!.npc, w = v.well;
    const f = npc('forge'), j = npc('jardin'), t = npc('tour');
    this.props.enclume = this.prop('enclume', f.x, f.y, -46, 8);
    this.props.marteau = this.prop('marteau', f.x, f.y, -20, -20).setOrigin(0.5, 0.95);
    this.props.chaudron = this.prop('chaudron', j.x, j.y, -48, 6);
    const adds = new Set(additions(DATA, this.character));
    if (adds.has('brouette')) this.prop('brouette', w.x + 150, w.y - 250);
    if (adds.has('marmite')) this.props.marmite = this.prop('marmite', w.x + 70, w.y + 170);
    if (adds.has('ballon')) this.props.ballon = this.prop('ballon', w.x - 150, w.y - 20);
    if (adds.has('potager')) this.place('potager', j.x + 190, j.y + 90).setDepth(FLOOR_DEPTH + 0.25);
    if (v.camps.neiges) {
      const k = v.camps.neiges;
      this.place('neige_sol', k.x - 25, k.y + 25).setDepth(FLOOR_DEPTH + 0.22);
      this.place('igloo_refuge', k.x, k.y).setOrigin(0.5, 0.72).setDepth(toScreen(k.x, k.y).y);
      if (adds.has('luge')) this.prop('luge', k.x - 30, k.y + 150);
      if (adds.has('moufles')) this.prop('moufles', k.x - 150, k.y + 5);
      if (adds.has('bonhomme')) this.prop('bonhomme_poli', k.x + 40, k.y + 105);
      if (adds.has('foyer')) this.props.foyer = this.prop('foyer', k.x - 85, k.y + 105);
    }
    if (v.camps.plage) {
      const k = v.camps.plage;
      this.place('sable_sol', k.x + 48, k.y + 30).setDepth(FLOOR_DEPTH + 0.22);
      this.place('cabine', k.x, k.y).setOrigin(0.5, 0.8).setDepth(toScreen(k.x, k.y).y);
      this.prop('parasol0', k.x + 55, k.y + 3).setOrigin(0.5, 0.95).setScale(0.52);
      if (adds.has('transat')) this.prop('transat', k.x + 71, k.y + 21);
      if (adds.has('coquillages')) this.prop('coquillages', k.x + 84, k.y - 72);
      if (adds.has('piscine')) this.prop('piscine', k.x + 103, k.y + 85);
      if (adds.has('chateau')) this.prop('chateau_poli', k.x + 150, k.y + 8);
    }
    // Mobilier présent dès la première visite.
    this.prop('banc', w.x - 60, w.y - 150); this.prop('banc', w.x + 185, w.y + 50);
    this.prop('linge', w.x - 270, w.y - 90);
    this.prop('caisses', t.x + 60, t.y - 40, 70, 10);
    this.prop('fanions', w.x + 40, w.y - 260);
    for (let i = 0; i < 6; i++) this.birds.push({ img: this.place('moineau', w.x, w.y).setOrigin(0.5, 0.92), x: w.x - 130 + (i % 3) * 34, y: w.y + 190 + (i % 2) * 40, up: 0, dx: i % 2 ? 110 : -130, dy: 0, wait: 0 });
    const lamps = adds.has('lampe') ? [[-150, 150], [150, -150], [230, 0], [0, 230]].map(([dx, dy]) => ({ x: w.x + dx!, y: w.y + dy! })) : [];
    for (const l of lamps) this.prop('lampe', l.x, l.y);
    if (adds.has('etoile')) for (let i = 0; i < 3; i++) this.stars.push(this.place('etoile', w.x, w.y).setDepth(99500));

    // Matin, plein jour, soir, nuit : une heure par passage.
    const hour = HOURS[Math.max(0, this.character.village.visits - 1) % HOURS.length]!;
    if (hour.alpha > 0) this.sky = this.add.rectangle(0, 0, 10, 10, hour.color, hour.alpha).setOrigin(0).setScrollFactor(0).setDepth(120000);
    if (hour.lit) {
      const halo = (x: number, y: number, up: number, size: number, of: Building | null) => {
        const img = this.place('halo', x, y);
        this.halos.push({ of, img: img.setY(img.y - up).setScale(size).setDepth(121000).setBlendMode(Phaser.BlendModes.ADD) });
      };
      for (const p of v.places) halo(p.x, p.y, 20, 1.5, p.id);
      for (const l of lamps) halo(l.x, l.y, 78, 1.1, null);
      if (adds.has('etoile')) halo(w.x, w.y, 130, 1.3, null);
      if (v.camps.neiges && adds.has('foyer')) halo(v.camps.neiges.x - 85, v.camps.neiges.y + 105, 24, 1.5, null);
      halo(zone.exit.x, zone.exit.y, 0, 0.8, null);
    }
    for (let i = 0; i < 6; i++) this.flyers.push({ img: this.flyer(hour.lit, t.x, t.y), x: w.x + (i - 2.5) * 120, y: w.y + Math.sin(i * 5) * 220, phase: i * 1.9 });
  }

  /** Papillon le jour, luciole le soir. */
  private flyer(lit: boolean, x: number, y: number): Phaser.GameObjects.Image {
    const img = this.place(lit ? 'halo' : 'papillon', x, y).setDepth(121500);
    return lit ? img.setBlendMode(Phaser.BlendModes.ADD) : img;
  }

  /** Visage d'un villageois pour son panneau. */
  portrait(who: string): HTMLElement { return faceOf(`folk_${who}`); }

  /** Une nouvelle monture arrive : bandeau, fête et sa voix. */
  tamed(id: string): void {
    const h = this.world.hero;
    this.hud.tamed(id);
    this.confetti(h.x, h.y);
    this.hero.cheer = 1.1;
    this.sfx.play('gem'); this.sfx.play('monture', Object.keys(DATA.mounts.list).indexOf(id));
  }

  /** Dessins d'origine des armes, pour l'écran des cosmétiques. */
  readonly stock: Stock = { canvas: (key) => this.textures.get(key).getSourceImage() as HTMLCanvasElement };

  /** Un cosmétique trouvé ou gagné : bandeau et fête. */
  adorned(id: string): void {
    const h = this.world.hero;
    this.hud.adorned(id, this.stock);
    this.confetti(h.x, h.y);
    this.sfx.play('power');
  }

  /** Ce que laisse une monture lancée : poussière, plumes ou feuilles qui remontent. */
  private rideTrail(h: World['hero'], dt: number): void {
    if (dt <= 0 || h.jump) return;
    if (this.mount.stepped) {
      if (h.riding !== 'bicyclette') this.nature.step(h.x, h.y, 1, 1);
      this.sprite('poussiere', h.x, h.y, { h: 4, life: 0.4, from: 0.3, to: 0.8, vh: 26, alpha: 0.5 });
    }
    if (h.riding === 'sire_roux' && Math.random() < dt * (h.moving ? 11 : 2.5)) this.sprite('feuille_fx', h.x + (Math.random() - 0.5) * 70, h.y + (Math.random() - 0.5) * 70, { h: 6, life: 1.3, from: 0.9, to: 0.4, vh: 95, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, spin: 240, tint: Math.random() < 0.5 ? 0xf0b060 : 0xd8845a });
  }

  /** Une quête est payée : fête autour du villageois, et son cadeau apparaît. */
  thank(who: string): void {
    const a = this.world.life?.get(who);
    if (!a) return;
    const { x, y } = a, hero = this.world.hero, at = { x: hero.x, y: hero.y };
    this.restart(this.seed, { village: true });
    Object.assign(this.world.hero, { x: at.x, y: at.y, px: at.x, py: at.y });
    const b = this.world.life!.get(who)!;
    Object.assign(b, { x, y, px: x, py: y, wait: 3 });
    this.world.life!.settle();
    this.popNumber(x, y - 40, T.village.quests.complete, '#ffe27a', 28);
    this.confetti(x, y);
  }

  private confetti(x: number, y: number): void {
    for (const color of [0xffe27a, 0x8fe8ff, 0xf28fb5, 0x9ee06a]) this.burst(x, y, 9, color);
    this.waves.push({ x, y, r: 100, t: 0.35, color: 0xffe27a });
  }

  pet(a: Actor): void {
    const dog = a.kind === 'chien', bird = a.kind === 'pingouin', crab = a.kind === 'crabe';
    this.world.life!.speak(a, `${dog ? 'dog' : bird ? 'pingu' : crab ? 'crab' : 'pet'}.${this.world.rng.int(0, 3)}`, 3.5);
    a.wait = 3; a.walking = false;
    if (dog || bird || crab) a.hop = 0.45;
    for (let i = 0; i < 4; i++) this.sprite('coeur', a.x + (i - 1.5) * 12, a.y - (i - 1.5) * 12, { h: 46 + i * 6, life: 0.9 + i * 0.12, from: 0.5, to: 1, vh: 40, top: true });
    this.sfx.play(dog ? 'woof' : bird || crab ? 'squeak' : 'meow');
  }

  /** Une maison vient de grandir : nouvelle image, éclats et poussière dès la fin de la conversation. */
  raise(id: Building): void {
    const home = this.homes.find((h) => h.id === id), spot = this.world.zone?.village?.places.find((p) => p.id === id);
    if (!home || !spot) return;
    const level = this.character.village.levels[id];
    home.house.setTexture(`${id}_${level}`);
    this.dust(spot.x, spot.y, 22, 330);
    this.burst(spot.x, spot.y, 24, 0xffe27a);
    for (const r of [80, 130]) this.impacts.push({ x: spot.x, y: spot.y, r, t: 0.35, color: 0xffe27a });
    this.popNumber(spot.x, spot.y - 34 * level, fill(T.village.built, { name: T.village.places[id].name, n: level }), '#ffe27a', 26);
    this.world.life?.welcome(DATA, this.character);
    for (const o of this.scenery) if (o.getData('of') === id) o.setVisible(level >= 2);
  }

  private renderVillage(dt: number): void {
    const hero = this.world.hero, c = this.character;
    const near = neighbour(this.world.zone, hero.x, hero.y, this.world.life);
    for (const h of this.homes) {
      const p = toScreen(h.x, h.y);
      h.npc.setFrame(gait(h.npc.texture.key, this.clock + h.x, false)!).setFlipX(toScreen(hero.x, hero.y).x < p.x - 4);
      const text = T.village.places[h.id];
      const words = near === h.id ? `${text.who}\n${fill(T.village.talk, { key: this.bindings.label('attack') })}` : text.who;
      if (h.label.text !== words) h.label.setText(words).setColor(near === h.id ? '#ffe27a' : '#fff8ee');
      h.label.setPosition(p.x, p.y - 74);
      const cost = buildCost(DATA, c, h.id);
      h.bang.setVisible(cost !== null && canPay(c, cost)).setPosition(p.x, p.y - (near === h.id ? 112 : 94) - Math.abs(Math.sin(this.clock * 4)) * 8);
    }
    // La forge fume dès qu'elle marche.
    const forge = this.world.zone!.village!.places.find((p) => p.id === 'forge')!;
    if (c.village.levels.forge > 0 && Math.random() < dt * 5) this.sprite('poussiere', forge.x + 27, forge.y - 27, { h: c.village.levels.forge === 3 ? 230 : 190, life: 1.6, from: 0.3, to: 1, vh: 45, vx: 10, vy: -10, alpha: 0.5, tint: 0xe6e0f0, top: true });
    this.renderActors(near, dt);
    this.renderBirds(dt);
    this.renderWork(dt, near);
    const e = this.world.zone!.exit, g = toScreen(e.x, e.y);
    const words = fill(T.village.portal, { stage: this.hud.destination });
    if (this.gate!.text !== words) this.gate!.setText(words);
    this.gate!.setPosition(g.x, g.y - 44);
  }

  /** Outil en main et petits effets de l'occupation en cours. */
  private renderAct(f: { a: Actor; tool: Phaser.GameObjects.Image }, p: { x: number; y: number }, hop: number, dt: number): void {
    const a = f.a, t = this.clock + a.x, s = a.face, chance = (n: number) => Math.random() < dt * n;
    const key = TOOLS[a.act];
    f.tool.setVisible(key !== undefined);
    if (key) {
      const [name, dx, dy] = key;
      if (f.tool.texture.key !== name) f.tool.setTexture(name);
      const swing = a.act === 'balaie' ? Math.sin(t * 5) * 22 : a.act === 'arrose' ? 18 + Math.sin(t * 2) * 6 : a.act === 'luth' ? -8 + Math.sin(t * 6) * 3 : a.act === 'goute' ? -150 + Math.sin(t * 2.5) * 30 : a.act === 'graines' ? Math.sin(t * 6) * 14 : Math.sin(t * 3) * 6;
      const lift = a.act === 'mange' ? Math.max(0, Math.sin(t * 2.2)) * 14 : 0;
      f.tool.setPosition(p.x + dx * s, p.y + dy - hop - lift).setDepth(p.y + 1).setFlipX(s < 0).setAngle(swing * s);
    }
    // `side` : décalage vers la droite de l'écran.
    const side = (n: number) => ({ x: a.x + n * s * 0.7, y: a.y - n * s * 0.7 });
    if (a.act === 'balaie' && chance(5)) { const q = side(20); this.sprite('poussiere', q.x, q.y, { h: 4, life: 0.5, from: 0.25, to: 0.7, vx: 40 * s, vy: -40 * s, alpha: 0.5 }); }
    else if (a.act === 'arrose' && chance(16)) { const q = side(38); this.sprite('goutte', q.x, q.y, { h: 30, life: 0.35, from: 0.35, to: 0.25, vx: 18 * s, vy: -18 * s, vh: -80, tint: 0x9be7ff, top: true }); }
    else if (a.act === 'graines' && chance(7)) { const q = side(20); this.sprite('eclat', q.x, q.y, { h: 24, life: 0.45, from: 0.12, to: 0.1, vx: 60 * s, vy: -20 * s, vh: -40, tint: 0xffe27a, top: true }); }
    else if (a.act === 'dort' && chance(1.3)) this.sprite('zzz', a.x, a.y, { h: 66, life: 1.7, from: 0.4, to: 1, vx: 12, vy: -12, vh: 26, top: true });
    else if ((a.act === 'luth' && chance(2.6)) || (a.act === 'danse' && chance(0.5))) this.sprite('note', a.x, a.y, { h: 60, life: 1.4, from: 0.5, to: 0.95, vx: (Math.random() - 0.5) * 50, vy: (Math.random() - 0.5) * 50, vh: 42, tint: [0xffe27a, 0x8fe8ff, 0xf28fb5, 0xffffff][Math.floor(Math.random() * 4)]!, top: true });
    else if (a.act === 'mange' && chance(1.6)) this.sprite('poussiere', a.x, a.y, { h: 42, life: 0.9, from: 0.2, to: 0.55, vh: 30, alpha: 0.5, tint: 0xffffff, top: true });
    else if (a.act === 'regarde' && chance(0.5)) this.sprite('eclat', a.x, a.y, { h: 110 + Math.random() * 50, life: 0.6, from: 0.1, to: 0.35, tint: 0xffe27a, top: true });
    else if (a.act === 'grelotte' && chance(1.2)) { const q = side(16); this.sprite('poussiere', q.x, q.y, { h: 36, life: 0.9, from: 0.15, to: 0.5, vx: 16 * s, vy: -16 * s, vh: 12, alpha: 0.6, tint: 0xffffff, top: true }); }
    else if (a.act === 'bronze' && chance(0.7)) this.sprite('goutte', a.x, a.y, { h: 62, life: 0.6, from: 0.25, to: 0.35, vx: 14 * s, vy: -14 * s, vh: -26, tint: 0x9be7ff, top: true });
    else if (a.act === 'boules' && chance(0.9)) {
      // Une boule de neige vers quelqu'un du cercle.
      const o = this.folk[Math.floor(Math.random() * this.folk.length)]!.a;
      if (o !== a && !o.gone && human(o)) {
        this.sprite('gros_flocon', a.x, a.y, { h: 34, life: 0.45, from: 0.55, to: 0.5, vx: (o.x - a.x) / 0.45, vy: (o.y - a.y) / 0.45, spin: 400, top: true });
        this.time.delayedCall(450, () => { if (this.village) this.burst(o.x, o.y, 6, 0xf2f8ff); });
      }
    }
    if (a.kind === 'voleur' && chance(14)) this.sprite('poussiere', a.x, a.y, { h: 4, life: 0.4, from: 0.3, to: 0.8, alpha: 0.6 });
    if (a.kind === 'voleur' && a.hop > 0.4) this.dust(a.x, a.y, 5, 160);
  }

  /** Les moineaux picorent, s'envolent quand on approche, et reviennent plus loin. */
  private renderBirds(dt: number): void {
    const h = this.world.hero, w = this.world.zone!.village!.well;
    for (const b of this.birds) {
      if (b.up > 0) {
        b.up += dt;
        const k = b.up, q = toScreen(b.x, b.y);
        b.img.setPosition(q.x + b.dx * k, q.y - k * 210 - Math.sin(k * 26) * 5).setDepth(119000).setFlipX(b.dx < 0).setScale(1, 0.7 + Math.abs(Math.sin(k * 24)) * 0.5).setAlpha(Math.max(0, 1 - k / 2.4));
        if (k > 2.4 + b.wait) {
          for (let i = 0; i < 8; i++) { b.x = w.x + (Math.random() - 0.5) * 760; b.y = w.y + (Math.random() - 0.5) * 760; if (this.world.zone!.map.clear(b.x - 30, b.y, b.x + 30, b.y, 30) && Math.hypot(b.x - h.x, b.y - h.y) > 240) break; }
          b.up = -0.7;
        }
      } else if (b.up < 0) {
        // Il se pose.
        b.up = Math.min(0, b.up + dt);
        const q = toScreen(b.x, b.y);
        b.img.setPosition(q.x + b.dx * b.up, q.y + b.up * 190).setDepth(b.up < 0 ? 119000 : q.y).setAlpha(Math.min(1, 1.7 + b.up * 2)).setScale(1);
      } else {
        const q = toScreen(b.x, b.y), t = this.clock * 5 + b.dx;
        b.img.setPosition(q.x, q.y - Math.max(0, Math.sin(t * 0.7)) * 5).setDepth(q.y).setAngle(Math.max(0, Math.sin(t)) * 24 * (b.dx < 0 ? -1 : 1)).setFlipX(b.dx < 0).setAlpha(1);
        if (Math.hypot(b.x - h.x, b.y - h.y) < 130 || this.world.life!.actors.some((a) => a.walking && !a.gone && Math.hypot(b.x - a.x, b.y - a.y) < 42)) { b.up = 0.01; b.dx = (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 120); b.wait = 2 + Math.random() * 7; b.img.setAngle(0); }
      }
    }
  }

  private renderActors(near: string | null, dt: number): void {
    const c = this.character, k = this.acc / STEP;
    const actors = this.world.life!.actors;
    while (this.folk.length < actors.length) {
      const a = actors[this.folk.length]!;
      const bubble = this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: '14px', color: '#efe6d6', backgroundColor: '#17122a', padding: { x: 9, y: 5 }, align: 'center', wordWrap: { width: 220 } }).setOrigin(0.5, 1).setDepth(150001);
      this.folk.push({ a, img: this.add.image(0, 0, human(a) ? `folk_${a.id}` : a.kind === 'voleur' ? 'navet' : a.kind === 'pingouin' ? 'glacon' : a.kind === 'crabe' ? 'pincette' : a.kind).setOrigin(0.5, 0.92), tool: this.add.image(0, 0, 'balai').setVisible(false), shadow: this.add.image(0, 0, 'shadow').setDepth(FLOOR_DEPTH + 2).setScale(a.kind === 'folk' || a.kind === 'musicien' ? 0.9 : a.kind === 'poussin' ? 0.45 : 0.75), label: this.sign(15, '#ffe27a'), say: bubble, bang: this.sign(30, '#8fe8ff') });
    }
    const bubbles: { x: number; y: number; w: number; h: number }[] = [];
    for (const f of this.folk) {
      if (f.a.gone) { for (const o of [f.img, f.tool, f.shadow, f.label, f.say, f.bang]) o.setVisible(false); continue; }
      f.img.setVisible(true); f.shadow.setVisible(true);
      const a = f.a, p = toScreen(a.px + (a.x - a.px) * k, a.py + (a.y - a.py) * k), folk = human(a), quest = a.kind === 'folk', drawn = gait(f.img.texture.key, this.clock + a.x * 0.01, a.walking), size = a.kind === 'enfant' ? 0.76 : a.kind === 'voleur' ? 0.8 : 1, phase = a.x * 0.01 + a.y * 0.013;
      const pace = this.clock * (folk ? 9 : 16) + phase, step = a.walking && drawn === null ? Math.abs(Math.sin(pace)) * (folk ? 5 : 4) : 0;
      const hop = a.hop > 0 ? Math.sin((a.hop / 0.45) * Math.PI) * 26 : a.act === 'danse' || a.act === 'saute' ? Math.abs(Math.sin(this.clock * 6 + phase * 5)) * 15 : a.kind === 'chien' && !a.walking ? Math.abs(Math.sin(this.clock * 9)) * 3 : 0;
      // Une poule arrêtée picore ; un habitant dessiné respire et marche image par image, les autres se balancent.
      const peck = (a.kind === 'poule' || a.kind === 'poussin') && !a.walking ? Math.max(0, Math.sin(this.clock * 3 + phase * 9)) * 22 : 0;
      const breath = a.walking || drawn !== null ? 0 : Math.sin(this.clock * 2.6 + phase * 7) * 0.022;
      f.shadow.setPosition(p.x, p.y);
      f.img.setPosition(p.x + (a.act === 'grelotte' ? Math.sin(this.clock * 42) * 1.3 : 0), p.y - step - hop).setDepth(p.y).setFlipX(a.face < 0).setAngle(peck * a.face + (a.walking && drawn === null ? Math.sin(pace) * (folk ? 4 : 12) : a.act === 'danse' ? Math.sin(this.clock * 6 + phase * 5) * 10 : a.act === 'dort' ? 7 * a.face : a.act === 'regarde' ? -8 * a.face : a.act === 'bronze' ? -11 * a.face : a.act === 'salue' ? Math.sin(this.clock * 14) * 5 : 0)).setScale(drawn === null ? size * (1 - breath) : 1, drawn === null ? size * (1 + breath) : 1);
      if (drawn !== null) f.img.setFrame(drawn);
      this.renderAct(f, p, hop, dt);
      const top = p.y - (folk ? 72 * size : a.kind === 'chien' || a.kind === 'voleur' ? 60 : a.kind === 'chat' ? 52 : a.kind === 'pingouin' ? 62 : a.kind === 'crabe' ? 56 : 44) - hop;
      const close = near === a.id;
      const text = !close ? '' : quest ? `${person(a.id).name}\n${fill(T.village.talk, { key: this.bindings.label('attack') })}` : fill(a.kind === 'chien' ? T.village.dogWord : a.kind === 'pingouin' ? T.village.penguinWord : a.kind === 'crabe' ? T.village.crabWord : T.village.chatWord, { key: this.bindings.label('attack') });
      if (f.label.text !== text) f.label.setText(text);
      f.label.setVisible(close && !a.say).setPosition(p.x, top);
      const words = a.say ? sayText(a.say).replace(/ ([?!:;])/g, '\u00a0$1') : '';
      if (words && f.say.text !== words) f.say.setText(words);
      let high = top - 4;
      if (words) {
        // Deux bulles ne se couvrent pas : la suivante se range au-dessus.
        for (let i = 0; i < 6; i++) {
          const over = bubbles.find((q) => Math.abs(q.x - p.x) < (q.w + f.say.width) / 2 + 4 && high > q.y - q.h - 4 && high - f.say.height < q.y + 4);
          if (!over) break;
          high = over.y - over.h - 5;
        }
        bubbles.push({ x: p.x, y: high, w: f.say.width, h: f.say.height });
      }
      f.say.setVisible(words !== '').setPosition(p.x, high);
      const state = quest ? standing(DATA, c, a.id).state : 'rest', mark = state === 'offer' ? '!' : state === 'ready' ? '✓' : '';
      if (f.bang.text !== mark) f.bang.setText(mark).setColor(state === 'ready' ? '#9ee06a' : '#8fe8ff');
      f.bang.setVisible(mark !== '' && !a.say).setPosition(p.x, top - (close ? 38 : 0) - Math.abs(Math.sin(this.clock * 4 + phase)) * 7);
    }
  }

  /** Chacun à son travail : Bourrasse forge, Distrel touille, Tremblin tremble. */
  private renderWork(dt: number, near: string | null): void {
    const levels = this.character.village.levels, at = (id: Building) => this.homes.find((h) => h.id === id)!;
    const hero = this.world.hero;
    const smith = at('forge'), tool = this.props.marteau!;
    const working = levels.forge > 0 && near !== 'forge';
    this.props.enclume!.setVisible(levels.forge > 0);
    this.strike = working ? this.strike + dt : 0;
    // Cinq coups, puis une pause pour râler.
    const cycle = this.strike % 7, beat = cycle < 5 ? cycle % 1 : 0, swing = cycle >= 5 || !working ? 0.25 : beat < 0.7 ? beat / 0.7 : 1 - (beat - 0.7) / 0.12;
    const s = toScreen(smith.x, smith.y);
    tool.setPosition(s.x - 18, s.y - 24).setDepth(s.y + 9).setAngle(cycle < 5 && working ? -100 + Math.max(0, swing) * 90 : 25);
    if (working) smith.npc.setFlipX(true);
    if (working && cycle < 5 && beat >= 0.82 && beat - dt < 0.82) {
      this.burst(smith.x - 36, smith.y + 24, 4, 0xffe27a);
      if (Math.hypot(hero.x - smith.x, hero.y - smith.y) < 480) this.sfx.play('clink');
    }
    const herb = at('jardin'), cook = this.props.chaudron!;
    cook.setVisible(levels.jardin > 0);
    if (levels.jardin > 0) {
      if (near !== 'jardin') herb.npc.setFlipX(true).setX(herb.npc.x + Math.sin(this.clock * 2.2) * 5);
      if (Math.random() < dt * 5) this.sprite('bulle', herb.x - 22 + Math.random() * 14, herb.y + 34, { h: 46, life: 0.9, from: 0.25, to: 0.7, vh: 36, tint: 0xd8b4ff, alpha: 0.8, top: true });
    } else if (near !== 'jardin') herb.npc.setFlipX(Math.sin(this.clock * 1.1) > 0);
    const shy = at('tour'), fear = Math.max(0, 1 - Math.hypot(hero.x - shy.x, hero.y - shy.y) / 260) + (hero.roll ? 1 : 0);
    shy.npc.setX(shy.npc.x + Math.sin(this.clock * 45) * (0.5 + fear * 1.6));
    if (Math.random() < dt * (0.4 + fear * 3)) this.sprite('goutte', shy.x + 14, shy.y - 14, { h: 58, life: 0.5, from: 0.25, to: 0.35, vh: -20, tint: 0x9be7ff, top: true });
    // Décor vivant.
    const { ballon, marmite } = this.props, w = this.world.zone!.village!.well;
    if (ballon) ballon.setAngle(Math.sin(this.clock * 1.3) * 7);
    const { foyer } = this.props, camp = this.world.zone!.village!.camps.neiges;
    if (foyer && camp) {
      foyer.setScale(1 + Math.sin(this.clock * 9) * 0.03, 1 + Math.sin(this.clock * 13) * 0.06);
      if (Math.random() < dt * 7) this.sprite('eclat', camp.x - 85 + (Math.random() - 0.5) * 24, camp.y + 105 + (Math.random() - 0.5) * 24, { h: 40, life: 0.8, from: 0.14, to: 0.04, vh: 70, tint: 0xffc24a, top: true });
    }
    // Il neige sur tout le refuge le temps d'une bataille.
    if (this.world.life!.fete?.kind === 'neige') for (let n = dt * 42; n > 0; n--) if (Math.random() < n) this.sprite('gros_flocon', hero.x + (Math.random() - 0.5) * 1300, hero.y + (Math.random() - 0.5) * 1300, { h: 330, life: 2.4, from: 0.46, to: 0.34, vh: -135, vx: 14, vy: -14, spin: 60, alpha: 0.95, top: true });
    this.renderBall();
    if (marmite && Math.random() < dt * 4) this.sprite('poussiere', w.x + 70, w.y + 170, { h: 74, life: 1.3, from: 0.3, to: 0.9, vh: 42, alpha: 0.45, tint: 0xffffff, top: true });
    const c = toScreen(w.x, w.y);
    this.stars.forEach((img, i) => { const a = this.clock * 0.9 + (i * Math.PI * 2) / 3; img.setPosition(c.x + Math.cos(a) * 46, c.y - 132 + Math.sin(a) * 13 + Math.sin(this.clock * 2 + i) * 4).setAngle(Math.sin(this.clock + i) * 12); });
    for (const f of this.flyers) {
      const t = this.clock * 0.5 + f.phase, q = toScreen(f.x + Math.cos(t) * 130 + Math.sin(t * 2.3) * 40, f.y + Math.sin(t * 1.4) * 130);
      f.img.setPosition(q.x, q.y - 60 - Math.sin(t * 5) * 14);
      if (this.halos.length) f.img.setScale(0.14 + Math.sin(this.clock * 3 + f.phase) * 0.05);
      else f.img.setScale(0.35 + Math.abs(Math.sin(this.clock * 13 + f.phase)) * 0.65, 1);
    }
    for (const h of this.halos) h.img.setVisible(h.of === null || levels[h.of] > 0).setAlpha(0.6 + Math.sin(this.clock * 5 + h.img.x) * 0.06);
    this.sky?.setSize(this.scale.width, this.scale.height);
  }

  /** Ballon de plage : une cloche d'un joueur à l'autre. */
  private renderBall(): void {
    const b = this.world.life!.ball;
    this.props.balle?.setVisible(b !== null);
    if (!b) return;
    const img = (this.props.balle ??= this.place('ballon_plage', b.x, b.y)), k = Math.min(1, b.t / PASS), p = toScreen(b.x + (b.tx - b.x) * k, b.y + (b.ty - b.y) * k);
    img.setPosition(p.x, p.y - 62 - Math.sin(k * Math.PI) * 95).setDepth(100000).setScale(0.75).setAngle(this.clock * 260);
  }

  /** Ce qu'un villageois a perdu : l'objet sautille et brille jusqu'à ce qu'on le ramasse. */
  private renderLost(dt: number): void {
    for (const l of this.lost) {
      const p = toScreen(l.x, l.y);
      l.img.setPosition(p.x, p.y - Math.abs(Math.sin(this.clock * 3 + l.x)) * 9);
      this.marks.lineStyle(4, 0xffffff, 0.55 + Math.sin(this.clock * 5) * 0.3).strokePoints(this.groundShape(l.x, l.y, 34 + Math.sin(this.clock * 3) * 4), true);
      if (Math.random() < dt * 5) this.sprite('eclat', l.x + (Math.random() - 0.5) * 50, l.y + (Math.random() - 0.5) * 50, { h: 20 + Math.random() * 40, life: 0.4, from: 0.1, to: 0.28, vh: 30, top: true });
    }
  }

  private renderScenes(dt: number): void {
    for (const v of this.sets) {
      const up = v.up + Math.max(-dt * 4, Math.min(dt * 5, (v.s.shut ? 1 : 0) - v.up));
      if (up !== v.up) v.bars.forEach((b, i) => b.setVisible(up > 0).setScale(1.04, up * (1 + Math.sin(up * Math.PI) * 0.25)).setAngle(i % 2 ? 2 : -2));
      v.up = up;
      if (v.s.kind === 'ronde' && v.s.state === 'idle') {
        // Ce que voit la tête de la ronde. Clair, puis jaune quand elle a un doute.
        const e = this.world.enemies.find((q) => q.alive && q.pack === v.s.pack), r = DATA.scenes.ronde;
        if (e && Math.hypot(e.x - this.world.hero.x, e.y - this.world.hero.y) < 760) {
          const half = Math.acos(r.cone), k = Math.min(1, v.s.alert), arc = [toScreen(e.x, e.y) as Phaser.Math.Vector2, ...this.groundShape(e.x, e.y, r.sight, e.angle - half, e.angle + half)];
          this.marks.fillStyle(k > 0 ? 0xffe27a : 0xffffff, 0.13 + k * 0.17).fillPoints(arc, true);
          this.marks.lineStyle(3, k > 0 ? 0xffe27a : 0xffffff, 0.35 + k * 0.4).strokePoints(arc, true);
        }
      }
      if (!v.bait) continue;
      v.bait.setVisible(v.s.bait);
      // Trop beau pour être honnête : il brille.
      if (v.s.bait && Math.random() < dt * 2.5) this.sprite('eclat', v.s.x + (Math.random() - 0.5) * 50, v.s.y + (Math.random() - 0.5) * 50, { h: 20 + Math.random() * 40, life: 0.4, from: 0.1, to: 0.24, vh: 20, top: true });
    }
  }

  private renderAltar(dt: number): void {
    const a = this.world.altar, view = this.altar;
    if (!a || !view) return;
    const lit = a.state === 'open' || a.state === 'running';
    view.img.setTexture(lit ? 'autel' : 'autel_eteint').setScale(1, a.state === 'running' ? 1 + Math.sin(this.clock * 9) * 0.025 : 1);
    if (!lit) return;
    this.marks.lineStyle(4, 0xe6b8ff, 0.5 + Math.sin(this.clock * 3) * 0.25).strokePoints(this.groundShape(a.x, a.y, 62), true);
    // La jauge de l'appui fait le tour de l'autel.
    if (a.held > 0) this.fx.lineStyle(8, 0xffe27a, 1).strokePoints(this.groundShape(a.x, a.y, 72, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * a.held) / DATA.events.altar.hold), false);
    if (Math.random() < dt * 4) this.sprite('eclat', a.x + (Math.random() - 0.5) * 70, a.y + (Math.random() - 0.5) * 70, { h: 20 + Math.random() * 60, life: 0.5, from: 0.1, to: 0.25, vh: 40, top: true, tint: 0xe6b8ff });
  }

  /** Piste de la course : des piquets bleus de part et d'autre, une ligne de départ et le drapeau d'arrivée. */
  private drawTrack(track: { x: number; y: number }[]): void {
    const map = this.world.zone!.map;
    let walked = 0;
    for (let i = 1; i < track.length; i++) {
      const a = track[i - 1]!, b = track[i]!, d = Math.hypot(b.x - a.x, b.y - a.y), nx = (b.y - a.y) / d, ny = (a.x - b.x) / d;
      for (; walked < d; walked += 150) {
        if (i === 1 && walked < 60) continue;
        for (const s of [-52, 52]) {
          const x = a.x + ((b.x - a.x) * walked) / d + nx * s, y = a.y + ((b.y - a.y) * walked) / d + ny * s;
          if (!map.solidAt(x, y) && Math.hypot(x - track[track.length - 1]!.x, y - track[track.length - 1]!.y) > 60) this.prop('piquet', x, y);
        }
      }
      walked -= d;
    }
    const end = track[track.length - 1]!;
    this.winter.flag = this.prop('arrivee', end.x, end.y).setOrigin(0.25, 0.94);
    this.winter.runner = this.prop('coureur', track[0]!.x, track[0]!.y);
  }

  /** Neige qui tombe autour du héros. `rate` : flocons par seconde. */
  private snowfall(dt: number, rate: number, wind: number): void {
    const { hero } = this.world;
    for (let n = dt * rate; n > 0; n--) if (Math.random() < n) this.sprite('gros_flocon', hero.x + (Math.random() - 0.5) * 1300, hero.y + (Math.random() - 0.5) * 1300, { h: 330, life: 1.5, from: 0.46, to: 0.34, vh: -210, vx: wind, vy: -wind, spin: 90, alpha: 0.9, top: true });
  }

  /** Anneau que l'on remplit en maintenant l'attaque, autour de ce qui s'accepte. */
  private holdRing(s: Stand, r: number): void {
    if (s.state === 'open') this.marks.lineStyle(4, 0xffffff, 0.5 + Math.sin(this.clock * 3) * 0.25).strokePoints(this.groundShape(s.x, s.y, r), true);
    if (s.held > 0) this.fx.lineStyle(8, 0xffe27a, 1).strokePoints(this.groundShape(s.x, s.y, r + 10, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * s.held) / DATA.events.altar.hold), false);
  }

  private renderWinter(alpha: number, dt: number): void {
    const { ball: b, camp: c, race: r } = this.world, view = this.winter;
    const between = (o: { x: number; y: number; px: number; py: number }) => ({ x: o.px + (o.x - o.px) * alpha, y: o.py + (o.y - o.py) * alpha });
    if (view.ball) {
      if (!b) for (const img of view.ball) img.setVisible(false);
      else {
        const at = between(b), p = toScreen(at.x, at.y), k = (b.r * 1.12) / 72, speed = Math.hypot(b.vx, b.vy), jolt = b.knocked > 0 ? 1.06 : 1;
        this.marks.fillStyle(0x2b1d3a, 0.28).fillPoints(this.groundShape(at.x, at.y, b.r * 0.9), true);
        view.ball.forEach((img, i) => img.setPosition(p.x, p.y - b.r * 0.92).setScale(k * jolt).setDepth(p.y + 6 + i * 0.1));
        const way = b.vx - b.vy >= 0 ? 1 : -1;
        view.ball[0]!.setRotation(view.ball[0]!.rotation + way * (speed * dt) / b.r);
        view.ball[2]!.setVisible(b.cracks > 0).setTexture(`boule_fente${Math.max(1, Math.min(2, b.cracks))}`);
        if (speed > 60 && Math.random() < dt * 40) this.dust(at.x, at.y, 1, 120);
        if (speed < 12) {
          this.marks.lineStyle(4, 0xffffff, 0.5 + Math.sin(this.clock * 3) * 0.25).strokePoints(this.groundShape(at.x, at.y, b.r + 14), true);
          if (Math.random() < dt * 3) this.sprite('eclat', at.x + (Math.random() - 0.5) * b.r, at.y + (Math.random() - 0.5) * b.r, { h: 30 + Math.random() * b.r * 1.4, life: 0.5, from: 0.12, to: 0.3, vh: 20, top: true });
        }
      }
    }
    if (c && view.camp) {
      const lit = c.state === 'running' || c.state === 'won', size = c.state === 'running' ? 0.75 + c.heat * 0.65 : 1.2;
      view.camp.setTexture(lit ? 'foyer' : 'feu_eteint');
      view.camp.setScale(lit ? size * (1 + Math.sin(this.clock * 9) * 0.03) : 1, lit ? size * (1 + Math.sin(this.clock * 13) * 0.06) : 1);
      this.holdRing(c, 56);
      if (lit) {
        const w = warmth(this.world, c), shape = this.groundShape(c.x, c.y, w), low = c.state === 'running' && c.heat < 0.3;
        this.marks.fillStyle(0xffdf7a, 0.26).fillPoints(shape, true);
        this.marks.lineStyle(low ? 8 : 6, 0xffcf4a, low ? 0.55 + Math.sin(this.clock * 12) * 0.4 : 0.8).strokePoints(shape, true);
        if (Math.random() < dt * 14) this.sprite('eclat', c.x + (Math.random() - 0.5) * 34, c.y + (Math.random() - 0.5) * 34, { h: 40, life: 0.8, from: 0.14, to: 0.04, vh: 90, top: true, tint: 0xffd27a });
      }
      if (c.state === 'running') this.snowfall(dt, 95, 190);
    }
    if (r && view.runner) {
      const at = between(r.runner), p = toScreen(at.x, at.y), going = r.state === 'running' && r.count <= 0;
      const ready = r.state === 'running' && r.count > 0;
      this.marks.fillStyle(0x2b1d3a, 0.28).fillPoints(this.groundShape(at.x, at.y, 20), true);
      view.runner.setPosition(p.x, p.y + 6 - r.runner.hop * 46 - (r.state === 'open' ? Math.abs(Math.sin(this.clock * 3)) * 5 : 0)).setDepth(p.y).setFlipX(going ? r.runner.face < 0 : toScreen(r.track[1]!.x, r.track[1]!.y).x < p.x)
        .setAngle(r.dizzy > 0 ? this.clock * 900 : going ? Math.sin(this.clock * 14) * 4 : ready ? Math.sin(this.clock * 30) * 3 : 0).setVisible(r.state !== 'lost');
      if (going && r.dizzy <= 0 && Math.random() < dt * 30) this.dust(at.x, at.y, 1, 90);
      this.holdRing(r, 56);
      if (r.state === 'open' || r.state === 'running') this.marks.lineStyle(5, 0x8fb8ff, 0.6 + Math.sin(this.clock * 5) * 0.3).strokePoints(this.groundShape(r.end.x, r.end.y, DATA.events.winter.race.finish), true);
    }
  }

  private drawShore(zone: Zone): void {
    const view = this.shore;
    if (zone.cart) {
      const track = zone.cart, end = track[track.length - 1]!;
      this.prop('fanion', end.x, end.y).setOrigin(0.24, 0.94);
      view.shade = this.place('ombre_parasol', track[0]!.x, track[0]!.y).setScale((105 * Math.SQRT2) / 138).setDepth(FLOOR_DEPTH + 0.6);
      view.cart = this.prop('chariot3', track[0]!.x, track[0]!.y);
    }
    if (zone.volley) {
      const c = zone.volley, p = toScreen(c.x, c.y), { length: l, width: b } = DATA.events.summer.volley;
      const quad = (u0: number, u1: number, v: number) => [[u0, -v], [u1, -v], [u1, v], [u0, v]].map(([u, w]) => { const q = onCourt(c, u!, w!), s = toScreen(q.x, q.y); return new Phaser.Math.Vector2(s.x, s.y); });
      const lines = this.add.graphics().setDepth(FLOOR_DEPTH + 0.2);
      lines.fillStyle(0xf3deb4, 0.75).fillPoints(quad(-l - 8, l + 8, b + 8), true);
      lines.lineStyle(6, 0x4fa8d8, 0.9).strokePoints(quad(-l, l, b), true).lineStyle(4, 0x4fa8d8, 0.7).strokePoints(quad(0, 0, b), true);
      this.scenery.push(lines as unknown as Phaser.GameObjects.Image);
      const net = this.place('filet', c.x, c.y).setOrigin(126 / 252, 147 / 214);
      net.setFlipX(c.along === 'y').setDepth(p.y).setScale(0.98);
      view.seal = this.prop('otarie', c.x, c.y);
      view.ball = this.place('ballon_plage', c.x, c.y);
    }
    if (zone.hunt) {
      view.detector = this.prop('detecteur', zone.hunt[0]!.x, zone.hunt[0]!.y);
      view.holes = zone.hunt.slice(1).map((s) => this.place('croix_sable', s.x, s.y).setDepth(FLOOR_DEPTH + 0.7).setVisible(false));
    }
  }

  private renderShore(alpha: number, dt: number): void {
    const { cart: c, match: v, hunt: k, hero: h } = this.world, view = this.shore;
    const between = (o: { x: number; y: number; px: number; py: number }) => ({ x: o.px + (o.x - o.px) * alpha, y: o.py + (o.y - o.py) * alpha });
    if (c && view.cart && view.shade) {
      const at = between(c), p = toScreen(at.x, at.y), next = c.track[Math.min(c.leg, c.track.length - 1)]!, q = toScreen(next.x, next.y), going = c.state === 'running';
      const bump = c.rolling ? Math.abs(Math.sin(this.clock * 9)) * 3 : c.busy ? Math.sin(this.clock * 26) * 2 : 0;
      view.shade.setPosition(p.x, p.y).setVisible(c.state !== 'lost');
      view.cart.setTexture(`chariot${scoops(c)}`).setPosition(p.x, p.y + 12 - bump).setDepth(p.y);
      if (Math.abs(q.x - p.x) > 3) view.cart.setFlipX(q.x < p.x);
      this.holdRing(c, 74);
      if (going) {
        // Distance d'escorte, et la glace qui reste autour du chariot.
        const near = Math.hypot(h.x - c.x, h.y - c.y) < DATA.events.summer.cart.escort;
        this.marks.lineStyle(4, near ? 0xffffff : 0xffe27a, near ? 0.45 : 0.6 + Math.sin(this.clock * 8) * 0.35).strokePoints(this.groundShape(at.x, at.y, DATA.events.summer.cart.escort), true);
        this.marks.lineStyle(11, 0x2b1d3a, 0.7).strokePoints(this.groundShape(at.x, at.y, 82), true).lineStyle(7, c.busy ? 0xff9ec2 : 0xffffff, 1).strokePoints(this.groundShape(at.x, at.y, 82, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c.ice), false);
        if (Math.random() < dt * (c.busy ? 10 : 3)) this.sprite('goutte', at.x + (Math.random() - 0.5) * 60, at.y + (Math.random() - 0.5) * 60, { h: 80, life: 0.5, from: 0.35, to: 0.2, vh: -140, tint: 0xffd9e8, top: true });
        if (c.rolling && Math.random() < dt * 12) this.dust(at.x, at.y, 1, 70);
      }
      if (going || c.state === 'open') { const e = c.track[c.track.length - 1]!; this.marks.lineStyle(5, 0xffc4da, 0.6 + Math.sin(this.clock * 5) * 0.3).strokePoints(this.groundShape(e.x, e.y, 60), true); }
    }
    if (v && view.seal && view.ball) {
      const s = between(v.seal), p = toScreen(s.x, s.y), b = v.ball, def = DATA.events.summer.volley, playing = v.state === 'running';
      const hop = Math.sin(v.seal.hop * Math.PI) * 34, idle = v.state === 'open' ? Math.abs(Math.sin(this.clock * 3)) * 5 : 0;
      this.marks.fillStyle(0x2b1d3a, 0.28).fillPoints(this.groundShape(s.x, s.y, 24), true);
      const net = toScreen(v.court.x, v.court.y);
      view.seal.setPosition(p.x, p.y + 8 - hop - idle).setDepth(p.y).setFlipX(net.x < p.x).setAngle(Math.sin(this.clock * 4) * 2);
      this.holdRing(v, 48);
      view.ball.setVisible(v.state !== 'lost');
      if (!b) view.ball.setPosition(p.x + (net.x < p.x ? -22 : 22), p.y - 104 - idle - hop).setDepth(p.y + 1).setScale(0.8).setAngle(playing ? this.clock * 60 : Math.sin(this.clock * 2) * 20);
      else {
        const t = Math.min(1.06, (b.t + (alpha - 1) * STEP) / b.time), x = b.fromX + (b.toX - b.fromX) * t, y = b.fromY + (b.toY - b.fromY) * t, g = toScreen(x, y);
        const high = Math.max(0, 4 * (b.smash ? 26 : 150 * b.time) * t * (1 - t) + 70 * (1 - t) + 34 * t);
        this.marks.fillStyle(0x2b1d3a, 0.4).fillPoints(this.groundShape(x, y, 15), true);
        view.ball.setPosition(g.x, g.y - high).setDepth(g.y + 2).setScale(0.8).setAngle(this.clock * (b.smash ? 1100 : 420));
        if (b.smash && dt > 0) this.sprite('eclat', x, y, { h: high, life: 0.3, from: 0.3, to: 0.05, top: true });
        if (b.by === 'seal') {
          // Où se placer, et quand frapper : le cercle se referme sur la marque.
          const left = b.time - b.t, now = left <= def.perfect, ready = left <= def.window;
          this.marks.fillStyle(now ? 0xffe27a : 0xffffff, now ? 0.6 : 0.32).fillPoints(this.groundShape(b.toX, b.toY, 38), true);
          this.marks.lineStyle(5, 0x2b1d3a, 0.8).strokePoints(this.groundShape(b.toX, b.toY, 38), true);
          this.fx.lineStyle(now ? 9 : 6, now ? 0xffe27a : ready ? 0xffffff : 0x9fdcf5, 1).strokePoints(this.groundShape(b.toX, b.toY, 38 + Math.max(0, left) * 95), true);
        } else this.marks.lineStyle(4, 0xffffff, 0.8).strokePoints(this.groundShape(b.toX, b.toY, 20), true);
      }
    }
    if (k && view.detector && view.holes) {
      view.detector.setVisible(k.state === 'open');
      this.holdRing(k, 52);
      const close = diggable(this.world);
      k.spots.forEach((s, i) => {
        const img = view.holes![i]!, dug = s.state === 'won';
        img.setVisible(dug || close.includes(s)).setTexture(dug ? 'trou_sable' : 'croix_sable').setScale(dug ? 1 : 0.85 + Math.sin(this.clock * 7) * 0.08);
        if (close.includes(s)) this.holdRing(s, 46);
      });
      if (k.state === 'running') {
        // Des ondes partent des pieds, de plus en plus vite.
        const heat = signal(this.world), step = Math.min(3, Math.floor(heat * 4));
        view.beep -= dt;
        if (view.beep <= 0 && dt > 0) {
          view.beep = 1.15 - heat * 0.95;
          this.waves.push({ x: h.x, y: h.y, r: 60 + heat * 50, t: 0.45, color: [0x9fdcf5, 0xffffff, 0xffe27a, 0xffcf4a][step]! });
          if (!resting(this.world)) this.sfx.play('bip', step);
        }
      }
    }
  }

  private roar(x: number, y: number): void {
    this.sfx.play('roar');
    this.quake(500, 0.008);
    for (const r of [60, 120, 180]) this.impacts.push({ x, y, r, t: 0.3, color: 0xc58cff });
    this.dust(x, y, 14, 220);
  }

  private endIntro(): void { this.intro = null; this.hud.entrance(null, 0); }

  /** L'entrée en scène avance ; ses effets partent à leur tour. */
  private playIntro(dt: number): void {
    const i = this.intro!, before = i.t / INTRO, { x, y, kind } = i;
    i.t += dt;
    const u = i.t / INTRO, at = (when: number) => before < when && u >= when && u < 1;
    if (at(0.03)) this.dust(x, y, 6, 80);
    if (at(0.22)) { this.dust(x, y, 12, 180); if (kind === 'taupin' || kind === 'bernard') this.crackStar(x, y, 90); if (kind === 'maurice') this.sfx.play('leap'); }
    if (kind === 'odile' && u > 0.22 && Math.random() < dt * 26) { const a = Math.random() * 6.28; this.sprite('plume_noire', x, y, { h: 90, life: 0.9, from: 0.8, to: 0.4, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, spin: 260, top: true }); }
    if (kind === 'atchoum' && at(0.24)) this.sfx.play('inhale');
    const land = kind === 'atchoum' ? 0.6 : 0.5;
    if (at(land)) {
      this.roar(x, y);
      this.burst(x, y, 30, this.bossColor);
      this.weather.flash(x, y, 420, 0xffe9a0, 0.5);
      if (kind === 'maurice') this.splashdown(x, y);
      else if (kind !== 'odile') this.crackStar(x, y, 130);
      this.nature.shake(x, y, 260, false);
      if (kind === 'atchoum') for (let n = 0; n < 26; n++) { const a = Math.random() * 6.28, v = 200 + Math.random() * 320; this.sprite('poussiere', x, y, { h: 70, life: 0.7, from: 0.7, to: 1.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alpha: 0.85 }); }
    }
    this.hud.entrance(kind, u);
    if (at(land + 0.04)) this.bossTalk('hello', 1.7);
    if (u >= 1) this.endIntro();
  }

  /** Le boss parle. `force` coupe la réplique en cours. */
  private bossTalk(what: 'hello' | 'rage' | 'taunt' | 'hit' | 'hurt' | 'win' | 'down', seconds = 2, force = true, index?: number): void {
    const kind = this.farewell?.kind ?? this.world.boss?.kind, lines = kind && T.bossTalk[kind as keyof typeof T.bossTalk]?.[what];
    if (!lines || (!force && (this.talk.t > 0 || this.talk.quiet > 0))) return;
    const list = typeof lines === 'string' ? [lines] : lines, fresh = list.filter((l) => l !== this.talk.last), text = index !== undefined ? list[Math.min(index, list.length - 1)]! : (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))]!;
    this.talk = { t: seconds, quiet: 7 + Math.random() * 5, last: text };
    this.bossSay.setText(text).setVisible(true).setScale(0.4);
  }

  private renderTalk(x: number, y: number, dt: number): void {
    this.talk.t -= dt; this.talk.quiet -= dt;
    const on = this.talk.t > 0, cam = this.cameras.main.worldView, s = this.bossSay, half = s.width / 2 + 8;
    s.setVisible(on);
    if (on) s.setScale(s.scaleX + (1 - s.scaleX) * Math.min(1, dt * 18)).setAlpha(Math.min(1, this.talk.t * 5)).setPosition(Phaser.Math.Clamp(x, cam.x + half, Math.max(cam.x + half, cam.right - half)), Math.max(cam.y + 118, y));
  }

  /** Le boss tombe : son pantin reste en scène le temps de sa sortie. */
  private leave(e: { id: number; kind: string; x: number; y: number }): void {
    const view = this.views.get(e.id), b = this.world.enemies.find((q) => q.id === e.id)?.boss, shown = view?.body.texture.key ?? e.kind, key = BossRig.knows(shown) ? shown : e.kind === 'bernard' ? 'bernard3' : e.kind === 'maurice' ? 'maurice2' : e.kind;
    this.farewell = { kind: e.kind, key, x: e.x, y: e.y, phase: b?.phase ?? 2, flip: view?.body.flipX ?? false, t: 0, cue: 0, img: this.add.image(0, 0, key).setOrigin(0.5, 0.92).setVisible(false) };
    this.bossTalk('down', 2.2);
  }

  private renderFarewell(dt: number): boolean {
    const f = this.farewell;
    if (!f) {
      if (this.award && dt > 0 && !this.world.hero.dead) { const boss = this.award; this.award = null; this.onAward(boss); }
      return false;
    }
    const before = f.t / FAREWELL, u = (f.t += dt) / FAREWELL, at = (when: number) => before < when && u >= when, p = toScreen(f.x, f.y), side = f.flip ? -1 : 1, k = Math.max(0, Math.min(1, (u - 0.42) / 0.58)), late = Math.max(0, Math.min(1, (u - 0.64) / 0.36));
    if (u >= 1) { f.img.destroy(); this.farewell = null; this.bossRig.hide(); this.bossSay.setVisible(false); return false; }
    let x = p.x, y = p.y, sx = 1, sy = 1, angle = 0, alpha = 1;
    if (u < 0.42) { x += Math.sin(this.clock * 70) * 5 * (1 - u / 0.42); if (dt > 0 && Math.random() < dt * 14) { this.burst(f.x + (Math.random() - 0.5) * 70, f.y + (Math.random() - 0.5) * 70, 4, this.bossColor); this.sprite('eclat', f.x + (Math.random() - 0.5) * 80, f.y + (Math.random() - 0.5) * 80, { h: 40 + Math.random() * 90, life: 0.14, from: 0.4, to: 1.1, top: true }); } }
    else switch (f.kind) {
      // Elle fane sur pied.
      case 'rhubarbe': sy = 1 - k * 0.62; sx = 1 + k * 0.2; alpha = Math.min(1, (1 - k) * 5); if (dt > 0 && Math.random() < dt * 14) this.sprite('feuille_fx', f.x, f.y, { h: 130 * sy, life: 0.9, from: 1.6, to: 0.8, vx: (Math.random() - 0.5) * 190, vy: (Math.random() - 0.5) * 190, vh: 40, spin: 260, top: true }); break;
      // Il salue, tourne sur lui-même et rentre sous terre.
      case 'taupin': sx = k < 0.35 ? 1 : Math.cos((k - 0.35) * 34); if (Math.abs(sx) < 0.3) sx = 0.3; sy = 1 - Math.max(0, k - 0.35) * 1.45; alpha = Math.min(1, (1 - k) * 7); if (k > 0.35 && dt > 0 && Math.random() < dt * 40) this.dust(f.x, f.y, 1, 150); break;
      // Le dernier éternuement est le bon : il décolle.
      case 'atchoum': if (at(0.64)) { this.sfx.play('sneeze'); this.dust(f.x, f.y, 26, 460); this.quake(300, 0.014); } y -= late ** 1.4 * 900; x -= side * late * 420; angle = -side * late * 900; sx = sy = 1 - late * 0.75; break;
      // Elle meurt longuement, comme au ballet.
      case 'odile': angle = side * Math.min(1, k * 1.6) ** 2 * 78; alpha = Math.min(1, (1 - k) * 4); if (dt > 0 && Math.random() < dt * 16) this.sprite('plume_noire', f.x, f.y, { h: 170, life: 1.1, from: 0.9, to: 0.6, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, vh: -40, spin: 160, top: true }); break;
      // Il prend ses pinces à son cou.
      case 'bernard': x -= side * k * k * 1500; y -= Math.abs(Math.sin(k * 40)) * 16; angle = -side * 10; if (dt > 0 && Math.random() < dt * 40) this.sprite('poussiere', f.x, f.y, { life: 0.4, from: 0.7, to: 1.6, vh: 30, alpha: 0.8 }); break;
      // Il se dégonfle, et file comme un ballon.
      default: { const a = k * 19, r = 60 + k * 190; x += Math.sin(a) * r * Math.min(1, k * 4); y -= k * 620 + Math.cos(a) * r * 0.4 * Math.min(1, k * 4); angle = (k * 1300) % 360; sx = sy = 1.08 - k * 0.8; if (dt > 0 && Math.random() < dt * 40) this.sprites.length && this.sprite('souffle', f.x, f.y, { h: p.y - y, life: 0.4, from: 0.4, to: 1, vx: (x - p.x) * 0.4, vy: -(x - p.x) * 0.4, alpha: 0.7, top: true }); }
    }
    f.img.setPosition(x, y).setScale(sx, sy).setAngle(angle).setDepth(p.y).setFlipX(f.flip !== (f.kind === 'bernard' && u > 0.42)).setAlpha(alpha);
    this.bossRig.pose(f.img, f.key, { kind: f.kind, act: null, state: 'end', k: 0, moving: f.kind === 'bernard' && u > 0.42, look: { x: 0, y: 0 }, hurt: false, stunned: false, roaring: false, tired: false, laughing: false, phase: f.phase, speed: 0, intro: null, end: u, tint: u < 0.03 ? 0xffffff : null, solid: u < 0.03, clock: this.clock, dt });
    this.renderTalk(x, y - f.img.height * 0.92 * sy - 14, dt);
    if (at(0.42)) { this.dust(f.x, f.y, 10, 170); if (f.kind === 'taupin') this.crackStar(f.x, f.y, 80); }
    return true;
  }

  /** Un pouvoir s'éveille : anneaux, éclats, colonne de lumière, et le temps qui se suspend. */
  dawn(x: number, y: number, force = 1): void {
    for (const [i, r] of [60, 120, 200].entries()) this.waves.push({ x, y, r: r * (0.6 + force * 0.5), t: 0.45 + i * 0.12, color: i % 2 ? 0xffffff : EMBER });
    this.sunbeams.push({ x, y, t: 0.38 });
    this.burst(x, y, Math.round(34 * force), EMBER);
    this.burst(x, y, Math.round(16 * force), 0xffffff);
    this.weather.flash(x, y, 520 * force, EMBER, 1.3);
    this.hero.cheer = 1.5;
    this.slowDown(0.5 * force, 0.3);
  }

  /** Un petit pouvoir vient de servir. */
  private showMinor(id: Minor, x: number, y: number): void {
    const name = T.powers.small[id][0]!, say = () => this.popNumber(x, y - 62, name, '#ffc4f4', 26, 0.8);
    if (id === 'riposte') { this.waves.push({ x, y, r: 118, t: 0.24, color: 0xffffff }); this.swings.push({ x, y, angle: this.world.hero.aim, half: Math.PI, range: 118, t: 0.26, life: 0.26, heavy: true, special: true, dir: 1 }); }
    else if (id === 'renvoi') { say(); this.sprite('eclat', x, y, { h: 34, life: 0.2, from: 0.6, to: 1.8, top: true }); this.sfx.play('thunk'); this.freeze(0.05); }
    else if (id === 'quilles') { this.sprite('eclat', x, y, { h: 30, life: 0.2, from: 0.6, to: 1.9, angle: Math.random() * 360, top: true }); this.dust(x, y, 6, 160); this.sfx.play('crush'); }
    else if (id === 'reflexe') { say(); this.waves.push({ x, y, r: 260, t: 0.5, color: 0xffc4f4 }); this.sfx.play('fade'); }
    else if (id === 'pas_encore') { say(); this.dawn(x, y, 0.8); this.quake(300, 0.014); this.sfx.play('power'); }
  }

  /** Étincelles qui rejoignent le héros en courbe. */
  private renderEmbers(dt: number): void {
    const h = this.world.hero, b = toScreen(h.x, h.y);
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const q = this.embers[i]!;
      if ((q.wait -= dt) > 0) continue;
      q.t += dt / 0.75;
      if (q.t >= 1) { this.embers.splice(i, 1); this.sprite('brillant', h.x, h.y, { h: 34, life: 0.25, from: 0.7, to: 0.2, top: true, tint: EMBER }); continue; }
      const a = toScreen(q.x, q.y), k = q.t * q.t, arc = Math.sin(q.t * Math.PI), x = a.x + (b.x - a.x) * k + q.side * 60 * arc, y = a.y + (b.y - a.y) * k - 26 - 70 * arc, r = 5.5 - 2 * q.t;
      this.fx.fillStyle(EMBER, 0.35).fillCircle(x, y, r * 2).fillStyle(EMBER, 1).fillCircle(x, y, r).fillStyle(0xffffff, 1).fillCircle(x, y, r * 0.5);
    }
  }

  /** Pièces qui sautent d'un point. */
  private coins(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 130;
      this.sprite('piece', x, y, { h: 24, life: 0.45 + Math.random() * 0.35, from: 0.9, to: 0.55, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 90 + Math.random() * 60, spin: 360, top: true });
    }
  }

  override update(_time: number, delta: number): void {
    let dt = Math.min(delta / 1000, 0.1);
    if (!this.paused) {
      this.rest -= dt;
      this.breath = Math.min(BREATH.max, this.breath + dt * (this.world.packed ? BREATH.packed : BREATH.back));
      if (this.stop > 0) { this.stop -= dt; dt = 0; }
      else if (this.slow.t > 0) { this.slow.t -= dt; dt *= this.slow.speed; }
      this.streak.t -= dt;
      if (this.streak.t <= 0) this.streak.n = 0;
      this.clock += dt;
      this.acc += dt;
      const cam = this.cameras.main;
      const point = cam.getWorldPoint(this.controls.mouseX, this.controls.mouseY);
      // La visée se fait sur le corps de la cible, un peu au-dessus du sol.
      const aim = this.aimAtBody(point.x, point.y) ?? toWorld(point.x, point.y + 18);
      if (this.intro) { this.acc = Math.min(this.acc, STEP * 0.99); this.playIntro(dt); }
      while (this.acc >= STEP && !this.paused && !this.intro) {
        const cmd = this.controls.read(aim.x, aim.y);
        const talk = this.village && cmd.attack && !this.attackHeld ? neighbour(this.world.zone, this.world.hero.x, this.world.hero.y, this.world.life) : null;
        this.attackHeld = cmd.attack;
        if (this.run) this.run.step(cmd); else this.world.step(cmd);
        if (talk) this.onTalk(talk);
        this.consumeEvents();
        this.acc -= STEP;
      }
    }
    this.render(this.paused ? 1 : this.acc / STEP, this.paused ? 0 : dt);
    if (this.village) this.renderVillage(this.paused ? 0 : dt);
    else {
      if (this.lost.length) this.renderLost(this.paused ? 0 : dt);
      this.renderScenes(this.paused ? 0 : dt);
      this.renderAltar(this.paused ? 0 : dt);
      if (this.world.zone) this.renderWinter(this.paused ? 1 : this.acc / STEP, this.paused ? 0 : dt);
      if (this.world.zone) this.renderShore(this.paused ? 1 : this.acc / STEP, this.paused ? 0 : dt);
    }
    this.hud.update(this.world, this.game.loop.actualFps, dt);
  }

  /** Une flèche vise les pieds : pointer le corps d'un ennemi suffit pour le toucher. */
  private aimAtBody(x: number, y: number): { x: number; y: number } | null {
    if (this.heroKey === 'hero') return null;
    const { ball } = this.world, b0 = ball && toScreen(ball.x, ball.y);
    let best: { x: number; y: number } | null = null, depth = -Infinity;
    if (ball && b0 && Math.hypot(x - b0.x, y - b0.y + ball.r * 0.92) < ball.r * 1.1) { best = ball; depth = b0.y; }
    for (const e of this.world.enemies) {
      const v = this.views.get(e.id);
      if (!v || !e.alive || v.body.y < depth) continue;
      const b = v.body;
      if (Math.abs(x - b.x) < b.displayWidth * 0.36 && y < b.y + 6 && y > b.y - b.displayHeight * 0.9) { best = e; depth = b.y; }
    }
    return best;
  }

  private consumeEvents(): void {
    const middle = toScreen(this.world.hero.x, this.world.hero.y).x;
    for (const e of this.world.events) {
      // Chaque bruit vient de son côté de l'écran.
      this.sfx.pan = 'x' in e ? (toScreen(e.x, e.y).x - middle) / this.cameras.main.width : 0;
      switch (e.type) {
        case 'swing': {
          this.nature.shake(e.x + Math.cos(e.angle) * e.range * 0.45, e.y + Math.sin(e.angle) * e.range * 0.45, e.range * 0.7, true);
          this.swings.push({ x: e.x, y: e.y, angle: e.angle, half: (e.arcDeg * Math.PI) / 360, range: e.range, ...this.swingLook(e.skill), heavy: e.heavy, dir: this.world.hero.attack?.step === 1 ? -1 : 1, dark: isShade(e.skill) });
          this.swingEffects(e);
          break;
        }
        case 'hit': {
          const view = this.views.get(e.id);
          if (view) view.flash = e.heavy ? 0.08 : 0.05;
          if (e.heavy || e.crit) this.weather.flash(e.x, e.y, e.heavy ? 170 : 110, 0xfff3c4);
          this.jolt(view, e.nx, e.ny, e.skill === 'siphon' || e.skill === 'flaque' ? 0.25 : e.heavy ? 1 : e.crit ? 0.8 : 0.5);
          for (const k of e.elements) this.elementHit(k, e.x, e.y, e.heavy);
          if (isArrow(e.skill)) { this.arrowHit(e, view); break; }
          if (isInk(e.skill)) { this.inkHit(e, view); break; }
          if (isShade(e.skill)) { this.shadeHit(e, view); break; }
          this.popNumber(e.x, e.y, String(e.amount), e.crit ? '#ffe27a' : '#ffffff', e.crit && e.heavy ? 40 : e.crit || e.heavy ? 33 : 22);
          this.freeze(e.heavy ? 0.07 : e.skill === 'toupie' ? 0.028 : e.crit ? 0.055 : 0.04, !e.heavy);
          this.burst(e.x, e.y, e.heavy ? 12 : 6, 0xf4ecff, e.nx, e.ny);
          this.cut(e, view);
          this.sfx.play(e.heavy ? 'heavy' : 'hit');
          this.quake(e.heavy ? 150 : 70, e.heavy ? 0.011 : 0.003);
          const special = e.skill !== 'taillade' && e.skill !== 'coup' && DATA.skills[e.skill]?.kind !== 'storm';
          this.sprite('eclat', e.x, e.y, { h: 30, life: e.heavy ? 0.2 : 0.13, from: 0.5, to: e.heavy ? 2.3 : special ? 1.5 : 1.05, angle: Math.random() * 360, top: true });
          if (special) {
            this.sfx.play('crush');
            this.kick(e.nx, e.ny, e.heavy ? 18 : 6);
            if (e.heavy) this.punch = Math.max(this.punch, 0.05);
          }
          break;
        }
        case 'kill':
          this.fell(e);
          break;
        case 'cast':
          // La Toupie sonne à chaque tour, pas à son lancement.
          if (e.skill === 'enclume') this.sfx.play('leap');
          else if (isInk(e.skill)) { this.inkCast(e.skill, e.x, e.y); break; }
          else if (isShade(e.skill)) { this.shadeCast(e.skill, e.x, e.y); break; }
          else if (isArrow(e.skill)) this.loose(e.skill, e.x, e.y);
          else if (e.skill === 'tourbillon') this.sfx.play('gust');
          else if (e.skill === 'pluie_plumes') this.sfx.play('bow');
          else if (e.skill === 'gueulante') this.sfx.play('shout');
          else if (e.skill === 'carapace') this.sfx.play('land');
          else if (e.skill === 'ruade' || e.skill === 'sillon') this.sfx.play(e.skill);
          if (e.skill !== 'toupie' && e.skill !== 'tir_vif') this.dust(e.x, e.y, 6, 90);
          if (e.skill === 'sillon') this.kick(Math.cos(this.world.hero.aim), Math.sin(this.world.hero.aim), 8);
          break;
        case 'blast':
          this.nature.shake(e.x, e.y, e.radius, true);
          this.weather.flash(e.x, e.y, e.radius * 2.1, isInk(e.skill) || isShade(e.skill) ? INK_LIGHT : 0xffe9a0, 0.4);
          if (isShade(e.skill)) { this.shadeBlast(e.skill, e.x, e.y, e.radius); break; }
          if (isInk(e.skill)) { this.splash(e.skill, e.x, e.y, e.radius, e.chain ?? 1); break; }
          this.impacts.push({ x: e.x, y: e.y, r: e.radius, t: 0.22, color: 0xfff3a8 });
          if (e.skill === 'rayon') {
            this.sunbeams.push({ x: e.x, y: e.y, t: 0.38 });
            this.waves.push({ x: e.x, y: e.y, r: e.radius, t: 0.3, color: 0xffe27a });
            this.sprite('eclat', e.x, e.y, { h: 14, life: 0.2, from: 0.6, to: 2.2, top: true });
            this.burst(e.x, e.y, 10, 0xffe27a);
            this.quake(90, 0.005);
            this.sfx.play('burst');
          } else if (e.skill === 'zenith') {
            // Une colonne de soleil tombe sur la cible, puis s'étale.
            this.popNumber(e.x, e.y - 62, T.zenith, '#ffe27a', 32);
            this.sunbeams.push({ x: e.x, y: e.y, t: 0.38 });
            this.waves.push({ x: e.x, y: e.y, r: e.radius, t: 0.35, color: 0xffe27a }, { x: e.x, y: e.y, r: e.radius * 0.6, t: 0.3, color: 0xffffff });
            this.sprite('eclat', e.x, e.y, { h: 14, life: 0.24, from: 0.8, to: 3.4, top: true });
            this.burst(e.x, e.y, 20, 0xffe27a);
            this.dust(e.x, e.y, 14, 300);
            this.quake(180, 0.01);
            this.punch = 0.05;
            this.freeze(0.05);
            this.sfx.play('blast');
          } else if (e.skill === 'moisson') {
            this.popNumber(e.x, e.y - 62, T.harvest, '#ffd9e4', 30);
            this.swings.push({ x: e.x, y: e.y, angle: Math.random() * 6.28, half: Math.PI, range: e.radius, t: 0.3, life: 0.3, heavy: true, special: true, dir: 1 });
            this.burst(e.x, e.y, 14, 0xf2c14e);
            this.quake(120, 0.007);
            this.freeze(0.04);
            this.sfx.play('finisher');
          } else if (e.skill === 'rhume') {
            this.popNumber(e.x, e.y - 130, T.atchi, '#ffffff', 30);
            for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.28, v = 420 + Math.random() * 160; this.sprite('souffle', e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 26, { h: 26, life: 0.4, from: 0.3, to: 1.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alpha: 0.85, top: true }); }
            this.waves.push({ x: e.x, y: e.y, r: e.radius, t: 0.3, color: 0xdff4ff });
            this.quake(130, 0.008);
            this.freeze(0.04);
            this.sfx.play('atchi');
          } else if (e.skill === 'avalanche') {
            // Un paquet de neige tombe du ciel.
            this.sprite('gros_flocon', e.x, e.y, { h: 210, vh: -1500, life: 0.14, from: 1.5, to: 1.7, top: true });
            for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 220; this.sprite('souffle', e.x, e.y, { h: 16, life: 0.42, from: 0.35, to: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alpha: 0.85, top: true }); }
            this.burst(e.x, e.y, 14, 0xf2f8ff);
            this.waves.push({ x: e.x, y: e.y, r: e.radius, t: 0.28, color: 0xdff4ff });
            this.quake(120, 0.007);
            this.sfx.play('avalanche');
          } else if (e.skill === 'carapace') {
            this.waves.push({ x: e.x, y: e.y, r: e.radius, t: 0.3, color: 0xffb37a }, { x: e.x, y: e.y, r: e.radius * 0.65, t: 0.24, color: 0xffffff });
            this.burst(e.x, e.y, 22, 0xffb37a);
            this.dust(e.x, e.y, 14, 320);
            this.quake(200, 0.011);
            this.punch = Math.max(this.punch, 0.05);
            this.sfx.play('blast');
          } else if (e.skill === 'geyser') {
            this.sprite('jet_mer', e.x, e.y, { life: 0.65, from: 0.7, to: 1.2, foot: true });
            for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 150; this.sprite('goutte', e.x, e.y, { h: 90, life: 0.5, from: 0.6, to: 0.25, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: -60 - Math.random() * 90, tint: 0xbfeaff, top: true }); }
            this.waves.push({ x: e.x, y: e.y, r: e.radius, t: 0.28, color: 0x7fd8f0 });
            this.quake(80, 0.005);
            this.sfx.play('splash');
          } else if (e.skill === 'tongs') {
            this.popNumber(e.x, e.y - 84, T.beach.clap, '#ffe27a', 34);
            for (const side of [-1, 1]) this.sprite('tong', e.x, e.y, { h: 46, life: 0.24, from: 1.5, to: 1.1, angle: side * 24, vx: -side * 60, vy: side * 60, flip: side < 0, top: true });
            this.waves.push({ x: e.x, y: e.y, r: e.radius, t: 0.3, color: 0xffe27a }, { x: e.x, y: e.y, r: e.radius * 0.6, t: 0.24, color: 0xffffff });
            this.dust(e.x, e.y, 10, 240);
            this.quake(100, 0.006);
            this.sfx.play('burst');
          } else if (e.skill === 'ballon') {
            this.waves.push({ x: e.x, y: e.y, r: e.radius * 1.3, t: 0.2, color: 0xffffff });
            this.burst(e.x, e.y, 6, 0xffe27a);
            this.sfx.play('thunk');
          } else if (e.skill === 'bouillotte') {
            this.sprite('givre_sol', e.x, e.y, { life: 1.2, from: 1.2, to: 2.1, floor: true });
            this.waves.push({ x: e.x, y: e.y, r: e.radius, t: 0.32, color: 0x9be7ff }, { x: e.x, y: e.y, r: e.radius * 0.6, t: 0.26, color: 0xffffff });
            this.burst(e.x, e.y, 16, 0xdff4ff);
            this.quake(110, 0.006);
          } else if (e.skill === 'epines') {
            for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; this.sprite('eclat', e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30, { h: 14, life: 0.22, from: 0.35, to: 0.12, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, tint: 0xb9f26b, top: true }); }
            this.sfx.play('thunk');
          } else if (e.skill === 'piege') {
            this.dust(e.x, e.y, 12, 280);
            this.sprite('eclat', e.x, e.y, { h: 12, life: 0.18, from: 0.6, to: 2.4, top: true });
            this.quake(170, 0.009);
            this.punch = 0.04;
            this.sfx.play('snap');
          } else if (e.skill === 'enclume') {
            this.crackStar(e.x, e.y, e.radius);
            this.landing = 1;
            this.dust(e.x, e.y, 18, 260);
            this.sprite('eclat', e.x, e.y, { h: 4, life: 0.18, from: 0.6, to: 3, top: true });
            this.quake(260, 0.016);
            this.punch = 0.07;
            this.sfx.play('blast');
          } else if (e.skill === 'unique' || e.skill === 'fissure') {
            if (e.skill === 'fissure') this.crackStar(e.x, e.y, e.radius * 0.8);
            this.dust(e.x, e.y, 8, 200);
            this.sprite('eclat', e.x, e.y, { h: 12, life: 0.16, from: 0.5, to: 1.8, top: true });
            this.quake(90, 0.004);
            this.sfx.play('burst');
          } else {
            for (const k of [0.45, 0.72]) this.impacts.push({ x: e.x, y: e.y, r: e.radius * k, t: 0.3, color: 0xffffff });
            this.dust(e.x, e.y, 14, 330);
            this.quake(320, 0.008);
            this.punch = 0.045;
          }
          break;
        case 'denied':
          this.hud.denied(e.slot, e.reason);
          this.sfx.play('denied');
          break;
        case 'rupture':
          this.popNumber(e.x, e.y - 20, T.rupture, '#ffe27a', 30);
          if (this.world.boss && Math.hypot(e.x - this.world.boss.x, e.y - this.world.boss.y) < 30) this.bossTalk('hurt', 1.7);
          this.burst(e.x, e.y, 16, 0xffe27a);
          this.quake(200, 0.01);
          this.slowDown(0.16, 0.3);
          this.sfx.play('rupture');
          break;
        case 'shoot': {
          // Le tireur recule, une bouffée sort du canon.
          const from = this.nearest(e.x, e.y);
          if (from) {
            const a = from.e.angle, c = Math.cos(a), s = Math.sin(a);
            this.jolt(from.v, -c, -s, 0.7);
            for (let i = 0; i < 4; i++) this.sprite('poussiere', e.x + c * 30, e.y + s * 30, { h: 22, life: 0.24 + Math.random() * 0.14, from: 0.35, to: 0.95, vx: c * (90 + i * 45) + (Math.random() - 0.5) * 70, vy: s * (90 + i * 45) + (Math.random() - 0.5) * 70, alpha: 0.85, top: true });
          }
          this.sfx.play('shoot');
          break;
        }
        case 'rush':
          this.dust(e.x, e.y, 8, 190);
          this.sfx.play('rush');
          break;
        case 'freeze_now':
          this.popNumber(e.x, e.y - 160, T.pool.now, '#ffe27a', 46, 1.1);
          this.quake(120, 0.006);
          this.sfx.play('whistle');
          break;
        case 'caught':
          this.popNumber(e.x, e.y - 84, T.pool.caught, '#ffc4da', 28, 1.2);
          this.sfx.play('whistle');
          break;
        case 'unmoved':
          this.popNumber(e.x, e.y - 150, T.pool.unmoved, '#ffffff', 26, 1.5);
          this.sfx.play('mock');
          break;
        case 'buoys':
          this.dust(e.x, e.y, 8, 190);
          this.sfx.play('rush');
          break;
        case 'buoy_turn':
          this.burst(e.x, e.y, 6, 0xfff4dc);
          this.dust(e.x, e.y, 5, 130);
          this.sfx.play('thud');
          break;
        case 'tangled':
          this.popNumber(e.x, e.y - 150, T.pool.tangled, '#ffe27a', 28, 1.4);
          this.burst(e.x, e.y, 14, 0x58b8b4);
          this.sfx.play('squeak');
          break;
        case 'whirl':
          this.popNumber(e.x, e.y - 150, T.pool.whirl, '#bfeaff', 26, 1.3);
          this.sfx.play('gust');
          break;
        case 'crash':
          if (this.world.zone?.boss?.id === 'maurice') this.popNumber(e.x, e.y - 130, T.pool.fall, '#ffe27a', 30, 1.5);
          else if (this.world.zone?.boss?.id === 'bernard') this.popNumber(e.x, e.y - 110, this.world.boss?.boss?.phase ? T.beach.fall : T.beach.bucket, '#ffe27a', 28, 1.5);
          else if (this.world.zone?.boss?.id === 'odile') {
            this.popNumber(e.x, e.y - 100, T.show.fall, '#ffe27a', 28, 1.5);
            for (let i = 0; i < 16; i++) { const a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 240; this.sprite('plume_noire', e.x, e.y, { h: 40, life: 0.9, from: 0.9, to: 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 130, spin: 300, top: true }); }
          } else this.popNumber(e.x, e.y, T.crash, '#ffffff', 22);
          this.burst(e.x, e.y, 14, lookOf(this.world.zone?.id).chips);
          this.dust(e.x, e.y, 9, 230);
          this.sprite('eclat', e.x, e.y, { h: 26, life: 0.16, from: 0.5, to: 1.7, top: true });
          this.quake(120, 0.006);
          this.sfx.play('crash');
          break;
        case 'heal':
          this.popNumber(e.x, e.y, `+${e.amount}`, '#9ee06a', 20);
          this.sfx.play('heal');
          break;
        case 'drop': this.sfx.play(e.rarity === 'unique' || e.rarity === 'set' ? 'dropUnique' : e.rarity === 'rare' ? 'dropRare' : 'drop'); break;
        case 'pickup':
          this.hud.log(e.better ? fill(T.items.better, { name: itemName(e.item) }) : itemName(e.item), RARITY_COLORS[e.item.rarity]);
          this.sfx.play('pickup');
          break;
        case 'scrapped':
          this.hud.log(fill(T.items.scrapped, { gain: materialsText(e.cost) }), '#b9b2cc');
          this.sfx.play('pickup');
          break;
        case 'bagFull': this.hud.log(T.bagFull, '#ff8fb0'); break;
        case 'altar': {
          const t = T.events, a = this.world.altar!;
          if (e.what === 'taken') { this.dust(e.x, e.y, 16, 260); this.waves.push({ x: e.x, y: e.y, r: 180, t: 0.4, color: 0xe6b8ff }); this.quake(120, 0.004); this.sfx.play('wager'); }
          if (e.what === 'wave') this.popNumber(e.x - 70, e.y - 70, a.wager === 'duel' ? t.champion : fill(t.wave, { n: a.wave, total: DATA.events.altar.wagers.horde.waves }), '#e6b8ff', 26, 1.4);
          if (e.what === 'won') { this.popNumber(e.x - 70, e.y - 70, t.won, '#ffe27a', 28, 1.4); this.confetti(e.x, e.y); this.sfx.play('chest'); }
          if (e.what === 'lost') this.popNumber(e.x - 70, e.y - 70, t.lost, '#ffffff', 26, 1.6);
          if (e.what === 'nothing') { this.popNumber(e.x - 70, e.y - 70, t.nothing, '#ffffff', 22, 1.6); this.dust(e.x, e.y, 6, 140); this.sfx.play('mock'); }
          break;
        }
        case 'scene': {
          const t = T.scenes, view = e.id === undefined ? undefined : this.views.get(e.id), say = (text: string, color: string, size = 28) => this.popNumber(e.x - 60, e.y - 80, text, color, size, 1.2);
          const chips = lookOf(this.world.zone?.id).chips;
          if (e.what === 'pop') { this.burst(e.x, e.y, 10, chips); this.dust(e.x, e.y, 5, 170); if (view) view.tossSpeed = 430; }
          if (e.what === 'ambush') { say(t.ambush, '#ffffff'); this.quake(120, 0.004); this.sfx.play('dig'); }
          if (e.what === 'foiled') { say(t.foiled, '#ffe27a'); this.sfx.play('squeak'); }
          if (e.what === 'surprise') { say(t.surprise, '#ffe27a'); this.sfx.play('squeak'); }
          if (e.what === 'doubt') { this.popNumber(e.x - 40, e.y - 40, t.doubt, '#ffffff', 40, 0.9); this.sfx.play('bip'); }
          if (e.what === 'spotted') this.popNumber(e.x - 40, e.y - 40, t.spotted, '#ffffff', 44, 0.9);
          if (e.what === 'picnic') { say(t.picnic, '#ffe27a', 24); this.confetti(e.x, e.y); this.sfx.play('drink'); }
          if (e.what === 'truce') say(t.truce, '#ffffff');
          if (e.what === 'scuffle') { this.dust(e.x, e.y, 5, 150); this.sprite('eclat', e.x, e.y, { h: 34, life: 0.18, from: 0.3, to: 0.7, top: true }); this.jolt(view, Math.random() - 0.5, Math.random() - 0.5, 0.7); if (Math.random() < 0.4) this.popNumber(e.x - 40, e.y - 40, t.quarrel[Math.floor(Math.random() * t.quarrel.length)]!, '#ffffff', 18, 1); }
          if (e.what === 'shut' || e.what === 'open') {
            say(e.what === 'shut' ? t.shut : t.open, e.what === 'shut' ? '#ffffff' : '#ffe27a');
            for (const v of this.sets) if (v.s.shut === (e.what === 'shut')) for (const d of v.s.doors ?? []) { const x = (d.tx + 0.5) * TILE, y = (d.ty + 0.5) * TILE; if (Math.hypot(x - e.x, y - e.y) < 900) { this.dust(x, y, 4, 150); this.burst(x, y, 4, chips); } }
            this.sfx.play(e.what === 'shut' ? 'crash' : 'build');
          }
          if (e.what === 'wave') { say(t.wave, '#ffffff'); this.sfx.play('rush'); }
          if (e.what === 'land') this.falling.set(e.id!, 0.45);
          if (e.what === 'drum') {
            if (view) { view.jolt = 0; view.joltForce = 1.3; }
            this.waves.push({ x: e.x, y: e.y, r: 300, t: 0.4, color: 0xa9baff });
            for (let i = 0; i < 4; i++) this.sprite('note', e.x + (i - 1.5) * 16, e.y - (i - 1.5) * 16, { h: 70, life: 0.9, from: 0.9, to: 0.7, vx: (i - 1.5) * 40, vy: -(i - 1.5) * 40, vh: 70, top: true });
            this.sfx.play('thud');
          }
          if (e.what === 'silence') { say(t.silence, '#ffe27a'); this.dust(e.x, e.y, 14, 220); this.sfx.play('crash'); }
          if (e.what === 'razed') { say(t.razed, '#ffe27a'); this.dust(e.x, e.y, 18, 260); this.burst(e.x, e.y, 20, chips); this.sfx.play('crash'); }
          break;
        }
        case 'pounce':
          this.dust(e.x, e.y, e.under ? 7 : 4, 150);
          if (e.under) this.burst(e.x, e.y, 6, lookOf(this.world.zone?.id).chips);
          break;
        case 'gadget': {
          const near = Math.hypot(e.x - this.world.hero.x, e.y - this.world.hero.y) < 420;
          if (e.what === 'click') this.sfx.play('clink');
          if (e.what === 'claque') { this.dust(e.x, e.y, 5, 170); this.popNumber(e.x, e.y - 30, T.gadgets.claque, '#ffffff', 24, 0.7); this.impacts.push({ x: e.x, y: e.y, r: 44, t: 0.18, color: 0xffffff }); if (near) this.sfx.play('snap'); }
          if (e.what === 'jets') { this.sprite('jet_mer', e.x, e.y, { life: 0.55, from: 0.4, to: 0.95, foot: true, alpha: 0.95 }); this.burst(e.x, e.y, 9, 0x9fe4f5); if (near) this.sfx.play('splash'); }
          if (e.what === 'rumble') { this.sfx.play('telegraph'); this.quake(260, 0.002); }
          if (e.what === 'bowled') { if (this.clock - this.strikes > 1.2) { this.strikes = this.clock; this.popNumber(e.x, e.y - 40, T.gadgets.bowled, '#ffffff', 26, 0.9); } this.dust(e.x, e.y, 6, 200); }
          if (e.what === 'rouleau') { this.burst(e.x, e.y, 18, lookOf(this.world.zone?.id).chips); this.dust(e.x, e.y, 9, 230); if (near) this.sfx.play('crash'); }
          break;
        }
        case 'secret': {
          const t = T.secrets, say = (text: string, color = '#ffffff', size = 26) => this.popNumber(e.x - 60, e.y - 60, text, color, size, 1.6), chips = lookOf(this.world.zone?.id).chips;
          if (e.what === 'crack') { this.secrets.jolt(); this.burst(e.x, e.y, 9, chips); this.dust(e.x, e.y, 4, 120); this.sfx.play('burst'); }
          if (e.what === 'open') {
            this.uncover(this.world.zone!);
            this.burst(e.x, e.y, 26, chips); this.dust(e.x, e.y, 16, 260); this.quake(160, 0.004);
            this.waves.push({ x: e.x, y: e.y, r: 150, t: 0.4, color: 0xffe9a0 });
            say(t.open, '#ffe27a', 30); this.sfx.play('crash'); this.sfx.play('secret');
          }
          if (e.what === 'chest') { this.burst(e.x, e.y, 14, 0xf2c14e); this.coins(e.x, e.y, 14); this.sfx.play('chest'); }
          if (e.what === 'spring') { this.burst(e.x, e.y, 18, 0x9ff0ff); this.waves.push({ x: e.x, y: e.y, r: 170, t: 0.5, color: 0x9ff0ff }); say(t.spring, '#c8f7ff'); this.sfx.play('drink'); this.sfx.play('heal'); }
          if (e.what === 'served') { this.confetti(e.x, e.y); say(t.served, '#ffe27a'); this.sfx.play('gem'); }
          if (e.what === 'spoiled' || e.what === 'rude') { say(t[e.what]); this.sfx.play('mock'); }
          if (e.what === 'note') { this.sprite('note', e.x, e.y, { h: 70, life: 0.8, from: 0.8, to: 1.1, vh: 60, vx: 10, vy: -10, top: true, tint: BELLS[e.n!]! }); this.sfx.play('bell', e.n!); }
          if (e.what === 'turn') say(t.turn, '#ffe27a', 24);
          if (e.what === 'busy') { say(t.busy, '#ffffff', 22); this.sfx.play('clink'); }
          if (e.what === 'round') say(t.round, '#ffe27a', 24);
          if (e.what === 'wrong') { say(t.wrong, '#ffffff', 24); this.sfx.play('denied'); }
          if (e.what === 'whack') { this.secrets.whack(); this.burst(e.x, e.y, 6, [0xf5a6d6, 0xffe27a, 0x93dc90, 0x86b9f5][e.n! % 4]!); this.popNumber(e.x + 20, e.y - 110, `${DATA.secrets.kinds.pinata.goal - e.n!}`, '#ffe27a', 24, 0.5); this.sfx.play('thud'); this.sfx.play('coin'); }
          if (e.what === 'candy') { this.confetti(e.x, e.y); this.coins(e.x, e.y, 20); say(t.candy, '#ffe27a', 30); this.sfx.play('secret'); }
          if (e.what === 'gone') { this.dust(e.x, e.y, 8, 200); say(t.gone); this.sfx.play('fade'); }
          if (e.what === 'read') { this.waves.push({ x: e.x, y: e.y, r: 150, t: 0.5, color: 0xe6b8ff }); say(t.read, '#e6b8ff', 28); this.sfx.play('gem'); }
          if (e.what === 'chosen') { this.confetti(e.x, e.y); this.sfx.play('chest'); }
          if (e.what === 'guess') say(t.guess, '#ffe27a', 24);
          if (e.what === 'swap') this.sfx.play('roll');
          if (e.what === 'peekaboo') { say(t.peekaboo, '#ffe27a', 24); this.sfx.play('squeak'); }
          if (e.what === 'empty') { say(t.empty); this.sfx.play('mock'); }
          if (e.what === 'lamp') { this.burst(e.x, e.y, 5, e.n ? 0xffe27a : 0x8fa2d8); this.sfx.play(e.n ? 'flower' : 'fade'); }
          if (e.what === 'lift') this.sfx.play('thud');
          if (e.what === 'pair') { this.burst(e.x, e.y, 10, 0xffe27a); this.sfx.play('gem'); }
          if (e.what === 'pinch') { say(t.pinch); this.sfx.play('snap'); }
          if (e.what === 'sung' || e.what === 'unmasked' || e.what === 'keen' || e.what === 'bright' || e.what === 'matched') { say(t[e.what], '#ffe27a', 30); this.confetti(e.x, e.y); this.sfx.play('secret'); }
          if (e.what === 'smashed') { this.burst(e.x, e.y, 14, 0xe7ddd0); say(t.smashed, '#ffffff', 24); this.sfx.play('clink'); this.sfx.play('burst'); }
          if (e.what === 'escaped') { this.dust(e.x, e.y, 10, 260); say(t.escaped); this.sfx.play('squeak'); }
          break;
        }
        case 'champion': {
          const v = this.views.get(e.id), say = (text: string) => this.popNumber(e.x - 50, e.y - 50, text, '#ffffff', 24, 0.9);
          if (e.what === 'dash') { say(T.champions.dash); this.dust(e.x, e.y, 9, 220); this.sfx.play('rush'); }
          if (e.what === 'winded') say(T.champions.winded);
          if (e.what === 'plate') { this.burst(e.x, e.y, 12, 0xc9d3e6); this.sfx.play('clink'); if (v) { v.jolt = 0; v.joltForce = 1.3; } }
          if (e.what === 'bare') say(T.champions.bare);
          if (e.what === 'plated') { this.waves.push({ x: e.x, y: e.y, r: 70, t: 0.3, color: 0xc9d3e6 }); this.sfx.play('clink'); }
          if (e.what === 'throw') { say(T.champions.throw); this.sfx.play('shoot'); if (v) v.tossSpeed = 260; }
          if (e.what === 'bombBack') { this.popNumber(e.x, e.y - 20, T.champions.bombBack, '#ffe27a', 22, 0.9); this.dust(e.x, e.y, 5, 160); this.sfx.play('clink'); }
          if (e.what === 'bomb') { this.burst(e.x, e.y, 16, 0xffa53d); this.dust(e.x, e.y, 10, 260); }
          if (e.what === 'trail') say(T.champions.trail);
          break;
        }
        case 'antic': {
          const v = this.views.get(e.id), say = (text: string) => this.popNumber(e.x - 50, e.y - 50, text, '#ffffff', 24, 0.9);
          if (e.what === 'stack') { this.dust(e.x, e.y, 6, 150); say(T.antics.stack); this.sfx.play('squeak'); }
          if (e.what === 'topple') { this.dust(e.x, e.y, 9, 210); this.quake(90, 0.003); }
          if (e.what === 'shut') { if (v) { v.jolt = 0; v.joltForce = 1.2; } }
          if (e.what === 'kick') { this.dust(e.x, e.y, 6, 200); this.sfx.play('clink'); }
          if (e.what === 'bowl') { if (this.clock - this.strikes > 1.2) { this.strikes = this.clock; say(T.antics.bowl); } this.burst(e.x, e.y, 5, lookOf(this.world.zone?.id).chips); if (v) v.tossSpeed = 380; }
          if (e.what === 'shed') { this.burst(e.x, e.y, 14, lookOf('neiges').chips); say(T.antics.shed); if (v) { v.jolt = 0; v.joltForce = 1.4; } }
          if (e.what === 'smoke') say(T.antics.smoke);
          if (e.what === 'puff') this.dust(e.x, e.y, 8, 170);
          if (e.what === 'dig' || e.what === 'emerge') { this.dust(e.x, e.y, 6, 150); this.burst(e.x, e.y, 5, lookOf(this.world.zone?.id).chips); if (v && e.what === 'emerge') v.tossSpeed = 300; }
          if (e.what === 'ring') { say(T.antics.ring); this.sfx.play('clink'); }
          if (e.what === 'land') say(T.antics.land);
          if (e.what === 'tumble') { say(T.antics.tumble); this.dust(e.x, e.y, 6, 150); }
          if (e.what === 'crack') { this.burst(e.x, e.y, 14, 0xaee6ff); say(T.antics.crack); this.sfx.play('clink'); }
          if (e.what === 'gas') this.dust(e.x, e.y, 12, 230);
          if (e.what === 'thud') this.burst(e.x, e.y, 16, lookOf('neiges').chips);
          break;
        }
        case 'hop':
          this.dust(e.x, e.y, 4, 160);
          { const v = this.views.get(e.id); if (v) v.tossSpeed = 260; }
          break;
        case 'treasure':
          if (e.what === 'spotted') { this.popNumber(e.x - 50, e.y - 50, T.events.spotted, '#ffe27a', 24, 1.1); this.sfx.play('squeak'); }
          if (e.what === 'spill') { this.coins(e.x, e.y, 7); this.sfx.play('coin'); }
          if (e.what === 'gone') { this.dust(e.x, e.y, 14, 220); this.popNumber(e.x - 50, e.y - 50, T.events.gone, '#ffffff', 22, 1.6); this.sfx.play('dig'); }
          if (e.what === 'caught') { this.coins(e.x, e.y, 26); this.confetti(e.x, e.y); this.popNumber(e.x - 60, e.y - 60, T.events.caught, '#ffe27a', 32, 1.4); this.sfx.play('chest'); }
          break;
        case 'ball':
          if (e.what === 'push') { this.burst(e.x, e.y, 6, 0xf2f8ff); this.sfx.play('snowPush'); }
          if (e.what === 'crush') { this.burst(e.x, e.y, 10, 0xf2f8ff); this.quake(70, 0.003); }
          if (e.what === 'bump') { this.burst(e.x, e.y, 16, 0xf2f8ff); this.dust(e.x, e.y, 10, 240); this.quake(110, 0.005); this.sfx.play('crash'); }
          if (e.what === 'split') { this.burst(e.x, e.y, 40, 0xf2f8ff); this.dust(e.x, e.y, 20, 360); this.coins(e.x, e.y, 16); this.confetti(e.x, e.y); this.quake(200, 0.008); this.popNumber(e.x - 60, e.y - 60, T.events.ball.split, '#ffe27a', 30, 1.3); this.sfx.play('avalanche'); this.sfx.play('chest'); }
          break;
        case 'camp': {
          const t = T.events.camp;
          if (e.what === 'lit') { this.burst(e.x, e.y, 16, 0xffd27a); this.waves.push({ x: e.x, y: e.y, r: 240, t: 0.5, color: 0xffe27a }); this.popNumber(e.x - 70, e.y - 70, t.lit, '#ffe27a', 26, 1.6); this.sfx.play('blaze'); this.sfx.play('gust'); }
          if (e.what === 'stoked') { this.burst(e.x, e.y, 5, 0xffd27a); this.waves.push({ x: e.x, y: e.y, r: 70, t: 0.25, color: 0xffe27a }); }
          if (e.what === 'won') { this.confetti(e.x, e.y); this.popNumber(e.x - 70, e.y - 70, t.won, '#ffe27a', 30, 1.6); this.sfx.play('chest'); }
          if (e.what === 'lost') { this.dust(e.x, e.y, 16, 160); this.popNumber(e.x - 70, e.y - 70, t.lost, '#ffffff', 26, 1.8); this.sfx.play('fade'); }
          break;
        }
        case 'race': {
          const t = T.events.race, r = this.world.race!;
          if (e.what === 'ready') { this.popNumber(e.x - 80, e.y - 80, String(Math.max(1, Math.ceil(r.count))) + ' !', '#ffffff', 40, 0.8); this.sfx.play('talk', 1); }
          if (e.what === 'go') { this.popNumber(e.x - 80, e.y - 80, t.go, '#ffe27a', 44, 0.9); this.dust(e.x, e.y, 10, 220); this.sfx.play('levelUp'); }
          if (e.what === 'dizzy') { this.burst(e.x, e.y, 8, 0xf2f8ff); this.popNumber(e.x - 50, e.y - 50, t.dizzy, '#ffffff', 22, 1); this.sfx.play('squeak'); }
          if (e.what === 'won') { this.confetti(e.x, e.y); this.popNumber(e.x - 70, e.y - 70, t.won, '#ffe27a', 34, 1.6); this.sfx.play('chest'); }
          if (e.what === 'lost') { this.popNumber(this.world.hero.x - 60, this.world.hero.y - 60, r.state === 'lost' ? t.over : t.lost, '#ffffff', 26, 2); this.sfx.play('mock'); }
          break;
        }
        case 'cart': {
          const t = T.events.cart;
          if (e.what === 'go') { this.popNumber(e.x - 80, e.y - 80, t.go, '#ffe27a', 30, 1.2); this.sfx.play('wager'); }
          if (e.what === 'ambush') { this.popNumber(e.x - 80, e.y - 80, t.ambush, '#ffffff', 28, 1.4); this.sfx.play('dig'); }
          if (e.what === 'scoop') { this.burst(e.x, e.y, 14, 0xffc4da); this.popNumber(e.x - 80, e.y - 80, t.scoop, '#ffc4da', 24, 1.4); this.sfx.play('splash'); }
          if (e.what === 'won') { this.confetti(e.x, e.y); this.popNumber(e.x - 80, e.y - 80, t.won, '#ffe27a', 34, 1.6); this.sfx.play('chest'); }
          if (e.what === 'lost') { this.burst(e.x, e.y, 24, 0xffc4da); this.popNumber(e.x - 80, e.y - 80, t.lost, '#ffffff', 28, 2); this.sfx.play('splash'); this.sfx.play('mock'); }
          break;
        }
        case 'volley': {
          const t = T.events.volley, v = this.world.match!, up = (text: string, color: string, size: number, life: number) => this.popNumber(e.x - 70, e.y - 70, text, color, size, life);
          if (e.what === 'ready') { up(`${Math.max(1, Math.ceil(v.count))} !`, '#ffffff', 40, 0.8); this.sfx.play('talk', 1); }
          if (e.what === 'hit') { this.burst(e.x, e.y, 6, 0xffffff); this.sfx.play('thud'); }
          if (e.what === 'smash') { this.burst(e.x, e.y, 16, 0xffe27a); this.waves.push({ x: e.x, y: e.y, r: 90, t: 0.3, color: 0xffe27a }); this.quake(80, 0.004); up(t.smash, '#ffe27a', 34, 0.8); this.sfx.play('thunk'); }
          if (e.what === 'early') { up(t.early, '#ffffff', 20, 0.7); this.sfx.play('swing'); }
          if (e.what === 'mine') { this.dust(e.x, e.y, 12, 160); up(`${t.mine} ${v.mine} - ${v.theirs}`, '#ffe27a', 30, 1.2); this.sfx.play('coin'); }
          if (e.what === 'theirs') { this.dust(e.x, e.y, 12, 160); up(`${t.theirs} ${v.mine} - ${v.theirs}`, '#ffffff', 26, 1.2); this.sfx.play('squeak'); }
          if (e.what === 'won') { this.confetti(e.x, e.y); up(t.won, '#ffe27a', 38, 1.8); this.sfx.play('chest'); }
          if (e.what === 'lost') { up(v.state === 'lost' ? t.over : t.lost, '#ffffff', 28, 2); this.sfx.play('mock'); }
          break;
        }
        case 'hunt': {
          const t = T.events.hunt;
          if (e.what === 'go') { this.popNumber(e.x - 60, e.y - 60, t.go, '#9fdcf5', 30, 1); this.sfx.play('gem'); }
          if (e.what === 'found' || e.what === 'trap' || e.what === 'won') { this.dust(e.x, e.y, 16, 240); this.coins(e.x, e.y, e.what === 'won' ? 24 : 10); this.popNumber(e.x - 70, e.y - 70, t[e.what], e.what === 'trap' ? '#ffffff' : '#ffe27a', 30, 1.5); this.sfx.play('dig'); this.sfx.play(e.what === 'won' ? 'chest' : 'coin'); }
          if (e.what === 'won') this.confetti(e.x, e.y);
          if (e.what === 'lost') { this.popNumber(e.x - 60, e.y - 60, t.lost, '#ffffff', 26, 1.8); this.sfx.play('fade'); }
          break;
        }
        case 'chest':
          this.weather.flash(e.x, e.y, 300, 0xffd75e, 0.9);
          this.hero.cheer = 1.1;
          this.burst(e.x, e.y, 14, 0xf2c14e);
          this.sfx.play('chest');
          break;
        case 'exit':
          this.sfx.play('exit');
          this.hero.cheer = 1.6;
          this.onExit();
          break;
        case 'unleash':
          this.popNumber(e.x, e.y - 20, T.unleash, '#ffe27a', 30);
          for (const r of [50, 90, 130]) this.impacts.push({ x: e.x, y: e.y, r, t: 0.3, color: 0xfff3a8 });
          this.dust(e.x, e.y, 14, 300);
          this.quake(220, 0.008);
          this.punch = 0.05;
          this.sfx.play('unleash');
          break;
        case 'thud':
          this.dust(e.x, e.y, 3, 70);
          this.sprite('eclat', e.x, e.y, { h: 20, life: 0.08, from: 0.3, to: 0.5, top: true });
          this.sfx.play('thud');
          break;
        case 'shade':
          if (e.n === 1 || Math.random() < 0.4) this.sprite('lambeau', e.x, e.y, { h: 30, life: 0.35, from: 0.9, to: 0.3, vh: 70, angle: Math.random() * 360 });
          break;
        case 'reap': this.harvest(e); break;
        case 'grasp': this.night.reach(e.x, e.y, e.id); break;
        case 'catch': this.recoil = 1; this.sfx.play('thunk'); this.burst(e.x, e.y, 5, GLOW); break;
        case 'twin': this.night.imitate(e.x, e.y, e.angle, e.t); break;
        case 'soul': this.burst(e.x, e.y, 8, DUSK); this.waves.push({ x: e.x, y: e.y, r: 60, t: 0.3, color: GLOW }); break;
        case 'rune': this.sfx.play('rune'); this.burst(e.x, e.y, 3, INK_LIGHT); break;
        case 'summon': this.sfx.play('summon'); this.burst(e.x, e.y, 10, INK_DARK); this.sprite('eclat', e.x, e.y, { h: 14, life: 0.16, from: 0.3, to: 1.1, top: true }); break;
        case 'grow':
          this.sfx.play('grow'); this.burst(e.x, e.y, 14, INK_DARK);
          this.sprite('geyser', e.x, e.y, { life: 0.26, from: 0.35, to: 0.75, foot: true });
          this.waves.push({ x: e.x, y: e.y, r: 80, t: 0.3, color: INK_LIGHT });
          break;
        case 'fade': this.sfx.play('fade'); this.burst(e.x, e.y, 8, INK_DARK); break;
        case 'combo':
          this.popNumber(e.x, e.y - 34, fill(T.combo, { n: e.n }), '#d8ccff', Math.min(36, 20 + e.n * 3));
          this.sfx.play('combo', e.n);
          Object.assign(this.combo, { n: Math.max(this.combo.n, e.n), idle: 0, x: e.x, y: e.y });
          break;
        case 'trap': this.sfx.play('trap'); break;
        case 'fissure':
          this.dust(e.x, e.y, 5, 110);
          this.sfx.play('fissure');
          break;
        case 'flower':
          this.burst(e.x, e.y, 5, 0xffffff);
          this.sfx.play('flower');
          break;
        case 'telegraph':
          this.sfx.play('telegraph');
          break;
        case 'roar': {
          const kind = this.world.boss?.kind;
          if (kind && !this.met.has(kind) && !this.world.hero.dead) { this.met.add(kind); this.intro = { kind, x: e.x, y: e.y, t: 0, cue: 0 }; }
          else this.roar(e.x, e.y);
          break;
        }
        case 'inhale':
          this.popNumber(e.x, e.y - 90, T.sneeze.warn, '#ffffff', 26, 1.7);
          this.sfx.play('inhale');
          break;
        case 'sneeze':
          // Le souffle part en tous sens ; les rochers le coupent.
          for (let i = 0; i < 44; i++) {
            const a = (i / 44) * Math.PI * 2 + Math.random() * 0.1, reach = this.gust(e.x, e.y, a, 700), v = 700 + Math.random() * 500;
            this.sprite('souffle', e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, { h: 30, life: Math.min(0.6, reach / v), from: 0.4, to: 1.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alpha: 0.8, top: true });
          }
          this.popNumber(e.x, e.y - 90, T.sneeze.bless, '#ffe27a', 32, 1.5);
          this.quake(420, 0.016);
          this.punch = Math.max(this.punch, 0.05);
          this.sfx.play('sneeze');
          break;
        case 'skate':
          this.sfx.play('skate');
          this.dust(e.x, e.y, 6, 200);
          break;
        case 'pirouette':
          this.popNumber(e.x, e.y - 110, T.show.spin, '#e6dcff', 26, 1.3);
          this.sfx.play('gust');
          break;
        case 'spotlight':
          this.popNumber(e.x, e.y - 60, T.show.light, '#fff3c4', 28, 1.7);
          this.sfx.play('spotlight');
          break;
        case 'chillwave': {
          const hero = this.world.hero;
          for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, r = 170 + Math.random() * 260; this.sprite('eclat', e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, { h: 6, life: 0.4, from: 0.35, to: 0.05, vh: 90, top: true }); }
          this.sfx.play(Math.hypot(hero.x - e.x, hero.y - e.y) > 125 ? 'freeze' : 'clink');
          break;
        }
        case 'encore':
          this.popNumber(e.x, e.y - 84, T.encore, '#5fe0c0', 26, 0.9);
          this.waves.push({ x: e.x, y: e.y, r: 70, t: 0.3, color: 0x5fe0c0 });
          this.sfx.play('gem');
          break;
        case 'trip':
          if (e.what === 'brolly') { this.dust(e.x, e.y, 8, 150); this.sfx.play('land'); }
          else if (e.what === 'tide') { this.popNumber(e.x, e.y - 96, T.beach.tide, '#bfeaff', 28, 1.1); this.quake(140, 0.006); this.sfx.play('gust'); }
          else if (e.what === 'squirt') { this.sprite('poulpe', e.x, e.y, { h: 22, life: 0.45, from: 0.5, to: 1.15, vh: 90, top: true }); this.sfx.play('splat'); }
          else if (e.what === 'whistle') { this.popNumber(e.x, e.y - 92, T.pool.whistle, '#5fe0c0', 28, 0.9); this.waves.push({ x: e.x, y: e.y, r: WHISTLE.reach, t: 0.3, color: 0x5fe0c0 }); this.sfx.play('whistle'); }
          else if (e.what === 'skim') { this.sprite('eclat', e.x, e.y, { h: 20, life: 0.18, from: 0.3, to: 1, tint: 0xfff3a8, top: true }); this.sfx.play('thunk'); }
          break;
        case 'fresh':
          this.popNumber(e.x, e.y - 84, T.beach.fresh, '#bfeaff', 24, 1.2);
          this.waves.push({ x: e.x, y: e.y, r: 80, t: 0.3, color: 0xbfeaff });
          this.sfx.play('drink');
          break;
        case 'sunstroke':
          this.popNumber(e.x, e.y - 84, T.beach.stroke, '#ffc4da', 26, 1.2);
          break;
        case 'glare':
          this.popNumber(this.world.hero.x, this.world.hero.y - 90, T.beach.glare, '#fff3c4', 30, 1.9);
          this.sfx.play('inhale');
          break;
        case 'blaze':
          this.flash = 0.2;
          this.shake = Math.max(this.shake, 1);
          this.quake(220, 0.01);
          for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = 60 + Math.random() * 430; this.sprite('eclat', e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, { h: 8, life: 0.45, from: 0.5, to: 0.1, vh: 130, tint: 0xfff3a8, top: true }); }
          this.sfx.play('blast');
          break;
        case 'roll_up':
          this.popNumber(e.x, e.y - 130, T.beach.roll, '#ffffff', 24, 1.1);
          this.dust(e.x, e.y, 10, 170);
          break;
        case 'bounce':
          this.dust(e.x, e.y, 10, 230);
          this.burst(e.x, e.y, 8, 0xe9cfa0);
          this.quake(110, 0.007);
          this.sfx.play('thud');
          break;
        case 'melt':
          this.burst(e.x, e.y, 12, 0xffd9e8);
          this.sfx.play('splat');
          break;
        case 'hatch':
          this.dust(e.x, e.y, 8, 150);
          this.burst(e.x, e.y, 8, 0xe8c88e);
          this.sfx.play('dig');
          break;
        case 'shell':
          // Un bruit sec et deux étincelles bleues : le coup porte mal, sans noyer l'écran de texte.
          this.sprite('eclat', e.x, e.y, { h: 46, life: 0.14, from: 0.25, to: 0.7, tint: 0x9fd4ff, top: true });
          if (this.clock - this.toc < 0.9) break;
          this.toc = this.clock;
          this.popNumber(e.x, e.y - 60, T.beach.shell, '#9fd4ff', 22, 0.7);
          this.sfx.play('clink');
          break;
        case 'parasol': {
          const p = this.parasols.find((q) => q.s.x === e.x && q.s.y === e.y);
          if (p) Object.assign(p, { hop: 0.8, fromX: e.fromX, fromY: e.fromY });
          this.sfx.play('gust');
          break;
        }
        case 'split':
          this.burst(e.x, e.y, 18, 0xf2f8ff);
          this.dust(e.x, e.y, 10, 220);
          break;
        case 'dig':
          if (this.world.zone?.boss?.id === 'maurice') { this.popNumber(e.x, e.y - 150, T.pool.jump, '#bfeaff', 28, 1.1); this.dust(e.x, e.y, 14, 220); this.sfx.play('leap'); break; }
          this.dust(e.x, e.y, 14, 200);
          this.burst(e.x, e.y, 10, 0x8a5d3b);
          this.sfx.play('dig');
          break;
        case 'emerge':
          if (this.world.zone?.boss?.id === 'maurice') { this.splashdown(e.x, e.y); break; }
          this.dust(e.x, e.y, 14, 260);
          this.burst(e.x, e.y, 16, 0x8a5d3b);
          this.quake(200, 0.01);
          break;
        case 'phase':
          this.popNumber(e.x, e.y - 60, fill(T.phase, { n: e.phase }), '#e8c8ff', 34);
          this.burst(e.x, e.y, 26, this.bossColor);
          if (this.world.boss) {
            const { kind, boss } = this.world.boss, key = kind;
            this.bossTalk('rage', 2.4, true, e.phase - 2);
            // Un morceau de lui s'envole.
            for (const [phase, id] of LOSSES[kind] ?? []) if (phase === boss!.phase) { const s = Math.random() < 0.5 ? -1 : 1; this.sprite(`${key}#${id}`, e.x, e.y, { h: 118, life: 1, vx: s * 190, vy: -s * 190, vh: 330, spin: s * 420, top: true }); }
          }
          this.dust(e.x, e.y, 18, 320);
          this.quake(450, 0.014);
          this.punch = 0.06;
          this.sfx.play('phase');
          break;
        case 'bossDown':
          this.popNumber(e.x, e.y - 60, T.bossDown, '#ffe27a', 38);
          this.burst(e.x, e.y, 60, this.bossColor);
          this.burst(e.x, e.y, 40, 0xf2c14e);
          this.dust(e.x, e.y, 24, 420);
          this.crackStar(e.x, e.y, 190);
          this.quake(700, 0.018);
          this.punch = 0.1;
          this.flash = 0.2;
          this.slowDown(0.9, 0.28);
          this.sfx.play('bossDown');
          break;
        case 'spark':
          for (let i = 0; i < Math.min(6, e.count); i++) if (this.embers.length < 40) this.embers.push({ x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 30, t: 0, wait: i * 0.06, side: Math.random() * 2 - 1 });
          break;
        case 'lesson':
          this.hud.lesson(e.kind, e.id, e.slot);
          this.dawn(e.x, e.y, 0.75);
          this.sfx.play('power');
          break;
        case 'major': this.award = e.boss; break;
        case 'minor': this.showMinor(e.id, e.x, e.y); break;
        case 'blocked':
          this.popNumber(e.x, e.y - 40, `${e.n}`, '#ffd9b0', 26);
          this.sprite('eclat', e.x, e.y, { h: 40, life: 0.16, from: 0.6, to: 1.6, angle: Math.random() * 360, top: true });
          this.shell.setScale(1.45, 1.05);
          this.sfx.play('thunk');
          break;
        case 'style':
          this.outfit();
          this.dawn(e.x, e.y, 0.5);
          this.sfx.play('levelUp');
          break;
        case 'levelUp': {
          const h = this.world.hero;
          this.popNumber(h.x, h.y - 20, e.renown > 0 ? fill(T.renownUp, { n: e.renown }) : fill(T.levelUp, { n: e.level }), '#ffe27a', 32);
          for (const r of [40, 80, 130]) this.impacts.push({ x: h.x, y: h.y, r, t: 0.35, color: 0xffe27a });
          this.weather.flash(h.x, h.y, 420, 0xffe27a, 1.1);
          this.hero.cheer = 1.6;
          this.burst(h.x, h.y, 14, 0xffe27a);
          this.sfx.play('levelUp');
          break;
        }
        case 'quest': if (e.n >= e.count) { this.hud.log(fill(T.village.quests.ready, { name: person(e.who).name }), '#9ee06a'); this.sfx.play('gem'); } break;
        case 'thief':
          this.dust(e.x, e.y, 12, 220);
          this.popNumber(e.x, e.y - 30, e.caught ? `${T.village.thiefCaught} +${materialsText(DATA.village.life.thief)}` : T.village.thiefGone, e.caught ? '#ffe27a' : '#ffffff', 24, 1.4);
          if (e.caught) { this.confetti(e.x, e.y); this.sfx.play('kill'); }
          break;
        case 'found': {
          const i = this.lost.findIndex((l) => l.x === e.x && l.y === e.y);
          if (i >= 0) this.lost.splice(i, 1)[0]!.img.setVisible(false);
          this.popNumber(e.x, e.y - 30, T.village.foundIt[e.what as keyof typeof T.village.foundIt], '#ffffff', 26);
          this.confetti(e.x, e.y);
          this.sfx.play(e.what === 'chat' ? 'meow' : e.what === 'poule' || e.what === 'poussin' ? 'cluck' : 'chest');
          break;
        }
        case 'gem':
          this.hud.log(fill(T.supports.found, { name: T.supports.list[e.gem as keyof typeof T.supports.list].name }), '#8fe8ff');
          this.sprite('gemme', e.x, e.y, { h: 20, life: 0.9, from: 1.3, to: 0.7, vh: 70, top: true });
          this.sfx.play('gem');
          break;
        case 'materials':
          // Les épluchures tombent souvent : on ne les annonce pas.
          if (e.found.seve || e.found.noyau) this.hud.log(materialsText(e.found), '#ffd9a0');
          break;
        case 'seeds':
          if (e.count > 1) this.hud.log(fill(T.gotSeeds, { n: e.count }), '#c8f0a8');
          break;
        case 'slam':
          this.impacts.push({ x: e.x, y: e.y, r: e.radius, t: 0.22, color: DANGER });
          this.elementSlam(elemental(e.element), e.x, e.y, e.radius);
          {
            // Le poids du choc suit sa taille, et s'oublie avec la distance.
            const size = e.radius > 105 ? 2 : e.radius > 60 ? 1 : 0, far = Math.hypot(e.x - this.world.hero.x, e.y - this.world.hero.y);
            this.dust(e.x, e.y, 6 + size * 5, 120 + e.radius * 1.3);
            if (size > 0) this.burst(e.x, e.y, 3 + size * 4, 0x8a6a4c);
            if (size === 2) this.crackStar(e.x, e.y, e.radius * 0.7);
            const near = Math.max(0, 1 - far / 420);
            if (size > 0 && near > 0) this.quake(90 + size * 50, (0.002 + size * 0.003) * near);
            this.sfx.play('slam', size);
          }
          break;
        case 'hurt':
          this.heroFlash = 0.18;
          this.hero.ouch = 0.42;
          this.mock();
          if (this.world.boss && Math.random() < 0.5 && this.talk.t <= 0) this.bossTalk('hit', 1.6);
          this.popNumber(e.x, e.y, `-${e.amount}`, '#ff8fb0', 24);
          this.sfx.play('hurt');
          { const k = elemental(e.element); if (k) this.elementHit(k, e.x, e.y, true); }
          this.quake(160, 0.01);
          {
            // Le héros est bousculé à l'opposé du coup, et le temps se retient un instant.
            const from = this.nearest(e.x, e.y), a = from ? Math.atan2(e.y - from.e.y, e.x - from.e.x) : 0, d = toScreen(Math.cos(a), Math.sin(a)), l = Math.hypot(d.x, d.y) || 1;
            const force = Math.min(1, 0.45 + (e.amount / this.world.stats.life) * 3);
            if (from) { this.heroShove.x = (d.x / l) * 16 * force; this.heroShove.y = (d.y / l) * 16 * force; this.burst(e.x, e.y, 5, 0xff8fb0, Math.cos(a), Math.sin(a)); this.kick(Math.cos(a), Math.sin(a), 7 * force); }
            this.sprite('eclat', e.x, e.y, { h: 30, life: 0.13, from: 0.4, to: 1.1 * force + 0.3, tint: 0xff8fb0, angle: Math.random() * 360, top: true });
            if (e.amount > this.world.stats.life * 0.12) this.slowDown(0.07, 0.15);
          }
          this.hud.hurt();
          break;
        case 'freeze':
          this.popNumber(e.x - 26, e.y - 52, T.freeze, '#9be7ff', 21);
          this.waves.push({ x: e.x, y: e.y, r: 80, t: 0.3, color: 0xe9fbff });
          this.shards(e.x, e.y, 8, 150);
          this.spikes(e.x, e.y, 6, 40, 0.75);
          this.sprite('givre_sol', e.x, e.y, { life: 1.8, from: 0.7, to: 1.05, floor: true });
          this.quake(70, 0.004);
          this.sfx.play('freeze');
          break;
        case 'shatter':
          this.popNumber(e.x - 30, e.y - 60, T.shatter, '#ffffff', 27);
          this.shards(e.x, e.y, 13, 440, 1.6);
          this.spikes(e.x, e.y, 7, 85, 1.05);
          this.waves.push({ x: e.x, y: e.y, r: 130, t: 0.3, color: 0x9be7ff });
          this.impacts.push({ x: e.x, y: e.y, r: 80, t: 0.28, color: 0xffffff });
          this.sprite('givre_sol', e.x, e.y, { life: 1.4, from: 1.1, to: 1.6, floor: true });
          this.sprite('eclat', e.x, e.y, { h: 28, life: 0.22, from: 1, to: 3.2, tint: 0xe9fbff, top: true });
          this.quake(220, 0.013);
          this.punch = Math.max(this.punch, 0.065);
          this.sfx.play('shatter');
          break;
        case 'arc':
          this.bolt(e.x, e.y, e.toX, e.toY);
          this.sprite('eclat', e.toX, e.toY, { h: 28, life: 0.14, from: 0.4, to: 1.2, angle: Math.random() * 360, top: true });
          this.sparks(e.toX, e.toY, 5, 190);
          break;
        case 'discharge':
          // La foudre tombe du ciel sur l'ennemi, puis court vers ses voisins.
          this.bolt(e.x, e.y, e.x, e.y, 420);
          this.sprite('eclat', e.x, e.y, { h: 22, life: 0.2, from: 0.8, to: 2.4, angle: Math.random() * 360, top: true });
          this.sparks(e.x, e.y, 9, 280);
          this.crackStar(e.x, e.y, 52);
          this.impacts.push({ x: e.x, y: e.y, r: 62, t: 0.24, color: ELEMENT_COLORS.lightning });
          this.quake(120, 0.008);
          this.punch = Math.max(this.punch, 0.035);
          this.sfx.play('arc');
          break;
        case 'plague':
          this.waves.push({ x: e.x, y: e.y, r: 150, t: 0.3, color: ELEMENT_COLORS.poison });
          this.cloud(e.x, e.y, 150);
          this.sfx.play('plague');
          break;
        case 'evaded':
          this.popNumber(e.x, e.y - 14, T.evaded, '#ffffff', 21);
          for (const s of [-1, 1]) this.sprite('poussiere', e.x + s * 16, e.y - s * 16, { h: 16, life: 0.35, from: 0.5, to: 1, vx: s * 60, vy: -s * 60, alpha: 0.6 });
          this.sfx.play('roll');
          break;
        case 'shielded':
          this.popNumber(e.x, e.y, `(${e.amount})`, '#d8ccff', 21);
          this.impacts.push({ x: e.x, y: e.y, r: 34, t: 0.22, color: 0xd8ccff });
          if (e.broken) { this.burst(e.x, e.y, 14, 0xd8ccff); this.quake(110, 0.006); }
          this.sfx.play(e.broken ? 'snap' : 'thunk');
          break;
        case 'sunrise':
          this.waves.push({ x: e.x, y: e.y, r: 70, t: 0.35, color: 0xffe27a });
          this.sfx.play('gem');
          break;
        case 'harm': {
          const view = this.views.get(e.id);
          if (view && e.element !== 'poison' && e.element !== 'bleed') view.flash = 0.09;
          if (e.element === 'bleed') {
            for (let i = 0; i < 3; i++) this.sprite('goutte', e.x + (Math.random() - 0.5) * 24, e.y + (Math.random() - 0.5) * 24, { h: 34, life: 0.4, from: 0.4, to: 0.2, vh: -90, tint: 0xff9dbb, top: true });
            this.popNumber(e.x - 24, e.y + 8, String(e.amount), '#ffb3c8', 19);
          } else if (e.element === 'poison') {
            // Chaque morsure se voit : le nuage gonfle d'un coup, et le chiffre grossit avec la dose.
            this.sprite('nuage', e.x, e.y, { h: 24, life: 0.42, from: 0.35, to: 0.9, alpha: 0.7, angle: Math.random() * 360, top: true });
            this.fumes(e.x, e.y, 2, 80);
            const share = e.amount / Math.max(1, this.world.enemies.find((q) => q.id === e.id)?.def.life ?? 1);
            this.popNumber(e.x, e.y - 4, String(e.amount), '#b7f56a', 18 + Math.min(8, share * 160));
            if (e.fatal) {
              this.cloud(e.x, e.y, 90);
              this.waves.push({ x: e.x, y: e.y, r: 90, t: 0.3, color: ELEMENT_COLORS.poison });
              this.quake(90, 0.005);
              this.sfx.play('plague');
            }
          } else this.popNumber(e.x + 26, e.y + 10, String(e.amount), e.element === 'cold' ? '#9be7ff' : '#ffee5c', 23);
          break;
        }
        case 'roll': this.sfx.play('roll'); break;
        case 'mount':
          this.saddling = 1;
          this.dust(e.x, e.y, 10, 170);
          this.sfx.play('jump'); this.sfx.play('monture', Object.keys(DATA.mounts.list).indexOf(e.mount));
          break;
        case 'dismount': {
          this.dust(e.x, e.y, 10, 170);
          this.landing = Math.max(this.landing, 0.7);
          this.sfx.play('touch');
          const why = T.mounts.off[e.why as keyof typeof T.mounts.off];
          if (why) this.hud.log(why, '#ffe27a');
          break;
        }
        case 'noMount': if (e.why !== 'busy') { this.hud.log(T.mounts.no[e.why], '#ffe27a'); this.sfx.play('denied'); } break;
        case 'cosmetic': this.adorned(e.id); break;
        case 'tamed': this.tamed(e.mount); break;
        case 'jump': this.sfx.play('jump'); this.dust(e.x, e.y, 5, 90); break;
        case 'landed': this.sfx.play('touch'); this.dust(e.x, e.y, 7, 120); this.landing = Math.max(this.landing, 0.7); break;
        case 'vaulted': this.sfx.play('jump'); this.dust(e.x, e.y, 4, 90); break;
        case 'flask': this.hero.drink = 0.6; this.sfx.play('flask'); break;
        case 'death':
          this.deaths++;
          this.sfx.play('death');
          break;
      }
    }
    this.world.events.length = 0;
    this.sfx.pan = 0;
  }

  // --- Éléments ------------------------------------------------------------------------------

  private shards(x: number, y: number, count: number, speed: number, size = 1): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.6, v = speed * (0.5 + Math.random() * 0.7);
      this.sprite('cristal', x, y, { h: 26, life: 0.34 + Math.random() * 0.14, from: (0.6 + Math.random() * 0.6) * size, to: 0.3 * size, angle: Math.random() * 360, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 130 + Math.random() * 150, spin: (Math.random() - 0.5) * 900, top: true });
    }
  }

  /** Pointes de glace qui jaillissent du sol autour d'un ennemi. */
  private spikes(x: number, y: number, count: number, radius: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4, r = radius * (0.75 + Math.random() * 0.35);
      const k = size * (0.7 + Math.random() * 0.5);
      this.sprite('pic_glace', x + Math.cos(a) * r, y + Math.sin(a) * r, { life: 0.5 + Math.random() * 0.15, from: k * 0.5, to: k, flip: Math.random() < 0.5, angle: Math.cos(a - Math.PI / 4) * 16, foot: true });
    }
  }

  /** Étincelles jetées par une décharge. */
  private sparks(x: number, y: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.5 + Math.random() * 0.6);
      this.sprite('etincelle', x, y, { h: 26, life: 0.28 + Math.random() * 0.14, from: 0.9, to: 0.3, angle: Math.random() * 360, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 120 + Math.random() * 120, spin: 700, top: true });
    }
  }

  /** Gros nuage de poison qui s'ouvre, avec sa flaque. */
  private cloud(x: number, y: number, radius: number): void {
    this.sprite('flaque_poison', x, y, { life: 1.3, from: radius / 130, to: radius / 80, floor: true });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
      this.sprite('nuage', x, y, { h: 22, life: 0.5 + Math.random() * 0.25, from: 0.6, to: radius / 62, vx: Math.cos(a) * radius * 1.3, vy: Math.sin(a) * radius * 1.3, vh: 30, alpha: 0.9, angle: Math.random() * 360, top: true });
    }
    this.fumes(x, y, 10, radius * 1.8);
  }

  private fumes(x: number, y: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random(), v = speed * (0.3 + Math.random() * 0.7);
      this.sprite(i % 3 ? 'poussiere' : 'bulle', x, y, { h: 14, life: 0.45 + Math.random() * 0.35, from: 0.5, to: i % 3 ? 1.5 : 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 50, alpha: 0.8, ...(i % 3 ? { tint: ELEMENT_COLORS.poison } : {}) });
    }
  }

  /** Éclair d'un point à l'autre, à hauteur de corps, ou tombé du ciel si `high` est donné. */
  private bolt(x: number, y: number, toX: number, toY: number, high = 28, thin = false): void {
    this.arcs.push({ from: { x, y }, to: { x: toX, y: toY }, high, t: high > 100 ? 0.3 : 0.26, seed: Math.random() * 100, thin });
  }

  /** Marque un coup élémentaire, porté ou reçu. */
  private elementHit(k: Element, x: number, y: number, heavy: boolean): void {
    this.weather.flash(x, y, heavy ? 190 : 110, ELEMENT_COLORS[k], 0.35);
    if (k === 'cold') { this.shards(x, y, heavy ? 7 : 4, heavy ? 230 : 160, heavy ? 1.3 : 1); this.sprite('eclat', x, y, { h: 28, life: 0.16, from: 0.5, to: heavy ? 1.7 : 1.1, tint: 0xc4f1ff, angle: Math.random() * 360, top: true }); }
    else if (k === 'poison') { this.fumes(x, y, heavy ? 8 : 5, heavy ? 170 : 110); this.sprite('nuage', x, y, { h: 26, life: 0.3, from: 0.5, to: heavy ? 1.5 : 1, angle: Math.random() * 360, top: true }); }
    else for (let i = heavy ? 3 : 1; i > 0; i--) { const a = Math.random() * Math.PI * 2, d = heavy ? 62 : 44; this.bolt(x, y, x + Math.cos(a) * d, y + Math.sin(a) * d); }
    this.sfx.play(k);
  }

  /** Coup ennemi au sol : la glace jaillit, la foudre tombe, le poison se répand. */
  private elementSlam(k: Element | null, x: number, y: number, radius: number): void {
    if (!k) return;
    this.impacts.push({ x, y, r: radius * 0.8, t: 0.26, color: ELEMENT_COLORS[k] });
    if (k === 'lightning') { this.bolt(x, y, x, y, 420); this.sprite('eclat', x, y, { h: 6, life: 0.16, from: 0.5, to: 1.8, top: true }); }
    else if (k === 'cold') this.shards(x, y, 12, radius * 1.6);
    else this.fumes(x, y, 14, radius * 1.7);
    this.sfx.play(k);
  }

  private renderArcs(dt: number): void {
    for (const a of this.arcs) {
      a.t -= dt;
      const p = toScreen(a.from.x, a.from.y), q = toScreen(a.to.x, a.to.y);
      const sky = a.high > 100, n = sky ? 9 : 6;
      const start = { x: p.x + (sky ? 40 : 0), y: p.y - a.high }, end = { x: q.x, y: q.y - (sky ? 0 : a.high) };
      const l = Math.hypot(end.x - start.x, end.y - start.y) || 1, nx = -(end.y - start.y) / l, ny = (end.x - start.x) / l;
      const pts = Array.from({ length: n + 1 }, (_, i) => {
        // Le tracé change quelques fois pendant sa courte vie : il crépite.
        const jag = i === 0 || i === n ? 0 : Math.sin(a.seed + i * 12.9 + Math.floor(a.t * 26) * 7.7) * Math.min(sky ? 40 : 22, l * 0.16);
        return new Phaser.Math.Vector2(start.x + ((end.x - start.x) * i) / n + nx * jag, start.y + ((end.y - start.y) * i) / n + ny * jag);
      });
      const k = Math.min(1, Math.max(0, a.t / 0.16));
      const lines = [pts];
      // Une branche ou deux quittent le tracé des grands éclairs.
      if (!a.thin && l > 60) for (const i of sky ? [3, 6] : [2]) {
        const o = pts[i]!, side = Math.sin(a.seed + i * 5) > 0 ? 1 : -1, r = sky ? 46 : 26;
        lines.push([o, new Phaser.Math.Vector2(o.x + nx * side * r * 0.6 + ny * r * 0.3, o.y + ny * side * r * 0.6 + r * 0.3), new Phaser.Math.Vector2(o.x + nx * side * r * 1.3, o.y + ny * side * r * 1.3 + r * 0.7)]);
      }
      const w = a.thin ? 0.55 : sky ? 1.5 : 1;
      lines.forEach((line, i) => this.fx.lineStyle(15 * w * (i ? 0.5 : 1), 0x4a3cc4, k * 0.75).strokePoints(line));
      lines.forEach((line, i) => this.fx.lineStyle(8 * w * (i ? 0.5 : 1), ELEMENT_COLORS.lightning, k).strokePoints(line));
      this.fx.lineStyle(2.5 * w, 0xffffff, k).strokePoints(pts);
    }
    this.arcs = this.arcs.filter((a) => a.t > 0);
  }

  /** État élémentaire d'un ennemi : teinte, glace, étincelles, bulles. */
  private renderAilments(e: Enemy, body: Phaser.GameObjects.Image, x: number, y: number, dt: number): void {
    const a = e.ail;
    if (body.tintMode !== Phaser.TintModes.FILL) {
      if (a.frozen > 0) body.setTint(0x8fdcff);
      else if (a.chill > 0) body.setTint(0x9adcff);
      else if (a.poison > 0) body.setTint(0x9fe05a);
    }
    // Une élite élémentaire s'annonce de loin.
    const own = elemental(e.elite?.mods.map((m) => DATA.elites.modifiers[m]?.element).find(Boolean));
    if (own) {
      this.marks.lineStyle(3, ELEMENT_COLORS[own], 0.9).strokePoints(this.groundShape(x, y, e.def.radius + 14 + Math.sin(this.clock * 4) * 2), true);
      const t = Math.random() * Math.PI * 2, r = e.def.radius + 12, sx = x + Math.cos(t) * r, sy = y + Math.sin(t) * r;
      if (own === 'lightning') { if (Math.random() < dt * 7) this.bolt(sx, sy, x + Math.cos(t + 1.3) * r, y + Math.sin(t + 1.3) * r, 12 + Math.random() * 60, true); }
      else if (Math.random() < dt * 11) this.sprite(own === 'cold' ? 'cristal' : 'bulle', sx, sy, { h: 6, life: 0.8, from: 0.65, to: 0.3, vh: 85, top: true });
    }
    const p = toScreen(x, y);
    if (a.frozen > 0) {
      const img = (this.ice[this.iceCount] ??= this.add.image(0, 0, 'glace').setOrigin(0.5, 0.93));
      this.iceCount++;
      // La glace tremble avant de céder.
      const shake = a.frozen < 0.35 ? Math.sin(this.clock * 70) * 2 : 0;
      img.setVisible(true).setPosition(p.x + shake, p.y + 3).setScale(Math.max(body.displayWidth / 74, 0.7), body.displayHeight / 84).setDepth(p.y + 0.2);
    } else if (a.chill > 0 && Math.random() < dt * 3) this.sprite('cristal', x, y, { h: 40, life: 0.5, from: 0.35, to: 0.2, vh: -50, angle: Math.random() * 90, top: true });
    if (a.shock > 0 && Math.random() < dt * 9) {
      const t = Math.random() * Math.PI * 2, r = e.def.radius * 1.1;
      this.arcs.push({ from: { x: x + Math.cos(t) * r, y: y + Math.sin(t) * r }, to: { x: x + Math.cos(t + 1.6) * r, y: y + Math.sin(t + 1.6) * r }, high: 20 + Math.random() * 24, t: 0.14, thin: true, seed: Math.random() * 100 });
    }
    if (a.poison > 0 && Math.random() < dt * 4) this.sprite('nuage', x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, { h: 8, life: 0.9, from: 0.3, to: 0.75, alpha: 0.55, vh: 38, angle: Math.random() * 360 });
    if (a.poison > 0 && Math.random() < dt * 9) this.sprite('bulle', x + (Math.random() - 0.5) * 24, y, { h: 26 + Math.random() * 20, life: 0.6, from: 0.35, to: 0.7, vh: 55, top: true });
  }

  /** Geste de l'Encrière : la plume fouette l'air. */
  private inkCast(skill: string, x: number, y: number): void {
    const a = this.world.hero.attack?.angle ?? this.world.hero.aim, dx = Math.cos(a), dy = Math.sin(a);
    this.recoil = 1;
    if (skill === 'siphon') { this.sfx.play('siphon'); return; }
    if (skill === 'flaque') { this.stain(x, y, 112); this.burst(x, y, 12, INK_DARK); this.sfx.play('splat'); return; }
    if (skill === 'saut_page') { this.burst(x, y, 12, INK_LIGHT); this.sfx.play('brush'); return; }
    if (skill === 'rature') { this.sfx.play('brush'); this.kick(dx, dy, 9); this.burst(x + dx * 40, y + dy * 40, 10, INK_DARK); return; }
    this.sfx.play('scratch');
    this.kick(-dx, -dy, 2);
    this.sprite('eclat', x + dx * 36, y + dy * 36, { h: 24, life: 0.07, from: 0.25, to: 0.55, top: true });
  }

  /** Départ d'un sort d'ombre. */
  private shadeCast(skill: string, x: number, y: number): void {
    const a = this.world.hero.attack?.angle ?? this.world.hero.aim, dx = Math.cos(a), dy = Math.sin(a);
    this.burst(x, y, 10, DUSK);
    switch (skill) {
      case 'faux_volante': this.sfx.play('sweep'); this.kick(dx, dy, 7); break;
      case 'main_ombre': this.sfx.play('grasp'); this.kick(-dx, -dy, 8); break;
      case 'pas_ombre': this.sfx.play('fade'); this.waves.push({ x, y, r: 70, t: 0.3, color: GLOW }); break;
      case 'ronde': this.sfx.play('unleash'); this.waves.push({ x, y, r: 170, t: 0.3, color: GLOW }); break;
      case 'recolte': this.sfx.play('reap'); this.waves.push({ x, y, r: 290, t: 0.3, color: DUSK }, { x, y, r: 200, t: 0.3, color: GLOW }); this.punch = Math.max(this.punch, 0.05); this.quake(180, 0.009); break;
      default: this.sfx.play('grasp'); this.waves.push({ x, y, r: 130, t: 0.3, color: DUSK });
    }
  }

  /** Une ombre arrachée : un coup de faux sur le porteur, et l'ombre file vers l'héroïne. */
  private harvest(e: { n: number; x: number; y: number }): void {
    const h = this.world.hero, angle = Math.random() * 360;
    for (const s of [0, 90].slice(0, e.n >= 3 ? 2 : 1)) this.sprite('trait', e.x, e.y, { h: 34, life: 0.22, from: 1.3, to: 2.3, angle: angle + s, top: true });
    this.sprite('eclat', e.x, e.y, { h: 30, life: 0.2, from: 0.6, to: 1.3 + e.n * 0.3, angle, tint: GLOW, top: true });
    this.burst(e.x, e.y, 5 + e.n * 3, DUSK);
    for (let i = 0; i < e.n; i++) this.sprite('ombre', e.x, e.y, { h: 34 + i * 12, life: 0.36 + i * 0.06, from: 1.2, to: 0.5, vx: (h.x - e.x) * (2.6 - i * 0.3), vy: (h.y - e.y) * (2.6 - i * 0.3), top: true });
  }

  /** Double qui fauche, ou vague d'ombre. */
  private shadeBlast(skill: string, x: number, y: number, radius: number): void {
    this.impacts.push({ x, y, r: radius, t: 0.22, color: GLOW });
    this.waves.push({ x, y, r: radius * 1.25, t: 0.3, color: DUSK });
    if (skill === 'pas_ombre') this.swings.push({ x, y, angle: Math.random() * 6.28, half: Math.PI, range: radius, t: 0.3, life: 0.3, heavy: true, special: true, dir: 1, dark: true });
    this.burst(x, y, 14, DUSK); this.burst(x, y, 6, GLOW);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; this.sprite('lambeau', x, y, { h: 22, life: 0.45, from: 1.2, to: 0.4, vx: Math.cos(a) * radius * 1.7, vy: Math.sin(a) * radius * 1.7, vh: 90, angle: Math.random() * 360 }); }
    this.quake(150, 0.008); this.punch = Math.max(this.punch, 0.035);
    this.sfx.play('finisher');
  }

  /** Un coup d'ombre porte. Du bout de la lame, il claque plus fort. */
  private shadeHit(e: { skill: string; nx: number; ny: number; x: number; y: number; amount: number; crit: boolean; heavy: boolean; tip?: boolean }, view: EnemyView | undefined): void {
    const tick = e.skill === 'voile' || e.skill === 'ronde', big = e.heavy || e.crit;
    this.popNumber(e.x, e.y, String(e.amount), e.crit ? '#ffe27a' : e.tip || e.skill === 'recolte' ? '#e6d6ff' : '#ffffff', e.crit && e.heavy ? 40 : big ? 33 : tick ? 17 : e.tip ? 27 : 21);
    this.burst(e.x, e.y, tick ? 2 : e.heavy ? 11 : 6, DUSK, e.nx, e.ny);
    if (tick) { if (e.skill === 'ronde') { this.sfx.play('hit'); this.sprite('trait', e.x, e.y, { h: 30, life: 0.12, from: 0.7, to: 1.2, angle: Math.random() * 360, top: true }); } return; }
    this.freeze(e.heavy ? 0.07 : e.crit ? 0.055 : e.tip ? 0.048 : 0.036, !e.heavy);
    this.cut(e, view);
    this.sfx.play(e.heavy ? 'heavy' : 'hit');
    this.quake(e.heavy ? 150 : 70, e.heavy ? 0.011 : 0.003);
    this.kick(e.nx, e.ny, e.heavy ? 15 : e.tip ? 7 : 4);
    this.sprite('eclat', e.x, e.y, { h: 30, life: e.heavy ? 0.2 : 0.14, from: 0.5, to: e.heavy ? 2.2 : e.tip ? 1.5 : 0.95, angle: Math.random() * 360, top: true, ...(e.crit ? {} : { tint: e.tip ? GLOW : 0xffffff }) });
    if (e.tip) this.sprite('trait', e.x, e.y, { h: 32, life: 0.16, from: 1.1, to: 1.9, angle: Math.random() * 360, tint: GLOW, top: true });
    if (e.heavy) this.punch = Math.max(this.punch, 0.05);
  }

  private stain(x: number, y: number, radius: number): void {
    this.sprite('tache', x, y, { life: 1.1, from: (radius * 1.42) / 90, alpha: 0.75, floor: true, flip: Math.random() < 0.5 });
  }

  /** Une zone d'encre éclate : colonne de gouttes, anneau lilas et tache au sol. */
  private splash(skill: string, x: number, y: number, radius: number, chain: number): void {
    // Chaque réaction du combo est plus haute, plus large et secoue plus que la précédente.
    const k = Math.min(5, chain) - 1;
    const huge = skill === 'paraphe', big = huge || skill === 'flaque' || radius > 140;
    this.stain(x, y, radius);
    this.impacts.push({ x, y, r: radius, t: 0.22, color: INK_LIGHT }, { x, y, r: radius * 0.6, t: 0.28, color: 0xffffff });
    this.burst(x, y, huge ? 40 : big ? 22 : 12, INK_DARK);
    this.burst(x, y, big ? 10 : 6, INK_LIGHT);
    this.sprite('eclat', x, y, { h: 20, life: 0.17, from: 0.8, to: (huge ? 3.8 : big ? 3 : 2.3) + k * 0.25, angle: Math.random() * 360, top: true });
    const height = (huge ? 1.5 : big ? 1.15 : 0.8) + k * 0.16;
    this.sprite('geyser', x, y, { life: 0.34 + k * 0.03, from: height * 0.55, to: height * 1.15, flip: Math.random() < 0.5, foot: true });
    if (big && !huge) for (const s of [-1, 1]) this.sprite('geyser', x + s * radius * 0.5, y - s * radius * 0.5, { life: 0.28, from: height * 0.3, to: height * 0.7, flip: s < 0, foot: true });
    this.dust(x, y, 6 + k * 2, 200 + k * 45);
    // Onde de choc : de plus en plus large, jaune pâle à partir de la troisième réaction.
    this.waves.push({ x, y, r: radius * (1.5 + k * 0.18), t: 0.3, color: chain >= 3 || huge ? 0xffe27a : 0xe6deff });
    if (chain >= 3 || huge) this.crackStar(x, y, radius * 0.8);
    for (let i = 0; i < (huge ? 14 : big ? 9 : 5); i++) {
      const a = Math.random() * Math.PI * 2, v = radius * (0.8 + Math.random());
      this.sprite('goutte', x, y, { h: 16, life: 0.42, from: 1, to: 0.4, angle: -90, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 260 + Math.random() * 220, top: true });
    }
    this.quake(huge ? 360 : (big ? 210 : 150) + k * 30, huge ? 0.018 : (big ? 0.011 : 0.008) + k * 0.0018);
    this.punch = Math.max(this.punch, huge ? 0.09 : (big ? 0.05 : 0.035) + k * 0.009);
    if (huge || chain >= 3) this.flash = Math.max(this.flash, huge ? 0.12 : 0.05 + k * 0.012);
    this.sfx.play(huge ? 'paraphe' : big ? 'splash' : 'splat');
    if (!huge) this.sfx.play('boom', k);
  }

  private inkHit(e: { id: number; skill: string; nx: number; ny: number; x: number; y: number; amount: number; crit: boolean; heavy: boolean }, view: EnemyView | undefined): void {
    const tick = e.skill === 'flaque' && !e.heavy || e.skill === 'siphon';
    const d = toScreen(e.nx, e.ny), l = Math.hypot(d.x, d.y) || 1, force = tick ? 2 : e.heavy ? 26 : 15;
    if (!tick && e.skill !== 'gribouillis') this.freeze(e.heavy ? 0.05 : 0.026, !e.heavy);
    if (view) {
      view.shoveX = (d.x / l) * force; view.shoveY = (d.y / l) * force;
      if (e.heavy) view.tossSpeed = Math.max(view.tossSpeed, 330 + Math.min(5, this.combo.n) * 45);
    }
    if (!tick && e.skill !== 'trait_plume' && e.skill !== 'gribouillis') this.combo.total += e.amount;
    this.popNumber(e.x, e.y, String(e.amount), e.crit ? '#ffe27a' : '#ffffff', e.crit || e.heavy ? 28 + Math.min(5, this.combo.n) * 2 : tick ? 15 : 20);
    this.burst(e.x, e.y, tick ? 1 : 5, INK_DARK);
    if (tick) return;
    this.sprite('eclat', e.x, e.y, { h: 30, life: 0.12, from: 0.4, to: e.heavy ? 1.3 : 0.9, angle: Math.random() * 360, top: true });
    this.sfx.play(e.skill === 'gribouillis' ? 'hit' : 'splat');
    this.kick(e.nx, e.ny, e.heavy ? 11 : e.skill === 'gribouillis' ? 0.5 : 4);
    if (e.skill !== 'gribouillis') this.quake(60, e.heavy ? 0.006 : 0.002);
  }

  /** Départ d'une flèche : l'arc recule, un trait de lumière jaillit, la caméra encaisse. */
  private loose(skill: string, x: number, y: number): void {
    const heavy = skill === 'perce_vent';
    const a = this.world.hero.attack?.angle ?? this.world.hero.aim, dx = Math.cos(a), dy = Math.sin(a);
    const d = toScreen(dx, dy), angle = (Math.atan2(d.y, d.x) * 180) / Math.PI;
    this.recoil = 1;
    if (skill === 'pas_de_brise') this.sfx.play('gust');
    this.sfx.play(heavy ? 'longbow' : 'bow');
    this.kick(-dx, -dy, heavy ? 15 : skill === 'tir_vif' ? 2.5 : 6);
    this.sprite('eclat', x + dx * 34, y + dy * 34, { h: 24, life: heavy ? 0.14 : 0.08, from: heavy ? 0.7 : 0.35, to: heavy ? 1.7 : 0.65, angle, top: true });
    if (!heavy) return;
    this.sprite('trait', x + dx * 110, y + dy * 110, { h: 24, life: 0.16, from: 1.6, to: 2.6, angle, top: true });
    this.dust(x, y, 10, 210);
    this.quake(140, 0.007);
    this.punch = Math.max(this.punch, 0.035);
  }

  /** Une flèche touche : elle se plante, traverse l'ennemi d'un trait de lumière et le secoue. */
  private arrowHit(e: { id: number; skill: string; nx: number; ny: number; x: number; y: number; amount: number; crit: boolean; heavy: boolean }, view: EnemyView | undefined): void {
    const h = this.world.hero;
    const heavy = e.skill === 'perce_vent', light = e.skill === 'tir_vif';
    const far = Math.hypot(e.x - h.x, e.y - h.y) || 1;
    // Un ricochet vient d'un autre ennemi, pas de l'archère.
    const nx = e.skill === 'ricochet' ? e.nx : (e.x - h.x) / far, ny = e.skill === 'ricochet' ? e.ny : (e.y - h.y) / far;
    const d = toScreen(nx, ny), l = Math.hypot(d.x, d.y) || 1, angle = (Math.atan2(d.y, d.x) * 180) / Math.PI;
    const force = heavy ? 34 : light ? 16 : 24;
    this.freeze(heavy ? 0.075 : light ? 0.022 : 0.036, !heavy);
    if (view) {
      view.shoveX = (d.x / l) * force; view.shoveY = (d.y / l) * force;
      if (!heavy) {
        if (view.stuck.length >= 4) view.stuck.shift();
        view.stuck.push({ x: (Math.random() - 0.5) * 14 - (d.x / l) * 6, h: 20 + Math.random() * 20, angle: angle + (Math.random() - 0.5) * 24, t: 1.8 });
      }
    }
    this.popNumber(e.x, e.y, String(e.amount), e.crit ? '#ffe27a' : '#ffffff', e.crit || heavy ? 28 : light ? 20 : 23);
    this.burst(e.x, e.y, heavy ? 10 : light ? 4 : 6, 0xf4ecff);
    this.sprite('eclat', e.x, e.y, { h: 30, life: heavy ? 0.18 : 0.12, from: 0.45, to: heavy ? 1.9 : light ? 0.95 : 1.25, angle: Math.random() * 360, top: true });
    this.sprite('trait', e.x + nx * 26, e.y + ny * 26, { h: 30, life: heavy ? 0.2 : 0.13, from: heavy ? 1.2 : 0.55, to: heavy ? 2.2 : 1.1, angle, vx: nx * 260, vy: ny * 260, top: true });
    this.sfx.play(heavy ? 'pierce' : 'thunk');
    this.kick(nx, ny, heavy ? 18 : light ? 4 : 8);
    if (!heavy) this.quake(60, e.crit ? 0.005 : 0.002);
    if (heavy) { this.quake(160, 0.012); this.punch = Math.max(this.punch, 0.055); }
  }

  /** Le corps touché s'écrase, bascule dans le sens du coup, puis revient en vibrant. */
  private jolt(view: EnemyView | undefined, nx: number, ny: number, force: number): void {
    if (!view || (view.jolt < 0.12 && view.joltForce > force)) return;
    const d = toScreen(nx, ny), l = Math.hypot(d.x, d.y) || 1;
    view.jolt = 0; view.joltForce = force;
    view.tilt = (d.x / l) * 36 * force;
    view.shoveX = (d.x / l) * 26 * force; view.shoveY = (d.y / l) * 26 * force;
  }

  /** Trace de lame sur l'ennemi : elle suit le sens du balayage, qui alterne d'un coup à l'autre. */
  private cut(e: { skill: string; nx: number; ny: number; x: number; y: number; crit: boolean; heavy: boolean }, view: EnemyView | undefined): void {
    if (!view || DATA.skills[e.skill]?.kind === 'storm') return;
    const d = toScreen(e.nx, e.ny), a = this.world.hero.attack, slant = e.heavy ? 90 : a?.step === 1 ? -55 : 55;
    const size = e.heavy ? 1.6 : 1;
    this.sprite('trait', e.x, e.y, { h: 32, life: e.heavy ? 0.19 : 0.13, from: size, to: size * 1.5, angle: (Math.atan2(d.y, d.x) * 180) / Math.PI + slant, top: true });
    if (e.skill === 'taillade' || e.skill === 'coup') { this.kick(e.nx, e.ny, e.heavy ? 16 : 6); if (e.heavy) this.punch = Math.max(this.punch, 0.045); }
    if (e.crit) {
      this.sprite('trait', e.x, e.y, { h: 32, life: 0.17, from: size, to: size * 1.6, angle: (Math.atan2(d.y, d.x) * 180) / Math.PI - slant, top: true });
      this.punch = Math.max(this.punch, 0.02);
    }
  }

  private nearest(x: number, y: number): { e: Enemy; v: EnemyView } | null {
    let best: { e: Enemy; v: EnemyView } | null = null, far = 700;
    for (const e of this.world.enemies) {
      const v = this.views.get(e.id), d = Math.hypot(e.x - x, e.y - y);
      if (v && e.alive && e.state !== 'sleep' && d < far) { far = d; best = { e, v }; }
    }
    return best;
  }

  /** Fige l'image sur un coup porté. Suit le réglage des secousses. */
  private freeze(seconds: number, light = false): void {
    if (this.shake <= 0 || (light && this.rest > 0)) return;
    // Une élite qui tombe garde toujours son arrêt.
    const given = seconds >= 0.1 ? seconds : Math.min(seconds, this.breath);
    if (given < BREATH.least || given <= this.stop) return;
    this.breath = Math.max(0, this.breath - (given - Math.max(0, this.stop)));
    this.stop = given;
    this.rest = Math.max(this.rest, given * 2.2);
  }

  /** Ralentit tout le jeu un court instant. Suit le réglage des secousses. */
  private slowDown(seconds: number, speed: number): void {
    if (this.shake <= 0 || (this.slow.t > 0 && this.slow.speed <= speed && this.slow.t > seconds)) return;
    const cost = seconds * (1 - speed);
    // Rupture et mort d'une élite passent toujours, un coup reçu en pleine mêlée non.
    if (cost < 0.1 && cost > this.breath) return;
    this.breath = Math.max(0, this.breath - cost);
    this.slow.t = seconds; this.slow.speed = speed;
  }

  /** Un monstre tombe : il vole, éclabousse dans le sens du coup et laisse une trace de sa couleur. */
  /** Un monstre proche ricane quand le héros est touché. */
  private mock(): void {
    if (this.gossip > 0) return;
    const h = this.world.hero, near = this.world.enemies.filter((q) => q.alive && !q.boss && !q.hidden && !q.def.rooted && q.state !== 'sleep' && q.state !== 'windup' && Math.hypot(q.x - h.x, q.y - h.y) < 330), e = near[Math.floor(Math.random() * near.length)];
    const v = e && this.views.get(e.id);
    if (v) { v.mood = { kind: 'rire', t: 1 }; this.gossip = 2.6; }
  }

  private fell(e: { id: number; kind: string; x: number; y: number; vx: number; vy: number }): void {
    const color = DEBRIS[e.kind] ?? 0xffffff, speed = Math.hypot(e.vx, e.vy) || 1, nx = e.vx / speed, ny = e.vy / speed, pushed = speed > 40;
    const enemy = this.world.enemies.find((q) => q.id === e.id), elite = enemy?.elite !== null && enemy?.elite !== undefined;
    this.burst(e.x, e.y, elite ? 20 : 9, color, pushed ? nx : 0, pushed ? ny : 0);
    if (e.kind in DATA.bosses) this.leave(e); else this.throwBody(e);
    // Un petit fantôme s'en va, et un voisin s'affole.
    this.sprite('fantome', e.x, e.y, { h: 34, life: 1.1, from: elite ? 1.1 : 0.5, to: elite ? 1.4 : 0.72, vh: 85, vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 26, alpha: 0.62, top: true });
    this.weather.flash(e.x, e.y, elite ? 260 : 100, 0xfff3c4, elite ? 0.6 : 0.25);
    if (this.gossip <= 0) {
      const pal = this.world.enemies.find((q) => q.id !== e.id && q.alive && !q.boss && !q.hidden && q.state === 'approach' && Math.hypot(q.x - e.x, q.y - e.y) < 170), v = pal && this.views.get(pal.id);
      if (v) { v.mood = { kind: 'peur', t: 0.7 }; this.gossip = 1.6; }
    }
    this.freeze(elite ? 0.13 : 0.06, !elite);
    for (let i = 0; i < (elite ? 7 : 3); i++) {
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 90;
      this.sprite('poussiere', e.x, e.y, { h: 20, life: 0.3 + Math.random() * 0.2, from: 0.45, to: elite ? 1.7 : 1.05, vx: Math.cos(a) * v + (pushed ? nx * 110 : 0), vy: Math.sin(a) * v + (pushed ? ny * 110 : 0), vh: 25, tint: color, alpha: 0.8 });
    }
    this.sprite('tache', e.x + (pushed ? nx * 22 : 0), e.y + (pushed ? ny * 22 : 0), { life: 2.6, from: elite ? 0.75 : 0.36, to: elite ? 0.8 : 0.4, tint: color, alpha: 0.42, floor: true, flip: Math.random() < 0.5 });
    this.sfx.play('kill', this.streak.n);
    this.sfx.crushed(e.kind);
    this.streak.n = Math.min(8, this.streak.n + 1); this.streak.t = 0.45;
    // Faucher tout un groupe d'un coup pousse un peu l'image.
    if (this.streak.n >= 4) this.punch = Math.max(this.punch, 0.012 + this.streak.n * 0.003);
    if (!elite || enemy?.boss) return;
    this.sprite('eclat', e.x, e.y, { h: 34, life: 0.24, from: 0.8, to: 3.4, angle: Math.random() * 360, top: true });
    for (const r of [70, 120]) this.waves.push({ x: e.x, y: e.y, r, t: 0.3, color: 0xffe27a });
    this.quake(240, 0.011);
    this.punch = Math.max(this.punch, 0.06);
    this.slowDown(0.24, 0.25);
    this.sfx.play('eliteDown');
  }

  /** Monstre qui marche ou se dispute, faute d'avoir vu le héros. */
  private dozing(e: Enemy): boolean {
    const s = this.world.scenes.find((q) => q.pack === e.pack);
    return s?.state === 'idle' && (s.kind === 'ronde' || s.kind === 'chamaillerie');
  }

  /** Sens de marche d'une ronde ; les querelleurs, eux, se font face. */
  private facesLeft(e: Enemy): boolean {
    const s = this.world.scenes.find((q) => q.pack === e.pack)!;
    return s.kind === 'ronde' ? Math.cos(e.angle) - Math.sin(e.angle) < 0 : toScreen(s.x, s.y).x < toScreen(e.x, e.y).x;
  }

  /** Durée du tracé d'un coup. */
  private swingLook(skill: string): { t: number; life: number; special: boolean } {
    const life = skill === 'taillade' || skill === 'coup' || skill === 'fauchage' ? 0.22 : skill === 'toupie' ? 0.24 : 0.28;
    return { t: life, life, special: skill !== 'taillade' && skill !== 'coup' && skill !== 'fauchage' };
  }

  private swingEffects(e: { skill: string; power: number; range: number; heavy: boolean; x: number; y: number; angle: number }): void {
    const cos = Math.cos(e.angle), sin = Math.sin(e.angle);
    switch (e.skill) {
      case 'fendoir':
        this.crack(e.x + cos * 26, e.y + sin * 26, e.angle, e.range + 10);
        this.dust(e.x + cos * e.range * 0.7, e.y + sin * e.range * 0.7, 9, 170);
        this.quake(170, 0.011);
        this.kick(cos, sin, 10);
        this.sfx.play('fendoir');
        break;
      case 'dernier_mot':
        // Plus la Fureur dépensée est grande, plus l'écran réagit.
        for (let i = -2; i <= 2; i++) this.crack(e.x + cos * 30, e.y + sin * 30, e.angle + i * 0.6, e.range * (1 - Math.abs(i) * 0.14));
        this.dust(e.x + cos * 60, e.y + sin * 60, 18, 300);
        this.quake(240 + e.power * 200, 0.01 + e.power * 0.012);
        this.punch = 0.05 + e.power * 0.06;
        this.flash = 0.12 + e.power * 0.1;
        this.kick(cos, sin, 16);
        this.sfx.play('dernier_mot');
        break;
      case 'derniere_heure':
        // La nuit tombe d'un coup sur tout ce qu'elle fauche.
        for (let i = -1; i <= 1; i++) this.crack(e.x + cos * 50, e.y + sin * 50, e.angle + i * 0.45, e.range * 0.8);
        for (let i = 0; i < 12; i++) { const a = e.angle + (i / 11 - 0.5) * 1.4, r = e.range * (0.5 + Math.random() * 0.5); this.sprite('lambeau', e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, { h: 12, life: 0.6, from: 1.3, to: 0.3, vh: 90 + Math.random() * 90, angle: Math.random() * 360 }); }
        this.quake(240 + e.power * 200, 0.01 + e.power * 0.011);
        this.punch = 0.05 + e.power * 0.05;
        this.kick(cos, sin, 16);
        this.sfx.play('dernier_mot');
        break;
      case 'toupie':
        this.dust(e.x, e.y, 3, 190);
        this.quake(70, 0.003);
        this.sfx.play('toupie');
        break;
      default:
        this.sfx.play(e.heavy ? 'finisher' : 'swing', e.heavy ? 0 : this.world.hero.attack?.step ?? 0);
        if (e.heavy) this.dust(e.x + cos * 40, e.y + sin * 40, 5, 130);
    }
  }

  /** Pousse la caméra dans le sens du coup. Suit le réglage de secousse d'écran. */
  private kick(nx: number, ny: number, force: number): void {
    const d = toScreen(nx, ny);
    const l = Math.hypot(d.x, d.y) || 1;
    this.kickX = (d.x / l) * force * this.shake;
    this.kickY = (d.y / l) * force * this.shake;
  }

  private sprite(key: string, x: number, y: number, o: {
    h?: number; life: number; from?: number; to?: number; angle?: number; vx?: number; vy?: number; vh?: number; spin?: number; alpha?: number; tint?: number; flip?: boolean; top?: boolean; floor?: boolean; behind?: boolean; /** L'image grandit depuis son pied. */ foot?: boolean; /** Moitié d'un corps tranché. */ half?: 'top' | 'bottom';
  }): void {
    const s = this.sprites.find((q) => q.t <= 0);
    if (!s) return;
    Object.assign(s, {
      t: o.life, life: o.life, x, y, h: o.h ?? 0, vx: o.vx ?? 0, vy: o.vy ?? 0, vh: o.vh ?? 0, spin: o.spin ?? 0, from: o.from ?? 1, to: o.to ?? o.from ?? 1, alpha: o.alpha ?? 1,
    });
    const p = toScreen(x, y);
    s.img.setTexture(key).setOrigin(0.5, o.foot ? 0.96 : 0.5).setAngle(o.angle ?? 0).setFlipX(o.flip ?? false).setDepth(o.floor ? FLOOR_DEPTH + 0.3 : o.top ? 99000 : o.behind ? p.y - 2 : p.y).setPosition(p.x, p.y - s.h).setScale(s.from).setAlpha(s.alpha).setVisible(true);
    if (o.half) s.img.setCrop(0, o.half === 'top' ? 0 : s.img.frame.height * 0.52, s.img.frame.width, s.img.frame.height * (o.half === 'top' ? 0.52 : 0.48));
    else if (s.img.isCropped) s.img.setCrop();
    if (o.tint === undefined) s.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    else s.img.setTint(o.tint).setTintMode(Phaser.TintModes.FILL);
  }

  private readonly humours: Phaser.GameObjects.Image[] = [];
  private humourCount = 0;
  private humour(kind: string, x: number, y: number, alpha: number): void {
    const img = (this.humours[this.humourCount++] ??= this.add.image(0, 0, 'humeur_peur').setDepth(98900));
    img.setTexture(`humeur_${kind}`).setPosition(x, y).setAlpha(alpha).setVisible(true);
  }

  /** Habille une image, yeux ouverts ou fermés si elle a de quoi les fermer. */
  private dress(img: Phaser.GameObjects.Image, key: string, closed: boolean): void {
    const wanted = closed && this.textures.exists(`${key}_clin`) ? `${key}_clin` : key;
    if (img.texture.key !== wanted) img.setTexture(wanted);
  }

  private dust(x: number, y: number, count: number, speed: number): void {
    if (count >= 6) this.nature.shake(x, y, speed * 0.4, false);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5, v = speed * (0.6 + Math.random() * 0.5);
      this.sprite('poussiere', x, y, { h: 6, life: 0.3 + Math.random() * 0.2, from: 0.5, to: 1.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: 30, alpha: 0.75, angle: Math.random() * 360 });
    }
  }

  /** Le corps d'un ennemi vaincu part dans le sens du coup. */
  private throwBody(e: { id: number; kind: string; x: number; y: number; vx: number; vy: number }): void {
    const speed = Math.hypot(e.vx, e.vy);
    const k = speed > 0 ? Math.min(560, 230 + speed * 0.4) / speed : 0;
    const elite = this.world.enemies.find((q) => q.id === e.id)?.elite;
    const size = elite && !DATA.bosses[e.kind] ? DATA.elites.scale : 1, vx = e.vx * k, vy = e.vy * k, spin = Math.random() < 0.5 ? -1 : 1;
    if (this.heroKey !== 'hero' || this.character.hero === DATA.powers.hero) { this.sprite(e.kind, e.x, e.y, { h: 30, life: 0.6, from: size, to: size * 0.75, vx, vy, vh: 320, spin: spin * 760, alpha: 1 }); return; }
    // L'épée tranche : le haut vole plus loin, le bas s'écroule de l'autre côté.
    const side = 70 * spin;
    this.sprite(e.kind, e.x, e.y, { h: 34, life: 0.68, from: size, to: size * 0.85, vx: vx * 1.15 + side, vy: vy * 1.15 - side, vh: 390, spin: spin * 820, alpha: 1, half: 'top' });
    this.sprite(e.kind, e.x, e.y, { h: 26, life: 0.6, from: size, to: size * 0.85, vx: vx * 0.55 - side, vy: vy * 0.55 + side, vh: 190, spin: -spin * 420, alpha: 1, half: 'bottom' });
  }

  private crack(x: number, y: number, angle: number, length: number): void {
    const main = [{ x, y }];
    const lines = [main];
    for (let d = 14; d <= length; d += 14) {
      const side = (Math.random() - 0.5) * 16;
      const p = { x: x + Math.cos(angle) * d - Math.sin(angle) * side, y: y + Math.sin(angle) * d + Math.cos(angle) * side };
      main.push(p);
      if (Math.random() < 0.45) {
        const a = angle + (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.6);
        lines.push([p, { x: p.x + Math.cos(a) * 24, y: p.y + Math.sin(a) * 24 }]);
      }
    }
    this.cracks.push({ lines, t: 0.9, life: 0.9 });
  }

  private crackStar(x: number, y: number, radius: number): void {
    for (let i = 0; i < 8; i++) this.crack(x, y, (i / 8) * Math.PI * 2 + Math.random() * 0.4, radius * (0.7 + Math.random() * 0.4));
  }

  private renderEffects(dt: number): void {
    const h = this.world.hero;
    const kind = h.attack && DATA.skills[h.attack.skill]!.kind;
    // Silhouettes derrière la Ruade et le bond.
    this.trail -= dt;
    if (dt > 0 && (kind === 'dash' || kind === 'vault' || (kind === 'leap' && h.attack!.phase === 'windup')) && this.trail <= 0) {
      this.trail = 0.035;
      if (kind === 'dash') this.dust(h.x, h.y, 2, 60);
    }
    for (const q of this.world.projectiles) {
      if (dt > 0 && q.active && q.owner === 'hero' && q.skill === 'sillon' && Math.random() < dt * 40) this.dust(q.x, q.y, 1, 90);
      else if (dt > 0 && q.active && q.skill === 'perce_vent') this.sprite('eclat', q.x, q.y, { h: 20, life: 0.26, from: 0.6, to: 0.1, alpha: 0.8, angle: Math.random() * 90, vh: 30 });
    }
    for (const s of this.sprites) {
      if (s.t <= 0) continue;
      s.t -= dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vh -= 700 * dt * (s.spin ? 1 : 0);
      s.h = Math.max(0, s.h + s.vh * dt);
      // Un corps projeté rebondit.
      if (s.spin && s.h === 0 && s.vh < -60) { s.vh *= -0.45; s.vx *= 0.6; s.vy *= 0.6; s.spin *= 0.6; }
      const k = 1 - Math.max(0, s.t) / s.life;
      const p = toScreen(s.x, s.y);
      s.img.setPosition(p.x, p.y - s.h).setScale(s.from + (s.to - s.from) * k).setAlpha(s.alpha * (1 - k * k)).setVisible(s.t > 0);
      if (s.spin) s.img.setAngle(s.img.angle + s.spin * dt);
    }
    for (const c of this.cracks) {
      c.t -= dt;
      const a = Math.max(0, Math.min(1, (c.t / c.life) * 1.6));
      for (const line of c.lines) {
        const pts = line.map((q) => { const p = toScreen(q.x, q.y); return new Phaser.Math.Vector2(p.x, p.y); });
        if (c.groove) { this.marks.lineStyle(7, 0x6fa6d6, a * 0.7).strokePoints(pts).lineStyle(3, 0xffffff, a).strokePoints(pts); continue; }
        this.marks.lineStyle(6, 0x3a2b2a, a * 0.85).strokePoints(pts);
        // Cœur lumineux juste après l'impact.
        if (c.t > c.life * 0.7) this.marks.lineStyle(3, 0xffe27a, a).strokePoints(pts);
      }
    }
    this.cracks = this.cracks.filter((c) => c.t > 0);
    this.flash = Math.max(0, this.flash - dt);
    this.punch *= Math.exp(-11 * dt);
    const back = Math.exp(-14 * dt);
    this.kickX *= back; this.kickY *= back;
  }

  private quake(ms: number, intensity: number): void {
    if (this.shake > 0) this.cameras.main.shake(ms, intensity * this.shake * (0.35 + (0.65 * this.breath) / BREATH.max));
  }

  private popNumber(x: number, y: number, label: string, color: string, size: number, life = 0.6): void {
    // Un nombre seul est un dégât infligé : le joueur peut n'afficher que les gros, ou aucun.
    const digits = /^\d+$/.test(label);
    if (this.numbersShown !== 'all' && digits && (this.numbersShown === 'none' || size < 28)) return;
    const n = this.numbers.find((q) => q.t <= 0 && q.digits === digits);
    if (!n) return;
    // Une consigne passe avant une réplique.
    if (life > 1) this.talk.t = Math.min(this.talk.t, 0.12);
    const p = toScreen(x, y);
    n.t = life; n.age = 0;
    n.y = p.y - 50;
    n.size = size / NUMBER;
    if (n.text instanceof Phaser.GameObjects.Text) {
      // Un seul dessin par texte : changer la taille de police obligeait à tout mesurer de nouveau.
      if (n.text.style.color !== color) { n.text.style.color = color; if (n.text.text === label) n.text.updateText(); }
      n.text.setText(label);
      n.w = n.text.width; n.h = n.text.height;
    } else {
      n.text.setText(label).setTint(parseInt(color.slice(1), 16));
      n.w = label.length * DIGIT.step + 8;
    }
    n.text.setScale(n.size).setPosition(p.x + Phaser.Math.Between(-12, 12), n.y).setVisible(true).setAlpha(1);
    // Deux textes ne se chevauchent pas : le nouveau monte se ranger au-dessus, quatre crans au plus.
    for (let i = 0; i < 4; i++) {
      const over = this.numbers.find((q) => q !== n && q.t > 0 && Math.abs(q.text.x - n.text.x) < (q.w * q.size + n.w * n.size) * 0.5 && Math.abs(q.text.y - n.y) < (q.h * q.size + n.h * n.size) * (digits ? 0.34 : 0.44));
      if (!over) break;
      n.y = over.text.y - (over.h * over.size + n.h * n.size) * (digits ? 0.35 : 0.46);
    }
    n.text.setY(n.y);
  }

  /** Éclats en tous sens, ou en gerbe dans le sens du coup. */
  private burst(x: number, y: number, count: number, color: number, nx = 0, ny = 0): void {
    let left = count;
    for (const c of this.chunks) {
      if (left === 0) break;
      if (c.t > 0) continue;
      const a = nx || ny ? Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.5 : Math.random() * Math.PI * 2;
      const s = nx || ny ? 130 + Math.random() * 250 : 60 + Math.random() * 160;
      Object.assign(c, { t: 0.45 + Math.random() * 0.15, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, h: 24, vh: 80 + Math.random() * 140 });
      c.img.setTint(color).setVisible(true);
      left--;
    }
  }

  private release(id: number, v: EnemyView): void {
    v.body.setVisible(false);
    v.shadow.setVisible(false);
    this.views.delete(id);
    this.free.push(v);
  }

  private viewFor(e: Enemy): EnemyView {
    let v = this.views.get(e.id);
    if (!v) {
      v = this.free.pop() ?? {
        body: this.add.image(0, 0, e.kind).setOrigin(0.5, 0.92),
        shadow: this.add.image(0, 0, 'shadow').setDepth(FLOOR_DEPTH + 2),
        flash: 0,
        seen: false,
        shoveX: 0, shoveY: 0, toss: 0, tossSpeed: 0, jolt: 1, joltForce: 0, tilt: 0, stuck: [],
      };
      v.slept = false; v.mood = null;
      v.flash = v.shoveX = v.shoveY = v.toss = v.tossSpeed = v.joltForce = v.tilt = 0;
      v.stuck.length = 0;
      v.body.setTexture(e.kind).setVisible(true);
      v.shadow.setVisible(true);
      this.views.set(e.id, v);
    }
    return v;
  }

  /** Disque au sol (donc ellipse à l'écran), arc compris. */
  private groundShape(x: number, y: number, r: number, from = 0, to = Math.PI * 2): Phaser.Math.Vector2[] {
    const pts: Phaser.Math.Vector2[] = [];
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      const p = toScreen(x + Math.cos(a) * r, y + Math.sin(a) * r);
      pts.push(new Phaser.Math.Vector2(p.x, p.y));
    }
    return pts;
  }

  /** Annonce de danger : couleur, hachures et remplissage qui indique le moment de l'impact. */
  private drawTelegraph(x: number, y: number, r: number, progress: number, inner = 0, type?: DamageType): void {
    const k = elemental(type);
    if (k) {
      const sign = (this.signs[this.signCount++] ??= this.add.image(0, 0, 'signe_cold').setDepth(FLOOR_DEPTH + 1.5));
      const p = toScreen(x, y);
      sign.setTexture(`signe_${k}`).setPosition(p.x, p.y).setVisible(true).setScale(Math.min(1.5, r / 62) * (0.8 + progress * 0.35));
    }
    this.danger.disc(x, y, r, progress, inner);
  }

  /** Portées déjà calculées : les rochers ne bougent pas. */
  private readonly gusts = new WeakMap<Hazard, number[]>();

  /** Portée du souffle dans une direction : il s'arrête aux murs et aux rochers, comme dans la simulation. */
  private gust(x: number, y: number, angle: number, length: number): number {
    const cos = Math.cos(angle), sin = Math.sin(angle), map = this.world.zone?.map;
    let reach = 0;
    while (reach < length && !map?.solidAt(x + cos * reach, y + sin * reach)) reach += 14;
    for (const o of this.world.obstacles) {
      const ox = o.x - x, oy = o.y - y, along = ox * cos + oy * sin;
      if (along > 0 && Math.abs(ox * sin - oy * cos) < o.r * COVER) reach = Math.min(reach, Math.hypot(ox, oy));
    }
    return reach;
  }

  /** Annonce du grand éternuement : toute la salle se hachure, sauf l'ombre des rochers. */
  private drawGust(z: Hazard, progress: number): void {
    const { x, y } = z, n = 160;
    let reach = this.gusts.get(z)!;
    if (!reach) this.gusts.set(z, reach = Array.from({ length: n }, (_, i) => this.gust(x, y, (i / n) * Math.PI * 2, z.radius)));
    const at = (i: number, k: number) => {
      const a = (i / n) * Math.PI * 2, p = toScreen(x + Math.cos(a) * reach[i % n]! * k, y + Math.sin(a) * reach[i % n]! * k);
      return new Phaser.Math.Vector2(p.x, p.y);
    };
    const c = toScreen(x, y), g = this.marks;
    for (const [k, alpha] of [[1, 0.24], [progress, 0.3]] as const) {
      g.fillStyle(DANGER, alpha);
      for (let i = 0; i < n; i++) { const a = at(i, k), b = at(i + 1, k); g.fillTriangle(c.x, c.y, a.x, a.y, b.x, b.y); }
    }
    g.lineStyle(3, DANGER, 0.9);
    for (let i = 0; i < n; i += 4) { const from = at(i, i % 8 ? 0.45 : 0.16), to = at(i, 1); g.lineBetween(from.x, from.y, to.x, to.y); }
    const edge = Array.from({ length: n }, (_, i) => at(i, 1));
    g.lineStyle(6, 0x8a1c00, 1).strokePoints(edge, true);
    this.fx.lineStyle(3, DANGER, 0.9).strokePoints(edge, true);
  }

  /** Projecteur : la salle se hachure de froid, sauf le rond de lumière, qui se promène. */
  private drawLight(z: Hazard, progress: number): void {
    const map = this.world.zone?.map, g = this.marks, biting = z.telegraph === z.light!.every;
    const room = map ? { x: (map.width / 2) * TILE, y: (map.height / 2) * TILE } : z, n = 72;
    let reach = this.gusts.get(z)!;
    if (!reach) this.gusts.set(z, reach = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; let r = 0; while (r < z.radius && !map?.solidAt(room.x + Math.cos(a) * r, room.y + Math.sin(a) * r)) r += 10; return r; }));
    const edge = reach.map((r, i) => { const a = (i / n) * Math.PI * 2, p = toScreen(room.x + Math.cos(a) * r, room.y + Math.sin(a) * r); return new Phaser.Math.Vector2(p.x, p.y); });
    const hole = this.groundShape(z.x, z.y, z.inner);
    g.fillStyle(0x2a2358, 0.34).fillPoints([...edge, edge[0]!, ...hole.slice().reverse()], true);
    g.fillStyle(DANGER, biting ? 0.12 + progress * 0.2 : 0.1 + progress * 0.22).fillPoints([...edge, edge[0]!, ...hole.slice().reverse()], true);
    // Hachures posées sur le sol : elles ne suivent pas la lumière.
    g.lineStyle(3, DANGER, 0.55 + progress * 0.35);
    for (let x = 30; x < room.x * 2; x += 46) for (let y = 30; y < room.y * 2; y += 46) {
      if (Math.hypot(x - z.x, y - z.y) < z.inner + 14 || map?.solidAt(x, y) || map?.solidAt(x + 24, y + 6)) continue;
      const a = toScreen(x - 18, y), b = toScreen(x + 20, y + 5);
      g.lineBetween(a.x, a.y, b.x, b.y);
    }
    this.fx.lineStyle(7, 0x8a1c00, 0.9).strokePoints(hole, true).lineStyle(4, 0xfff3c4, 1).strokePoints(hole, true);
    // Le faisceau tombe du plafond.
    const p = toScreen(z.x, z.y), wide = z.inner * Math.SQRT2;
    g.fillStyle(0xfff3c4, 0.3).fillPoints(hole, true);
    this.fx.fillStyle(0xfff3c4, 0.1).fillPoints([new Phaser.Math.Vector2(p.x - 26, p.y - 620), new Phaser.Math.Vector2(p.x + 26, p.y - 620), new Phaser.Math.Vector2(p.x + wide, p.y), new Phaser.Math.Vector2(p.x - wide, p.y)], true);
  }

  /** « Soleil ! » : le sol se hachure à chaque mot, puis s'allume tant que Maurice regarde. */
  private drawStill(z: Hazard, progress: number, hx: number, hy: number): void {
    const map = this.world.zone?.map, g = this.marks, now = z.t <= 0, words = T.pool.count, e = this.world.boss;
    if (!e) return;
    const count = Math.min(words.length - 1, Math.floor(progress * words.length));
    if (!now && count !== this.counted) {
      this.counted = count;
      this.popNumber(e.x, e.y - 150, words[count]!, '#ffffff', 34 + count * 5, z.telegraph / words.length);
      this.sfx.play('bip', count);
    }
    const room = map ? { x: (map.width / 2) * TILE, y: (map.height / 2) * TILE } : z, n = 72;
    let reach = this.gusts.get(z)!;
    if (!reach) this.gusts.set(z, reach = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; let r = 0; while (r < z.radius && !map?.solidAt(room.x + Math.cos(a) * r, room.y + Math.sin(a) * r)) r += 10; return r; }));
    const edge = reach.map((r, i) => { const a = (i / n) * Math.PI * 2, p = toScreen(room.x + Math.cos(a) * r, room.y + Math.sin(a) * r); return new Phaser.Math.Vector2(p.x, p.y); });
    g.fillStyle(DANGER, now ? 0.36 : 0.08 + count * 0.05).fillPoints(edge, true);
    // Une rangée de hachures sur trois à chaque mot : on voit le compte avancer.
    g.lineStyle(now ? 4 : 3, DANGER, now ? 1 : 0.75);
    for (let x = 30, i = 0; x < room.x * 2; x += 46, i++) for (let y = 30; y < room.y * 2; y += 46) {
      if ((!now && i % 3 > count) || map?.solidAt(x, y) || map?.solidAt(x + 24, y + 6)) continue;
      const a = toScreen(x - 18, y), b = toScreen(x + 20, y + 5);
      g.lineBetween(a.x, a.y, b.x, b.y);
    }
    if (!now) return;
    // Son regard suit le héros, qui a un rond clair à ses pieds : c'est là qu'il faut rester.
    const from = toScreen(e.x, e.y), to = toScreen(hx, hy), a = Math.atan2(to.y - from.y, to.x - from.x), l = Math.hypot(to.x - from.x, to.y - from.y) + 60;
    this.fx.fillStyle(0xfff3a8, 0.24).fillTriangle(from.x, from.y - 118, from.x + Math.cos(a - 0.13) * l, from.y - 60 + Math.sin(a - 0.13) * l, from.x + Math.cos(a + 0.13) * l, from.y - 60 + Math.sin(a + 0.13) * l);
    const ring = this.groundShape(hx, hy, 34 + Math.sin(this.clock * 20) * 3);
    g.fillStyle(0xfff4dc, 0.75).fillPoints(ring, true);
    this.fx.lineStyle(6, 0x2b1d3a, 1).strokePoints(ring, true).lineStyle(3, 0xffffff, 1).strokePoints(ring, true);
  }

  /** Canicule : tout le sol se hachure, sauf l'ombre des parasols, qui ressort bien fraîche. */
  private drawBlaze(z: Hazard, progress: number): void {
    const map = this.world.zone?.map, g = this.marks, n = 72;
    const room = map ? { x: (map.width / 2) * TILE, y: (map.height / 2) * TILE } : z, shades = [...(this.world.zone?.shade ?? []), ...this.world.slush];
    let reach = this.gusts.get(z)!;
    if (!reach) this.gusts.set(z, reach = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; let r = 0; while (r < z.radius && !map?.solidAt(room.x + Math.cos(a) * r, room.y + Math.sin(a) * r)) r += 10; return r; }));
    const edge = (k: number) => reach.map((r, i) => { const a = (i / n) * Math.PI * 2, p = toScreen(room.x + Math.cos(a) * r * k, room.y + Math.sin(a) * r * k); return new Phaser.Math.Vector2(p.x, p.y); });
    g.fillStyle(DANGER, 0.24).fillPoints(edge(1), true).fillStyle(DANGER, 0.26).fillPoints(edge(progress), true);
    g.lineStyle(3, DANGER, 0.6 + progress * 0.35);
    for (let x = 30; x < room.x * 2; x += 46) for (let y = 30; y < room.y * 2; y += 46) {
      if (shades.some((s) => Math.hypot(x - s.x, y - s.y) < s.r + 14) || map?.solidAt(x, y) || map?.solidAt(x + 24, y + 6)) continue;
      const a = toScreen(x - 18, y), b = toScreen(x + 20, y + 5);
      g.lineBetween(a.x, a.y, b.x, b.y);
    }
    for (const s of shades) {
      const hole = this.groundShape(s.x, s.y, s.r);
      g.fillStyle(0x7f8fb8, 0.95).fillPoints(hole, true).lineStyle(7, 0x2b4a86, 0.9).strokePoints(hole, true).lineStyle(4, 0xcdeeff, 0.75 + Math.sin(this.clock * 9) * 0.25).strokePoints(hole, true);
    }
    // Le soleil grossit au-dessus de lui.
    const p = toScreen(z.x, z.y), r = 16 + progress * 30;
    this.fx.fillStyle(0xfff3a8, 0.3).fillCircle(p.x, p.y - 265, r * 1.7).fillStyle(0xffffff, 0.95).fillCircle(p.x, p.y - 265, r);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28 + this.clock * 1.5; this.fx.lineStyle(6, 0xfff3a8, 0.9).lineBetween(p.x + Math.cos(a) * r * 1.3, p.y - 265 + Math.sin(a) * r * 1.3, p.x + Math.cos(a) * r * 1.8, p.y - 265 + Math.sin(a) * r * 1.8); }
  }

  /** Parasols, flaques fraîches et jauge de chaleur. Le parasol devient transparent quand il cacherait le combat. */
  private renderBeach(hx: number, hy: number, dt: number): void {
    const w = this.world, h = w.hero;
    for (const u of this.parasols) {
      u.hop = Math.max(0, u.hop - dt);
      const k = 1 - u.hop / 0.8, x = u.fromX + (u.s.x - u.fromX) * k, y = u.fromY + (u.s.y - u.fromY) * k, p = toScreen(x, y), up = Math.sin(k * Math.PI) * 190 * (u.hop > 0 ? 1 : 0);
      // Ce que la toile cacherait à l'écran : quelqu'un dessous, ou juste derrière.
      const hides = (ox: number, oy: number, tall = 0) => { const q = toScreen(ox, oy); return Math.abs(q.x - p.x) < 165 && q.y - p.y > -250 && q.y - p.y < tall; };
      const busy = hides(hx, hy) || w.enemies.some((e) => e.state !== 'sleep' && hides(e.x, e.y, e.boss ? 0 : -20));
      u.top.setPosition(p.x, p.y + 6 - up).setDepth(p.y).setAngle(u.hop > 0 ? k * 720 : Math.sin(this.clock * 1.3 + u.s.x) * 1.2).setAlpha(u.top.alpha + ((busy && u.hop <= 0 ? 0.38 : 1) - u.top.alpha) * Math.min(1, dt * 8));
      const q = toScreen(u.s.x, u.s.y);
      u.shade.setPosition(q.x, q.y).setAlpha(u.hop > 0 ? k * 0.6 : 1);
      u.towel.setPosition(q.x + (u.towel.flipX ? 26 : -26), q.y + 20).setVisible(u.hop <= 0);
    }
    while (this.puddles.length < w.slush.length) this.puddles.push(this.add.image(0, 0, 'flaque_glace').setDepth(FLOOR_DEPTH + 0.6));
    this.puddles.forEach((img, i) => {
      const s = w.slush[i];
      img.setVisible(s !== undefined);
      if (s) { const p = toScreen(s.x, s.y); img.setPosition(p.x, p.y).setScale((s.r * Math.SQRT2) / 92).setAlpha(Math.min(1, s.t / 2)); }
    });
    if (h.dead || h.heat <= 0.02) return;
    // La chaleur s'enroule autour des pieds : crème, puis rose.
    const hot = h.heat >= 1, color = hot ? 0xff7aa0 : h.heat > HEAT.sweat ? 0xffb3c8 : 0xfff1c9, ring = this.groundShape(hx, hy, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * h.heat);
    this.marks.lineStyle(9, 0x2b1d3a, 0.75).strokePoints(ring, hot).lineStyle(5, color, hot ? 0.75 + Math.sin(this.clock * 9) * 0.25 : 1).strokePoints(ring, hot);
    if (h.heat > HEAT.sweat && dt > 0 && Math.random() < dt * (hot ? 9 : 4)) this.sprite('goutte', hx + (Math.random() - 0.5) * 26, hy, { h: 62, life: 0.45, from: 0.3, to: 0.12, vx: (Math.random() - 0.5) * 80, vh: 30, tint: 0xbfeaff, top: true });
  }

  /** Coquille d'un boss : un arc bleu du côté qui encaisse. */
  private drawShell(e: Enemy, x: number, y: number): void {
    const b = e.boss!;
    if (!b.def.phases[b.phase]!.shell || b.transition > 0 || e.state === 'stagger' || e.state === 'broken') return;
    const back = b.face + Math.PI, half = Math.acos(0.25);
    const arc = this.groundShape(x, y, e.def.radius + 36, back - half, back + half);
    this.marks.lineStyle(17, 0x2b3a66, 0.85).strokePoints(arc).lineStyle(10, 0x9fd4ff, 0.95).strokePoints(arc);
  }

  /** Annonce d'une charge ou d'un tir : un couloir hachuré, arrêté par les murs. */
  private drawLane(x: number, y: number, angle: number, length: number, width: number, progress: number): void {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const map = this.world.zone?.map;
    let reach = length;
    if (map) for (reach = 0; reach < length && !map.solidAt(x + cos * reach, y + sin * reach); reach += 12);
    this.danger.lane(x, y, angle, reach, width, progress);
  }

  /** Maurice retombe en bombe : gerbe d'eau tout autour. */
  private splashdown(x: number, y: number): void {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + 0.4; this.sprite('jet_mer', x + Math.cos(a) * 62, y + Math.sin(a) * 62, { life: 0.42, from: 0.35, to: 0.85, foot: true, alpha: 0.95 }); }
    this.burst(x, y, 26, 0x9fe4f5);
    this.burst(x, y, 12, 0xffffff);
    this.dust(x, y, 12, 300);
    this.waves.push({ x, y, r: 190, t: 0.3, color: 0x9fe4f5 });
    this.quake(220, 0.012);
    this.sfx.play('splash');
  }

  private get bossColor(): number {
    return DEBRIS[this.world.zone?.boss?.id ?? ''] ?? 0xc4478c;
  }

  /** Jusqu'où file une bouée : elle rebrousse chemin sur un rocher comme sur un mur. */
  private laneReach(x: number, y: number, angle: number, length: number): number {
    let far = 60;
    while (far < length && this.world.isFree(x + Math.cos(angle) * far, y + Math.sin(angle) * far, 14)) far += 10;
    return Math.min(length, far);
  }

  /** Couloirs d'un boss. Ses zones au sol sont dessinées avec les autres dangers. */
  private renderBossAttack(e: Enemy, x: number, y: number): void {
    const b = e.boss!;
    const a = b.attack === null ? null : b.def.attacks[b.attack]!;
    const k = 1 - e.t / b.telegraph;
    if (a?.kind === 'charge') this.drawLane(x, y, e.angle, a.length + a.width / 2, a.width, k);
    if (a?.kind === 'skate' || a?.kind === 'ricochet') {
      // Le remplissage court le long de la figure : on lit l'ordre des traits.
      const n = b.path.length, gone = e.state === 'active';
      let from = { x, y };
      b.path.forEach((to, i) => {
        const l = Math.hypot(to.x - from.x, to.y - from.y);
        if (l > 1) this.drawLane(from.x, from.y, Math.atan2(to.y - from.y, to.x - from.x), l + a.width * 0.3, a.width, gone ? 1 : Math.max(0, Math.min(1, k * n - i)));
        from = to;
      });
      if (b.trip) this.fx.lineStyle(5, 0xffe27a, 0.6 + Math.sin(this.clock * 12) * 0.35).strokePoints(this.groundShape(from.x, from.y, e.def.radius + 12), true);
    }
    if (a?.kind === 'spin' && e.state === 'windup') for (const angle of b.lanes) this.drawLane(x, y, angle, 230, a.radius * 2.6, k);
    if (a?.kind === 'boomerang') for (const [i, angle] of b.lanes.entries()) if (e.state === 'windup' || b.buoys.length > 0) {
      const o = b.buoys[i] ?? null, x0 = o?.fromX ?? x, y0 = o?.fromY ?? y;
      this.drawLane(x0, y0, angle, this.laneReach(x0, y0, angle, a.length) + a.width / 2, a.width, e.state === 'windup' ? k : 1);
    }
    if (a?.kind === 'burrow' && a.splash && b.buried && e.state === 'windup') for (const angle of b.lanes) this.drawLane(x, y, angle, a.splash.range * 0.5, a.splash.radius * 2, k);
    if (a?.kind === 'fan') for (const angle of b.lanes) this.drawLane(x, y, angle, a.range, a.radius * 2, k);
  }

  /** Éclair tendu entre deux méduses : une bande hachurée, puis le courant passe. */
  private drawArc(z: World['hazards'][number]): void {
    const a = z.arc!, dx = a.x - z.x, dy = a.y - z.y, l = Math.hypot(dx, dy), live = z.t <= 0;
    this.drawLane(z.x, z.y, Math.atan2(dy, dx), l, a.width, live ? 1 : 1 - z.t / z.telegraph);
    const n = Math.max(3, Math.round(l / 28)), pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i <= n; i++) {
      const j = i === 0 || i === n ? 0 : (Math.random() - 0.5) * (live ? 26 : 8), p = toScreen(z.x + (dx * i) / n - (dy / l) * j, z.y + (dy * i) / n + (dx / l) * j);
      pts.push(new Phaser.Math.Vector2(p.x, p.y - 26));
    }
    if (live) this.fx.lineStyle(11, 0x2b1d3a, 0.8).strokePoints(pts).lineStyle(7, 0xffe27a, 1).strokePoints(pts).lineStyle(3, 0xffffff, 1).strokePoints(pts);
    else this.fx.lineStyle(2, 0xffe27a, 0.6).strokePoints(pts);
  }

  /** Trajet d'une élite rapide, dessiné en entier ; le remplissage dit dans quel ordre elle le suit. */
  private drawDash(e: Enemy, k: number): void {
    const dash = e.elite!.dash!, a = e.def.attack, width = a.kind === 'charge' ? a.width : 50, n = dash.path.length;
    let from = dash.from;
    dash.path.forEach((to, i) => {
      const l = Math.hypot(to.x - from.x, to.y - from.y);
      if (l > 1 && i >= dash.leg) this.drawLane(from.x, from.y, Math.atan2(to.y - from.y, to.x - from.x), l + width * 0.3, width, e.state === 'active' ? 1 : Math.max(0, Math.min(1, k * n - i)));
      from = to;
    });
  }

  /** Bombes des élites : une citrouille à mèche. Renvoyée, elle n'est plus un danger, et son cercle devient celui du héros. */
  private renderBombs(alpha: number, dt: number): void {
    const list = this.world.bombs;
    while (this.bombs.length < list.length) this.bombs.push(this.add.image(0, 0, 'bombe').setOrigin(0.5, 0.86));
    this.bombs.forEach((img, i) => {
      const b = list[i];
      img.setVisible(b !== undefined);
      if (!b) return;
      const x = b.px + (b.x - b.px) * alpha, y = b.py + (b.y - b.py) * alpha, p = toScreen(x, y), air = Math.max(0, b.air) / BOMB.air, k = 1 - Math.max(0, b.t) / (b.telegraph + BOMB.air);
      const lift = air > 0 ? Math.sin(air * Math.PI) * 90 + 6 : b.sent ? Math.abs(Math.sin(this.clock * 12)) * 14 : 0, beat = 1 + Math.sin(this.clock * (8 + k * 26)) * (0.04 + k * 0.08);
      this.marks.fillStyle(0x1e1432, 0.35).fillEllipse(p.x, p.y, 34, 17);
      if (b.sent) this.marks.lineStyle(5, 0xffe27a, 0.85).strokePoints(this.groundShape(x, y, 26), true);
      else if (air === 0) this.drawTelegraph(x, y, b.radius, Math.min(1, 1 - b.t / b.telegraph));
      else this.drawTelegraph(b.toX, b.toY, b.radius, 0.02);
      img.setPosition(p.x, p.y - lift).setScale(beat).setDepth(p.y + 0.1).setAngle(air > 0 || b.sent ? (this.clock * 500) % 360 : 0);
      if (dt > 0 && Math.random() < dt * 28) this.sprite('eclat', x, y, { h: 44 + lift, life: 0.25, from: 0.16, to: 0.04, vx: (Math.random() - 0.5) * 70, vh: 60, tint: 0xffe27a, top: true });
    });
  }

  /** Plaques d'une élite cuirassée, qui tournent autour d'elle ; celles qui manquent laissent un trou. */
  private renderPlates(e: Enemy, x: number, y: number, up: number): void {
    const plates = e.elite!.plates;
    if (!plates) return;
    const r = e.def.radius + 24;
    for (let i = 0; i < Math.ceil(plates); i++) {
      const img = (this.plates[this.plateCount] ??= this.add.image(0, 0, 'plaque')), a = this.clock * 1.3 + (i / 3) * Math.PI * 2, p = toScreen(x + Math.cos(a) * r, y + Math.sin(a) * r), worn = i === Math.ceil(plates) - 1 && plates % 1 > 0;
      this.plateCount++;
      // Entamée, la plaque montre ses fissures.
      img.setTexture(worn && plates % 1 < 0.7 ? 'plaque_usee' : 'plaque').setVisible(true).setPosition(p.x, p.y - 30 - up).setDepth(p.y + 0.3).setScale(Math.max(0.45, Math.abs(Math.cos(a - Math.PI / 4))), 1);
    }
  }

  private renderEnemyAttack(e: Enemy, x: number, y: number): void {
    if (e.boss) { this.renderBossAttack(e, x, y); return; }
    const a = e.def.attack;
    const k = 1 - e.t / a.telegraph;
    if (e.elite?.dash) { this.drawDash(e, k); return; }
    switch (a.kind) {
      case 'slam': case 'lob': case 'leap': this.drawTelegraph(e.targetX, e.targetY, a.radius, k, 0, a.type); break;
      case 'shoot': for (const angle of volley(e.angle, a)) this.drawLane(x, y, angle, a.range, a.radius * 2, k); break;
      case 'charge': this.drawLane(x, y, e.angle, a.length + a.width / 2, a.width, k); break;
      case 'timber': this.drawLane(x, y, e.angle, a.length, a.width, k); break;
      case 'heal': {
        const o = e.healTarget;
        if (!o) break;
        const from = toScreen(x, y), to = toScreen(o.x, o.y);
        this.fx.lineStyle(2 + k * 4, 0x9ee06a, 0.75).lineBetween(from.x, from.y - 34, to.x, to.y - 26);
        this.fx.lineStyle(3, 0x9ee06a, 0.9).strokePoints(this.groundShape(o.x, o.y, o.def.radius + 10 * (1 - k)), true);
        break;
      }
    }
  }

  /** Croissant de lame des compétences : effilé aux deux bouts, à hauteur d'épée, liseré jaune et cœur blanc. */
  private drawSlash(s: { x: number; y: number; angle: number; half: number; range: number; special: boolean; heavy: boolean; dir: 1 | -1; dark?: boolean }, fade: number): void {
    const n = 26;
    const full = s.half >= Math.PI;
    // Le croissant suit la lame : il s'ouvre d'un trait, puis sa queue la rattrape.
    const age = 1 - fade, head = Math.min(1, 0.45 + age * 3), tail = Math.max(0, (age - 0.35) / 0.65) ** 1.5 * 0.85;
    const start = full ? s.angle + age * 5 : s.angle + s.dir * (-s.half + s.half * 2 * tail);
    const span = full ? Math.PI * 1.7 : s.dir * s.half * 2 * (head - tail);
    const band = (thickness: number, color: number, alpha: number) => {
      const outer: Phaser.Math.Vector2[] = [], inner: Phaser.Math.Vector2[] = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n, a = start + span * k;
        const width = (full ? Math.sin(k * Math.PI) : Math.sin(k ** 1.7 * Math.PI)) * thickness * (0.35 + fade * 0.65);
        const o = toScreen(s.x + Math.cos(a) * s.range, s.y + Math.sin(a) * s.range);
        const m = toScreen(s.x + Math.cos(a) * (s.range - width), s.y + Math.sin(a) * (s.range - width));
        outer.push(new Phaser.Math.Vector2(o.x, o.y - 16));
        inner.push(new Phaser.Math.Vector2(m.x, m.y - 16));
      }
      this.fx.fillStyle(color, alpha).fillPoints([...outer, ...inner.reverse()], true);
    };
    const wide = s.special ? 1 : s.heavy ? 1.05 : 0.8, light = Math.min(1, fade * 1.5);
    if (s.dark) {
      // Une lame d'ombre : la nuit au milieu, et le bout, là où elle frappe le mieux, en clair.
      band(s.range * 0.6 * wide, NIGHT, light * 0.8);
      band(s.range * 0.44 * wide, DUSK, light * 0.9);
      band(s.range * 0.16 * wide, GLOW, light);
      band(s.range * 0.07 * wide, 0xffffff, light);
      return;
    }
    band(s.range * 0.72 * wide, 0x2b1d3a, light * 0.35);
    band(s.range * 0.62 * wide, 0xffe27a, light * 0.85);
    band(s.range * 0.34 * wide, 0xffffff, light);
  }

  /** Bouclier, soleil de la panoplie d'été et critiques engrangés de celle d'automne. */
  private renderSeason(h: World['hero'], p: { x: number; y: number }, hx: number, hy: number, dt: number): void {
    const s = this.world.stats;
    if (h.barrier > 0) {
      const share = h.barrier / s.barrier;
      this.fx.fillStyle(0xd8ccff, 0.05 + share * 0.09).fillEllipse(p.x, p.y - 20, 62, 78);
      this.fx.lineStyle(3, 0xd8ccff, 0.25 + share * 0.5).strokeEllipse(p.x, p.y - 20, 62, 78);
    }
    if (h.sun > 0) {
      // Il grossit en montant ; une fois prêt, il rayonne.
      const k = h.sun / ZENITH.seconds, ready = k >= 1, x = p.x, y = p.y - 62 - k * 34, r = 4 + k * 8 + (ready ? Math.sin(this.clock * 7) * 1.5 : 0);
      if (ready) {
        this.fx.lineStyle(4, 0xffe27a, 0.95);
        for (let i = 0; i < 8; i++) { const a = this.clock * 1.4 + (i * Math.PI) / 4; this.fx.lineBetween(x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5), x + Math.cos(a) * (r + 12), y + Math.sin(a) * (r + 12)); }
        if (dt > 0 && Math.random() < dt * 6) this.sprite('eclat', h.x + (Math.random() - 0.5) * 30, h.y, { h: 70, life: 0.4, from: 0.18, to: 0.05, tint: 0xffe27a, top: true });
      }
      this.fx.fillStyle(0x2b1d3a, 0.35 + k * 0.6).fillCircle(x, y, r + 3).fillStyle(ready ? 0xfff3a8 : 0xffe27a, 0.35 + k * 0.6).fillCircle(x, y, r);
    }
    if (this.character.has('sneeze') && h.tickle > 0) {
      // Son nez rougit et gonfle à mesure que l'éternuement monte.
      const k = h.tickle / SNEEZE.hits, wobble = k > 0.7 ? Math.sin(this.clock * 34) * 1.6 : 0;
      this.fx.fillStyle(0x2b1d3a, 1).fillCircle(p.x + wobble, p.y - 33, 3.5 + k * 5).fillStyle(0xe8607c, 1).fillCircle(p.x + wobble, p.y - 33, 2 + k * 5).fillStyle(0xffd3dc, 1).fillCircle(p.x + wobble - 1.5, p.y - 35, 1 + k);
    }
    if (h.relief > 0) this.fx.lineStyle(3, 0xdff4ff, Math.min(0.7, h.relief)).strokeEllipse(p.x, p.y - 20, 58, 74);
    if (h.sled > 0 && h.moving) {
      this.fx.lineStyle(4, 0xffffff, 0.8).lineBetween(p.x - 24, p.y + 5, p.x + 24, p.y + 5);
      if (dt > 0 && Math.random() < dt * 40) this.sprite('souffle', h.x, h.y, { h: 5, life: 0.35, from: 0.2, to: 0.5, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, alpha: 0.8 });
    }
    if (this.character.has('harvest')) {
      for (let i = 0; i < HARVEST.crits - 1; i++) {
        const a = Math.PI * (0.32 + i * 0.12), q = toScreen(hx, hy);
        this.fx.fillStyle(0x2b1d3a, 0.7).fillCircle(q.x + Math.cos(a) * 40, q.y + 4 + Math.sin(a) * 20, 5).fillStyle(i < h.sheaves ? 0xffe27a : 0x6b5a86, 1).fillCircle(q.x + Math.cos(a) * 40, q.y + 4 + Math.sin(a) * 20, 3.2);
      }
    }
  }

  private renderDrops(): void {
    const w = this.world, c = w.character;
    const live = new Set<number>();
    for (const g of w.items) {
      if (!w.shown(g)) continue;
      live.add(g.id);
      let v = this.drops.get(g.id);
      if (!v) {
        const p = toScreen(g.x, g.y);
        const color = RARITY_COLORS[g.item.rarity];
        v = {
          icon: this.add.image(p.x, p.y - 8, ICON_SHEET, itemFrame(g.item)).setScale(2).setDepth(p.y),
          label: this.add.text(p.x, p.y - 34, itemName(g.item), {
            fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: '13px', color, backgroundColor: 'rgba(25,18,45,0.8)', padding: { x: 6, y: 3 },
          }).setOrigin(0.5).setDepth(150000),
          stats: null,
        };
        this.drops.set(g.id, v);
      }
      // La flèche suit l'équipement : il change de statistiques dès qu'on porte autre chose.
      if (v.stats !== c.stats) {
        v.stats = c.stats;
        v.label.setText(`${compare(DATA, c, g.item).verdict === 'up' ? '▲ ' : ''}${itemName(g.item)}`);
      }
      v.label.setScale(this.uiScale);
      if (g.item.unique || g.item.piece) {
        // Colonne de lumière, visible de loin.
        const beam = g.item.unique ? 0x5fe0c0 : 0xb9f26b;
        const p = toScreen(g.x, g.y);
        for (const [w, a] of [[26, 0.14], [12, 0.28], [4, 0.7]] as const) this.fx.fillStyle(beam, a).fillRect(p.x - w / 2, p.y - 330, w, 325);
      }
      // L'objet flotte au-dessus d'une lueur de sa rareté.
      const at = toScreen(g.x, g.y), glow = Phaser.Display.Color.HexStringToColor(RARITY_COLORS[g.item.rarity]).color;
      for (const [r, a] of [[20, 0.2], [13, 0.35]] as const) this.fx.fillStyle(glow, a).fillEllipse(at.x, at.y + 6, r * 2, r);
      v.icon.setY(at.y - 12 + Math.round(Math.sin(this.clock * 3 + g.id) * 1.5) * 2);
    }
    for (const [id, v] of this.drops) {
      if (live.has(id)) continue;
      v.icon.destroy();
      v.label.destroy();
      this.drops.delete(id);
    }
    // Remonte les étiquettes qui se chevauchent.
    const placed: { x: number; y: number; w: number }[] = [];
    for (const g of w.items) {
      const v = this.drops.get(g.id);
      if (!v) continue;
      const p = toScreen(g.x, g.y);
      let y = p.y - 34;
      for (let i = 0; i < 8 && placed.some((q) => Math.abs(q.y - y) < 21 * this.uiScale && Math.abs(q.x - p.x) < (q.w + v.label.displayWidth) / 2); i++) y -= 22 * this.uiScale;
      placed.push({ x: p.x, y, w: v.label.displayWidth });
      // Le boss vaincu fait sa sortie devant son butin.
      v.label.setY(y).setAlpha(this.farewell && this.farewell.t < FAREWELL * 0.75 && Math.hypot(g.x - this.farewell.x, g.y - this.farewell.y) < 260 ? 0.3 : 1);
    }
  }

  /** Fissures et fleurs : des images réutilisées, qui pâlissent avant de disparaître. */
  private renderMarks(key: 'fissure' | 'fleur' | 'piege' | 'givre_sol', list: readonly Mark[], scale: number): void {
    const pool = this.marked[key];
    while (pool.length < list.length) pool.push(this.add.image(0, 0, key));
    pool.forEach((img, i) => {
      const m = list[i];
      img.setVisible(m !== undefined);
      if (!m) return;
      const p = toScreen(m.x, m.y);
      const bob = key === 'fleur' ? Math.abs(Math.sin(this.clock * 3 + m.x)) * 5 + 8 : 0;
      img.setPosition(p.x, p.y - bob).setDepth(key === 'fleur' ? p.y : FLOOR_DEPTH + 0.5).setScale(scale).setAlpha(Math.min(1, m.t / 1.5));
    });
  }

  /** Tourbillon : anneaux qui s'évasent en montant. Pluie : des flèches qui tombent dans un cercle clair. */
  private renderStorm(s: Storm, x: number, y: number, dt: number): void {
    const fade = Math.min(1, s.t * 2);
    if (s.skill === 'flaque') { this.renderPuddle(s, x, y); return; }
    if (s.skill === 'siphon') { this.renderSiphon(s, x, y, dt); return; }
    if (s.skill === 'voile') { this.night.veil(s, x, y, this.clock, dt, this.ink, this.marks); return; }
    this.marks.lineStyle(3, 0xd8fff0, 0.6 * fade).strokePoints(this.groundShape(x, y, s.radius), true);
    if (s.skill === 'pluie_plumes') {
      for (let k = Math.random() < dt * 55 ? 2 : dt > 0 ? 1 : 0; k > 0; k--) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * s.radius;
        this.sprite('fleche_chute', x + Math.cos(a) * d, y + Math.sin(a) * d, { h: 190, life: 0.24, vh: -800, top: true });
      }
      this.sfx.play('rain');
      return;
    }
    for (let i = 0; i < 6; i++) {
      const turn = this.clock * (9 - i * 0.7) + i * 1.3, r = s.radius * (0.22 + i * 0.13), lift = i * 19;
      const arc = this.groundShape(x, y, r, turn, turn + 4.4).map((q) => new Phaser.Math.Vector2(q.x, q.y - lift));
      this.fx.lineStyle(9 - i * 0.5, 0x7fdcc0, 0.5 * fade).strokePoints(arc);
      this.fx.lineStyle(3, 0xffffff, 0.85 * fade).strokePoints(arc);
    }
    if (Math.random() < dt * 14) this.dust(x, y, 2, 120);
  }

  /** Mare d'encre au bord vivant, qui s'étale en naissant et rétrécit en séchant. */
  private renderPuddle(s: Storm, x: number, y: number): void {
    const size = s.radius * Math.min(1, 0.35 + s.t * 0.9), flash = s.combo ? 0.5 + 0.5 * Math.sin(this.clock * 50) : 0;
    const shape = (k: number): Phaser.Math.Vector2[] => Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2;
      const r = size * k * (0.95 + 0.05 * Math.sin(a * 5 + s.x) + 0.03 * Math.sin(a * 3 - this.clock * 2 + s.y));
      const p = toScreen(x + Math.cos(a) * r, y + Math.sin(a) * r);
      return new Phaser.Math.Vector2(p.x, p.y);
    });
    const g = this.ink;
    g.fillStyle(INK_DARK, 0.86).fillPoints(shape(1), true);
    g.fillStyle(0x3d4194, 0.9).fillPoints(shape(0.72), true);
    g.lineStyle(4, INK_LIGHT, 0.9).strokePoints(shape(1), true);
    if (flash > 0) g.fillStyle(0xe6deff, flash * 0.7).fillPoints(shape(0.95), true);
    for (let i = 0; i < 3; i++) {
      const k = (this.clock * 0.6 + i / 3 + s.x * 0.01) % 1, a = i * 2.4 + s.y;
      const p = toScreen(x + Math.cos(a) * size * 0.5, y + Math.sin(a) * size * 0.5);
      g.lineStyle(3, INK_LIGHT, (1 - k) * 0.7).strokeEllipse(p.x, p.y, 8 + k * 26, 4 + k * 13);
    }
  }

  /** Siphon : des bras d'encre qui s'enroulent vers le centre. */
  private renderSiphon(s: Storm, x: number, y: number, dt: number): void {
    const fade = Math.min(1, s.t * 3);
    this.ink.fillStyle(INK_DARK, 0.55 * fade).fillPoints(this.groundShape(x, y, s.radius), true);
    for (let arm = 0; arm < 4; arm++) {
      const pts: Phaser.Math.Vector2[] = [];
      for (let i = 0; i <= 18; i++) {
        const k = i / 18, a = arm * (Math.PI / 2) + k * 3.2 + this.clock * 7, r = s.radius * (1 - k * 0.94);
        const p = toScreen(x + Math.cos(a) * r, y + Math.sin(a) * r);
        pts.push(new Phaser.Math.Vector2(p.x, p.y));
      }
      this.marks.lineStyle(9, INK_DARK, 0.9 * fade).strokePoints(pts);
      this.marks.lineStyle(4, INK_LIGHT, 0.9 * fade).strokePoints(pts);
    }
    if (Math.random() < dt * 20) {
      const a = Math.random() * Math.PI * 2, r = s.radius * 1.2;
      this.sprite('goutte', x + Math.cos(a) * r, y + Math.sin(a) * r, { h: 14, life: 0.35, from: 0.6, to: 0.2, vx: -Math.cos(a) * r * 2.6, vy: -Math.sin(a) * r * 2.6 });
    }
  }

  private renderRunes(runes: readonly Rune[]): void {
    this.renderLinks(runes);
    while (this.runeImages.length < runes.length) this.runeImages.push(this.add.image(0, 0, 'rune').setDepth(FLOOR_DEPTH + 0.38));
    this.runeImages.forEach((img, i) => {
      const r = runes[i];
      img.setVisible(r !== undefined);
      if (!r) return;
      const p = toScreen(r.x, r.y), born = Math.min(1, r.age / 0.25), size = r.power < 1 ? 0.68 : 0.95;
      const lit = r.fuse !== undefined;
      img.setPosition(p.x, p.y).setScale(size * (0.4 + born * 0.6) * (lit ? 1.2 : 1 + Math.sin(this.clock * 4 + r.x) * 0.03)).setAlpha(Math.min(1, r.t / 1.5) * (r.arm > 0 ? 0.55 : 1));
      if (lit) img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    });
  }

  /** Relie d'un trait les zones qui éclateront ensemble : le combo se lit avant de partir. */
  private renderLinks(runes: readonly Rune[]): void {
    const rune = this.character.hero.id === 'encriere' && runes.length > 0 && this.character.skill('rune').def;
    if (!rune || rune.kind !== 'rune') return;
    const zones = [...runes.map((r) => ({ x: r.x, y: r.y, r: rune.radius })), ...this.world.storms.filter((s) => s.skill === 'flaque').map((s) => ({ x: s.x, y: s.y, r: s.radius }))];
    zones.forEach((a, i) => {
      for (const b of zones.slice(i + 1)) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d >= Math.max(a.r + b.r * 0.9, b.r + a.r * 0.9)) continue;
        for (let k = (this.clock * 26) % 18; k < d; k += 18) {
          const p = toScreen(a.x + ((b.x - a.x) * k) / d, a.y + ((b.y - a.y) * k) / d);
          this.marks.fillStyle(INK_DARK, 0.8).fillEllipse(p.x, p.y, 11, 6).fillStyle(0xe6deff, 1).fillEllipse(p.x, p.y, 7, 3.6);
        }
      }
    });
  }

  private renderMinions(list: readonly Minion[], alpha: number): void {
    while (this.pets.length < list.length) this.pets.push(this.add.image(0, 0, 'gribouillis').setOrigin(0.5, 0.92));
    this.pets.forEach((img, i) => {
      const m = list[i];
      img.setVisible(m !== undefined);
      if (!m) return;
      const p = toScreen(m.px + (m.x - m.px) * alpha, m.py + (m.y - m.py) * alpha), dir = toScreen(Math.cos(m.angle), Math.sin(m.angle));
      const moving = Math.hypot(m.x - m.px, m.y - m.py) > 0.3, hop = moving ? Math.abs(Math.sin(this.clock * 14 + m.id)) * 9 : 0, bite = m.lunge / 0.18;
      const size = 1 + 0.75 * Math.min(1, m.giant * 4);
      this.marks.fillStyle(0x1e1432, 0.3).fillEllipse(p.x, p.y, 34 * size, 15 * size);
      // Elle clignote avant de disparaître.
      img.setPosition(p.x + dir.x * bite * 14, p.y - hop + dir.y * bite * 14).setDepth(p.y).setFlipX(dir.x < 0)
        .setScale(size * (1 + bite * 0.25), size * (1 - bite * 0.15 + Math.sin(this.clock * 5 + m.id) * 0.04)).setAlpha(m.t < 2 && Math.sin(this.clock * 16) < 0 ? 0.45 : 1);
    });
  }

  /** Traînée d'une flèche : elle suit son vrai trajet, ricochets compris, et s'éteint après elle. */
  private renderTail(i: number, head: { x: number; y: number } | null, skill: string): void {
    const tail = this.tails[i]!;
    if (!head && tail.length === 0) return;
    const look = TAILS[skill] ?? TAIL;
    if (head) {
      const last = tail.at(-1);
      // L'emplacement a servi à une autre flèche entre-temps.
      if (last && Math.hypot(last.x - head.x, last.y - head.y) > 190) tail.length = 0;
      tail.push({ x: head.x, y: head.y, t: this.clock });
    }
    while (tail.length && this.clock - tail[0]!.t > look.time) tail.shift();
    for (const [size, color, alpha] of [[1, look.color, 0.6], [0.4, look.core ?? 0xffffff, 0.9]] as const) {
      for (let k = 1; k < tail.length; k++) {
        const a = tail[k - 1]!, b = tail[k]!, l = Math.hypot(b.x - a.x, b.y - a.y);
        if (l < 0.5) continue;
        const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
        const width = (t: number) => Math.max(0, 1 - (this.clock - t) / look.time) * look.width * size * 0.5;
        const wa = width(a.t), wb = width(b.t);
        this.fx.fillStyle(color, alpha).fillPoints([
          new Phaser.Math.Vector2(a.x + nx * wa, a.y - 20 + ny * wa), new Phaser.Math.Vector2(b.x + nx * wb, b.y - 20 + ny * wb),
          new Phaser.Math.Vector2(b.x - nx * wb, b.y - 20 - ny * wb), new Phaser.Math.Vector2(a.x - nx * wa, a.y - 20 - ny * wa),
        ], true);
      }
    }
  }

  private renderStuck(v: EnemyView, x: number, y: number, depth: number, size: number, dt: number): void {
    for (const s of v.stuck) {
      s.t -= dt;
      const img = this.planted[this.plantedCount];
      if (s.t <= 0 || !img) continue;
      this.plantedCount++;
      // La hampe vibre juste après le choc.
      const shake = Math.sin(s.t * 70) * 14 * Math.max(0, s.t - 1.5) / 0.3;
      img.setVisible(true).setPosition(x + s.x * size, y - s.h * size).setAngle(s.angle + shake).setDepth(depth + 0.1).setAlpha(Math.min(1, s.t / 0.3));
    }
    if (v.stuck.length && v.stuck[0]!.t <= 0) v.stuck.shift();
  }

  /** Le corps accompagne le geste : il se ramasse à l'élan, se jette dans la frappe, puis se redresse. */
  private strikePose(facing: number, dt: number): { lean: number; wide: number; tall: number; push: number } {
    const h = this.world.hero, a = h.attack, action = a && this.character.skill(a.skill).def, goal = { lean: 0, wide: 1, tall: 1, push: 0 };
    let rate = 14;
    const swing = action?.kind === 'combo' ? action.steps[a!.step]! : action?.kind === 'strike' ? action.swing : null;
    if (a && swing) {
      const big = swing.hitstopMs > 0 ? 1.7 : 1;
      if (a.phase === 'windup') { const k = Math.min(1, a.t / swing.windup); Object.assign(goal, { lean: -15 * k * big, wide: 1 + 0.07 * k * big, tall: 1 - 0.1 * k * big, push: -8 * k * big }); rate = 40; }
      else if (a.phase === 'active') { Object.assign(goal, { lean: 20 * big, wide: 1 + 0.1 * big, tall: 1 - 0.04 * big, push: 15 * big }); rate = 60; }
      else Object.assign(goal, { lean: 5 * big, push: 3 * big });
    } else if (action?.kind === 'dash') { Object.assign(goal, { lean: 20, wide: 1.14, tall: 0.92, push: 6 }); rate = 40; }
    else if (action?.kind === 'leap') { Object.assign(goal, a!.phase === 'windup' ? { lean: 10, wide: 0.9, tall: 1.14 } : {}); rate = 30; }
    else if (action?.kind === 'spin') { Object.assign(goal, { lean: Math.sin(this.clock * 24) * 9, wide: 1.08, tall: 0.95 }); rate = 60; }
    else if (action?.kind === 'shout') { Object.assign(goal, { lean: -10, wide: 1.1, tall: 1.06 }); rate = 30; }
    else if (a?.phase === 'windup') { Object.assign(goal, { lean: -7, push: -3, tall: 0.96 }); rate = 30; }
    else if (h.moving) goal.lean = 4;
    // Le geste de la compétence penche déjà le corps : ici, il ne reste que l'élan.
    goal.lean *= 0.35;
    // L'arc et la plume repoussent le corps à chaque tir.
    goal.push -= this.recoil * 6; goal.lean -= this.recoil * 9;
    const k = 1 - Math.exp(-rate * dt), p = this.pose;
    p.lean += (goal.lean * facing - p.lean) * k;
    p.wide += (goal.wide - p.wide) * k; p.tall += (goal.tall - p.tall) * k; p.push += (goal.push - p.push) * k;
    return p;
  }

  /** Traînée d'arme, silhouettes et éclats propres à la compétence en cours. */
  private renderFlair(h: World['hero'], kind: string | null, move: { yaw: number; flip: number; rise: number }, dt: number): void {
    this.hero.fade(dt);
    const a = h.attack, f = a && FLAIRS[a.skill], sword = this.sword, long = (sword.width * (1 - sword.originX) - 4) * sword.scaleX, x = this.hero.root.x, y = this.hero.root.y - 28;
    const last = FLAIRS[this.flaired.split(' ')[0]!];
    // Même trace pendant l'élan, le coup, et l'instant qui suit.
    const f2 = f ?? (this.twirl > 0 || move.yaw !== 0 ? last ?? null : null);
    if (dt > 0 && f2 && sword.visible) this.heroTrail.mark(sword.x, sword.y, sword.rotation, long * (1 - 0.75 * f2.blade), long * (a?.phase === 'windup' ? 0.92 : 1.05), f2);
    if (dt > 0 && f && a) {
      const heavy = f.gather === true;
      this.ghostIn -= dt;
      const lively = kind === 'dash' || kind === 'vault' || kind === 'fade' || kind === 'spin' || a.phase !== 'recover' || move.yaw !== 0;
      if (this.ghostIn <= 0 && lively && f.ghost < 1 && !this.nature.light) { this.ghostIn = f.ghost; this.hero.ghost(f.color); }
      if (heavy && a.phase === 'windup' && Math.random() < dt * 42) {
        // L'énergie se rassemble au bout de l'arme.
        const t = Math.random() * 6.28, r = 46 + Math.random() * 26;
        this.sprite('brillant', h.x, h.y, { h: 40 + move.rise + Math.sin(t) * r, life: 0.2, from: 0.9, to: 0.2, vx: -Math.cos(t) * r * 2, vy: Math.cos(t) * r * 2, vh: -Math.sin(t) * r * 4, tint: f.color, top: true });
      }
      if (kind === 'spin') {
        // Il devient une petite tornade.
        for (let i = 0; i < 3; i++) this.fx.lineStyle(5 - i, i === 1 ? 0xffffff : f.color, 0.75).strokePoints(this.swirl(x, y + 22 - i * 24, 46 + i * 9, this.clock * 19 + i * 2), false);
        if (Math.random() < dt * 22) this.scatter(f, h.x, h.y, 1, 240);
      }
      if (kind === 'dash' && Math.random() < dt * 60) { const d = toScreen(Math.cos(a.angle), Math.sin(a.angle)); this.sprite('trait', h.x + (Math.random() - 0.5) * 50, h.y + (Math.random() - 0.5) * 50, { h: 12 + Math.random() * 50, life: 0.16, from: 0.7, to: 1.2, angle: (Math.atan2(d.y, d.x) * 180) / Math.PI, alpha: 0.7, tint: 0xffffff }); }
      const now = `${a.skill} ${a.phase === 'windup' ? 'élan' : 'coup'}`;
      if (this.moves.started) this.flaired = '';
      if (this.flaired !== now) {
        this.flaired = now;
        if (this.moves.linked) { this.heroTrail.ring(x, y, 44, 84, 0.24, f.core); for (let i = 0; i < 5; i++) this.sprite('brillant', h.x, h.y, { h: 34, life: 0.3, from: 0.8, to: 0.2, vx: Math.cos(i * 1.26) * 190, vy: Math.sin(i * 1.26) * 190, vh: 40, tint: f.color, top: true }); }
        if (a.phase !== 'windup' || kind === 'vault' || kind === 'fade' || kind === 'leap') this.flourish(a.skill, f, h, x, y);
      }
    }
    this.heroTrail.render(this.fx, dt);
  }

  private swirl(x: number, y: number, r: number, from: number): Phaser.Math.Vector2[] {
    return Array.from({ length: 16 }, (_, i) => { const a = from + (i / 15) * 4.3, k = 0.75 + (i / 15) * 0.25; return new Phaser.Math.Vector2(x + Math.cos(a) * r * k, y + Math.sin(a) * r * 0.36 * k); });
  }

  /** Copeaux, plumes, feuilles, pages ou lettres : chaque compétence sème les siens. */
  private scatter(f: Flair, x: number, y: number, count: number, speed: number, angle?: number): void {
    for (let i = 0; i < count; i++) {
      const a = angle === undefined ? ((i + Math.random()) / count) * 6.28 : angle + (Math.random() - 0.5) * 1.5, out = 22 + Math.random() * 14, v = speed * (0.45 + Math.random() * 0.75), light = f.bits !== 'copeau' && f.bits !== 'encre_fx';
      this.sprite(f.bits === 'glyphe' ? `glyphe${Math.floor(Math.random() * 4)}` : f.bits, x + Math.cos(a) * out, y + Math.sin(a) * out, { h: 26 + Math.random() * 26, life: light ? 0.5 + Math.random() * 0.45 : 0.36 + Math.random() * 0.2, from: f.bits === 'brillant' ? 0.9 : 1.05, to: 0.45, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: light ? 50 + Math.random() * 70 : 120, spin: f.bits === 'glyphe' ? 90 : 420, angle: Math.random() * 360, ...(f.bits === 'brillant' && { tint: f.color }) });
    }
  }

  /** L'instant où la compétence part : son éclat à elle. */
  private flourish(skill: string, f: Flair, h: World['hero'], x: number, y: number): void {
    const a = h.attack!.angle, d = toScreen(Math.cos(a), Math.sin(a)), at = Math.atan2(d.y, d.x), ring = this.heroTrail.ring.bind(this.heroTrail), s = this.sword, long = s.width * 0.9 * s.scaleX;
    const tipX = s.x + Math.cos(s.rotation) * long, tipY = s.y + Math.sin(s.rotation) * long;
    const count = this.nature.light ? Math.ceil(f.count / 2) : f.count;
    switch (skill) {
      case 'gueulante': for (let i = 0; i < 4; i++) ring(x + d.x * 16, y - 8, 10 + i * 12, 110 + i * 46, 0.32 + i * 0.09, i % 2 ? f.core : f.color, { a: at, half: 0.75 }); this.scatter(f, h.x, h.y, count, 260, a); break;
      case 'fendoir': case 'dernier_mot': case 'sillon': ring(tipX, tipY, 12, skill === 'dernier_mot' ? 120 : 76, 0.32, f.color, { flat: 0.5 }); ring(tipX, tipY, 6, 46, 0.22, f.core, { flat: 0.5 }); this.scatter(f, h.x + Math.cos(a) * 60, h.y + Math.sin(a) * 60, count, 280); break;
      case 'enclume': for (let i = 0; i < 2; i++) ring(x, y + 26, 16 + i * 14, 70 + i * 34, 0.34, i ? f.core : f.color, { flat: 0.45 }); this.scatter(f, h.x, h.y, count, 240); break;
      case 'tourbillon': case 'pluie_plumes': case 'siphon': case 'flaque': for (let i = 0; i < 2; i++) ring(x, y + 26 - i * 66, 34, 72 - i * 20, 0.4 + i * 0.08, i ? f.core : f.color, { flat: 0.38 }); this.scatter(f, h.x, h.y, count, 190); break;
      case 'rune': case 'gribouillis': case 'paraphe': ring(x, y, 42, skill === 'paraphe' ? 118 : 78, 0.4, f.color); ring(x, y, 36, skill === 'paraphe' ? 88 : 58, 0.3, f.core); this.scatter(f, h.x, h.y, count, skill === 'paraphe' ? 260 : 150); break;
      case 'derniere_heure': case 'recolte': case 'ronde': ring(x, y, 40, skill === 'derniere_heure' ? 150 : 120, 0.4, f.color); ring(x, y, 30, 84, 0.3, f.core); this.scatter(f, h.x, h.y, count, 260); break;
      case 'pas_ombre': case 'pas_de_brise': case 'saut_page': ring(x, y, 12, 58, 0.3, f.color); this.scatter(f, h.x, h.y, count, 170); break;
      default: ring(tipX, tipY, 6, skill === 'perce_vent' ? 70 : 30, 0.2, f.core, { a: at, half: 1.3 }); if (skill === 'ricochet') ring(tipX, tipY, 4, 48, 0.3, f.color); this.scatter(f, h.x + Math.cos(a) * 30, h.y + Math.sin(a) * 30, count, 200, skill === 'taillade' ? a : a + Math.PI);
    }
  }

  /** Remplace l'image du boss par son pantin, à la même place. Faux quand il n'en a pas : sous terre, en boule, les yeux cachés. */
  private renderPuppet(e: Enemy, v: EnemyView, hp: { x: number; y: number }, p: { x: number; y: number }, dt: number): boolean {
    const b = e.boss!, body = v.body, key = body.texture.key, on = BossRig.knows(key) && e === this.world.boss;
    body.setVisible(!on);
    if (!on) return false;
    const side = body.flipX ? -1 : 1, dx = (hp.x - p.x) * side, dy = hp.y - p.y + body.height * 0.4, far = Math.hypot(dx, dy) || 1, go = toScreen(e.x - e.px, e.y - e.py), pace = Math.hypot(go.x, go.y) * 60;
    const act = b.attack === null ? null : b.def.attacks[b.attack]!.kind, plain = body.tintMode !== Phaser.TintModes.FILL && body.tintTopLeft === 0xffffff, tired = e.life < e.def.life * 0.25 && e.state !== 'sleep';
    this.bossRig.pose(body, key, {
      kind: e.kind, act, state: e.state, k: e.state === 'windup' ? Math.max(0, Math.min(1, 1 - e.t / b.telegraph)) : 0,
      moving: e.state === 'approach' && pace > 12 && !this.intro, look: { x: dx / far, y: dy / far }, hurt: v.jolt < 0.18 && v.joltForce >= 0.8,
      stunned: e.state === 'stagger' || e.state === 'broken' || e.ail.frozen > 0, roaring: b.transition > 0, tired, laughing: this.world.hero.dead && e.state !== 'sleep', phase: b.phase,
      speed: go.x * side * 60, intro: this.intro ? this.intro.t / INTRO : null, end: null, tint: plain ? null : body.tintTopLeft, solid: body.tintMode === Phaser.TintModes.FILL, clock: this.clock, dt: e.ail.frozen > 0 ? 0 : dt,
    });
    const top = body.y - body.height * 0.92 * body.scaleY;
    if (!this.intro && dt > 0) {
      // Colère : de la vapeur, un signe au-dessus de la tête, et le sol qui tremble sous ses pas.
      const mad = b.phase;
      if (mad > 0 && e.state !== 'sleep' && Math.random() < dt * mad * 3.2) for (const s of [-1, 1]) this.sprite('souffle', e.x + s * 20, e.y - s * 20, { h: body.height * 0.8, life: 0.5, from: 0.2, to: 0.6, vx: s * 90, vy: -s * 90, vh: 50, alpha: 0.75, top: true });
      if (mad > 0 && b.transition <= 0 && Math.sin(this.clock * 1.4) > 0.55 && e.state !== 'stagger' && e.state !== 'broken') { const s = 0.75 + Math.abs(Math.sin(this.clock * 9)) * 0.3; this.anger.setVisible(true).setPosition(body.x + side * body.width * 0.27, top + 20).setScale(s); }
      if (mad > 1 && e.state === 'approach' && pace > 12 && Math.sin(this.clock * 8) > 0 !== Math.sin((this.clock - dt) * 8) > 0) this.dust(e.x, e.y, 3, 120);
      if (e.state === 'approach' && !this.world.hero.dead) this.bossTalk('taunt', 2, false);
      if (this.world.hero.dead && this.talk.last !== this.said) { this.bossTalk('win', 3); this.said = this.talk.last; }
    }
    this.renderTalk(body.x, top - 14, dt);
    if (dt > 0 && b.transition > 0 && Math.random() < dt * 16) this.sprite('souffle', e.x + (Math.random() - 0.5) * 70, e.y, { h: body.height * 0.85, life: 0.6, from: 0.3, to: 0.9, vx: (Math.random() - 0.5) * 120, vh: 90, alpha: 0.8, top: true });
    if (dt > 0 && tired && Math.random() < dt * 5) this.sprite('goutte', e.x, e.y, { h: body.height * 0.8, life: 0.5, from: 0.7, to: 0.3, vx: (Math.random() - 0.5) * 170, vh: 70, tint: 0xa6dcff, top: true });
    if (e.state === 'sleep' && Math.random() < dt * 0.8) this.sprite('zzz', e.x, e.y, { h: body.height * 0.9, life: 1.9, from: 0.6, to: 1.4, vx: 14, vy: -14, vh: 28, top: true });
    return true;
  }

  /** Le pantin d'un monstre, posé sur son image. Hors de l'écran, ni l'un ni l'autre. */
  private renderMonster(e: Enemy, v: EnemyView, hp: { x: number; y: number }, p: { x: number; y: number }, dt: number, held: boolean, wheel: boolean): void {
    const body = v.body, key = v.look ?? e.kind;
    if (e.hidden || !MonsterRigs.knows(key)) { body.setVisible(true); return; }
    const cam = this.cameras.main.worldView;
    if (body.x < cam.x - 110 || body.x > cam.right + 110 || body.y < cam.y - 40 || body.y > cam.bottom + 170) { body.setVisible(false); return; }
    const side = body.flipX ? -1 : 1, dx = hp.x - p.x, dy = hp.y - p.y, far = Math.hypot(dx, dy) || 1, gx = (e.x - e.px) - (e.y - e.py), gy = ((e.x - e.px) + (e.y - e.py)) / 2, pace = Math.hypot(gx, gy) * 60, fill = body.tintMode === Phaser.TintModes.FILL, frozen = e.ail.frozen > 0;
    const on = this.monsterRigs.pose(e.id, key, body, {
      kind: e.kind, act: e.def.attack.kind, state: e.state, k: e.state === 'windup' ? Math.max(0, Math.min(1, 1 - e.t / e.def.attack.telegraph)) : 0,
      moving: e.state === 'approach' && pace > 8 && !wheel, near: far < 230, look: { x: (dx / far) * side, y: dy / far }, hurt: v.jolt < 0.17 && v.joltForce >= 0.5 && e.state !== 'windup',
      stunned: e.state === 'stagger' || e.state === 'broken', feel: v.mood?.kind ?? null, cheer: !!e.cheered || (e.state === 'sleep' && this.dozing(e)), won: this.world.hero.dead && e.state === 'approach',
      still: e.way?.still === true, asleep: e.state === 'sleep' && !this.dozing(e), held, speed: gx * side * 60, tint: fill || body.tintTopLeft !== 0xffffff ? body.tintTopLeft : null, solid: fill, clock: this.clock, dt: frozen ? 0 : dt, seed: e.id % 97,
    });
    body.setVisible(!on);
  }

  private render(alpha: number, dt: number): void {
    const w = this.world;
    const h = w.hero;
    const hx = h.px + (h.x - h.px) * alpha, hy = h.py + (h.y - h.py) * alpha;
    const hp = toScreen(hx, hy);
    this.marks.clear();
    this.fx.clear();
    this.ink.clear();
    this.signCount = this.iceCount = this.plateCount = 0;

    // Héros : rebond, écrasement à la roulade, épée qui balaie.
    const aimScreen = toScreen(Math.cos(h.aim), Math.sin(h.aim));
    const facing = aimScreen.x >= 0 ? 1 : -1;
    const air = height(h.jump);
    this.heroShadow.setPosition(hp.x, hp.y).setScale(HERO_SIZE * (1 - air * 0.35));
    const action = h.attack && this.character.skill(h.attack.skill).def;
    const leap = action?.kind === 'leap' && h.attack!.phase === 'windup' ? Math.sin(Math.min(1, h.attack!.t / action.duration) * Math.PI) * 90 : air * this.world.data.jump.hero.height;
    // En selle, tout suit la monture : place, sens et regard.
    const stroll = toScreen(h.x - h.px, h.y - h.py), climb = h.jump ? Math.cos(Math.min(1, h.jump.t / h.jump.time) * Math.PI) : 0;
    this.mount.set(h.riding);
    this.saddling = Math.max(0, this.saddling - dt * 4.5);
    const saddle = h.riding ? this.mount.pose({ x: hp.x, y: hp.y + 2, depth: hp.y - 0.95, dir: h.moving ? stroll.x : 0, speed: h.moving ? Math.hypot(stroll.x, stroll.y) * 60 : 0, lift: leap, air, climb, clock: this.clock, dt }) : null;
    if (h.riding) this.heroShadow.setScale(HERO_SIZE * 1.55 * (1 - air * 0.35), HERO_SIZE * 1.2 * (1 - air * 0.35));
    if (saddle) this.rideTrail(h, dt);
    const pose = this.strikePose(facing, dt), calmHero = Math.exp(-11 * dt);
    this.heroShove.x *= calmHero; this.heroShove.y *= calmHero;
    this.landing *= Math.exp(-9 * dt);
    const aimLength = Math.hypot(aimScreen.x, aimScreen.y) || 1;
    const ox = this.heroShove.x + (aimScreen.x / aimLength) * pose.push, oy = this.heroShove.y + (aimScreen.y / aimLength) * pose.push;
    // Un pied après l'autre, une trace à chaque appui, et des paupières qui battent.
    const stride = Math.sin(this.clock * 12), walking = h.moving && !h.roll && !h.jump && !h.dead && !h.riding;
    if (walking && dt > 0 && stride > 0 !== Math.sin((this.clock - dt) * 12) > 0) {
      this.nature.step(h.x, h.y, stride > 0 ? 1 : -1, 1);
      this.sprite('poussiere', h.x, h.y, { h: 4, life: 0.3, from: 0.2, to: 0.5, vh: 22, alpha: 0.45 });
    }
    this.idle = h.moving || h.riding || h.attack || h.roll || h.jump || h.dead ? 0 : this.idle + dt;
    const relaxed = this.idle > 5 ? Math.min(1, this.idle - 5) : 0;
    if (relaxed === 1 && this.idle < 20 && Math.random() < dt * 0.8) this.sprite('note', h.x, h.y, { h: 70, life: 1.1, from: 0.5, to: 0.35, vh: 34, vx: 14, vy: -14, alpha: 0.85, top: true });
    if (this.world.zone?.id === 'neiges' && !h.dead && Math.random() < dt * 0.7) this.sprite('souffle', h.x, h.y, { h: 36, life: 0.9, from: 0.12, to: 0.34, vx: facing * 16, vy: -facing * 16, vh: 12, alpha: 0.6, top: true });
    if (h.buff && !h.dead) this.marks.lineStyle(4, 0xffe27a, 0.7).strokePoints(this.groundShape(hx, hy, 26 + Math.sin(this.clock * 10) * 3), true);
    const archer = this.heroKey === 'hero_tisse_vent', scribe = this.heroKey === 'hero_encriere', reaper = this.heroKey === 'hero_faucheuse';
    if (archer && h.fury > 60 && !h.dead && dt > 0 && h.moving && Math.random() < dt * 18) this.sprite('poussiere', h.x, h.y, { h: 10, life: 0.35, from: 0.4, to: 0.9, alpha: 0.5, tint: 0xd8fff0 });
    if (!h.dead) this.renderSeason(h, hp, hx, hy, dt);
    if (h.unleashed > 0) {
      // Trois anneaux qui montent : on voit de loin que tout est gratuit, et quand cela s'arrête.
      const fade = h.unleashed < 1.5 ? 0.35 + 0.65 * Math.abs(Math.sin(this.clock * 12)) : 1;
      for (let i = 0; i < 3; i++) {
        const k = (this.clock * 1.6 + i / 3) % 1;
        this.fx.lineStyle(5, i === 1 ? 0xffffff : 0xffe27a, (1 - k) * 0.85 * fade).strokePoints(this.groundShape(hx, hy, 30 + k * 12).map((q) => new Phaser.Math.Vector2(q.x, q.y - k * 75)), true);
      }
    }
    this.heroFlash -= dt;
    if (this.heroFlash > 0) this.hero.tint(0xff7aa0, true);
    else {
      this.hero.tint(h.poison > 0 ? 0xb9ec84 : h.chilled > 0 ? 0xa8e2ff : null);
    }
    if (!h.dead && dt > 0) {
      if (h.poison > 0 && Math.random() < dt * 9) this.sprite('bulle', h.x + (Math.random() - 0.5) * 24, h.y, { h: 30, life: 0.6, from: 0.35, to: 0.7, vh: 55, top: true });
      if (h.chilled > 0 && Math.random() < dt * 7) this.sprite('cristal', h.x + (Math.random() - 0.5) * 30, h.y, { h: 44, life: 0.5, from: 0.4, to: 0.2, vh: -50, top: true });
      if (h.shocked > 0 && Math.random() < dt * 8) { const a = Math.random() * 6.28; this.bolt(h.x + Math.cos(a) * 22, h.y + Math.sin(a) * 22, h.x + Math.cos(a + 1.8) * 22, h.y + Math.sin(a + 1.8) * 22, 20 + Math.random() * 26, true); }
    }

    let swordAngle = archer || scribe ? h.attack?.angle ?? h.aim : h.aim + 1.9;
    const swing = action?.kind === 'combo' ? action.steps[h.attack!.step]! : action?.kind === 'strike' ? action.swing : null;
    if (action?.kind === 'spin') swordAngle = h.attack!.angle + this.clock * 24;
    else if (action?.kind === 'dash' || action?.kind === 'wave') swordAngle = h.attack!.angle;
    else if (leap > 0) swordAngle = h.aim - 1.2;
    if (h.attack && swing) {
      const s = swing;
      const dir = h.attack.step === 1 ? -1 : 1;
      const half = (s.arcDeg * Math.PI) / 360;
      if (h.attack.phase === 'windup') swordAngle = h.attack.angle - dir * (half + 0.5 * (h.attack.t / s.windup));
      else if (h.attack.phase === 'active') swordAngle = h.attack.angle - dir * half + dir * half * 2 * (h.attack.t / s.active);
      else swordAngle = h.attack.angle + dir * (half + 0.2);
    }
    const tip = toScreen(Math.cos(swordAngle), Math.sin(swordAngle));
    const move = this.moves.update(h.attack && action ? { skill: h.attack.skill, step: h.attack.step, phase: h.attack.phase, k: h.attack.t / phaseSeconds(action, h.attack.phase, h.attack.step) } : null, this.clock, dt, h.dead || h.roll !== null);
    if (move.tip) Object.assign(tip, { x: move.tip[0] * facing, y: move.tip[1] });
    else if (move.flip !== 0) { const r = Phaser.Math.DegToRad(move.flip) * facing, { x, y } = tip; Object.assign(tip, { x: x * Math.cos(r) - y * Math.sin(r), y: x * Math.sin(r) + y * Math.cos(r) }); }
    const steady = !h.attack && !h.moving && !h.roll && !h.jump && !h.dead, joy = this.hero.cheer > 0 && steady;
    // Victoire : l'arme au ciel. Au repos : la pointe au sol.
    if (joy) Object.assign(tip, { x: facing * 0.3, y: -0.95 });
    else if (relaxed > 0) { tip.x += (facing * 0.3 - tip.x) * relaxed; tip.y += (0.95 - tip.y) * relaxed; }
    // En garde quand l'ennemi approche ; un moulinet quand le dernier est tombé.
    const alert = !h.dead && w.enemies.some((e) => e.alive && e.state !== 'sleep' && !e.hidden && Math.hypot(e.x - h.x, e.y - h.y) < (this.ready ? 520 : 430));
    if (this.ready && !alert && !h.dead && !this.village) this.twirl = 0.75;
    this.ready = alert; this.twirl = h.attack || h.roll || h.dead ? 0 : Math.max(0, this.twirl - dt);
    if (alert && steady && !archer && !scribe) { const a = -0.62 + Math.sin(this.clock * 7.5) * 0.1; Object.assign(tip, { x: Math.cos(a) * facing, y: Math.sin(a) }); }
    if (this.twirl > 0 && !joy) { const a = Math.atan2(tip.y, tip.x * facing) + (1 - (this.twirl / 0.75) ** 2) * Math.PI * 4; Object.assign(tip, { x: Math.cos(a) * facing, y: Math.sin(a) }); }
    let hand = 15;
    if (archer) {
      // Corde tirée pendant la visée, puis l'arc recule d'un coup.
      const drawn = h.attack?.phase === 'windup' && (action?.kind === 'shot' || h.attack.skill === 'pluie_plumes');
      this.recoil *= Math.exp(-16 * dt);
      hand = 17 - this.recoil * 11;
      this.sword.setTexture(this.armKey ? `${this.armKey}${drawn ? '_tendu' : ''}` : drawn ? 'bow_tendu' : 'bow').setOrigin(drawn ? 0.42 : 0.1, 0.5).setScale(1 + this.recoil * 0.25, 1 - this.recoil * 0.12);
      if (drawn && action?.kind === 'shot' && h.attack!.skill === 'perce_vent' && dt > 0) {
        // Le vent se rassemble au bout de la flèche.
        const k = Math.min(1, h.attack!.t / action.windup), a = h.attack!.angle;
        this.sprite('eclat', h.x + Math.cos(a) * 40, h.y + Math.sin(a) * 40, { h: 24, life: 0.07, from: 0.15 + k * 0.55, to: 0.1 + k * 0.4, angle: this.clock * 500, top: true });
      }
    } else if (scribe) {
      // La plume trace un signe pendant le geste, puis fouette.
      this.recoil *= Math.exp(-14 * dt);
      hand = 17 + this.recoil * 10;
      this.sword.setScale(1 + this.recoil * 0.2);
      if (h.attack?.phase === 'windup' && action?.kind === 'blot') {
        const k = Math.min(1, h.attack.t / action.windup);
        this.marks.lineStyle(5, INK_LIGHT, 0.4 + k * 0.5).strokePoints(this.groundShape(h.attack.toX, h.attack.toY, action.radius * (1.4 - 0.4 * k)), true);
        this.ink.fillStyle(INK_DARK, k * 0.6).fillPoints(this.groundShape(h.attack.toX, h.attack.toY, action.radius * k), true);
      }
    } else {
      // La lame s'allonge pendant la frappe.
      const cutting = h.attack?.phase === 'active' && swing !== null;
      const down = tip.x * (swing && h.attack?.step === 1 ? -1 : 1) < 0;
      if (reaper) {
        // La faux est déjà longue. Elle disparaît de la main tant qu'elle vole, et la lame suit le sens du coup.
        this.recoil *= Math.exp(-14 * dt); hand = 13;
        this.sword.setScale(cutting ? 1.3 : 1.05, (cutting ? 1.2 : 1.05) * (down ? -1 : 1)).setAlpha(w.shadow.scythes.some((q) => q.power === 1) ? 0.25 : 1);
      } else this.sword.setTexture(this.armKey ? this.armKey : this.character.adventure && !this.character.equipment.arme ? 'parapluie' : 'sword').setScale(cutting ? (swing.hitstopMs > 0 ? 1.65 : 1.4) : 1, cutting ? 1.25 : 1);
    }
    if (joy) hand = 36;
    if (move.hand !== null) hand = move.hand;
    hand *= HERO_SIZE; this.sword.setScale(this.sword.scaleX * HERO_SIZE, this.sword.scaleY * HERO_SIZE);
    // La main monte et descend avec la course ; à terre, l'arme a glissé des doigts.
    const swing2 = walking && !h.attack ? stride * 2.5 : 0;
    this.sword.setVisible(!h.roll && !h.riding)
      .setPosition(hp.x + ox + tip.x * hand + swing2 * facing, hp.y + oy - 24 * HERO_SIZE - leap - move.rise - (joy ? this.hero.hop : 0) - Math.abs(swing2) * 1.2 + tip.y * hand)
      .setRotation(Math.atan2(tip.y, tip.x) + (scribe && h.attack?.phase === 'windup' ? Math.sin(h.attack.t * 55) * 0.5 : 0))
      .setDepth(hp.y + (tip.y >= 0 && !joy ? 1 : -1));
    const going = toScreen(h.x - h.px, h.y - h.py), pace = Math.hypot(going.x, going.y);
    const seat = saddle && { x: saddle.x + ox, y: saddle.y + oy + 4 + this.saddling * (hp.y - saddle.y) * 0.7 - Math.sin(this.saddling * Math.PI) * 34 }, front = saddle ? this.mount.facing : facing;
    this.hero.pose({
      x: seat?.x ?? hp.x + ox, y: seat?.y ?? hp.y + oy - leap, depth: hp.y, facing: front, aim: saddle ? { x: front, y: 0 } : { x: aimScreen.x / aimLength, y: aimScreen.y / aimLength }, ride: saddle && { angle: saddle.angle, feet: saddle.feet },
      move: walking && pace > 0.01 ? { x: going.x / pace, y: going.y / pace } : { x: 0, y: 0 },
      lean: pose.lean + this.heroShove.x * 0.9, wide: pose.wide * (1 + this.landing * 0.32), tall: pose.tall * (1 - this.landing * 0.3), push: pose.push,
      act: h.attack ? (h.attack.phase === 'windup' || h.attack.phase === 'active' ? h.attack.phase : 'recover') : 'none', grip: archer ? 'arc' : scribe ? 'plume' : 'epee', spin: action?.kind === 'spin', airborne: leap > 6 && !saddle,
      hand: { x: this.sword.x, y: this.sword.y }, tip: { x: tip.x, y: tip.y }, weapon: this.sword.visible && !h.dead, drawn: archer && h.attack?.phase === 'windup',
      gesture: move, ready: alert, roll: h.roll ? Math.min(1, h.roll.t / this.character.hero.roll.duration) : null, dead: h.dead, tired: !h.dead && h.life < this.world.stats.life * 0.3, idle: this.idle, alpha: h.roll && h.invulnerable > 0 ? 0.7 : 1, clock: this.clock, dt,
    });
    this.renderFlair(h, action?.kind ?? null, move, dt);
    this.renderEmbers(dt);
    const hiding = action?.kind === 'shell' && h.attack?.phase === 'windup';
    this.shell.setVisible(hiding);
    if (hiding) { const k = 1 - Math.exp(-14 * dt), age = h.attack!.t; this.shell.setPosition(hp.x + (age > 1.15 ? Math.sin(this.clock * 60) * 3 : 0), hp.y + 8).setDepth(hp.y + 3).setScale(this.shell.scaleX + (1.22 - this.shell.scaleX) * k, this.shell.scaleY + (1.22 - this.shell.scaleY) * k); }
    else this.shell.setScale(0.4);
    if (h.dead) this.sword.setPosition(hp.x + facing * 34, hp.y + 8).setRotation(facing > 0 ? 0.25 : 2.9).setDepth(hp.y - 1);
    this.scarf.render(this.hero.neck.x, this.hero.neck.y, front, hp.y + (this.hero.neck.front ? 0.6 : -0.5), this.character.adventure ? OUTFITS[this.character.wardrobe.outfit]?.scarf ?? 0xf2c14e : this.heroKey === 'hero' ? 0xf2c14e : scribe ? 0xc9b6ff : reaper ? 0x8f6fd6 : 0xfff3d6, this.clock, dt, !h.dead);
    if (!h.dead && h.life < this.world.stats.life * 0.3 && Math.random() < dt * 2.2) this.sprite('goutte', h.x, h.y, { h: 58, life: 0.5, from: 0.5, to: 0.25, vx: (Math.random() - 0.5) * 110, vh: 50, tint: 0xa6dcff, top: true });
    if (this.idle > 22 && Math.random() < dt * 0.6) this.sprite('zzz', h.x, h.y, { h: 66, life: 1.7, from: 0.4, to: 1, vx: 12, vy: -12, vh: 26, top: true });

    // Repère de visée au sol.
    if (!h.dead) {
      this.marks.lineStyle(3, 0xfff3c4, 0.8);
      this.marks.strokePoints(this.groundShape(hx, hy, 34, h.aim - 0.35, h.aim + 0.35), false);
    }

    let puppet = false;
    this.anger.setVisible(false);
    for (const v of this.views.values()) v.seen = false;
    this.monsterRigs.begin();
    this.plantedCount = this.humourCount = 0;
    for (const e of w.enemies) {
      const v = this.viewFor(e);
      v.seen = true;
      const ex = e.px + (e.x - e.px) * alpha, ey = e.py + (e.y - e.py) * alpha;
      const p = toScreen(ex, ey);
      let sx = 1, sy = 1, lift = 0;
      const way0 = e.way;
      if (e.state === 'windup') {
        // Se ramasse puis bondit juste avant l'impact.
        const k = 1 - e.t / (e.boss?.telegraph ?? e.def.attack.telegraph);
        if (k < 0.75) { sx = 1 + k * 0.3; sy = 1 - k * 0.3; }
        else { sx = 0.85; sy = 1.2; if (e.def.attack.kind === 'slam') lift = Math.sin((k - 0.75) * 4 * Math.PI * 0.5) * 24; }
        this.renderEnemyAttack(e, ex, ey);
      } else if (e.state === 'stagger') { sx = 1.2; sy = 0.82; }
      else if (e.state === 'broken') { sx = 1.15; sy = 0.8; }
      else if (e.state === 'active' && !e.boss && e.def.attack.kind === 'leap') {
        // En l'air, ou sous terre : une motte qui file.
        const l = e.def.attack, k = 1 - Math.max(0, e.t) / l.time;
        this.drawTelegraph(e.targetX, e.targetY, l.radius, 1, 0, l.type);
        if (l.under) { sx = 0.42 + Math.sin(this.clock * 34) * 0.05; sy = 0.55; if (Math.random() < dt * 30) this.dust(ex, ey, 1, 100); }
        else { lift = Math.sin(k * Math.PI) * (60 + l.radius * 0.5); sx = 0.92; sy = 1.14; }
      }
      else if (e.state === 'active' && !e.boss && e.def.attack.kind === 'shoot') {
        // Balayage : les couloirs restent dessinés tant que leur tir n'est pas parti.
        const s = e.def.attack; sx = 1 + Math.sin(this.clock * 50) * 0.06;
        volley(e.angle, s).forEach((angle, i) => { if (i >= (e.way?.shots ?? 0)) this.drawLane(ex, ey, angle, s.range, s.radius * 2, 1); });
      }
      else if (e.vault) { lift = height(e.vault) * this.world.data.jump.enemies.height; sx = 0.94; sy = 1.1; }
      else if (e.elite?.dash) {
        // Une traînée d'images : on voit d'où elle vient.
        sx = 1.25; sy = 0.86;
        this.drawDash(e, 1);
        if (dt > 0 && Math.random() < dt * 45) this.sprite('poussiere', ex, ey, { h: 24, life: 0.35, from: 0.9, to: 0.3, tint: 0xc58cff, alpha: 0.7 });
      }
      else if (e.state === 'active') { sx = 1.2; sy = 0.9; }
      else if (e.state === 'sleep' && this.world.scenes.length > 0 && this.dozing(e)) lift = Math.abs(Math.sin(this.clock * 7 + e.id)) * 5;
      else if (e.state === 'sleep') sy = 1 + Math.sin(this.clock * 2 + e.id) * 0.03;
      else if (e.state === 'recover') { sx = 1.12; sy = 0.9; }
      else lift = Math.abs(Math.sin(this.clock * 9 + e.id)) * 6;
      if (e.ail.frozen > 0) { sx = sy = 1; lift = 0; }
      // Il gonfle, gonfle… avant d'éternuer.
      if (e.boss && e.state === 'windup' && e.boss.def.attacks[e.boss.attack!]?.kind === 'sneeze') { const k = 1 - e.t / e.boss.telegraph; sx = 1 + k * 0.75 + Math.sin(this.clock * 40) * k * 0.1; sy = 1 + k * 0.45; lift = 0; }
      if (e.cheered) {
        // Il danse au rythme du tambour.
        lift += Math.abs(Math.sin(this.clock * 13 + e.id)) * 5;
        this.marks.lineStyle(4, 0xa9baff, 0.85).strokePoints(this.groundShape(ex, ey, e.def.radius + 5), true);
        if (Math.random() < dt * 0.9) this.sprite('note', ex, ey, { h: 60, life: 0.6, from: 0.55, to: 0.4, vh: 45, top: true });
      }
      if (e.def.rooted && e.state === 'approach') lift = 0;
      const way = e.way, held = way?.on ?? e, tower = held.way?.stack;
      let sway = 0, slide = 0;
      if (tower) {
        // Le totem tangue, puis se penche vers l'endroit où il va s'abattre.
        const k = held.state === 'windup' ? 1 - held.t / held.def.attack.telegraph : 0, side = Math.cos(held.angle) - Math.sin(held.angle) >= 0 ? 1 : -1, up = way!.on ? Math.max(0, way!.climb ?? 1) : 1, h = (way!.tier ?? 0) * 40 * up;
        sway = Math.sin(this.clock * 4 + held.id) * 0.07 + side * (k < 0.6 ? -k * 0.25 : -0.15 + ((k - 0.6) / 0.4) ** 2 * 1.35);
        sx = sy = 1;
        if (up < 1) sway = 0;
        lift = Math.sin(up * Math.PI) * 34 + Math.cos(sway) * h + (k > 0 ? 0 : Math.abs(Math.sin(this.clock * 8 + held.id)) * 4); slide = Math.sin(sway) * h;
      }
      if (way?.shell !== undefined) { lift = 0; sx = 1 + Math.sin(this.clock * 30) * 0.03; sy = 1; }
      if (way?.grown) { const g = 1 + way.grown * (e.def.manner?.kind === 'roll' ? e.def.manner.swell : 0); sx *= g; sy *= g; if (way.steer && way.grown > 0.3 && Math.random() < dt * 22) this.cracks.push({ lines: [[{ x: e.px, y: e.py }, { x: e.x - (e.x - e.px) * 6, y: e.y - (e.y - e.py) * 6 }]], t: 1.1, life: 1.1, groove: true }); }
      if (way?.tired !== undefined && e.kind !== 'meduse') { lift = 0; sx = 1 + Math.sin(this.clock * 14 + e.id) * 0.08; sy = 1 - Math.sin(this.clock * 14 + e.id) * 0.08; if (Math.random() < dt * 4) this.sprite('goutte', ex, ey, { h: 45, life: 0.5, from: 0.5, to: 0.2, vx: (Math.random() - 0.5) * 80, vh: 60, top: true }); }
      if (way?.under !== undefined) { lift = 0; sx = 0.9 + Math.sin(this.clock * 34) * 0.06; sy = 0.7; if (Math.random() < dt * 24) this.dust(ex, ey, 1, 100); }
      if (e.def.manner?.kind === 'mole' && way?.under === undefined && !e.elite && e.state !== 'sleep') { this.marks.fillStyle(0x2b1d3a, 0.55).fillPoints(this.groundShape(ex, ey, e.def.radius + 9), true); if (e.state === 'approach') lift = 0; }
      if (e.def.manner?.kind === 'wall' && !way?.cracked && !e.elite && way?.face !== undefined && e.state !== 'sleep' && e.state !== 'stagger') {
        // Son mur de glace, du côté où il regarde.
        this.marks.lineStyle(9, 0x2b1d3a, 0.55).strokePoints(this.groundShape(ex, ey, e.def.radius + 13, way.face - 1.1, way.face + 1.1), false).lineStyle(5, 0xaee6ff, 0.95).strokePoints(this.groundShape(ex, ey, e.def.radius + 13, way.face - 1.1, way.face + 1.1), false);
      }
      if (e.def.manner?.kind === 'convoy' && way?.steer && e.state === 'approach') { lift = 0; sx = 1.16; sy = 0.86; if (Math.random() < dt * 8) this.dust(ex, ey, 1, 60); }
      if (way?.kick) { lift = 14 + Math.abs(Math.sin(this.clock * 11)) * (e.kind === 'bouee' ? 46 : 8); sx = sy = 1; if (Math.random() < dt * 30) this.dust(ex, ey, 1, 90); }
      if (e.def.manner?.kind === 'statue' && e.state === 'approach' && !e.elite) {
        // Figé sous le regard ; dans le dos, il accourt à grands bonds.
        if (way!.still) { lift = 0; sx = sy = 1; } else if (way!.steer) { lift = Math.abs(Math.sin(this.clock * 13 + e.id)) * 20; if (Math.random() < dt * 14) this.dust(ex, ey, 1, 110); }
      }
      if (e.def.manner?.kind === 'balloon' && !way?.kick && e.state === 'approach') { const b = Math.abs(Math.sin(this.clock * 4.5 + e.id)); lift = b * 30; sx = 1.1 - b * 0.12; sy = 0.88 + b * 0.16; }
      if (e.def.manner?.kind === 'roll' && way?.steer && Math.random() < dt * 5) this.dust(ex, ey, 1, 70);
      if (e.dazed && e.def.attack.kind === 'shoot' && e.def.attack.sweep && Math.random() < dt * 16) this.sprite('poussiere', ex, ey, { h: 55, life: 0.8, from: 0.3, to: 0.9, vh: 80, tint: 0x8a8496, top: true });
      if (e.hidden) { sx = sy = 1; lift = 0; if (Math.sin(this.clock * 1.7 + e.id * 2.3) > 0.94) { sx = 1 + Math.sin(this.clock * 45) * 0.05; sy = 1 - Math.sin(this.clock * 45) * 0.05; } }
      const drop = this.falling.get(e.id);
      if (drop !== undefined) {
        // La seconde vague tombe du ciel.
        const left = drop - dt;
        if (left > 0) { this.falling.set(e.id, left); lift = (left / 0.45) ** 2 * 520; sy = 1.12; sx = 0.92; }
        else { this.falling.delete(e.id); this.dust(ex, ey, 6, 190); v.jolt = 0; v.joltForce = 1.2; this.sfx.play('land'); }
      }
      if (e.kind === 'luciole') lift += 14 + Math.sin(this.clock * 4 + e.id) * 5;
      if (e.kind === 'mouette' && e.state !== 'sleep' && way0?.tired === undefined) { lift += 20 + Math.sin(this.clock * 5 + e.id) * 5; sx *= 1 + Math.sin(this.clock * 16 + e.id) * 0.07; }
      if (e.kind === 'meduse') { const k = Math.sin(this.clock * 3.4 + e.id); lift += 12 + k * 6; sx *= 1 - k * 0.07; sy *= 1 + k * 0.09; }
      if (e.kind === 'chateau' && dt > 0 && e.state === 'windup' && Math.random() < dt * 26) this.dust(ex, ey, 1, 120);
      if (e.boss) {
        // Un souverain ne sautille pas : mouvements plus lourds que ceux de ses sujets.
        lift *= 0.5; sx = 1 + (sx - 1) * 0.35; sy = 1 + (sy - 1) * 0.35;
        if (e.boss.transition > 0) {
          // Intouchable pendant sa colère : voile violet qui bat autour de lui.
          sx = 1 + Math.sin(this.clock * 38) * 0.05; sy = 1.06;
          for (const r of [70, 95]) this.fx.lineStyle(5, 0xc58cff, 0.5 + Math.sin(this.clock * 14) * 0.3).strokePoints(this.groundShape(ex, ey, r), true);
        }
      }
      if (e.marked > 0) this.marks.lineStyle(4, 0x7fdcc0, 0.35 + 0.5 * (e.marked / SNARE.mark)).strokePoints(this.groundShape(ex, ey, e.def.radius + 3), true);
      if (e.golden || e.treasure) {
        // Doré : du butin, pas un danger.
        this.marks.lineStyle(5, 0xf7cf4a, 0.75 + Math.sin(this.clock * 5 + e.id) * 0.2).strokePoints(this.groundShape(ex, ey, e.def.radius + (e.elite ? 18 : 6)), true);
        if (Math.random() < dt * 3) this.sprite('eclat', ex + (Math.random() - 0.5) * 40, ey + (Math.random() - 0.5) * 40, { h: 15 + Math.random() * 45, life: 0.4, from: 0.1, to: 0.26, vh: 30, top: true });
        // À bout de souffle, il halète sur place ; à la fin, il creuse.
        if (e.treasure && e.state !== 'sleep') {
          if (e.treasure.breath < 0) { lift = 0; sx = 1 + Math.sin(this.clock * 24) * 0.09; sy = 1 - Math.sin(this.clock * 24) * 0.09; }
          if (e.treasure.left < 1.5 && Math.random() < dt * 25) this.dust(ex, ey, 1, 130);
        }
      }
      if (e.elite && !e.boss?.buried && !e.hidden) {
        const size = e.boss ? 1 : DATA.elites.scale;
        sx *= size; sy *= size;
        this.marks.lineStyle(4, e.state === 'broken' ? 0xffe27a : 0xc58cff, 0.9).strokePoints(this.groundShape(ex, ey, e.def.radius + 8), true);
        this.renderPlates(e, ex, ey, lift);
        if (e.dazed && e.state === 'recover' && e.elite.mods.includes('vif')) { lift = 0; sx *= 1 + Math.sin(this.clock * 20) * 0.08; sy *= 1 - Math.sin(this.clock * 20) * 0.08; if (Math.random() < dt * 9) this.sprite('goutte', ex, ey, { h: 60, life: 0.5, from: 0.5, to: 0.2, vx: (Math.random() - 0.5) * 140, vh: 60, tint: 0xbfeaff, top: true }); }
        if (e.elite.trail) { lift = Math.abs(Math.sin(this.clock * 17)) * 12; sx *= 0.94; if (Math.random() < dt * 14) this.sprite('goutte', ex, ey, { h: 20, life: 0.5, from: 0.6, to: 0.3, vx: (Math.random() - 0.5) * 120, vh: 70, tint: 0xa6d63f, top: true }); }
        if (e.state === 'broken') {
          this.fx.fillStyle(0xffe27a, 1);
          for (let i = 0; i < 3; i++) this.fx.fillCircle(p.x + Math.cos(this.clock * 5 + i * 2.1) * 26, p.y - (e.boss ? v.body.height * 0.95 : 96) + Math.sin(this.clock * 5 + i * 2.1) * 8, e.boss ? 8 : 5);
        }
      }
      if (v.tossSpeed !== 0 || v.toss > 0) {
        v.tossSpeed -= 1700 * dt;
        v.toss += v.tossSpeed * dt;
        if (v.toss <= 0) v.toss = v.tossSpeed = 0;
        lift += v.toss * (e.boss ? 0.12 : e.elite ? 0.5 : 1);
      }
      if (e.boss) {
        // Sous terre, il ne reste qu'une motte qui file et sème de la terre ; elle tremble avant de s'ouvrir.
        const buried = e.boss.buried, rising = buried && e.state === 'windup', digging = !buried && e.state === 'windup' && e.boss.def.attacks[e.boss.attack!]!.kind === 'burrow';
        const rolling = e.kind === 'bernard' && e.state === 'active';
        const jumper = e.kind === 'maurice', hiding = jumper && e.state === 'windup' && e.boss.attack?.startsWith('soleil');
        const u = this.intro ? this.intro.t / INTRO : null, shut = e.state === 'sleep' || (u !== null && u < 0.36);
        const texture = shut && e.kind === 'taupin' && (u ?? 0) < 0.22 ? 'motte' : shut && e.kind === 'bernard' ? 'bernard_roule' : jumper ? `maurice${e.boss.phase || ''}${hiding ? '_compte' : ''}` : buried ? 'motte' : e.kind === 'bernard' ? `bernard${['', '2', '3'][e.boss.phase]}${rolling ? '_roule' : ''}` : e.kind;
        this.drawShell(e, ex, ey);
        if (u !== null) {
          // Il tremble dans son sommeil, surgit, puis retombe sur ses pieds.
          const k = Math.max(0, Math.min(1, (u - 0.22) / 0.28)), hop = Math.sin(k * Math.PI), wake = u < 0.22 ? Math.sin(this.clock * 46) * 0.05 * (u / 0.22) : 0, thud = u > 0.5 && u < 0.62 ? 1 - (u - 0.5) / 0.12 : 0;
          lift = hop * ({ maurice: 420, taupin: 150, odile: 60, bernard: 90, rhubarbe: 46 }[e.kind] ?? 14);
          sx = 1 + wake + thud * 0.22; sy = (e.kind === 'taupin' || e.kind === 'bernard' ? 1 : 0.82 + 0.18 * k) - wake - thud * 0.2;
          if (e.kind === 'odile' && u > 0.22 && u < 0.56) { sx = Math.cos(this.clock * 19); if (Math.abs(sx) < 0.25) sx = 0.25; }
        }
        if (v.body.texture.key !== texture) { v.body.setTexture(texture); if (!buried) v.jolt = 0, v.joltForce = 1.4; }
        if (jumper && (buried || digging)) {
          // Il s'accroupit, bondit hors de l'écran, puis retombe en boule au dernier moment.
          const k = 1 - e.t / e.boss.telegraph;
          if (digging) { const up = Math.max(0, (k - 0.6) / 0.4); sy = up > 0 ? 1.12 : 1 - k * 0.45; sx = up > 0 ? 0.92 : 1 + k * 0.25; lift = up * up * 760; }
          else { const down = rising ? Math.max(0, (k - 0.72) / 0.28) : 0; lift = 900 * (1 - down); sx = 1.08; sy = 0.9; }
        } else if (buried) {
          const k = rising ? 1 - e.t / e.boss.telegraph : 0;
          lift = 0; sx = 0.9 + k * 0.35 + Math.sin(this.clock * 34) * (0.04 + k * 0.05); sy = 0.85 + k * 0.4 + Math.cos(this.clock * 29) * (0.05 + k * 0.06);
          if (dt > 0 && Math.random() < dt * (rising ? 20 : 45)) this.dust(ex, ey, 1, 90);
          if (dt > 0 && !rising && Math.random() < dt * 16) this.crack(ex, ey, Math.random() * Math.PI * 2, 34);
        } else if (digging) {
          // Il s'enfonce en tournant sur lui-même.
          const k = 1 - e.t / e.boss.telegraph;
          sx = 1 + k * 0.12 + Math.sin(this.clock * 40) * 0.05; sy = 1 - k * 0.55;
          if (dt > 0 && Math.random() < dt * 30) this.dust(ex, ey, 1, 150);
        }
      }
      const a = e.def.attack;
      if (!e.boss) {
        const eyes = Math.sin(this.clock * 1.3 + e.id * 2.3) > 0.55 && Math.sin(this.clock * 7 + e.id) > -0.9;
        const key = e.hidden ? `cachette_${this.world.zone && this.world.zone.id in LOOKS ? this.world.zone.id : 'potager'}${eyes ? '' : '_vide'}` : e.state === 'active' && a.kind === 'leap' && a.under || way?.under !== undefined ? 'motte' : way?.shell !== undefined || (way?.kick && e.kind === 'escargot') ? 'escargot_coquille' : way?.shed ? 'bonhomme_demi' : e.kind === 'epouvantail' && e.state === 'approach' && way?.steer ? 'epouvantail_eveil' : e.kind;
        // Il cligne des yeux ; endormi, il les garde fermés et ronfle.
        const asleep = e.state === 'sleep' && !this.dozing(e);
        v.look = key;
        this.dress(v.body, key, asleep || (this.clock + e.id * 1.7) % 3.7 < 0.13);
        if (asleep && !e.hidden && Math.random() < dt * 0.45) this.sprite('zzz', ex, ey, { h: v.body.height * 0.95, life: 1.7, from: 0.3, to: 0.8, vx: 10, vy: -10, vh: 24, top: true });
      }
      v.shadow.setPosition(p.x, p.y).setScale(e.def.radius / 17).setVisible(!e.hidden && !way?.on && (!e.boss?.buried || e.kind === 'maurice'));
      const calm = Math.exp(-10 * dt), weight = e.boss ? 0.3 : 1;
      const px = v.shoveX * weight, py = v.shoveY * weight, squash = Math.min(0.28, Math.hypot(px, py) * 0.009);
      v.shoveX *= calm; v.shoveY *= calm;
      v.jolt += dt;
      const jelly = v.jolt < 0.5 ? v.joltForce * weight * Math.exp(-9 * v.jolt) * Math.cos(v.jolt * 27) : 0;
      sx *= 1 + jelly * 0.38; sy *= 1 - jelly * 0.34;
      v.tilt *= Math.exp(-9 * dt);
      let lean = v.tilt * weight;
      // Sonné, il dodeline ; en pleine charge, il plonge et soulève la terre.
      if (e.state === 'stagger' && !e.boss) lean += Math.sin(this.clock * 16 + e.id) * 7;
      if (e.kind === 'noix' && e.state === 'active') { v.roll = (v.roll ?? 0) + dt * 900 * (hp.x < p.x ? -1 : 1); lean = v.roll % 360; sx = sy = 1; lift = v.body.height * 0.42; }
      else if (way?.kick || (e.kind === 'boule' && !e.elite && (way?.steer && e.state === 'approach' || e.state === 'active'))) { v.roll = (v.roll ?? 0) + dt * (way?.kick ? 1000 : 520) * (toScreen(e.x - e.px, e.y - e.py).x < 0 ? -1 : 1); lean = v.roll % 360; if (way?.kick) sx = sy = 1; lift += v.body.height * 0.42 * sy; }
      else v.roll = 0;
      const wheel = v.roll !== 0;
      if (way?.over && e.state === 'stagger') { lean = 180 + Math.sin(this.clock * 13) * 12; lift = v.body.height * 0.84; }
      if (tower) lean += Phaser.Math.RadToDeg(sway);
      // Il se dandine : chaque petit saut penche d'un côté, puis de l'autre.
      else if (e.state === 'approach' && !e.boss && !e.def.rooted && !wheel && !way?.still && lift > 0) lean += Math.sin(this.clock * 9 + e.id) * 6;
      if (this.intro && e.boss && (e.kind === 'taupin' || (e.kind === 'bernard' && this.intro.t < INTRO * 0.36))) lean += this.intro.t > INTRO * 0.22 && this.intro.t < INTRO * 0.5 ? 360 * ((this.intro.t / INTRO - 0.22) / (e.kind === 'taupin' ? 0.28 : 0.14)) : 0;
      if (e.kind === 'epouvantail' && way?.steer && e.state === 'approach') lean += (hp.x < p.x ? -1 : 1) * 12;
      if (e.kind === 'crabe' && e.state === 'approach') lean += Math.sin(this.clock * 20 + e.id) * 5;
      if (e.kind === 'bernard' && e.boss) {
        const act = e.boss.attack && e.boss.def.attacks[e.boss.attack]!.kind;
        if (e.state === 'active') {
          lean = (this.clock * 760 * (Math.cos(e.angle) - Math.sin(e.angle) >= 0 ? 1 : -1)) % 360; sx = sy = 1; lift = v.body.height * 0.42;
          if (dt > 0 && Math.random() < dt * 60) this.dust(ex, ey, 1, 150);
        } else if (e.state === 'stagger') lean += act === 'ricochet' ? 58 : Math.sin(this.clock * 9) * 9;
        else if (e.state === 'windup' && act === 'ricochet') { const k = 1 - e.t / e.boss.telegraph; sy *= 1 - k * 0.3; sx *= 1 + k * 0.1 + Math.sin(this.clock * 38) * 0.03; }
        else if (e.state === 'approach') lean += Math.sin(this.clock * 6) * 2.5;
      }
      if (e.kind === 'maurice' && e.boss) {
        const act = e.boss.attack && e.boss.def.attacks[e.boss.attack]!.kind;
        if (e.state === 'stagger') lean += act === 'burrow' ? 66 : Math.sin(this.clock * 9) * 10;
        else if (e.state === 'windup' && act === 'statue') sy *= 1 + Math.sin((1 - e.t / e.boss.telegraph) * 3 * Math.PI * 2) * 0.05;
        else if (e.state === 'active' && act === 'statue') sx = sy = 1.08;
        else if (e.state === 'active' && act === 'boomerang') { sx = sy = 1; this.renderBossAttack(e, ex, ey); }
        else if (e.state === 'windup' && act === 'boomerang') lean += (hp.x < p.x ? 1 : -1) * (1 - e.t / e.boss.telegraph) * 16;
        else if (e.state === 'approach') { lean += Math.sin(this.clock * 6) * 5; lift += Math.abs(Math.sin(this.clock * 6)) * 5; }
        if (e.boss.buried && dt > 0) this.marks.lineStyle(5, DANGER, 0.9).strokePoints(this.groundShape(ex, ey, 40 + Math.sin(this.clock * 14) * 5), true);
      }
      if (e.kind === 'odile' && e.boss && dt > 0) {
        const act = e.boss.attack && e.boss.def.attacks[e.boss.attack]!.kind;
        if (e.state === 'stagger') {
          // Tombée sur le tutu, ou prise de tournis.
          if (act === 'skate') { lean = 74; sy *= 0.95; } else { lean += Math.sin(this.clock * 9) * 13; }
        } else if (e.state === 'active' && act === 'skate') {
          lean += (hp.x < p.x ? -1 : 1) * 16; sx = 1.06; sy = 0.97;
          const back = 60; this.cracks.push({ lines: [[{ x: ex - Math.cos(e.angle) * back, y: ey - Math.sin(e.angle) * back }, { x: ex, y: ey }]], t: 1.6, life: 1.6, groove: true });
          if (Math.random() < dt * 60) this.dust(ex, ey, 1, 110);
        } else if (e.state === 'active' && act === 'spin') {
          sx = Math.cos(this.clock * 19); if (Math.abs(sx) < 0.25) sx = 0.25; sy = 1.05; lift = 5;
          this.marks.lineStyle(4, 0xffffff, 0.6).strokePoints(this.groundShape(ex, ey, 52 + Math.sin(this.clock * 19) * 5), true);
          if (Math.random() < dt * 14) { const a = this.clock * 19; this.sprite('plume_noire', ex, ey, { h: 90, life: 0.8, from: 0.8, to: 0.4, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, spin: 260, top: true }); }
        } else if (e.state === 'active' && act === 'spotlight') { lean += Math.sin(this.clock * 3) * 7; lift = Math.abs(Math.sin(this.clock * 3)) * 9; }
        else if (e.state === 'approach') lean += Math.sin(this.clock * 4) * 5;
      }
      if (e.state === 'active' && e.def.attack.kind === 'charge') {
        lean += (hp.x < p.x ? -1 : 1) * 11 * weight;
        if (Math.random() < dt * 24) this.dust(e.x, e.y, 1, 80);
      }
      // Humeurs : il sursaute au réveil, ricane ou s'affole ; blessé, il sue à grosses gouttes.
      const dozes = e.state === 'sleep';
      if (v.slept && !dozes && !e.boss && !e.hidden && e.alive) { if (Math.random() < 0.5) v.mood = { kind: 'surprise', t: 0.65 }; v.jolt = 0; v.joltForce = 0.8; }
      v.slept = dozes;
      if (v.mood && !tower && !wheel && e.state !== 'windup' && e.state !== 'active') {
        const m = v.mood;
        m.t -= dt;
        if (m.kind === 'surprise') lift += Math.sin(Math.min(1, (0.65 - m.t) / 0.35) * Math.PI) * 24;
        else if (m.kind === 'rire') { sy *= 1 + Math.sin(this.clock * 26) * 0.07; lean += Math.sin(this.clock * 13) * 6; }
        else lean += Math.sin(this.clock * 55) * 5;
        this.humour(m.kind, p.x + px, p.y + py - lift - v.body.height * 0.92 * sy - 16, Math.max(0, Math.min(1, m.t * 6)));
        if (m.t <= 0) v.mood = null;
      } else if (v.mood) v.mood = null;
      if (!e.boss && !e.hidden && e.state === 'approach' && e.life < e.def.life * 0.35 && Math.random() < dt * 3.5) this.sprite('goutte', ex, ey, { h: v.body.height * 0.8, life: 0.45, from: 0.5, to: 0.25, vx: (Math.random() - 0.5) * 130, vh: 60, tint: 0xa6dcff, top: true });
      this.renderStuck(v, p.x + px, p.y + py - lift, p.y, e.boss ? 2.6 : 1, dt);
      v.body.setPosition(p.x + px + slide, p.y + py - lift).setScale(sx * (1 - squash), sy * (1 + squash)).setDepth(p.y + (way?.tier ?? 0) * 0.2).setFlipX(e.state === 'sleep' && this.dozing(e) ? this.facesLeft(e) : !e.def.rooted && hp.x < p.x).setAngle(lean).setOrigin(0.5, wheel || (e.state === 'active' && (e.kind === 'noix' || e.kind === 'bernard')) ? 0.5 : 0.92);
      v.flash -= dt;
      if (v.flash > 0) v.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else v.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      if (v.flash <= 0 && e.golden) v.body.setTint(0xffd75e);
      if (e.state !== 'sleep' && !e.boss?.buried) this.renderAilments(e, v.body, ex, ey, dt);
      if (e.boss) puppet = this.renderPuppet(e, v, hp, p, dt) || puppet;
      else this.renderMonster(e, v, hp, p, dt, tower !== undefined, wheel);
      if (!e.boss && !e.hidden && (e.life < e.def.life || e.elite)) {
        const top = p.y - (tower ? lift : 0) - v.body.height * 0.92 * (e.elite ? DATA.elites.scale : 1) - 10;
        this.fx.fillStyle(0x2b1d3a, 1).fillRect(p.x - 20, top, 40, e.elite ? 11 : 7);
        this.fx.fillStyle(0x9ee06a, 1).fillRect(p.x - 18, top + 2, 36 * Math.max(0, e.life / e.def.life), 3);
        if (e.elite) this.fx.fillStyle(0xffe27a, 1).fillRect(p.x - 18, top + 6, 36 * (e.state === 'broken' ? 1 : e.elite.rupture / e.elite.ruptureMax), 3);
      }
      if (this.showHitboxes) this.fx.lineStyle(1, 0xffffff, 0.8).strokePoints(this.groundShape(ex, ey, e.def.radius), true);
    }
    for (const [id, v] of this.views) if (!v.seen) this.release(id, v);
    this.monsterRigs.sweep();
    puppet = this.renderFarewell(dt) || puppet;
    if (!puppet) this.bossRig.hide();
    if (!w.boss && !this.farewell) this.bossSay.setVisible(false);
    for (let i = this.humourCount; i < this.humours.length; i++) this.humours[i]!.setVisible(false);
    for (let i = this.plantedCount; i < this.planted.length; i++) this.planted[i]!.setVisible(false);
    if (this.showHitboxes) {
      this.fx.lineStyle(1, 0x00ffff, 1).strokePoints(this.groundShape(hx, hy, this.character.hero.radius), true);
      for (const o of w.obstacles) this.fx.strokePoints(this.groundShape(o.x, o.y, o.r), true);
    }

    w.projectiles.forEach((q, i) => {
      const img = this.bolts[i]!;
      img.setVisible(q.active);
      const arrow = q.active && q.owner === 'hero' && q.skill !== 'sillon' && q.skill !== 'boule_neige' && q.skill !== 'poulpe';
      if (!q.active) { this.renderTail(i, null, q.skill); return; }
      const p = toScreen(q.px + (q.x - q.px) * alpha, q.py + (q.y - q.py) * alpha);
      this.renderTail(i, arrow && dt > 0 ? p : null, q.skill);
      const dir = toScreen(q.vx, q.vy);
      const key = q.owner === 'decor' ? 'bolt' : q.owner === 'enemy' ? (elemental(q.type) ? `boulet_${q.type}` : 'boulet') : q.skill === 'sillon' || q.skill === 'rature' ? q.skill : q.skill === 'trait_plume' || q.skill === 'poulpe' ? 'goutte' : q.skill === 'boule_neige' ? 'gros_flocon' : q.skill === 'perce_vent' || q.charged ? 'fleche_forte' : 'fleche';
      img.setTexture(key).setScale( q.skill === 'rature' ? q.radius / 36 : 1).setPosition(p.x, p.y - 20).setDepth(p.y).setRotation(q.owner === 'hero' ? Math.atan2(dir.y, dir.x) : this.clock * 6);
      // Son ombre montre où il passe vraiment.
      if (q.owner === 'enemy' && dt > 0 && Math.random() < dt * 16) this.sprite('poussiere', q.x, q.y, { h: 18, life: 0.3, from: 0.4, to: 0.12, alpha: 0.5 });
      if (q.owner === 'enemy') this.marks.fillStyle(0x1e1432, 0.35).fillEllipse(p.x, p.y, q.radius * 2.8, q.radius * 1.4);
    });
    this.nature.render(w, hx, hy, this.clock, dt);
    this.gossip -= dt;
    this.weather.bright = this.shake;
    this.weather.render(w, hx, hy, this.clock, dt, this.nature.light, (x, y) => this.nature.land?.(x, y) ?? false);
    this.renderBeach(hx, hy, dt);
    this.holiday.render(w, hx, hy, this.clock, dt, this.fx, this.marks);
    this.pool.render(w, this.clock, this.marks);
    this.renderBombs(alpha, dt);
    if (w.gadgets.length > 0) this.gadgets.render(w, this.clock, this.marks, (...a) => this.drawLane(...a), FLOOR_DEPTH);
    if (w.hideout || w.riddle) this.secrets.render(w, this.clock, dt, this.marks, (key, x, y, h, tint, scale) => this.sprite(key, x, y, { h, life: 0.8, from: scale, to: scale * 0.4, vh: 34, vx: 8, vy: 8, tint, alpha: 0.9 }));
    if (!w.hazards.some((z) => z.still)) this.counted = -1;
    for (const z of w.hazards) if (z.arc) this.drawArc(z);
      else if (z.t <= z.telegraph && z.screened) this.drawGust(z, 1 - z.t / z.telegraph);
      else if (z.blaze) this.drawBlaze(z, 1 - z.t / z.telegraph);
      else if (z.still) this.drawStill(z, 1 - z.t / z.telegraph, hx, hy);
      else if (z.light) this.drawLight(z, 1 - z.t / z.telegraph);
      else if (z.t <= z.telegraph) this.drawTelegraph(z.x, z.y, z.radius, 1 - z.t / z.telegraph, z.inner, z.type);
    for (let i = this.signCount; i < this.signs.length; i++) this.signs[i]!.setVisible(false);
    for (let i = this.iceCount; i < this.ice.length; i++) this.ice[i]!.setVisible(false);
    for (let i = this.plateCount; i < this.plates.length; i++) this.plates[i]!.setVisible(false);
    const sky = this.weather.weather;
    this.danger.render(this.cameras.main.worldView, sky.lit || !sky.dry ? sky.alpha : 0, dt, w.hero, !!w.boss && w.boss.life > 0 && w.boss.state !== 'sleep');
    this.renderDrops();
    this.renderMarks('fissure', w.fissures, (FISSURE.radius * 1.1) / 75);
    this.renderMarks('fleur', w.flowers, 1);
    this.renderMarks('givre_sol', w.ices, (ICE.radius * 1.35) / 96);
    if (dt > 0) for (const p of w.ices) if (Math.random() < dt * 5) { const a = Math.random() * 6.28, r = Math.random() * ICE.radius; this.sprite('cristal', p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, { h: 4, life: 0.6, from: 0.45, to: 0.15, vh: 40, top: true }); }
    this.renderMarks('piege', w.traps, 1);
    this.renderRunes(w.runes);
    this.renderMinions(w.minions, alpha);
    this.night.render(w, hx, hy, alpha, this.clock, dt, (...a) => this.groundShape(...a), this.fx, this.marks, this.nature.light);
    for (const t of w.traps) if (t.arm <= 0) this.marks.lineStyle(3, 0x7fdcc0, 0.45 + Math.sin(this.clock * 5 + t.x) * 0.25).strokePoints(this.groundShape(t.x, t.y, 42), true);
    for (const s of w.storms) this.renderStorm(s, s.px + (s.x - s.px) * alpha, s.py + (s.y - s.py) * alpha, dt);
    this.chests.forEach((c, i) => c.setTexture(w.openedChests.has(i) ? 'coffre_ouvert' : 'coffre'));
    this.glow?.setVisible(w.exitOpen).setAlpha(0.75 + Math.sin(this.clock * 4) * 0.25);

    for (let i = this.sunbeams.length - 1; i >= 0; i--) {
      const b = this.sunbeams[i]!, k = (b.t -= dt) / 0.38;
      if (k <= 0) { this.sunbeams.splice(i, 1); continue; }
      const p = toScreen(b.x, b.y);
      for (const [wide, color, a] of [[110, 0xffe27a, 0.35], [64, 0xfff3a8, 0.6], [26, 0xffffff, 0.95]] as const) this.fx.fillStyle(color, a * k).fillRect(p.x - (wide * k) / 2, p.y - 700, wide * k, 700).fillEllipse(p.x, p.y, wide * k * 1.5, wide * k * 0.7);
    }
    for (let i = this.swings.length - 1; i >= 0; i--) {
      const s = this.swings[i]!;
      s.t -= dt;
      if (s.t <= 0) { this.swings.splice(i, 1); continue; }
      const fade = s.t / s.life;
      this.drawSlash(s, fade);
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const m = this.waves[i]!;
      m.t -= dt;
      if (m.t <= 0) { this.waves.splice(i, 1); continue; }
      const k = 1 - m.t / 0.3, out = 1 - (1 - k) ** 3;
      this.marks.lineStyle(16 * (1 - k) + 2, m.color, (1 - k) * 0.9).strokePoints(this.groundShape(m.x, m.y, m.r * (0.3 + 0.7 * out)), true);
    }
    // Le bilan tombe quand plus rien ne réagit.
    const combo = this.combo;
    if (combo.n > 0 || combo.total > 0) {
      combo.idle += dt;
      if (combo.idle > 0.45) {
        if (combo.n >= 3 && combo.total > 0) {
          this.popNumber(combo.x, combo.y - 70, fill(T.comboTotal, { n: combo.n, total: combo.total }), '#ffe27a', 30, 1.3);
          this.sfx.play('comboEnd');
        }
        combo.n = combo.total = combo.idle = 0;
      }
    }
    for (let i = this.impacts.length - 1; i >= 0; i--) {
      const m = this.impacts[i]!;
      m.t -= dt;
      if (m.t <= 0) { this.impacts.splice(i, 1); continue; }
      this.marks.lineStyle(6, m.color, m.t / 0.22);
      this.marks.strokePoints(this.groundShape(m.x, m.y, m.r * (1.25 - m.t)), true);
    }
    for (const n of this.numbers) {
      if (n.t <= 0) continue;
      n.t -= dt; n.age += dt;
      n.y -= 50 * dt;
      // Le nombre jaillit trop grand, puis se pose.
      n.text.setY(n.y).setScale(n.size * (1 + 0.75 * Math.exp(-n.age * 17))).setAlpha(Math.min(1, n.t * 4)).setVisible(n.t > 0);
    }
    for (const c of this.chunks) {
      if (c.t <= 0) continue;
      c.t -= dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      c.vh -= 600 * dt; c.h = Math.max(0, c.h + c.vh * dt);
      const p = toScreen(c.x, c.y);
      c.img.setPosition(p.x, p.y - c.h).setDepth(p.y).setVisible(c.t > 0);
    }

    this.renderEffects(dt);
    this.renderArcs(dt);
    const cam = this.cameras.main;
    const seen = { x: hp.x, y: hp.y };
    let near = 0;
    if (this.intro) {
      // La caméra va voir qui arrive, puis revient sur le héros.
      const u = this.intro.t / INTRO, ease = (k: number) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); }, b = toScreen(this.intro.x, this.intro.y);
      near = ease(u * 5) * ease((1 - u) * 7);
      seen.x += (b.x - hp.x) * near * 0.85; seen.y += (b.y - 60 - hp.y) * near * 0.85;
    }
    cam.setZoom(1 + this.punch * Math.min(1, this.shake) + near * 0.22);
    cam.centerOn(seen.x + this.kickX, seen.y - 20 + this.kickY);
    // Le voile clair reste discret : il souligne le Dernier Mot sans éblouir.
    if (this.flash > 0) this.fx.fillStyle(0xfff8d8, Math.min(0.28, this.flash * 1.4) * Math.min(1, this.shake)).fillRect(hp.x - cam.width, hp.y - cam.height, cam.width * 2, cam.height * 2);
    const view = { left: seen.x - cam.width / 2 - 80, right: seen.x + cam.width / 2 + 80, top: seen.y - cam.height / 2 - 110, bottom: seen.y + cam.height / 2 + 110 };
    for (const wall of this.walls) wall.setVisible(wall.x > view.left && wall.x < view.right && wall.y > view.top && wall.y < view.bottom);
  }
}
