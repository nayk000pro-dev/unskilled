/**
 * Touches désignées par position physique (KeyboardEvent.code) : ZQSD et WASD
 * fonctionnent sans réglage. Les boutons de souris s'écrivent Mouse0, Mouse1, Mouse2...
 */
export const DEFAULTS = {
  up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD',
  attack: 'Mouse0', skill2: 'Mouse2', skill3: 'KeyQ', skill4: 'KeyE', skill5: 'KeyR', skill6: 'KeyF',
  roll: 'Space', jump: 'KeyV', mount: 'KeyG', lifeFlask: 'Digit1', manaFlask: 'Digit2', inventory: 'KeyI', skills: 'KeyK', passives: 'KeyP', powers: 'KeyO', mounts: 'KeyH', craft: 'KeyC', map: 'Tab',
};
export type Action = keyof typeof DEFAULTS;
export const SKILL_ACTIONS = ['attack', 'skill2', 'skill3', 'skill4', 'skill5', 'skill6'] as const satisfies readonly Action[];
export const ACTIONS = Object.keys(DEFAULTS) as Action[];

/** Touches du jeu ou du navigateur, impossibles à attribuer. */
const RESERVED = new Set(['', 'Unidentified', 'Escape', 'Enter', 'NumpadEnter', 'F1', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu']);
const STORAGE_KEY = 'unskilled.touches';
const VERSION = 1;

const NAMES: Record<string, string> = {
  Mouse0: 'Clic G', Mouse1: 'Clic molette', Mouse2: 'Clic D', Space: 'Espace', Tab: 'Tab',
  ShiftLeft: 'Maj G', ShiftRight: 'Maj D', ControlLeft: 'Ctrl G', ControlRight: 'Ctrl D', AltLeft: 'Alt', AltRight: 'Alt Gr',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: 'Retour', CapsLock: 'Verr. Maj',
};

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export class Bindings {
  private codes: Record<Action, string>;
  /** Lettres réellement gravées sur le clavier, quand on les connaît. */
  private readonly letters = new Map<string, string>();
  private readonly listeners: (() => void)[] = [];

  constructor(private readonly store: Store | null = null) {
    this.codes = this.load() ?? { ...DEFAULTS };
  }

  get(action: Action): string {
    return this.codes[action];
  }

  uses(code: string): boolean {
    return ACTIONS.some((a) => this.codes[a] === code);
  }

  /** Attribue une touche. Si elle servait déjà, les deux actions échangent leurs touches. */
  assign(action: Action, code: string): boolean {
    if (RESERVED.has(code)) return false;
    const other = ACTIONS.find((a) => a !== action && this.codes[a] === code);
    if (other) this.codes[other] = this.codes[action];
    this.codes[action] = code;
    this.save();
    return true;
  }

  reset(): void {
    this.codes = { ...DEFAULTS };
    this.save();
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  /** Retient la lettre produite par une touche, pour afficher Z et non W sur un clavier AZERTY. */
  learn(code: string, key: string): void {
    if (/^(Digit|Numpad)/.test(code) || key.length !== 1 || key === ' ') return;
    const letter = key.toUpperCase();
    if (this.letters.get(code) === letter) return;
    this.letters.set(code, letter);
    this.notify();
  }

  label(action: Action): string {
    const code = this.codes[action];
    const known = NAMES[code] ?? this.letters.get(code);
    if (known) return known;
    if (code.startsWith('Mouse')) return `Souris ${Number(code.slice(5)) + 1}`;
    if (code.startsWith('Numpad')) return `Pavé ${code.slice(6)}`;
    return code.replace(/^(Digit|Key)/, '');
  }

  moveLabel(): string {
    const move = ['up', 'left', 'down', 'right'] as const;
    // Disposition encore inconnue : on cite les deux.
    if (move.every((a) => this.codes[a] === DEFAULTS[a] && !this.letters.has(this.codes[a]))) return 'ZQSD / WASD';
    const labels = move.map((a) => this.label(a));
    return labels.join(labels.every((l) => l.length === 1) ? '' : ' ');
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private save(): void {
    try {
      this.store?.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, codes: this.codes }));
    } catch { /* Stockage plein ou interdit : le réglage vaut pour la partie en cours. */ }
    this.notify();
  }

  private load(): Record<Action, string> | null {
    try {
      const saved = JSON.parse(this.store?.getItem(STORAGE_KEY) ?? 'null');
      if (saved?.version !== VERSION) return null;
      const taken = new Set(Object.values(saved.codes));
      const spare = Object.values(DEFAULTS).filter((c) => !taken.has(c));
      // Une action apparue depuis la sauvegarde prend sa touche par défaut, ou une autre restée libre.
      const codes = ACTIONS.map((a) => {
        if (a in saved.codes) return saved.codes[a];
        const i = spare.indexOf(DEFAULTS[a]);
        return i >= 0 ? spare.splice(i, 1)[0] : null;
      }).map((c) => c ?? spare.shift());
      const valid = codes.every((c) => typeof c === 'string' && !RESERVED.has(c)) && new Set(codes).size === codes.length;
      return valid ? (Object.fromEntries(ACTIONS.map((a, i) => [a, codes[i]])) as Record<Action, string>) : null;
    } catch {
      return null;
    }
  }
}

/** Certains navigateurs interdisent le stockage local, au point de lever une erreur à la lecture. */
export function browserStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Demande la disposition du clavier au navigateur (Chrome et Edge). Ailleurs, on l'apprend à l'usage. */
export async function detectLayout(bindings: Bindings): Promise<void> {
  const keyboard = (navigator as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard;
  try {
    const map = await keyboard?.getLayoutMap?.();
    map?.forEach((key, code) => bindings.learn(code, key));
  } catch { /* Information facultative. */ }
}
