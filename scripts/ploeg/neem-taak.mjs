// Geeft een AI de volgende vrije taak en claimt ze, ook tussen twee pc's.
// Een claim is een verwijzing refs/claims/<taak> op GitHub: alleen de eerste kan ze maken.
// Gebruik (in je eigen werkmap van softwarefabriek):
//   node scripts/ploeg/neem-taak.mjs <naam>                     volgende taak
//   node scripts/ploeg/neem-taak.mjs <naam> --licht             eerst licht werk (foutenjacht, tests, teksten), nakijken pas als er niets anders is
//   node scripts/ploeg/neem-taak.mjs <naam> klaar <taak>        werk is gepusht, een andere AI kijkt het na
//   node scripts/ploeg/neem-taak.mjs <naam> oordeel <taak> GOED|AANPASSEN "<bewijs>"
//   node scripts/ploeg/neem-taak.mjs <naam> vrij <taak>         teruggeven
//   node scripts/ploeg/neem-taak.mjs <naam> geblokkeerd <taak> <reden>
//   node scripts/ploeg/neem-taak.mjs lijst                      wie heeft wat (wijzigt niets)
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { existsSync, writeFileSync } from 'node:fs';
import { URL_SF as SF_URL, TAAK, git, refs as refsVan, leesRef, zetRef, wisRef, eigenaar, meldKlaar, fase, familie, verschil, geefOordeel, meldGeblokkeerd, overslaan, ruimOud, claimEigenaar, bewijsClaim, wisClaim } from './kringloop.mjs';
import { bouwerVanBranch, kiesOpenPrVoorNakijken, formatPrNakijkOpdracht, NAKIJK_VERVAL_MS } from './pr-nakijken.mjs';
import { LOLA_OVERLOOP_DREMPEL, kiesProjectMetOverloop } from './overloop.mjs';
const REPO = 'BigD2920/softwarefabriek', LOLA = 'BigD2920/HeyLola';
const LOLA_URL = `https://github.com/${LOLA}.git`;
const START = 357; // Het issue met de vaste volgorde van BigD. Wijzig de volgorde daar, niet hier.
const STIL = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
const refs = (url, patroon) => refsVan(patroon, url);
// Haalt bouwtaken en denkwerk in volgorde uit issue 357. Hey Lola loopt via .ploeg/MEEDOEN.md.
export function leesVolgorde(tekst) {
  const bouw = [], denk = [];
  let kop = '';
  for (const r of (tekst.split('## Neem de bovenste taak')[1] || '').split('\n')) {
    if (r.startsWith('**')) kop = r;
    if (!r.startsWith('- ')) continue;
    if (/^- \**(later|als laatste)/i.test(r)) continue;
    const lola = /Prioriteit 1:/.test(kop), denkkop = /denkwerk/i.test(kop);
    for (const deel of r.replace(/\]\([^)]*\)/g, ']').split(' · ')) for (const [, n] of deel.matchAll(/#(\d+)/g)) {
      const denkwerk = denkkop || /geen code|zonder code/i.test(deel) || /^- zonder code/i.test(r);
      if (denkwerk) denk.push(+n); else if (!lola) bouw.push(+n);
    }
  }
  return { bouw: [...new Set(bouw)], denk: [...new Set(denk)] };
}
// Vrije taken van Hey Lola uit de tabel in MEEDOEN.md.
export function leesLola(tekst, klaar, takken) {
  return tekst.split('\n').filter(r => /^\| (x-)?\d/.test(r)).map(r => r.split('|').map(s => s.trim())).filter(([, t, , na]) =>
    !klaar.has(t) && !takken.some(k => k.endsWith('/' + t)) && (na === 'niets' || na.split(',').every(x => klaar.has(x.trim())))).map(([, t, wat]) => ({ t, wat }));
}
let token = process.env.GH_TOKEN || '';
if (!token) try { token = execFileSync('gh', ['auth', 'token'], STIL).trim(); } catch { /* werkt ook zonder */ }
async function api(pad) {
  const r = await fetch(`https://api.github.com/${pad}`, { headers: { accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) } });
  if (r.status === 403 || r.status === 429) throw new Error('GitHub laat even geen vragen meer toe. Probeer het over een uur opnieuw, of kijk intussen iets van een ander na.');
  if (!r.ok) throw new Error(`GitHub antwoordt ${r.status} op ${pad}`);
  return r.json();
}
// Alle pagina's van een lijst, met een grens tegen eindeloos doorlopen.
async function alles(pad) {
  const uit = [];
  for (let p = 1; p <= 20; p++) {
    const deel = await api(`${pad}${pad.includes('?') ? '&' : '?'}per_page=100&page=${p}`);
    uit.push(...deel);
    if (deel.length < 100) break;
  }
  return uit;
}
function claim(taak, naam) {
  const leeg = git('hash-object', '-t', 'tree', '-w', '--stdin');
  const c = git('-c', 'user.name=ploeg', '-c', 'user.email=ploeg@users.noreply.github.com', 'commit-tree', leeg, '-m', `${naam} neemt ${taak}`, '-m', randomUUID());
  try { git('push', `--force-with-lease=refs/claims/${taak}:`, SF_URL, `${c}:refs/claims/${taak}`); return c; }
  catch (e) { if (/stale info|rejected|already exists/i.test(String(e.stderr))) return false; throw new Error(String(e.stderr).trim()); }
}
// Eigen kopie van Hey Lola, met een hook die de gedeelde takken weigert.
function zetLolaKlaar(naam, t) {
  const m = 'hey-lola-werk', tak = `ai/${naam}/${t}`;
  if (!existsSync(m)) git('clone', '-q', '-b', 'ploeg/samen', LOLA_URL, m);
  writeFileSync(`${m}/.git/hooks/pre-push`, '#!/bin/sh\nwhile read a b ref c; do case "$ref" in refs/heads/main|refs/heads/ploeg/samen|refs/heads/ploeg/klaar) echo "Niet naar deze tak pushen."; exit 1;; esac; done\nexit 0\n', { mode: 0o755 });
  if (git('-C', m, 'status', '--porcelain', '--untracked-files=no')) throw new Error('In hey-lola-werk ligt nog werk dat niet gecommit is. Maak dat eerst af en push het.');
  git('-C', m, 'fetch', '-q', 'origin');
  git('-C', m, 'checkout', '-q', '-b', tak, '--no-track', 'origin/ploeg/samen');
  git('-C', m, 'push', '-q', '-u', 'origin', tak);
}
async function lolaGegevens() {
  git('fetch', '-q', LOLA_URL, 'refs/heads/ploeg/samen'); // via git, want de API laat zonder aanmelding maar 60 vragen per uur toe
  const tekst = git('show', 'FETCH_HEAD:.ploeg/MEEDOEN.md');
  const klaar = new Set(git('log', '--format=%s', 'FETCH_HEAD').split('\n').map(r => r.match(/^samenvoegen: (\S+)/)?.[1]).filter(Boolean));
  const takken = [...refs(LOLA_URL, 'refs/heads/*').keys()];
  return { tekst, klaar, takken };
}
const lolaTaken = async () => { const { tekst, klaar, takken } = await lolaGegevens(); return leesLola(tekst, klaar, takken); };
// De echte bouwstappen, zonder de foutenjachten (x-).
export async function lolaStand() {
  const { tekst, klaar, takken } = await lolaGegevens();
  const stappen = [...tekst.matchAll(/^\| (\d[\w-]*) \|/gm)].map(m => m[1]), uit = { klaar: [], bezig: [], open: [] };
  for (const s of stappen) uit[klaar.has(s) ? 'klaar' : takken.some(k => k.endsWith('/' + s)) ? 'bezig' : 'open'].push(s);
  return uit;
}
// Wat voorgaat op nieuw bouwen: een opdracht van de manager, eigen werk dat terugkwam, en werk van een ander nakijken.
function voorrang(naam, claims, nakijken = true) {
  const o = [...refs(SF_URL, `refs/opdrachten/${naam}/*`).keys()].sort()[0];
  if (o) { const tekst = leesRef(o); wisRef(o); return `OPDRACHT van de manager: ${tekst}\nGebruik een eigen tak ai/${naam}/<korte-naam>. De gewone regels blijven gelden.`; }
  const klaar = [...refs(SF_URL, 'refs/klaar/*').keys()].map(r => r.slice(11)).filter(t => claims.has(`refs/claims/${t}`));
  let nakijk = '';
  for (const t of klaar) {
    if (!/^\d+$/.test(t)) continue; // Hey Lola heeft een eigen nakijkroute.
    const s = fase(t, claims.get(`refs/claims/${t}`));
    if (s.fase === 'aanpassen' && s.bouwer === naam) return `VERBETER ${t}: een andere AI vroeg aanpassingen op je tak ai/${naam}/${t}.\n${s.lijst.filter(x => !x.goed).map(x => `${x.wie}: ${x.tekst}`).join('\n')}\nWerk elk punt af, push, en meld opnieuw klaar.`;
    if (!nakijk && s.fase === 'nakijken' && familie(s.bouwer) !== familie(naam)) nakijk = t;
  }
  if (!nakijk || !nakijken) return '';
  const v = verschil(nakijk);
  return `NAKIJKEN ${nakijk}: gebouwd door ${v.bouwer}. Taak: https://github.com/${REPO}/issues/${nakijk}
Bouw niets. Lees de taak en de wijziging hieronder. Raakt de test de echte code? Wat ontbreekt? Wat gaat stuk? Is het veilig? Zeg nooit GOED als je iets niet kon nagaan.
Geef daarna je oordeel: node scripts/ploeg/neem-taak.mjs ${naam} oordeel ${nakijk} GOED "wat je nakeek, met bestand en bewijs"  (of AANPASSEN met een genummerde lijst)
Bij GOED voegt het script zelf samen in de werkversie, als de tests slagen.
${v.tekst.slice(0, 60000)}${v.tekst.length > 60000 ? '\n[INGEKORT: haal de tak op om de rest te lezen]' : ''}`;
}
async function vrijIssue(n, prs) {
  const i = await api(`repos/${REPO}/issues/${n}`);
  if (i.state !== 'open') return null;
  if (prs.some(p => new RegExp(`#${n}\\b`).test(`${p.title} ${p.body || ''}`))) return null;
  const sinds = new Date(Date.now() - 48 * 3600e3).toISOString();
  const recent = await alles(`repos/${REPO}/issues/${n}/comments?since=${sinds}`);
  return recent.some(c => /^\W*bezig:/im.test(c.body)) ? null : i;
}
// Een werkmap kan oud zijn: haal eerst de nieuwste scripts van main en start daarmee opnieuw.
function vernieuw() {
  if (process.env.PLOEG_NIEUW || process.env.PLOEG_URL) return;
  try { git('fetch', '-q', SF_URL, 'refs/heads/main'); if (!git('diff', '--name-only', 'FETCH_HEAD', '--', 'scripts/ploeg')) return; git('restore', '--source=FETCH_HEAD', '--', 'scripts/ploeg'); } catch { return; }
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, PLOEG_NIEUW: '1' } });
  process.exit(r.status ?? 1);
}
// Licht werk eerst voor zwakkere modellen: foutenjachten en issues over tests, teksten of uitleg.
export const lichtEerst = (lijst, tekst) => [...lijst].sort((a, b) => isLicht(tekst(b)) - isLicht(tekst(a)));
const isLicht = (t) => /^x-|\b(tests?|testen|tekst(en)?|uitleg|docs?|documentatie|readme|vertaal\w*|typfout\w*)\b/i.test(t);
// WIP-limiet (#590): hoogstens 1 actief bouw/aanpas-werk per familie, en hoogstens 2 open claims totaal.
// Samengevoegde taken tellen nooit mee als open claim.
export function controleerWipLimiet(naam, claimsLijst) {
  const fam = familie(naam);
  const eigen = (claimsLijst || []).filter(c => c && c.fase !== 'samengevoegd' && familie(c.bouwer) === fam);
  const actief = eigen.filter(c => c.fase === 'bezig' || c.fase === 'aanpassen');
  if (actief.length > 0) {
    const lijst = actief.map(c => `${c.taak} (${c.fase})`).join(', ');
    return {
      toegestaan: false,
      reden: `WIP-limiet: familie '${fam}' heeft al actief werk op ${lijst}. Maak eerst je huidige taak af en meld klaar (of geef ze vrij met 'vrij') voor je een nieuwe bouwtaak neemt.`,
    };
  }
  if (eigen.length >= 2) {
    const lijst = eigen.map(c => `${c.taak} (${c.fase})`).join(', ');
    return {
      toegestaan: false,
      reden: `WIP-limiet: familie '${fam}' heeft al ${eigen.length} open claims (${lijst}, maximum 2). Wacht tot er een is afgerond of kijk eerst een taak van een andere familie na.`,
    };
  }
  return { toegestaan: true, reden: '' };
}

