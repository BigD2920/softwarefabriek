import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const map = mkdtempSync(join(tmpdir(), 'kringloop-')), bron = join(map, 'bron.git'), werk = join(map, 'werk');
const g = (...a) => execFileSync('git', ['-C', werk, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bron]); execFileSync('git', ['init', '-q', '-b', 'main', werk]);
const zet = (pad, tekst) => { mkdirSync(join(werk, pad, '..'), { recursive: true }); writeFileSync(join(werk, pad), tekst); };
const tak = (naam, taak, pad, tekst) => { g('checkout', '-q', '-B', `ai/${naam}/${taak}`, 'main'); zet(pad, tekst); g('add', '-A'); g('commit', '-qm', taak); g('push', '-qf', bron, `HEAD:refs/heads/ai/${naam}/${taak}`); };
zet('scripts/a.test.mjs', "import test from 'node:test'; import a from 'node:assert'; import { x } from '../x.mjs'; test('x', () => a.equal(x, 1));\n"); zet('x.mjs', 'export const x = 1;\n');
g('add', '-A'); g('commit', '-qm', 'begin'); g('push', '-q', bron, 'main');
process.env.PLOEG_URL = bron; process.chdir(werk);
const k = await import('./ploeg/kringloop.mjs');
const bewijs = 'x.mjs nagelezen, de test leest de echte waarde en die klopt.';

test('van klaar tot werkversie, alleen na een oordeel van een andere AI', () => {
  tak('kiro', '1', 'y.mjs', 'export const y = 2;\n');
  k.zetRef('refs/claims/1', 'kiro neemt 1');
  assert.equal(k.fase('1').fase, 'bezig');
  k.meldKlaar('kiro', '1');
  assert.equal(k.fase('1').fase, 'nakijken');
  assert.throws(() => k.samenvoegen('1'), /geen andere AI/);
  assert.throws(() => k.geefOordeel('kiro-laptop', '1', 'GOED', bewijs), /eigen werk/);
  assert.throws(() => k.geefOordeel('kilo', '1', 'GOED', 'ok'), /bewijs/);
  k.geefOordeel('kilo', '1', 'AANPASSEN', bewijs);
  assert.equal(k.fase('1').fase, 'aanpassen');
  tak('kiro', '1', 'y.mjs', 'export const y = 3;\n');
  k.meldKlaar('kiro', '1');
  assert.equal(k.fase('1').fase, 'nakijken', 'een nieuwe versie vraagt een nieuw oordeel');
  assert.match(k.geefOordeel('kilo', '1', 'GOED', bewijs), /werkversie/);
  assert.equal(k.fase('1').fase, 'samengevoegd');
});
test('rode tests, bewaakte bestanden en sleutels komen er niet in', () => {
  const probeer = (n, pad, tekst) => { tak('kiro', n, pad, tekst); k.zetRef(`refs/claims/${n}`, `kiro neemt ${n}`); k.meldKlaar('kiro', n); return () => k.geefOordeel('kilo', n, 'GOED', bewijs); };
  assert.throws(probeer('2', 'x.mjs', 'export const x = 9;\n'), /falen de tests/);
  assert.throws(probeer('3', 'scripts/ploeg/z.mjs', '1;\n'), /bewaakte/);
  assert.throws(probeer('4', 'z.mjs', `const s = "ghp_${'a1B2'.repeat(9)}";\n`), /sleutel/);
  assert.equal(k.isSamen('2') || k.isSamen('3') || k.isSamen('4'), false);
});

