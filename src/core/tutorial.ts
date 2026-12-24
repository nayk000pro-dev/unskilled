import * as exact from './exact';
import { refusal } from './mounts';
import { TILE } from './map';
import type { SceneKind } from '../data/schemas';
import type { World } from './world';

/** Mesures prises pendant qu'un conseil est affiché. Elles repartent de zéro à chaque conseil. */
interface Watch { t: number; walked: number; attacks: number; rolled: boolean; jumped: boolean; skill: boolean; drank: boolean; mana: boolean; made: number; broken: boolean; worn: number; spent: number; gems: number; items: number; built: number }

interface Step {
  id: string;
  /** Le conseil peut apparaître. */
  when: (w: World) => boolean;
  /** Le joueur l'a suivi. */
  done: (w: World, m: Watch) => boolean;
  /** Au-delà, on n'insiste pas. */
  seconds: number;
  /** Partie de l'écran à faire briller. */
  target?: string;
  /** À reprendre pour chaque classe. */
  perClass?: boolean;
  /** Au refuge : ce conseil peut aussi, ou seulement, s'y montrer. */
  home?: 'also' | 'only';
  /** Trop important pour attendre la fin du conseil en cours. */
  urgent?: boolean;
}

const LONG = 3600;
const worn = (w: World) => Object.values(w.character.equipment).filter(Boolean).length;
const placed = (w: World) => Object.values(w.character.supports).flat().filter(Boolean).length;
const carried = (w: World) => w.character.bag.filter(Boolean).length;
const threatened = (w: World) => w.hazards.some((z) => !z.screened && !z.light && !z.still && !z.pull && !z.blaze && z.t <= z.telegraph && exact.hypot(z.x - w.hero.x, z.y - w.hero.y) < z.radius + 260)
  || w.enemies.some((e) => e.alive && e.state === 'windup' && e.boss?.attack !== 'eternuement' && e.boss?.attack !== 'canicule' && !e.boss?.attack?.startsWith('soleil') && e.boss?.attack !== 'tourbillon' && exact.hypot(e.x - w.hero.x, e.y - w.hero.y) < 420);
const near = (w: World, reach: number) => w.enemies.filter((e) => e.alive && e.state !== 'sleep' && exact.hypot(e.x - w.hero.x, e.y - w.hero.y) < reach);
const inRoom = (w: World, room: number) => { const z = w.zone!, r = z.rooms[room]!; return Math.floor(w.hero.x / z.roomSize) === r.gx && Math.floor(w.hero.y / z.roomSize) === r.gy; };
const awake = (w: World) => near(w, 700).length > 0;
/** Matériaux possédés, comptés d'une façon qui change à chaque recyclage ou transformation. */
const wealth = (w: World) => w.character.materials.epluchure + w.character.materials.seve * 1000 + w.character.materials.noyau * 1e6;
const houses = (w: World) => Object.values(w.character.village.levels).reduce((a, b) => a + b, 0);
const guarded = (w: World) => w.zone?.chests.some((c, i) => !w.openedChests.has(i) && exact.hypot(c.x - w.hero.x, c.y - w.hero.y) < 420) ?? false;

/** Une meute vaque encore à ses affaires, en vue du héros. */
const calmScene = (w: World, kind: SceneKind, reach: number) => w.scenes.some((s) => s.kind === kind && s.state === 'idle' && w.enemies.some((e) => e.alive && e.pack === s.pack && exact.hypot(e.x - w.hero.x, e.y - w.hero.y) < reach && w.zone!.map.clear(e.x, e.y, w.hero.x, w.hero.y)));

/**
 * Conseils, dans l'ordre où ils se présentent. Les quatre premiers se suivent dès l'entrée ; les autres attendent leur moment.
 * Aucun n'arrête le jeu.
 */
