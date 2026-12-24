/**
 * Défi de la semaine : même carte, mêmes monstres, même boss et même héros prêté pour tout le monde.
 * Tout découle du numéro de la semaine et des touches du joueur : une partie se rejoue à l'identique, ce qui permettra de vérifier un score.
 */
import type { GameData } from '../data';
import type { StatId } from '../data/schemas';
import { Character, EQUIP_SLOTS, generateItem } from './items';
import { Rng } from './rng';
import type { Commands } from './types';
import { World } from './world';
import { generateLair, generateZone } from './zone';

/** À augmenter dès qu'un changement d'équilibrage rend les anciens scores incomparables. */
export const RULES = 1;
export const TRIAL = {
  level: 8,
  /** Points par ennemi, par élite, et pour le boss (au prorata de la vie retirée s'il tient bon). */
  kill: 100, elite: 400, boss: 3000,
  /** Une roulade qui traverse un coup. Le nombre compté est limité : tourner autour d'un monstre ne paie pas. */
  dodge: 50, dodges: 30,
  /** Réserve de temps, en points, et ce que coûte une seconde. Seule une victoire la donne. */
  time: 6000, second: 20,
};

const DAY = 86_400_000;
/** Numéro de la semaine, du lundi au dimanche, à l'heure universelle : le même pour tous les joueurs. Le 1er janvier 1970 était un jeudi. */
export const weekOf = (now: number): number => Math.floor((now / DAY + 3) / 7);
/** Lundi où commence cette semaine. */
export const mondayOf = (week: number): number => (week * 7 - 3) * DAY;

export interface Challenge { week: number; seed: number; style: string; zone: string; boss: string; level: number }

export function challengeOf(data: GameData, week: number): Challenge {
  const styles = Object.keys(data.heroes), route = data.route.start, turn = Math.floor(week / 12) % 2;
  const { zone, boss } = route[week % route.length]!;
  // Quatre styles, six boss : ce décalage fait passer chaque style devant chaque boss en vingt-quatre semaines.
  return { week, seed: Math.floor(new Rng(week ^ 0xdef1).next() * 0x7fffffff), style: styles[(week + turn) % styles.length]!, zone, boss, level: TRIAL.level };
}

/** Intérêt d'une statistique pour un héros prêté : un choix sage, le même pour tous. */
const WORTH: Partial<Record<StatId, number>> = {
  life: 1, lifeRegen: 8, lifeOnKill: 5, mana: 0.2, manaRegen: 3, armour: 0.5, fireResist: 25, coldResist: 25, lightningResist: 25, poisonResist: 25, allResist: 100,
  addedDamage: 7, increasedDamage: 80, attackSpeed: 100, critChance: 80, critMultiplier: 20, furyGain: 20, area: 40, cooldown: 40, moveSpeed: 60,
};

/** Héros prêté : niveau, équipement, talents et voie déjà choisis. Rien ne vient de la partie du joueur. */
export function lend(data: GameData, c: Challenge): Character {
  const hero = new Character(data, c.style), rng = new Rng(c.seed ^ 0x10a0);
  hero.level = c.level;
  for (const slot of EQUIP_SLOTS) {
    const type = slot.replace(/\d$/, '');
    let item = generateItem(data, rng, c.level, slot === 'arme' ? 'rare' : 'magic', c.style);
    while (item.type !== type) item = generateItem(data, rng, c.level, slot === 'arme' ? 'rare' : 'magic', c.style);
    hero.equipment[slot] = item;
  }
  const worth = (id: string) => hero.tree.get(id)!.mods.reduce((a, m) => a + m.value * (WORTH[m.stat] ?? 0), 0);
  // Un talent voisin plus fort attire vers lui.
  const score = (id: string) => worth(id) + Math.max(0, ...hero.tree.get(id)!.links.filter((l) => !hero.passives.has(l)).map(worth)) / 2;
  while (hero.points > 0) {
    const best = [...hero.tree.values()].filter((n) => n.kind !== 'keystone' && hero.canTake(n.id)).sort((a, b) => score(b.id) - score(a.id))[0];
    if (!best || !hero.take(best.id)) break;
  }
  if (hero.level >= hero.specializationLevel) hero.specialize(rng.pick(hero.paths));
  hero.refresh();
  return hero;
}

