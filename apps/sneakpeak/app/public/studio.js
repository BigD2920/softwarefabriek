'use strict';
/* ============================================================
   SneakPeak — Studio (laptop)
   ============================================================ */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const enc = encodeURIComponent;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtT = sec => { sec = Math.max(0, Math.floor(sec)); return [sec / 3600 | 0, (sec % 3600) / 60 | 0, sec % 60].map(n => String(n).padStart(2, '0')).join(':'); };
const fmtMB = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : (b / 1e6).toFixed(1) + ' MB';

async function api(url, opt = {}) {
  const o = { method: opt.method || 'GET', headers: { ...(opt.headers || {}) } };
  if (opt.body !== undefined) {
    if (opt.body instanceof Blob || opt.body instanceof ArrayBuffer) o.body = opt.body;
    else { o.body = JSON.stringify(opt.body); o.headers['content-type'] = 'application/json'; }
  }
  const r = await fetch(url, o);
  if (r.status === 401) sessieVerlopen();
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.fout || ('HTTP ' + r.status));
  return data;
}
// De server maakt bij elke start een nieuw sessietoken. Na een herstart: pagina één keer herladen.
function sessieVerlopen() {
  const laatst = Number(sessionStorage.getItem('lr.herladen') || 0);
  if (Date.now() - laatst > 30000) { sessionStorage.setItem('lr.herladen', String(Date.now())); location.reload(); }
  else toast('De server is herstart. Herlaad deze pagina (F5).', 8000);
}
const escH = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function toast(msg, ms = 3000) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
const opslag = {
  get(k, d) { try { const v = localStorage.getItem('lr.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lr.' + k, JSON.stringify(v)); } catch { } }
};

/* ---------------- state ---------------- */
const W = 1920, H = 1080;
const canvas = $('#programma');
const ctx = canvas.getContext('2d', { alpha: false });
const BRONNEN = {
  gsm: { naam: '📱 Gsm', video: null, stream: null },
  laptop: { naam: '💻 Laptop', video: null, stream: null },
  scherm: { naam: '🖥 Scherm', video: null, stream: null }
};
const standaardInst = () => ({ zoom: 1, px: .5, py: .5, rot: 0, spiegel: false, vullen: false, helder: 1, contrast: 1, gamma: 1, verz: 1, scherpte: 0, zw: false, inv: false, preset: 'normaal' });
const S = {
  inst: Object.assign({ gsm: standaardInst(), laptop: standaardInst(), scherm: standaardInst(), loep: { ...standaardInst(), zoom: 3, bron: 'gsm' } }, opslag.get('inst', {})),
  layout: opslag.get('layout', 'gsm'),
  actief: opslag.get('actief', 'gsm'),
  les: null,
  pip: opslag.get('pip', { hoek: 'ro', grootte: .28 }),
  gsmVerbonden: false,
  selectie: null,
  geoms: []
};
for (const k of ['gsm', 'laptop', 'scherm', 'loep']) S.inst[k] = { ...standaardInst(), ...(k === 'loep' ? { zoom: 3, bron: 'gsm' } : {}), ...S.inst[k] };
const bewaarInst = (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => opslag.set('inst', S.inst), 300); }; })();

/* ---------------- presets (leesbaarheid) ---------------- */
const PRESETS = {
  normaal: { naam: 'Normaal', v: { helder: 1, contrast: 1, gamma: 1, verz: 1, scherpte: 0, zw: false, inv: false } },
  whiteboard: { naam: 'Whiteboard', v: { helder: 1.12, contrast: 1.55, gamma: 1.25, verz: .7, scherpte: 1.2, zw: false, inv: false } },
  krijtbord: { naam: 'Krijtbord', v: { helder: 1.05, contrast: 1.6, gamma: .85, verz: .3, scherpte: 1.2, zw: true, inv: false } },
  krijtInv: { naam: 'Krijtbord omgekeerd', v: { helder: 1.05, contrast: 1.7, gamma: .85, verz: 0, scherpte: 1.2, zw: true, inv: true } },
  beamer: { naam: 'Beamer / scherm', v: { helder: .95, contrast: 1.3, gamma: 1.15, verz: 1.1, scherpte: .8, zw: false, inv: false } },
  papier: { naam: 'Papier / boek', v: { helder: 1.1, contrast: 1.5, gamma: 1.2, verz: .4, scherpte: 1.5, zw: false, inv: false } },
  tekstmax: { naam: 'Tekst maximaal', v: { helder: 1.15, contrast: 2.2, gamma: 1.3, verz: 0, scherpte: 2.5, zw: true, inv: false } }
};

/* ---------------- layouts ---------------- */
const LAYOUTS = [
  { id: 'gsm', naam: 'Gsm', slots: [{ b: 'gsm', r: [0, 0, 1, 1] }] },
  { id: 'laptop', naam: 'Laptop', slots: [{ b: 'laptop', r: [0, 0, 1, 1] }] },
  { id: 'scherm', naam: 'Scherm', slots: [{ b: 'scherm', r: [0, 0, 1, 1] }] },
  { id: 'naast', naam: 'Gsm | Laptop', slots: [{ b: 'gsm', r: [0, 0, .5, 1] }, { b: 'laptop', r: [.5, 0, .5, 1] }] },
  { id: 'pipGsm', naam: 'Gsm + laptop klein', slots: [{ b: 'gsm', r: [0, 0, 1, 1] }, { b: 'laptop', pip: true }] },
  { id: 'pipScherm', naam: 'Scherm + gsm klein', slots: [{ b: 'scherm', r: [0, 0, 1, 1] }, { b: 'gsm', pip: true }] },
  { id: 'loep', naam: 'Loep + overzicht', slots: [{ b: 'loep', r: [0, 0, 1, 1] }, { b: '@loepbron', pip: true, kader: true }] },
  { id: 'loepNaast', naam: 'Overzicht | Loep', slots: [{ b: '@loepbron', r: [0, 0, .5, 1], kader: true }, { b: 'loep', r: [.5, 0, .5, 1] }] },
  { id: 'schermGsm', naam: 'Scherm | Gsm', slots: [{ b: 'scherm', r: [0, 0, .62, 1] }, { b: 'gsm', r: [.62, 0, .38, 1] }] }
];
const huidigeLayout = () => LAYOUTS.find(l => l.id === S.layout) || LAYOUTS[0];

