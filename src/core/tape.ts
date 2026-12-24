/** Partie envoyée au classement : les commandes, rangées en octets, puis rejouées par le serveur. */
import type { GameData } from '../data';
import { challengeOf, Run } from './challenge';
import type { Commands } from './types';

/** Vingt minutes de jeu : au-delà, une tentative n'est plus acceptée. */
export const LONGEST = 20 * 60 * 60;
const FLAGS = ['attack', 'roll', 'jump', 'mount', 'lifeFlask', 'manaFlask'] as const, SLOTS = 5, WIDTH = 8;

/** Une colonne par commande, et l'écart au pas précédent : presque que des zéros, qui se compressent bien. */
export function pack(tape: readonly Commands[]): Uint8Array<ArrayBuffer> {
  const n = tape.length, out = new Uint8Array(n * WIDTH);
  let last = [0, 0, 0, 0, 0];
  tape.forEach((c, i) => {
    let bits = 0;
    FLAGS.forEach((f, b) => { if (c[f]) bits |= 1 << b; });
    for (let s = 0; s < SLOTS; s++) if (c.slots[s]) bits |= 1 << (FLAGS.length + s);
    const now = [Math.round(c.moveX * 100), Math.round(c.moveY * 100), c.aimX, c.aimY, bits], gap = now.map((v, k) => v - last[k]!);
    [gap[0]!, gap[1]!, gap[2]!, gap[2]! >> 8, gap[3]!, gap[3]! >> 8, gap[4]!, gap[4]! >> 8].forEach((v, k) => { out[k * n + i] = v & 255; });
    last = now;
  });
  return out;
}

/** Nul si ces octets ne sont pas une partie. */
export function unpack(bytes: Uint8Array): Commands[] | null {
  const n = bytes.length / WIDTH, tape: Commands[] = [];
  if (!Number.isInteger(n) || n < 1 || n > LONGEST) return null;
  const at = (k: number, i: number) => bytes[k * n + i]!, small = (v: number) => (v << 24) >> 24, wide = (v: number) => (v << 16) >> 16;
  let x = 0, y = 0, aimX = 0, aimY = 0, bits = 0;
  for (let i = 0; i < n; i++) {
    x = small(x + at(0, i));
    y = small(y + at(1, i));
    aimX = wide(aimX + at(2, i) + (at(3, i) << 8));
    aimY = wide(aimY + at(4, i) + (at(5, i) << 8));
    bits = (bits + at(6, i) + (at(7, i) << 8)) & 0xffff;
    if (Math.abs(x) > 100 || Math.abs(y) > 100 || bits >> (FLAGS.length + SLOTS)) return null;
    const on = (b: number) => (bits & (1 << b)) !== 0;
    tape.push({ moveX: x / 100, moveY: y / 100, aimX, aimY, attack: on(0), roll: on(1), jump: on(2), mount: on(3), lifeFlask: on(4), manaFlask: on(5), slots: Array.from({ length: SLOTS }, (_, s) => on(FLAGS.length + s)) });
  }
  return tape;
}

/** Rejoue une partie reçue. Nul si elle est illisible, inachevée, ou continue après sa fin. */
export function judge(data: GameData, week: number, bytes: Uint8Array): Run | null {
  const tape = unpack(bytes);
  if (!tape) return null;
  const run = new Run(data, challengeOf(data, week));
  for (const cmd of tape) {
    if (run.over) return null;
    if (run.state === 'passage') run.next();
    run.step(cmd);
    run.world.events.length = 0;
  }
  return run.over ? run : null;
}
