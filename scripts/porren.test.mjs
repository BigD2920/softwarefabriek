import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { verdeel, isBezig, limietTot, uitleg, naamVan, claudeStand, volgorde, managerPrompt, werkPrompt, magRuimen, magPloegStarten, laadGeheugenModule, zetRegels, stuurBericht, managerStoelen, VERSIE, leesVersie, versieRegel } = createRequire(import.meta.url)('./ploeg/porren.cjs');
const nu = Date.parse('2026-12-29T02:00:00Z'), u = '2026-12-29 01:51:40.4401419 +0000 UTC';

test('Claude telt alleen mee met een vers weekverbruik onder 75% en zonder limiet', () => {
  assert.equal(claudeStand({ u, p: 40, pr: 486541 }, nu).er, true);
  assert.equal(claudeStand({ u, p: 80, pr: 486541 }, nu).er, false);
  assert.equal(claudeStand({ u, p: 10, pr: 7200 }, nu).er, false, 'alleen het 5-uursvenster gekend');
  assert.equal(claudeStand({ u: u.replace('29', '27'), p: 40, pr: 486541 }, nu).er, false, 'te oud');
  assert.equal(claudeStand({ u, p: 40, pr: 486541, limiet: '2026-12-29 03:00:00 +0000 UTC' }, nu).er, false);
  assert.equal(claudeStand(undefined, nu).er, false);
});
test('vaste managers eerst, dan wie al inviel, elk programma een keer', () => {
  const s = [{ id: 's1', h: 'kiro', n: 'kiro-laptop - bouwer' }, { id: 's8', h: 'kiro', n: 'manager - praat hier' }, { id: 's4', h: 'kilocode' }, { id: 's5', h: 'opencode' }, { id: 's2', h: 'agy' }, { id: 's7', h: 'claude-code' }];
  assert.deepEqual(volgorde(s).map(x => x.id), ['s7', 's2', 's8', 's5', 's4']);
  assert.deepEqual(volgorde(s, ['s4']).map(x => x.id), ['s7', 's2', 's4', 's8', 's5']);
  assert.deepEqual(volgorde(s, [], ['opencode', 'kilocode']).map(x => x.id).slice(0, 2), ['s5', 's4']);
});
test('prompts: naam ingevuld, Drive zonder repolink', () => {
  assert.equal(naamVan({ n: 'kilolaptop - bouwer', h: 'kilocode' }), 'kilolaptop');
  assert.equal(naamVan({ n: 'manager - praat hier', h: 'kiro' }), 'kiro');
  assert.match(werkPrompt({ p: 'softwarefabriek', n: 'kilolaptop - bouwer', h: 'kilocode' }), /BigD2920\/softwarefabriek.*neem-taak\.mjs kilolaptop/);
  assert.doesNotMatch(werkPrompt({ p: 'drive', h: 'kiro' }), /github\.com/i);
  assert.match(managerPrompt('kiro', 1), /verdeelt/); assert.match(managerPrompt('kiro', 2), /neemt over/);
});
test('limieten in gewone taal', () => {
  assert.match(uitleg('Individual quota reached. Resets in 2h50m59s.'), /^limiet op tot \d\d:\d\d$|^limiet op tot /);
  assert.match(uitleg('The monthly usage limit has been reached'), /maandlimiet/);
  assert.match(uitleg('Daily free limit reached. Try again in 3h'), /limiet op tot/);
  assert.match(uitleg('Please sign in'), /niet aangemeld/);
});