function layoutSvg(l, w = 56, h = 32) {
  const kleur = { gsm: '#4f8cff', laptop: '#2ecc71', scherm: '#f5b942', loep: '#ff4d5e', '@loepbron': '#4f8cff' };
  return `<svg viewBox="0 0 56 32"><rect width="56" height="32" rx="2" fill="#0b0d11"/>` + l.slots.map(s => {
    const r = s.pip ? pipFrac() : s.r;
    return `<rect x="${r[0] * 56 + .5}" y="${r[1] * 32 + .5}" width="${r[2] * 56 - 1}" height="${r[3] * 32 - 1}" rx="1.5" fill="${kleur[s.b]}" opacity="${s.pip ? 1 : .6}" ${s.pip ? 'stroke="#0b0d11" stroke-width="1"' : ''}/>`;
  }).join('') + '</svg>';
}
function renderLayouts() {
  const L = huidigeLayout();
  $('#btnLayout').innerHTML = `${layoutSvg(L)}<span>${L.naam}</span><span class="pijl">▾</span>`;
  $('#layouts').innerHTML = LAYOUTS.map((l, i) =>
    `<button class="layout-knop ${l.id === S.layout ? 'actief' : ''}" data-layout="${l.id}" role="menuitem">${layoutSvg(l)}<span><kbd>${i + 1}</kbd>${l.naam}</span></button>`).join('');
}
$('#btnLayout').addEventListener('click', e => { e.stopPropagation(); $('#layouts').classList.toggle('verborgen'); });
document.addEventListener('click', e => { if (!e.target.closest('.layout-kiezer')) $('#layouts').classList.add('verborgen'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#layouts').classList.add('verborgen'); });
// zijpanelen inklapbaar (onthouden)
{
  const dicht = opslag.get('panelenDicht', ['Gsm-camera (hardware)', 'Opname-instellingen']);
  document.querySelectorAll('.rechts .paneel').forEach(p => {
    const h = p.querySelector('h3'); if (!h) return;
    const naam = h.textContent.trim();
    if (dicht.includes(naam)) p.classList.add('dicht');
    h.title = 'Klik om in of uit te klappen';
    h.addEventListener('click', () => {
      p.classList.toggle('dicht');
      opslag.set('panelenDicht', [...document.querySelectorAll('.rechts .paneel.dicht h3')].map(x => x.textContent.trim()));
    });
  });
}
$('#layouts').addEventListener('click', e => { const b = e.target.closest('[data-layout]'); if (b) { zetLayout(b.dataset.layout); $('#layouts').classList.add('verborgen'); } });
function zetLayout(id) {
  S.layout = id; opslag.set('layout', id); renderLayouts();
  const l = huidigeLayout();
  const hoofd = l.slots[0].b === '@loepbron' ? 'loep' : l.slots[0].b;
  if (l.slots.some(s => s.b === 'loep')) kiesBron('loep'); else kiesBron(hoofd);
}
function pipFrac() {
  // 16:9-venster binnen 16:9-beeld: breedte- en hoogtefractie zijn gelijk
  const g = S.pip.grootte, w = g, hh = g, m = 0.018;
  const x = S.pip.hoek[0] === 'r' ? 1 - w - m : m;
  const y = S.pip.hoek[1] === 'o' ? 1 - hh - m * 16 / 9 : m * 16 / 9;
  return [x, y, w, hh];
}

/* ---------------- GPU-beeldbewerking (WebGL) ----------------
   Uitsnede, draaien, spiegelen, scherpte, middentonen, helderheid, contrast,
   verzadiging, zwart-wit en inverteren gebeuren in één shader op de grafische kaart. */
const GL = (() => {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const gl = c.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  // geen echte grafische kaart (software-rendering)? dan is de 2D-methode sneller
  try { const d = gl.getExtension('WEBGL_debug_renderer_info'); const r = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; if (/swiftshader|llvmpipe|software|basic render/i.test(r)) { console.warn('Software-GPU gedetecteerd:', r); return null; } } catch { }
  const vs = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x*0.5+0.5, 0.5-p.y*0.5); gl_Position = vec4(p,0.0,1.0); }`;
  const fs = `precision highp float;
    varying vec2 uv; uniform sampler2D t; uniform vec4 crop; uniform float rot, mir; uniform vec2 texel;
    uniform float sharp, bright, contr, sat, gam, gray, inv;
    vec2 bronUV(vec2 q){
      vec2 r = crop.xy + q*crop.zw;
      if (mir > 0.5) r.x = 1.0 - r.x;
      if (rot < 0.5) return r;
      if (rot < 1.5) return vec2(r.y, 1.0 - r.x);
      if (rot < 2.5) return vec2(1.0 - r.x, 1.0 - r.y);
      return vec2(1.0 - r.y, r.x);
    }
    void main(){
      vec2 s = bronUV(uv);
      vec3 c = texture2D(t, s).rgb;
      if (sharp > 0.0) {
        vec3 n = texture2D(t, s + vec2(0.0, -texel.y)).rgb + texture2D(t, s + vec2(0.0, texel.y)).rgb
               + texture2D(t, s + vec2(-texel.x, 0.0)).rgb + texture2D(t, s + vec2(texel.x, 0.0)).rgb;
        c = c + sharp * 0.35 * (4.0 * c - n);
      }
      c = clamp(c, 0.0, 1.0);
      c = pow(c, vec3(1.0 / gam));
      c *= bright;
      c = (c - 0.5) * contr + 0.5;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, sat);
      c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), gray);
      c = mix(c, 1.0 - c, inv);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`;
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  let prog;
  try {
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn('WebGL niet bruikbaar, val terug op 2D:', e); return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['t', 'crop', 'rot', 'mir', 'texel', 'sharp', 'bright', 'contr', 'sat', 'gam', 'gray', 'inv']) U[n] = gl.getUniformLocation(prog, n);
  const tex = {};
  function texture(key) {
    if (tex[key]) return tex[key];
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex[key] = t;
  }
  let geladen;
  return {
    canvas: c,
    begin() { geladen = new Set(); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
    zwart(x, y, w, h) { gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(x), Math.round(H - y - h), Math.round(w), Math.round(h)); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST); },
    teken(key, video, dx, dy, u, rw, rh, geo, i) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture(key));
      if (!geladen.has(key)) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); geladen.add(key); }
      const x = Math.round(dx + u.ox), y = Math.round(dy + u.oy), w = Math.round(u.ow), h = Math.round(u.oh);
      gl.viewport(x, H - y - h, w, h);
      gl.uniform1i(U.t, 0);
      gl.uniform4f(U.crop, u.x0 / rw, u.y0 / rh, u.cw / rw, u.ch / rh);
      gl.uniform1f(U.rot, geo.rot / 90); gl.uniform1f(U.mir, geo.spiegel ? 1 : 0);
      gl.uniform2f(U.texel, 1 / video.videoWidth, 1 / video.videoHeight);
      gl.uniform1f(U.sharp, i.scherpte); gl.uniform1f(U.bright, i.helder); gl.uniform1f(U.contr, i.contrast);
      gl.uniform1f(U.sat, i.verz); gl.uniform1f(U.gam, i.gamma); gl.uniform1f(U.gray, i.zw ? 1 : 0); gl.uniform1f(U.inv, i.inv ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
})();
function updateSvgFilter() { /* niet meer nodig: alles gebeurt in de GPU-shader */ }
// enkel gebruikt als WebGL ontbreekt (noodpad): lichte CSS-filters, zonder scherpte/middentonen
function filterStr(key) {
  const i = S.inst[key], f = [];
  if (i.helder !== 1) f.push(`brightness(${i.helder})`);
  if (i.contrast !== 1) f.push(`contrast(${i.contrast})`);
  if (i.verz !== 1) f.push(`saturate(${i.verz})`);
  if (i.zw) f.push('grayscale(1)');
  if (i.inv) f.push('invert(1)');
  return f.length ? f.join(' ') : 'none';
}

/* ---------------- geometrie ---------------- */
function draaiMaat(geo, vw, vh) { return geo.rot % 180 ? [vh, vw] : [vw, vh]; }
function basisMaat(view, rw, rh, dw, dh) {
  let bw = rw, bh = rh;
  if (view.vullen) { const a = dw / dh; if (rw / rh > a) bw = rh * a; else bh = rw / a; }
  return [bw, bh];
}
function berekenUitsnede(view, rw, rh, dw, dh) {
  const [bw, bh] = basisMaat(view, rw, rh, dw, dh);
  const cw = bw / view.zoom, ch = bh / view.zoom;
  const x0 = clamp(view.px * rw - cw / 2, 0, rw - cw), y0 = clamp(view.py * rh - ch / 2, 0, rh - ch);
  const s = Math.min(dw / cw, dh / ch), ow = cw * s, oh = ch * s;
  return { x0, y0, cw, ch, s, ow, oh, ox: (dw - ow) / 2, oy: (dh - oh) / 2 };
}
// teken bron (video of afbeelding) met draaiing/spiegeling, enkel de uitsnede (snel: filter werkt enkel op zichtbaar deel)
function tekenBron(c, el, vw, vh, geo, u, dx, dy, filter) {
  const [rw, rh] = draaiMaat(geo, vw, vh);
  let x0 = u.x0, y0 = u.y0;
  if (geo.spiegel) x0 = rw - u.x0 - u.cw;
  let sx, sy, sw, sh;
  switch (geo.rot) {
    case 90: sx = y0; sy = vh - x0 - u.cw; sw = u.ch; sh = u.cw; break;
    case 180: sx = vw - x0 - u.cw; sy = vh - y0 - u.ch; sw = u.cw; sh = u.ch; break;
    case 270: sx = vw - y0 - u.ch; sy = x0; sw = u.ch; sh = u.cw; break;
    default: sx = x0; sy = y0; sw = u.cw; sh = u.ch;
  }
  c.save();
  c.filter = filter || 'none';
  c.translate(dx + u.ox + u.ow / 2, dy + u.oy + u.oh / 2);
  if (geo.spiegel) c.scale(-1, 1);
  c.rotate(geo.rot * Math.PI / 180);
  const [w, h] = geo.rot % 180 ? [u.oh, u.ow] : [u.ow, u.oh];
  c.imageSmoothingQuality = 'high';
  c.drawImage(el, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  c.restore();
}

/* ---------------- tekenen ---------------- */
let perfMs = 0, frames = 0, perfT = performance.now();
function slotRect(s) {
  const r = s.pip ? pipFrac() : s.r;
  return { x: r[0] * W, y: r[1] * H, w: r[2] * W, h: r[3] * H };
}
function teken() {
  const t0 = performance.now();
  S.geoms = [];
  const L = huidigeLayout();
  const plan = L.slots.map(s => ({ s, rect: slotRect(s) }));
  if (GL) GL.begin(); else { ctx.filter = 'none'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  for (const p of plan) {
    if (p.s.pip) { if (GL) GL.zwart(p.rect.x - 3, p.rect.y - 3, p.rect.w + 6, p.rect.h + 6); else { ctx.fillStyle = '#000'; ctx.fillRect(p.rect.x - 3, p.rect.y - 3, p.rect.w + 6, p.rect.h + 6); } }
    p.ok = tekenSlot(p.s, p.rect);
  }
  if (GL) { ctx.filter = 'none'; ctx.drawImage(GL.canvas, 0, 0); }
  // overlays in 2D: lege bronnen, kaders, PiP-rand, selectie
  for (const p of plan) {
    const r = p.rect;
    if (!p.ok) {
      ctx.fillStyle = '#14171d'; ctx.fillRect(r.x, r.y, r.w, r.h);
      const viewKey = p.s.b === '@loepbron' ? S.inst.loep.bron : p.s.b, bronKey = viewKey === 'loep' ? S.inst.loep.bron : viewKey;
      ctx.fillStyle = '#8b93a5'; ctx.font = `${Math.max(16, r.h / 18)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${BRONNEN[bronKey].naam} — geen beeld`, r.x + r.w / 2, r.y + r.h / 2);
    }
    if (p.s.kader && p.ok) tekenKader(p, plan);
    if (p.s.pip) { ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; ctx.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); }
  }
  if (S.selectie) {
    const q = S.selectie; ctx.strokeStyle = '#f5b942'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
    ctx.strokeRect(Math.min(q.x1, q.x2), Math.min(q.y1, q.y2), Math.abs(q.x2 - q.x1), Math.abs(q.y2 - q.y1)); ctx.setLineDash([]);
  }
  perfMs = perfMs * .95 + (performance.now() - t0) * .05; frames++;
}
function tekenSlot(s, rect) {
  const viewKey = s.b === '@loepbron' ? S.inst.loep.bron : s.b;
  const bronKey = viewKey === 'loep' ? S.inst.loep.bron : viewKey;
  const v = BRONNEN[bronKey] && BRONNEN[bronKey].video;
  if (!v || v.readyState < 2 || !v.videoWidth) return false;
  const geo = S.inst[bronKey], view = S.inst[viewKey];
  const [rw, rh] = draaiMaat(geo, v.videoWidth, v.videoHeight);
  const u = berekenUitsnede(view, rw, rh, rect.w, rect.h);
  view.px = (u.x0 + u.cw / 2) / rw; view.py = (u.y0 + u.ch / 2) / rh; // pan binnen de randen houden
  if (GL) GL.teken(bronKey, v, rect.x, rect.y, u, rw, rh, geo, view);
  else tekenBron(ctx, v, v.videoWidth, v.videoHeight, geo, u, rect.x, rect.y, filterStr(viewKey));
  S.geoms.push({ viewKey, bronKey, rect, u, rw, rh, pip: !!s.pip });
  return true;
}
function tekenKader(p, plan) {
  const g = S.geoms.find(x => x.rect === p.rect); const ls = plan.find(x => x.s.b === 'loep');
  if (!g || !ls) return;
  const lu = berekenUitsnede(S.inst.loep, g.rw, g.rh, ls.rect.w, ls.rect.h), u = g.u, r = p.rect;
  ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = p.s.pip ? 3 : 4;
  ctx.strokeRect(r.x + u.ox + (lu.x0 - u.x0) * u.s, r.y + u.oy + (lu.y0 - u.y0) * u.s, lu.cw * u.s, lu.ch * u.s);
}
// ticker in een worker: blijft lopen als het venster op de achtergrond staat
const ticker = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${1000 / 30})`], { type: 'text/javascript' })));
let tick = 0, laatsteEinde = 0;
ticker.onmessage = () => {
  // te trage pc: achterstallige tikken overslaan i.p.v. opstapelen (pagina blijft bruikbaar)
  if (performance.now() - laatsteEinde < 12) return;
  teken();
  laatsteEinde = performance.now();
  if (++tick % 3 === 0) meters();
  if (performance.now() - perfT > 1000) {
    $('#perf').textContent = `${GL ? 'GPU' : '2D'} · ${frames} fps · ${perfMs.toFixed(1)} ms/frame`;
    $('#perf').style.color = perfMs > 25 ? 'var(--rood)' : '';
    frames = 0; perfT = performance.now();
  }
};