export const STEPS: readonly Step[] = [
  { id: 'eternuement', when: (w) => w.hazards.some((z) => z.screened), done: () => false, seconds: 5, urgent: true },
  { id: 'soleil', when: (w) => w.hazards.some((z) => z.still), done: () => false, seconds: 5, urgent: true },
  { id: 'tourbillon', when: (w) => w.hazards.some((z) => z.pull), done: () => false, seconds: 5, urgent: true },
  { id: 'projecteur', when: (w) => w.hazards.some((z) => z.light), done: () => false, seconds: 5, urgent: true },
  { id: 'canicule', when: (w) => w.hazards.some((z) => z.blaze), done: () => false, seconds: 5, urgent: true },
  { id: 'danger', when: threatened, done: (w, m) => m.t > 5 && !threatened(w), seconds: 12, urgent: true },
  { id: 'fiole', when: (w) => !w.hero.dead && w.hero.life < w.stats.life * 0.55 && w.hero.lifeCharges >= w.character.hero.flasks.cost, done: (_, m) => m.drank, seconds: 14, target: 'globe-life', urgent: true },
  { id: 'etat', when: (w) => w.hero.chilled > 0 || w.hero.shocked > 0 || w.hero.poison > 0, done: () => false, seconds: 9, target: 'ills', urgent: true },
  { id: 'rupture', when: (w) => near(w, 700).some((e) => e.elite && e.state === 'broken'), done: () => false, seconds: 6, target: 'foe', urgent: true },
  { id: 'refugeSol', when: (w) => w.hazards.some((z) => z.inner > 0) && w.zone?.boss?.id === 'taupin', done: () => false, seconds: 5, urgent: true },
  { id: 'taupin', when: (w) => w.zone?.boss?.id === 'taupin' && w.enemies.some((e) => e.boss && e.alive), done: () => false, seconds: 13 },
  { id: 'boss', when: (w) => w.zone?.boss?.id === 'rhubarbe' && w.enemies.some((e) => e.boss && e.alive), done: () => false, seconds: 13 },
  { id: 'atchoum', when: (w) => w.zone?.boss?.id === 'atchoum' && w.enemies.some((e) => e.boss && e.alive), done: () => false, seconds: 13 },
  { id: 'odile', when: (w) => w.zone?.boss?.id === 'odile' && w.enemies.some((e) => e.boss && e.alive), done: () => false, seconds: 13 },
  { id: 'bernard', when: (w) => w.zone?.boss?.id === 'bernard' && w.enemies.some((e) => e.boss && e.alive), done: () => false, seconds: 13 },
  { id: 'maurice', when: (w) => w.zone?.boss?.id === 'maurice' && w.enemies.some((e) => e.boss && e.alive), done: () => false, seconds: 13 },
  { id: 'plage', when: (w) => w.zone?.id === 'plage' && !w.zone.boss, done: () => false, seconds: 13 },
  { id: 'chaud', when: (w) => w.hero.heat > 0.75, done: (w) => w.hero.heat < 0.3, seconds: 12, urgent: true },
  { id: 'chateau', when: (w) => near(w, 560).some((e) => e.kind === 'chateau'), done: () => false, seconds: 9 },
  { id: 'barrage', when: (w) => w.scenes.some((s) => s.shut), done: (w) => !w.scenes.some((s) => s.shut), seconds: 11, urgent: true },
  { id: 'embuscade', when: (w) => w.scenes.some((s) => s.kind === 'embuscade' && s.state === 'running'), done: () => false, seconds: 9, urgent: true },
  { id: 'tambour', when: (w) => near(w, 560).some((e) => e.kind === 'tambour'), done: (w) => !w.enemies.some((e) => e.alive && e.kind === 'tambour' && e.state !== 'sleep'), seconds: 10, urgent: true },
  { id: 'totem', when: (w) => near(w, 560).some((e) => e.way?.stack), done: () => false, seconds: 9, urgent: true },
  { id: 'ronde_crabes', when: (w) => near(w, 420).some((e) => e.def.manner?.kind === 'ring' && e.way?.queue), done: () => false, seconds: 9, urgent: true },
  { id: 'vesse', when: (w) => near(w, 420).some((e) => e.def.manner?.kind === 'gas' && !e.elite), done: () => false, seconds: 9 },
  { id: 'congere', when: (w) => near(w, 380).some((e) => e.def.manner?.kind === 'wall' && !e.elite && !e.way?.cracked), done: () => false, seconds: 9 },
  { id: 'statue', when: (w) => near(w, 420).some((e) => e.def.manner?.kind === 'statue' && !e.elite), done: () => false, seconds: 9 },
  { id: 'coquille', when: (w) => near(w, 420).some((e) => e.way?.shell !== undefined), done: () => false, seconds: 8, urgent: true },
  { id: 'bouee', when: (w) => near(w, 420).some((e) => e.def.manner?.kind === 'balloon' && !e.elite), done: () => false, seconds: 9 },
  ...(['claque', 'jets', 'rouleau'] as const).map((kind): Step => ({ id: kind, when: (w) => w.gadgets.some((g) => g.kind === kind && inRoom(w, g.room)), done: () => false, seconds: 9 })),
  { id: 'eau', when: (w) => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => w.zone?.map.isWater(Math.floor((w.hero.x + exact.cos(i * 0.785) * 110) / TILE), Math.floor((w.hero.y + exact.sin(i * 0.785) * 110) / TILE))), done: () => false, seconds: 9 },
  { id: 'nid', when: (w) => near(w, 560).some((e) => e.def.rooted && e.def.attack.kind === 'summon'), done: (w) => !near(w, 900).some((e) => e.def.rooted), seconds: 10, urgent: true },
  { id: 'ronde', when: (w) => calmScene(w, 'ronde', 680), done: () => false, seconds: 9, urgent: true },
  { id: 'chamaillerie', when: (w) => calmScene(w, 'chamaillerie', 600), done: () => false, seconds: 9, urgent: true },
  { id: 'faille', when: (w) => !!w.hideout && !w.hideout.open && !awake(w) && exact.hypot(w.hideout.door.x - w.hero.x, w.hideout.door.y - w.hero.y) < 300, done: (w) => !!w.hideout?.open, seconds: 13 },
  { id: 'carillon', when: (w) => w.riddle?.kind === 'carillon' && w.riddle.state === 'play', done: (w) => w.riddle?.state === 'won', seconds: 14 },
  { id: 'intrus', when: (w) => w.riddle?.kind === 'intrus' && w.riddle.state === 'idle' && !awake(w) && exact.hypot(w.riddle.x - w.hero.x, w.riddle.y - w.hero.y) < 340, done: (w) => w.riddle?.state !== 'idle', seconds: 14 },
  { id: 'bonneteau', when: (w) => w.riddle?.kind === 'bonneteau' && w.riddle.state === 'play', done: (w) => w.riddle?.state === 'won', seconds: 14 },
  ...(['lanternes', 'paires'] as const).map((kind): Step => ({ id: kind, when: (w) => w.riddle?.kind === kind && w.riddle.state === 'idle' && !awake(w) && exact.hypot(w.riddle.x - w.hero.x, w.riddle.y - w.hero.y) < 380, done: (w) => w.riddle?.state === 'won', seconds: 14 })),
  ...(['vitrine', 'pinata'] as const).map((kind): Step => ({ id: kind, when: (w) => w.hideout?.kind === kind && w.hideout.open && !w.hideout.taken, done: (w) => !!w.hideout?.taken, seconds: 13 })),
  { id: 'gouter', when: (w) => w.enemies.some((e) => e.guest), done: (w) => !!w.hideout?.taken || !!w.hideout?.spoiled, seconds: 13 },
  { id: 'neiges', when: (w) => w.zone?.id === 'neiges' && !w.zone.boss, done: () => false, seconds: 11 },
  { id: 'verglas', when: (w) => w.slippery(w.hero.x, w.hero.y), done: () => false, seconds: 8 },
  { id: 'navetDor', when: (w) => w.enemies.some((e) => e.treasure && e.alive && e.state !== 'sleep'), done: (w) => !w.enemies.some((e) => e.treasure && e.alive), seconds: 12, urgent: true },
  { id: 'doree', when: (w) => near(w, 560).some((e) => e.golden), done: () => false, seconds: 9, urgent: true },
  { id: 'elite', when: (w) => near(w, 560).some((e) => e.elite && !e.boss), done: (_, m) => m.broken, seconds: 12, target: 'foe', urgent: true },
  // Une fois l'élite expliquée, chaque pouvoir a son conseil.
  ...(['vif', 'cuirasse', 'explosif', 'givrant', 'orageux', 'toxique'] as const).map((mod): Step => ({ id: `champion_${mod}`, when: (w) => near(w, 460).some((e) => !e.boss && e.elite?.mods.includes(mod)), done: () => false, seconds: 9, urgent: true })),
  { id: 'gele', when: (w) => near(w, 480).some((e) => e.ail.frozen > 0), done: () => false, seconds: 8, urgent: true },
  { id: 'refuge', when: () => true, done: (w, m) => houses(w) > m.built, seconds: 25, home: 'only' },
  { id: 'quete', when: (w) => w.character.village.quests.length === 0, done: (w) => w.character.village.quests.length > 0, seconds: 20, home: 'only' },
  { id: 'depart', when: () => true, done: () => false, seconds: 10, home: 'only' },
  { id: 'marcher', when: () => true, done: (_, m) => m.walked > 260, seconds: LONG },
  { id: 'attaquer', when: () => true, done: (_, m) => m.attacks >= 3, seconds: LONG, target: 'slot0' },
  { id: 'sauter', when: (w) => !awake(w) && [0, 1, 2, 3, 4, 5, 6, 7].some((i) => w.zone?.map.fenceAt(w.hero.x + exact.cos(i * 0.785) * 120, w.hero.y + exact.sin(i * 0.785) * 120)), done: (_, m) => m.jumped, seconds: 14, target: 'slotJump' },
  { id: 'monture', when: (w) => !awake(w) && !w.hero.riding && refusal(w) === null, done: (w) => !!w.hero.riding, seconds: 16, target: 'slotMount', home: 'also' },
  { id: 'roulade', when: () => true, done: (_, m) => m.rolled, seconds: LONG, target: 'slotRoll' },
  { id: 'competence', when: (w) => w.character.loadout[1] !== '', done: (_, m) => m.skill, seconds: 40, target: 'slot1' },
  { id: 'classe', when: () => true, done: () => false, seconds: 11, target: 'furyBar', perClass: true },
  { id: 'mana', when: (w) => w.hero.mana < w.stats.mana * 0.25 && w.hero.manaCharges >= w.character.hero.flasks.cost, done: (_, m) => m.mana, seconds: 12, target: 'globe-mana' },
  { id: 'butin', when: (w) => w.items.length > 0 && !awake(w), done: (w, m) => carried(w) > m.items, seconds: 15 },
  { id: 'equiper', when: (w) => carried(w) > 0 && !awake(w), done: (w, m) => worn(w) > m.worn, seconds: 30, home: 'also' },
  { id: 'talents', when: (w) => w.character.points > 0 && !awake(w), done: (w, m) => w.character.passives.size > m.spent, seconds: 30, target: 'points', home: 'also' },
  { id: 'gemme', when: (w) => w.character.gemToPlace && !awake(w), done: (w, m) => placed(w) > m.gems, seconds: 30, target: 'points', home: 'also' },
  { id: 'boule', when: (w) => !!w.ball && !awake(w) && exact.hypot(w.ball.x - w.hero.x, w.ball.y - w.hero.y) < 420, done: (w) => !w.ball || exact.hypot(w.ball.vx, w.ball.vy) > 60, seconds: 14 },
  { id: 'feu', when: (w) => w.camp?.state === 'open' && !awake(w) && exact.hypot(w.camp.x - w.hero.x, w.camp.y - w.hero.y) < 420, done: (w) => w.camp?.state !== 'open', seconds: 14 },
  { id: 'course', when: (w) => w.race?.state === 'open' && !awake(w) && exact.hypot(w.race.x - w.hero.x, w.race.y - w.hero.y) < 420, done: (w) => w.race?.state !== 'open', seconds: 14 },
  { id: 'glaces', when: (w) => w.cart?.state === 'open' && !awake(w) && exact.hypot(w.cart.x - w.hero.x, w.cart.y - w.hero.y) < 420, done: (w) => w.cart?.state !== 'open', seconds: 14 },
  { id: 'volley', when: (w) => w.match?.state === 'open' && !awake(w) && exact.hypot(w.match.x - w.hero.x, w.match.y - w.hero.y) < 420, done: (w) => w.match?.state !== 'open', seconds: 14 },
  { id: 'detecteur', when: (w) => w.hunt?.state === 'open' && !awake(w) && exact.hypot(w.hunt.x - w.hero.x, w.hunt.y - w.hero.y) < 420, done: (w) => w.hunt?.state !== 'open', seconds: 14 },
  { id: 'autel', when: (w) => w.altar?.state === 'open' && !awake(w) && exact.hypot(w.altar.x - w.hero.x, w.altar.y - w.hero.y) < 420, done: (w) => w.altar?.state !== 'open', seconds: 14 },
  { id: 'coffre', when: guarded, done: () => false, seconds: 9 },
  { id: 'etabli', when: (w) => carried(w) >= 5 && !awake(w), done: (w, m) => wealth(w) !== m.made, seconds: 25, home: 'also' },
  { id: 'voie', when: (w) => !w.character.specialization && w.character.level >= w.character.specializationLevel && !awake(w), done: (w) => !!w.character.specialization, seconds: 30, target: 'points', home: 'also' },
  { id: 'sortie', when: (w) => !!w.zone && !w.zone.boss && w.kills >= 12 && !awake(w), done: (w) => w.exitOpen, seconds: 14 },
];