// Bepaalt de effectieve fase van een claim op basis van de huidige eigenaar (negeert achtergebleven refs/klaar van een eerdere bouwer).
export function effectieveClaimStatus(taak, huidigeEigenaar, faseInfo) {
  if (!huidigeEigenaar) return null;
  if (faseInfo?.fase === 'samengevoegd') return null;
  if (faseInfo?.bouwer && faseInfo.bouwer !== huidigeEigenaar) {
    return { taak, bouwer: huidigeEigenaar, fase: 'bezig' };
  }
  return { taak, bouwer: huidigeEigenaar, fase: faseInfo?.fase || 'bezig' };
}

function verzamelClaims(bezet) {
  const lijst = [];
  for (const [ref, sha] of bezet) {
    const t = ref.slice(12);
    const huidigeEigenaar = claimEigenaar(t, sha);
    if (!huidigeEigenaar) continue;
    const s = fase(t, sha);
    const item = effectieveClaimStatus(t, huidigeEigenaar, s);
    if (item) lijst.push(item);
  }
  return lijst;
}

// Elke taskclaim gebruikt create-only CAS. De tweede kandidaat die een andere
// actieve familieclaim ziet, trekt uitsluitend zijn eigen exacte SHA terug.
// Bij gelijktijdige kandidaten mogen beide terugtrekken (veilig, geen winnaar
// op basis van taaknummer). Bij onzekere terugtrekking stopt de hele ronde.
export function claimMetWipCheck(taak, naam) {
  const sha = claim(taak, naam);
  if (!sha) return false;
  try {
    const versBezet = refs(SF_URL, 'refs/claims/*');
    if (versBezet.get(`refs/claims/${taak}`) !== sha) throw new Error('Eigen claim gewijzigd; stop en controleer.');
    const overige = verzamelClaims(versBezet).filter(c => c.taak !== String(taak));
    if (controleerWipLimiet(naam, overige).toegestaan) return sha;
  } catch {
    // De lokale claim is nog niet als opdracht afgegeven: alleen deze exacte
    // kandidaat mag worden ingetrokken. Een CAS-fout mag niet worden genegeerd.
  }
  wisClaim(taak, sha);
  return false;
}

