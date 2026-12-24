// Empreinte des règles : la même dans le jeu et dans le serveur du classement s'ils viennent de la même version.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

const here = new URL('./', import.meta.url);
export function empreinte() {
  const hash = createHash('sha256');
  for (const dir of ['src/core', 'src/data']) for (const f of readdirSync(new URL(dir, here), { recursive: true }).map((f) => f.replaceAll('\\', '/')).sort()) {
    if (/\.(ts|json)$/.test(f)) hash.update(f).update(readFileSync(new URL(`${dir}/${f}`, here), 'utf8').replaceAll('\r\n', '\n'));
  }
  return hash.digest('hex').slice(0, 12);
}
