/** Boutons d'une manette standard, traduits en touches de menu. */
const BUTTONS: readonly (readonly [number, string])[] = [[0, 'Enter'], [9, 'Enter'], [1, 'Escape'], [12, 'ArrowUp'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [15, 'ArrowRight']];
const DEAD = 0.55, FIRST = 380, NEXT = 120;

/** Ce qui est tenu en ce moment : boutons, croix et stick gauche. */
export function held(pads: readonly (Pick<Gamepad, 'buttons' | 'axes' | 'connected'> | null)[]): Set<string> {
  const codes = new Set<string>();
  for (const p of pads) {
    if (!p?.connected) continue;
    for (const [i, code] of BUTTONS) if (p.buttons[i]?.pressed) codes.add(code);
    const [x = 0, y = 0] = p.axes;
    // Un stick penché en biais ne compte que pour son plus grand côté.
    if (Math.max(Math.abs(x), Math.abs(y)) > DEAD) codes.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : y > 0 ? 'ArrowDown' : 'ArrowUp');
  }
  return codes;
}

/** Répète une direction tenue, comme un clavier. Un bouton, lui, ne part qu'une fois. */
export class Repeater {
  private readonly next = new Map<string, number>();

  step(codes: ReadonlySet<string>, now: number): string[] {
    for (const c of [...this.next.keys()]) if (!codes.has(c)) this.next.delete(c);
    const out: string[] = [];
    for (const c of codes) {
      const at = this.next.get(c);
      if (at !== undefined && now < at) continue;
      if (at === undefined || c.startsWith('Arrow')) out.push(c);
      this.next.set(c, now + (at === undefined ? FIRST : NEXT));
    }
    return out;
  }
}

/** Lit la manette tant qu'une est branchée. */
export function watchPads(send: (code: string) => void): void {
  const keys = new Repeater();
  let on = false;
  const loop = (now: number): void => {
    const pads = navigator.getGamepads?.() ?? [];
    on = pads.some((p) => p?.connected);
    if (!on) return;
    requestAnimationFrame(loop);
    for (const code of keys.step(document.hasFocus() ? held(pads) : new Set(), now)) send(code);
  };
  const start = (): void => { if (!on) { on = true; requestAnimationFrame(loop); } };
  addEventListener('gamepadconnected', start);
  if ((navigator.getGamepads?.() ?? []).some((p) => p?.connected)) start();
}
