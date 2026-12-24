import { describe, expect, it } from 'vitest';
import { challengeOf, Run } from '../src/core/challenge';
import { Rng } from '../src/core/rng';
import { judge, LONGEST, pack, unpack } from '../src/core/tape';
import { IDLE } from '../src/core/types';
import { DATA } from '../src/data';
import { cleanName, goodName } from '../src/game/ladder';

/** Un joueur maladroit : il fonce, frappe un peu et finit par mourir. */
function doomed(week: number): Run {
  const run = new Run(DATA, challengeOf(DATA, week)), rng = new Rng(week);
  for (let i = 0; i < 40000 && !run.over; i++) {
    if (run.state === 'passage') run.next();
    const h = run.world.hero, foe = run.world.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] ?? run.world.zone!.exit;
    run.world.zone!.map.flowTo(foe.x, foe.y);
    const to = run.world.zone!.map.next(h.x, h.y) ?? foe;
    run.step({ ...IDLE, moveX: Math.sign(Math.round(to.x - h.x)) * rng.next(), moveY: -0 + Math.sign(Math.round(to.y - h.y)) * rng.next(), aimX: foe.x, aimY: foe.y, slots: [false, rng.next() < 0.01], attack: rng.next() < 0.1 });
    run.world.events.length = 0;
  }
  return run;
}

describe('partie envoyée au classement', () => {
  const run = doomed(2973), bytes = pack(run.tape);
  it('se range en octets et se relit sans perte', () => {
    expect(run.over).toBe(true);
    expect(unpack(bytes)).toEqual(run.tape);
  });
  it('redonne le même score une fois rejouée', () => {
    const again = judge(DATA, 2973, bytes)!;
    expect([again.state, again.score, again.time]).toEqual([run.state, run.score, run.time]);
  });
  it('refuse une partie coupée, prolongée, abîmée ou trop longue', () => {
    expect(judge(DATA, 2973, pack(run.tape.slice(0, -5)))).toBeNull();
    expect(judge(DATA, 2973, pack([...run.tape, IDLE]))).toBeNull();
    expect(unpack(bytes.subarray(1))).toBeNull();
    expect(unpack(new Uint8Array(0))).toBeNull();
    expect(unpack(new Uint8Array((LONGEST + 1) * 8))).toBeNull();
    expect(unpack(new Uint8Array(8).fill(101))).toBeNull();
  });
  it('ne laisse pas passer le temps entre les salles et l’antre', () => {
    const r = new Run(DATA, challengeOf(DATA, 2973));
    r.state = 'passage';
    const before = r.time;
    for (let i = 0; i < 5; i++) r.step(IDLE);
    expect([r.time, r.tape.length]).toEqual([before, 0]);
  });
  it('accepte les pseudos simples et refuse le reste', () => {
    expect(['Nayko', 'Élodie 2', 'x_X-7'].map((n) => goodName(cleanName(n)))).toEqual([true, true, true]);
    expect(['ab', 'a'.repeat(17), '<b>x</b>', 'a\u202eb c', '   ', '-abc'].map((n) => goodName(cleanName(n)))).toEqual(Array(6).fill(false));
    expect(cleanName('  Le   Dragon ')).toBe('Le Dragon');
  });
});
