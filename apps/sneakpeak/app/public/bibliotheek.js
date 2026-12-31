'use strict';
/* SneakPeak — Bibliotheek: delen ordenen, samenvoegen, transcriptie, samenvatting */
window.Bib = (() => {
  const { api, toast, enc, fmtT, fmtMB, openViewer, opslag } = window.App;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let gekozen = opslag.get('bibLes', '');
  let meta = null, jobs = {}, segmenten = [];

  /* ---------- studiepakket voor StudyBuddy (D-017) ---------- */
  async function pakket(id, titel) {
    const p = await api('/api/studiepakket' + (id ? `?les=${enc(id)}` : ''));
    if (!p.items.length) { toast('Nog geen lessen met een samenvatting. Maak eerst een samenvatting (✨).', 6000); return; }
    const basis = id ? (titel || 'les') : `lessen ${new Date().toISOString().slice(0, 10)}`;
    const naam = String(basis).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) + '.studiepakket.json';
    const url = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2) + '\n'], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = naam; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    const zonder = p.items.filter(i => !i.samenvatting).length;
    toast(`📦 ${naam} staat in je Downloads (${p.items.length} ${p.items.length === 1 ? 'les' : 'lessen'}${zonder ? ', zonder samenvatting' : ''}). Open StudyBuddy → ⚙ → 📥 en kies dit bestand.`, 8000);
  }
  document.addEventListener('click', e => { if (e.target.id === 'btnBibPakket') pakket('').catch(err => toast(err.message, 6000)); });

  async function vernieuw(kies) {
    if (kies) gekozen = kies;
    const lessen = await api('/api/lessen').catch(() => []);
    $('#bibLessen').innerHTML = lessen.map(l => `
      <div class="les-kaart ${l.id === gekozen ? 'actief' : ''}" data-id="${esc(l.id)}">
        <b>${esc(l.titel)}</b><span class="dim">${esc(l.vak)} · ${new Date(l.aangemaakt).toLocaleDateString('nl-BE')}</span>
        <div class="chips"><span class="chip">${l.delen} deel${l.delen === 1 ? '' : 'en'} · ${fmtT(l.duur)}</span>
        ${l.aflevering ? '<span class="chip ok">🎬 aflevering</span>' : ''}${l.transcript ? '<span class="chip ok">📝 tekst</span>' : ''}${l.samenvatting ? '<span class="chip ok">✨ samenvatting</span>' : ''}</div>
      </div>`).join('') || '<p class="dim">Nog geen lessen.</p>';
    if (gekozen && lessen.some(l => l.id === gekozen)) await toonDetail(gekozen);
  }
  $('#bibLessen').addEventListener('click', e => { const k = e.target.closest('.les-kaart'); if (k) { gekozen = k.dataset.id; opslag.set('bibLes', gekozen); vernieuw(); } });

  async function toonDetail(id) {
    meta = await api(`/api/lessen/${enc(id)}`);
    const lopend = await api(`/api/jobs?les=${enc(id)}`).catch(() => []);
    for (const j of lopend) if (j.status === 'bezig') volgJob(j);
    const media = f => `/media/${enc(id)}/${f.split('/').map(enc).join('/')}`;
    const actieveDelen = meta.delen.filter(p => p.actief !== false);
    const totaal = actieveDelen.reduce((a, p) => a + (p.duur || 0), 0);
    let transcript = '', samenvatting = '';
    if (meta.transcript) {
      segmenten = await fetch(media('transcript.json')).then(r => r.ok ? r.json() : []).catch(() => []);
    } else segmenten = [];
    if (meta.samenvatting) samenvatting = await fetch(media('samenvatting.md')).then(r => r.text()).catch(() => '');

    $('#bibDetail').innerHTML = `
      <div class="detail-kop">
        <input id="dTitel" value="${esc(meta.titel)}" title="Klik om te hernoemen">
        <button class="knop ghost" id="dOpenMap">📂 Map openen</button>
      </div>

      <div class="blok">
        <h3>🎞 Opnames (${meta.delen.length}) · ${fmtT(totaal)}</h3>
        <table class="delen"><tr><th></th><th>Bestand</th><th>Naam</th><th>Duur</th><th>Grootte</th><th>Mee in aflevering</th><th></th></tr>
        ${meta.delen.map((p, i) => `<tr data-b="${esc(p.bestand)}">
          <td style="white-space:nowrap"><button class="knop klein ghost" data-op="${i}" ${i ? '' : 'disabled'}>↑</button><button class="knop klein ghost" data-neer="${i}" ${i < meta.delen.length - 1 ? '' : 'disabled'}>↓</button></td>
          <td><a href="#" data-speel="${esc(p.bestand)}">${esc(p.bestand)}</a>${p.bron === 'studio' && !p.einde ? ' <span class="chip" title="Opname werd niet netjes gestopt (bv. browser gesloten). Het bestand is meestal toch bruikbaar.">onderbroken</span>' : ''}</td>
          <td><input type="text" data-label value="${esc(p.label || '')}" placeholder="bv. deel na de pauze"></td>
          <td>${fmtT(p.duur || 0)}</td><td>${fmtMB(p.bytes || 0)}</td>
          <td><input type="checkbox" data-actief ${p.actief !== false ? 'checked' : ''}></td>
          <td><button class="knop klein ghost" data-weg title="Naar _prullenbak verplaatsen">🗑</button></td></tr>`).join('')}
        </table>
        <div class="dropzone" id="dDrop">⬇ Sleep hier extra opnames (bv. een video van je gsm-camera-app) om ze toe te voegen — of <label style="color:var(--acc);cursor:pointer">kies bestanden<input type="file" id="dFile" multiple accept="video/*,audio/*" hidden></label></div>
        <div class="rij" style="margin-top:.7rem;gap:.5rem;flex-wrap:wrap">
          <select id="dFormaat"><option value="mp4">MP4 (werkt overal, hercoderen)</option><option value="webm">WebM (snel, zonder hercoderen)</option></select>
          <button class="knop prim" id="dSamen">🎬 Samenvoegen tot 1 aflevering</button>
          <button class="knop" id="dTrans">📝 Transcriberen</button>
          <button class="knop" id="dSamenvat">✨ Samenvatten</button>
          <button class="knop ghost" id="dPrompt" title="Kopieer transcript + instructies en plak in Claude">📋 Prompt kopiëren</button>
          <button class="knop ghost" id="dPakket" title="Samenvatting, markeringen en notities als studiepakket voor StudyBuddy">📦 Naar StudyBuddy</button>
        </div>
        <div id="dJobs"></div>
      </div>

      <div class="speler-grid">
        <div class="blok">
          <h3>▶ ${meta.aflevering ? 'Aflevering: ' + esc(meta.aflevering) : 'Speler'}</h3>
          <div class="zoom-video" id="zv"><video id="dVideo" controls preload="metadata" ${meta.aflevering ? `src="${media(meta.aflevering)}"` : (meta.delen[0] ? `src="${media(meta.delen[0].bestand)}"` : '')}></video></div>
          <div class="slider"><label>Zoom</label><input type="range" id="zvZoom" min="1" max="8" step="0.05" value="1"><output id="zvZoomO">1×</output></div>
          <div class="slider"><label>Helderheid</label><input type="range" id="zvHelder" min=".5" max="2" step=".01" value="1"><output></output></div>
          <div class="slider"><label>Contrast</label><input type="range" id="zvContrast" min=".5" max="3" step=".01" value="1"><output></output></div>
          <div class="slider"><label>Snelheid</label><input type="range" id="zvSpeed" min=".5" max="2.5" step=".25" value="1"><output>1×</output></div>
          <p class="tip dim">Scroll op de video om in te zoomen, sleep om te verschuiven, dubbelklik om te resetten.</p>
        </div>
        <div class="blok">
          <h3>📝 Transcriptie ${segmenten.length ? `<input id="dZoek" placeholder="zoeken…" style="float:right;width:160px">` : ''}</h3>
          <div class="transcript" id="dTranscript">${segmenten.length ? '' : '<p class="dim">Nog geen transcriptie. Klik op “Transcriberen”. Dit gebeurt volledig op je laptop (eerste keer wordt het spraakmodel gedownload).</p>'}</div>
        </div>
      </div>

      <div class="blok"><h3>✨ Samenvatting</h3>
        <div class="md" id="dSamenvatting">${samenvatting ? md(samenvatting) : '<p class="dim">Nog geen samenvatting. Met een Claude API-sleutel in <code>config.json</code> maakt de knop “Samenvatten” ze automatisch. Zonder sleutel: “Prompt kopiëren” → plakken in Claude → antwoord hieronder plakken.</p>'}</div>
        <details class="sub"><summary>Samenvatting zelf plakken / bewerken</summary><textarea id="dPlak" rows="8" style="width:100%">${esc(samenvatting)}</textarea><button class="knop klein" id="dPlakOk">Opslaan</button></details>
      </div>

      <div class="blok"><h3>📸 Bordfoto's (${meta.fotos.length})</h3>
        <div class="fotos-grid">${meta.fotos.map(f => `<img src="${media(f.leesbaar || f.origineel)}" data-l="${esc(f.leesbaar || '')}" data-o="${esc(f.origineel || '')}" title="${esc(f.basis)}" loading="lazy">`).join('') || '<p class="dim">Geen foto\'s. Gebruik “📸 Bord vastleggen” (toets F) tijdens de les.</p>'}</div>
      </div>

      <div class="blok"><h3>📍 Markeringen &amp; notities</h3>
        ${meta.markeringen.length ? '<ul>' + meta.markeringen.map(m => `<li><b>${fmtT(m.tijd)}</b> in ${esc(m.deel)} — ${esc(m.tekst || '(markering)')}</li>`).join('') + '</ul>' : '<p class="dim">Geen markeringen.</p>'}
        <textarea id="dNotities" rows="4" style="width:100%" placeholder="Eigen notities bij deze les (worden meegenomen in de samenvatting)…">${esc(meta.notities || '')}</textarea>
      </div>`;
    if (segmenten.length) toonTranscript();
    koppelSpeler();
    toonJobs();
  }

  /* ---------- transcript ---------- */
  function toonTranscript(zoek) {
    const q = (zoek || '').trim().toLowerCase();
    let html = '', vorigDeel = null, alinea = [], start = null;
    const hl = t => q ? esc(t).replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark>${m}</mark>`) : esc(t);
    const flush = () => { if (alinea.length) html += `<p data-t="${start}"><span class="ts" data-t="${start}">${fmtT(start)}</span>${alinea.map(hl).join(' ')}</p>`; alinea = []; start = null; };
    for (const s of segmenten) {
      if (q && !s.tekst.toLowerCase().includes(q)) continue;
      if (s.deel !== vorigDeel) { flush(); html += `<h4>${esc(s.deel)}</h4>`; vorigDeel = s.deel; }
      if (start == null) start = s.start;
      alinea.push(s.tekst);
      if (q || (s.start - start > 30 && /[.?!]$/.test(s.tekst))) flush();
    }
    flush();
    $('#dTranscript').innerHTML = html || '<p class="dim">Niets gevonden.</p>';
  }

  /* ---------- speler met zoom ---------- */
  function koppelSpeler() {
    const v = $('#dVideo'), box = $('#zv'); if (!v) return;
    const Z = { s: 1, x: 0, y: 0 };
    const zet = () => {
      const r = box.getBoundingClientRect();
      Z.x = Math.min(0, Math.max(r.width - r.width * Z.s, Z.x)); Z.y = Math.min(0, Math.max(r.height - r.height * Z.s, Z.y));
      v.style.transform = `translate(${Z.x}px,${Z.y}px) scale(${Z.s})`;
      $('#zvZoom').value = Z.s; $('#zvZoomO').textContent = Z.s.toFixed(1) + '×';
      v.controls = Z.s === 1;
    };
    box.addEventListener('wheel', e => {
      e.preventDefault(); const r = box.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const ns = Math.min(8, Math.max(1, Z.s * Math.pow(1.0012, -e.deltaY)));
      Z.x = mx - (mx - Z.x) * ns / Z.s; Z.y = my - (my - Z.y) * ns / Z.s; Z.s = ns; zet();
    }, { passive: false });
    let d = null;
    box.addEventListener('pointerdown', e => { if (Z.s > 1) { d = { x: e.clientX - Z.x, y: e.clientY - Z.y }; box.setPointerCapture(e.pointerId); } });
    box.addEventListener('pointermove', e => { if (d) { Z.x = e.clientX - d.x; Z.y = e.clientY - d.y; zet(); } });
    box.addEventListener('pointerup', () => d = null);
    box.addEventListener('dblclick', () => { Z.s = 1; Z.x = Z.y = 0; zet(); });
    $('#zvZoom').addEventListener('input', e => { const r = box.getBoundingClientRect(), ns = +e.target.value; Z.x = r.width / 2 - (r.width / 2 - Z.x) * ns / Z.s; Z.y = r.height / 2 - (r.height / 2 - Z.y) * ns / Z.s; Z.s = ns; zet(); });
    const filt = () => { v.style.filter = `brightness(${$('#zvHelder').value}) contrast(${$('#zvContrast').value})`; };
    ['#zvHelder', '#zvContrast'].forEach(s => $(s).addEventListener('input', e => { e.target.nextElementSibling.textContent = Math.round(e.target.value * 100) + '%'; filt(); }));
    $('#zvSpeed').addEventListener('input', e => { v.playbackRate = +e.target.value; e.target.nextElementSibling.textContent = e.target.value + '×'; });
    // transcript volgen tijdens afspelen (enkel bij aflevering: tijden lopen dan gelijk)
    v.addEventListener('timeupdate', () => {
      if (!meta.aflevering) return;
      const ps = [...document.querySelectorAll('#dTranscript p[data-t]')];
      let nu = null; for (const p of ps) { if (+p.dataset.t <= v.currentTime) nu = p; else break; }
      ps.forEach(p => p.classList.toggle('nu', p === nu));
    });
  }
  function springNaar(t) {
    const v = $('#dVideo');
    if (meta.aflevering) { v.currentTime = t; v.play(); return; }
    // geen aflevering: juiste deel zoeken
    let rest = t;
    for (const p of meta.delen.filter(x => x.actief !== false)) {
      if (rest < (p.duur || 0) + 0.5) { const src = `/media/${enc(meta.id)}/${enc(p.bestand)}`; if (!v.src.endsWith(enc(p.bestand))) v.src = src; v.addEventListener('loadedmetadata', () => { v.currentTime = rest; v.play(); }, { once: true }); if (v.readyState >= 1) { v.currentTime = rest; v.play(); } return; }
      rest -= p.duur || 0;
    }
  }

  /* ---------- jobs ---------- */
  function volgJob(job) {
    jobs[job.id] = job; toonJobs();
    if (job.status !== 'bezig') return;
    setTimeout(async () => { try { const j = await api('/api/jobs/' + job.id); if (j.status === 'bezig') volgJob(j); else onJob(j); } catch { } }, 1500);
  }
  function onJob(job) {
    const was = jobs[job.id]; jobs[job.id] = job; toonJobs();
    if (job.status === 'klaar' && (!was || was.status === 'bezig')) { toast(`✓ ${job.soort} klaar`); if (job.les === gekozen) setTimeout(() => vernieuw(), 300); }
    if (job.status === 'fout' && (!was || was.status === 'bezig')) toast(`✗ ${job.soort} mislukt: ${job.fout}`, 8000);
  }
  function toonJobs() {
    const el = $('#dJobs'); if (!el) return;
    el.innerHTML = Object.values(jobs).filter(j => j.les === gekozen && (j.status === 'bezig' || Date.now() - j.start < 600000)).map(j => `
      <div class="job"><b>${esc(j.soort)}</b> — ${j.status === 'fout' ? `<span style="color:var(--rood)">${esc(j.fout)}</span>` : esc(j.bericht)}
      ${j.status === 'bezig' ? `<progress value="${j.voortgang}" max="1"></progress>` : ''}</div>`).join('');
  }

  /* ---------- acties ---------- */
  document.addEventListener('click', async e => {
    if (!e.target.closest('#bibDetail')) return;
    const t = e.target, id = gekozen;
    const rij = t.closest('tr[data-b]');
    try {
      if (t.dataset.op !== undefined || t.dataset.neer !== undefined) {
        const i = +(t.dataset.op ?? t.dataset.neer), j = t.dataset.op !== undefined ? i - 1 : i + 1;
        const v = meta.delen.map(p => p.bestand);[v[i], v[j]] = [v[j], v[i]];
        await api(`/api/lessen/${enc(id)}`, { method: 'PATCH', body: { volgorde: v } }); vernieuw();
      } else if (t.dataset.weg !== undefined && rij) {
        if (confirm(`"${rij.dataset.b}" naar de prullenbak-map verplaatsen?`)) { await api(`/api/lessen/${enc(id)}/delen/${enc(rij.dataset.b)}`, { method: 'DELETE' }); vernieuw(); }
      } else if (t.dataset.speel) {
        e.preventDefault(); const v = $('#dVideo'); v.src = `/media/${enc(id)}/${enc(t.dataset.speel)}`; v.play();
      } else if (t.classList.contains('ts')) springNaar(+t.dataset.t);
      else if (t.id === 'dPakket') await pakket(id, meta && meta.titel);
      else if (t.id === 'dOpenMap') api(`/api/lessen/${enc(id)}/openmap`, { method: 'POST', body: {} });
      else if (t.id === 'dSamen') volgJob(await api(`/api/lessen/${enc(id)}/samenvoegen`, { method: 'POST', body: { formaat: $('#dFormaat').value } }));
      else if (t.id === 'dTrans') volgJob(await api(`/api/lessen/${enc(id)}/transcriberen`, { method: 'POST', body: {} }));
      else if (t.id === 'dSamenvat') volgJob(await api(`/api/lessen/${enc(id)}/samenvatten`, { method: 'POST', body: {} }));
      else if (t.id === 'dPrompt') {
        const { prompt } = await api(`/api/lessen/${enc(id)}/samenvatting-prompt`);
        await navigator.clipboard.writeText(prompt);
        toast('📋 Gekopieerd — plak in je AI-chat naar keuze en plak het antwoord terug bij “Samenvatting zelf plakken”.', 6000);
      } else if (t.id === 'dPlakOk') { await api(`/api/lessen/${enc(id)}/samenvatting`, { method: 'POST', body: { tekst: $('#dPlak').value } }); vernieuw(); }
      else if (t.matches('.fotos-grid img')) openViewer(id, t.dataset.l, t.dataset.o, t.title);
    } catch (err) { toast(err.message, 6000); }
  });
  document.addEventListener('change', async e => {
    if (!e.target.closest('#bibDetail')) return;
    const t = e.target, rij = t.closest('tr[data-b]'), id = gekozen;
    try {
      if (t.id === 'dTitel') { await api(`/api/lessen/${enc(id)}`, { method: 'PATCH', body: { titel: t.value } }); }
      else if (t.id === 'dNotities') { await api(`/api/lessen/${enc(id)}`, { method: 'PATCH', body: { notities: t.value } }); toast('Notities bewaard'); }
      else if (rij && t.dataset.label !== undefined) await api(`/api/lessen/${enc(id)}`, { method: 'PATCH', body: { deel: { bestand: rij.dataset.b, label: t.value } } });
      else if (rij && t.dataset.actief !== undefined) { await api(`/api/lessen/${enc(id)}`, { method: 'PATCH', body: { deel: { bestand: rij.dataset.b, actief: t.checked } } }); }
      else if (t.id === 'dFile') await importeer([...t.files]);
    } catch (err) { toast(err.message, 6000); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'dZoek') toonTranscript(e.target.value); });
  document.addEventListener('dragover', e => { const d = e.target.closest('#dDrop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  document.addEventListener('dragleave', e => { const d = e.target.closest('#dDrop'); if (d) d.classList.remove('over'); });
  document.addEventListener('drop', e => { const d = e.target.closest('#dDrop'); if (d) { e.preventDefault(); d.classList.remove('over'); importeer([...e.dataTransfer.files]); } });
  async function importeer(files) {
    for (const f of files) {
      toast(`⬆ ${f.name} toevoegen…`);
      const r = await fetch(`/api/lessen/${enc(gekozen)}/import`, { method: 'POST', body: f, headers: { 'x-bestandsnaam': encodeURIComponent(f.name) } });
      if (!r.ok) toast('Import mislukt: ' + f.name);
    }
    vernieuw();
  }

  /* ---------- mini-markdown ---------- */
  function md(src) {
    const lines = esc(src).split('\n'); let out = '', inList = null, inCode = false, tabel = [];
    const inl = s => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
    const sluitLijst = () => { if (inList) { out += `</${inList}>`; inList = null; } };
    const sluitTabel = () => { if (tabel.length) { const rows = tabel.filter(r => !/^\|?\s*:?-{2,}/.test(r)); out += '<table>' + rows.map((r, i) => '<tr>' + r.replace(/^\||\|$/g, '').split('|').map(c => i ? `<td>${inl(c.trim())}</td>` : `<th>${inl(c.trim())}</th>`).join('') + '</tr>').join('') + '</table>'; tabel = []; } };
    for (const l of lines) {
      if (l.startsWith('```')) { sluitLijst(); sluitTabel(); out += inCode ? '</pre>' : '<pre>'; inCode = !inCode; continue; }
      if (inCode) { out += l + '\n'; continue; }
      if (/^\s*\|/.test(l)) { sluitLijst(); tabel.push(l.trim()); continue; } else sluitTabel();
      let m;
      if ((m = /^(#{1,4})\s+(.*)/.exec(l))) { sluitLijst(); out += `<h${m[1].length + 1}>${inl(m[2])}</h${m[1].length + 1}>`; }
      else if ((m = /^\s*[-*]\s+(.*)/.exec(l))) { if (inList !== 'ul') { sluitLijst(); out += '<ul>'; inList = 'ul'; } out += `<li>${inl(m[1])}</li>`; }
      else if ((m = /^\s*\d+[.)]\s+(.*)/.exec(l))) { if (inList !== 'ol') { sluitLijst(); out += '<ol>'; inList = 'ol'; } out += `<li>${inl(m[1])}</li>`; }
      else if (!l.trim()) sluitLijst();
      else { sluitLijst(); out += `<p>${inl(l)}</p>`; }
    }
    sluitLijst(); sluitTabel(); if (inCode) out += '</pre>';
    return out;
  }

  return { vernieuw, onJob, onLesGewijzigd: id => { if (id === gekozen && !$('#view-bib').classList.contains('verborgen')) vernieuw(); } };
})();
