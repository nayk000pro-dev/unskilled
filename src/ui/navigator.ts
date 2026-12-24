/** Déplacement au clavier et à la manette dans un écran fait de boutons : le curseur est l'élément qui a le focus. */
const PICK = 'button:not(:disabled), input:not(:disabled), select:not(:disabled)';
const last = new WeakMap<HTMLElement, number>();

const listed = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(PICK)].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden');

function current(root: HTMLElement, all: HTMLElement[]): HTMLElement | null {
  const a = document.activeElement as HTMLElement | null;
  if (a && all.includes(a)) return a;
  const i = last.get(root);
  return i === undefined ? null : all[Math.min(i, all.length - 1)] ?? null;
}

export function point(root: HTMLElement, e: HTMLElement | null | undefined): void {
  if (!e) return;
  last.set(root, listed(root).indexOf(e));
  if (document.activeElement !== e) e.focus({ preventScroll: true });
  e.scrollIntoView({ block: 'nearest' });
}

/** Remet le curseur où il était, ou sur le premier choix. */
export function restore(root: HTMLElement): void {
  const all = listed(root);
  point(root, current(root, all) ?? all[0]);
}

/** Va vers l'élément le plus proche dans une direction. En bout de liste, repart de l'autre côté. Vrai si quelque chose a bougé. */
export function move(root: HTMLElement, dx: number, dy: number): boolean {
  const all = listed(root), from = current(root, all);
  if (!from || document.activeElement !== from) { point(root, from ?? all[0]); return all.length > 0; }
  if (dx && adjust(from, dx)) return true;
  const centre = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width / 2, h: r.height / 2 }; };
  const a = centre(from);
  let best: HTMLElement | null = null, far: HTMLElement | null = null, score = Infinity, reach = 0;
  for (const e of all) {
    if (e === from) continue;
    const b = centre(e), along = (b.x - a.x) * dx + (b.y - a.y) * dy;
    // Écart de travers, nul quand les deux éléments se font face.
    const side = dx ? Math.max(0, Math.abs(b.y - a.y) - a.h - b.h + 4) : Math.max(0, Math.abs(b.x - a.x) - a.w - b.w + 4), drift = dx ? Math.abs(b.y - a.y) : Math.abs(b.x - a.x);
    if (along > 4) { const s = along + side * 4 + drift * 0.3; if (s < score && (!dx || side === 0)) { score = s; best = e; } }
    else if (dy && along < -4 && -along - side * 4 > reach) { reach = -along - side * 4; far = e; }
  }
  const to = best ?? far;
  if (!to) return false;
  point(root, to);
  return true;
}

/** Règle un curseur ou une liste. Faux si l'élément n'a rien à régler. */
function adjust(e: HTMLElement, by: number): boolean {
  if (e instanceof HTMLInputElement && e.type === 'range') {
    e.value = String(Number(e.value) + Number(e.step || 1) * by);
    e.dispatchEvent(new Event('input', { bubbles: true }));
    e.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  if (e instanceof HTMLSelectElement) {
    const i = Math.max(0, Math.min(e.options.length - 1, e.selectedIndex + by));
    if (i !== e.selectedIndex) { e.selectedIndex = i; e.dispatchEvent(new Event('change', { bubbles: true })); }
    return true;
  }
  return false;
}

/** Active l'élément sous le curseur. Un écran redessiné par ce choix garde son curseur à la même place. */
export function act(root: HTMLElement): void {
  const all = listed(root), e = current(root, all);
  if (!e || document.activeElement !== e) { point(root, e ?? all[0]); return; }
  last.set(root, all.indexOf(e));
  if (e instanceof HTMLSelectElement || (e instanceof HTMLInputElement && e.type === 'range')) return;
  e.click();
  if (root.getClientRects().length > 0 && !root.contains(document.activeElement)) restore(root);
}
