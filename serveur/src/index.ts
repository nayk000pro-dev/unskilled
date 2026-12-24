/** Serveur du classement (Cloudflare). Il rejoue chaque partie reçue avec les règles du jeu et compte lui-même les points. */
import { DurableObject } from 'cloudflare:workers';
import { RULES, weekOf } from '../../src/core/challenge';
import { judge, LONGEST } from '../../src/core/tape';
import { DATA } from '../../src/data';
import { cleanName, goodName, type Refusal, type Row } from '../../src/game/ladder';

declare const __EMPREINTE__: string;
interface Env { CLASSEMENT: DurableObjectNamespace<Classement>; ADMIN?: string }

const HEADERS = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
const reply = (data: object, status = 200) => Response.json(data, { status, headers: HEADERS });
const no = (why: Refusal, status = 400) => reply({ why }, status);

/** Lignes montrées, taille d'un envoi, essais par minute, semaines gardées, délai après le lundi pour finir une partie commencée avant. */
const TOP = 100, HEAVIEST = 1_000_000, PACE = 12, KEPT = 12, GRACE = 3_600_000;

export default {
  fetch(request: Request, env: Env): Promise<Response> | Response {
    if (request.method === 'OPTIONS') return new Response(null, { headers: { ...HEADERS, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type' } });
    if (Number(request.headers.get('content-length') ?? 0) > HEAVIEST) return no('refused', 413);
    return env.CLASSEMENT.get(env.CLASSEMENT.idFromName('unskilled')).fetch(request);
  },
};

interface Entry { player: string; name: string; score: number; seconds: number; won: number; at: number }

async function unzip(text: string): Promise<Uint8Array | null> {
  try {
    const raw = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      // Un petit envoi peut cacher des gigaoctets de zéros.
      if (size > LONGEST * 8) { await reader.cancel(); return null; }
      parts.push(value);
    }
    const all = new Uint8Array(size);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    return all;
  } catch { return null; }
}

const fold = (name: string) => name.toLowerCase();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
/** Numéro public d'un joueur : la clé elle-même n'est jamais gardée. */
const idOf = async (key: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
const before = (a: Entry, b: Entry) => b.score - a.score || a.at - b.at;

export class Classement extends DurableObject<Env> {
  private readonly sql: SqlStorage;
  /** Classements déjà lus, triés : consulter ne relit pas la base. */
  private readonly boards = new Map<string, Entry[]>();
  /** Essais récents par adresse, en mémoire seulement : aucune adresse n'est enregistrée. */
  private pace = new Map<string, number>();
  private minute = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, fold TEXT NOT NULL UNIQUE, banned INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS scores (week INTEGER, rules INTEGER, player TEXT, score INTEGER NOT NULL, seconds INTEGER NOT NULL, won INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, rules, player)) WITHOUT ROWID;`);
  }

  override async fetch(request: Request): Promise<Response> {
    const { pathname, searchParams: q } = new URL(request.url);
    try {
      if (request.method === 'GET' && pathname === '/classement') return this.show(Number(q.get('semaine')), Number(q.get('regles')), q.get('moi') ?? '');
      if (request.method !== 'POST') return reply({}, 404);
      if (this.hurried(request.headers.get('cf-connecting-ip') ?? '')) return no('busy', 429);
      const text = await request.text();
      if (text.length > HEAVIEST) return no('refused', 413);
      const body = JSON.parse(text) as Record<string, unknown>;
      if (body === null || typeof body !== 'object') return no('refused');
      if (pathname === '/score') return await this.score(body);
      if (pathname === '/nom') return await this.rename(body);
      if (pathname === '/retirer') return this.remove(body);
      return reply({}, 404);
    } catch (e) {
      if (e instanceof SyntaxError) return no('refused');
      console.error(e);
      return reply({}, 500);
    }
  }

  private hurried(ip: string): boolean {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== this.minute) { this.minute = now; this.pace.clear(); }
    const n = (this.pace.get(ip) ?? 0) + 1;
    this.pace.set(ip, n);
    return n > PACE;
  }

  private board(week: number, rules: number): Entry[] {
    const key = `${week} ${rules}`, known = this.boards.get(key);
    if (known) return known;
    const list = this.sql.exec('SELECT player, name, score, seconds, won, at FROM scores JOIN players ON id = player WHERE week = ? AND rules = ?', week, rules).toArray() as unknown as Entry[];
    this.boards.set(key, list.sort(before));
    return list;
  }

  private view(week: number, rules: number, id: string) {
    const list = this.board(week, rules), row = (e: Entry, i: number): Row => ({ rank: i + 1, name: e.name, score: e.score, seconds: e.seconds, won: e.won === 1, ...(e.player === id ? { me: true } : {}) });
    const mine = id ? list.findIndex((e) => e.player === id) : -1;
    return { top: list.slice(0, TOP).map(row), total: list.length, me: mine < 0 ? null : row(list[mine]!, mine) };
  }

  private show(week: number, rules: number, id: string): Response {
    const now = weekOf(Date.now());
    // Seules les semaines gardées et les règles connues sont lues : rien d'autre n'entre en mémoire.
    if (!Number.isInteger(week) || week > now || week < now - KEPT || !Number.isInteger(rules) || rules < 1 || rules > RULES) return reply({ top: [], total: 0, me: null });
    return reply(this.view(week, rules, id));
  }

  /** Le nom est-il libre, ou déjà à ce joueur ? */
  private free(name: string, id: string): boolean {
    const owner = this.sql.exec('SELECT id FROM players WHERE fold = ?', fold(name)).toArray()[0];
    return !owner || owner['id'] === id;
  }

  private banned(id: string): boolean {
    return this.sql.exec('SELECT banned FROM players WHERE id = ?', id).toArray()[0]?.['banned'] === 1;
  }

  private async score(b: Record<string, unknown>): Promise<Response> {
    const { week, rules, key, tape } = b, claim = b['score'], now = Date.now();
    if (typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key) || typeof tape !== 'string' || typeof b['name'] !== 'string' || typeof week !== 'number' || typeof claim !== 'number') return no('refused');
    if (rules !== RULES) return no('old', 409);
    if (week !== weekOf(now) && week !== weekOf(now - GRACE)) return no('week', 409);
    const name = cleanName(b['name']);
    if (!goodName(name)) return no('name');
    const id = await idOf(key);
    if (this.banned(id)) return no('refused', 403);
    if (!this.free(name, id)) return no('taken', 409);
    const old = this.board(week, RULES).find((e) => e.player === id);
    if (!old || claim > old.score) {
      const bytes = await unzip(tape), run = bytes && judge(DATA, week, bytes);
      if (!run || run.score.total !== claim) return no(b['print'] === __EMPREINTE__ ? 'refused' : 'old', 409);
      // La lecture de l'envoi a pu laisser passer un autre joueur.
      if (!this.free(name, id)) return no('taken', 409);
      this.ctx.storage.transactionSync(() => {
        this.call(id, name);
        this.sql.exec('INSERT OR REPLACE INTO scores (week, rules, player, score, seconds, won, at) VALUES (?, ?, ?, ?, ?, ?, ?)', week, RULES, id, run.score.total, Math.round(run.time), run.state === 'won' ? 1 : 0, now);
        // Les vieilles semaines partent, et les noms qui n'ont plus de score redeviennent libres.
        if (!old) {
          this.sql.exec('DELETE FROM scores WHERE week < ?', week - KEPT);
          this.sql.exec('DELETE FROM players WHERE banned = 0 AND id NOT IN (SELECT player FROM scores)');
        }
      });
      this.boards.clear();
    }
    return reply({ id, ...this.view(week, RULES, id) });
  }

  private call(id: string, name: string): void {
    this.sql.exec('INSERT INTO players (id, name, fold) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, fold = excluded.fold', id, name, fold(name));
  }

  private async rename(b: Record<string, unknown>): Promise<Response> {
    if (typeof b['key'] !== 'string' || typeof b['name'] !== 'string') return no('refused');
    const id = await idOf(b['key']), name = cleanName(b['name']);
    if (!goodName(name)) return no('name');
    if (this.banned(id) || !this.sql.exec('SELECT 1 FROM players WHERE id = ?', id).toArray().length) return no('refused', 403);
    if (!this.free(name, id)) return no('taken', 409);
    this.call(id, name);
    this.boards.clear();
    return reply({});
  }

  /** Pour Nayko : retire un joueur du classement, scores compris, et refuse ses prochains envois. */
  private remove(b: Record<string, unknown>): Response {
    if (!this.env.ADMIN || b['admin'] !== this.env.ADMIN || typeof b['name'] !== 'string') return reply({}, 404);
    const who = this.sql.exec('SELECT id FROM players WHERE fold = ?', fold(cleanName(b['name']))).toArray()[0];
    if (!who) return reply({ removed: 0 });
    this.sql.exec('DELETE FROM scores WHERE player = ?', who['id']!);
    this.sql.exec("UPDATE players SET banned = 1, name = '', fold = ? WHERE id = ?", `\u0000${String(who['id'])}`, who['id']!);
    this.boards.clear();
    return reply({ removed: 1 });
  }
}
