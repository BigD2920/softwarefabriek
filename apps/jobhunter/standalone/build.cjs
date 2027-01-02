'use strict';
// Reuse exact current owner UI. Only native presentation/transport substitutions;
// no copy of tracker logic, no private config, no publishing/deployment.
const fs=require('node:fs');
const path=require('node:path');
const {bundel}=require('../server/eigenaar/bouw.cjs');
const native=require('./native-ui.cjs');
function once(src,pattern,replacement){
  const hits=src.match(pattern);if(!hits||hits.length!==1)throw Error('Native bundle source contract changed');
  return src.replace(pattern,()=>replacement);
}
function maakNative(bronnen,extraCss){
  const lf=v=>String(v).replace(/\r\n/g,'\n');
  let html=lf(bundel(Object.fromEntries(Object.entries(bronnen).map(([k,v])=>[k,lf(v)]))));extraCss=lf(extraCss);
  html=once(html,/<html lang="nl" data-jh-theme="folio">/g,'<html lang="nl" data-jh-theme="folio" data-jn-screen="jobs">');
  html=once(html,/<nav class="jh-rail"[\s\S]*?<\/nav>/g,native.nav);
  html=once(html,/<\/header>/g,native.mobileGear+'</header>');
  html=once(html,/<p id="k-eigenaar-label">[^<]*<\/p>/g,
    '');
  html=once(html,/<\/summary><p>Kies de vormgeving\./g,'</summary><div id="k-eigenaar-label" class="jn-mode-panel"><span id="jn-native-state">Niet gekoppeld · geen echte trackerdata</span><button type="button" id="jn-demo-toggle">Open demo</button></div><section class="jn-auth-panel" aria-label="Privé aanmelden"><h3>Google-koppeling</h3><p id="jn-auth-status" role="status" aria-live="polite">Native aanmelding nog niet geconfigureerd.</p><label id="jn-remember-label" hidden><input type="checkbox" id="jn-remember"> Onthoud machtiging veilig op dit Windows-toestel</label><div class="jn-auth-actions"><button id="jn-auth-start" type="button" disabled>Google aanmelden</button><button id="jn-auth-resume" type="button" hidden disabled>Hervat opgeslagen machtiging</button><button id="jn-auth-logout" type="button" disabled>Lokaal afmelden</button></div><p>Alleen lezen. Google-toestemming via systeembrowser of Android Google-account; geen inlog in de app.</p></section><div id="jn-advanced-filters"></div><p>Kies de vormgeving.');
  // Move the existing optional filters into Settings at build time. Their IDs
  // and handlers remain canonical, but no legacy nav item survives in native UI.
  const filters=html.match(/<details class="k-filter-box" id="k-filter-box">[\s\S]*?<\/details>/g);
  if(!filters||filters.length!==1)throw Error('Native filter source contract changed');
  html=once(html,/<details class="k-filter-box" id="k-filter-box">[\s\S]*?<\/details>/g,'');
  html=once(html,/<div id="jn-advanced-filters"><\/div>/g,'<div id="jn-advanced-filters">'+once(filters[0],/<summary>Filters<\/summary>/g,'<summary>Geavanceerde filters (optioneel)</summary>')+'</div>');
  html=once(html,/<div class="k-sync-wrap">/g,'<div class="k-sync-wrap"><span id="jn-mode-badge" aria-live="polite">Niet gekoppeld</span>');
  html=once(html,/<main class="k-main" id="k-main">/g,'<main class="k-main" id="k-main"><header class="jn-page-head"><div><h1 id="jn-page-title" tabindex="-1">Vacatures</h1><p id="jn-page-sub">Jouw privéwerkbank</p></div><span class="jn-read-badge">Alleen lezen</span></header><button id="jn-demo-entry" type="button">Probeer fictieve demo (geen sync)</button>');
  html=once(html,/<span>Zoek functie, bedrijf of gemeente<\/span><input id="jh-zoek"/g,'<span>Zoeken</span><input aria-label="Zoek functie, bedrijf of gemeente" aria-describedby="jn-sort-help" id="jh-zoek"');
  html=once(html,/<button id="jh-reset" type="button">Wis zoekopdracht en filters<\/button>/g,'<button id="jh-reset" type="button" aria-label="Wis zoekopdracht en filters" title="Wis zoekopdracht en filters">Wis</button>');
  html=once(html,/<p class="jh-vinden-uitleg">/g,'<p class="jh-vinden-uitleg" id="jn-sort-help">');
  html=once(html,/<h3 id="k-detail-titel"><\/h3>/g,'<h3 id="k-detail-titel" tabindex="-1"></h3>');
  html=once(html,/<div class="k-brief" id="k-detail-brief"><\/div>/g,'<div class="jn-detail-tabs" role="tablist" aria-label="Dossierweergave"><button type="button" id="jn-tab-brief" role="tab" aria-controls="jn-mail-panel" aria-selected="true">Mail / concept</button><button type="button" id="jn-tab-data" role="tab" aria-controls="jn-detail-data" aria-selected="false" tabindex="-1">Gegevens</button></div><section id="jn-mail-panel" role="tabpanel" aria-labelledby="jn-tab-brief"><h4 id="jn-mail-heading">Mailvoorbeeld</h4><dl id="jn-mail-envelope"></dl><p id="jn-mail-note" class="jn-detail-note"></p><div class="k-brief" id="k-detail-brief"></div><div id="jn-mail-actions"></div></section><dl id="jn-detail-data" role="tabpanel" aria-labelledby="jn-tab-data" hidden></dl><p class="jn-detail-note">Geen logboekgegevens in deze privé-weergave; historie toont alleen actuele afgehandelde statussen.</p>');
  html=once(html,/<section class="k-grid" id="k-vacatures"/g,
    '<p id="jn-feedback" role="status" aria-live="polite"></p><p id="jn-fav-empty" hidden>Geen tijdelijke favorieten bij deze filters. Bewaar een vacature met de ster, alleen in deze sessie.</p><section class="k-grid" id="k-vacatures"');
  html=once(html,/<\/main>/g,'</main><section id="jn-placeholder" aria-label="Vacaturedossier"><h2>Jouw vacaturedossier</h2><p>Kies een vacature om de beschikbare brief en bekende trackerinformatie te bekijken. Alleen lezen.</p></section>');
  const styles=html.match(/<style>([\s\S]*?)<\/style>/g);
  if(!styles||styles.length!==1)throw Error('Expected single local stylesheet');
  const css=styles[0].slice(7,-8)+'\n'+extraCss;
  html=once(html,/<style>[\s\S]*?<\/style>/g,'<link rel="stylesheet" href="style.css">');
  const scripts=html.match(/<script>([\s\S]*?)<\/script>/g);
  if(!scripts||scripts.length!==1)throw Error('Expected single owner script');
  let js=scripts[0].slice(8,-9);
  // Shared owner theme init expects the old rail item; native removed it.
  // Scope this substitution to native bundle, leaving live owner web UI alone.
  js=once(js,/\['filters','k-filter-box',true\],/g,'');
  js=once(js,/window\.JHKaartenBron = window\.JHEigenaarBron\.maakBron\(window\.JHEigenaarBron\.googleRpc\(window\.google\)\);/g,
    native.script+'\nwindow.JHKaartenBron = window.JHEigenaarBron.maakBron(window.JHNativeUI.lees,{leesTimeoutMs:55000});\nwindow.JHKaartenBron.opVerandering(window.JHNativeUI.leesStand);');
  js=once(js,/acties\.className = 'k-card-actie';acties\.append\(mailKnop,compareKnop\);/g,
    "acties.className = 'k-card-actie';acties.append(mailKnop,compareKnop,window.JHNativeUI.favoriteButton(item,window.JHEigenaarBron.actieveItems(alleItems),card),window.JHNativeUI.rejectPanel(item,window.JHEigenaarBron.actieveItems(alleItems),card));");
  js=once(js,/function tekenAlles\(\) \{/g,'function tekenAlles() { window.JHNativeUI.herstelFavorieten(window.JHEigenaarBron.actieveItems(alleItems));');
  js=once(js,/return window\.JHVinden\.filterSorteer\([^\n]*\);/g,
    'return window.JHNativeUI.filterScreen(window.JHVinden.filterSorteer(filterItems(window.JHEigenaarBron.actieveItems(alleItems), getFilters()), document.getElementById("jh-zoek").value, document.getElementById("jh-sorteer").value, syncStand?.score_max));');
  js=once(js,/const eigenaarVergelijk = window\.JHVinden\.maakVergelijker\(\);/g,'let nativeDetailFocus=false; const eigenaarVergelijk = window.JHVinden.maakVergelijker();');
  js=once(js,/String\(x\.id\) === String\(geselecteerdId\)/g,'window.JHVinden.sleutel(x) === geselecteerdId');
  js=once(js,/geselecteerdId = String\(lijst\[0\]\.id\);/g,'geselecteerdId = window.JHVinden.sleutel(lijst[0]);');
  js=once(js,/actief && String\(actief\.id\) === String\(item\.id\)/g,'actief && window.JHVinden.sleutel(actief) === window.JHVinden.sleutel(item)');
  js=once(js,/mailKnop\.textContent = [^\n]+;[\s\S]*?card\.onclick = \(\) => \{[\s\S]*?\n    \};/g,`mailKnop.textContent = 'Bekijk dossier';
    window.JHNativeUI.markOpen(mailKnop,item,window.JHEigenaarBron.actieveItems(alleItems));
    function openDossier(){
      if(mailKnop.disabled)return;
      geselecteerdId=window.JHVinden.sleutel(item);detailOpen=true;nativeDetailFocus=true;eigenMelding=null;
      window.JHNativeUI.openen(item);tekenAlles();
    }
    mailKnop.onclick=e=>{e.stopPropagation();openDossier();};
    card.onclick=()=>openDossier();`);
  js=once(js,/const actief = geselecteerdItem\(lijst\);\s*if \(!actief\) detailOpen = false;/g,
    'if(detailOpen && !lijst.some(r=>window.JHVinden.sleutel(r)===geselecteerdId && window.JHNativeUI.isUnique(r,window.JHEigenaarBron.actieveItems(alleItems)))){detailOpen=false;window.JHNativeUI.sluiten();} const actief = geselecteerdItem(lijst); if(!actief)detailOpen=false;');
  js=once(js,/DETAIL_LINK_WRAP_EL\.appendChild\(a\);/g,"const blocked=document.createElement('span');blocked.className='k-geen-link';blocked.textContent='Externe vacaturelink nog niet beschikbaar in deze native preview.';DETAIL_LINK_WRAP_EL.appendChild(blocked);");
  js=once(js,/DETAIL_BRIEF_EL\.className = `k-brief\$\{brief\.heeftBrief \? '' : ' leeg'\}`;/g,
    "DETAIL_BRIEF_EL.className = `k-brief\${brief.heeftBrief ? '' : ' leeg'}`; window.JHNativeUI.detail(actief,syncStand?.score_max,window.JHEigenaarBron.statusTekst,nativeDetailFocus);nativeDetailFocus=false;");
  js=once(js,/document\.getElementById\('k-detail-sluit'\)\.onclick = \(\) => \{/g,
    "document.getElementById('k-detail-sluit').onclick = () => { window.JHNativeUI.sluiten();");
  js=once(js,/if \(e\.key === 'Escape' && detailOpen\) \{/g,"if (e.key === 'Escape' && detailOpen) { window.JHNativeUI.sluiten();");
  js=once(js,/tekenKaarten\(lijst, actief\); vergelijkFocus=null;/g,
    'tekenKaarten(lijst, actief); vergelijkFocus=null;');
  js=once(js,/tekenDetail\(actief\);/g,'tekenDetail(actief);window.JHNativeUI.naKaarten();');
  js=once(js,/\/\/ Start via bron\.start\(\)/g,'window.JHNativeUI.setRender(tekenAlles);\n// Start via bron.start()');
  js+='\nwindow.JHNativeUI.install();\n';
  html=once(html,/<script>[\s\S]*?<\/script>/g,'<script src="app.js"></script>');
  if (/<script\b[^>]*\bsrc\s*=\s*["'](?!app\.js["'])/i.test(html)||/\b(?:src|href)\s*=\s*["']https?:/i.test(html))
    throw Error('External source in native bundle');
  return {html,css,js};
}
const ASSETS=new Set(['index.html','style.css','app.js']);
function controleerDist(dist,io=fs){
  let stat;try{stat=io.lstatSync(dist);}catch(e){if(e.code==='ENOENT')return;throw e;}
  if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Unsafe native dist directory');
  for(const name of io.readdirSync(dist)){
    if(!ASSETS.has(name))throw Error('Unexpected native dist file; use a clean generated directory');
    const child=io.lstatSync(path.join(dist,name));
    if(!child.isFile()||child.isSymbolicLink()||child.nlink>1)throw Error('Unsafe native dist asset');
  }
}
function bouw(map=__dirname){
  const kaarten=path.resolve(map,'../kaarten'),owner=path.resolve(map,'../server/eigenaar');
  const read=(basis,naam)=>fs.readFileSync(path.join(basis,naam),'utf8');
  const a=maakNative({html:read(kaarten,'kaarten.html'),css:read(kaarten,'kaarten.css'),logica:read(kaarten,'logica.js'),scherm:read(kaarten,'kaarten.js'),client:read(owner,'client.js')},read(map,'native.css'));
  const dist=path.resolve(map,'dist');
  // Reject unexpected, non-regular or symlinked output before writing.
  // Never delete a possible private artifact; require a clean build directory.
  controleerDist(dist);
  fs.mkdirSync(dist,{recursive:true});
  // Only these locally built assets; no private config or generated tracker data.
  for(const [name,value] of [['index.html',a.html],['style.css',a.css],['app.js',a.js]])fs.writeFileSync(path.join(dist,name),value);
  return a;
}
if(require.main===module)bouw();
module.exports={maakNative,bouw,controleerDist};
