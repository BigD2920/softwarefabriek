'use strict';
/* SneakPeak — gsm-pagina: camera + micro streamen naar de laptop, scherm wakker houden */
const $ = s => document.querySelector(s);
const sleutel = new URLSearchParams(location.search).get('k') || '';
// Lokaal adres (eigen certificaat) -> browser blokkeert de camera. Is de internetkoppeling actief, ga daarheen.
if (!/\.trycloudflare\.com$/.test(location.hostname)) {
  fetch('/gsm/tunnel?k=' + encodeURIComponent(sleutel)).then(r => r.json()).then(j => { if (j.url) location.replace(j.url); }).catch(() => { });
}
let stream = null, pc = null, ws = null, wakeLock = null, iceWacht = [];
let facing = localStorage.getItem('lr.facing') || 'environment';
let [breedte, hoogte] = (localStorage.getItem('lr.res') || '1920x1080').split('x').map(Number);
let fps = 30, micAan = true, actief = false;
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
// verbindingsmethode: 'auto' (direct, anders via server), 'server' (altijd via server)
let methode = new URLSearchParams(location.search).get('relay') === '1' ? 'server' : (localStorage.getItem('lr.methode') || 'auto');
let fallbackTimer = null, antwoordOntvangen = false;

$('#cam').value = facing; $('#res').value = `${breedte}x${hoogte}`;

/* ---------- duidelijke hulp bij problemen (v1.4.0) ---------- */
const isIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function toonHulp(titel, stappen, technisch) {
  const h = $('#hulp'); h.textContent = '';
  const b = document.createElement('b'); b.textContent = titel; h.append(b);
  const ol = document.createElement('ol');
  for (const s of stappen) { const li = document.createElement('li'); li.textContent = s; ol.append(li); }
  h.append(ol);
  if (technisch) { const sm = document.createElement('small'); sm.textContent = 'Technisch: ' + technisch; h.append(sm); }
  h.classList.remove('verborgen');
  $('#start').classList.remove('verborgen'); $('#live').classList.add('verborgen');
  h.scrollIntoView({ block: 'center' });
  send({ type: 'gsm-probleem', titel, technisch: technisch || '' });
}
const TUNNEL_TIP = 'Zet op je laptop in de studio bij "Gsm koppelen" de Internetkoppeling aan en scan de nieuwe QR-code. Die werkt overal, zonder certificaatwaarschuwing.';
function cameraFout(e) {
  const naam = e && e.name || '';
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return toonHulp('Je browser blokkeert de camera op dit adres', [
      'Dit gebeurt door het eigen certificaat van de laptop.',
      TUNNEL_TIP,
      isIphone ? 'Gebruik op een iPhone Safari.' : 'Gebruik op Android Chrome.'
    ], 'geen veilige context (' + location.host + ')');
  if (naam === 'NotAllowedError' || naam === 'SecurityError')
    return toonHulp('Camera of micro is geweigerd', isIphone
      ? ['Open Instellingen → Safari → Camera en Microfoon → kies "Vraag" of "Sta toe".', 'Herlaad deze pagina en tik op Start camera.', 'Lukt het nog niet? ' + TUNNEL_TIP]
      : ['Tik op het slotje (of ⓘ) links van het adres → Machtigingen → zet Camera en Microfoon aan.', 'Herlaad deze pagina en tik op Start camera.', 'Lukt het nog niet? ' + TUNNEL_TIP], naam);
  if (naam === 'NotReadableError' || naam === 'AbortError')
    return toonHulp('De camera is bezet', ['Sluit andere apps die de camera gebruiken (camera-app, WhatsApp, Teams…).', 'Tik opnieuw op Start camera.'], naam);
  if (naam === 'NotFoundError' || naam === 'OverconstrainedError')
    return toonHulp('Geen geschikte camera gevonden', ['Kies bij Kwaliteit 720p of wissel tussen voor- en achtercamera.', 'Tik opnieuw op Start camera.'], naam);
  toonHulp('De camera kon niet starten', ['Herlaad de pagina en probeer opnieuw.', TUNNEL_TIP], (naam ? naam + ': ' : '') + (e && e.message || e));
}
let wsPogingen = 0, wsOoitOpen = false;
function verbindingFout() {
  const lokaal = !/\.trycloudflare\.com$/.test(location.hostname);
  const stappen = lokaal ? [
    'Staat SneakPeak nog aan op de laptop (zwart venster open)?',
    'Zitten gsm en laptop op hetzelfde wifi? Schoolwifi blokkeert vaak toestellen onderling.',
    TUNNEL_TIP,
    'Of zet op de laptop de Mobiele hotspot aan, verbind je gsm daarmee en scan de QR-code opnieuw.'
  ] : ['Staat SneakPeak nog aan op de laptop, met internet?', 'Scan de QR-code in de studio opnieuw.'];
  if (lokaal && isIphone) stappen.splice(2, 0, 'Op een iPhone werkt de verbinding met het eigen certificaat vaak niet. Gebruik de internetkoppeling.');
  toonHulp('De gsm bereikt de laptop niet', stappen, 'WebSocket naar ' + location.host + ' mislukt na ' + wsPogingen + ' pogingen');
}
function status(t, cls) { const s = $('#status'); s.textContent = t; s.className = 'pil ' + (cls || ''); }
function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