/* ---------------- interactie op het beeld ---------------- */
function canvasPunt(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
function geomOp(p) {
  for (let i = S.geoms.length - 1; i >= 0; i--) { const g = S.geoms[i], r = g.rect; if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return g; }
  return null;
}
function naarBronCoord(g, p) { return { X: g.u.x0 + (p.x - g.rect.x - g.u.ox) / g.u.s, Y: g.u.y0 + (p.y - g.rect.y - g.u.oy) / g.u.s }; }
function zoomRond(g, p, factor) {
  const view = S.inst[g.viewKey];
  const { X, Y } = naarBronCoord(g, p);
  const nz = clamp(view.zoom * factor, 1, 16);
  const k = view.zoom / nz;
  const x0 = X - (X - g.u.x0) * k, y0 = Y - (Y - g.u.y0) * k;
  const [bw, bh] = basisMaat(view, g.rw, g.rh, g.rect.w, g.rect.h);
  view.zoom = nz;
  view.px = (x0 + bw / nz / 2) / g.rw; view.py = (y0 + bh / nz / 2) / g.rh;
  bewaarInst(); syncSliders();
}
const wrap = $('#progWrap');
wrap.addEventListener('wheel', e => {
  e.preventDefault();
  const p = canvasPunt(e), g = geomOp(p); if (!g) return;
  if (S.actief !== g.viewKey) kiesBron(g.viewKey);
  zoomRond(g, p, Math.pow(1.0012, -e.deltaY));
}, { passive: false });
let sleep = null;
wrap.addEventListener('pointerdown', e => {
  const p = canvasPunt(e), g = geomOp(p); if (!g) return;
  wrap.setPointerCapture(e.pointerId);
  if (S.actief !== g.viewKey) kiesBron(g.viewKey);
  const v = S.inst[g.viewKey];
  sleep = { g, p0: p, px: v.px, py: v.py, kader: e.shiftKey };
  if (e.shiftKey) S.selectie = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
  wrap.classList.add('slepen');
});
wrap.addEventListener('pointermove', e => {
  if (!sleep) return;
  const p = canvasPunt(e), g = sleep.g, v = S.inst[g.viewKey];
  if (sleep.kader) { S.selectie.x2 = p.x; S.selectie.y2 = p.y; return; }
  v.px = sleep.px - (p.x - sleep.p0.x) / g.u.s / g.rw;
  v.py = sleep.py - (p.y - sleep.p0.y) / g.u.s / g.rh;
  syncSliders();
});
wrap.addEventListener('pointerup', () => {
  if (!sleep) return;
  const g = sleep.g, v = S.inst[g.viewKey];
  if (sleep.kader && S.selectie) {
    const q = S.selectie;
    if (Math.abs(q.x2 - q.x1) > 20 && Math.abs(q.y2 - q.y1) > 20) {
      const a = naarBronCoord(g, { x: Math.min(q.x1, q.x2), y: Math.min(q.y1, q.y2) });
      const b = naarBronCoord(g, { x: Math.max(q.x1, q.x2), y: Math.max(q.y1, q.y2) });
      const [bw, bh] = basisMaat(v, g.rw, g.rh, g.rect.w, g.rect.h);
      v.zoom = clamp(Math.min(bw / (b.X - a.X), bh / (b.Y - a.Y)), 1, 16);
      v.px = (a.X + b.X) / 2 / g.rw; v.py = (a.Y + b.Y) / 2 / g.rh;
    }
    S.selectie = null;
  }
  sleep = null; wrap.classList.remove('slepen'); bewaarInst(); syncSliders();
});
wrap.addEventListener('dblclick', e => {
  const g = geomOp(canvasPunt(e)); if (!g) return;
  Object.assign(S.inst[g.viewKey], { zoom: g.viewKey === 'loep' ? 3 : 1, px: .5, py: .5 }); bewaarInst(); syncSliders();
});

/* ---------------- instellingen-paneel ---------------- */
const SLIDERS = [
  { k: 'zoom', l: 'Zoom', min: 1, max: 16, st: .05, f: v => v.toFixed(2) + '×' },
  { k: 'px', l: 'Horizontaal', min: 0, max: 1, st: .001, f: v => Math.round(v * 100) + '%' },
  { k: 'py', l: 'Verticaal', min: 0, max: 1, st: .001, f: v => Math.round(v * 100) + '%' },
  { k: 'helder', l: 'Helderheid', min: .3, max: 2.2, st: .01, f: v => Math.round(v * 100) + '%', sub: 'beeld' },
  { k: 'contrast', l: 'Contrast', min: .5, max: 3.5, st: .01, f: v => Math.round(v * 100) + '%', sub: 'beeld' },
  { k: 'gamma', l: 'Middentonen', min: .4, max: 2.5, st: .01, f: v => v.toFixed(2), sub: 'beeld', svg: true },
  { k: 'verz', l: 'Verzadiging', min: 0, max: 2, st: .01, f: v => Math.round(v * 100) + '%', sub: 'beeld' },
  { k: 'scherpte', l: 'Scherpte', min: 0, max: 4, st: .05, f: v => v.toFixed(2), sub: 'beeld', svg: true }
];
function kiesBron(k) { S.actief = k; opslag.set('actief', k); renderInstellingen(); }
function renderBronTabs() {
  $('#bronTabs').innerHTML = ['gsm', 'laptop', 'scherm', 'loep'].map(k =>
    `<button class="bron-tab ${S.actief === k ? 'actief' : ''}" data-bron="${k}">${k === 'loep' ? '🔍 Loep' : BRONNEN[k].naam}</button>`).join('');
}
$('#bronTabs').addEventListener('click', e => { const b = e.target.closest('[data-bron]'); if (b) kiesBron(b.dataset.bron); });
function renderInstellingen() {
  renderBronTabs();
  const k = S.actief, i = S.inst[k];
  const sl = s => `<div class="slider"><label for="s-${s.k}">${s.l}</label><input type="range" id="s-${s.k}" data-k="${s.k}" min="${s.min}" max="${s.max}" step="${s.st}" value="${i[s.k]}"><output id="o-${s.k}">${s.f(i[s.k])}</output></div>`;
  $('#instellingen').innerHTML = `
    ${k === 'loep' ? `<div class="rij"><span>Loep op bron</span><select id="loepBron">${['gsm', 'laptop', 'scherm'].map(b => `<option value="${b}" ${i.bron === b ? 'selected' : ''}>${BRONNEN[b].naam}</option>`).join('')}</select></div>
      <p class="tip dim">De loep is een tweede, ingezoomde uitsnede van dezelfde camera — kies layout 7 of 8. Het rode kader toont waar de loep kijkt.</p>` : ''}
    <div class="presets">${Object.entries(PRESETS).map(([id, p]) => `<button class="knop klein ${i.preset === id ? 'prim' : ''}" data-preset="${id}">${p.naam}</button>`).join('')}</div>
    ${SLIDERS.filter(s => !s.sub).map(sl).join('')}
    <div class="knoppen">
      <button class="knop klein" data-actie="zoomIn">＋ Zoom</button>
      <button class="knop klein" data-actie="zoomUit">－ Zoom</button>
      <button class="knop klein" data-actie="resetView">⤢ Volledig beeld</button>
      <button class="knop klein ${i.vullen ? 'aan' : ''}" data-actie="vullen" title="Vullen: geen zwarte randen (snijdt bij). Passend: alles zichtbaar.">${i.vullen ? '▣ Vullen' : '▢ Passend'}</button>
      ${k !== 'loep' ? `<button class="knop klein" data-actie="draai">⟳ 90°</button><button class="knop klein ${i.spiegel ? 'aan' : ''}" data-actie="spiegel">⇋ Spiegel</button>` : ''}
    </div>
    <details class="sub" id="fijn" ${opslag.get('fijnOpen', false) ? 'open' : ''}><summary>Kleur, contrast &amp; scherpte</summary>
    ${SLIDERS.filter(s => s.sub).map(sl).join('')}
    <div class="knoppen">
      <button class="knop klein ${i.zw ? 'aan' : ''}" data-actie="zw">◐ Zwart-wit</button>
      <button class="knop klein ${i.inv ? 'aan' : ''}" data-actie="inv">◑ Inverteren</button>
      <button class="knop klein" data-actie="resetBeeld">↺ Reset kleuren</button>
    </div>
    <p class="tip dim">Tip: een lagere framerate (gsm-camera → 15 fps) geeft scherpere tekst bij dezelfde bestandsgrootte.</p>
    </details>`;
  $('#fijn').addEventListener('toggle', e => opslag.set('fijnOpen', e.target.open));
}
$('#instellingen').addEventListener('input', e => {
  const t = e.target, k = S.actief, i = S.inst[k];
  if (t.id === 'loepBron') { i.bron = t.value; bewaarInst(); return; }
  if (!t.dataset.k) return;
  const s = SLIDERS.find(x => x.k === t.dataset.k);
  i[s.k] = parseFloat(t.value); i.preset = '';
  $('#o-' + s.k).textContent = s.f(i[s.k]);
  if (s.svg) updateSvgFilter(k);
  $$('#instellingen [data-preset]').forEach(b => b.classList.remove('prim'));
  bewaarInst();
});
$('#instellingen').addEventListener('change', e => { if (e.target.id === 'loepBron') { S.inst.loep.bron = e.target.value; bewaarInst(); } });
$('#instellingen').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = S.actief, i = S.inst[k];
  if (b.dataset.preset) { Object.assign(i, PRESETS[b.dataset.preset].v, { preset: b.dataset.preset }); }
  switch (b.dataset.actie) {
    case 'zoomIn': i.zoom = clamp(i.zoom * 1.25, 1, 16); break;
    case 'zoomUit': i.zoom = clamp(i.zoom / 1.25, 1, 16); break;
    case 'resetView': Object.assign(i, { zoom: 1, px: .5, py: .5 }); break;
    case 'vullen': i.vullen = !i.vullen; break;
    case 'draai': i.rot = (i.rot + 90) % 360; break;
    case 'spiegel': i.spiegel = !i.spiegel; break;
    case 'zw': i.zw = !i.zw; i.preset = ''; break;
    case 'inv': i.inv = !i.inv; i.preset = ''; break;
    case 'resetBeeld': Object.assign(i, PRESETS.normaal.v, { preset: 'normaal' }); break;
  }
  updateSvgFilter(k); bewaarInst(); renderInstellingen();
});
function syncSliders() {
  const i = S.inst[S.actief];
  for (const s of SLIDERS.filter(x => !x.sub)) {
    const el = $('#s-' + s.k); if (el && document.activeElement !== el) { el.value = i[s.k]; $('#o-' + s.k).textContent = s.f(i[s.k]); }
  }
}