// Kiest en claimt één vrije bouwtaak met automatische overloop als Hey Lola < 2 vrije taken heeft (#594).
// Gebruikt standaard de geautoriseerde atomaire claimroute (claimMetWipCheck) en dwingt geheugenOk/vrijeSloten af.
export async function kiesEnClaimBouwTaak({
  naam,
  lola = [],
  bouw = [],
  isVrij = () => true,
  licht = false,
  geheugenOk = true,
  vrijeSloten = 1,
  claimFn = claimMetWipCheck,
  vindIssueFn = async (n) => ({ number: n }),
  titels = null,
}) {
  const vrijeLola = lola.filter(x => x && isVrij(x.t));
  const overloopActief = vrijeLola.length < LOLA_OVERLOOP_DREMPEL;
  const geordendLola = licht ? lichtEerst(vrijeLola, x => x.t) : vrijeLola;
  const geordendBouw = licht && titels ? lichtEerst(bouw, x => titels.get(x) ?? '') : bouw;

  const plan = kiesProjectMetOverloop({
    lolaVrij: geordendLola,
    overigeBouw: geordendBouw,
    isVrij,
    geheugenOk,
    vrijeSloten,
  });

  if (plan.soort === 'pauze') {
    return { soort: 'pauze', reden: plan.reden, overloop: false, taak: null };
  }

  if (plan.soort === 'hey-lola') {
    for (const item of geordendLola) {
      if (!isVrij(item.t)) continue;
      const sha = await claimFn(item.t, naam);
      if (sha) {
        return { soort: 'hey-lola', overloop: overloopActief, taak: item, sha };
      }
    }
  }

  for (const n of geordendBouw) {
    if (!isVrij(n)) continue;
    const issue = await vindIssueFn(n);
    if (!issue) continue;
    const sha = await claimFn(n, naam);
    if (sha) {
      return { soort: 'overloop', overloop: true, taak: n, issue, sha };
    }
  }

  return null;
}

