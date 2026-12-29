// Pure Node-test voor softwarefabriek-volg (geen browser nodig): node test.js
const assert = require('assert');
const Volg = require('./softwarefabriek-volg.js');

let fout = 0;
function chk(naam, fn) {
  try { fn(); console.log('OK   ' + naam); }
  catch (e) { fout++; console.log('FOUT ' + naam + '  ' + e.message); }
}

function nepOpslag() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
function nepInst() {
  const writes = [];
  const inst = {
    instellingen: { thema: 'systeem', palet: 'standaard', contrast: false, beweging: false, grootte: 100, ruim: false },
    zet(veld, waarde) { this.instellingen[veld] = waarde; writes.push([veld, waarde]); },
  };
  return { inst, writes };
}

const VOLLEDIG = '#sf-versie=1&sf-thema=donker&sf-taal=nl&sf-tekst=112&sf-beweging=1&sf-meldingen=0&sf-stem=0';

chk('leest alleen de onschuldige waarden uit het fragment', () => {
  assert.deepStrictEqual(Volg.leesBrug(VOLLEDIG), {
    thema: 'donker', taal: 'nl', tekstgrootte: 112, minderBeweging: true, meldingen: false, stem: false,
  });
});

chk('onbekende of kapotte waarden vallen weg', () => {
  assert.strictEqual(Volg.leesBrug('#sf-versie=1&sf-thema=paars&sf-tekst=999&sf-beweging=ja&sf-sleutel=geheim'), null);
  assert.strictEqual(Volg.leesBrug('#vandaag'), null);
  assert.strictEqual(Volg.leesBrug(''), null);
  assert.strictEqual(Volg.leesBrug(null), null);
  assert.strictEqual(Volg.leesBrug('#sf-versie=2&sf-thema=donker'), null);
});

chk('een half fragment past alleen het geldige veld toe', () => {
  const { inst, writes } = nepInst();
  const volg = Volg.create({ sleutel: 'app', opslag: nepOpslag(), hash: '#sf-versie=1&sf-thema=licht&sf-tekst=wat', inst });
  assert.strictEqual(volg.brug.thema, 'licht');
  assert.strictEqual(volg.brug.tekstgrootte, undefined);
  assert.deepStrictEqual(writes, [['thema', 'licht']]);
  assert.strictEqual(inst.instellingen.grootte, 100);
});

chk('volgen past thema, tekstgrootte en minder beweging toe', () => {
  const { inst, writes } = nepInst();
  Volg.create({ sleutel: 'app', opslag: nepOpslag(), hash: VOLLEDIG, inst });
  assert.deepStrictEqual(writes, [['thema', 'donker'], ['grootte', 112], ['beweging', true]]);
  assert.deepStrictEqual(inst.instellingen, { thema: 'donker', palet: 'standaard', contrast: false, beweging: true, grootte: 112, ruim: false });
});

chk('taal, meldingen en stem raakt de app niet aan', () => {
  const { inst, writes } = nepInst();
  Volg.create({ sleutel: 'app', opslag: nepOpslag(), hash: '#sf-versie=1&sf-taal=en&sf-meldingen=0&sf-stem=1', inst });
  assert.deepStrictEqual(writes, []);
  assert.equal(inst.instellingen.taal, undefined);
});

chk('zonder launcher verandert er niets', () => {
  const { inst, writes } = nepInst();
  const volg = Volg.create({ sleutel: 'app', opslag: nepOpslag(), hash: '', inst });
  assert.strictEqual(volg.brug, null);
  assert.strictEqual(volg.pasToe(), false);
  assert.deepStrictEqual(writes, []);
});

chk('eigen keuze in de app wint, en Volg De Softwarefabriek zet dat terug', () => {
  const opslag = nepOpslag();
  const { inst, writes } = nepInst();
  const een = Volg.create({ sleutel: 'app', opslag, hash: VOLLEDIG, inst });
  assert.strictEqual(een.volgt(), true);
  een.markeerEigen();
  assert.strictEqual(een.volgt(), false);
  // opnieuw openen via de launcher: de eigen keuze blijft staan
  const twee = Volg.create({ sleutel: 'app', opslag, hash: VOLLEDIG, inst });
  assert.strictEqual(twee.pasToe(), false);
  assert.strictEqual(writes.length, 3);
  // de gebruiker koos in de app licht: de knop "Volg De Softwarefabriek" zet donker terug
  inst.zet('thema', 'licht');
  assert.strictEqual(twee.volgWeer(), true);
  assert.strictEqual(twee.volgt(), true);
  assert.strictEqual(inst.instellingen.thema, 'donker');
});

chk('klik in eigen paneel markeert eigen keuze, niet in het volg-paneel', () => {
  const opslag = nepOpslag();
  const { inst } = nepInst();
  const handlers = {};
  const paneel = { addEventListener: (soort, fn) => { handlers[soort] = fn; } };
  const volg = Volg.create({ sleutel: 'app', opslag, hash: VOLLEDIG, inst, paneel });
  const doel = (klassen) => ({ closest: (sel) => (klassen.some((k) => sel.includes(k)) ? {} : null) });
  handlers.click({ target: doel(['sas-keuze']) });
  assert.strictEqual(volg.volgt(), false);
  // terug naar volgen, daarna klik in ons eigen paneel: telt niet als eigen keuze
  volg.volgWeer();
  assert.strictEqual(volg.volgt(), true);
  handlers.click({ target: doel(['sf-volg-paneel', 'sas-keuze']) });
  assert.strictEqual(volg.volgt(), true);
  handlers.change({ target: doel(['sas-schakel']) });
  assert.strictEqual(volg.volgt(), false);
});

chk('kapotte opslag laat de app niet vallen', () => {
  const kapot = { getItem() { throw new Error('geen opslag'); }, setItem() { throw new Error('vol'); }, removeItem() { throw new Error('nee'); } };
  const { inst } = nepInst();
  const volg = Volg.create({ sleutel: 'app', opslag: kapot, hash: VOLLEDIG, inst });
  assert.doesNotThrow(() => volg.markeerEigen());
  assert.doesNotThrow(() => volg.volgWeer());
  assert.strictEqual(inst.instellingen.thema, 'donker');
});

chk('samenvatting noemt alleen wat ontvangen is', () => {
  assert.strictEqual(Volg.samenvatting(Volg.leesBrug('#sf-versie=1&sf-thema=licht&sf-tekst=90')), 'thema licht, tekst 90%');
  assert.strictEqual(Volg.samenvatting(null), '');
});

console.log(fout ? `\n${fout} punt(en) fout.` : '\nAlle punten goed.');
process.exit(fout ? 1 : 0);