/* ---------------- bronnen ---------------- */
function maakVideo(stream, label, key) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = stream;
  v.play().catch(() => { });
  const d = document.createElement('div'); d.className = 'thumb'; d.dataset.bron = key;
  d.appendChild(v); const s = document.createElement('span'); s.textContent = label; d.appendChild(s);
  $('#thumbs').querySelector(`[data-bron="${key}"]`)?.remove();
  $('#thumbs').appendChild(d);
  return v;
}
function stopBron(key) {
  const b = BRONNEN[key];
  b.stream && b.stream.getTracks().forEach(t => t.stop());
  b.stream = null; b.video = null;
  $('#thumbs').querySelector(`[data-bron="${key}"]`)?.remove();
}
async function vulApparaten() {
  const devs = await navigator.mediaDevices.enumerateDevices();
  const cams = devs.filter(d => d.kind === 'videoinput'), mics = devs.filter(d => d.kind === 'audioinput');
  const sc = opslag.get('cam', ''), sm = opslag.get('mic', '');
  $('#selCam').innerHTML = cams.map((d, i) => `<option value="${escH(d.deviceId)}" ${d.deviceId === sc ? 'selected' : ''}>${escH(d.label || 'Camera ' + (i + 1))}</option>`).join('');
  $('#selMic').innerHTML = mics.map((d, i) => `<option value="${escH(d.deviceId)}" ${d.deviceId === sm ? 'selected' : ''}>${escH(d.label || 'Micro ' + (i + 1))}</option>`).join('');
}
async function startLaptopCam() {
  stopBron('laptop');
  try {
    const id = $('#selCam').value;
    const st = await navigator.mediaDevices.getUserMedia({ video: { deviceId: id ? { exact: id } : undefined, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } });
    BRONNEN.laptop.stream = st; BRONNEN.laptop.video = maakVideo(st, '💻 Laptop', 'laptop');
    await vulApparaten();
  } catch (e) { toast('Laptopcamera niet beschikbaar: ' + e.message); $('#chkLaptopCam').checked = false; }
}
$('#chkLaptopCam').addEventListener('change', e => { opslag.set('laptopCam', e.target.checked); e.target.checked ? startLaptopCam() : stopBron('laptop'); });
$('#selCam').addEventListener('change', e => { opslag.set('cam', e.target.value); if ($('#chkLaptopCam').checked) startLaptopCam(); });
$('#chkScherm').addEventListener('change', async e => {
  if (!e.target.checked) { stopBron('scherm'); koppelAudio('scherm', null); return; }
  try {
    const st = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } }, audio: true });
    BRONNEN.scherm.stream = st; BRONNEN.scherm.video = maakVideo(st, '🖥 Scherm', 'scherm');
    if (st.getAudioTracks().length) { koppelAudio('scherm', st); toast('Systeemgeluid van het gedeelde scherm wordt mee opgenomen.'); }
    st.getVideoTracks()[0].addEventListener('ended', () => { e.target.checked = false; stopBron('scherm'); koppelAudio('scherm', null); });
  } catch (err) { e.target.checked = false; }
});

/* ---------------- audio-mix ---------------- */
let AC = null, mixDest = null;
const AUD = {}; // key -> {src, gain, an, buf}
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  AC = new AudioContext({ sampleRate: 48000 });
  mixDest = AC.createMediaStreamDestination();
}
function koppelAudio(key, stream, bronNode) {
  audioInit();
  if (AUD[key]) { try { AUD[key].src.disconnect(); AUD[key].gain.disconnect(); } catch { } delete AUD[key]; }
  if (!bronNode && (!stream || !stream.getAudioTracks().length)) return;
  const src = bronNode || AC.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
  const gain = AC.createGain(), an = AC.createAnalyser(); an.fftSize = 512;
  src.connect(gain); gain.connect(mixDest); gain.connect(an);
  AUD[key] = { src, gain, an, buf: new Float32Array(512) };
  zetGains();
}
function zetGains() {
  const set = (k, aan, v) => { if (AUD[k]) AUD[k].gain.gain.value = aan ? v : 0; };
  set('laptop', $('#chkMicLaptop').checked, +$('#gainLaptop').value);
  set('gsm', $('#chkMicGsm').checked, +$('#gainGsm').value);
  set('scherm', true, 1);
  opslag.set('audio', { l: $('#chkMicLaptop').checked, g: $('#chkMicGsm').checked, gl: $('#gainLaptop').value, gg: $('#gainGsm').value });
}
['#chkMicLaptop', '#chkMicGsm', '#gainLaptop', '#gainGsm'].forEach(s => $(s).addEventListener('input', zetGains));
function meters() {
  for (const [k, el] of [['laptop', '#vuLaptop'], ['gsm', '#vuGsm']]) {
    const a = AUD[k]; if (!a) { $(el).value = 0; continue; }
    a.an.getFloatTimeDomainData(a.buf);
    let m = 0; for (const x of a.buf) m = Math.max(m, Math.abs(x));
    $(el).value = Math.min(1, m * 1.2);
  }
}
let micStream = null;
async function startMic() {
  try {
    micStream && micStream.getTracks().forEach(t => t.stop());
    const id = $('#selMic').value;
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    koppelAudio('laptop', micStream);
    await vulApparaten();
  } catch (e) { toast('Laptopmicro niet beschikbaar: ' + e.message); }
}
$('#selMic').addEventListener('change', e => { opslag.set('mic', e.target.value); startMic(); });

