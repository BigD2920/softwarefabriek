// De kringloop van een taak, volledig via GitHub, zodat ook een online AI (zoals Freebuff) kan meedoen:
// claim -> klaar -> oordeel van een andere AI -> samengevoegd in de werkversie ploeg/samen.
// Alles staat in verwijzingen op GitHub: refs/claims, refs/klaar, refs/oordelen en refs/opdrachten.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const URL_SF = process.env.PLOEG_URL || 'https://github.com/BigD2920/softwarefabriek.git';
export const WERKTAK = 'ploeg/samen';
export const NAAM = /^[a-z0-9-]{2,30}$/, TAAK = /^[a-z0-9-]{1,60}$/;
const STIL = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64e6 };
export const git = (...a) => execFileSync('git', a, STIL).trim();
export const refs = (patroon, url = URL_SF) => new Map(git('ls-remote', url, patroon).split('\n').filter(Boolean).map(r => r.split('\t').reverse()));

// "kiro-laptop" en "kiro" zijn dezelfde AI: die mag haar eigen werk niet goedkeuren.
export const familie = naam => naam.replace(/-?(laptop|huispc|pc|online)$/, '');

export function zetRef(ref, tekst) {
  const leeg = git('hash-object', '-t', 'tree', '-w', '--stdin');
  const c = git('-c', 'user.name=ploeg', '-c', 'user.email=ploeg@users.noreply.github.com', 'commit-tree', leeg, '-m', tekst);
  git('push', '-q', '--force', URL_SF, `${c}:${ref}`);
}
export function leesRef(ref) { git('fetch', '-q', URL_SF, ref); return git('log', '-1', '--format=%B', 'FETCH_HEAD'); }
export const wisRef = ref => git('push', '-q', URL_SF, `:${ref}`);
export const eigenaar = taak => leesRef(`refs/claims/${taak}`).split(' neemt ')[0];

// Exacte claim-identiteit: lees alleen de refversie uit de snapshot. Bij
// verandering/verdwijnen stoppen we; een oude observatie is geen eigendomsbewijs.
export function claimEigenaar(taak, sha) {
  if (!TAAK.test(String(taak)) || !/^[a-f0-9]{40}$/.test(sha)) throw new Error('Ongeldige claimobservatie.');
  git('fetch', '-q', URL_SF, `refs/claims/${taak}`);
  if (git('rev-parse', 'FETCH_HEAD') !== sha) throw new Error('Claim gewijzigd; controleer opnieuw.');
  const regel = git('log', '-1', '--format=%B', sha).split('\n')[0];
  const naam = regel.split(' neemt ')[0];
  if (!NAAM.test(naam) || regel !== `${naam} neemt ${taak}`) throw new Error('Onbekende claim-eigenaar.');
  return naam;
}
export function bewijsClaim(naam, taak) {
  const sha = refs(`refs/claims/${taak}`).get(`refs/claims/${taak}`);
  if (!sha || claimEigenaar(taak, sha) !== naam) throw new Error('De claim ontbreekt of is van een andere AI.');
  return sha;
}
// Alleen de exact waargenomen (of zelf zojuist aangemaakte) claim intrekken.
// Een concurrerende eigenaar wordt nooit stil verwijderd; onzekere uitkomst is een fout.
export function wisClaim(taak, sha) {
  if (!TAAK.test(String(taak)) || !/^[a-f0-9]{40}$/.test(sha)) throw new Error('Ongeldige claimobservatie.');
  const ref = `refs/claims/${taak}`;
  git('push', '-q', `--force-with-lease=${ref}:${sha}`, URL_SF, `:${ref}`);
}

