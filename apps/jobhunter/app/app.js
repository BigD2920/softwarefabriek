{
const VERSIE = '0.4.0', DATUM = '2026-12-21';
const NIEUW = ['Goedkeuren: per vacature één kaart met score, reden, reistijd, CV en brief. Eén tik op Goedkeuren of Afwijzen.', 'JobHunter verstuurt zelf geen e-mails meer. Goedkeuren zet een concept in je Gmail met je CV en brief erbij; jij drukt daar op Verzenden.', 'Vaste stappen per vacature: nieuw, gescoord, brief klaar, goedgekeurd, verstuurd, antwoord. Je ziet altijd wat de volgende stap is.', 'Weekoverzicht op Vandaag: nieuwe vacatures, sterke kandidaten, verstuurd en antwoorden, met de vorige weken erbij.', 'Meerdere brieven in één keer laten schrijven. Vacatures die sterk op elkaar lijken worden niet dubbel aangevinkt.', 'Alle platformen op één plek: de scan leest nu ook rechtstreeks VDAB, Randstad/Tempo-Team, Actief, Accent, Manpower, ictjob en StepStone, naast je jobalerts van Indeed, LinkedIn en Jobat.', 'Filter op Vandaag per site.', 'Plak een vacaturelink: JobHunter maakt meteen een motivatiebrief én een mailtekst.', 'Solliciteren via de website in 3 stappen: vacature openen, brief en mailtekst kopiëren, brief als PDF bewaren.', 'Per e-mail: de mailtekst gaat in de mail, je CV en je brief (PDF) als bijlage.', 'In het 🔄-paneel: JobHunter installeren als app op je computer.', 'Eerste versie: vacatures uit je jobalerts (VDAB, Indeed, LinkedIn, Jobat, Accent), score en filters, sollicitatiepakket met Nagelezen → Versturen, opvolging, spontane sollicitaties, gesprek oefenen en meldingen.'];
const GMAIL = 'Gmail', DRIVE = 'Google Drive';
const AFZ = { 'no-reply@vdab.be': 'VDAB', 'donotreply@match.indeed.com': 'Indeed', 'jobalerts-noreply@linkedin.com': 'LinkedIn', 'jobat@jobs.jobat.be': 'Jobat', 'jobs@slgnt.accentjobs.be': 'Accent' };
// Vaste statusflow. De fase wordt afgeleid uit de bewaarde velden (status, brief, nagelezen), zodat oude gegevens en de geplande scan blijven werken.
const FASEN = [['nieuw', 'Nieuw'], ['gescoord', 'Gescoord'], ['brief', 'Brief klaar'], ['goedgekeurd', 'Goedgekeurd'], ['verstuurd', 'Verstuurd'], ['antwoord', 'Antwoord']];
const KEUZES = [['brief', 'Brief klaar'], ['goedgekeurd', 'Goedgekeurd'], ['verstuurd', 'Verstuurd'], ['reactie', 'Antwoord: reactie'], ['gesprek', 'Antwoord: gesprek'], ['afwijzing', 'Antwoord: afwijzing'], ['geen', 'Afgesloten zonder antwoord']];
const STERK = 80, OPVOLGEN = 7, GEEN_ANTWOORD = 21, MAX_REIS_MIN = 60, MAX_LEEFTIJD_DAGEN = 45;
const CAT_CV = { admin: 'administratie', it: '_it', teamlead: 'teamleader', operator: 'operator', magazijn: 'magazijnier', ander: 'administratie' };
// Zoekprofiel: staat NOOIT in de code (openbare repo), maar in de eigen opslag van de gebruiker: jh/profiel.
// Invullen kan in de app via ⚙ → 🔎 Zoekprofiel. Vorm en een verzonnen voorbeeld: voorbeeld/profiel.json.
const PROFIEL_VELDEN = { profiel: 6000, reistijd: 3000, samenvatting: 400, cvMap: 100 };
const GEEN_PROFIEL = 'Vul eerst je zoekprofiel in: tik op ⚙ en dan op 🔎 Zoekprofiel. Zonder profiel kan Claude niets beoordelen of schrijven.';
const mapId = (v) => { const m = String(v || '').trim().match(/(?:^|\/folders\/)([A-Za-z0-9_-]{10,100})(?:[/?#].*)?$/); return m ? m[1] : ''; };
function schoonProfiel(d) {
  const uit = {}; Object.entries(PROFIEL_VELDEN).forEach(([k, n]) => { uit[k] = String((d && d[k]) || '').trim().slice(0, n); });
  uit.cvMap = mapId(uit.cvMap); return uit;
}
const heeftProfiel = () => !!S.prof.profiel;
const profielTekst = () => 'PROFIEL KANDIDAAT\n' + S.prof.profiel;
const reisTekst = () => S.prof.reistijd ? 'REISTIJDEN (schattingen van de gebruiker)\n' + S.prof.reistijd : 'REISTIJDEN: geen tabel ingevuld; gebruik reisModus "onbekend" als je het niet zeker weet.';
function profielNodig() { if (heeftProfiel()) return false; S.fout = GEEN_PROFIEL; S.melding = ''; render(); return true; }

const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const okUrl = (u) => typeof u === 'string' && /^https:\/\//i.test(u) ? u : '';
const okMail = (m) => typeof m === 'string' && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(m.trim()) ? m.trim() : '';
const nu = () => new Date().toISOString();
const dagen = (iso) => iso ? (Date.now() - new Date(iso).getTime()) / 864e5 : 0;
const tijd = (iso) => { if (!iso) return ''; const d = new Date(iso); return d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' }); };
const hash = (s) => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'j' + (h >>> 0).toString(36); };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\b(m\/v\/x|m\/v|v\/m|h\/f|m\/f\/x)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const S = { view: (location.hash || '#vandaag').slice(1), jobs: new Map(), bedrijven: new Map(), meta: {}, inst: { uitsluiten: [], maxPerDag: 5 }, prof: schoonProfiel(), cvs: null, cvFout: '', sel: null, bezig: '', fout: '', melding: '', oef: null, filterWeg: false, laden: true, linkOpen: false, bron: '', schrijft: '', concept: '', batch: null, gekozen: null, week: 0, open: new Set(), ongedaan: null, terug: 'vandaag', zoek: '' };
const VIEWS = ['vandaag', 'goedkeuren', 'sollicitaties', 'spontaan', 'cv', 'oefenen', 'weggefilterd', 'pakket'];
if (!VIEWS.includes(S.view)) S.view = 'vandaag';
let db = null, mcp = null, sample = null, downloads = null;

// ---------- connectors ----------
function payloadVan(r) {
  if (!r) return null;
  let p = r.payload !== undefined ? r.payload : r;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { } }
  return p;
}
async function tool(server, name, input) {
  if (!mcp) throw { code: 'no_mcp', message: 'Connectors niet beschikbaar in deze weergave.' };
  const r = await mcp.callTool(server, name, input, { cache: false });
  return payloadVan(r);
}
function foutTekst(e, server) {
  const c = e && e.code;
  if (c === 'needs_reauth') return `${server || 'De connector'} moet opnieuw verbonden worden: claude.ai → Instellingen → Connectors.`;
  if (c === 'server_not_connected') return `${server || 'De connector'} is niet verbonden. Kijk in claude.ai → Instellingen → Connectors.`;
  if (c === 'not_in_manifest' || c === 'approval_required') return `JobHunter heeft nog geen toestemming voor ${server || 'deze connector'}. Probeer opnieuw en kies "Toestaan".`;
  if (c === 'blocked_by_policy') return `Deze functie van ${server || 'de connector'} is hier niet beschikbaar.`;
  if (c === 'rate_limited') return 'Even te veel verzoeken. Probeer over een minuut opnieuw.';
  if (c === 'no_mcp') return e.message;
  return (e && e.message ? String(e.message).slice(0, 200) : 'Onbekende fout') + (server ? ` (${server})` : '');
}
async function vraagClaude(prompt, tier) {
  if (!sample) throw { code: 'no_sample', message: 'Claude is niet beschikbaar in deze weergave.' };
  return sample.json(prompt, { modelTier: tier || 'default', cache: false });
}

// ---------- db ----------
async function zet(pad, data) { if (!db) return; await db.doc(pad).set(data); }
async function upd(pad, data) { if (!db) return; await db.doc(pad).update(data); }
async function bewaarJob(j) { S.jobs.set(j.id, j); await zet('jobs/' + j.id, j); }
async function wijzigJob(id, patch) { const j = Object.assign({}, S.jobs.get(id), patch); S.jobs.set(id, j); render(); await upd('jobs/' + id, patch).catch(() => zet('jobs/' + id, j)); }

function luister() {
  let klaar = false;
  const t = setTimeout(() => { if (!klaar) { S.laden = false; S.fout = S.fout || 'De gegevens laden traag. Je kan wel al scannen.'; render(); } }, 10000);
  db.collection('jobs').onSnapshot((snap) => {
    klaar = true; clearTimeout(t); S.laden = false;
    S.jobs = new Map(); snap.docs.forEach((d) => { const v = d.data(); if (v && v.id) S.jobs.set(v.id, v); });
    render();
  }, () => { klaar = true; clearTimeout(t); S.laden = false; S.fout = 'Kon je vacatures niet laden.'; render(); });
  db.collection('bedrijven').onSnapshot((snap) => { S.bedrijven = new Map(); snap.docs.forEach((d) => { const v = d.data(); if (v && v.id) S.bedrijven.set(v.id, v); }); render(); }, () => { });
  db.doc('jh/meta').onSnapshot((s) => { if (s.exists) { S.meta = Object.assign({}, s.data()); render(); } }, () => { });
  db.doc('jh/instellingen').onSnapshot((s) => { if (s.exists) { S.inst = Object.assign({ uitsluiten: [], maxPerDag: 5 }, s.data()); render(); } }, () => { });
  db.doc('jh/profiel').onSnapshot((s) => { const map = S.prof.cvMap; S.prof = schoonProfiel(s.exists ? s.data() : null); if (S.prof.cvMap !== map) S.cvs = null; if (heeftProfiel() && S.fout === GEEN_PROFIEL) S.fout = ''; render(); }, () => { S.fout = S.fout || 'Kon je zoekprofiel niet laden.'; render(); });
}

// ---------- statusflow ----------
function fase(j) {
  if (j.status === 'overgeslagen') return 'afgewezen';
  if (j.status === 'reactie' || j.status === 'gesprek') return 'antwoord';
  if (j.status === 'afgerond') return j.antwoordOp ? 'antwoord' : 'gesloten';
  if (j.status === 'verstuurd') return 'verstuurd';
  if (j.brief) return j.nagelezen ? 'goedgekeurd' : 'brief';
  return j.score > 0 ? 'gescoord' : 'nieuw';
}
const inFase = (f) => [...S.jobs.values()].filter((j) => fase(j) === f && !(j.verborgen && j.status === 'nieuw'));
const opScore = (a, b) => b.score - a.score || String(b.gevonden).localeCompare(String(a.gevonden));
function keuzeVan(j) { const f = fase(j); return f === 'antwoord' ? (j.status === 'afgerond' ? 'afwijzing' : j.status) : f === 'gesloten' ? 'geen' : f; }
// Na een wijziging geldt de goedkeuring niet meer. Een concept dat al in Gmail staat, is dan verouderd.
function nietGoedgekeurd(j) { return { nagelezen: null, conceptOud: !j.verstuurd && !!(j.conceptOud || j.conceptId), conceptId: '', conceptUrl: '', conceptOp: null }; }
function metOngedaan(j, patch, tekst) {
  const oud = {}; Object.keys(patch).forEach((k) => { oud[k] = j[k] === undefined ? null : j[k]; });
  S.ongedaan = { id: j.id, oud, tekst }; if (!S.bezig && !S.concept) S.melding = ''; return wijzigJob(j.id, patch);
}
function zetFase(id, k) {
  const j = S.jobs.get(id); if (!j || keuzeVan(j) === k) return;
  if ((k === 'brief' || k === 'goedgekeurd') && !j.brief) return;
  const leeg = { antwoordOp: null, antwoord: '' }, sinds = j.verstuurd || nu();
  const patch = {
    brief: { ...nietGoedgekeurd(j), ...leeg, status: 'voorbereid', verstuurd: null, via: '' },
    goedgekeurd: { ...leeg, status: 'voorbereid', nagelezen: j.nagelezen || nu(), verstuurd: null, via: '' },
    verstuurd: { ...leeg, status: 'verstuurd', verstuurd: sinds },
    reactie: { status: 'reactie', verstuurd: sinds, antwoordOp: j.antwoordOp || nu(), antwoord: 'reactie' },
    gesprek: { status: 'gesprek', verstuurd: sinds, antwoordOp: j.antwoordOp || nu(), antwoord: 'gesprek' },
    afwijzing: { status: 'afgerond', verstuurd: sinds, antwoordOp: j.antwoordOp || nu(), antwoord: 'afwijzing' },
    geen: { status: 'afgerond', verstuurd: sinds, antwoordOp: null, antwoord: 'geen' },
  }[k];
  if (patch) return metOngedaan(j, patch, `${j.titel}: ${KEUZES.find(([x]) => x === k)[1]}.`);
}
function afwijzen(id) {
  const j = S.jobs.get(id); if (!j) return;
  return metOngedaan(j, { status: 'overgeslagen', afgewezenOp: nu() }, `${j.titel} afgewezen.${j.conceptId ? ' Het concept staat nog in Gmail: gooi het daar weg.' : ''}`);
}
function verzonden(id) {
  const j = S.jobs.get(id); if (!j || fase(j) !== 'goedgekeurd') return;
  const aan = okMail(j.email);
  return metOngedaan(j, { status: 'verstuurd', verstuurd: nu(), conceptOud: false, via: aan ? 'Gmail naar ' + aan : 'website' }, `${j.titel}: genoteerd als verstuurd.`);
}

// ---------- weekoverzicht ----------
function weekStart(terug) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 7 * terug); return d; }
function weekCijfers(terug) {
  const van = weekStart(terug).getTime(), tot = weekStart(terug - 1).getTime();
  const inWeek = (iso) => { const t = iso ? new Date(iso).getTime() : NaN; return t >= van && t < tot; };
  const l = [...S.jobs.values()], nieuw = l.filter((j) => inWeek(j.gevonden) && !j.verborgen && !j.spontaan);
  return { nieuw: nieuw.length, sterk: nieuw.filter((j) => j.score >= STERK).length, verstuurd: l.filter((j) => inWeek(j.verstuurd)).length, antwoord: l.filter((j) => inWeek(j.antwoordOp)).length };
}

// ---------- gelijkaardige vacatures ----------
function drieletters(s) { const t = norm(s).replace(/ /g, ''), u = new Set(); for (let i = 0; i < t.length - 2; i++) u.add(t.slice(i, i + 3)); return u; }
function lijktOp(a, b) {
  if (norm(a.plaats) !== norm(b.plaats)) return false;
  const x = drieletters(a.titel), y = drieletters(b.titel); if (!x.size || !y.size) return false;
  let n = 0; x.forEach((t) => { if (y.has(t)) n++; });
  return 2 * n / (x.size + y.size) >= 0.65;
}
// Beste vacatures zonder brief. "dubbel" = lijkt op een vacature hoger in de lijst of op een lopende sollicitatie.
function kandidaten() {
  const max = S.inst.maxPerDag || 5, vast = ['brief', 'goedgekeurd', 'verstuurd', 'antwoord'].flatMap(inFase), gezien = [];
  const l = [...inFase('gescoord')].filter((j) => !j.spontaan).sort(opScore).slice(0, Math.max(10, max * 2)).map((j) => { const d = [...vast, ...gezien].find((x) => lijktOp(j, x)); if (!d) gezien.push(j); return { j, dubbel: d }; });
  const gekozen = S.gekozen || new Set(l.filter((x) => !x.dubbel).slice(0, max).map((x) => x.j.id));
  return { l, gekozen };
}

// ---------- scannen ----------
function tekstVanThread(t) {
  const msgs = (t && t.messages) || [];
  return msgs.map((m) => m.plaintextBody || m.snippet || '').join('\n---\n');
}
async function scan() {
  if (S.bezig || profielNodig()) return;
  S.bezig = 'scan'; S.fout = ''; S.melding = 'Jobalerts zoeken in je Gmail…'; render();
  try {
    const laatste = S.meta.laatsteScan;
    const d = laatste ? Math.max(1, Math.ceil(dagen(laatste)) + 1) : 7;
    const q = `from:(${Object.keys(AFZ).join(' OR ')}) newer_than:${Math.min(d, 14)}d`;
    const res = await tool(GMAIL, 'search_threads', { query: q, pageSize: 40, view: 'THREAD_VIEW_MINIMAL' });
    const gezien = new Set(S.meta.gezien || []);
    const threads = ((res && res.threads) || []).filter((t) => t && t.id && !gezien.has(t.id));
    if (!threads.length) { S.melding = 'Geen nieuwe jobalerts sinds de vorige scan.'; await zet('jh/meta', Object.assign({}, S.meta, { laatsteScan: nu() })); return; }
    const mails = [];
    for (let i = 0; i < threads.length; i++) {
      S.melding = `Mail ${i + 1} van ${threads.length} lezen…`; render();
      try {
        const t = await tool(GMAIL, 'get_thread', { threadId: threads[i].id, messageFormat: 'PLAIN_TEXT' });
        const m = (t && t.messages && t.messages[0]) || {};
        const afz = String(m.sender || (threads[i].messages && threads[i].messages[0] && threads[i].messages[0].sender) || '').toLowerCase();
        mails.push({ id: threads[i].id, bron: AFZ[afz] || 'Jobalert', datum: m.date || '', tekst: tekstVanThread(t).slice(0, 9000) });
      } catch (e) { if (e && (e.code === 'needs_reauth' || e.code === 'server_not_connected' || e.code === 'not_in_manifest')) throw e; }
    }
    let nieuw = 0, verborgen = 0;
    for (let i = 0; i < mails.length; i += 3) {
      const groep = mails.slice(i, i + 3);
      S.melding = `Claude leest en beoordeelt vacatures (${Math.min(i + 3, mails.length)}/${mails.length} mails)…`; render();
      let out;
      try { out = await vraagClaude(extractPrompt(groep), 'default'); } catch (e) { if (e && e.code === 'not_granted') throw e; continue; }
      const lijst = (out && Array.isArray(out.vacatures)) ? out.vacatures : (Array.isArray(out) ? out : []);
      for (const v of lijst) { const r = await voegToe(v, groep); if (r === 'nieuw') nieuw++; if (r === 'verborgen') verborgen++; }
    }
    const g = [...threads.map((t) => t.id), ...(S.meta.gezien || [])].slice(0, 400);
    await zet('jh/meta', Object.assign({}, S.meta, { laatsteScan: nu(), gezien: g, laatsteResultaat: { nieuw, verborgen, mails: mails.length } }));
    S.melding = `Klaar: ${nieuw} nieuwe vacatures, ${verborgen} weggefilterd, uit ${mails.length} mails.`;
  } catch (e) {
    S.fout = e && e.code === 'not_granted' ? 'Claude mag in deze weergave niet meelezen. Open JobHunter op claude.ai.' : foutTekst(e, GMAIL);
    S.melding = '';
  } finally { S.bezig = ''; render(); }
}
function extractPrompt(groep) {
  const uitsl = (S.inst.uitsluiten || []).filter(Boolean).join(', ') || 'geen';
  return `Je helpt een werkzoekende. Hieronder staan jobalert-e-mails. Haal ELKE vacature eruit en beoordeel ze voor het profiel.
${profielTekst()}
- Nooit tonen (verborgen=true): bedrijven ${uitsl}.
${reisTekst()}

Regels:
- Verzin niets. Laat een veld leeg ("" of null) als het niet in de mail staat.
- url: de link naar de vacature uit de mail, alleen als die met https:// begint.
- email: alleen een e-mailadres om te solliciteren als het letterlijk in de mail staat, anders "".
- categorie: een van admin, it, teamlead, operator, magazijn, ander.
- score 0-100: voorkeur van de functie volgens het profiel, haalbaarheid met de diploma's en attesten uit het profiel, reistijd, contract, loon.
- verborgen=true met korte filterReden als: de vacature verplicht iets wat de kandidaat volgens het profiel niet heeft (diploma zonder gelijkwaardigheid of toelatingsproef, attest, rijbewijs, eigen vervoer), openbaar vervoer langer dan 1 uur (60 min) enkel, vacature offline of ouder dan 45 dagen, of bedrijf uitgesloten.
- reisModus: "trein", "bus", "fiets" of "onbekend"; reisMinuten getal of null; reisKm getal of null. Gebruik de tabel; bij twijfel reisModus "onbekend".
- reden: één korte Nederlandse zin waarom deze score.
- brutoMaand: getal in euro per maand als een loon vermeld is (reken uur- of jaarloon om), anders null.

Antwoord ALLEEN met JSON: {"vacatures":[{"mail":0,"titel":"","bedrijf":"","plaats":"","url":"","email":"","categorie":"","contract":"","uren":"","loonTekst":"","brutoMaand":null,"taal":"nl","score":0,"reden":"","verborgen":false,"filterReden":"","reisModus":"","reisMinuten":null,"reisKm":null}]}
"mail" is het nummer van de mail hieronder (0, 1, 2).

${groep.map((m, i) => `=== MAIL ${i} (bron: ${m.bron}, datum: ${m.datum}) ===\n${m.tekst}`).join('\n\n')}`;
}
async function voegToe(v, groep) {
  if (!v || !v.titel) return '';
  const titel = String(v.titel).slice(0, 160), bedrijf = String(v.bedrijf || '').slice(0, 120);
  const id = hash(norm(titel) + '|' + norm(bedrijf));
  const m = groep[v.mail | 0] || groep[0];
  const bron = m ? m.bron : 'Jobalert';
  const oud = S.jobs.get(id);
  if (oud) {
    if (!(oud.bronnen || []).includes(bron)) await wijzigJob(id, { bronnen: [...(oud.bronnen || []), bron] });
    return '';
  }
  const num = (x) => typeof x === 'number' && isFinite(x) ? x : null;
  const reis = { modus: ['trein', 'bus', 'fiets'].includes(v.reisModus) ? v.reisModus : 'onbekend', minuten: num(v.reisMinuten), km: num(v.reisKm), zeker: false };
  const cCheck = typeof window !== 'undefined' && window.JHTracker && window.JHTracker.checkCriteria ? window.JHTracker.checkCriteria({ reis, uren: v.uren, verborgen: !!v.verborgen, filterReden: v.filterReden, offline: !!v.offline, publicatiedatum: v.publicatiedatum }) : { verborgen: !!v.verborgen, filterReden: String(v.filterReden || '') };
  const j = {
    id, titel, bedrijf, plaats: String(v.plaats || '').slice(0, 80), url: okUrl(v.url), email: okMail(v.email),
    bronnen: [bron], gevonden: nu(), mailId: m ? m.id : '',
    categorie: ['admin', 'it', 'teamlead', 'operator', 'magazijn'].includes(v.categorie) ? v.categorie : 'ander',
    contract: String(v.contract || '').slice(0, 60), uren: String(v.uren || '').slice(0, 60), loonTekst: String(v.loonTekst || '').slice(0, 80), brutoMaand: num(v.brutoMaand),
    taal: v.taal === 'en' ? 'en' : 'nl', score: Math.max(0, Math.min(100, Math.round(num(v.score) || 0))), reden: String(v.reden || '').slice(0, 240),
    verborgen: !!cCheck.verborgen, filterReden: String(cCheck.filterReden || '').slice(0, 160),
    reis,
    status: 'nieuw', brief: '', onderwerp: '', controle: [], nagelezen: null, verstuurd: null, notitie: '', spontaan: false,
  };
  await bewaarJob(j);
  return j.verborgen ? 'verborgen' : 'nieuw';
}

// ---------- CV's uit Drive ----------
async function laadCvs(force) {
  if (S.cvs && !force) return S.cvs;
  S.cvFout = '';
  try {
    const a = S.prof.cvMap && await tool(DRIVE, 'search_files', { query: `parentId = '${S.prof.cvMap}' and trashed = false`, excludeContentSnippets: true, pageSize: 50, orderBy: 'modifiedTime desc' });
    const b = await tool(DRIVE, 'search_files', { query: `title contains 'CV_' and trashed = false and owner = 'me'`, excludeContentSnippets: true, pageSize: 50, orderBy: 'modifiedTime desc' });
    const alle = new Map();
    [...((a && a.files) || []), ...((b && b.files) || [])].forEach((f) => { if (f && f.id && f.mimeType !== 'application/vnd.google-apps.folder') alle.set(f.id, f); });
    S.cvs = [...alle.values()].filter((f) => /cv/i.test(f.title || '') && !/motivatie/i.test(f.title || '')).sort((x, y) => String(y.modifiedTime).localeCompare(String(x.modifiedTime)));
  } catch (e) { S.cvFout = foutTekst(e, DRIVE); S.cvs = null; }
  render();
  return S.cvs;
}
function kiesCv(cat) {
  const k = CAT_CV[cat] || 'administratie';
  const l = S.cvs || [];
  const inMap = (f) => S.prof.cvMap && f.parentId === S.prof.cvMap ? 0 : 1;
  const kand = l.filter((f) => k === '_it' ? /_it(_|\.|$)/i.test(f.title) : f.title.toLowerCase().includes(k)).sort((x, y) => inMap(x) - inMap(y) || String(y.modifiedTime).localeCompare(String(x.modifiedTime)));
  return kand[0] || l[0] || null;
}
async function cvTekst(f) {
  const r = await tool(DRIVE, 'read_file_content', { fileId: f.id });
  if (typeof r === 'string') return r;
  return String((r && (r.content || r.text || r.fileContent)) || JSON.stringify(r)).slice(0, 12000);
}

// ---------- sollicitatiepakket ----------
async function maakPakket(id, extra) {
  const j = S.jobs.get(id); if (!j || S.bezig || S.concept === id || profielNodig()) return false;
  let gelukt = false;
  S.bezig = 'brief'; S.schrijft = id; S.fout = ''; S.melding = 'Je CV ophalen uit Drive…'; render();
  try {
    await laadCvs(!S.batch || S.batch.i === 1);
    const cv = (j.cvId && (S.cvs || []).find((f) => f.id === j.cvId)) || kiesCv(j.categorie);
    if (!cv) throw { message: S.cvFout || 'Geen CV gevonden in je Drive-map "CVs".' };
    const tekst = await cvTekst(cv);
    S.melding = S.batch ? `Claude schrijft brief ${S.batch.i} van ${S.batch.n}: ${j.titel}…` : 'Claude schrijft je brief…'; render();
    const taal = extra && extra.taal ? extra.taal : (j.taal || 'nl');
    const out = await vraagClaude(`Schrijf een sollicitatie voor deze kandidaat.
${profielTekst()}

VACATURE: ${j.spontaan ? 'SPONTANE sollicitatie bij dit bedrijf (er is geen vacature; vraag of er een plaats is in een functie die de kandidaat volgens het profiel zoekt).' : ''}
Titel: ${j.titel}
Bedrijf: ${j.bedrijf}
Plaats: ${j.plaats}
Contract: ${j.contract} ${j.uren}
Link: ${j.url || ''}
Wat er over de vacature bekend is: ${j.reden} ${j.notitie || ''}
${j.vacatureTekst ? 'TEKST VAN DE VACATURE:\n' + j.vacatureTekst : ''}

CV VAN DE KANDIDAAT (enige bron van feiten):
${tekst}

REGELS:
- Taal: ${taal === 'en' ? 'Engels' : 'Nederlands'}. Spreek aan met "u", tenzij de vacature zelf "je" gebruikt.
- Maximaal 250 woorden, concreet en natuurlijk. Geen clichés zoals "Met grote interesse las ik".
- Koppel 2 tot 3 eisen van de functie aan echte ervaring uit het CV.
- Verzin NIETS: geen diploma's, certificaten, cijfers of ervaring die niet in het CV staan.
- Vermeld het ontbreken van een diploma alleen als de vacature naar een diploma vraagt; noem dan wel de opleiding die de kandidaat volgens het profiel nu volgt.
- Geen vertrouwelijke informatie van de huidige werkgever (geen interne cijfers, klanten of procedures).
- Sluit af met de naam en het telefoonnummer uit het CV.
${extra && extra.toon ? '- Toon: ' + extra.toon : ''}

Schrijf OOK een korte mailtekst (max 90 woorden, zelfde taal en aanspreekvorm): de tekst van de e-mail of van het berichtveld op de website, die verwijst naar het CV en de motivatiebrief in bijlage, met naam en telefoonnummer. Geen herhaling van de hele brief.

Controleer daarna je eigen brief. Antwoord ALLEEN met JSON:
{"onderwerp":"onderwerpregel voor de e-mail","brief":"volledige brief met regeleinden","mailtekst":"korte mailtekst met regeleinden","controle":[{"ok":true,"tekst":"Alles in de brief staat ook in het CV"},{"ok":true,"tekst":"x van y eisen behandeld"},{"ok":true,"tekst":"Geen vertrouwelijke werkinfo"}]}`, 'complex');
    if (!out || !out.brief) throw { message: 'Claude gaf geen bruikbare brief terug. Probeer opnieuw.' };
    const h = S.jobs.get(id);
    if (!h || h.status === 'overgeslagen') { S.melding = ''; return true; }
    await wijzigJob(id, { ...nietGoedgekeurd(h), brief: String(out.brief).slice(0, 6000), mailtekst: String(out.mailtekst || '').slice(0, 2000), onderwerp: String(out.onderwerp || ('Sollicitatie ' + j.titel)).slice(0, 200), controle: (Array.isArray(out.controle) ? out.controle : []).slice(0, 6).map((c) => ({ ok: !!c.ok, tekst: String(c.tekst || '').slice(0, 160) })), cvId: cv.id, cvNaam: cv.title, cvType: cv.mimeType, taal, status: h.status === 'nieuw' ? 'voorbereid' : h.status });
    S.melding = ''; gelukt = true;
  } catch (e) { S.fout = e && e.code ? foutTekst(e, e.server) : (e && e.message) || 'Er ging iets mis.'; S.melding = ''; }
  finally { S.bezig = ''; S.schrijft = ''; render(); }
  return gelukt;
}
async function maakBrieven(ids) {
  if (S.batch || S.bezig || !ids.length) return;
  S.batch = { n: ids.length, i: 0, stop: false }; let klaar = 0;
  for (const id of ids) {
    if (S.batch.stop) break;
    S.batch.i++;
    const j = S.jobs.get(id); if (!j || j.brief || j.status !== 'nieuw') continue;
    if (!await maakPakket(id)) break;
    klaar++;
  }
  S.batch = null; S.gekozen = null;
  if (klaar) S.melding = klaar === 1 ? '1 brief staat klaar om goed te keuren.' : klaar + ' brieven staan klaar om goed te keuren.';
  render();
}
function b64Van(p) {
  if (typeof p === 'string') return p;
  if (!p || typeof p !== 'object') return '';
  for (const k of ['content', 'data', 'base64', 'base64Content', 'fileContent']) if (typeof p[k] === 'string' && p[k].length > 100) return p[k];
  let best = ''; for (const v of Object.values(p)) if (typeof v === 'string' && v.length > best.length && /^[A-Za-z0-9+/=\s_-]+$/.test(v.slice(0, 200))) best = v;
  return best;
}
// ---------- PDF van de brief (zonder bibliotheek) ----------
const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151 };
function pdfTekst(t) {
  let o = '';
  for (const ch of String(t)) {
    let c = ch.charCodeAt(0);
    if (WIN[ch]) c = WIN[ch]; else if (c > 255) { o += '?'; continue; }
    if (ch === '(' || ch === ')' || ch === '\\') o += '\\' + ch; else o += String.fromCharCode(c);
  }
  return o;
}
function briefRegels(tekst, max) {
  const uit = [];
  String(tekst || '').replace(/\r/g, '').split('\n').forEach((par) => {
    if (!par.trim()) { uit.push(''); return; }
    let r = '';
    par.split(/\s+/).forEach((w) => { if (!w) return; if ((r + ' ' + w).trim().length > max) { if (r) uit.push(r); r = w; } else r = (r ? r + ' ' : '') + w; });
    if (r) uit.push(r);
  });
  return uit;
}
function briefPdf(tekst) {
  const regels = briefRegels(tekst, 88), perPag = 52, pags = [];
  for (let i = 0; i < Math.max(1, regels.length); i += perPag) pags.push(regels.slice(i, i + perPag));
  const obj = [];
  obj[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  obj[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  const kids = [];
  pags.forEach((pg, i) => {
    const po = 4 + i * 2, co = po + 1; kids.push(po + ' 0 R');
    const inhoud = 'BT /F1 10.5 Tf 14 TL 62 780 Td ' + pg.map((r) => '(' + pdfTekst(r) + ') Tj T*').join(' ') + ' ET';
    obj[po] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${co} 0 R >>`;
    obj[co] = `<< /Length ${inhoud.length} >>\nstream\n${inhoud}\nendstream`;
  });
  obj[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const xref = [];
  for (let n = 1; n < obj.length; n++) { xref[n] = out.length; out += `${n} 0 obj\n${obj[n]}\nendobj\n`; }
  const xs = out.length;
  out += `xref\n0 ${obj.length}\n0000000000 65535 f \n` + xref.slice(1).map((x) => String(x).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${obj.length} /Root 1 0 R >>\nstartxref\n${xs}\n%%EOF`;
  return btoa(out);
}
function b64Bytes(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function briefNaam(j) { return ('Motivatiebrief ' + (j.bedrijf || j.titel || '')).replace(/[^\w\- .À-ÿ]+/g, '').trim().slice(0, 70) + '.pdf'; }
async function cvOphalen(j) {
  const isDoc = (j.cvType || '').startsWith('application/vnd.google-apps');
  const dl = await tool(DRIVE, 'download_file_content', isDoc ? { fileId: j.cvId, exportMimeType: 'application/pdf' } : { fileId: j.cvId });
  const b64 = b64Van(dl).replace(/\s/g, '');
  const mimeCv = isDoc ? 'application/pdf' : j.cvType || '';
  // Een docx begint altijd met "PK", een pdf met "%PDF": zo gaat er nooit een foutmelding als bijlage mee.
  const juist = /pdf/.test(mimeCv) ? b64.startsWith('JVBERi') : /openxmlformats/.test(mimeCv) ? b64.startsWith('UEsD') : !!b64;
  if (!juist) throw { message: 'Kon het CV niet ophalen uit Drive.' };
  return { b64, naam: isDoc ? (j.cvNaam || 'CV') + '.pdf' : (j.cvNaam || 'CV.docx'), mime: isDoc ? 'application/pdf' : (j.cvType || 'application/octet-stream') };
}
async function bewaarBestand(naam, b64) {
  if (!downloads) { S.fout = 'Bewaren als bestand kan niet in deze weergave. Open JobHunter op claude.ai.'; return render(); }
  try { await downloads.save({ filename: naam, data: b64Bytes(b64) }); S.melding = naam + ' bewaard in je Downloads.'; }
  catch (e) { S.fout = 'Bewaren lukte niet' + (e && e.message ? ': ' + String(e.message).slice(0, 120) : '.'); }
  render();
}
function cvLink(j) { if (!j.cvId) return ''; return (j.cvType || '').startsWith('application/vnd.google-apps.document') ? 'https://docs.google.com/document/d/' + encodeURIComponent(j.cvId) + '/edit' : 'https://drive.google.com/file/d/' + encodeURIComponent(j.cvId) + '/view'; }

// ---------- vacature via link ----------
async function vanLink() {
  if (S.bezig || profielNodig()) return;
  const inp = $('#linkUrl'), tx = $('#linkTekst');
  const url = okUrl((inp && inp.value || '').trim());
  const tekst = (tx && tx.value || '').trim().slice(0, 8000);
  if (!url) { S.fout = 'Plak een volledige link die met https:// begint.'; return render(); }
  const bestaand = [...S.jobs.values()].find((j) => j.url === url);
  if (bestaand) { if (tekst && !bestaand.vacatureTekst) await wijzigJob(bestaand.id, { vacatureTekst: tekst }); S.sel = bestaand.id; S.linkOpen = false; nav('pakket'); if (!bestaand.brief) maakPakket(bestaand.id); return; }
  S.bezig = 'link'; S.fout = ''; S.melding = 'Vacature lezen…'; render();
  let v = {};
  try {
    v = await vraagClaude(`Hieronder staat een link naar een vacature${tekst ? ' en de tekst ervan' : ''}. Haal eruit wat je ZEKER weet; verzin niets, laat onbekende velden leeg. Uit de link zelf (bv. /vacatures/12345/administratief-bediende) kan je vaak de functietitel halen.
${profielTekst()}
${reisTekst()}
LINK: ${url}
${tekst ? 'TEKST VAN DE VACATURE:\n' + tekst : ''}
Antwoord ALLEEN met JSON: {"titel":"","bedrijf":"","plaats":"","email":"","categorie":"admin|it|teamlead|operator|magazijn|ander","taal":"nl","contract":"","loonTekst":"","score":0,"reden":"1 korte zin","reisModus":"trein|bus|fiets|onbekend","reisMinuten":null,"reisKm":null}`, 'quick') || {};
  } catch (e) { S.fout = e && e.code ? foutTekst(e) : 'Claude is niet beschikbaar.'; S.bezig = ''; S.melding = ''; return render(); }
  const num = (x) => typeof x === 'number' && isFinite(x) ? x : null;
  const titel = String(v.titel || '').slice(0, 160) || 'Vacature via link';
  const id = hash('link|' + url);
  await bewaarJob({ id, titel, bedrijf: String(v.bedrijf || '').slice(0, 120), plaats: String(v.plaats || '').slice(0, 80), url, email: okMail(v.email), bronnen: ['Link'], gevonden: nu(), mailId: '',
    categorie: ['admin', 'it', 'teamlead', 'operator', 'magazijn'].includes(v.categorie) ? v.categorie : 'ander', contract: String(v.contract || '').slice(0, 60), uren: '', loonTekst: String(v.loonTekst || '').slice(0, 80), brutoMaand: null,
    taal: v.taal === 'en' ? 'en' : 'nl', score: Math.max(0, Math.min(100, Math.round(num(v.score) || 0))), reden: String(v.reden || '').slice(0, 240), verborgen: false, filterReden: '',
    reis: { modus: ['trein', 'bus', 'fiets'].includes(v.reisModus) ? v.reisModus : 'onbekend', minuten: num(v.reisMinuten), km: num(v.reisKm), zeker: false },
    status: 'nieuw', brief: '', mailtekst: '', onderwerp: '', controle: [], nagelezen: null, verstuurd: null, notitie: '', vacatureTekst: tekst, spontaan: false });
  S.bezig = ''; S.melding = ''; S.sel = id; S.linkOpen = false; nav('pakket'); maakPakket(id);
}

// ---------- goedkeuren: concept in Gmail (JobHunter verstuurt nooit zelf) ----------
const CONCEPTEN = 'https://mail.google.com/mail/#drafts';
async function keurGoed(id) {
  let j = S.jobs.get(id);
  if (!j || !j.brief || S.concept || S.schrijft === id) return;
  if (fase(j) !== 'brief' && !(fase(j) === 'goedgekeurd' && !j.conceptId)) return;
  S.concept = id; S.fout = ''; S.ongedaan = null;
  let gemaakt = false;
  try {
    await bewaarVelden(id); j = S.jobs.get(id);
    if (!j.brief.trim()) throw { message: 'De brief is leeg. Er is niets goedgekeurd.' };
    const aan = okMail(j.email);
    S.melding = aan ? 'CV ophalen en concept in Gmail klaarzetten…' : `${j.titel} goedgekeurd. Solliciteer nu via de website.`;
    await wijzigJob(id, { nagelezen: nu() });
    if (!aan) return;
    let cv; try { cv = await cvOphalen(j); } catch (x) { throw { message: 'Kon het CV niet ophalen uit Drive. Er is nog geen concept gemaakt. Probeer opnieuw.' }; }
    const metBrief = !!(j.mailtekst && j.mailtekst.trim());
    const bijlagen = [{ content: cv.b64, filename: cv.naam, mimeType: cv.mime }];
    if (metBrief) bijlagen.push({ content: briefPdf(j.brief), filename: briefNaam(j), mimeType: 'application/pdf' });
    let r;
    try { r = await tool(GMAIL, 'create_draft', { to: [aan], subject: j.onderwerp || ('Sollicitatie ' + j.titel), body: metBrief ? j.mailtekst : j.brief, attachments: bijlagen }); }
    catch (x) { throw { message: foutTekst(x, GMAIL) + ' Kijk in Gmail bij Concepten of het concept er toch staat voor je opnieuw probeert.' }; }
    gemaakt = true;
    const d = (r && r.draft) || r || {}, link = okUrl(d.viewUrl);
    const concept = { conceptId: String(d.id || 'gemaakt').slice(0, 120), conceptUrl: link.startsWith('https://mail.google.com/') ? link : CONCEPTEN, conceptOp: nu() };
    const h = S.jobs.get(id);
    if (h && fase(h) === 'goedgekeurd') { await wijzigJob(id, concept); S.melding = `Concept voor ${j.bedrijf || j.titel} staat in Gmail. Open het en druk zelf op Verzenden.`; }
    else { await wijzigJob(id, { conceptOud: true }); S.melding = 'Je wijzigde de sollicitatie terwijl het concept gemaakt werd. Gooi dat concept weg in Gmail en keur opnieuw goed.'; }
  } catch (e) {
    S.fout = gemaakt ? 'Het concept staat in Gmail, maar JobHunter kon dat niet bewaren. Kijk in Gmail bij Concepten.' : (e && e.message) || 'Goedkeuren mislukt.';
    S.melding = '';
  } finally { S.concept = ''; render(); }
}

// ---------- oefenen ----------
async function oefenStart(id, taal) {
  const j = S.jobs.get(id); if (!j || profielNodig()) return;
  S.oef = { id, taal, log: [], vraagNr: 1, bezig: true }; render();
  try {
    const out = await vraagClaude(`Je bent recruiter voor de functie "${j.titel}" bij "${j.bedrijf}". ${profielTekst()}\nStel de eerste typische sollicitatievraag (${taal === 'en' ? 'in het Engels' : 'in het Nederlands'}). Antwoord ALLEEN met JSON {"vraag":"..."}`, 'quick');
    S.oef.log.push({ wie: 'q', tekst: String((out && out.vraag) || 'Vertel eens iets over jezelf.') });
  } catch (e) { S.fout = e && e.code ? foutTekst(e) : 'Claude is niet beschikbaar.'; S.oef = null; }
  if (S.oef) S.oef.bezig = false; render();
}
async function oefenAntwoord(txt) {
  const o = S.oef; if (!o || !txt.trim() || o.bezig) return;
  const j = S.jobs.get(o.id);
  o.log.push({ wie: 'a', tekst: txt.trim().slice(0, 3000) }); o.bezig = true; render();
  try {
    const out = await vraagClaude(`Je coacht een kandidaat voor de functie "${j.titel}". ${profielTekst()}\nGesprek tot nu:\n${o.log.map((x) => (x.wie === 'q' ? 'VRAAG: ' : x.wie === 'a' ? 'ANTWOORD: ' : 'FEEDBACK: ') + x.tekst).join('\n')}\n\nGeef korte feedback in het Nederlands op het laatste antwoord volgens STAR (situatie, taak, actie, resultaat): wat goed was en 1 of 2 concrete verbeteringen${o.taal === 'en' ? ', ook over het Engels' : ''}. Stel daarna de volgende vraag (${o.taal === 'en' ? 'in het Engels' : 'in het Nederlands'}). Stop na 8 vragen met vraag "". Antwoord ALLEEN met JSON {"feedback":"...","vraag":"..."}`, 'default');
    o.log.push({ wie: 'f', tekst: String((out && out.feedback) || '') });
    if (out && out.vraag) { o.vraagNr++; o.log.push({ wie: 'q', tekst: String(out.vraag) }); } else o.klaar = true;
  } catch (e) { S.fout = e && e.code ? foutTekst(e) : 'Claude is niet beschikbaar.'; }
  o.bezig = false; render();
}

// ---------- weergave ----------
function reisChip(r) {
  if (!r || r.modus === 'onbekend' || (r.minuten == null && r.km == null)) return '<span class="chip wa">🚏 reistijd nakijken</span>';
  const ic = { trein: '🚆', bus: '🚌', fiets: '🚲' }[r.modus] || '🚏';
  const t = r.modus === 'fiets' ? `${r.km != null ? r.km + ' km' : ''}${r.minuten != null ? ' · ' + r.minuten + ' min' : ''}` : `${r.minuten} min`;
  return `<span class="chip ${r.zeker ? 'ok' : 'wa'}">${ic} ${esc(t)} · ${esc(r.modus)}${r.zeker ? '' : ', schatting'}</span>`;
}
function scoreKl(s) { return s >= 80 ? '' : s >= 60 ? 'm' : 'l'; }
function jobKaart(j) {
  return `<div class="card"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div class="grow"><div class="title">${esc(j.titel)}</div><div class="co">${esc(j.bedrijf)}${j.plaats ? ' · ' + esc(j.plaats) : ''}</div></div><div class="score ${scoreKl(j.score)}" aria-label="Score ${j.score}">${j.score}</div></div>
  <div class="chips">${(j.bronnen || []).map((b) => `<span class="chip">${esc(b)}</span>`).join('')}${reisChip(j.reis)}${j.loonTekst ? `<span class="chip">💶 ${esc(j.loonTekst)}</span>` : ''}${j.contract ? `<span class="chip">${esc(j.contract)}</span>` : ''}${j.email ? '<span class="chip ok">✉️ per e-mail</span>' : ''}</div>
  <div class="why">${esc(j.reden)}</div>
  <div class="acts"><button class="btn p" data-a="solliciteer" data-id="${j.id}">✅ Solliciteer</button>${j.url ? `<a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">🔗 Bekijk</a>` : ''}<button class="btn s" data-a="overslaan" data-id="${j.id}" aria-label="Afwijzen" title="Afwijzen">👎</button></div></div>`;
}
function stappen(j) {
  const f = fase(j), i = FASEN.findIndex(([k]) => k === f); if (i < 0) return '';
  return `<div class="flow" role="img" aria-label="Stap ${i + 1} van 6: ${FASEN[i][1]}">${FASEN.map((x, n) => `<i class="${n < i ? 'af' : n === i ? 'nu' : ''}"></i>`).join('')}<span>${FASEN[i][1]}</span></div>`;
}
function ouderdom(j) { const d = Math.floor(dagen(j.gevonden)); return `<span class="chip ${d >= 14 ? 'wa' : ''}">🕓 ${d < 1 ? 'vandaag gevonden' : d === 1 ? 'gisteren gevonden' : d + ' dagen geleden gevonden'}</span>`; }
function oudConcept(j) { return j.conceptOud ? `<div class="note err">In Gmail staat nog een ouder concept van deze sollicitatie. Gooi dat weg, zodat je niet het verkeerde verstuurt.<div class="acts klein"><button class="btn" data-a="conceptweg" data-id="${esc(j.id)}">✓ Weggegooid</button></div></div>` : ''; }
function keurKaart(j) {
  const aan = okMail(j.email), bezig = S.concept === j.id || S.schrijft === j.id, let_op = (j.controle || []).filter((c) => !c.ok);
  if (!j.vacatureTekst && !j.spontaan) let_op.push({ tekst: 'Geschreven zonder de volledige vacaturetekst. Open de vacature en kijk of ze nog bestaat en of de eisen kloppen.' });
  return `<div class="card keur" data-kaart="${esc(j.id)}">${stappen(j)}<div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div class="grow"><div class="title">${esc(j.titel)}</div><div class="co">${esc(j.bedrijf)}${j.plaats ? ' · ' + esc(j.plaats) : ''}</div></div><div class="score ${scoreKl(j.score)}" aria-label="Score ${j.score}">${j.score}</div></div>
  <div class="why">${esc(j.reden)}</div>
  <div class="chips">${reisChip(j.reis)}${j.loonTekst ? `<span class="chip">💶 ${esc(j.loonTekst)}</span>` : ''}${ouderdom(j)}<span class="chip">📄 ${esc(j.cvNaam || 'geen CV')}</span><span class="chip">${aan ? '✉️ ' + esc(aan) : '🌐 via de website'}</span></div>
  <details data-open="${esc(j.id)}" ${S.open.has(j.id) ? 'open' : ''}><summary><b>${esc(j.onderwerp || 'Brief')}</b><span class="voor">${esc(j.brief.replace(/\s+/g, ' ').slice(0, 170))}…</span></summary><div class="brieftekst">${esc(j.brief)}</div>${j.mailtekst ? `<div class="sec" style="margin-top:10px">Mailtekst</div><div class="brieftekst">${esc(j.mailtekst)}</div>` : ''}</details>
  ${let_op.map((c) => `<div class="check"><b class="x">!</b>${esc(c.tekst)}</div>`).join('')}
  ${oudConcept(j)}<div class="acts"><button class="btn" data-a="overslaan" data-id="${esc(j.id)}" ${bezig ? 'disabled' : ''}>👎 Afwijzen</button><button class="btn g" data-a="keurgoed" data-id="${esc(j.id)}" ${bezig || S.concept ? 'disabled' : ''}>${S.concept === j.id ? '<span class="spin"></span> Bezig…' : '👍 Goedkeuren'}</button></div>
  <div class="acts klein"><button class="btn" data-a="open" data-id="${esc(j.id)}">✏️ Aanpassen</button>${okUrl(j.url) ? `<a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">🔗 Vacature</a>` : ''}</div></div>`;
}
function volgendeStap(j) {
  const f = fase(j), id = esc(j.id), aan = okMail(j.email);
  if (f === 'brief') return `<button class="btn p" data-a="nav" data-v="goedkeuren">👍 Naar goedkeuren</button>`;
  if (f === 'goedgekeurd') {
    if (!aan) return `<button class="btn p" data-a="open" data-id="${id}">🌐 Solliciteer via de website</button><button class="btn" data-a="verzonden" data-id="${id}">✅ Gedaan</button>`;
    if (!j.conceptId) return `<button class="btn p" data-a="keurgoed" data-id="${id}" ${S.concept ? 'disabled' : ''}>${S.concept === j.id ? '<span class="spin"></span> Bezig…' : '📝 Zet concept in Gmail'}</button>`;
    return `<a class="btn p" href="${esc(okUrl(j.conceptUrl) || CONCEPTEN)}" target="_blank" rel="noopener">✉️ Open in Gmail</a><button class="btn" data-a="verzonden" data-id="${id}">✅ Ik heb verzonden</button>`;
  }
  if (f === 'verstuurd') return ['reactie:💬 Reactie', 'gesprek:🗓 Gesprek', 'afwijzing:✖ Afwijzing'].map((x) => { const [k, t] = x.split(':'); return `<button class="btn" data-a="fase" data-k="${k}" data-id="${id}">${t}</button>`; }).join('');
  if (j.status === 'gesprek') return `<button class="btn" data-a="nav" data-v="oefenen">🎤 Gesprek oefenen</button>`;
  return '';
}
function flowKaart(j) {
  const f = fase(j), d = Math.floor(dagen(j.verstuurd));
  const info = f === 'verstuurd' ? (d >= OPVOLGEN ? `<div class="rem">⏰ ${d} dagen geen antwoord: tijd om op te volgen</div>` : `<div class="co">Verstuurd ${esc(tijd(j.verstuurd))}</div>`) : f === 'antwoord' ? `<div class="co">${esc((KEUZES.find(([k]) => k === keuzeVan(j)) || ['', ''])[1])}${j.antwoordOp ? ' · ' + esc(tijd(j.antwoordOp)) : ''}</div>` : f === 'goedgekeurd' && okMail(j.email) ? `<div class="co">${j.conceptId ? 'Concept staat in Gmail, nog niet verzonden' : 'Nog geen concept in Gmail'}</div>` : '';
  return `<div class="mini">${stappen(j)}<button data-a="open" data-id="${esc(j.id)}" class="kaal"><b>${esc(j.titel)}</b><span class="co">${esc(j.bedrijf)}${j.plaats ? ' · ' + esc(j.plaats) : ''}</span></button>${info}${oudConcept(j)}<div class="acts klein">${volgendeStap(j)}</div><details data-open="s${esc(j.id)}" ${S.open.has('s' + j.id) ? 'open' : ''}><summary class="co">Stap zelf verbeteren</summary><select data-a="status" data-id="${esc(j.id)}" aria-label="Stap van ${esc(j.titel)}">${KEUZES.map(([k, n]) => `<option value="${k}" ${k === keuzeVan(j) ? 'selected' : ''} ${(k === 'brief' || k === 'goedgekeurd') && !j.brief ? 'disabled' : ''}>${n}</option>`).join('')}</select></details></div>`;
}
function viewGoedkeuren() {
  const a = inFase('brief').sort(opScore), b = inFase('goedgekeurd').sort(opScore), { l, gekozen } = kandidaten();
  const n = l.filter((x) => gekozen.has(x.j.id)).length;
  const keuze = l.length ? `<h2>Brieven laten schrijven</h2><div class="card"><p class="sub">Je beste vacatures zonder brief. Claude schrijft een brief voor wat je aanvinkt. Dat telt mee voor je Claude-limiet.</p>
    ${l.map(({ j, dubbel }) => `<div class="kies"><label><input type="checkbox" data-kies="${esc(j.id)}" ${gekozen.has(j.id) ? 'checked' : ''} ${S.batch ? 'disabled' : ''}><span class="grow"><b>${esc(j.titel)}</b><span class="co">${esc(j.bedrijf)}${j.plaats ? ' · ' + esc(j.plaats) : ''} · score ${j.score}</span>${dubbel ? `<span class="rem">Lijkt op ${esc(dubbel.titel)} (${esc(dubbel.bedrijf)})</span>` : ''}</span></label>${okUrl(j.url) ? `<a class="btn s" href="${esc(j.url)}" target="_blank" rel="noopener" aria-label="Bekijk ${esc(j.titel)}">🔗</a>` : ''}<button class="btn s" data-a="overslaan" data-id="${esc(j.id)}" aria-label="Wijs ${esc(j.titel)} af" title="Afwijzen">👎</button></div>`).join('')}
    ${S.batch ? `<button class="btn" data-a="batchstop" style="width:100%" ${S.batch.stop ? 'disabled' : ''}>${S.batch.stop ? 'Stopt na deze brief…' : `<span class="spin"></span> Brief ${S.batch.i} van ${S.batch.n} · Stoppen`}</button>` : `<button class="btn p" data-a="batch" style="width:100%" ${n && !S.bezig ? '' : 'disabled'}>✍️ Schrijf ${n === 1 ? '1 brief' : n + ' brieven'}</button>`}</div>` : '';
  return `<h1>👍 Goedkeuren</h1><p class="sub">${a.length ? `${a.length} ${a.length === 1 ? 'sollicitatie wacht' : 'sollicitaties wachten'} op jou.` : 'Niets om goed te keuren.'} JobHunter verstuurt niets: na je goedkeuring staat er een concept in Gmail of solliciteer je via de website.</p>
  ${a.length ? `<div class="jobs">${a.map(keurKaart).join('')}</div>` : ''}
  ${b.length ? `<h2>Goedgekeurd, nog te versturen (${b.length})</h2><div class="jobs">${b.map(flowKaart).join('')}</div>` : ''}
  ${keuze || (a.length || b.length ? '' : '<p class="muted">Scan eerst vacatures op Vandaag.</p>')}`;
}
function weekKaart() {
  const c = weekCijfers(S.week), v = weekCijfers(S.week + 1), van = weekStart(S.week), tot = weekStart(S.week - 1); tot.setDate(tot.getDate() - 1);
  const dm = (d) => d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' });
  const naam = S.week === 0 ? 'Deze week' : S.week === 1 ? 'Vorige week' : S.week + ' weken geleden';
  const vak = (k, t) => `<div class="stat"><b data-week="${k}">${c[k]}</b><span>${t}</span><span class="vorig">week ervoor: ${v[k]}</span></div>`;
  const keur = inFase('brief').length, stuur = inFase('goedgekeurd').length, volg = inFase('verstuurd').filter((j) => dagen(j.verstuurd) >= OPVOLGEN).length;
  const doe = [[keur, 'goedkeuren', `👍 ${keur} goed te keuren`], [stuur, 'goedkeuren', `✉️ ${stuur} te versturen`], [volg, 'sollicitaties', `⏰ ${volg} op te volgen`]].filter((x) => x[0]);
  return `<div class="card week"><div class="row" style="flex-wrap:nowrap"><button class="btn s" data-a="week" data-d="1" aria-label="Week vroeger" ${S.week >= 3 ? 'disabled' : ''}>‹</button><div class="grow" style="text-align:center"><b>📊 ${naam}</b><div class="co">${dm(van)} tot ${dm(tot)}</div></div><button class="btn s" data-a="week" data-d="-1" aria-label="Week later" ${S.week ? '' : 'disabled'}>›</button></div>
  <div class="stats">${vak('nieuw', 'nieuwe vacatures')}${vak('sterk', `sterke kandidaten (${STERK}+)`)}${vak('verstuurd', 'verstuurd')}${vak('antwoord', 'met antwoord')}</div>
  ${doe.length ? `<div class="acts klein">${doe.map(([, v2, t]) => `<button class="btn" data-a="nav" data-v="${v2}">${t}</button>`).join('')}</div>` : ''}</div>`;
}
function vNieuw() { return [...S.jobs.values()].filter((j) => j.status === 'nieuw' && !j.verborgen).sort((a, b) => b.score - a.score || String(b.gevonden).localeCompare(String(a.gevonden))); }
function viewVandaag() {
  const n = vNieuw(), max = S.inst.maxPerDag || 5;
  const weg = [...S.jobs.values()].filter((j) => j.verborgen && j.status === 'nieuw').length;
  const uur = new Date().getHours(), groet = uur < 12 ? 'Goedemorgen' : uur < 18 ? 'Goedemiddag' : 'Goedenavond';
  const tel = {}; n.forEach((j) => (j.bronnen || []).forEach((b) => { tel[b] = (tel[b] || 0) + 1; }));
  if (S.bron && !tel[S.bron]) S.bron = '';
  const nf0 = S.bron ? n.filter((j) => (j.bronnen || []).includes(S.bron)) : n;
  const zoek = (S.zoek || '').trim().toLowerCase();
  const nf = zoek ? nf0.filter((j) => `${j.titel} ${j.bedrijf} ${j.plaats} ${j.functie}`.toLowerCase().includes(zoek)) : nf0;
  const filt = Object.keys(tel).length > 1 ? `<div class="chips bronfilter" role="group" aria-label="Filter per site"><button class="chip ${S.bron ? '' : 'on'}" data-a="bron" data-b="">Alle ${n.length}</button>${Object.entries(tel).sort((a, b) => b[1] - a[1]).map(([b, c]) => `<button class="chip ${S.bron === b ? 'on' : ''}" data-a="bron" data-b="${esc(b)}">${esc(b)} ${c}</button>`).join('')}</div>` : '';
  const zoekBalk = `<div class="row" style="margin:8px 0"><input id="zoek" type="search" placeholder="Zoek op titel, bedrijf, plaats…" value="${esc(S.zoek)}" style="flex:1;min-height:40px"><button class="btn" data-a="wiszoek" style="flex:0 0 auto;min-height:40px">✕</button></div>`;
  const top = nf.slice(0, max), rest = nf.slice(max);
  return `<div class="row"><div class="grow"><h1>${groet} 👋</h1><p class="sub" style="margin:0">${S.laden ? 'Laden…' : n.length ? `${n.length} vacatures om te bekijken` : 'Geen nieuwe vacatures. Tik op Nu scannen.'}</p></div><button class="btn o" data-a="scan" ${S.bezig ? 'disabled' : ''}>${S.bezig === 'scan' ? '<span class="spin"></span> Scannen…' : '🔍 Nu scannen'}</button></div>
  ${weekKaart()}
  ${linkKaart()}
  ${filt}
  ${zoekBalk}
  ${top.length ? `<h2>Jouw top ${top.length} van vandaag</h2><div class="jobs">${top.map(jobKaart).join('')}</div>` : ''}
  ${rest.length ? `<h2>Nog ${rest.length} andere</h2><div class="jobs">${rest.map(jobKaart).join('')}</div>` : ''}
  ${weg ? `<p class="sub" style="text-align:center;margin-top:16px"><button class="btn" data-a="nav" data-v="weggefilterd" style="flex:none">🗂 ${weg} weggefilterd bekijken</button></p>` : ''}
  <p class="sub" style="text-align:center">Laatste scan: ${S.meta.laatsteScan ? esc(tijd(S.meta.laatsteScan)) + (dagen(S.meta.laatsteScan) >= 2 ? ` (${Math.floor(dagen(S.meta.laatsteScan))} dagen geleden, tik op Nu scannen)` : '') : 'nog nooit'}. Reistijden zijn schattingen tot ze nagekeken zijn.</p>`;
}
function linkKaart() {
  const bz = S.bezig === 'link';
  return `<div class="card linkkaart"><div class="sec">🔗 Vacature van een website</div><label for="linkUrl">Plak de link van de vacature</label><div class="row" style="flex-wrap:nowrap"><input id="linkUrl" type="url" inputmode="url" placeholder="https://www.vdab.be/vindeenjob/vacatures/…" class="grow"><button class="btn p" data-a="vanlink" ${S.bezig ? 'disabled' : ''} style="flex:none">${bz ? '<span class="spin"></span> Bezig…' : '✍️ Maak brief + mailtekst'}</button></div>
  <details ${S.linkOpen ? 'open' : ''}><summary class="co">Vacaturetekst erbij plakken (optioneel, geeft een betere brief)</summary><textarea id="linkTekst" style="min-height:90px" placeholder="Open de vacature, selecteer alles (Ctrl+A), kopieer en plak hier."></textarea></details></div>`;
}
function viewWeg() {
  const l = [...S.jobs.values()].filter((j) => j.verborgen && j.status === 'nieuw').sort((a, b) => String(b.gevonden).localeCompare(String(a.gevonden)));
  return `<h1>🗂 Weggefilterd</h1><p class="sub">Niets verdwijnt stil: hier zie je waarom een vacature verborgen is.</p>${l.length ? l.map((j) => `<div class="mini"><b>${esc(j.titel)}</b><span class="co">${esc(j.bedrijf)} · ${esc(j.plaats)}</span><div class="rem">${esc(j.filterReden || 'Past niet bij je profiel')}</div><div class="acts" style="margin-top:6px"><button class="btn" data-a="tochtonen" data-id="${j.id}">Toch tonen</button>${j.url ? `<a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">🔗 Bekijk</a>` : ''}</div></div>`).join('') : '<p class="muted">Niets weggefilterd.</p>'}${afgewezenLijst()}`;
}
function afgewezenLijst() {
  const l = [...S.jobs.values()].filter((j) => fase(j) === 'afgewezen').sort((a, b) => String(b.afgewezenOp || b.gevonden).localeCompare(String(a.afgewezenOp || a.gevonden))).slice(0, 30);
  return l.length ? `<h2>👎 Door jou afgewezen</h2>${l.map((j) => `<div class="mini"><b>${esc(j.titel)}</b><span class="co">${esc(j.bedrijf)}${j.plaats ? ' · ' + esc(j.plaats) : ''}</span><div class="acts klein"><button class="btn" data-a="terugzetten" data-id="${esc(j.id)}">↩ Terugzetten</button></div></div>`).join('')}` : '';
}
function viewPakket() {
  const j = S.jobs.get(S.sel);
  if (!j) return '<p class="muted">Kies eerst een vacature op Vandaag.</p>';
  const heeft = !!j.brief;
  const aan = okMail(j.email);
  const ctrl = (j.controle || []).map((c) => `<div class="check"><b class="${c.ok ? '' : 'x'}">${c.ok ? '✓' : '!'}</b>${esc(c.tekst)}</div>`).join('');
  const cvKaart = `<div class="card"><div class="sec">CV uit je Drive</div>${j.cvNaam ? `<div class="row" style="flex-wrap:nowrap"><div class="doc">${(j.cvType || '').includes('google-apps') ? 'DOC' : 'DOCX'}</div><div class="grow"><b>${esc(j.cvNaam)}</b><div class="co">live uit Drive</div></div></div>` : '<p class="co">Wordt gekozen als je de brief maakt.</p>'}
    ${S.cvs && S.cvs.length && heeft ? `<label for="cvKeuze">Ander CV</label><select id="cvKeuze">${S.cvs.map((f) => `<option value="${esc(f.id)}" ${f.id === j.cvId ? 'selected' : ''}>${esc(f.title)}</option>`).join('')}</select>` : ''}</div>`;
  const ontvanger = `<div class="card"><div class="sec">Ontvanger</div><label for="mailAan">E-mailadres (uit de vacature)</label><input id="mailAan" type="email" value="${esc(j.email || '')}" placeholder="Leeg = via de website solliciteren"><p class="co" style="margin:6px 0 0">${aan ? 'Na je goedkeuring staat er een concept in je Gmail, met je CV en je brief (PDF) als bijlage. Jij drukt daar op Verzenden.' : 'Geen adres: solliciteer via de website met de stappen hierboven.'}</p></div>`;
  const brief = `<div class="card"><div class="row"><div class="sec grow" style="margin:0">Motivatiebrief</div>${heeft ? `<span class="chip">${j.taal === 'en' ? 'EN' : 'NL'} · ${j.brief.split(/\s+/).length} woorden</span>` : ''}</div>
    ${heeft ? `<label for="onderwerp">Onderwerp</label><input id="onderwerp" type="text" value="${esc(j.onderwerp)}"><label for="briefTekst">Brief</label><textarea id="briefTekst">${esc(j.brief)}</textarea>
    <label for="mailTekst">Mailtekst${aan ? ' (de tekst van je e-mail)' : ' (voor het berichtveld op de website)'}</label><textarea id="mailTekst" style="min-height:120px">${esc(j.mailtekst || '')}</textarea>
    <div class="acts" style="margin-top:8px"><button class="btn" data-a="opnieuw" data-id="${j.id}" ${S.bezig ? 'disabled' : ''}>🔁 Andere versie</button><button class="btn" data-a="taal" data-id="${j.id}" ${S.bezig ? 'disabled' : ''}>${j.taal === 'en' ? '🇧🇪 In het Nederlands' : '🇬🇧 In het Engels'}</button></div>`
    : `<p class="co">Claude schrijft een brief op maat met je CV uit Drive.</p><button class="btn p" data-a="maak" data-id="${j.id}" ${S.bezig ? 'disabled' : ''} style="width:100%">${S.bezig === 'brief' ? '<span class="spin"></span> Bezig…' : '✍️ Maak mijn brief'}</button>`}</div>`;
  const controle = heeft ? `<div class="card"><div class="sec">Controle door Claude</div>${ctrl || '<p class="co">Geen controle ontvangen.</p>'}<p class="co" style="margin:6px 0 0">Lees zelf ook na: Claude kan zich vergissen.</p></div>` : '';
  let dock = '';
  const f = fase(j);
  if (f === 'brief') dock = `<div class="dock"><button class="btn" data-a="overslaan" data-id="${j.id}">👎 Afwijzen</button><button class="btn g" data-a="keurgoed" data-id="${j.id}" ${S.concept || S.schrijft === j.id ? 'disabled' : ''}>${S.concept === j.id ? '<span class="spin"></span> Bezig…' : '👍 Goedkeuren'}</button></div>`;
  if (f === 'goedgekeurd') dock = `<div class="dock"><button class="btn s" data-a="terug" data-id="${j.id}" aria-label="Goedkeuring intrekken" title="Goedkeuring intrekken" ${S.concept === j.id ? 'disabled' : ''}>↩</button>${aan ? volgendeStap(j) : `<button class="btn g" data-a="verzonden" data-id="${j.id}">✅ Ik heb gesolliciteerd</button>`}</div>`;
  const web = !aan && (f === 'brief' || f === 'goedgekeurd');
  const manueel = web ? `<div class="card webstap"><div class="sec">Solliciteren via de website</div>
    <ol class="stappen"><li>${j.url ? `<a class="btn p" href="${esc(j.url)}" target="_blank" rel="noopener">🔗 Open de vacature</a>` : '<span class="co">Geen link bekend: zoek de vacature op de website.</span>'}</li>
    <li><div class="acts"><button class="btn" data-a="kopieer" data-id="${j.id}">📋 Kopieer brief</button><button class="btn" data-a="kopieermail" data-id="${j.id}">📋 Kopieer mailtekst</button></div></li>
    <li><div class="acts"><button class="btn" data-a="briefpdf" data-id="${j.id}">⬇ Brief als PDF</button>${j.cvId ? `<button class="btn" data-a="cvbestand" data-id="${j.id}">⬇ CV</button><a class="btn" href="${esc(cvLink(j))}" target="_blank" rel="noopener">📄 CV in Drive</a>` : ''}</div><p class="co" style="margin:4px 0 0">Upload je CV en brief in het formulier.</p></li></ol>
    ${j.nagelezen ? '' : '<p class="co" style="margin:6px 0 0">Lees eerst na en tik dan op 👍 Goedkeuren.</p>'}</div>` : '';
  const klaar = j.verstuurd ? `<div class="note">✓ Verstuurd ${esc(tijd(j.verstuurd))}${j.via ? ' · ' + esc(j.via) : ''}</div>` : (j.nagelezen ? `<div class="note">✓ Goedgekeurd ${esc(tijd(j.nagelezen))}${j.conceptId ? ' · concept staat in Gmail, nog niet verzonden' : ''}</div>` : '') + oudConcept(j);
  return `<button class="btn" data-a="nav" data-v="${S.terug}" style="flex:none;min-height:36px">← Terug</button>${stappen(j)}<h1>${j.spontaan ? 'Spontane sollicitatie' : 'Sollicitatiepakket'}</h1><p class="sub">${esc(j.titel)} · ${esc(j.bedrijf)}${j.plaats ? ' · ' + esc(j.plaats) : ''}</p>
  <div class="split"><div>${manueel}${brief}</div><div>${cvKaart}${heeft ? ontvanger : ''}${controle}${klaar}${dock}</div></div>`;
}
function viewSollicitaties() {
  const kol = FASEN.slice(2).map(([f, n]) => [f, n, inFase(f).sort((a, b) => String(b.antwoordOp || b.verstuurd || b.nagelezen || b.gevonden).localeCompare(String(a.antwoordOp || a.verstuurd || a.nagelezen || a.gevonden)))]);
  const dicht = inFase('gesloten');
  const balk = `<div class="pijp">${FASEN.map(([f, n]) => `<button data-a="nav" data-v="${f === 'nieuw' || f === 'gescoord' ? 'vandaag' : f === 'brief' || f === 'goedgekeurd' ? 'goedkeuren' : 'sollicitaties'}"><b data-fase="${f}">${inFase(f).length}</b><span>${n}</span></button>`).join('')}</div>`;
  if (!dicht.length && !kol.some((k) => k[2].length)) return `<h1>📨 Mijn sollicitaties</h1>${balk}<p class="muted">Nog geen sollicitaties. Laat op Goedkeuren brieven schrijven, of tik op Vandaag op Solliciteer.</p>`;
  return `<h1>📨 Mijn sollicitaties</h1>${balk}<p class="sub">Elke kaart toont de volgende stap. Kreeg je antwoord? Tik het aan op de kaart.</p><div class="board">${kol.map(([, n, k]) => `<div class="col"><h3>${n} <span>${k.length}</span></h3>${k.map(flowKaart).join('') || '<div class="co" style="padding:4px">Leeg</div>'}</div>`).join('')}</div>${dicht.length ? `<h2>Afgesloten zonder antwoord</h2>${dicht.map(flowKaart).join('')}` : ''}`;
}
function viewSpontaan() {
  const l = [...S.bedrijven.values()].filter((b) => b.status !== 'verborgen').sort((a, b) => (b.score || 0) - (a.score || 0));
  return `<h1>🏢 Spontaan solliciteren</h1><p class="sub">Bedrijven in de buurt met administratie, onthaal of IT. De lijst komt uit OpenStreetMap en wordt door de geplande scan aangevuld.</p>
  ${l.length ? `<div class="jobs">${l.map((b) => `<div class="card"><div class="title">${esc(b.naam)}</div><div class="co">${esc(b.soort || '')}${b.plaats ? ' · ' + esc(b.plaats) : ''}</div><div class="chips">${reisChip(b.reis)}${okMail(b.email) ? '<span class="chip ok">✉️ e-mail bekend</span>' : '<span class="chip">geen e-mail</span>'}</div><div class="why">${esc(b.reden || '')}</div><div class="acts"><button class="btn p" data-a="spontaan" data-id="${esc(b.id)}">✍️ Spontane sollicitatie</button>${okUrl(b.website) ? `<a class="btn" href="${esc(b.website)}" target="_blank" rel="noopener">🌐 Website</a>` : ''}<button class="btn s" data-a="bedrijfweg" data-id="${esc(b.id)}" aria-label="Verbergen" title="Verbergen">⏭</button></div></div>`).join('')}</div>` : '<div class="note">Nog geen bedrijven. De eerste bedrijvenscan draait met de geplande scan van JobHunter.</div>'}`;
}
function viewCv() {
  if (!S.cvs && !S.cvFout) { laadCvs(); return '<h1>📄 CV & brieven</h1><p class="muted"><span class="spin"></span> CV\'s ophalen uit Drive…</p>'; }
  return `<h1>📄 CV & brieven</h1><p class="sub">Altijd live uit je Google Drive. Pas je CV aan in Drive, dan gebruikt JobHunter meteen de nieuwe versie.</p>
  ${S.cvFout ? `<div class="note err">${esc(S.cvFout)}</div>` : ''}
  <div class="acts" style="margin-bottom:10px"><button class="btn" data-a="cvherlaad" style="flex:none">🔄 Opnieuw ophalen</button>${S.prof.cvMap ? `<a class="btn" style="flex:none" href="https://drive.google.com/drive/folders/${S.prof.cvMap}" target="_blank" rel="noopener">📁 Open map CVs</a>` : ''}</div>
  ${(S.cvs || []).map((f) => `<div class="mini row" style="flex-wrap:nowrap"><div class="doc">${(f.mimeType || '').includes('google-apps') ? 'DOC' : 'DOCX'}</div><div class="grow"><b>${esc(f.title)}</b><span class="co">bijgewerkt ${esc(tijd(f.modifiedTime))}${S.prof.cvMap && f.parentId === S.prof.cvMap ? ' · map CVs' : ''}</span></div>${okUrl(f.viewUrl) ? `<a class="btn" style="flex:none" href="${esc(f.viewUrl)}" target="_blank" rel="noopener">Bekijk</a>` : ''}</div>`).join('')}
  <h2>Brieven</h2>${[...S.jobs.values()].filter((j) => j.brief).sort((a, b) => String(b.verstuurd || b.gevonden).localeCompare(String(a.verstuurd || a.gevonden))).slice(0, 30).map((j) => `<div class="mini"><button data-a="open" data-id="${j.id}" style="all:unset;cursor:pointer;display:block"><b>${esc(j.titel)}</b><span class="co">${esc(j.bedrijf)} · ${esc((KEUZES.find(([k]) => k === keuzeVan(j)) || ['', 'Afgewezen door jou'])[1])}</span></button></div>`).join('') || '<p class="muted">Nog geen brieven.</p>'}`;
}
function viewOefenen() {
  const o = S.oef;
  const keuzes = [...S.jobs.values()].filter((j) => j.status !== 'nieuw' || j.score >= 70).sort((a, b) => (b.status === 'gesprek') - (a.status === 'gesprek') || b.score - a.score).slice(0, 30);
  if (!o) return `<h1>🎤 Gesprek oefenen</h1><p class="sub">Claude speelt recruiter, jij antwoordt, en je krijgt feedback volgens STAR.</p>
    ${keuzes.length ? `<label for="oefJob">Voor welke job?</label><select id="oefJob">${keuzes.map((j) => `<option value="${j.id}">${esc(j.titel)} · ${esc(j.bedrijf)}${j.status === 'gesprek' ? ' (gesprek gepland)' : ''}</option>`).join('')}</select>
    <label>Taal</label><div class="seg" id="oefTaal"><button class="on" data-t="nl">Nederlands</button><button data-t="en">English</button></div><button class="btn p" data-a="oefstart" style="width:100%">Start oefengesprek</button>` : '<p class="muted">Scan eerst vacatures, dan kan je voor een echte job oefenen.</p>'}`;
  const j = S.jobs.get(o.id) || {};
  return `<h1>🎤 Gesprek oefenen</h1><p class="sub">${esc(j.titel)} · vraag ${o.vraagNr} van 8 · ${o.taal === 'en' ? 'English' : 'Nederlands'}</p>
  ${o.log.map((x) => x.wie === 'f' ? `<div class="fb"><b>Feedback</b>\n${esc(x.tekst)}</div>` : `<div class="bubble ${x.wie}">${esc(x.tekst)}</div>`).join('')}
  ${o.bezig ? '<p class="muted"><span class="spin"></span> Claude denkt na…</p>' : o.klaar ? '<div class="note">Klaar! Goed gedaan. Start gerust opnieuw.</div><button class="btn" data-a="oefstop">Opnieuw</button>' : `<label for="oefAntw">Jouw antwoord</label><textarea id="oefAntw" style="min-height:120px" placeholder="Typ je antwoord (of gebruik de spraaktoets van je gsm-toetsenbord)"></textarea><div class="acts" style="margin-top:8px"><button class="btn p" data-a="oefantw">Antwoord versturen</button><button class="btn" data-a="oefstop" style="flex:none">Stoppen</button></div>`}`;
}
const NAV = [['vandaag', '🎯', 'Vandaag'], ['goedkeuren', '👍', 'Goedkeuren'], ['sollicitaties', '📨', 'Sollicitaties', 'Opvolgen'], ['spontaan', '🏢', 'Spontaan'], ['cv', '📄', 'CV & brieven', 'CV'], ['oefenen', '🎤', 'Oefenen']];
let druk = false, uitgesteld = false;
// Niet hertekenen terwijl er een knop ingedrukt is: anders verdwijnt de knop onder de vinger en gaat de tik verloren.
document.addEventListener('pointerdown', () => { druk = true; }, true);
['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, () => { druk = false; if (uitgesteld) setTimeout(() => { if (uitgesteld && !druk) render(); }, 30); }, true));
function render() {
  if (druk) { uitgesteld = true; return; }
  uitgesteld = false;
  const v = S.view;
  const tel = { vandaag: vNieuw().length, goedkeuren: inFase('brief').length + inFase('goedgekeurd').length, sollicitaties: inFase('verstuurd').length + inFase('antwoord').filter((j) => j.status !== 'afgerond').length, spontaan: S.bedrijven.size };
  const actief = v === 'weggefilterd' ? 'vandaag' : v === 'pakket' ? S.terug : v;
  $('#side').innerHTML = `<div class="row" style="margin-bottom:20px;flex-wrap:nowrap"><div class="logo">JH</div><div class="brand">JobHunter<small>v${VERSIE}</small></div></div>${NAV.map(([id, i, t]) => `<button class="${id === actief ? 'on' : ''}" data-a="nav" data-v="${id}">${i} ${t}${tel[id] ? `<span class="chip">${tel[id]}</span>` : ''}</button>`).join('')}<button class="${v === 'weggefilterd' ? 'on' : ''}" data-a="nav" data-v="weggefilterd">🗂 Weggefilterd</button><div class="foot">Laatste scan: ${S.meta.laatsteScan ? esc(tijd(S.meta.laatsteScan)) : 'nog nooit'}</div>`;
  $('#tabs').innerHTML = NAV.map(([id, i, t, kort]) => `<button class="${id === actief ? 'on' : ''}" data-a="nav" data-v="${id}"><i>${i}</i>${kort || t}${id === 'goedkeuren' && tel[id] ? `<em>${tel[id]}</em>` : ''}</button>`).join('');
  $('#scanInfo').textContent = S.meta.laatsteScan ? 'Laatste scan ' + tijd(S.meta.laatsteScan) : 'Nog niet gescand';
  const body = { vandaag: viewVandaag, goedkeuren: viewGoedkeuren, weggefilterd: viewWeg, pakket: viewPakket, sollicitaties: viewSollicitaties, spontaan: viewSpontaan, cv: viewCv, oefenen: viewOefenen }[v]();
  const meld = (S.fout ? `<div class="note err" role="alert">${esc(S.fout)} <button data-a="sluitfout" class="btn" style="flex:none;min-height:32px;margin-left:6px">✕</button></div>` : '') + (S.melding ? `<div class="note" role="status">${S.bezig ? '<span class="spin"></span> ' : ''}${esc(S.melding)}</div>` : '') + (S.ongedaan ? `<div class="note" role="status">${esc(S.ongedaan.tekst)} <button data-a="ongedaan" class="btn" style="flex:none;min-height:36px;margin-left:6px">↩ Ongedaan maken</button></div>` : '');
  const main = $('#main');
  const act = document.activeElement, actId = act && act.id, sel = act && act.selectionStart;
  if (actId === 'briefTekst' || actId === 'onderwerp' || actId === 'oefAntw' || actId === 'mailAan' || actId === 'mailTekst' || actId === 'linkUrl' || actId === 'linkTekst') { $('#meld').innerHTML = meld; return; }
  $('#meld').innerHTML = meld;
  main.innerHTML = body;
  if (actId && document.getElementById(actId)) { const e = document.getElementById(actId); e.focus(); try { if (sel != null) e.setSelectionRange(sel, sel); } catch (x) { } }
}
function nav(v) { if (v === 'pakket' && S.view !== 'pakket') S.terug = S.view; if (v !== S.view) S.ongedaan = null; S.view = v; try { history.replaceState(null, '', '#' + (v === 'pakket' ? S.terug : v)); } catch (e) { } render(); window.scrollTo(0, 0); }

document.addEventListener('input', (e) => { if (e.target && e.target.id === 'zoek') { S.zoek = e.target.value; render(); } });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return;
  const a = b.dataset.a, id = b.dataset.id;
  // Safari geeft een aangetikte knop geen focus: laat het tekstveld zelf los, anders wordt het scherm niet hertekend.
  if (VELDEN[(document.activeElement || {}).id]) document.activeElement.blur();
  if (a === 'nav') return nav(b.dataset.v);
  if (a === 'scan') return scan();
  if (a === 'vanlink') return vanLink();
  if (a === 'bron') { S.bron = b.dataset.b || ''; return render(); }
  if (a === 'wiszoek') { S.zoek = ''; return render(); }
  if (a === 'sluitfout') { S.fout = ''; return render(); }
  if (a === 'solliciteer' || a === 'open') { S.sel = id; nav('pakket'); const j = S.jobs.get(id); if (j && !j.brief && a === 'solliciteer') maakPakket(id); else if (!S.cvs) laadCvs(); return; }
  if (a === 'overslaan') { if (S.view === 'pakket') nav(S.terug); return afwijzen(id); }
  if (a === 'keurgoed') return keurGoed(id);
  if (a === 'verzonden') return verzonden(id);
  if (a === 'conceptweg') return wijzigJob(id, { conceptOud: false });
  if (a === 'fase') return zetFase(id, b.dataset.k);
  if (a === 'ongedaan') { const o = S.ongedaan; S.ongedaan = null; return o && wijzigJob(o.id, o.oud); }
  if (a === 'terugzetten') return wijzigJob(id, { status: S.jobs.get(id).brief ? 'voorbereid' : 'nieuw', afgewezenOp: null });
  if (a === 'batch') { const k = kandidaten(); return maakBrieven(k.l.map((x) => x.j.id).filter((x) => k.gekozen.has(x))); }
  if (a === 'batchstop') { if (S.batch) S.batch.stop = true; return render(); }
  if (a === 'week') { S.week = Math.max(0, Math.min(3, S.week + Number(b.dataset.d))); return render(); }
  if (a === 'tochtonen') return wijzigJob(id, { verborgen: false });
  if (a === 'maak' || a === 'opnieuw') return maakPakket(id, a === 'opnieuw' ? { toon: 'een andere invalshoek, iets persoonlijker' } : null);
  if (a === 'taal') { const j = S.jobs.get(id); return maakPakket(id, { taal: j.taal === 'en' ? 'nl' : 'en' }); }
  if (a === 'terug') return wijzigJob(id, nietGoedgekeurd(S.jobs.get(id)));
  if (a === 'kopieer') { await bewaarVelden(id); const j = S.jobs.get(id); try { await navigator.clipboard.writeText(j.brief); S.melding = 'Brief gekopieerd. Plak hem in het formulier van de vacature.'; } catch (x) { S.fout = 'Kopiëren lukte niet. Selecteer de brief en kopieer hem zelf.'; } return render(); }
  if (a === 'kopieermail') { const j = S.jobs.get(id); await bewaarVelden(id); try { await navigator.clipboard.writeText(S.jobs.get(id).mailtekst || ''); S.melding = 'Mailtekst gekopieerd.'; } catch (x) { S.fout = 'Kopiëren lukte niet. Selecteer de tekst en kopieer hem zelf.'; } return render(); }
  if (a === 'briefpdf') { await bewaarVelden(id); const j = S.jobs.get(id); return bewaarBestand(briefNaam(j), briefPdf(j.brief)); }
  if (a === 'cvbestand') { const j = S.jobs.get(id); S.melding = 'CV ophalen uit Drive…'; render(); try { const cv = await cvOphalen(j); S.melding = ''; return bewaarBestand(cv.naam, cv.b64); } catch (x) { S.melding = ''; S.fout = x && x.code ? foutTekst(x, DRIVE) : 'Kon het CV niet ophalen uit Drive.'; return render(); } }
  if (a === 'cvherlaad') { S.cvs = null; S.cvFout = ''; return laadCvs(true); }
  if (a === 'spontaan') return spontaan(id);
  if (a === 'bedrijfweg') { const bd = S.bedrijven.get(id); if (bd) { S.bedrijven.set(id, Object.assign({}, bd, { status: 'verborgen' })); render(); await upd('bedrijven/' + id, { status: 'verborgen' }).catch(() => { }); } return; }
  if (a === 'oefstart') { const sel = $('#oefJob'); const t = $('#oefTaal button.on'); return oefenStart(sel.value, t ? t.dataset.t : 'nl'); }
  if (a === 'oefantw') return oefenAntwoord($('#oefAntw').value);
  if (a === 'oefstop') { S.oef = null; return render(); }
});
document.addEventListener('click', (e) => { const t = e.target.closest('#oefTaal button'); if (!t) return; document.querySelectorAll('#oefTaal button').forEach((x) => x.classList.toggle('on', x === t)); });
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.matches('select[data-a=status]')) return zetFase(t.dataset.id, t.value);
  if (t.dataset.kies) { const k = kandidaten(); S.gekozen = new Set(k.gekozen); if (t.checked) S.gekozen.add(t.dataset.kies); else S.gekozen.delete(t.dataset.kies); return render(); }
  if (VELDEN[t.id]) { const j = S.jobs.get(S.sel); if (j) { const p = { [VELDEN[t.id][0]]: t.value.slice(0, VELDEN[t.id][1]) }; S.jobs.set(j.id, { ...j, ...p }); await upd('jobs/' + j.id, p).catch(() => { }); } return; }
  if (t.id === 'cvKeuze') { const f = (S.cvs || []).find((x) => x.id === t.value); if (f) await wijzigJob(S.sel, { cvId: f.id, cvNaam: f.title, cvType: f.mimeType, ...nietGoedgekeurd(S.jobs.get(S.sel)) }); }
  if (t.id === 'mailAan') { await wijzigJob(S.sel, { email: okMail(t.value), ...nietGoedgekeurd(S.jobs.get(S.sel)) }); }
});
const VELDEN = { briefTekst: ['brief', 6000], onderwerp: ['onderwerp', 200], mailTekst: ['mailtekst', 2000] };
document.addEventListener('input', (e) => {
  if (!VELDEN[e.target.id]) return;
  const j = S.jobs.get(S.sel); if (!j || fase(j) !== 'goedgekeurd') return;
  const p = nietGoedgekeurd(j); S.jobs.set(j.id, { ...j, ...p }); upd('jobs/' + j.id, p).catch(() => { });
  const d = $('.dock'); if (d) d.innerHTML = `<button class="btn g" data-a="keurgoed" data-id="${esc(j.id)}">👍 Opnieuw goedkeuren</button>`;
});
document.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.open; if (k) { if (e.target.open) S.open.add(k); else S.open.delete(k); } }, true);
async function bewaarVelden(id) {
  const bt = $('#briefTekst'), on = $('#onderwerp'), ma = $('#mailAan'), mt = $('#mailTekst'); const p = {};
  if (bt) p.brief = bt.value.slice(0, 6000); if (on) p.onderwerp = on.value.slice(0, 200); if (ma) p.email = okMail(ma.value); if (mt) p.mailtekst = mt.value.slice(0, 2000);
  if (Object.keys(p).length) await wijzigJob(id, p);
}
async function spontaan(bid) {
  const b = S.bedrijven.get(bid); if (!b) return;
  const id = hash('spontaan|' + norm(b.naam));
  if (!S.jobs.get(id)) await bewaarJob({ id, titel: 'Spontane sollicitatie', bedrijf: b.naam, plaats: b.plaats || '', url: okUrl(b.website), email: okMail(b.email), bronnen: ['Spontaan'], gevonden: nu(), categorie: 'admin', contract: '', uren: '', loonTekst: '', brutoMaand: null, taal: 'nl', score: b.score || 60, reden: b.reden || '', verborgen: false, filterReden: '', reis: b.reis || { modus: 'onbekend' }, status: 'nieuw', brief: '', onderwerp: '', controle: [], nagelezen: null, verstuurd: null, notitie: b.soort || '', spontaan: true });
  S.sel = id; nav('pakket'); maakPakket(id);
}