/* ---------------- gsm: signalisatie + WebRTC ---------------- */
let ws = null, pc = null, iceWacht = [], wsMislukt = 0;
function wsSend(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
function wsVerbind() {
  ws = new WebSocket(`ws://${location.host}/ws?rol=studio`);
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => { wsMislukt = 0; };
  ws.onmessage = e => { if (typeof e.data !== 'string') { relayData(e.data); return; } let m; try { m = JSON.parse(e.data); } catch { return; } onBericht(m); };
  ws.onclose = () => {
    // geweigerd (bv. verlopen sessie na een herstart)? via de API controleren, die herlaadt indien nodig
    if (++wsMislukt === 3) api('/api/info').catch(() => { });
    setTimeout(wsVerbind, 1500);
  };
}
function zetGsmStatus(ok, tekst) {
  S.gsmVerbonden = ok;
  const b = $('#gsmBadge'); b.className = 'badge ' + (ok ? 'groen' : 'rood'); b.textContent = tekst || (ok ? '📱 gsm verbonden' : '📱 gsm niet verbonden');
}
async function onBericht(m) {
  switch (m.type) {
    case 'gsm-status':
      if (!m.verbonden) { zetGsmStatus(false); $('#gsmInfo').textContent = '— niet verbonden'; }
      else $('#gsmInfo').textContent = '— pagina open, wacht op camera…';
      break;
    case 'offer': stopRelayOntvangst(); await onOffer(m); break;
    case 'relay-init': relayInit(m); break;
    case 'tunnel': if (!$('#modalKoppel').classList.contains('verborgen')) toonKoppel(); break;
    case 'ice':
      if (pc && pc.remoteDescription) pc.addIceCandidate(m.c).catch(() => { }); else iceWacht.push(m.c);
      break;
    case 'caps': renderHw(m); break;
    case 'status': toonGsmStatus(m); break;
    case 'foto': onFotoBericht(m); break;
    case 'foto-fout': toast('Gsm kon geen foto maken: ' + m.fout); break;
    case 'gsm-probleem': toast('Probleem op de gsm: ' + m.titel, 8000); break;
    case 'job': window.Bib && Bib.onJob(m.job); break;
    case 'lesGewijzigd': window.Bib && Bib.onLesGewijzigd(m.id); break;
  }
}
async function onOffer(m) {
  if (pc) try { pc.close(); } catch { }
  iceWacht = [];
  pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] });
  pc.onicecandidate = e => e.candidate && wsSend({ type: 'ice', c: e.candidate });
  pc.ontrack = e => {
    const st = e.streams[0] || new MediaStream([e.track]);
    if (BRONNEN.gsm.stream !== st) {
      BRONNEN.gsm.stream = st;
      BRONNEN.gsm.video = maakVideo(st, '📱 Gsm', 'gsm'); // ook nodig zodat Chrome de audio doorgeeft aan WebAudio
    }
    if (e.track.kind === 'audio') koppelAudio('gsm', st);
  };
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (s === 'connected') { zetGsmStatus(true); toast('📱 Gsm verbonden'); }
    if (s === 'failed') { zetGsmStatus(false, '📱 verbinding mislukt'); toast('Verbinding met gsm mislukt. Zelfde wifi? Probeer de laptop-hotspot.', 6000); }
    if (s === 'disconnected') zetGsmStatus(false, '📱 verbinding weg…');
  };
  await pc.setRemoteDescription(m.sdp);
  const ans = await pc.createAnswer();
  await pc.setLocalDescription(ans);
  wsSend({ type: 'answer', sdp: pc.localDescription });
  for (const c of iceWacht) pc.addIceCandidate(c).catch(() => { });
  iceWacht = [];
}
/* ---------- gsm-beeld via de server (MediaSource) ---------- */
const RL = { ms: null, sb: null, q: [], video: null, node: null, bytes: 0, t0: 0, actief: false };
function stopRelayOntvangst() {
  RL.actief = false; RL.q = []; RL.sb = null;
  if (RL.node) try { RL.node.disconnect(); } catch { }
  RL.node = null;
  if (RL.video) { try { RL.video.pause(); URL.revokeObjectURL(RL.video.src); } catch { } RL.video = null; }
}
function relayInit(m) {
  stopRelayOntvangst();
  if (pc) { try { pc.close(); } catch { } pc = null; }
  const v = document.createElement('video');
  v.playsInline = true; v.autoplay = true; v.muted = false;
  const ms = new MediaSource();
  v.src = URL.createObjectURL(ms);
  Object.assign(RL, { ms, video: v, actief: true, bytes: 0, t0: performance.now(), q: [] });
  ms.addEventListener('sourceopen', () => {
    let type = m.mime || '';
    if (!type || !MediaSource.isTypeSupported(type)) type = /mp4/.test(type) ? 'video/mp4; codecs="avc1.42E01E, mp4a.40.2"' : 'video/webm; codecs="vp8, opus"';
    try { RL.sb = ms.addSourceBuffer(type); } catch (e) { toast('Gsm-formaat niet ondersteund: ' + type); return; }
    RL.sb.mode = 'sequence';
    RL.sb.addEventListener('updateend', relayPomp);
    relayPomp();
  }, { once: true });
  // thumbnail + bron instellen
  BRONNEN.gsm.stream = null;
  const d = document.createElement('div'); d.className = 'thumb'; d.dataset.bron = 'gsm';
  d.appendChild(v); const sp = document.createElement('span'); sp.textContent = '📱 Gsm (via server)'; d.appendChild(sp);
  $('#thumbs').querySelector('[data-bron="gsm"]')?.remove(); $('#thumbs').appendChild(d);
  BRONNEN.gsm.video = v;
  audioInit();
  RL.node = AC.createMediaElementSource(v); // geluid gaat naar de mix, niet naar de luidsprekers
  koppelAudio('gsm', null, RL.node);
  v.play().catch(() => { v.muted = true; v.play().catch(() => { }); toast('Klik ergens op de pagina om het gsm-geluid te activeren.', 6000); document.addEventListener('pointerdown', () => { v.muted = false; v.play().catch(() => { }); }, { once: true }); });
  zetGsmStatus(true, '📱 gsm verbonden (via server)');
  toast('📱 Gsm verbonden via de server');
}
function relayData(buf) {
  if (!RL.actief) { wsSend({ type: 'relay-vraag' }); RL.actief = 'gevraagd'; return; }
  if (RL.actief !== true) return;
  RL.bytes += buf.byteLength; RL.q.push(buf); relayPomp();
}
function relayPomp() {
  const sb = RL.sb; if (!sb || sb.updating || !RL.q.length) return;
  try { sb.appendBuffer(RL.q.shift()); }
  catch (e) {
    if (e.name === 'QuotaExceededError') { const v = RL.video; if (v && sb.buffered.length) try { sb.remove(0, Math.max(0, v.currentTime - 5)); } catch { } }
    else { console.warn('relay', e); stopRelayOntvangst(); wsSend({ type: 'relay-vraag' }); }
  }
}
// live blijven: niet achterop raken en oude buffer opruimen
setInterval(() => {
  const v = RL.video, sb = RL.sb; if (!v || !sb || !sb.buffered.length) return;
  const eind = sb.buffered.end(sb.buffered.length - 1);
  if (eind - v.currentTime > 1.5) v.currentTime = eind - 0.25;
  if (v.paused) v.play().catch(() => { });
  if (!sb.updating && v.currentTime - sb.buffered.start(0) > 30) try { sb.remove(0, v.currentTime - 10); } catch { }
  const sec = (performance.now() - RL.t0) / 1000;
  if (sec > 2) $('#gsmInfo').textContent = `— via server · ${v.videoWidth}×${v.videoHeight} · ${(RL.bytes * 8 / sec / 1e6).toFixed(1)} Mbit/s · vertraging ${(eind - v.currentTime).toFixed(1)} s`;
}, 1000);

let laatsteBytes = 0, laatsteT = 0;
setInterval(async () => {
  if (!pc || pc.connectionState !== 'connected') return;
  const st = await pc.getStats();
  st.forEach(r => {
    if (r.type === 'inbound-rtp' && r.kind === 'video') {
      const now = r.timestamp, kbps = laatsteT ? ((r.bytesReceived - laatsteBytes) * 8 / (now - laatsteT)) : 0;
      laatsteBytes = r.bytesReceived; laatsteT = now;
      $('#gsmInfo').textContent = `— ${r.frameWidth || '?'}×${r.frameHeight || '?'} · ${Math.round(r.framesPerSecond || 0)} fps · ${(kbps / 1000).toFixed(1)} Mbit/s`;
    }
  });
}, 2000);
function toonGsmStatus(m) {
  if (!S.gsmVerbonden) return;
  let t = '📱 gsm verbonden';
  if (m.batterij != null) t += ` · 🔋${Math.round(m.batterij * 100)}%${m.laden ? '⚡' : ''}`;
  if (m.wakeLock === false) t += ' · ⚠ scherm kan uitgaan';
  zetGsmStatus(true, t);
  if (m.batterij != null && m.batterij < 0.2 && !m.laden) toast('⚠ Gsm-batterij bijna leeg — steek de lader in!', 6000);
}

