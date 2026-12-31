#!/usr/bin/env node
// Start StudyBuddy lokaal op http://localhost:8765 (alleen deze computer: 127.0.0.1).
// Bouwt eerst dist/index.html met de voorbeeldinhoud als die er nog niet staat.
// Gebruik: node start.mjs [--poort 8765] [--map dist] [--inhoud voorbeeld]
import { cpSync, createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bouw } from './bouw.mjs';

const HIER = dirname(fileURLToPath(import.meta.url));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

export function zorgGebouwd({ map = join(HIER, 'dist'), inhoud = join(HIER, 'voorbeeld'), altijd = false } = {}) {
  const indexPad = join(map, 'index.html');
  if (!altijd && existsSync(indexPad)) return indexPad;
  mkdirSync(map, { recursive: true });
  writeFileSync(indexPad, bouw(inhoud));
  const bestanden = join(inhoud, 'bestanden');
  if (existsSync(bestanden)) cpSync(bestanden, map, { recursive: true });
  return indexPad;
}

export function startServer({ map = join(HIER, 'dist'), poort = Number(process.env.PORT ?? 8765), host = '127.0.0.1' } = {}) {
  const wortel = resolve(map);
  zorgGebouwd({ map: wortel });

  return new Promise((ok, fout) => {
    const server = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Alleen GET en HEAD toegestaan');
        return;
      }
      let ruwPad = '/';
      try {
        ruwPad = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Ongeldig pad');
        return;
      }
      if (ruwPad.includes('\0')) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Ongeldig pad');
        return;
      }
      const relatief = ruwPad === '/' || ruwPad === '' ? 'index.html' : ruwPad.replace(/^\/+/, '');
      const doel = resolve(wortel, relatief);
      if (doel !== wortel && !doel.startsWith(wortel + sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Geen toegang');
        return;
      }
      let st = null;
      try { st = statSync(doel); } catch { st = null; }
      if (!st || !st.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Niet gevonden');
        return;
      }
      const type = TYPES[extname(doel).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': type,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      createReadStream(doel).pipe(res);
    });

    server.once('error', fout);
    server.listen(poort, host, () => {
      const adr = server.address();
      const echtePoort = typeof adr === 'object' && adr ? adr.port : poort;
      ok({
        server,
        poort: echtePoort,
        url: `http://localhost:${echtePoort}/`,
        sluit: () => new Promise((klaar) => server.close(() => klaar())),
      });
    });
  });
}

function optie(naam) {
  const i = process.argv.indexOf('--' + naam);
  if (i < 0) return null;
  if (!process.argv[i + 1]) throw new Error('--' + naam + ' heeft een waarde nodig');
  return process.argv[i + 1];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const map = optie('map') ? resolve(optie('map')) : join(HIER, 'dist');
  const inhoudOpt = optie('inhoud');
  if (inhoudOpt) zorgGebouwd({ map, inhoud: resolve(inhoudOpt), altijd: true });
  const poortOpt = optie('poort');
  const poort = poortOpt ? Number(poortOpt) : Number(process.env.PORT ?? 8765);
  const { url } = await startServer({ map, poort });
  console.log('StudyBuddy draait op ' + url + ' (Ctrl+C om te stoppen)');
}
