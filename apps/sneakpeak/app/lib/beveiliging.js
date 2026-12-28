// LesRecorder — beveiligingshulpjes voor de lokale servers (studio en gsm).
// Los van server.js zodat ze met `node --test` getest kunnen worden.
// Achtergrond: audit van 2026-12-07 (privérepo) (LR-01, LR-02).
'use strict';
const crypto = require('crypto');

/** Vergelijkt twee geheimen zonder tijdlek. */
function gelijkGeheim(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Leest één cookie uit de Cookie-header. */
function leesCookie(header, naam) {
  for (const deel of String(header || '').split(';')) {
    const i = deel.indexOf('=');
    if (i > 0 && deel.slice(0, i).trim() === naam) return deel.slice(i + 1).trim();
  }
  return null;
}

/** Host-namen waaronder de studio bereikbaar mag zijn (tegen DNS-rebinding). */
function studioHosts(poort) {
  return new Set([`localhost:${poort}`, `127.0.0.1:${poort}`, `[::1]:${poort}`]);
}
function studioOrigins(poort) {
  return new Set([...studioHosts(poort)].map(h => 'http://' + h));
}

/**
 * Beslist of een verzoek op de studiopoort mag doorgaan.
 * @param {{method:string, path:string, headers:object}} req
 * @param {{poort:number, token:string}} opt
 * @returns {{ok:true}|{ok:false, status:number, fout:string}}
 */
function controleerStudioVerzoek(req, { poort, token }) {
  const h = req.headers || {};
  const host = String(h.host || '').toLowerCase();
  if (!studioHosts(poort).has(host)) return { ok: false, status: 403, fout: 'Ongeldige host.' };

  const origin = h.origin;
  if (origin !== undefined && origin !== 'null' && !studioOrigins(poort).has(String(origin).toLowerCase()))
    return { ok: false, status: 403, fout: 'Verzoek van een andere website geweigerd.' };
  if (origin === 'null') return { ok: false, status: 403, fout: 'Verzoek van een andere website geweigerd.' };

  // Fetch-metadata: van een andere site mag enkel gewoon naar de studio navigeren (link openen).
  const site = h['sec-fetch-site'];
  if (site === 'cross-site' || site === 'same-site') {
    const navigatie = req.method === 'GET' && h['sec-fetch-mode'] === 'navigate' && !/^\/(api|media|ws)(\/|$)/.test(req.path);
    if (!navigatie) return { ok: false, status: 403, fout: 'Verzoek van een andere website geweigerd.' };
  }

  if (vraagtToken(req.path)) {
    const t = h['x-lr-token'] || leesCookie(h.cookie, 'lrs');
    if (!gelijkGeheim(String(t || ''), token)) return { ok: false, status: 401, fout: 'Sessie verlopen. Herlaad de studio.' };
  }
  return { ok: true };
}

/** API, opnames, WebSocket en de gsm-sleutel vragen een sessietoken; de studiopagina zelf niet. */
function vraagtToken(pad) {
  return /^\/(api|media|ws)(\/|$)/.test(pad) || pad === '/gsm/tunnel';
}

/** WebSocket-handdruk op de gsm-poort: Origin moet dezelfde site zijn (of de eigen tunnel). */
function gsmOriginOk(origin, host, tunnelUrls = []) {
  if (origin === undefined) return true; // geen browser; de sleutel blijft vereist
  const o = String(origin).toLowerCase();
  if (o === 'https://' + String(host || '').toLowerCase()) return true;
  return tunnelUrls.filter(Boolean).some(u => o === String(u).toLowerCase());
}

/** Eenvoudige limiet: hoogstens `max` gebeurtenissen per `vensterMs`. */
function maakLimiet(max, vensterMs, nu = () => Date.now()) {
  const tijden = [];
  return () => {
    const t = nu();
    while (tijden.length && t - tijden[0] > vensterMs) tijden.shift();
    if (tijden.length >= max) return false;
    tijden.push(t);
    return true;
  };
}

const nieuwGeheim = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

module.exports = { gelijkGeheim, leesCookie, controleerStudioVerzoek, vraagtToken, gsmOriginOk, maakLimiet, nieuwGeheim, studioHosts };