// Een AI die echt vastzit, laat de taak los zodat een ander ze kan nemen. "Te groot" is geen blokkade.
export function meldGeblokkeerd(naam, taak, reden) {
  if (reden.trim().length < 40) throw new Error('Schrijf precies wat je tegenhoudt en wat je probeerde (minstens 40 tekens).');
  if (/te (groot|veel werk)|too (big|large)|duidelijke (spec|grens)|(aparte|kleinere) taak/i.test(reden)) throw new Error('Te groot of onduidelijk is geen blokkade. Doe de taak in stappen op je eigen tak: eerst het kleinste stuk dat werkt, met een test, commit en push, dan het volgende. Kies zelf de eenvoudigste uitleg van wat onduidelijk is en schrijf die keuze in je commit.');
  const sha = bewijsClaim(naam, taak);
  zetRef(`refs/geblokkeerd/${taak}/${naam}`, reden.trim());
  wisClaim(taak, sha);
}
// Taken die deze AI niet meer krijgt: zelf losgelaten, of al door twee verschillende AI's losgelaten (dan is de manager aan zet).
export function overslaan(naam, namen = [...refs('refs/geblokkeerd/*').keys()]) {
  const per = new Map();
  for (const r of namen) { const [, , t, wie] = r.split('/'); per.set(t, new Set([...(per.get(t) ?? []), familie(wie)])); }
  return new Set([...per].filter(([, w]) => w.has(familie(naam)) || w.size > 1).map(([t]) => t));
}
// Stilte is alleen een waarschuwing, geen toestemming om werk vrij te geven.
// Legacy naam behouden; deze functie meldt alleen waargenomen oude claims.
export function ruimOud(nu = Date.now(), uren = 12) {
  const weg = [];
  for (const [r, sha] of refs('refs/claims/*')) {
    const t = r.slice(12); if (!/^\d+$/.test(t) || actueleKlaarmelding(t, sha)) continue;
    const wie = claimEigenaar(t, sha), tijden = [Number(git('log', '-1', '--format=%ct', sha))], tak = `refs/heads/ai/${wie}/${t}`;
    if (refs(tak).size) { leesRef(tak); tijden.push(Number(git('log', '-1', '--format=%ct', 'FETCH_HEAD'))); }
    if (nu / 1000 - Math.max(...tijden) > uren * 3600) weg.push(`${t} (${wie})`);
  }
  return weg;
}

// De bouwer bindt een klaarmelding aan de exacte claimgeneratie en commit.
// Legacy klaarrefs (twee velden) blijven bewaard, maar tellen niet als bewezen
// voltooiing voor WIP; de huidige eigenaar kan veilig opnieuw klaar melden.
export function meldKlaar(naam, taak) {
  const claimSha = bewijsClaim(naam, taak);
  const tak = `refs/heads/ai/${naam}/${taak}`, sha = /^\d+$/.test(taak) ? refs(tak).get(tak) : 'lola';
  if (!sha) throw new Error(`Je tak ai/${naam}/${taak} staat niet op GitHub. Push eerst je werk.`);
  const ref = `refs/klaar/${taak}`, oud = refs(ref).get(ref) || '';
  if (claimEigenaar(taak, claimSha) !== naam) throw new Error('Claim gewijzigd; meld niet klaar.');
  const leeg = git('hash-object', '-t', 'tree', '-w', '--stdin');
  const c = git('-c', 'user.name=ploeg', '-c', 'user.email=ploeg@users.noreply.github.com', 'commit-tree', leeg, '-m', `${naam} ${sha} ${claimSha}`);
  git('push', '-q', `--force-with-lease=${ref}:${oud}`, URL_SF, `${c}:${ref}`);
  return sha;
}
function actueleKlaarmelding(taak, claimSha) {
  if (!claimSha) return null;
  const eigenaar = claimEigenaar(taak, claimSha);
  const ref = `refs/klaar/${taak}`, readySha = refs(ref).get(ref);
  if (!readySha) return null;
  git('fetch', '-q', URL_SF, ref);
  if (git('rev-parse', 'FETCH_HEAD') !== readySha) throw new Error('Klaarmelding gewijzigd; controleer opnieuw.');
  const velden = git('log', '-1', '--format=%B', readySha).split(/\s+/);
  const [bouwer, sha, gebondenClaim] = velden;
  if (velden.length !== 3 || bouwer !== eigenaar || gebondenClaim !== claimSha) return null;
  if (/^\d+$/.test(taak) ? !/^[a-f0-9]{40}$/.test(sha) : sha !== 'lola') return null;
  // De claim mag tijdens het lezen niet vervangen zijn.
  if (claimEigenaar(taak, claimSha) !== eigenaar) throw new Error('Claim gewijzigd; controleer opnieuw.');
  return { bouwer, sha, claimSha };
}
export function leesKlaar(taak) {
  const claimSha = refs(`refs/claims/${taak}`).get(`refs/claims/${taak}`);
  const klaar = actueleKlaarmelding(taak, claimSha);
  if (!klaar) throw new Error('Geen actuele klaarmelding voor deze claim; huidige eigenaar moet opnieuw klaar melden.');
  return klaar;
}

