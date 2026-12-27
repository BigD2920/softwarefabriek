/* Google Sheets tracker-adapter voor JobHunter (pure logica + dunne netwerklaag).
   OAuth2 via Google Identity Services (gratis). De tracker (Sheet) blijft de enige bron. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JHSheets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SCOPES = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file';
  const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

  function sheetUrl(id, range) {
    return `${SHEETS_BASE}/${encodeURIComponent(id)}/values/${encodeURIComponent(range)}`;
  }

  function authHeaders(token) {
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  }

  async function fetchJson(url, opts) {
    const r = await fetch(url, opts);
    if (!r.ok) throw new Error(`Sheets HTTP ${r.status}: ${await r.text()}`);
    return r.json();
  }

  // --- OAuth2 (Google Identity Services) ---
  function hasGis() { return typeof google !== 'undefined' && google.accounts && google.accounts.oauth2; }

  function requestToken(clientId, onToken, onError) {
    if (!hasGis()) { if (onError) onError(new Error('Google Identity Services niet geladen')); return; }
    const client = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: (resp) => {
        if (resp.error) { if (onError) onError(new Error(resp.error)); return; }
        if (onToken) onToken(resp.access_token, resp.expires_in);
      },
    });
    client.requestAccessToken({ prompt: '' });
  }

  // --- Read ---
  async function readTab(sheetId, tab, token) {
    const data = await fetchJson(sheetUrl(sheetId, `${tab}!A1:Z`), { headers: authHeaders(token) });
    return data.values || [];
  }

  function rowsToObjects(rows) {
    if (!rows || !rows.length) return [];
    const header = rows[0].map(h => String(h || '').trim());
    return rows.slice(1).map(r => {
      const o = {};
      header.forEach((h, i) => { o[h] = r[i] != null ? String(r[i]) : ''; });
      return o;
    });
  }

  // --- Write (status / notities) ---
  async function updateCell(sheetId, tab, row, col, value, token) {
    const range = `${tab}!${col}${row}`;
    return fetchJson(`${SHEETS_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`, {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify({ values: [[value]] }),
    });
  }

  async function appendRow(sheetId, tab, values, token) {
    return fetchJson(`${SHEETS_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(tab + '!A1')}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ values: [values] }),
    });
  }

  // --- Noodstop ---
  function noodstopWaarde(rows) {
    // Zoek een rij/cel met label 'noodstop'; waarde moet exact 'uit' zijn.
    for (const r of rows) for (const c of r) {
      const v = String(c || '').trim().toLowerCase();
      if (v === 'noodstop' || v.startsWith('noodstop:')) return v.includes(':') ? v.split(':')[1].trim() : null;
    }
    return null;
  }

  function magSchrijven(noodstop) {
    return noodstop === 'uit';
  }

  // --- Offline cache (IndexedDB) ---
  function openCache(dbName = 'jobhunter-cache') {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains('tracker')) db.createObjectStore('tracker', { keyPath: 'key' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function cachePut(db, key, value) {
    if (!db) return;
    return new Promise((resolve, reject) => {
      const tx = db.transaction('tracker', 'readwrite');
      tx.objectStore('tracker').put({ key, value, at: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function cacheGet(db, key) {
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction('tracker', 'readonly');
      const req = tx.objectStore('tracker').get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  }

  return {
    SCOPES, requestToken, hasGis, readTab, rowsToObjects, updateCell, appendRow,
    noodstopWaarde, magSchrijven, openCache, cachePut, cacheGet, sheetUrl,
  };
});