test('wie bezig is wordt niet gestoord, bij twijfel ook niet', () => {
  const oud = '2026-12-29 01:00:00 +0000 UTC';
  assert.equal(isBezig({ a: 'active', l: oud }, null, nu), true);
  assert.equal(isBezig({ a: 'idle', l: '2026-12-29 01:59:00 +0000 UTC' }, null, nu), true, 'net nog actief');
  assert.equal(isBezig({ a: 'idle', l: oud }, { laatst: nu - 120000, af: true }, nu), true, 'terminalgesprek met verse stap');
  assert.equal(isBezig({ a: 'idle', l: oud }, { laatst: nu - 900000, af: false }, nu), true, 'antwoord nog niet af');
  assert.equal(isBezig({ a: 'idle', l: oud }, { laatst: nu - 900000, af: true }, nu), false);
});
test('verdeling: bezige met rust, uitgevallen vervangen, sterkste achter de hand, nooit boven het maximum', async () => {
  const doe = async (standen, was, max, stuk = []) => {
    const A = Object.entries(standen).map(([h, stand]) => ({ h, stand })), kreeg = [];
    const r = await verdeel(A, was, max, async (x, rol) => { kreeg.push(`${x.h}:${rol}`); x.stand = stuk.includes(x.h) ? 'limiet' : 'bezig'; return x.stand === 'bezig'; });
    return { kreeg, m: r.managers.map(x => x.h), b: r.bouwers.map(x => x.h), r: r.reserve.map(x => x.h) };
  };
  // Claude en Antigravity weg, Kilo is bezig als manager, Kiro blijkt op zijn limiet: OpenCode neemt over.
  assert.deepEqual(await doe({ 'claude-code': 'limiet', agy: 'limiet', kiro: 'vrij', opencode: 'vrij', kilocode: 'bezig' }, ['kilocode'], 3, ['kiro']),
    { kreeg: ['kiro:manager', 'opencode:manager'], m: ['kilocode', 'opencode'], b: [], r: [] });
  assert.deepEqual(await doe({ agy: 'vrij', codex: 'vrij', kiro: 'vrij', opencode: 'vrij', cline: 'vrij' }, [], 3), { kreeg: ['agy:manager', 'codex:manager', 'cline:bouwer'], m: ['agy', 'codex'], b: ['cline'], r: ['kiro', 'opencode'] });
  assert.deepEqual((await doe({ agy: 'bezig', codex: 'bezig', kiro: 'vrij', opencode: 'vrij' }, ['agy', 'codex'], 3, ['opencode'])).r, ['kiro'], 'de sterkste blijft achter de hand');
});
test('limiet tot wanneer', () => {
  assert.equal(limietTot('Individual quota reached. Resets in 2h30m.', nu), nu + 9e6);
  assert.equal(limietTot('monthly usage limit', nu), nu + 864e5);
  assert.equal(limietTot('Free usage limit reached', nu), nu + 36e5);
  assert.equal(limietTot('gewoon tekst', nu), 0);
});
test('geen ongevraagde processtop en geen Hey Lola-autostart zonder expliciete opt-in (#586)', () => {
  assert.equal(magRuimen({}), false);
  assert.equal(magRuimen({ omBeurt: false }), false);
  assert.equal(magRuimen({ omBeurt: 'ja' }), false);
  assert.equal(magRuimen({ omBeurt: true }), true);

  assert.equal(magPloegStarten(['node', 'porren.cjs', '--managers'], false), false, 'geen autostart zonder --met-ploeg');
  assert.equal(magPloegStarten(['node', 'porren.cjs', '--met-ploeg'], true), false, 'niet starten bij krap geheugen');
  assert.equal(magPloegStarten(['node', 'porren.cjs', '--met-ploeg'], undefined), false, 'fail-closed bij onbekend geheugen');
  assert.equal(magPloegStarten(['node', 'porren.cjs', '--met-ploeg', '--proef'], false), false, 'niet starten in proefmodus');
  assert.equal(magPloegStarten(['node', 'porren.cjs', '--met-ploeg', '--zonder-ploeg'], false), false, '--zonder-ploeg wint');
  assert.equal(magPloegStarten(['node', 'porren.cjs', '--met-ploeg'], false), true, 'alleen met expliciete --met-ploeg en voldoende geheugen');
});

test('isBezig faalt dicht bij onleesbare tijdstempel of onbekende activiteit (#586)', () => {
  const oud = '2026-12-29 01:00:00 +0000 UTC';
  assert.equal(isBezig(null, null, nu), true, 'ontbrekende sessie faalt dicht');
  assert.equal(isBezig({ a: 'idle', l: '' }, null, nu), true, 'lege activity_last_at faalt dicht');
  assert.equal(isBezig({ a: 'idle', l: 'ongeldig' }, null, nu), true, 'ongeldige activity_last_at faalt dicht');
  assert.equal(isBezig({ a: 'idle', l: oud }, { onbekend: true }, nu), true, 'onleesbare activiteits-db faalt dicht');
  assert.equal(isBezig({ a: 'idle', l: oud }, { laatst: Number.NaN, af: true }, nu), true, 'ongeldige m.laatst faalt dicht');
});