/* ---------- scherm wakker houden ---------- */
async function wakker() {
  if (!('wakeLock' in navigator)) { $('#wake').textContent = '⚠ zet automatische vergrendeling uit'; $('#wake').className = 'pil let'; return false; }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { $('#wake').textContent = '⚠ scherm kan uitgaan'; $('#wake').className = 'pil let'; });
    $('#wake').textContent = '☀ scherm blijft aan'; $('#wake').className = 'pil ok';
    return true;
  } catch (e) { $('#wake').textContent = '⚠ scherm kan uitgaan'; $('#wake').className = 'pil let'; return false; }
}
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !actief) return;
  await wakker();
  // camera kan gestopt zijn toen de app op de achtergrond ging -> herstarten
  if (!stream || stream.getTracks().some(t => t.readyState === 'ended')) { await startCamera(); await onderhandel(); }
});

/* ---------- camera ---------- */
async function startCamera() {
  stream && stream.getTracks().forEach(t => t.stop());
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: facing }, width: { ideal: breedte }, height: { ideal: hoogte }, frameRate: { ideal: fps } },
    audio: { echoCancellation: false, noiseSuppression: $('#ruis').checked, autoGainControl: true, channelCount: 1 }
  });
  const vt = stream.getVideoTracks()[0];
  try { vt.contentHint = 'detail'; } catch { } // scherpte boven vloeiendheid: beter voor tekst
  stream.getAudioTracks().forEach(t => t.enabled = micAan);
  $('#voorbeeld').srcObject = stream;
  vt.addEventListener('ended', () => status('Camera gestopt', 'fout'));
  stuurCaps();
}
function stuurCaps() {
  const vt = stream && stream.getVideoTracks()[0]; if (!vt) return;
  let caps = {}; try { caps = vt.getCapabilities ? vt.getCapabilities() : {}; } catch { }
  const s = vt.getSettings();
  const keep = ['zoom', 'torch', 'focusMode', 'focusDistance', 'exposureMode', 'exposureCompensation', 'whiteBalanceMode', 'colorTemperature'];
  const c = {}, st = {};
  for (const k of keep) { if (caps[k] !== undefined) c[k] = caps[k]; if (s[k] !== undefined) st[k] = s[k]; }
  Object.assign(st, { width: s.width, height: s.height, frameRate: s.frameRate });
  send({ type: 'caps', caps: c, settings: st, label: vt.label });
}

