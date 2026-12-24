import { z } from 'zod';
import type { GameData } from '../data';
import { ITEM_TYPES, MATERIALS, MINORS, STATS } from '../data/schemas';
import { BAG_SIZE, type Build, type Character, EQUIP_SLOTS, type Item, RARITIES, type Rarity, setOf } from './items';
import { BUILDINGS, NEWS, type News, TOP } from './village';
import { connected } from './passives';
import { catchUp } from './mounts';
import { merge, packed, reclaim } from './wardrobe';

export const SAVE_VERSION = 1;

/** Progression hors du personnage. */
export interface Progress { stage: number; filter: Rarity }

const mod = { stat: z.enum(STATS), value: z.number() };
const count = z.number().int().min(0);
const itemSchema = z.object({
  base: z.string(), type: z.enum(ITEM_TYPES), rarity: z.enum(RARITIES as [Rarity, ...Rarity[]]), level: z.number().int().positive(),
  implicit: z.object(mod), affixes: z.array(z.object({ id: z.string(), ...mod })), nameSeed: count, unique: z.string().optional(), piece: z.string().optional(),
  crafted: z.boolean().optional(), rerolls: count.optional(), locked: z.boolean().optional(),
});
const buildSchema = z.object({ loadout: z.array(z.string()), passives: z.array(z.string()), specialization: z.string().nullable(), hands: z.object({ arme: itemSchema.optional(), second: itemSchema.optional() }) });
const saveSchema = z.object({
  version: z.literal(SAVE_VERSION),
  stage: count, filter: z.enum(RARITIES as [Rarity, ...Rarity[]]),
  character: z.object({
    class: z.string(), level: z.number().int().positive(), xp: z.number().min(0), seeds: count,
    passives: z.array(z.string()), gems: z.record(z.string(), count), supports: z.record(z.string(), z.array(z.string().nullable())),
    loadout: z.array(z.string()), found: z.array(z.string()),
    /** Absent des sauvegardes d'avant le recyclage au ramassage. */
    recycle: count.max(2).optional(),
    /** Absente des sauvegardes d'avant la renommée. */
    renown: count.optional(),
    bag: z.array(itemSchema.nullable()), equipment: z.partialRecord(z.enum(EQUIP_SLOTS), itemSchema),
    /** Absente des sauvegardes d'avant les spécialisations. */
    specialization: z.string().nullable().optional(),
    /** Seulement pour l'aventurier : style porté et pouvoirs appris. */
    adventure: z.object({
      style: z.string(), styles: z.array(z.string()), skills: z.array(z.string()), minors: z.array(z.string()), sparks: z.number().min(0), aim: z.string().nullable(), builds: z.record(z.string(), buildSchema),
    }).optional(),
    /** Absentes des sauvegardes d'avant les montures. */
    mounts: z.array(z.string()).optional(), mount: z.string().nullable().optional(),
    /** Absente des sauvegardes d'avant les cosmétiques. */
    wardrobe: z.object({ owned: z.array(z.string()), outfit: z.string(), weapons: z.record(z.string(), z.string()) }).optional(),
    /** Absents des sauvegardes d'avant l'établi. */
    materials: z.partialRecord(z.enum(MATERIALS), count).optional(),
    /** Absent des sauvegardes d'avant le refuge. */
    village: z.object({
      levels: z.object({ forge: count, jardin: count, tour: count }), best: count, brews: z.array(z.string()), risk: z.boolean(),
      stock: z.array(itemSchema.nullable()), stocked: z.object({ best: z.number().int(), level: count }), here: z.boolean(),
      /** Absents des sauvegardes d'avant les quêtes. */
      quests: z.array(z.object({ who: z.string(), n: count, favour: count.optional() })).optional(), told: z.record(z.string(), count).optional(),
      favoured: z.record(z.string(), z.number().int()).optional(), visits: count.optional(), news: z.enum(NEWS as [News, ...News[]]).optional(),
    }).optional(),
  }),
});
export type Save = z.infer<typeof saveSchema>;