test('geblokkeerd geeft de taak vrij, te groot telt niet, en stille claims blijven behouden', () => {
  k.zetRef('refs/claims/91', 'kilo neemt 91');
  assert.throws(() => k.meldGeblokkeerd('kilo', '91', 'Te groot voor een sessie, beter als aparte kleinere taak.'), /geen blokkade/);
  assert.ok(k.refs('refs/claims/91').size);
  k.meldGeblokkeerd('kilo', '91', 'npm ci faalt: het pakket sherpa ontbreekt op Windows, ook na opnieuw proberen.');
  assert.equal(k.refs('refs/claims/91').size, 0);
  assert.ok(k.overslaan('kilolaptop').has('91')); assert.ok(!k.overslaan('kiro').has('91'));
  assert.ok(k.overslaan('kiro', ['refs/geblokkeerd/91/kilo', 'refs/geblokkeerd/91/opencode']).has('91'));
  k.zetRef('refs/claims/92', 'kiro neemt 92');
  assert.deepEqual(k.ruimOud(), []);
  const sha = k.refs('refs/claims/92').get('refs/claims/92');
  assert.deepEqual(k.ruimOud(Date.now() + 13 * 3600e3).filter(x => x.startsWith('92')), ['92 (kiro)']);
  assert.equal(k.refs('refs/claims/92').get('refs/claims/92'), sha, 'oude claim is niet verwijderd');
  // Verander de ref alleen in deze lokale fixture; oude rollback mag de nieuwe eigenaar niet raken.
  k.zetRef('refs/claims/92', 'ander neemt 92');
  const nieuw = k.refs('refs/claims/92').get('refs/claims/92');
  assert.throws(() => k.wisClaim('92', sha));
  assert.equal(k.refs('refs/claims/92').get('refs/claims/92'), nieuw);
  assert.throws(() => k.bewijsClaim('kiro', '92'), /andere AI/);
  k.wisClaim('92', k.bewijsClaim('ander', '92'));
  assert.equal(k.refs('refs/claims/92').size, 0);
});

// Oorspronkelijke race: A was al toegelaten, B meldt een lager taaknummer.
// Bare repository is lokaal: geen GitHub-refs of echte worker worden geraakt.
test('WIP na claim: volgende kandidaat uit dezelfde familie trekt alleen zichzelf in, in beide volgordes', async () => {
  const { claimMetWipCheck } = await import('./ploeg/neem-taak.mjs');
  for (const [a,b] of [['502','501'],['501','502']]) {
    const sha = claimMetWipCheck(a,'fixture');
    assert.match(sha, /^[a-f0-9]{40}$/);
    assert.equal(claimMetWipCheck(b,'fixture-laptop'),false);
    assert.equal(k.refs(`refs/claims/${a}`).get(`refs/claims/${a}`),sha);
    assert.equal(k.refs(`refs/claims/${b}`).size,0);
    // Een andere familie kan nog wel bouwen.
    const ander = claimMetWipCheck(b,'fixtureander');
    assert.match(ander, /^[a-f0-9]{40}$/);
    k.wisClaim(b, ander);
    k.wisClaim(a, sha);
  }
  // Zelfde taak opnieuw claimen maakt een andere identiteit, niet ABA met
  // dezelfde commit-boodschap in dezelfde seconde.
  const eerste = claimMetWipCheck('502','fixture');
  k.wisClaim('502',eerste);
  const tweede = claimMetWipCheck('502','fixture');
  assert.notEqual(eerste,tweede);
  assert.throws(()=>k.wisClaim('502',eerste));
  k.wisClaim('502',tweede);
});

test('gelijktijdige kandidaten uit twee werkmappen worden nooit allebei toegelaten', async () => {
  const broncode = new URL('./ploeg/neem-taak.mjs', import.meta.url).href;
  const mappen = [join(map,'worker-a'),join(map,'worker-b')];
  for (const dir of mappen) execFileSync('git',['clone','-q',bron,dir]);
  const start = (dir, taak, naam) => new Promise((resolve,reject) => {
    execFile(process.execPath,['--input-type=module','-e',
      `import { claimMetWipCheck } from ${JSON.stringify(broncode)}; console.log(JSON.stringify(claimMetWipCheck(${JSON.stringify(taak)},${JSON.stringify(naam)})))`
    ], {cwd:dir,env:{...process.env,PLOEG_URL:bron}}, (error,stdout) => error ? reject(error) : resolve(JSON.parse(stdout.trim())));
  });
  const result = await Promise.all([start(mappen[0],'901','gelijktijdig'),start(mappen[1],'902','gelijktijdig-laptop')]);
  assert.ok(result.filter(Boolean).length <= 1, 'hoogstens een kandidaat krijgt een opdracht');
  for (const [i,t] of ['901','902'].entries()) {
    assert.equal(k.refs(`refs/claims/${t}`).get(`refs/claims/${t}`),result[i] || undefined);
    if (result[i]) k.wisClaim(t,result[i]);
  }
});