// ---------- extra ⚙-panelen ----------
function el(tag, cls, txt) { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
function paneelZoek() {
  const p = el('div', 'sas-paneel');
  p.appendChild(el('div', 'sas-label', '🔎 Zoekprofiel'));
  p.appendChild(el('div', 'co', heeftProfiel() ? (S.prof.samenvatting || 'Je profiel is ingevuld.') : 'Nog geen profiel. Vul het hieronder in. Het blijft in je eigen opslag en staat nooit in de code.'));
  const veld = (id, naam, waarde, hoog, hint) => {
    const l = el('label', '', naam); l.htmlFor = id;
    const v = el(hoog ? 'textarea' : 'input'); v.id = id; v.value = waarde; v.placeholder = hint; if (hoog) v.style.minHeight = hoog; else v.type = 'text';
    p.append(l, v); return v;
  };
  const vP = veld('inProfiel', 'Wie ben je en wat zoek je?', S.prof.profiel, '160px', '- Woont in …\n- Vervoer: …\n- Voorkeur functies: 1) … 2) …\n- Diploma en opleiding: …\n- Talen: …');
  const vR = veld('inReis', 'Reistijden vanaf je woonplaats (mag leeg)', S.prof.reistijd, '90px', 'Trein: station A 10 min, station B 25 min …');
  const vS = veld('inSamen', 'Korte samenvatting voor bovenaan (mag leeg)', S.prof.samenvatting, '', 'bv. max 1 uur OV · voltijds');
  const vM = veld('inMap', 'Drive-map met je CV\'s: link of id (mag leeg)', S.prof.cvMap, '', 'https://drive.google.com/drive/folders/…');
  const l1 = el('label', '', 'Bedrijven nooit tonen (komma tussen)'); l1.htmlFor = 'inUitsl';
  const i1 = el('input'); i1.type = 'text'; i1.id = 'inUitsl'; i1.value = (S.inst.uitsluiten || []).join(', ');
  const l2 = el('label', '', 'Maximaal per dag nalezen'); l2.htmlFor = 'inMax';
  const i2 = el('input'); i2.type = 'number'; i2.min = 1; i2.max = 20; i2.id = 'inMax'; i2.value = S.inst.maxPerDag || 5;
  const k = el('button', 'sas-keuze', 'Bewaren'); k.type = 'button';
  const ok = el('span', 'co', '');
  k.onclick = async () => {
    const pr = schoonProfiel({ profiel: vP.value, reistijd: vR.value, samenvatting: vS.value, cvMap: vM.value });
    if (vM.value.trim() && !pr.cvMap) { ok.textContent = ' Die Drive-link herken ik niet. Er is niets bewaard.'; return; }
    if (!pr.profiel && heeftProfiel()) { ok.textContent = ' Je profiel is leeg. Er is niets bewaard, je oude profiel blijft staan.'; return; }
    S.inst = Object.assign({}, S.inst, { uitsluiten: i1.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30), maxPerDag: Math.max(1, Math.min(20, parseInt(i2.value, 10) || 5)) }); try { if (!db) throw new Error('geen opslag'); await zet('jh/instellingen', S.inst); await zet('jh/profiel', pr); S.prof = pr; S.cvs = null; if (S.fout === GEEN_PROFIEL) S.fout = ''; ok.textContent = ' ✓ Bewaard'; } catch (e) { ok.textContent = ' Bewaren mislukt'; } render(); };
  [l1, i1, l2, i2].forEach((x) => p.appendChild(x)); const r = el('div', 'row'); r.append(k, ok); p.appendChild(r);
  return p;
}
function paneelScan() {
  const p = el('div', 'sas-paneel');
  p.appendChild(el('div', 'sas-label', '⏰ Scantijden'));
  p.appendChild(el('div', 'co', 'Als de geplande scans aanstaan: 4 keer per dag (± 07:30, 12:00, 17:00 en 21:30). Je kan ook altijd zelf scannen.'));
  p.appendChild(el('div', 'co', 'Rechtstreeks: VDAB, Randstad/Tempo-Team, Actief, Accent, Manpower, ictjob, StepStone. Via je jobalert-mails: VDAB, Indeed, LinkedIn, Jobat, Accent. "Nu scannen" in de app leest alleen de mails; de websites worden door de geplande scan gelezen.'));
  const rs = S.meta.laatsteResultaat && S.meta.laatsteResultaat.sites; if (rs) p.appendChild(el('div', 'co', 'Vorige scan per site: ' + Object.entries(rs).map(([k, v]) => k + ' ' + v).join(', ')));
  p.appendChild(el('div', 'co', 'Laatste scan: ' + (S.meta.laatsteScan ? tijd(S.meta.laatsteScan) : 'nog nooit') + (S.meta.laatsteResultaat ? ` · ${S.meta.laatsteResultaat.nieuw} nieuw` : '')));
  const k = el('button', 'sas-keuze', '🔍 Nu scannen'); k.type = 'button'; k.onclick = () => { scan(); };
  p.appendChild(k); return p;
}
function paneelMeld() {
  const p = el('div', 'sas-paneel');
  p.appendChild(el('div', 'sas-label', '🐞 Probleem of idee melden'));
  p.appendChild(el('div', 'co', 'Claude leest je meldingen en lost ze op in een volgende versie.'));
  let soort = 'fout';
  const rij = el('div', 'sas-keuzes');
  [['fout', '🐞 Fout'], ['idee', '💡 Idee'], ['vraag', '❓ Vraag']].forEach(([v, t]) => { const b = el('button', 'sas-keuze', t); b.type = 'button'; b.setAttribute('aria-pressed', v === soort); b.onclick = () => { soort = v; rij.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; rij.appendChild(b); });
  const lab = el('label', '', 'Beschrijving'); lab.htmlFor = 'meldTekst';
  const ta = el('textarea'); ta.id = 'meldTekst'; ta.style.minHeight = '90px'; ta.placeholder = 'Bv. "De brief noemde een diploma dat ik niet heb."';
  const k = el('button', 'sas-keuze', 'Verstuur melding'); k.type = 'button';
  const st = el('span', 'co', '');
  k.onclick = async () => {
    if (!ta.value.trim()) { st.textContent = ' Schrijf eerst wat er mis is.'; return; }
    const id = 'm' + Date.now().toString(36);
    try { await zet('meldingen/' + id, { id, type: soort, tekst: ta.value.trim().slice(0, 2000), scherm: S.view, versie: VERSIE, toestel: innerWidth >= 900 ? 'pc/tablet' : 'gsm', breedte: innerWidth, tijd: nu(), status: 'open' }); ta.value = ''; st.textContent = ' ✓ Bedankt, je melding is bewaard.'; }
    catch (e) { st.textContent = ' Bewaren mislukt. Meld het in de chat.'; }
  };
  p.append(rij, lab, ta); const r = el('div', 'row'); r.append(k, st); p.appendChild(r);
  return p;
}

// ---------- start ----------
try { if (!localStorage.getItem('studio-inst:jobhunter')) localStorage.setItem('studio-inst:jobhunter', JSON.stringify({ thema: 'donker', palet: 'standaard', contrast: false, beweging: false, grootte: 100, ruim: false })); } catch (e) { }
const dbP = window.claude && window.claude.use ? window.claude.use('db') : null;
const PAL = [
  { id: 'standaard', naam: 'Oranje nacht', staal: '#ff8a3d', donker: { '--bg': '#0f1420', '--card': '#182033', '--ink': '#e9edf5', '--muted': '#a5aec2', '--line': '#2a3550', '--acc': '#ff8a3d', '--acc2': '#7fb0ff', '--chip': '#222c44', '--accink': '#111' }, licht: { '--bg': '#f4f6fb', '--card': '#ffffff', '--ink': '#14213d', '--muted': '#55607a', '--line': '#dfe3ec', '--acc': '#c2410c', '--acc2': '#1f5fae', '--chip': '#eef1f7', '--ok': '#15803d', '--warn': '#a16207', '--bad': '#b91c1c', '--accink': '#fff' } },
  { id: 'smaragd', naam: 'Smaragd', staal: '#2dd4bf', donker: { '--bg': '#0b1716', '--card': '#122422', '--ink': '#e6f4f1', '--muted': '#9fbdb7', '--line': '#1f3a37', '--acc': '#2dd4bf', '--acc2': '#a3e635', '--chip': '#18302d', '--accink': '#062320' }, licht: { '--bg': '#f2f8f7', '--card': '#ffffff', '--ink': '#0f2a27', '--muted': '#4b6662', '--line': '#d5e5e2', '--acc': '#0f766e', '--acc2': '#4d7c0f', '--chip': '#e6f1ef', '--ok': '#15803d', '--warn': '#a16207', '--bad': '#b91c1c', '--accink': '#fff' } },
  { id: 'indigo', naam: 'Indigo', staal: '#8b7bff', donker: { '--bg': '#0e0f1f', '--card': '#17182f', '--ink': '#ecebff', '--muted': '#a9a8cc', '--line': '#2a2b4d', '--acc': '#8b7bff', '--acc2': '#f472b6', '--chip': '#222443', '--accink': '#0b0a20' }, licht: { '--bg': '#f5f5fd', '--card': '#ffffff', '--ink': '#1b1a3a', '--muted': '#5a5980', '--line': '#e0dff3', '--acc': '#5b4bd6', '--acc2': '#be185d', '--chip': '#edecfa', '--ok': '#15803d', '--warn': '#a16207', '--bad': '#b91c1c', '--accink': '#fff' } },
  { id: 'goud', naam: 'Goud op zwart', staal: '#f5b83d', donker: { '--bg': '#0c0c0d', '--card': '#18181b', '--ink': '#f4f4f5', '--muted': '#a1a1aa', '--line': '#2e2e33', '--acc': '#f5b83d', '--acc2': '#60a5fa', '--chip': '#232327', '--accink': '#111' }, licht: { '--bg': '#fafaf7', '--card': '#ffffff', '--ink': '#18181b', '--muted': '#5b5b63', '--line': '#e4e4e7', '--acc': '#a16207', '--acc2': '#1d4ed8', '--chip': '#f1f1ee', '--ok': '#15803d', '--warn': '#b45309', '--bad': '#b91c1c', '--accink': '#fff' } },
];
function tekenIcoon() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#0f1420'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, 256, 256, 56) : g.rect(0, 0, 256, 256); g.fill();
  g.strokeStyle = '#ff8a3d'; g.lineWidth = 22; g.beginPath(); g.arc(112, 112, 58, 0, Math.PI * 2); g.stroke();
  g.lineCap = 'round'; g.beginPath(); g.moveTo(156, 156); g.lineTo(206, 206); g.stroke();
  g.fillStyle = '#ff8a3d'; g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('JH', 112, 114);
  return c.toDataURL('image/png');
}
async function appIcoon() { try { const d = await window.claude.use('desktop'); if (d && d.app && d.app.dock) await d.app.dock.setIcon(tekenIcoon()); } catch (e) { } }
window.StudioMenu.create({
  plek: document.getElementById('studioGear'), label: 'Instellingen', app: 'JobHunter', versie: VERSIE, datum: DATUM, sleutel: 'jobhunter', basisTekst: '16px', nieuw: NIEUW, paletten: PAL,
  contrast: { licht: { '--muted': '#333', '--line': '#999' }, donker: { '--muted': '#ddd', '--line': '#667' } },
  extra: [{ id: 'zoek', icon: '🔎', label: 'Zoekprofiel', build: paneelZoek }, { id: 'scan', icon: '⏰', label: 'Scantijden', build: paneelScan }, { id: 'meld', icon: '🐞', label: 'Probleem of idee melden', build: paneelMeld }],
  db: dbP, installeer: true,
});
render();
(async () => {
  try { db = dbP ? await dbP : null; } catch (e) { db = null; }
  if (db) luister(); else { S.laden = false; S.fout = 'Opslag is niet beschikbaar in deze weergave. Open JobHunter op claude.ai.'; render(); }
  try { mcp = await window.claude.use('mcp'); } catch (e) { mcp = null; }
  try { sample = await window.claude.use('sample'); } catch (e) { sample = null; }
  try { downloads = await window.claude.use('downloads'); } catch (e) { downloads = null; }
  appIcoon();
  render();
})();
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS.includes(v) && v !== S.view) { S.view = v; render(); } });
window.__JH = S;
}