// Oordelen over precies deze versie. Een nieuwe push vraagt dus altijd een nieuw oordeel.
export function oordelen(taak, sha) {
  return [...refs(`refs/oordelen/${taak}/${sha.slice(0, 12)}/*`).keys()].map(ref => {
    const [kop, ...rest] = leesRef(ref).split('\n');
    return { wie: ref.split('/').at(-1), goed: kop.trim() === 'GOED', tekst: rest.join('\n').trim() };
  });
}
export function mening(bouwer, lijst) { // AANPASSEN weegt altijd zwaarder dan GOED, eigen oordelen tellen niet
  const vreemd = lijst.filter(o => familie(o.wie) !== familie(bouwer));
  if (vreemd.some(o => !o.goed)) return 'aanpassen';
  return vreemd.length ? 'goed' : 'nakijken';
}
export function isSamen(taak) {
  if (!refs(`refs/heads/${WERKTAK}`).size) return false;
  git('fetch', '-q', URL_SF, `refs/heads/${WERKTAK}`);
  return git('log', '--format=%s', 'FETCH_HEAD').split('\n').includes(`samenvoegen: ${taak}`);
}
export function fase(taak, claimSha = refs(`refs/claims/${taak}`).get(`refs/claims/${taak}`)) {
  const klaar = actueleKlaarmelding(taak, claimSha);
  if (!klaar) return { fase: 'bezig' };
  const { bouwer, sha } = klaar;
  // Hey Lola heeft een eigen reviewroute: dit bewijs telt alleen als klaar voor
  // de WIP-limiet, nooit als een commit voor de generieke mergeprocedure.
  if (sha === 'lola') return { fase: 'nakijken', bouwer, sha, lijst: [] };
  if (isSamen(taak)) {
    try {
      git('merge-base', '--is-ancestor', sha, 'FETCH_HEAD');
      return { fase: 'samengevoegd' };
    } catch { /* oud samenvoegrecord bewijst deze commit niet */ }
  }
  const lijst = oordelen(taak, sha);
  return { fase: mening(bouwer, lijst), bouwer, sha, lijst };
}

// Wat een gewone AI nooit zelf mag wijzigen: daarmee zou ze haar eigen controle kunnen afzetten.
const BEWAAKT = /^(\.github\/|scripts\/ploeg\/|skills\/|AGENTS\.md|CLAUDE\.md|LEES_DIT_EERST\.md|\.githooks\/)/;
const SLEUTEL = /gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60}|sk-[A-Za-z0-9_-]{32}|AIza[A-Za-z0-9_-]{35}|BEGIN [A-Z ]*PRIVATE KEY/;
const testbestanden = map => ['scripts', 'launcher/tests'].flatMap(d => existsSync(join(map, d)) ? readdirSync(join(map, d)).filter(f => /\.test\.mjs$/.test(f)).map(f => `${d}/${f}`) : []);

