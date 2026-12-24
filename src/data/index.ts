import { z } from 'zod';
import affixesJson from './affixes.json';
import basesJson from './bases.json';
import bossesJson from './bosses.json';
import craftingJson from './crafting.json';
import elitesJson from './elites.json';
import eventsJson from './events.json';
import heroesJson from './heroes.json';
import monstersJson from './monsters.json';
import musicJson from './music.json';
import passivesJson from './passives.json';
import routeJson from './route.json';
import roomsJson from './rooms.json';
import gadgetsJson from './gadgets.json';
import jumpJson from './jump.json';
import mountsJson from './mounts.json';
import cosmeticsJson from './cosmetics.json';
import secretsJson from './secrets.json';
import scenesJson from './scenes.json';
import setsJson from './sets.json';
import skillsJson from './skills.json';
import specializationsJson from './specializations.json';
import supportsJson from './supports.json';
import uniquesJson from './uniques.json';
import powersJson from './powers.json';
import questsJson from './quests.json';
import villageJson from './village.json';
import zonesJson from './zones.json';
import {
  affixesSchema, scoreSchema, basesSchema, bossSchema, craftingSchema, elitesSchema, eventsSchema, FAIRNESS, fairnessViolations, gadgetsSchema, heroSchema, jumpSchema, monsterSchema, mountsSchema, cosmeticsSchema, passivesSchema, powersSchema, questsSchema, roomsSchema, routeSchema, scenesSchema, secretsSchema, setsSchema, skillsSchema, specializationsSchema, supportSchema, uniquesSchema, villageSchema, zoneSchema,
} from './schemas';