test('laadGeheugenModule faalt veilig dicht zonder crash als geheugen.cjs ontbreekt (#586)', async () => {
  assert.equal(typeof laadGeheugenModule, 'function');
  const mod = laadGeheugenModule({
    dir: '/pad/dat/niet/bestaat',
    laad: () => { const e = new Error('Cannot find module'); e.code = 'MODULE_NOT_FOUND'; throw e; },
  });
  const bewaker = mod.maakBewaker();
  assert.equal(bewaker.krap(true), true, 'ontbrekende module telt als krap (fail-closed)');
  assert.match(bewaker.stand().reden, /geheugen\.cjs/i);
  assert.equal(mod.magLokaalSlapen({ tijd: Date.now(), pauze: false, vraagLoopt: false }, Date.now(), true), false);
  const plaats = await mod.maakPlaats({ toegestaan: true, krap: () => true });
  assert.equal(plaats.krap, true);
  assert.deepEqual(plaats.gestopt, []);
});

test('de verse REGELS.md komt in de werkruimtemap van het project', async () => {
  const basis = mkdtempSync(join(tmpdir(), 'porren-regels-'));
  try {
    const bron = join(basis, 'REGELS.md'), werkmap = join(basis, 'werkmap');
    writeFileSync(bron, 'eerste regels');
    assert.equal(await zetRegels(werkmap, bron), join(werkmap, 'scripts', 'ploeg', 'REGELS.md'));
    assert.equal(readFileSync(join(werkmap, 'scripts', 'ploeg', 'REGELS.md'), 'utf8'), 'eerste regels');
    assert.equal(await zetRegels(werkmap, bron), '', 'gelijk bestand niet opnieuw schrijven');
    writeFileSync(bron, 'nieuwere regels');
    await zetRegels(werkmap, bron);
    assert.equal(readFileSync(join(werkmap, 'scripts', 'ploeg', 'REGELS.md'), 'utf8'), 'nieuwere regels', 'elke ronde de nieuwste versie');
    assert.equal(await zetRegels('', bron), '', 'zonder werkmap niets doen');
  } finally { rmSync(basis, { recursive: true, force: true }); }
});

test('zonder REGELS.md naast het script haalt zetRegels de versie van main op', async () => {
  const basis = mkdtempSync(join(tmpdir(), 'porren-regels-main-'));
  try {
    const werkmap = join(basis, 'werkmap'), ontbreekt = join(basis, 'bestaat-niet.md');
    const haal = async () => 'regels van main';
    assert.equal(await zetRegels(werkmap, ontbreekt, haal), join(werkmap, 'scripts', 'ploeg', 'REGELS.md'));
    assert.equal(readFileSync(join(werkmap, 'scripts', 'ploeg', 'REGELS.md'), 'utf8'), 'regels van main');
    assert.equal(await zetRegels(werkmap, ontbreekt, haal), '', 'al gelijk, niets te doen');
    const leeg = join(basis, 'werkmap2');
    assert.equal(await zetRegels(leeg, ontbreekt, async () => ''), '', 'niets op te halen, niets schrijven');
    assert.equal(existsSync(join(leeg, 'scripts', 'ploeg', 'REGELS.md')), false);
  } finally { rmSync(basis, { recursive: true, force: true }); }
});

test('een bericht opnieuw sturen: na CHAT_CONTROLLER_NOT_READY of AGENT_EXITED eerst herstarten', () => {
  const proef = (uitvoer) => {
    let i = 0, herstart = 0;
    const geslapen = [];
    const r = stuurBericht(() => uitvoer[i++] ?? { status: 0, stderr: '', stdout: '' }, () => { herstart++; }, (ms) => geslapen.push(ms));
    return { r, herstart, geslapen, pogingen: i };
  };
  const klaar = { status: 0, stderr: '', stdout: '' }, fout = (tekst) => ({ status: 1, stderr: tekst, stdout: '' });
  assert.deepEqual(proef([fout('error: CHAT_CONTROLLER_NOT_READY'), klaar]), { r: klaar, herstart: 1, geslapen: [10000], pogingen: 2 });
  assert.deepEqual(proef([fout('AGENT_EXITED'), fout('AGENT_EXITED'), klaar]), { r: klaar, herstart: 2, geslapen: [10000, 10000], pogingen: 3 });
  assert.equal(proef([fout('NOT_READY'), klaar]).herstart, 0, 'alleen wachten als de AI nog opstart');
  assert.equal(proef([fout('onbekende fout')]).geslapen.length, 0, 'andere fout meteen teruggeven');
  assert.deepEqual(proef([fout('AGENT_EXITED'), fout('AGENT_EXITED'), fout('AGENT_EXITED'), fout('AGENT_EXITED'), klaar]), { r: fout('AGENT_EXITED'), herstart: 3, geslapen: [10000, 10000, 10000], pogingen: 4 }, 'hoogstens vier pogingen, geen herstart meer na de laatste');
});

