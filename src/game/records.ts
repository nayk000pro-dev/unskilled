import { RULES } from '../core/challenge';

const KEY = 'unskilled.defi';
/** Semaines gardées. */
const KEPT = 30;
export interface Best { score: number; seconds: number; won: boolean; tries: number }

/** Records personnels du défi, à part des parties. */
export class Records {
  readonly weeks: Record<string, Best> = {};

  constructor(private readonly store: Pick<Storage, 'getItem' | 'setItem'> | null) {
    try {
      const saved = JSON.parse(store?.getItem(KEY) ?? 'null') as { rules?: number; weeks?: Record<string, Best> } | null;
      if (saved?.rules !== RULES || typeof saved.weeks !== 'object') return;
      for (const [week, b] of Object.entries(saved.weeks ?? {})) if ([b?.score, b?.seconds, b?.tries].every(Number.isFinite)) this.weeks[week] = { score: b.score, seconds: b.seconds, won: b.won === true, tries: b.tries };
    } catch { /* Records illisibles : on repart de zéro. */ }
  }

  of(week: number): Best | null {
    return this.weeks[week] ?? null;
  }

  /** Semaines passées, la plus récente d'abord. */
  before(week: number): [number, Best][] {
    return Object.entries(this.weeks).map(([w, b]): [number, Best] => [Number(w), b]).filter(([w]) => w < week).sort((a, b) => b[0] - a[0]);
  }

  /** Compte la tentative. Vrai si elle bat le record de la semaine. */
  add(week: number, r: Omit<Best, 'tries'>): boolean {
    const old = this.of(week), better = !old || r.score > old.score;
    this.weeks[week] = { ...(better ? r : old), tries: (old?.tries ?? 0) + 1 };
    for (const [w] of this.before(Infinity).slice(KEPT)) delete this.weeks[w];
    try { this.store?.setItem(KEY, JSON.stringify({ rules: RULES, weeks: this.weeks })); } catch { /* Navigation privée : le record vit le temps de la visite. */ }
    return better;
  }
}
