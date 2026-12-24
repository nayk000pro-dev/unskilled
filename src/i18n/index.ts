import fr from './fr.json';

export const T = fr;

/** Textes d'origine, écrits pour la Fureur du Briselame. */
const SOURCE = structuredClone(fr);
/** « Fureur » est féminin, « Élan » masculin et élidé : les tournures passent avant le mot seul. */
const ELAN: readonly (readonly [RegExp, string])[] = [
  [/toute la Fureur : plus il y en a/g, "tout l'Élan : plus il y en a"], [/toute la Fureur/g, "tout l'Élan"], [/moitié elle te/g, 'moitié il te'],
  [/de Fureur gagnée/g, "d'Élan gagné"], [/de la Fureur dépensée/g, "de l'Élan dépensé"], [/Fureur dépensée/g, 'Élan dépensé'], [/de la Fureur/g, "de l'Élan"], [/de Fureur/g, "d'Élan"], [/la Fureur/g, "l'Élan"], [/La Fureur/g, "L'Élan"], [/Fureur/g, 'Élan'],
];

/** « Encre » est féminin et élidé. */
const ENCRE: typeof ELAN = [[/la Fureur/g, "l'Encre"], [/La Fureur/g, "L'Encre"], [/de Fureur/g, "d'Encre"], [/Fureur/g, 'Encre']];
/** « Effroi » se comporte comme « Élan ». */
const EFFROI: typeof ELAN = ELAN.map(([from, to]) => [from, to.replace('Élan', 'Effroi')] as const);
const WORDS: Record<string, typeof ELAN> = { tisse_vent: ELAN, encriere: ENCRE, faucheuse: EFFROI };

function rewrite(target: Record<string, unknown>, source: Record<string, unknown>, change: (s: string) => string): void {
  for (const [k, v] of Object.entries(source)) {
    if (typeof v === 'string') target[k] = change(v);
    else if (v && typeof v === 'object') rewrite(target[k] as Record<string, unknown>, v as Record<string, unknown>, change);
  }
}

/** Nomme la ressource comme la classe jouée : Fureur, Élan pour la Tisse-Vent, Encre pour l'Encrière, Effroi pour la Faucheuse. */
export function speakAs(cls: string): void {
  const change = (s: string) => (WORDS[cls] ?? []).reduce((t, [from, to]) => t.replace(from, to), s);
  T.fury = change(SOURCE.fury);
  for (const part of ['denied', 'stats', 'supports'] as const) rewrite(T[part], SOURCE[part], change);
  rewrite(T.skills, SOURCE.skills, change);
  rewrite(T.items.uniques, SOURCE.items.uniques, change);
  rewrite(T.passives.keystones, SOURCE.passives.keystones, change);
}

/** Nom et texte d'une compétence, avec les mots de son propre style. */
export const skillWords = (id: string, style: string | null): [string, string] => (SOURCE.skills.list[id as keyof typeof SOURCE.skills.list] as [string, string]).map((s) => (WORDS[style ?? ''] ?? []).reduce((t, [from, to]) => t.replace(from, to), s)) as [string, string];

/** `{n}` prend une valeur, `{n|mort|morts}` choisit le singulier ou le pluriel. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (_, k: string, one: string, many: string) => (Math.abs(Number(values[k])) < 2 ? one : many)).replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? k));
}

export const bossText = (id: string) => T.bosses[id as keyof typeof T.bosses];