/* ---------- verbinding ---------- */
function verbindWS() {
  ws = new WebSocket(`wss://${location.host}/ws?rol=gsm&k=${encodeURIComponent(sleutel)}`);
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => { wsOoitOpen = true; wsPogingen = 0; $('#hulp').classList.add('verborgen'); if (actief) { $('#start').classList.add('verborgen'); $('#live').classList.remove('verborgen'); } status('Verbinden met laptop…', 'let'); onderhandel(); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } onBericht(m); };
  ws.onclose = ev => {
    stopRelay();
    status(ev.code === 4003 ? 'Geen toegang — scan de QR-code opnieuw' : 'Laptop niet bereikbaar — opnieuw proberen…', 'fout');
    if (ev.code === 4003) toonHulp('Geen toegang', ['De gsm-sleutel is vernieuwd of verkeerd.', 'Open in de studio "Gsm koppelen" en scan de QR-code opnieuw.'], 'code 4003');
    if (ev.code !== 4000 && ev.code !== 4003) {
      if (++wsPogingen === 3 && !wsOoitOpen) verbindingFout();
      setTimeout(verbindWS, 2000);
    }
  };
}
async function onderhandel() {
  if (!stream || !ws || ws.readyState !== 1) return;
  if (pc) try { pc.close(); } catch { }
  pc = null; iceWacht = []; clearTimeout(fallbackTimer); antwoordOntvangen = false;
  if (methode === 'server') { herstartRelay(); return; }
  stopRelay();
  pc = new RTCPeerConnection({ iceServers: ICE });
  const dezePc = pc;
  fallbackTimer = setTimeout(() => {
    if (pc !== dezePc || pc.connectionState === 'connected') return;
    if (antwoordOntvangen) { status('Directe verbinding lukt niet — via server…', 'let'); try { pc.close(); } catch { } pc = null; startRelay(); }
    else status('Wacht op de studio — open SneakPeak op je laptop', 'let');
  }, 7000);
  pc.onicecandidate = e => e.candidate && send({ type: 'ice', c: e.candidate });
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (pc !== dezePc) return;
    if (s === 'connected') { clearTimeout(fallbackTimer); stopRelay(); status('● Verbonden met laptop (direct)', 'ok'); stuurCaps(); stuurStatus(); }
    else if (s === 'connecting') status('Verbinden met laptop…', 'let');
    else if (s === 'failed') { status('Directe verbinding mislukt — via server…', 'let'); try { pc.close(); } catch { } pc = null; startRelay(); }
    else if (s === 'disconnected') { status('Verbinding weg — wachten…', 'let'); setTimeout(() => { if (pc === dezePc && pc.connectionState === 'disconnected') onderhandel(); }, 5000); }
  };
  for (const t of stream.getTracks()) pc.addTrack(t, stream);
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  for (const sender of pc.getSenders()) {
    if (!sender.track || sender.track.kind !== 'video') continue;
    try {
      const p = sender.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = 8_000_000; // lokaal netwerk: ruim, voor leesbare tekst
      p.degradationPreference = 'maintain-resolution';
      await sender.setParameters(p);
    } catch { }
  }
  send({ type: 'offer', sdp: pc.localDescription });
}
async function onBericht(m) {
  try {
    switch (m.type) {
      case 'hallo': await onderhandel(); break;
      case 'relay-vraag': if (relay.rec) herstartRelay(); else await onderhandel(); break;
      case 'answer': if (!pc) break; antwoordOntvangen = true; await pc.setRemoteDescription(m.sdp); for (const c of iceWacht) pc.addIceCandidate(c).catch(() => { }); iceWacht = []; break;
      case 'ice': if (pc && pc.remoteDescription) pc.addIceCandidate(m.c).catch(() => { }); else iceWacht.push(m.c); break;
      case 'cam': await camInstelling(m.naam, m.waarde); break;
      case 'kwaliteit': breedte = m.breedte; hoogte = m.hoogte; fps = m.fps; localStorage.setItem('lr.res', `${breedte}x${hoogte}`); await vervangVideo(); break;
      case 'wissel': facing = facing === 'environment' ? 'user' : 'environment'; localStorage.setItem('lr.facing', facing); await vervangVideo(); break;
      case 'foto': await neemFoto(m); break;
    }
  } catch (e) { send({ type: m.type === 'foto' ? 'foto-fout' : 'fout', fout: String(e.message || e) }); }
}
async function camInstelling(naam, waarde) {
  const vt = stream.getVideoTracks()[0];
  const adv = { [naam]: waarde };
  if (naam === 'focusDistance') adv.focusMode = 'manual';
  if (naam === 'colorTemperature') adv.whiteBalanceMode = 'manual';
  if (naam === 'exposureCompensation' && vt.getSettings().exposureMode === 'manual') adv.exposureMode = 'continuous';
  await vt.applyConstraints({ advanced: [adv] });
  stuurCaps();
}
async function vervangVideo() {
  const oud = stream.getVideoTracks()[0];
  const nieuw = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: breedte }, height: { ideal: hoogte }, frameRate: { ideal: fps } } })).getVideoTracks()[0];
  try { nieuw.contentHint = 'detail'; } catch { }
  stream.removeTrack(oud); oud.stop(); stream.addTrack(nieuw);
  const sender = pc && pc.getSenders().find(s => s.track && s.track.kind === 'video' || s.track === oud);
  if (relay.rec) herstartRelay();
  else if (sender) await sender.replaceTrack(nieuw); else await onderhandel();
  $('#voorbeeld').srcObject = stream;
  stuurCaps();
}
/* ---------- verbinding via de server (werkt ook als directe verbinding geblokkeerd is) ---------- */
const relay = { rec: null, mime: '' };
function kiesRelayMime() {
  for (const m of ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a', 'video/mp4'])
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
function startRelay() {
  if (relay.rec || !stream || !ws || ws.readyState !== 1) return;
  if (!window.MediaRecorder) { status('Deze browser kan niet via de server streamen', 'fout'); return; }
  const kwal = hoogte >= 1080 ? 2_500_000 : 1_500_000;
  const rec = new MediaRecorder(stream, { mimeType: kiesRelayMime() || undefined, videoBitsPerSecond: kwal, audioBitsPerSecond: 96_000 });
  relay.rec = rec; relay.mime = rec.mimeType;
  send({ type: 'relay-init', mime: rec.mimeType, breedte, hoogte });
  rec.ondataavailable = e => {
    if (!e.data || !e.data.size || relay.rec !== rec || !ws || ws.readyState !== 1) return;
    if (ws.bufferedAmount > 12e6) { herstartRelay(); return; } // netwerk te traag: opnieuw beginnen i.p.v. achterstand opbouwen
    ws.send(e.data);
  };
  rec.start(500);
  status('● Verbonden met laptop (via server)', 'ok'); stuurCaps(); stuurStatus();
}
function stopRelay() { const r = relay.rec; relay.rec = null; if (r && r.state !== 'inactive') try { r.stop(); } catch { } }
function herstartRelay() { stopRelay(); setTimeout(startRelay, 300); }
function zetMethode(m) {
  methode = m; localStorage.setItem('lr.methode', m);
  $('#btnMethode').textContent = m === 'server' ? '🔁 via server' : '🔁 automatisch';
  onderhandel();
}

async function neemFoto(m) {
  const vt = stream.getVideoTracks()[0];
  let blob = null;
  if ('ImageCapture' in window) {
    try { blob = await new ImageCapture(vt).takePhoto(); } catch { blob = null; }
  }
  if (!blob) {
    const v = $('#voorbeeld'), c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95));
  }
  const r = await fetch(`/api/lessen/${encodeURIComponent(m.les)}/foto`, {
    method: 'POST', body: blob,
    headers: { 'content-type': blob.type || 'image/jpeg', 'x-basis': m.basis, 'x-soort': 'origineel', 'x-bron': 'gsm', 'x-tijd': m.tijd ?? '' }
  });
  if (!r.ok) throw new Error('upload mislukt (' + r.status + ')');
  flits();
}
function flits() { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:.7;z-index:20;transition:opacity .4s'; document.body.appendChild(d); requestAnimationFrame(() => d.style.opacity = 0); setTimeout(() => d.remove(), 450); }

/* ---------- status (batterij) ---------- */
let batterij = null;
async function stuurStatus() {
  try { if (!batterij && navigator.getBattery) batterij = await navigator.getBattery(); } catch { }
  send({ type: 'status', batterij: batterij ? batterij.level : null, laden: batterij ? batterij.charging : null, wakeLock: !!(wakeLock && !wakeLock.released) });
}
setInterval(() => actief && stuurStatus(), 20000);

/* ---------- UI ---------- */
$('#btnStart').addEventListener('click', async () => {
  facing = $('#cam').value; [breedte, hoogte] = $('#res').value.split('x').map(Number);
  localStorage.setItem('lr.facing', facing); localStorage.setItem('lr.res', $('#res').value);
  $('#hulp').classList.add('verborgen');
  if (!window.isSecureContext || !navigator.mediaDevices) return cameraFout(null);
  try { await startCamera(); }
  catch (e) { return cameraFout(e); }
  actief = true;
  $('#start').classList.add('verborgen'); $('#live').classList.remove('verborgen');
  await wakker();
  verbindWS();
});
$('#btnWissel').addEventListener('click', () => onBericht({ type: 'wissel' }));
$('#btnMethode').textContent = methode === 'server' ? '🔁 via server' : '🔁 automatisch';
$('#btnMethode').addEventListener('click', () => zetMethode(methode === 'server' ? 'auto' : 'server'));
$('#btnMute').addEventListener('click', () => {
  micAan = !micAan; stream.getAudioTracks().forEach(t => t.enabled = micAan);
  $('#btnMute').textContent = micAan ? '🎙 aan' : '🔇 uit';
});
$('#btnDim').addEventListener('click', () => { $('#dim').classList.remove('verborgen'); verschuifDimTekst(); });
let tik = 0;
$('#dim').addEventListener('click', () => { if (++tik >= 2) { $('#dim').classList.add('verborgen'); tik = 0; } setTimeout(() => tik = 0, 600); });
// tekst op het zwarte scherm traag laten verschuiven (tegen inbranden)
function verschuifDimTekst() { const t = $('#dimTekst'); t.style.transform = `translate(${(Math.random() - .5) * 200}px,${(Math.random() - .5) * 400}px)`; }
setInterval(() => !$('#dim').classList.contains('verborgen') && verschuifDimTekst(), 30000);
