'use strict';
/* Reuse the canonical cards instead of maintaining a second interface. */
const fs = require('node:fs');
const path = require('node:path');
const thema = require('./thema.cjs');
const vinden = require('./vinden.cjs');
function vervangEens(tekst, patroon, nieuw) {
  const hits = tekst.match(patroon);
  if (!hits || hits.length !== 1) throw new Error('Onverwachte indeling in JobHunter-bron; bundel niet gebouwd.');
  return tekst.replace(patroon, () => nieuw);
}
function veiligInline(bron, tag) {
  if (new RegExp('</' + tag, 'i').test(bron)) throw new Error('Onveilige inline-bron');
  return bron;
}
function bundel({html, css, logica, scherm, client}) {
  const bronKop = /^import\s*\{[\s\S]*?\}\s*from\s*['"]\.\/logica\.js['"];\s*/gm;
  let ui = vervangEens(scherm, bronKop, '');
  ui = vervangEens(ui, /function kiesBron\(\) \{[\s\S]*?\n\}\n/g, `function kiesBron() { return window.JHKaartenBron; }\n`);
  // Scoped owner-only overrides: same card layout and filtering mechanics,
  // but use the actual score scale and keep historical records outside its count.
  ui = vervangEens(ui, /return filterItems\(alleItems, getFilters\(\)\);/g,
    'return window.JHVinden.filterSorteer(filterItems(window.JHEigenaarBron.actieveItems(alleItems), getFilters()), document.getElementById("jh-zoek").value, document.getElementById("jh-sorteer").value, syncStand?.score_max);');
  ui = vervangEens(ui, /const scoreInfo = formatScore\(item\);/g,
    'const scoreInfo = window.JHEigenaarBron.kaartScore(item, syncStand?.score_max);');
  ui = vervangEens(ui, /\[formatLoon\(item\), formatKanaal\(item\),/g,
    '[window.JHEigenaarBron.statusTekst(item.status), formatLoon(item), formatKanaal(item),');
  ui = vervangEens(ui, /function tekenAlles\(\) \{/g,
    'function tekenAlles() { window.JHEigenaarBron.toonHistorie(alleItems, document); window.JHVinden.tekenVergelijk(document, eigenaarVergelijk, window.JHEigenaarBron.actieveItems(alleItems), syncStand?.score_max, window.JHEigenaarBron.statusTekst, () => { document.getElementById("jh-vergelijk-melding").textContent=""; tekenAlles(); });');
  ui = vervangEens(ui, /const bron = kiesBron\(\);/g, 'const eigenaarVergelijk = window.JHVinden.maakVergelijker();\nlet vergelijkFocus = null;\nconst bron = kiesBron();');
  ui = vervangEens(ui, /card\.append\(kop, afstand, meta, mailKnop\);/g, `const compareKnop = document.createElement('button');
    compareKnop.type = 'button';
    compareKnop.className = 'jh-vergelijk-knop';
    compareKnop.textContent = eigenaarVergelijk.gekozen(item) ? 'Gekozen' : 'Vergelijk';
    compareKnop.setAttribute('aria-pressed', String(eigenaarVergelijk.gekozen(item)));
    compareKnop.setAttribute('aria-label', 'Vergelijk ' + formatTekst(item.titel, 'vacature') + ' bij ' + formatTekst(item.bedrijf, 'bedrijf onbekend'));
    compareKnop.disabled = !eigenaarVergelijk.kanKiezen(item, window.JHEigenaarBron.actieveItems(alleItems));
    if(compareKnop.disabled){compareKnop.title = 'Niet uniek herkenbaar voor vergelijking';compareKnop.textContent = 'Vergelijk (niet uniek)';}
    compareKnop.onclick = (e) => {
      e.stopPropagation();
      const r = eigenaarVergelijk.wissel(item, window.JHEigenaarBron.actieveItems(alleItems));
      document.getElementById('jh-vergelijk-melding').textContent = r.ok ? '' : r.reden;
      if(r.ok){vergelijkFocus = window.JHVinden.sleutel(item);tekenAlles();}
    };
    const acties = document.createElement('div');
    acties.className = 'k-card-actie';acties.append(mailKnop,compareKnop);
    card.append(kop, afstand, meta, acties);
    if(vergelijkFocus !== null && vergelijkFocus === window.JHVinden.sleutel(item)) {
      // The card must be in the DOM before focusing; handled below.
      card._jhFocus = compareKnop;
    }`);
  ui = vervangEens(ui, /tekenKaarten\(lijst, actief\);/g, 'tekenKaarten(lijst, actief); vergelijkFocus=null;');
  ui = vervangEens(ui, /VACATURES_EL\.appendChild\(card\);/g,
    'VACATURES_EL.appendChild(card); if(card._jhFocus){card._jhFocus.focus?.();vergelijkFocus=null;}');
  ui = vervangEens(ui, /: 'Geen vacatures te bekijken\.';/g,
    `: (document.getElementById('jh-zoek').value || getFilters().reistijdMax!==null || getFilters().loonMin!==null || getFilters().kanaal) ? 'Geen vacatures voor deze zoekopdracht of filters.' : 'Geen vacatures te bekijken.';`);
  ui = vervangEens(ui, /document\.getElementById\('k-reset-btn'\)\.onclick = \(\) => \{/g,
    `document.getElementById('jh-zoek').oninput = () => tekenAlles();
document.getElementById('jh-sorteer').onchange = () => tekenAlles();
document.getElementById('jh-reset').onclick = () => document.getElementById('k-reset-btn').onclick();
document.getElementById('jh-vergelijk-wis').onclick = () => {
  eigenaarVergelijk.wis(); document.getElementById('jh-vergelijk-melding').textContent = ''; tekenAlles();
  document.getElementById('jh-vergelijk-kop').focus?.();
};
document.getElementById('k-reset-btn').onclick = () => {
  document.getElementById('jh-zoek').value = '';
  document.getElementById('jh-sorteer').value = 'fit';`);
  const helpers = logica.replace(/^export\s+(?=(?:const|function)\b)/gm, '');
  if (/^\s*(?:import|export)\s/m.test(helpers) || /^\s*(?:import|export)\s/m.test(ui)) throw new Error('Onbekende modulevorm');
  const privéCss = css + '\n#k-eigenaar-label{margin:.5rem 1rem;padding:.65rem .9rem;border:1px solid currentColor;border-radius:.7rem;font-weight:650} #k-actiebalk{display:none!important} #k-eigenaar-historie{margin-bottom:10px} #k-eigenaar-historie li{margin:.5rem 0}' + thema.css + vinden.css;
  const js = client + '\n' + thema.script + '\n' + vinden.script + '\nwindow.JHKaartenBron = window.JHEigenaarBron.maakBron(window.JHEigenaarBron.googleRpc(window.google));\n(function(){\n"use strict";\n' + helpers + '\n' + ui + '\n})();';
  let pagina = vervangEens(html, /<link rel="stylesheet" href="kaarten\.css">/g, '<style>' + veiligInline(privéCss,'style') + '</style>');
  pagina = vervangEens(pagina, /<html lang="nl">/g, '<html lang="nl" data-jh-theme="folio">');
  pagina = vervangEens(pagina, /<div class="k-shell">/g, '<div class="k-shell">' + thema.nav);
  pagina = vervangEens(pagina, /JobHunter\s*<small id="k-teller">/g, 'JobHunter ' + thema.mascot + '<small id="k-teller" aria-live="polite">');
  pagina = vervangEens(pagina, /<main class="k-main" id="k-main">/g, '<main class="k-main" id="k-main">' + thema.settings + vinden.markup);
  pagina = vervangEens(pagina, /<div class="k-banner hidden" id="k-banner" role="alert"><\/div>/g,
    '<p id="k-eigenaar-label">Privé · Alleen lezen · Echte tracker, geen voorbeeldgegevens</p><div class="k-banner hidden" id="k-banner" role="alert"></div>');
  pagina = vervangEens(pagina, /<section class="k-grid" id="k-vacatures" aria-label="Vacatures"><\/section>/g,
    '<details id="k-eigenaar-historie" class="k-filter-box"><summary id="k-eigenaar-historie-teller">Niet te beoordelen</summary><ul id="k-eigenaar-historie-lijst"></ul></details><section class="k-grid" id="k-vacatures" aria-label="Vacatures" tabindex="-1"></section>');
  pagina = vervangEens(pagina, /<script src="\.\.\/mobiel\/sync\/bron\.js"><\/script>\s*<script src="\.\.\/mobiel\/sync\/nep-bron\.js"><\/script>\s*<script type="module" src="kaarten\.js"><\/script>/g, '<script>' + veiligInline(js,'script') + '</script>');
  // All code is local; no accidental external scripts, fonts or demo data.
  if (/<script\b[^>]*\bsrc\s*=/i.test(pagina) || /<link\b[^>]*rel="stylesheet"/i.test(pagina)) throw new Error('Externe bron in eigenaar-bundel');
  return pagina;
}
function bouw(uit, map = __dirname) {
  const kaarten = path.resolve(map, '../../kaarten');
  const lees = (basis, naam) => fs.readFileSync(path.join(basis, naam), 'utf8');
  const pagina = bundel({
    html: lees(kaarten,'kaarten.html'), css: lees(kaarten,'kaarten.css'),
    logica: lees(kaarten,'logica.js'), scherm: lees(kaarten,'kaarten.js'), client: lees(map,'client.js'),
  });
  fs.mkdirSync(uit, { recursive: false });
  // Only public source files. Never read or copy private config, data, keys.
  fs.writeFileSync(path.join(uit,'JobHunter.html'), pagina);
  fs.writeFileSync(path.join(uit,'Code.gs'), lees(map,'Code.gs'));
  fs.writeFileSync(path.join(uit,'Logica.gs'), lees(path.resolve(map,'..'),'logica.js'));
  fs.writeFileSync(path.join(uit,'appsscript.json'), lees(map,'appsscript.json'));
}
if (require.main === module) {
  if (!process.argv[2]) throw new Error('Geef een nieuwe uitvoermap op.');
  bouw(path.resolve(process.argv[2]));
}
module.exports = { bundel, bouw };
