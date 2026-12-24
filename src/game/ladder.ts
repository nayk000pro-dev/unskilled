import { type Run, RULES } from '../core/challenge';
import { pack } from '../core/tape';

const KEY = 'unskilled.joueur';
declare const __EMPREINTE__: string;
export const NAME = { min: 3, max: 16, shape: /^[\p{L}\p{N}](?:[\p{L}\p{N} _-]*[\p{L}\p{N}])?$/u };
export const cleanName = (raw: string): string => raw.normalize('NFC').trim().replace(/\s+/g, ' ');
export const goodName = (name: string): boolean => [...name].length >= NAME.min && [...name].length <= NAME.max && NAME.shape.test(name);

export interface Row { rank: number; name: string; score: number; seconds: number; won: boolean; me?: boolean }
export interface Board { top: Row[]; total: number; me: Row | null }
/** Raisons d'un refus. `net` : serveur injoignable. */
export type Refusal = 'name' | 'taken' | 'week' | 'old' | 'refused' | 'busy' | 'net';
export type Reply<T> = { ok: true; value: T } | { ok: false; why: Refusal };
const REFUSALS: readonly string[] = ['name', 'taken', 'week', 'old', 'refused', 'busy'];

async function squeeze(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const packed = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let text = '';
  for (let i = 0; i < packed.length; i += 8192) text += String.fromCharCode(...packed.subarray(i, i + 8192));
  return btoa(text);
}

/** Classement en ligne. Le joueur est reconnu par une clé tirée au hasard, gardée dans son navigateur et jamais montrée. */
export class Ladder {
  name = '';
  private key = '';
  /** Numéro public, donné par le serveur : il sert seulement à retrouver sa ligne. */
  private id = '';

  constructor(private readonly store: { getItem(key: string): string | null; setItem(key: string, value: string): void } | null, private readonly url: string) {
    try {
      const s = JSON.parse(store?.getItem(KEY) ?? 'null') as { name?: unknown; key?: unknown; id?: unknown } | null;
      if (typeof s?.key === 'string' && /^[0-9a-f]{32}$/.test(s.key)) {
        this.key = s.key;
        if (typeof s.name === 'string' && goodName(s.name)) this.name = s.name;
        if (typeof s.id === 'string') this.id = s.id;
      }
    } catch { /* Illisible : un nouveau joueur. */ }
  }

  get open(): boolean {
    return this.url !== '';
  }

  private keep(): void {
    try { this.store?.setItem(KEY, JSON.stringify({ name: this.name, key: this.key, id: this.id })); } catch { /* Navigation privée. */ }
  }

  private async ask<T>(path: string, body?: object): Promise<Reply<T>> {
    try {
      // Sans type de contenu particulier, le navigateur n'envoie pas de demande préalable.
      const r = await fetch(this.url + path, { ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000) });
      const data = await r.json() as T & { why?: string };
      if (r.ok) return { ok: true, value: data };
      return { ok: false, why: REFUSALS.includes(data.why ?? '') ? data.why as Refusal : 'net' };
    } catch { return { ok: false, why: 'net' }; }
  }

  board(week: number): Promise<Reply<Board>> {
    return this.ask(`/classement?semaine=${week}&regles=${RULES}&moi=${this.id}`);
  }

  /** Envoie une partie finie. Le serveur la rejoue et compte lui-même les points. */
  async send(run: Run, name = this.name): Promise<Reply<Board>> {
    if (!this.key) this.key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const r = await this.ask<Board & { id: string }>('/score', { week: run.challenge.week, rules: RULES, print: __EMPREINTE__, name, key: this.key, score: run.score.total, tape: await squeeze(pack(run.tape)) });
    if (r.ok) { this.name = name; this.id = r.value.id; this.keep(); }
    return r;
  }

  async rename(name: string): Promise<Reply<object>> {
    const r = await this.ask<object>('/nom', { name, key: this.key });
    if (r.ok) { this.name = name; this.keep(); }
    return r;
  }
}