/** Prise en main : choisit le conseil du moment et retient ceux qui ont servi. */
export class Tutorial {
  current: Step | null = null;
  /** Temps depuis la réussite du conseil affiché, ou null s'il est encore à suivre. */
  success: number | null = null;
  private watch: Watch = this.fresh(null);
  private rest = 0;
  private x = 0;
  private y = 0;
  private attack: unknown = null;
  private charges = 0;
  private manaCharges = 0;

  constructor(readonly seen: Set<string> = new Set(), private readonly onSeen: () => void = () => {}) {}

  private key(s: Step, w: World): string {
    return s.perClass ? `${s.id}.${w.character.hero.id}` : s.id;
  }

  private fresh(w: World | null): Watch {
    return { t: 0, walked: 0, attacks: 0, rolled: false, jumped: false, skill: false, drank: false, mana: false, made: w ? wealth(w) : 0, broken: false, worn: w ? worn(w) : 0, spent: w?.character.passives.size ?? 0, gems: w ? placed(w) : 0, items: w ? carried(w) : 0, built: w ? houses(w) : 0 };
  }

  get finished(): boolean {
    return STEPS.every((s) => (s.perClass ? [...this.seen].some((k) => k.startsWith(`${s.id}.`)) : this.seen.has(s.id)));
  }

