// node lancer.mjs dev | deploy : lance wrangler avec l'empreinte des règles du jeu.
import { spawn } from 'node:child_process';
import { empreinte } from '../empreinte.mjs';

const [mode = 'dev', ...rest] = process.argv.slice(2);
const p = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', mode, '--define', `__EMPREINTE__:"${empreinte()}"`, ...rest], { cwd: import.meta.dirname, stdio: 'inherit' });
p.on('exit', (code) => process.exit(code ?? 1));
