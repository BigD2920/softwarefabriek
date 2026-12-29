// Geeft een AI de volgende vrije taak en claimt ze, ook tussen twee pc's.
// Een claim is een verwijzing refs/claims/<taak> op GitHub: alleen de eerste kan ze maken.
// Gebruik (in je eigen werkmap van softwarefabriek):
//   node scripts/ploeg/neem-taak.mjs <naam>                     volgende taak
//   node scripts/ploeg/neem-taak.mjs <naam> klaar <taak>        werk is gepusht
//   node scripts/ploeg/neem-taak.mjs <naam> vrij <taak>         teruggeven
//   node scripts/ploeg/neem-taak.mjs <naam> geblokkeerd <taak> <reden>
//   node scripts/ploeg/neem-taak.mjs lijst                      wie heeft wat (wijzigt niets)
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { existsSync, writeFileSync } from 'node:fs';
const REPO = 'BigD2920/softwarefabriek', LOLA = 'BigD2920/HeyLola';
const SF_URL = `https://github.com/${REPO}.git`, LOLA_URL = `https://github.com/${LOLA}.git`;
const START = 357; // Het issue met de vaste volgorde van BigD. Wijzig de volgorde daar, niet hier.
const STIL = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
const git = (...a) => execFileSync('git', a, STIL).trim();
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
const refs = (url, patroon) => new Map(git('ls-remote', url, patroon).split('\n').filter(Boolean).map(r => r.split('\t').reverse()));
function claim(taak, naam) {
  const leeg = git('hash-object', '-t', 'tree', '-w', '--stdin');
  const c = git('-c', 'user.name=ploeg', '-c', 'user.email=ploeg@users.noreply.github.com', 'commit-tree', leeg, '-m', `${naam} neemt ${taak}`);
  try { git('push', `--force-with-lease=refs/claims/${taak}:`, SF_URL, `${c}:refs/claims/${taak}`); return true; }
  catch (e) { if (/stale info|rejected|already exists/i.test(String(e.stderr))) return false; throw new Error(String(e.stderr).trim()); }
}
function eigenaar(taak) {
  git('fetch', '-q', SF_URL, `refs/claims/${taak}`);
  return git('log', '-1', '--format=%s', 'FETCH_HEAD').split(' neemt ')[0];
}
function wis(taak) { git('push', SF_URL, `:refs/claims/${taak}`); }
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
async function lolaTaken() {
  const tekst = Buffer.from((await api(`repos/${LOLA}/contents/.ploeg/MEEDOEN.md?ref=ploeg/samen`)).content, 'base64').toString();
  const klaar = new Set();
  for (const c of await alles(`repos/${LOLA}/commits?sha=ploeg/samen`)) {
    const m = c.commit.message.match(/^samenvoegen: (\S+)/); if (m) klaar.add(m[1]);
  }
  const takken = [...refs(LOLA_URL, 'refs/heads/*').keys()];
  return leesLola(tekst, klaar, takken);
}
async function vrijIssue(n, prs) {
  const i = await api(`repos/${REPO}/issues/${n}`);
  if (i.state !== 'open') return null;
  if (prs.some(p => new RegExp(`#${n}\\b`).test(`${p.title} ${p.body || ''}`))) return null;
  const sinds = new Date(Date.now() - 48 * 3600e3).toISOString();
  const recent = await alles(`repos/${REPO}/issues/${n}/comments?since=${sinds}`);
  return recent.some(c => /^\W*bezig:/im.test(c.body)) ? null : i;
}
async function main() {
const [naam, actie, taak, ...rest] = process.argv.slice(2);
if (naam === 'lijst') {
  const c = [...refs(SF_URL, 'refs/claims/*').keys()].map(k => k.slice(12));
  for (const t of c) console.log(`${t}: ${eigenaar(t)}`);
  if (!c.length) console.log('Geen claims.');
  process.exit(0);
}
if (!/^[a-z0-9-]{2,30}$/.test(naam || '')) { console.error('Geef je naam in kleine letters, bijvoorbeeld: kilo'); process.exit(2); }
if (actie) {
  if (!/^[a-z0-9-]+$/.test(taak || '') || !['klaar', 'vrij', 'geblokkeerd'].includes(actie)) { console.error('Gebruik: <naam> klaar|vrij|geblokkeerd <taak>'); process.exit(2); }
  if (!refs(SF_URL, `refs/claims/${taak}`).size) { console.log('Die taak heeft geen claim.'); process.exit(1); }
  if (eigenaar(taak) !== naam) { console.log('Die taak is van een andere AI. Laat ze met rust.'); process.exit(1); }
  if (actie === 'vrij') { wis(taak); console.log(`${taak} is weer vrij.`); }
  // Klaar en geblokkeerd blijven bezet: de manager kijkt na en geeft pas daarna vrij.
  else console.log(`${taak} blijft op jouw naam tot de manager ze nakijkt. ${actie === 'geblokkeerd' ? 'Reden: ' + rest.join(' ') + '. Zet die reden ook als reactie op het issue.' : ''} Neem nu de volgende taak.`);
  process.exit(0);
}
const bezet = refs(SF_URL, 'refs/claims/*');
const isVrij = t => !bezet.has(`refs/claims/${t}`);
for (const { t, wat } of (await lolaTaken()).filter(x => isVrij(x.t))) if (claim(t, naam)) {
  try { zetLolaKlaar(naam, t); } catch (e) { wis(t); throw e; }
  console.log(`TAAK ${t} (Hey Lola): ${wat}
Je werkmap staat klaar: hey-lola-werk, op tak ai/${naam}/${t}, al gepusht als claim.
Lees .ploeg/BOUWPLAN.md en .ploeg/taken/${t}.md, of de rij in .ploeg/MEEDOEN.md. Geen pull request.`);
  process.exit(0);
}
const { bouw, denk } = leesVolgorde((await api(`repos/${REPO}/issues/${START}`)).body);
const prs = await alles(`repos/${REPO}/pulls?state=open`);
for (const n of bouw) if (isVrij(n)) {
  const i = await vrijIssue(n, prs);
  if (i && claim(n, naam)) {
    console.log(`TAAK ${n}: ${i.title}\n${i.html_url}\nTak: ai/${naam}/${n} vanaf origin/main. Lees het issue en de reacties. Push, en maak een pull request als concept.`);
    process.exit(0);
  }
}
const ideeen = [];
for (const n of denk) { const i = await api(`repos/${REPO}/issues/${n}`); if (i.state === 'open') ideeen.push(i); }
ideeen.sort((a, b) => a.comments - b.comments);
if (ideeen[0]) console.log(`IDEE ${ideeen[0].number}: ${ideeen[0].title}\n${ideeen[0].html_url}\nEr is geen vrije bouwtaak. Denk mee: lees de reacties en zet er EEN nieuwe reactie bij met kritiek of een betere uitwerking. Niets bouwen. Begin met je naam.`);
else console.log('Geen vrije taak en geen open idee. Stop en zeg dat.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e.message); process.exit(1); });