export function toSave(c: Character, progress: Progress): Save {
  const a = c.adventure;
  return {
    version: SAVE_VERSION, ...progress,
    character: {
      class: c.cls, ...(a ? { adventure: { style: c.hero.id, styles: a.styles, skills: [...a.skills], minors: [...a.minors], sparks: a.sparks, aim: a.aim, builds: a.builds } } : {}), level: c.level, xp: c.xp, renown: c.renown, seeds: c.seeds, passives: [...c.passives], gems: c.gems, supports: c.supports,
      loadout: c.loadout, found: [...c.found], recycle: c.recycle, bag: c.bag, equipment: c.equipment, specialization: c.specialization, materials: c.materials, village: c.village, mounts: [...c.mounts], mount: c.mount, wardrobe: packed(c.wardrobe),
    },
  };
}

/** Lit une sauvegarde. Renvoie null si le texte n'en est pas une. */
export function parseSave(text: string): Save | null {
  try {
    const result = saveSchema.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/**
 * Remplit un personnage neuf, de la même classe que la sauvegarde. Ce que les données du jeu ne connaissent plus est écarté,
 * pour qu'une vieille sauvegarde reste lisible après une mise à jour.
 */
export function applySave(save: Save, c: Character, data: GameData): Progress {
  const s = save.character;
  const known = (i: Item | null | undefined): i is Item => !!i && data.bases[i.base]?.slot === i.type
    && (i.rarity !== 'unique' || (i.unique !== undefined && data.uniques[i.unique] !== undefined))
    && (i.rarity !== 'set' || (i.piece !== undefined && setOf(data, i.piece) !== null))
    && (i.rarity === 'unique' || i.rarity === 'set' || i.affixes.every((a) => data.affixes[a.id] !== undefined));
  const item = (i: z.infer<typeof itemSchema> | null | undefined) => i as Item | null | undefined;
  const hands = (h: Partial<Record<'arme' | 'second', unknown>>, style: string): Build['hands'] => Object.fromEntries((['arme', 'second'] as const).flatMap((slot) => { const it = h[slot] as Item | undefined; return known(it) && it.type === slot && data.bases[it.base]!.class === style ? [[slot, it]] : []; }));
  if (c.adventure && s.adventure) {
    const a = c.adventure, from = s.adventure, everything = new Set([...Object.values(data.heroes).flatMap((h) => h.skills), ...data.powers.majors.flatMap((m) => ('skill' in m ? [m.skill] : []))]);
    a.styles = [...new Set(from.styles)].filter((id) => data.heroes[id]);
    a.skills = new Set(from.skills.filter((id) => everything.has(id)));
    // Les premières compétences d'un style sont toujours là, même si les données ont changé.
    for (const m of data.powers.majors) if ('style' in m && a.styles.includes(m.style)) for (const id of m.gift) a.skills.add(id);
    a.minors = new Set(MINORS.filter((id) => from.minors.includes(id)));
    a.sparks = from.sparks;
    a.aim = from.aim;
    c.hero = data.heroes[a.styles.includes(from.style) ? from.style : '']  ?? (a.styles[0] ? data.heroes[a.styles[0]]! : data.powers.hero);
    a.builds = {};
    for (const id of a.styles) if (id !== c.hero.id) {
      const b = from.builds[id], usable = (q: string) => q === '' || (a.skills.has(q) && (data.heroes[id]!.skills.includes(q) || c.styleOf(q) === null));
      const start = data.powers.majors.flatMap((m) => ('style' in m && m.style === id ? m.gift : []));
      a.builds[id] = {
        loadout: b && b.loadout.length === c.loadout.length && b.loadout[0] !== '' && b.loadout.every(usable) ? b.loadout : c.loadout.map((_, i) => start[i] ?? ''),
        passives: b && b.passives.length <= s.level - 1 && b.passives.every((p) => c.tree.has(p)) && connected(c.tree, `depart-${id}`, new Set(b.passives)) ? b.passives : [],
        specialization: b?.specialization && data.specializations[b.specialization]?.class === id ? b.specialization : null, hands: b ? hands(b.hands, id) : {},
      };
    }
    const mine = data.powers.majors.flatMap((m) => ('style' in m && m.style === c.hero.id ? m.gift : []));
    if (mine.length > 0) c.loadout.splice(0, c.loadout.length, ...c.loadout.map((_, i) => mine[i] ?? ''));
  }
  c.level = Math.min(s.level, c.hero.progress.maxLevel);
  c.renown = c.maxed ? s.renown ?? 0 : 0;
  c.xp = Math.min(s.xp, c.xpNext - 1);
  c.seeds = s.seeds;
  for (const m of MATERIALS) c.materials[m] = s.materials?.[m] ?? 0;
  for (let i = 0; i < BAG_SIZE; i++) { const it = item(s.bag[i]); c.bag[i] = known(it) ? it : null; }
  for (const slot of EQUIP_SLOTS) {
    const it = item(s.equipment[slot]);
    if (known(it) && it.type === slot.replace(/\d$/, '')) c.equipment[slot] = it;
    else delete c.equipment[slot];
  }
  c.fresh.clear();
  c.recycle = s.recycle ?? 0;
  c.found.clear();
  for (const id of s.found) if (data.uniques[id] || setOf(data, id)) c.found.add(id);
  c.specialization = s.specialization && c.paths.includes(s.specialization) && c.level >= c.specializationLevel ? s.specialization : null;
  // Un arbre incohérent est rendu en entier, sans frais.
  const taken = new Set(s.passives.filter((id) => c.tree.has(id) && c.tree.get(id)!.kind !== 'start'));
  c.passives.clear();
  if (taken.size === s.passives.length && taken.size <= c.level - 1 && connected(c.tree, c.start, taken)) for (const id of taken) c.passives.add(id);
  for (const id in c.gems) delete c.gems[id];
  for (const [id, n] of Object.entries(s.gems)) if (data.supports[id] && n > 0) c.gems[id] = n;
  for (const id in c.supports) c.supports[id]!.fill(null);
  for (const [skill, gems] of Object.entries(s.supports)) gems.forEach((g, i) => { if (g && data.supports[g] && c.supports[skill]) c.socket(skill, i, g); });
  const placed = s.loadout.filter((id) => id !== '');
  if (s.loadout.length === c.loadout.length && s.loadout[0] !== '' && (c.adventure || placed.length === s.loadout.length) && new Set(placed).size === placed.length && placed.every((id) => c.known.includes(id))) c.loadout.splice(0, c.loadout.length, ...s.loadout);
  const v = s.village, home = c.village;
  for (const b of BUILDINGS) home.levels[b] = Math.min(TOP, v?.levels[b] ?? 0);
  home.best = v?.best ?? save.stage;
  home.brews = (v?.brews ?? []).filter((id) => data.village.brews[id]);
  home.risk = v?.risk ?? false;
  home.stock = (v?.stock ?? []).map((i) => { const it = item(i); return known(it) ? it : null; });
  home.stocked = v?.stocked ?? { best: -1, level: 0 };
  home.here = v?.here ?? false;
  const tales = data.quests.folk;
  home.told = {};
  for (const [who, n] of Object.entries(v?.told ?? {})) if (tales[who]) home.told[who] = Math.min(n, tales[who].length);
  home.favoured = Object.fromEntries(Object.entries(v?.favoured ?? {}).filter(([who]) => tales[who]));
  home.quests = (v?.quests ?? []).filter((q) => tales[q.who] && (q.favour === undefined ? (home.told[q.who] ?? 0) < tales[q.who]!.length : data.quests.favours[q.favour] !== undefined));
  home.visits = v?.visits ?? 0;
  home.news = v?.news ?? 'none';
  c.mounts.clear();
  for (const id of s.mounts ?? []) if (data.mounts.list[id]) c.mounts.add(id);
  c.mount = s.mount && c.mounts.has(s.mount) ? s.mount : [...c.mounts][0] ?? null;
  catchUp(data, c);
  if (s.wardrobe) merge(data, c.wardrobe, s.wardrobe, false);
  reclaim(data, c);
  c.refresh();
  return { stage: save.stage, filter: save.filter };
}