/* ---------------- gsm-hardware (zoom, focus, belichting, zaklamp) ---------------- */
const stuurCam = (() => { const t = {}; return (naam, waarde) => { clearTimeout(t[naam]); t[naam] = setTimeout(() => wsSend({ type: 'cam', naam, waarde }), 80); }; })();
function renderHw(m) {
  const c = m.caps || {}, s = m.settings || {};
  const rng = (naam, label, cap, val) => cap && cap.max > cap.min ? `<div class="slider"><label>${label}</label><input type="range" data-hw="${naam}" min="${cap.min}" max="${cap.max}" step="${cap.step || (cap.max - cap.min) / 100}" value="${val ?? cap.min}"><output>${(+(val ?? cap.min)).toFixed(2)}</output></div>` : '';
  const sel = (naam, label, opts, val) => opts && opts.length > 1 ? `<div class="rij"><span>${label}</span><select data-hw="${naam}">${opts.map(o => `<option ${o === val ? 'selected' : ''}>${o}</option>`).join('')}</select></div>` : '';
  const geen = !c.zoom && !c.focusMode && !c.exposureCompensation && !c.torch;
  $('#hwControls').classList.remove('dim');
  $('#hwControls').innerHTML = `
    ${rng('zoom', '🔍 Optische zoom', c.zoom, s.zoom)}
    ${c.torch ? `<div class="knoppen"><button class="knop klein ${s.torch ? 'aan' : ''}" data-hwknop="torch">🔦 Zaklamp ${s.torch ? 'uit' : 'aan'}</button></div>` : ''}
    ${sel('focusMode', 'Focus', c.focusMode, s.focusMode)}
    ${rng('focusDistance', 'Focusafstand', c.focusDistance, s.focusDistance)}
    ${sel('exposureMode', 'Belichting', c.exposureMode, s.exposureMode)}
    ${rng('exposureCompensation', 'Belichting ±', c.exposureCompensation, s.exposureCompensation)}
    ${sel('whiteBalanceMode', 'Witbalans', c.whiteBalanceMode, s.whiteBalanceMode)}
    ${rng('colorTemperature', 'Kleurtemperatuur', c.colorTemperature, s.colorTemperature)}
    <div class="rij"><span>Resolutie</span><select data-hwres>
      ${[[1280, 720], [1920, 1080], [2560, 1440], [3840, 2160]].map(([w, h]) => `<option value="${w}x${h}" ${s.height === h ? 'selected' : ''}>${h}p</option>`).join('')}</select>
      <select data-hwfps>${[10, 15, 24, 30].map(f => `<option ${Math.round(s.frameRate || 30) === f ? 'selected' : ''}>${f}</option>`).join('')}</select> fps</div>
    <div class="knoppen"><button class="knop klein" data-hwknop="wissel">🔄 Voor/achter camera</button></div>
    ${geen ? '<p class="tip dim">Deze gsm/browser geeft geen toegang tot optische zoom of focus (iPhone/Safari meestal niet). Gebruik de digitale zoom hierboven — die werkt altijd.</p>' : ''}
    <p class="tip dim">Huidig: ${s.width || '?'}×${s.height || '?'} @ ${Math.round(s.frameRate || 0)} fps · ${m.label || ''}</p>`;
}
$('#hwControls').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.hw && t.type === 'range') { t.nextElementSibling.textContent = (+t.value).toFixed(2); stuurCam(t.dataset.hw, +t.value); }
});
$('#hwControls').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.hw && t.tagName === 'SELECT') wsSend({ type: 'cam', naam: t.dataset.hw, waarde: t.value });
  if (t.dataset.hwres !== undefined || t.dataset.hwfps !== undefined) {
    const [w, h] = $('[data-hwres]').value.split('x').map(Number);
    wsSend({ type: 'kwaliteit', breedte: w, hoogte: h, fps: +$('[data-hwfps]').value });
  }
});
$('#hwControls').addEventListener('click', e => {
  const b = e.target.closest('[data-hwknop]'); if (!b) return;
  if (b.dataset.hwknop === 'torch') wsSend({ type: 'cam', naam: 'torch', waarde: !b.classList.contains('aan') });
  if (b.dataset.hwknop === 'wissel') wsSend({ type: 'wissel' });
});

/* ---------------- lessen ---------------- */
async function laadLessen(kies) {
  const lessen = await api('/api/lessen');
  const huidig = kies || S.les || opslag.get('les', '');
  $('#lesKeuze').innerHTML = `<option value="">— kies een les —</option>` + lessen.map(l => `<option value="${l.id}" ${l.id === huidig ? 'selected' : ''}>${l.id}</option>`).join('');
  S.les = lessen.some(l => l.id === huidig) ? huidig : null;
  opslag.set('les', S.les || '');
  laadFotoStrip();
  return lessen;
}
$('#lesKeuze').addEventListener('change', e => {
  if (R.rec) { e.target.value = S.les; toast('Stop eerst de opname om van les te wisselen.'); return; }
  S.les = e.target.value || null; opslag.set('les', S.les || ''); laadFotoStrip();
});
let nieuweLesResolve = null;
function nieuweLesDialoog() {
  $('#modalNieuw').classList.remove('verborgen');
  $('#nieuwVak').value = opslag.get('laatsteVak', ''); $('#nieuwTitel').value = '';
  setTimeout(() => ($('#nieuwVak').value ? $('#nieuwTitel') : $('#nieuwVak')).focus(), 50);
  return new Promise(r => nieuweLesResolve = r);
}
$('#btnNieuwOk').addEventListener('click', async () => {
  const vak = $('#nieuwVak').value.trim(); if (!vak) { $('#nieuwVak').focus(); return; }
  opslag.set('laatsteVak', vak);
  const les = await api('/api/lessen', { method: 'POST', body: { vak, titel: $('#nieuwTitel').value.trim() } });
  $('#modalNieuw').classList.add('verborgen');
  await laadLessen(les.id);
  window.Bib && Bib.vernieuw(les.id);
  nieuweLesResolve && nieuweLesResolve(les.id); nieuweLesResolve = null;
});
$('#nieuwTitel').addEventListener('keydown', e => e.key === 'Enter' && $('#btnNieuwOk').click());
$('#btnNieuweLes').addEventListener('click', nieuweLesDialoog);
$('#btnBibNieuw').addEventListener('click', nieuweLesDialoog);

/* ---------------- opnemen ---------------- */
const R = { rec: null, stream: null, deel: null, deelTijd: 0, totaal: 0, pauze: false, wachtrij: [], bezig: false, bytes: 0, fout: 0, timer: null, sinds: 0 };
function kiesMime() {
  for (const m of ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
async function startOpname() {
  if (!S.les) { await nieuweLesDialoog(); if (!S.les) return; }
  audioInit();
  if (!AUD.laptop && !AUD.gsm && !AUD.scherm) toast('⚠ Geen micro actief — er wordt geen geluid opgenomen.', 5000);
  const vt = canvas.captureStream(30).getVideoTracks()[0];
  R.stream = new MediaStream([vt, ...mixDest.stream.getAudioTracks()]);
  R.totaal = 0; R.bytes = 0; R.pauze = false;
  await startDeel();
  R.timer = setInterval(opnameTik, 1000);
  zetRecUI();
}
async function startDeel() {
  const { bestand } = await api(`/api/lessen/${enc(S.les)}/delen`, { method: 'POST', body: { ext: 'webm', layout: S.layout } });
  R.deel = bestand; R.deelTijd = 0; R.sinds = Date.now();
  const kw = +$('#selKwaliteit').value;
  const rec = new MediaRecorder(R.stream, { mimeType: kiesMime(), videoBitsPerSecond: kw === 1080 ? 4_000_000 : 2_000_000, audioBitsPerSecond: 128_000 });
  const les = S.les, deel = bestand; let seq = 0;
  rec.ondataavailable = e => { if (e.data && e.data.size) { R.wachtrij.push({ les, deel, seq: seq++, blob: e.data }); verwerkWachtrij(); } };
  rec.onstop = () => { R.wachtrij.push({ les, deel, stop: true, duur: rec._duur || 0 }); verwerkWachtrij(); };
  rec.start(3000);
  R.rec = rec;
}
function opnameTik() {
  if (!R.rec || R.pauze) return;
  R.deelTijd++; R.totaal++;
  R.rec._duur = R.deelTijd;
  $('#recTijd').textContent = fmtT(R.totaal);
  const split = +$('#selSplits').value;
  if (split && R.deelTijd >= split * 60) { const oud = R.rec; oud._duur = R.deelTijd; oud.stop(); startDeel().catch(e => toast('Nieuw deel starten mislukt: ' + e.message)); }
  if (R.totaal % 30 === 0) api(`/api/lessen/${enc(S.les)}/delen/${enc(R.deel)}/tussenstand`, { method: 'POST', body: { duur: R.deelTijd } }).catch(() => { });
  toonOpslag();
}
async function verwerkWachtrij() {
  if (R.bezig) return; R.bezig = true;
  while (R.wachtrij.length) {
    const it = R.wachtrij[0];
    try {
      if (it.stop) await api(`/api/lessen/${enc(it.les)}/delen/${enc(it.deel)}/stop`, { method: 'POST', body: { duur: it.duur } });
      else { await api(`/api/lessen/${enc(it.les)}/delen/${enc(it.deel)}/stuk`, { method: 'POST', body: it.blob, headers: { 'x-seq': String(it.seq) } }); R.bytes += it.blob.size; }
      R.wachtrij.shift(); R.fout = 0;
    } catch (e) {
      R.fout++; toonOpslag(e.message);
      await new Promise(r => setTimeout(r, Math.min(10000, 500 * R.fout)));
    }
  }
  R.bezig = false; toonOpslag();
  if (!R.rec) { $('#opslagStatus').textContent = `✓ Alles opgeslagen (${fmtMB(R.bytes)})`; window.Bib && Bib.vernieuw(S.les); }
}
function toonOpslag(fout) {
  const wacht = R.wachtrij.filter(x => !x.stop).length;
  $('#opslagStatus').innerHTML = fout ? `<span style="color:var(--rood)">⚠ Opslaan lukt niet (${fout}) — ${wacht} stukjes in wachtrij, blijft proberen…</span>`
    : `💾 ${fmtMB(R.bytes)} opgeslagen · ${R.deel || ''}${wacht > 2 ? ` · ${wacht} in wachtrij` : ' ✓'}`;
}
function pauzeOpname() {
  if (!R.rec) return;
  if (R.pauze) { R.rec.resume(); R.pauze = false; } else { R.rec.pause(); R.pauze = true; }
  zetRecUI();
}
function stopOpname() {
  if (!R.rec) return;
  if (!confirm('Opname stoppen?')) return;
  R.rec._duur = R.deelTijd; R.rec.stop(); R.rec = null;
  clearInterval(R.timer);
  zetRecUI(); toast('Opname gestopt — wordt opgeslagen…');
}
function zetRecUI() {
  const aan = !!R.rec;
  $('#btnRec').textContent = aan ? (R.pauze ? '⏺ Gepauzeerd' : '⏺ Bezig…') : '● Opnemen';
  $('#btnRec').classList.toggle('bezig', aan);
  $('#btnPauze').disabled = !aan; $('#btnPauze').textContent = R.pauze ? '▶ Hervat' : '⏸ Pauze';
  $('#btnStop').disabled = !aan; $('#btnMarkeer').disabled = !aan; $('#markeerTekst').disabled = !aan;
  $('#recLabel').classList.toggle('verborgen', !aan); $('#recLabel').classList.toggle('pauze', R.pauze);
  $('#lesKeuze').disabled = aan;
}
$('#btnRec').addEventListener('click', () => R.rec ? pauzeOpname() : startOpname().catch(e => toast('Opname starten mislukt: ' + e.message, 6000)));
$('#btnPauze').addEventListener('click', pauzeOpname);
$('#btnStop').addEventListener('click', stopOpname);
window.addEventListener('beforeunload', e => { if (R.rec || R.wachtrij.length) { e.preventDefault(); e.returnValue = ''; } });

async function markeer() {
  if (!R.rec) return;
  const tekst = $('#markeerTekst').value.trim();
  await api(`/api/lessen/${enc(S.les)}/markering`, { method: 'POST', body: { tijd: R.deelTijd, deel: R.deel, tekst } }).catch(e => toast(e.message));
  $('#markeerTekst').value = ''; toast(`📍 Markering op ${fmtT(R.deelTijd)}${tekst ? ': ' + tekst : ''}`);
}
$('#btnMarkeer').addEventListener('click', markeer);
$('#markeerTekst').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); markeer(); } e.stopPropagation(); });

