/** Lecture d'une partition : des noms de notes et d'accords vers des fréquences, sans rien jouer. */
import type { Score } from '../data/schemas';

/** Durées en doubles croches. Une mesure en compte 16. */
export const BAR = 16;
export interface Note { at: number; length: number; midi: number }
export interface Bar { chords: number[][]; melody: Note[] }

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midi(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Note inconnue : ${name}`);
  return NAMES[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

export const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/** Accord de trois sons, dont la basse est rangée entre mi 2 et ré dièse 3. */
export function chord(name: string): number[] {
  const m = /^([A-G][#b]?)(m?)$/.exec(name);
  if (!m) throw new Error(`Accord inconnu : ${name}`);
  let root = midi(`${m[1]}2`);
  if (root < 40) root += 12;
  return [root, root + (m[2] ? 3 : 4), root + 7];
}

export function readBar(chords: string, melody: string): Bar {
  let at = 0;
  const notes: Note[] = [];
  for (const token of melody.split(' ')) {
    const [name, count] = token.split(':');
    const length = Number(count);
    if (name !== '-') notes.push({ at, length, midi: midi(name!) });
    at += length;
  }
  if (at !== BAR) throw new Error(`Mesure de ${at} doubles croches au lieu de ${BAR} : ${melody}`);
  return { chords: chords.split(' ').map(chord), melody: notes };
}

/** Déroule toutes les mesures d'un morceau, dans l'ordre où elles se jouent. */
export function unroll(score: Score): Bar[] {
  return score.form.flatMap((id) => {
    const part = score.parts[id];
    if (!part) throw new Error(`Partie inconnue : ${id}`);
    return part.chords.map((c, i) => readBar(c, part.melody[i] ?? '-:16'));
  });
}