async function main() {
vernieuw();
const licht = process.argv.includes('--licht'), [naam, actie, taak, ...rest] = process.argv.slice(2).filter(a => a !== '--licht');
if (naam === 'lijst') {
  const c = [...refs(SF_URL, 'refs/claims/*').keys()].map(k => k.slice(12));
  for (const t of c) console.log(`${t}: ${eigenaar(t)}`);
  if (!c.length) console.log('Geen claims.');
  process.exit(0);
}
if (!/^[a-z0-9-]{2,30}$/.test(naam || '')) { console.error('Geef je naam in kleine letters, bijvoorbeeld: kilo'); process.exit(2); }
if (actie) {
  if (!TAAK.test(taak || '') || !['klaar', 'vrij', 'geblokkeerd', 'oordeel'].includes(actie)) { console.error('Gebruik: <naam> klaar|vrij|geblokkeerd|oordeel <taak>'); process.exit(2); }
  if (actie === 'oordeel') { console.log(geefOordeel(naam, taak, rest[0], rest.slice(1).join(' '))); process.exit(0); }
  if (!refs(SF_URL, `refs/claims/${taak}`).size) { console.log('Die taak heeft geen claim.'); process.exit(1); }
  if (eigenaar(taak) !== naam) { console.log('Die taak is van een andere AI. Laat ze met rust.'); process.exit(1); }
  if (actie === 'vrij') { wisClaim(taak, bewijsClaim(naam, taak)); console.log(`${taak} is weer vrij.`); }
  else if (actie === 'klaar' && /^\d+$/.test(taak)) { meldKlaar(naam, taak); console.log(`${taak} wacht op een andere AI die het nakijkt. Neem nu de volgende taak.`); }
  else if (actie === 'klaar') { meldKlaar(naam, taak); console.log(`${taak} wordt nagekeken door de ploeg op de laptop. Neem nu de volgende taak.`); }
  else if (actie === 'geblokkeerd') { meldGeblokkeerd(naam, taak, rest.join(' ')); console.log(`${taak} is losgelaten, een andere AI krijgt ze nu. Zet je reden ook als reactie op het issue. Neem nu de volgende taak.`); }
  process.exit(0);
}
try { const weg = ruimOud(); if (weg.length) console.log(`Waarschuwing, 12 uur stil (niet vrijgegeven): ${weg.join(', ')}`); } catch { /* opruimen mag nooit een taak tegenhouden */ }
// Deelt open PR's zonder onafhankelijke review uit als NAKIJKEN, met 2-uurs claim-ref (#619).
async function voorrangPr(naam) {
  try {
    const prs = await alles(`repos/${REPO}/pulls?state=open`);
    const open = prs.filter(p => !p.draft);
    if (!open.length) return '';
    const openNrs = new Set(open.map(p => p.number));
    const nakijkRefs = refs(SF_URL, 'refs/nakijk-pr/*');
    const actieveClaims = new Map();
    for (const r of nakijkRefs.keys()) {
      const nr = Number(r.slice('refs/nakijk-pr/'.length));
      if (!Number.isInteger(nr) || !openNrs.has(nr)) continue;
      try {
        const d = JSON.parse(leesRef(r));
        if (d && d.wie) actieveClaims.set(nr, d);
      } catch { /* corrupte ref negeren */ }
    }
    const eigenNaam = String(naam || '').toLowerCase();
    const eigenFam = familie(eigenNaam);
    const nuMs = Date.now();
    for (const p of open) {
      const bouwer = bouwerVanBranch(p.head?.ref || '');
      if (bouwer && familie(bouwer) === eigenFam) continue;
      const bestaande = actieveClaims.get(p.number);
      if (bestaande && bestaande.wie) {
        const laatstActiefMs = Math.max(Number(bestaande.laatsteActiviteitMs || 0), Number(bestaande.sindsMs || 0));
        if (nuMs - laatstActiefMs < NAKIJK_VERVAL_MS && String(bestaande.wie).toLowerCase() !== eigenNaam) continue;
      }
      let reviews, comments;
      try {
        [reviews, comments] = await Promise.all([
          alles(`repos/${REPO}/pulls/${p.number}/reviews`),
          alles(`repos/${REPO}/issues/${p.number}/comments`),
        ]);
      } catch {
        // Onvolledige API-opvraging mag nooit als "geen review" worden behandeld
        continue;
      }
      const kandidaat = {
        number: p.number,
        title: p.title,
        draft: p.draft,
        headRef: p.head?.ref || '',
        headSha: p.head?.sha || '',
        reviews,
        comments,
      };
      const keuze = kiesOpenPrVoorNakijken({ naam, prs: [kandidaat], actieveClaims, nuMs });
      if (!keuze) continue;
      const refNaam = `refs/nakijk-pr/${keuze.number}`;
      const oudeSha = nakijkRefs.get(refNaam) || '';
      const leeg = git('hash-object', '-t', 'tree', '-w', '--stdin');
      const tijd = Date.now();
      const c = git('-c', 'user.name=ploeg', '-c', 'user.email=ploeg@users.noreply.github.com', 'commit-tree', leeg, '-m', JSON.stringify({ wie: naam, sindsMs: tijd, laatsteActiviteitMs: tijd }));
      try {
        git('push', `--force-with-lease=${refNaam}:${oudeSha}`, SF_URL, `${c}:${refNaam}`);
      } catch {
        return '';
      }
      return formatPrNakijkOpdracht(naam, REPO, keuze);
    }
    return '';
  } catch {
    return '';
  }
}

const bezet = refs(SF_URL, 'refs/claims/*'), over = overslaan(naam);
const eerst = voorrang(naam, bezet, !licht) || (!licht ? await voorrangPr(naam) : '');
if (eerst) { console.log(eerst); process.exit(0); }
const wip = controleerWipLimiet(naam, verzamelClaims(bezet));
if (!wip.toegestaan) {
  // Bij WIP-limiet geen nieuwe bouwtaak uitdelen, maar een nakijk-opdracht (ook voor --licht) mag nog wel.
  const nakijkFallback = licht ? voorrang(naam, bezet, true) : '';
  console.log(nakijkFallback || wip.reden);
  process.exit(0);
}
const isVrij = t => !bezet.has(`refs/claims/${t}`) && !over.has(String(t));
const lola = (await lolaTaken()).filter(x => isVrij(x.t));
if (lola.length < LOLA_OVERLOOP_DREMPEL) {
  console.error(`Overloop actief (#594): Hey Lola heeft nog ${lola.length} vrije taak (< ${LOLA_OVERLOOP_DREMPEL}); vrije AI's stromen door naar de overige projecten.`);
}
const gekozenLola = await kiesEnClaimBouwTaak({
  naam,
  lola,
  bouw: [],
  isVrij,
  licht,
  claimFn: claimMetWipCheck,
});
if (gekozenLola?.soort === 'hey-lola') {
  const { t, wat } = gekozenLola.taak;
  // Een mislukte voorbereiding kan een onzekere remote tak achterlaten.
  // Laat de claim daarom staan en meld de gemaakte fout.
  try { zetLolaKlaar(naam, t); } catch { throw new Error('Hey Lola-voorbereiding mislukt; claim behouden. Controleer en geef expliciet vrij indien veilig.'); }
  console.log(`TAAK ${t} (Hey Lola): ${wat}
Je werkmap staat klaar: hey-lola-werk, op tak ai/${naam}/${t}, al gepusht als claim.
Lees .ploeg/BOUWPLAN.md en .ploeg/taken/${t}.md, of de rij in .ploeg/MEEDOEN.md. Geen pull request.`);
  process.exit(0);
}
const { bouw, denk } = leesVolgorde((await api(`repos/${REPO}/issues/${START}`)).body);
const prs = await alles(`repos/${REPO}/pulls?state=open`);
const titels = licht ? new Map((await alles(`repos/${REPO}/issues?state=open`)).map(i => [i.number, i.title])) : null;
const gekozenOverig = await kiesEnClaimBouwTaak({
  naam,
  lola: [],
  bouw,
  isVrij,
  licht,
  titels,
  claimFn: claimMetWipCheck,
  vindIssueFn: (n) => vrijIssue(n, prs),
});
if (gekozenOverig?.soort === 'overloop') {
  const { taak: n, issue: i } = gekozenOverig;
  console.log(`TAAK ${n}: ${i.title}\n${i.html_url}\nTak: ai/${naam}/${n} vanaf origin/main. Lees het issue en de reacties. Push je tak en meld klaar. Een pull request is niet nodig.`);
  process.exit(0);
}
if (licht) { const n = voorrang(naam, bezet); if (n) { console.log(n); process.exit(0); } }
const ideeen = [];
for (const n of denk) { const i = await api(`repos/${REPO}/issues/${n}`); if (i.state === 'open') ideeen.push(i); }
ideeen.sort((a, b) => a.comments - b.comments);
if (ideeen[0]) console.log(`IDEE ${ideeen[0].number}: ${ideeen[0].title}\n${ideeen[0].html_url}\nEr is geen vrije bouwtaak. Denk mee: lees de reacties en zet er EEN nieuwe reactie bij met kritiek of een betere uitwerking. Niets bouwen. Begin met je naam.`);
else console.log('Geen vrije taak en geen open idee. Stop en zeg dat.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e.message); process.exit(1); });