/* ---------------- bord vastleggen + leesbaar maken ---------------- */
const fotoWacht = new Map();
function fotoBasis() { const d = new Date(); return 'foto-' + [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join('') + '-' + Math.random().toString(36).slice(2, 5); }
async function vastleggen() {
  if (!S.les) { await nieuweLesDialoog(); if (!S.les) return; }
  const viewKey = S.actief, bronKey = viewKey === 'loep' ? S.inst.loep.bron : viewKey;
  const basis = fotoBasis(), tijd = R.rec ? R.deelTijd : null;
  if (bronKey === 'gsm' && S.gsmVerbonden) {
    fotoWacht.set(basis, { bronKey, viewKey });
    wsSend({ type: 'foto', les: S.les, basis, tijd });
    toast('📸 Foto wordt genomen op de gsm…');
    setTimeout(() => { if (fotoWacht.has(basis)) { fotoWacht.delete(basis); fotoVanVideo(bronKey, viewKey, basis, tijd); } }, 8000);
    return;
  }
  fotoVanVideo(bronKey, viewKey, basis, tijd);
}
async function fotoVanVideo(bronKey, viewKey, basis, tijd) {
  const v = BRONNEN[bronKey].video;
  if (!v || !v.videoWidth) { toast('Geen beeld van ' + BRONNEN[bronKey].naam); return; }
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95));
  await uploadFoto(blob, basis, 'origineel', bronKey, tijd);
  await maakLeesbaar(c, c.width, c.height, bronKey, viewKey, basis, tijd);
}
async function onFotoBericht(m) {
  if (m.les !== S.les) return;
  if (m.soort === 'origineel' && fotoWacht.has(m.basis)) {
    const { bronKey, viewKey } = fotoWacht.get(m.basis); fotoWacht.delete(m.basis);
    const img = new Image(); img.src = `/media/${enc(m.les)}/${m.pad}`;
    await img.decode().catch(() => { });
    if (img.naturalWidth) await maakLeesbaar(img, img.naturalWidth, img.naturalHeight, bronKey, viewKey, m.basis, null);
  }
  laadFotoStrip();
}
async function uploadFoto(blob, basis, soort, bron, tijd) {
  return api(`/api/lessen/${enc(S.les)}/foto`, { method: 'POST', body: blob, headers: { 'content-type': blob.type, 'x-basis': basis, 'x-soort': soort, 'x-bron': bron, 'x-tijd': tijd ?? '' } });
}
async function maakLeesbaar(el, iw, ih, bronKey, viewKey, basis, tijd) {
  const geo = S.inst[bronKey], view = S.inst[viewKey];
  const v = BRONNEN[bronKey].video;
  const [rw, rh] = draaiMaat(geo, iw, ih);
  // uitsnede overnemen van het live beeld (als de verhouding klopt)
  let u;
  const zelfdeVerh = v && v.videoWidth && Math.abs(iw / ih - v.videoWidth / v.videoHeight) < 0.03;
  const slot = S.geoms.find(g => g.viewKey === viewKey);
  if (zelfdeVerh && view.zoom > 1.01) {
    const dw = slot ? slot.rect.w : W, dh = slot ? slot.rect.h : H;
    u = berekenUitsnede(view, rw, rh, dw, dh);
  } else u = berekenUitsnede({ zoom: 1, px: .5, py: .5, vullen: false }, rw, rh, rw, rh);
  const schaal = Math.min(1, 4096 / Math.max(u.cw, u.ch));
  const ow = Math.round(u.cw * schaal), oh = Math.round(u.ch * schaal);
  const uu = { ...u, s: schaal, ow, oh, ox: 0, oy: 0 };
  const c = document.createElement('canvas'); c.width = ow; c.height = oh;
  tekenBron(c.getContext('2d'), el, iw, ih, geo, uu, 0, 0, 'none');
  documentModus(c);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  await uploadFoto(blob, basis, 'leesbaar', bronKey, tijd);
  toast('📸 Bord vastgelegd (origineel + leesbare versie)');
  laadFotoStrip();
}
// "scanner-modus": achtergrond egaliseren, tekst donker op wit, verscherpen
function documentModus(c) {
  const w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true });
  const img = x.getImageData(0, 0, w, h), d = img.data, n = w * h;
  const g = new Float32Array(n); let som = 0;
  for (let i = 0; i < n; i++) { const v = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; g[i] = v; som += v; }
  const donker = som / n < 105; // krijtbord / donker scherm -> omkeren
  if (donker) for (let i = 0; i < n; i++) g[i] = 255 - g[i];
  // achtergrond schatten: verkleinen + vervagen
  const k = 8, sw = Math.max(1, Math.round(w / k)), sh = Math.max(1, Math.round(h / k));
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
  const tx = tmp.getContext('2d', { willReadFrequently: true });
  const gi = tx.createImageData(w, h);
  for (let i = 0; i < n; i++) { gi.data[i * 4] = gi.data[i * 4 + 1] = gi.data[i * 4 + 2] = g[i]; gi.data[i * 4 + 3] = 255; }
  tx.putImageData(gi, 0, 0);
  const klein = document.createElement('canvas'); klein.width = sw; klein.height = sh;
  const kx = klein.getContext('2d'); kx.filter = `blur(${Math.max(2, Math.round(Math.max(sw, sh) / 30))}px)`;
  kx.drawImage(tmp, 0, 0, sw, sh);
  const bgc = document.createElement('canvas'); bgc.width = w; bgc.height = h;
  const bx = bgc.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingQuality = 'high'; bx.drawImage(klein, 0, 0, w, h);
  const bg = bx.getImageData(0, 0, w, h).data;
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = Math.min(255, g[i] / Math.max(20, bg[i * 4]) * 245);
  // niveaus: 1% donkerste -> zwart
  const hist = new Uint32Array(256); for (let i = 0; i < n; i++) hist[o[i] | 0]++;
  let acc = 0, lo = 0; for (; lo < 255; lo++) { acc += hist[lo]; if (acc > n * 0.01) break; }
  const hi = 235;
  for (let i = 0; i < n; i++) { let v = (o[i] - lo) / Math.max(1, hi - lo); v = clamp(v, 0, 1); o[i] = Math.pow(v, 1.6) * 255; }
  // verscherpen (unsharp mask, straal 1)
  for (let i = 0; i < n; i++) { gi.data[i * 4] = gi.data[i * 4 + 1] = gi.data[i * 4 + 2] = o[i]; }
  tx.putImageData(gi, 0, 0);
  const bl = document.createElement('canvas'); bl.width = w; bl.height = h;
  const blx = bl.getContext('2d', { willReadFrequently: true }); blx.filter = 'blur(1px)'; blx.drawImage(tmp, 0, 0);
  const bd = blx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < n; i++) { const v = clamp(o[i] + 0.9 * (o[i] - bd[i * 4]), 0, 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
}
$('#btnFoto').addEventListener('click', vastleggen);
async function laadFotoStrip() {
  if (!S.les) { $('#fotoStrip').innerHTML = ''; return; }
  try {
    const m = await api(`/api/lessen/${enc(S.les)}`);
    $('#fotoStrip').innerHTML = m.fotos.slice(-12).reverse().map(f => `<img src="/media/${enc(S.les)}/${f.leesbaar || f.origineel}" data-o="${f.origineel || ''}" data-l="${f.leesbaar || ''}" title="${f.basis}">`).join('');
  } catch { }
}
$('#fotoStrip').addEventListener('click', e => { const i = e.target.closest('img'); if (i) openViewer(S.les, i.dataset.l, i.dataset.o, i.title); });

/* ---------------- afbeeldingviewer met zoom ---------------- */
const VW = { s: 1, x: 0, y: 0, les: '', l: '', o: '', toon: 'l' };
function openViewer(les, leesbaar, origineel, titel) {
  Object.assign(VW, { les, l: leesbaar, o: origineel, toon: leesbaar ? 'l' : 'o' });
  $('#viewerTitel').textContent = titel || '';
  $('#viewer').classList.remove('verborgen');
  laadViewerImg();
}
function laadViewerImg() {
  const p = VW.toon === 'l' ? VW.l : VW.o; const url = `/media/${enc(VW.les)}/${p}`;
  const img = $('#viewerImg'); $('#viewerOpen').href = url;
  img.onload = () => { const r = $('#viewerVeld').getBoundingClientRect(); VW.s = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight); VW.x = (r.width - img.naturalWidth * VW.s) / 2; VW.y = (r.height - img.naturalHeight * VW.s) / 2; zetViewer(); };
  img.src = url;
}
function zetViewer() { $('#viewerImg').style.transform = `translate(${VW.x}px,${VW.y}px) scale(${VW.s})`; }
$('#viewerVeld').addEventListener('wheel', e => {
  e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  const f = Math.pow(1.0012, -e.deltaY), ns = clamp(VW.s * f, 0.02, 40);
  VW.x = mx - (mx - VW.x) * ns / VW.s; VW.y = my - (my - VW.y) * ns / VW.s; VW.s = ns; zetViewer();
}, { passive: false });
{
  let d = null; const veld = $('#viewerVeld');
  veld.addEventListener('pointerdown', e => { d = { x: e.clientX - VW.x, y: e.clientY - VW.y }; veld.setPointerCapture(e.pointerId); });
  veld.addEventListener('pointermove', e => { if (d) { VW.x = e.clientX - d.x; VW.y = e.clientY - d.y; zetViewer(); } });
  veld.addEventListener('pointerup', () => d = null);
  veld.addEventListener('dblclick', laadViewerImg);
}
$('#viewerWissel').addEventListener('click', () => { if (VW.l && VW.o) { VW.toon = VW.toon === 'l' ? 'o' : 'l'; laadViewerImg(); } });
document.addEventListener('click', e => { if (e.target.closest('[data-sluitviewer]')) $('#viewer').classList.add('verborgen'); });

