import { parseSave, type Save } from '../core/save';

const KEY = 'unskilled.sauvegarde';
const LAST = 'unskilled.classe';
/** Le Briselame garde la clé d'origine : les parties déjà commencées se retrouvent telles quelles. */
const keyOf = (cls: string) => (cls === 'briselame' ? KEY : `${KEY}.${cls}`);

/** Sauvegarde automatique dans le navigateur, et copie dans un fichier. */
export class Saves {
  /** Vrai si le navigateur refuse d'écrire : navigation privée, espace plein. */
  blocked = false;

  constructor(private readonly store: Pick<Storage, 'getItem' | 'setItem'> | null) {
    this.blocked = store === null;
  }

  /** Dernière classe jouée. */
  get last(): string | null {
    try {
      return this.store?.getItem(LAST) ?? null;
    } catch {
      return null;
    }
  }

  set last(cls: string) {
    try {
      this.store?.setItem(LAST, cls);
    } catch {
      this.blocked = true;
    }
  }

  load(cls: string): Save | null {
    try {
      const text = this.store?.getItem(keyOf(cls));
      const save = text ? parseSave(text) : null;
      return save?.character.class === cls ? save : null;
    } catch {
      this.blocked = true;
      return null;
    }
  }

  write(save: Save): void {
    try {
      this.store?.setItem(keyOf(save.character.class), JSON.stringify(save));
    } catch {
      this.blocked = true;
    }
  }

  export(save: Save): void {
    const url = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `unskilled-${save.character.class}-niveau-${save.character.level}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Demande un fichier. `done` reçoit null si son contenu n'est pas une sauvegarde. */
  import(done: (save: Save | null) => void): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) void file.text().then((t) => done(parseSave(t)), () => done(null));
    });
    input.click();
  }
}