test('oude klaarref van dezelfde familie of dezelfde naam maakt nieuwe claim nooit inactief', async () => {
  const { claimMetWipCheck } = await import('./ploeg/neem-taak.mjs');
  tak('generatie', '810', 'nieuw.mjs', 'export const nieuw = 1;');
  const eerste = claimMetWipCheck('810','generatie');
  k.meldKlaar('generatie','810');
  assert.equal(k.fase('810').fase,'nakijken');
  k.wisClaim('810',eerste);
  // Zelfde naam na release: oude klaarref is niet gebonden aan de nieuwe SHA.
  const tweede = claimMetWipCheck('810','generatie');
  assert.match(tweede,/^[a-f0-9]{40}$/);
  assert.notEqual(tweede, eerste);
  assert.equal(k.fase('810').fase,'bezig');
  assert.throws(()=>k.leesKlaar('810'),/opnieuw klaar melden/);
  assert.equal(claimMetWipCheck('811','generatie-laptop'),false);
  // Ook een legacy klaarref met dezelfde naam en inhoud mag geen WIP-doorbraak geven.
  const werkSha = k.refs('refs/heads/ai/generatie/810').get('refs/heads/ai/generatie/810');
  k.zetRef('refs/klaar/810', `generatie ${werkSha}`);
  assert.equal(k.fase('810').fase,'bezig');
  assert.equal(claimMetWipCheck('811','generatie-laptop'),false);
  k.wisClaim('810',tweede);
  const derde = claimMetWipCheck('810','generatie-laptop');
  assert.match(derde,/^[a-f0-9]{40}$/);
  assert.equal(k.fase('810').fase,'bezig');
  assert.equal(claimMetWipCheck('811','generatie'),false);
  k.wisClaim('810',derde);
  // Normale actuele klaarmelding blijft de tweede taak toestaan.
  const vierde = claimMetWipCheck('810','generatie');
  k.meldKlaar('generatie','810');
  const volgende = claimMetWipCheck('811','generatie');
  assert.match(volgende,/^[a-f0-9]{40}$/);
  k.wisClaim('811',volgende); k.wisClaim('810',vierde);
});


// Deze CLI-proef gebruikt uitsluitend de lokale bare fixture. Manager-vrij
// heeft geen betrouwbare stopbron en mag ook met een extra tekst/SHA niet wissen.
test('legacy manager-vrij is fail-closed en laat claim, klaar en blokkades intact', () => {
  const taak = '991';
  k.zetRef(`refs/claims/${taak}`, `fixture neemt ${taak}`);
  const sha = k.refs(`refs/claims/${taak}`).get(`refs/claims/${taak}`);
  k.zetRef(`refs/klaar/${taak}`, `fixture lola ${sha}`);
  k.zetRef(`refs/geblokkeerd/${taak}/ander`, 'blokkeerde eerder; dit bewijs blijft behouden');
  const snapshot = () => [...k.refs('refs/claims/*'), ...k.refs('refs/klaar/*'), ...k.refs('refs/geblokkeerd/*')];
  const voor = snapshot();
  const cli = new URL('./ploeg/manager.mjs', import.meta.url);
  for (const extra of [[], ['fixture',sha,'stop-bevestigd']]) {
    assert.throws(() => execFileSync(process.execPath, [fileURLToPath(cli),'vrij',taak,...extra], {
      env: {...process.env,PLOEG_URL:bron}, encoding:'utf8', stdio:['ignore','pipe','pipe']
    }), e => e.status === 1 && /geen geverifieerd stopbewijs/i.test(e.stderr));
    assert.deepEqual(snapshot(),voor);
  }
  // Geautoriseerde zelfvrijgave blijft de eigen exacte claim verwijderen,
  // maar gooit de klaar- of blokkadehistorie niet weg.
  execFileSync(process.execPath, [fileURLToPath(new URL('./ploeg/neem-taak.mjs',import.meta.url)),'fixture','vrij',taak], {
    env: {...process.env,PLOEG_URL:bron}, encoding:'utf8', stdio:['ignore','pipe','pipe']
  });
  assert.equal(k.refs(`refs/claims/${taak}`).size,0);
  assert.ok(k.refs(`refs/klaar/${taak}`).size);
  assert.ok(k.refs(`refs/geblokkeerd/${taak}/ander`).size);
});