/* ---------------- gsm koppelen (QR) ---------------- */
async function toonKoppel() {
  $('#modalKoppel').classList.remove('verborgen');
  const info = await api('/api/info');
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kaart = g => `<div class="qr ${g.aanbevolen || g.tunnel ? 'top' : ''}">${g.qr}<div><b>${esc(g.naam)}</b>${g.aanbevolen ? ' <span class="chip ok">aanbevolen</span>' : ''}<br>${esc(g.ip)}</div></div>`;
  $('#qrLijst').innerHTML = info.gsm.length ? info.gsm.map(kaart).join('')
    : '<p class="waarsch">Geen bruikbaar netwerk gevonden. Verbind de laptop met wifi, zet de mobiele hotspot aan, of zet hieronder de internetkoppeling aan.</p>';
  const t = info.tunnel;
  $('#tunnelBlok').innerHTML = `
    <label class="sw"><input type="checkbox" id="chkTunnel" ${t.aan ? 'checked' : ''}> <b>Internetkoppeling</b> — werkt ook op school-wifi of 4G, zonder certificaatwaarschuwing</label>
    <p class="tip dim">Status: ${esc(t.status)}${t.fout ? ' — ' + esc(t.fout) : ''}. Het beeld gaat dan via een beveiligde Cloudflare-tunnel (enkel bereikbaar met jouw geheime sleutel in de QR-code). Gebruikt internetdata: ±1–2 GB per lesuur.</p>`;
  $('#chkTunnel').onchange = async e => { await api('/api/tunnel', { method: 'POST', body: { aan: e.target.checked } }).catch(err => toast(err.message)); setTimeout(toonKoppel, 1500); };
  const verborgen = (info.alleNetwerken || []).filter(n => n.virtueel);
  $('#netDiag').textContent = verborgen.length ? 'Verborgen (VPN/virtueel, onbereikbaar voor gsm): ' + verborgen.map(n => `${n.naam} ${n.ip}`).join(', ') : '';
  $('#btnNieuweSleutel').onclick = async () => {
    if (!confirm('Nieuwe gsm-sleutel maken? De gsm verliest de verbinding en oude QR-codes werken niet meer. Scan daarna de nieuwe code.')) return;
    try { await api('/api/gsm/nieuwe-sleutel', { method: 'POST' }); toast('Nieuwe sleutel gemaakt. Scan de nieuwe QR-code.'); toonKoppel(); }
    catch (err) { toast(err.message); }
  };
  if (t.aan && !t.url) setTimeout(() => { if (!$('#modalKoppel').classList.contains('verborgen')) toonKoppel(); }, 3000);
}
$('#btnKoppel').addEventListener('click', toonKoppel);
document.addEventListener('click', e => { const s = e.target.closest('[data-sluit]'); if (s) s.closest('.modal').classList.add('verborgen'); if (e.target.classList.contains('modal')) e.target.classList.add('verborgen'); });
$('#btnHelp').addEventListener('click', () => $('#modalHelp').classList.remove('verborgen'));

/* ---------------- sneltoetsen ---------------- */
document.addEventListener('keydown', e => {
  if (e.target.matches('input[type=text],input:not([type]),textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
  if ($('#view-studio').classList.contains('verborgen')) return;
  if (!$('#viewer').classList.contains('verborgen')) { if (e.key === 'Escape') $('#viewer').classList.add('verborgen'); return; }
  const i = S.inst[S.actief];
  if (/^[1-9]$/.test(e.key)) { const l = LAYOUTS[+e.key - 1]; if (l) zetLayout(l.id); }
  else if (e.key === ' ') { e.preventDefault(); $('#btnRec').click(); }
  else if (e.key === 'm' || e.key === 'M') markeer();
  else if (e.key === 'f' || e.key === 'F') vastleggen();
  else if (e.key === '+' || e.key === '=') { i.zoom = clamp(i.zoom * 1.15, 1, 16); syncSliders(); bewaarInst(); }
  else if (e.key === '-') { i.zoom = clamp(i.zoom / 1.15, 1, 16); syncSliders(); bewaarInst(); }
  else if (e.key === '0') { Object.assign(i, { zoom: 1, px: .5, py: .5 }); syncSliders(); bewaarInst(); }
  else if (e.key.startsWith('Arrow')) {
    e.preventDefault(); const st = 0.04 / i.zoom;
    if (e.key === 'ArrowLeft') i.px -= st; if (e.key === 'ArrowRight') i.px += st; if (e.key === 'ArrowUp') i.py -= st; if (e.key === 'ArrowDown') i.py += st;
    syncSliders(); bewaarInst();
  }
  else if (e.key === 't' || e.key === 'T') {
    if (i.preset === 'tekstmax') Object.assign(i, PRESETS[i._vorige || 'normaal'].v, { preset: i._vorige || 'normaal' });
    else { i._vorige = i.preset && i.preset !== 'tekstmax' ? i.preset : 'normaal'; Object.assign(i, PRESETS.tekstmax.v, { preset: 'tekstmax' }); }
    updateSvgFilter(S.actief); renderInstellingen(); bewaarInst();
  }
});

/* ---------------- tabs ---------------- */
$$('.tab').forEach(t => t.addEventListener('click', () => {
  $$('.tab').forEach(x => x.classList.toggle('actief', x === t));
  $('#view-studio').classList.toggle('verborgen', t.dataset.view !== 'studio');
  $('#view-bib').classList.toggle('verborgen', t.dataset.view !== 'bib');
  if (t.dataset.view === 'bib') window.Bib && Bib.vernieuw();
}));

/* ---------------- start ---------------- */
$('#selPipHoek').value = S.pip.hoek; $('#pipGrootte').value = S.pip.grootte;
$('#selPipHoek').addEventListener('change', e => { S.pip.hoek = e.target.value; opslag.set('pip', S.pip); renderLayouts(); });
$('#pipGrootte').addEventListener('input', e => { S.pip.grootte = +e.target.value; opslag.set('pip', S.pip); renderLayouts(); });
$('#selKwaliteit').value = opslag.get('kwaliteit', '1080'); $('#selKwaliteit').addEventListener('change', e => opslag.set('kwaliteit', e.target.value));
$('#selSplits').value = opslag.get('splits', '60'); $('#selSplits').addEventListener('change', e => opslag.set('splits', e.target.value));
const au = opslag.get('audio', null);
if (au) { $('#chkMicLaptop').checked = au.l; $('#chkMicGsm').checked = au.g; $('#gainLaptop').value = au.gl; $('#gainGsm').value = au.gg; }
document.addEventListener('pointerdown', () => AC && AC.state === 'suspended' && AC.resume());

window.App = { api, toast, enc, fmtT, fmtMB, openViewer, opslag, laadLessen, S };
renderLayouts(); renderInstellingen();
(async () => {
  wsVerbind();
  api('/api/info').then(i => $('#opslagPad').textContent = 'Opslag: ' + i.opslagMap).catch(() => { });
  await laadLessen();
  await startMic();
  if (opslag.get('laptopCam', false)) { $('#chkLaptopCam').checked = true; startLaptopCam(); }
})();
