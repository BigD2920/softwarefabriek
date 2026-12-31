#!/usr/bin/env node
// Start SneakPeak lokaal zonder Claude (Studio op http://127.0.0.1:8080, gsm op https://0.0.0.0:8443).
// Gebruik: node start.mjs
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = dirname(fileURLToPath(import.meta.url));

export function appMap(basis = HIER) {
  return join(basis, 'app');
}

export function controleerInstallatie(basis = HIER) {
  const map = appMap(basis);
  const serverBestand = join(map, 'server.js');
  const modulesMap = join(map, 'node_modules');
  if (!existsSync(serverBestand)) {
    return { ok: false, reden: `server.js ontbreekt in ${map}` };
  }
  if (!existsSync(modulesMap)) {
    return {
      ok: false,
      reden: 'Pakketten zijn nog niet geïnstalleerd. Draai eerst: cd apps/sneakpeak/app && npm ci --ignore-scripts',
    };
  }
  return { ok: true, map, serverBestand };
}

export function startSneakPeak({ basis = HIER, env = process.env } = {}) {
  const check = controleerInstallatie(basis);
  if (!check.ok) {
    throw new Error(check.reden);
  }
  return spawn(process.execPath, [check.serverBestand], {
    cwd: check.map,
    env,
    stdio: 'inherit',
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const kind = startSneakPeak();
    kind.on('exit', (code) => process.exit(code ?? 0));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