test('de knop meldt zijn versie en waarschuwt als main nieuwer is', () => {
  assert.equal(leesVersie(readFileSync(join(import.meta.dirname, 'ploeg', 'porren.cjs'), 'utf8')), VERSIE, 'de versie in de kop is leesbaar');
  assert.equal(leesVersie('geen versie hier'), '');
  assert.match(versieRegel(VERSIE, VERSIE), /gelijk aan main/);
  assert.match(versieRegel('2026-12-31a', VERSIE), new RegExp('main heeft ' + VERSIE + '.*werk de lokale kopie bij'));
  assert.match(versieRegel(VERSIE, ''), /onbekend/);
  assert.match(versieRegel(VERSIE, null), /niet gecontroleerd/);
});

test('altijd twee managerstoelen, ook bij volle limieten: namen met hun echte stand', () => {
  const A = [
    { h: 'claude-code', s: { id: 's7', h: 'claude-code', n: 'Claude' }, stand: 'limiet', waarom: 'limiet op tot 03:00' },
    { h: 'agy', s: { id: 's2', h: 'agy', n: 'Antigravity' }, stand: 'limiet', waarom: 'limiet op tot 04:00' },
    { h: 'opencode', s: { id: 's5', h: 'opencode', n: 'OpenCode' }, stand: 'fout', waarom: 'gaf een fout: quota' },
  ];
  const st = managerStoelen(A, [], nu);
  assert.equal(st.length, 2);
  assert.deepEqual(st.map((x) => [x.stoel, x.naam, x.stand]), [[1, 'Claude (claude-code)', 'limiet'], [2, 'Antigravity (agy)', 'limiet']]);
  assert.match(st[0].bewijs, /limiet op tot 03:00/);
  assert.match(st[1].bewijs, /limiet op tot 04:00/);
  assert.equal(st[0].aanbieder === st[1].aanbieder, false, 'nooit twee keer dezelfde aanbieder in de stoelen');
});
test('bezette stoelen houden hun rol, lege stoel zonder bewijs is een vacature', () => {
  const A = [{ h: 'kilocode', s: { id: 's4', h: 'kilocode', n: 'kilo' }, stand: 'vrij', waarom: '' }];
  const bezet = managerStoelen(A, [{ ...A[0], waarom: 'is echt begonnen (2 stappen gezien)' }, { h: 'opencode', s: { id: 's5', h: 'opencode', n: 'oc' }, waarom: 'verdeelt' }], nu);
  assert.deepEqual(bezet.map((x) => [x.naam, x.stand, x.rol]), [['kilo (kilocode)', 'bezet', 'verdeelt het werk'], ['oc (opencode)', 'bezet', 'kijkt na en neemt over']]);
  const leeg = managerStoelen([], [], nu);
  assert.deepEqual(leeg.map((x) => [x.naam, x.stand]), [['vacature', 'onbekend'], ['vacature', 'onbekend']]);
  assert.equal(leeg[0].rol, 'verdeelt het werk'); assert.equal(leeg[1].rol, 'kijkt na en neemt over');
});
test('verouderd bewijs telt niet als stand: dan onbekend', () => {
  const A = [{ h: 'agy', s: { id: 's2', h: 'agy', n: 'Antigravity' }, stand: 'vrij', waarom: 'vrij', t: nu - 2 * 36e5 }];
  const st = managerStoelen(A, [], nu);
  assert.equal(st[0].stand, 'onbekend');
  assert.match(st[0].bewijs, /te oud/);
  assert.equal(managerStoelen([{ ...A[0], t: nu - 60000 }], [], nu)[0].stand, 'vrij');
});