/** Commandes arrondies : ce qui est joué est exactement ce qui sera rejoué. */
export function tidy(c: Commands): Commands {
  // « + 0 » change −0 en 0 : une fois rangés en octets, ils ne se distinguent plus.
  const cent = (v: number) => Math.round(Math.max(-1, Math.min(1, v || 0)) * 100) / 100 + 0, spot = (v: number) => Math.round(Math.max(-32000, Math.min(32000, v || 0))) + 0;
  return { ...c, moveX: cent(c.moveX), moveY: cent(c.moveY), aimX: spot(c.aimX), aimY: spot(c.aimY), slots: Array.from({ length: 5 }, (_, i) => c.slots[i] === true) };
}

export interface Score { kills: number; elites: number; boss: number; dodges: number; time: number; total: number }
export type RunState = 'zone' | 'passage' | 'lair' | 'won' | 'lost';

/** Une tentative : trois salles, puis le boss. La première mort l'arrête. */
export class Run {
  readonly character: Character;
  world: World;
  state: RunState = 'zone';
  kills = 0;
  elites = 0;
  /** Pas joués, dans l'ordre. */
  readonly tape: Commands[] = [];
  private seconds = 0;
  private dodged = 0;
  /** Score arrêté à la fin : un poison ou une créature peut encore blesser le boss après la mort du héros. */
  private final: Score | null = null;
  /** Ennemis présents au départ, élites à vrai : les renforts et les petits ne rapportent rien. */
  private readonly foes = new Map<number, boolean>();

  constructor(private readonly data: GameData, readonly challenge: Challenge) {
    this.character = lend(data, challenge);
    const { zone, seed, level } = challenge;
    this.world = this.enter(generateZone(data, zone, seed, level, false, true));
  }

  private enter(zone: World['zone'] & object): World {
    const { seed, level } = this.challenge, w = new World(this.data, seed, { zone, level, character: this.character, trial: true });
    this.foes.clear();
    for (const e of w.enemies) if (!e.boss) this.foes.set(e.id, e.elite !== null);
    return w;
  }

  get over(): boolean {
    return this.state === 'won' || this.state === 'lost';
  }

  /** Temps de combat, pauses exclues. */
  get time(): number {
    return this.seconds + (this.over ? 0 : this.world.time);
  }

  get dodges(): number {
    return this.dodged + (this.over ? 0 : this.world.dodges);
  }

  /** Un pas de jeu. Les événements restent dans le monde pour l'affichage. */
  step(cmd: Commands): void {
    const w = this.world;
    // Entre les salles et l'antre, le temps ne passe pas : ces pas ne seraient pas rejoués.
    if (this.state === 'passage') return;
    if (this.over) { w.step(cmd); return; }
    const played = tidy(cmd), from = w.events.length;
    this.tape.push(played);
    w.step(played);
    for (const e of w.events.slice(from)) {
      if (e.type === 'kill' && this.foes.has(e.id)) { if (this.foes.get(e.id)) this.elites++; else this.kills++; this.foes.delete(e.id); }
      else if (e.type === 'exit') this.state = 'passage';
      else if (e.type === 'bossDown') this.end('won');
      else if (e.type === 'death' && !this.over) this.end('lost');
    }
  }

  private end(state: 'won' | 'lost'): void {
    this.seconds += this.world.time;
    this.dodged += this.world.dodges;
    this.state = state;
    this.final = this.count();
    if (state === 'won') this.world.invincible = true;
  }

  /** Des trois salles à l'antre du boss, vie et fioles pleines. */
  next(): void {
    if (this.state !== 'passage') return;
    this.seconds += this.world.time;
    this.dodged += this.world.dodges;
    const { zone, seed, level, boss } = this.challenge;
    this.world = this.enter(generateLair(this.data, zone, seed, level, boss));
    this.state = 'lair';
  }

  get score(): Score {
    return this.final ?? this.count();
  }

  private count(): Score {
    const foe = this.world.boss, share = this.state === 'won' ? 1 : foe ? 1 - Math.max(0, foe.life) / foe.def.life : 0;
    const s = {
      kills: this.kills * TRIAL.kill, elites: this.elites * TRIAL.elite, boss: Math.round(TRIAL.boss * Math.max(0, share)),
      dodges: Math.min(TRIAL.dodges, this.dodges) * TRIAL.dodge, time: this.state === 'won' ? Math.max(0, TRIAL.time - Math.floor(this.time * TRIAL.second)) : 0,
    };
    return { ...s, total: s.kills + s.elites + s.boss + s.dodges + s.time };
  }
}

/** Refait une tentative à partir de ses commandes. */
export function replay(data: GameData, c: Challenge, tape: readonly Commands[]): Run {
  const run = new Run(data, c);
  for (const cmd of tape) {
    if (run.state === 'passage') run.next();
    run.step(cmd);
    run.world.events.length = 0;
  }
  return run;
}