function load() {
  const heroes = z.record(z.string(), heroSchema).parse(heroesJson);
  /** Classe par défaut. Ailleurs, lire celle du personnage. */
  const hero = heroes.briselame!;
  const skills = skillsSchema.parse(skillsJson);
  const monsters = z.record(z.string(), monsterSchema).parse(monstersJson);
  const elites = elitesSchema.parse(elitesJson);
  const gadgets = gadgetsSchema.parse(gadgetsJson);
  const jump = jumpSchema.parse(jumpJson);
  const mounts = mountsSchema.parse(mountsJson);
  const cosmetics = cosmeticsSchema.parse(cosmeticsJson);
  const secrets = secretsSchema.parse(secretsJson);
  const scenes = scenesSchema.parse(scenesJson);
  for (const id of [scenes.tambour.monster, ...Object.values(scenes.kinds.nid.monsters)]) if (!monsters[id]?.rooted) throw new Error(`Situation sans monstre planté : ${id}`);
  const rooms = roomsSchema.parse(roomsJson);
  const zones = z.record(z.string(), zoneSchema).parse(zonesJson);
  const bases = basesSchema.parse(basesJson);
  const affixes = affixesSchema.parse(affixesJson);
  const crafting = craftingSchema.parse(craftingJson);
  const bosses = z.record(z.string(), bossSchema).parse(bossesJson);
  const passives = passivesSchema.parse(passivesJson);
  const supports = z.record(z.string(), supportSchema).parse(supportsJson);
  const uniques = uniquesSchema.parse(uniquesJson);
  const sets = setsSchema.parse(setsJson);
  const specializations = specializationsSchema.parse(specializationsJson);
  const village = villageSchema.parse(villageJson);
  const quests = questsSchema.parse(questsJson);
  for (const q of [...Object.values(quests.folk).flat(), ...quests.favours]) {
    if (q.goal === 'kill' && !monsters[q.what ?? '']) throw new Error(`Quête sans monstre : ${q.what}`);
    if (q.goal === 'boss' && q.what && !bosses[q.what]) throw new Error(`Quête sans boss : ${q.what}`);
    if (q.region && !zones[q.region]) throw new Error(`Quête sans région : ${q.region}`);
  }
  for (const [who, region] of Object.entries(quests.visitors)) if (!quests.folk[who] || !quests.favours.some((f) => f.region === region)) throw new Error(`Visiteur sans quête ou sans service : ${who}`);

  // Marge large : élites et zones de haut niveau comprises, tout coup doit rester annoncé.
  const bursts = Object.fromEntries(Object.entries(monsters).flatMap(([id, m]) => (m.bursts ? [[`${id} (éclat)`, { attack: m.bursts }]] : [])));
  const explosions = Object.fromEntries(Object.entries(elites.modifiers).flatMap(([id, m]) => [
    ...(m.explosion ? [[id, { attack: m.explosion }]] : []),
...(m.act && m.act.kind !== 'plates' ? [[`${id} (manœuvre)`, { attack: { kind: 'slam' as const, type: m.element ?? 'physical' as const, triggerRange: 1, offset: 0, recover: 1, cooldown: 0, radius: 1, telegraph: m.act.telegraph, damage: m.act.damage } }]] : []),
  ]));
  const seconds = Object.fromEntries(Object.entries(monsters).flatMap(([id, m]) => (m.second ? [[`${id} (seconde attaque)`, { attack: m.second.attack }]] : [])));
  const manners = Object.fromEntries(Object.entries(monsters).flatMap(([id, m]) => {
    if (m.manner && 'attack' in m.manner) return [[`${id} (manège)`, { attack: m.manner.attack }]];
    return m.manner?.kind === 'shed' ? [[`${id} (allégé)`, { attack: { ...m.attack, telegraph: m.attack.telegraph * m.manner.quick } }]] : [];
  }));
  // La classe la plus fragile sert de référence.
  const powers = powersSchema.parse(powersJson);
  /** Tout ce que le héros peut être : les quatre styles, et l'aventurier sans pouvoir. */
  const forms: typeof heroes = { ...heroes, [powers.hero.id]: powers.hero };
  const errors = fairnessViolations({ ...monsters, ...seconds, ...manners, ...bursts, ...explosions }, Math.min(...Object.values(heroes).map((h) => h.life)), 3);
  for (const h of Object.values(heroes)) {
    for (const id of h.skills) if (!skills[id]) errors.push(`Compétence inconnue : ${id}`);
    for (const id of h.loadout) if (!h.skills.includes(id)) errors.push(`${h.id} : ${id} n'est pas de sa classe`);
  }
  for (const id of powers.hero.skills) if (!skills[id]) errors.push(`Compétence inconnue : ${id}`);
  if (!heroes[powers.kin]) errors.push(`Classe inconnue : ${powers.kin}`);
  for (const m of powers.majors) {
    if (!bosses[m.boss]) errors.push(`Pouvoir d'un boss inconnu : ${m.boss}`);
    if ('style' in m) { for (const id of m.gift) if (!heroes[m.style]?.skills.includes(id)) errors.push(`${m.style} n'apprend pas ${id}`); }
    else if (!skills[m.skill]) errors.push(`Compétence inconnue : ${m.skill}`);
  }
  for (const [id, x] of [...Object.entries(bases), ...Object.entries(uniques), ...Object.entries(specializations)]) if (x.class && !heroes[x.class]) errors.push(`${id} : classe inconnue ${x.class}`);
  for (const [id, u] of Object.entries(uniques)) if (!bases[u.base]) errors.push(`${id} : modèle inconnu ${u.base}`);
  for (const [id, set] of Object.entries(sets)) {
    const slots = Object.values(set.pieces).map((p) => bases[p.base]?.slot);
    if (slots.length !== 4 || slots.includes(undefined) || slots.some((s) => slots.filter((x) => x === s).length > (s === 'anneau' ? 2 : 1))) errors.push(`${id} : une panoplie a quatre pièces qui se portent ensemble`);
  }
  // L'établi monte d'un palier à l'autre : ils doivent se suivre sans se chevaucher.
  for (const [id, a] of Object.entries(affixes)) a.tiers.forEach((t, i) => { const p = a.tiers[i - 1]; if (p && (t.min <= p.max || t.level <= p.level)) errors.push(`${id} : paliers en désordre`); });
  for (const [id, boss] of Object.entries(bosses)) {
    for (const [name, a] of Object.entries(boss.attacks)) {
      if (a.kind === 'summon') { for (const k of a.monsters) if (!monsters[k]) errors.push(`${id} appelle un monstre inconnu : ${k}`); }
      else if (a.telegraph < FAIRNESS.minTelegraph) errors.push(`${id}, ${name} : coup de boss annoncé trop tard`);
      else if (a.kind === 'crown' && a.gap < FAIRNESS.minTelegraph) errors.push(`${id}, ${name} : second temps annoncé trop tard`);
      else if (a.kind === 'spotlight' && a.every < FAIRNESS.minTelegraph) errors.push(`${id}, ${name} : morsures trop rapprochées`);
      else if (a.kind === 'burrow' && a.rise < FAIRNESS.minTelegraph) errors.push(`${id}, ${name} : sortie de terre annoncée trop tard`);
    }
    for (const p of boss.phases) for (const a of p.pattern) if (!boss.attacks[a]) errors.push(`${id} : attaque inconnue ${a}`);
  }
  for (const zone of Object.values(zones)) {
    for (const id of [...zone.guards, ...zone.packs.flatMap((p) => p.monsters)]) if (!monsters[id]) errors.push(`Monstre inconnu : ${id}`);
  }
  const route = routeSchema.parse(routeJson);
  for (const s of [...route.start, ...route.loop]) if (!zones[s.zone] || !bosses[s.boss]) errors.push(`Étape inconnue : ${s.zone}, ${s.boss}`);
  for (const [id, x] of [...Object.entries(uniques), ...Object.entries(sets)]) if ((x.from && !zones[x.from]) || ('boss' in x && x.boss && !bosses[x.boss])) errors.push(`${id} vient d'un lieu inconnu`);
  for (const [id, m] of Object.entries(monsters)) if (m.splits && (!monsters[m.splits.kind] || monsters[m.splits.kind]!.splits)) errors.push(`${id} se défait mal`);
  for (const [id, m] of Object.entries(monsters)) if (m.attack.kind === 'summon' && (!monsters[m.attack.monster] || monsters[m.attack.monster]!.attack.kind === 'summon')) errors.push(`${id} fait naître un monstre impossible`);
  for (const [id, { from }] of Object.entries(mounts.list)) {
    if (!from.quest && !from.boss && !from.chest && !from.elite) errors.push(`${id} : monture introuvable en jeu`);
    if ((from.boss && !bosses[from.boss]) || (from.quest && !quests.folk[from.quest]?.[(from.step ?? 0) - 1])) errors.push(`${id} : monture promise par personne`);
  }
  if (!Object.values(cosmetics.outfits).some((o) => o.from.start)) errors.push('Aucune tenue de départ');
  for (const [id, { from }] of [...Object.entries(cosmetics.outfits), ...Object.entries(cosmetics.weapons)]) {
    if (!from.start && !from.quest && !from.boss && !from.chest && !from.elite && !from.enemy) errors.push(`${id} : cosmétique introuvable en jeu`);
    if ((from.boss && (!bosses[from.boss] || !from.chance)) || (from.quest && !quests.folk[from.quest]?.[(from.step ?? 0) - 1])) errors.push(`${id} : cosmétique promis par personne`);
    if (cosmetics.outfits[id] && cosmetics.weapons[id]) errors.push(`${id} : deux cosmétiques du même nom`);
  }
  for (const [id, a] of Object.entries(cosmetics.weapons)) if (!heroes[a.type]) errors.push(`${id} : type d'arme inconnu`);
  const events = eventsSchema.parse(eventsJson);
  if (!monsters[secrets.riddles.paires.guard]) errors.push(`Monstre inconnu : ${secrets.riddles.paires.guard}`);
  for (const { region } of [secrets.riddles.bonneteau, secrets.riddles.lanternes, secrets.riddles.paires]) if (!zones[region]) errors.push(`Énigme d'une région inconnue : ${region}`);
  for (const id of Object.keys(events.regions)) if (!zones[id]) errors.push(`Événements d'une région inconnue : ${id}`);
  for (const id of [...events.winter.camp.kinds, ...events.summer.cart.kinds, events.summer.hunt.guard]) if (!monsters[id]) errors.push(`Monstre inconnu : ${id}`);
  if (errors.length > 0) throw new Error(errors.join('\n'));
  return { hero, heroes, forms, powers, skills, monsters, elites, rooms, gadgets, jump, mounts, cosmetics, secrets, scenes, zones, bases, affixes, uniques, bosses, passives, supports, sets, specializations, crafting, village, quests, route, events };
}

export const DATA = load();
/** Partitions, une par thème. */
export const MUSIC = z.record(z.string(), scoreSchema).parse(musicJson);
export type GameData = typeof DATA;