function haalOp(sha, bouwer, taak) {
  git('fetch', '-q', URL_SF, 'refs/heads/main', `refs/heads/ai/${bouwer}/${taak}`);
  git('fetch', '-q', URL_SF, 'refs/heads/main');
  return git('merge-base', 'FETCH_HEAD', sha);
}
export function verschil(taak) {
  const { bouwer, sha } = leesKlaar(taak), basis = haalOp(sha, bouwer, taak);
  const anders = new Set(git('diff', '--name-only', 'FETCH_HEAD', sha).split('\n')); // gelijk aan main is geen wijziging, zoals bijgewerkte scripts
  return { bouwer, sha, bestanden: git('diff', '--name-only', basis, sha).split('\n').filter(f => f && anders.has(f)), tekst: git('diff', basis, sha) };
}
export function samenvoegen(taak) {
  const s = fase(taak);
  if (s.fase === 'samengevoegd') return `${taak} stond al in de werkversie.`;
  if (s.fase !== 'goed') throw new Error(`${taak} mag nog niet samen: ${s.fase === 'nakijken' ? 'geen andere AI keurde deze versie goed' : s.fase}.`);
  const v = verschil(taak);
  const fout = v.bestanden.filter(f => BEWAAKT.test(f));
  if (fout.length) throw new Error(`Raakt bewaakte bestanden (${fout.join(', ')}). Dat keurt alleen een vaste manager goed.`);
  if (SLEUTEL.test(v.tekst)) throw new Error('Er lijkt een sleutel in te staan. Niet samenvoegen, meld het aan BigD.');
  const map = mkdtempSync(join(tmpdir(), 'ploeg-')), g = (...a) => git('-C', map, ...a);
  const basis = refs(`refs/heads/${WERKTAK}`).size ? WERKTAK : 'main';
  git('fetch', '-q', URL_SF, `refs/heads/${basis}`);
  git('worktree', 'add', '-q', '--detach', map, 'FETCH_HEAD');
  try {
    const wie = s.lijst.filter(o => o.goed && familie(o.wie) !== familie(s.bouwer)).map(o => o.wie).join(', ');
    try { g('-c', 'user.name=ploeg', '-c', 'user.email=ploeg@users.noreply.github.com', 'merge', '--no-ff', '-m', `samenvoegen: ${taak}`, '-m', `Gebouwd door ${s.bouwer}, nagekeken door ${wie}.`, s.sha); }
    catch { throw new Error(`${taak} botst met ander werk. De bouwer moet ${basis} in zijn tak mergen en opnieuw klaar melden.`); }
    const { NODE_TEST_CONTEXT, ...omgeving } = process.env;
    const t = spawnSync(process.execPath, ['--test', ...testbestanden(map)], { cwd: map, encoding: 'utf8', timeout: 240e3, env: omgeving });
    if (testbestanden(map).length && t.status !== 0) throw new Error(`Samen met het andere werk falen de tests:\n${(t.stdout || '').split('\n').filter(r => /not ok|✖|Error/.test(r)).slice(0, 12).join('\n')}`);
    execFileSync('git', ['-C', map, 'push', '-q', URL_SF, `HEAD:refs/heads/${WERKTAK}`], { ...STIL, env: { ...process.env, PLOEG_SAMEN: '1' } });
    return `${taak} staat in de werkversie ${WERKTAK} (gebouwd door ${s.bouwer}, nagekeken door ${wie}).`;
  } finally {
    try { git('worktree', 'remove', '--force', map); } catch { rmSync(map, { recursive: true, force: true }); git('worktree', 'prune'); }
  }
}
export function geefOordeel(naam, taak, woord, reden) {
  const { bouwer, sha } = leesKlaar(taak);
  if (sha === 'lola') throw new Error('Hey Lola heeft een eigen nakijkroute.');
  if (familie(naam) === familie(bouwer)) throw new Error('Je eigen werk mag je niet nakijken. Laat het aan een andere AI.');
  if (!['GOED', 'AANPASSEN'].includes(woord)) throw new Error('Het oordeel is precies GOED of AANPASSEN.');
  if ((reden || '').trim().length < 40) throw new Error('Geef bewijs: wat keek je na, in welk bestand, en wat vond je? (minstens 40 tekens)');
  zetRef(`refs/oordelen/${taak}/${sha.slice(0, 12)}/${naam}`, `${woord}\n\n${reden}`);
  return woord === 'GOED' ? samenvoegen(taak) : `${taak} gaat terug naar ${bouwer}, met jouw punten.`;
}