  /** Ne plus rien montrer. */
  skip(classes: readonly string[]): void {
    for (const s of STEPS) for (const k of s.perClass ? classes.map((c) => `${s.id}.${c}`) : [s.id]) this.seen.add(k);
    this.current = null;
    this.onSeen();
  }

  restart(): void {
    this.seen.clear();
    this.current = null;
    this.rest = 0;
    this.onSeen();
  }

  step(w: World, dt: number): void {
    const h = w.hero;
    const moved = exact.hypot(h.x - this.x, h.y - this.y);
    this.x = h.x; this.y = h.y;
    const began = h.attack && h.attack !== this.attack ? h.attack : null;
    this.attack = h.attack;
    const drank = h.lifeCharges < this.charges - 0.5;
    this.charges = h.lifeCharges;
    const sipped = h.manaCharges < this.manaCharges - 0.5;
    this.manaCharges = h.manaCharges;
    this.rest -= dt;
    if (this.current && !this.fits(this.current, w)) this.current = null;
    if (this.current) {
      const m = this.watch;
      m.t += dt;
      if (this.success !== null) {
        this.success += dt;
        if (this.success > 0.9) this.close(w);
        return;
      }
      // Un changement de zone téléporte le héros : ce n'est pas marcher.
      if (moved < 60) m.walked += moved;
      if (began?.slot === 0) m.attacks++;
      if (began && began.slot > 0) m.skill = true;
      if (h.roll) m.rolled = true;
      if (h.jump?.over) m.jumped = true;
      if (drank) m.drank = true;
      if (sipped) m.mana = true;
      if (near(w, 700).some((e) => e.state === 'broken')) m.broken = true;
      if (this.current.done(w, m)) { this.success = 0; return; }
      if (m.t > this.current.seconds) { this.close(w); return; }
      const urgent = STEPS.find((s) => s.urgent && this.fits(s, w) && s !== this.current && !this.seen.has(this.key(s, w)) && s.when(w));
      // Le conseil interrompu reviendra ensuite.
      if (urgent && !this.current.urgent) this.open(urgent, w);
      return;
    }
    if (this.rest > 0 || h.dead) return;
    const next = STEPS.find((s) => this.fits(s, w) && !this.seen.has(this.key(s, w)) && s.when(w));
    if (next) this.open(next, w);
  }

  private fits(s: Step, w: World): boolean {
    return w.peaceful ? s.home !== undefined : s.home !== 'only';
  }

  private open(s: Step, w: World): void {
    this.current = s;
    this.success = null;
    this.watch = this.fresh(w);
  }

  private close(w: World): void {
    this.seen.add(this.key(this.current!, w));
    this.current = null;
    this.success = null;
    this.rest = 0.5;
    this.onSeen();
  }
}
