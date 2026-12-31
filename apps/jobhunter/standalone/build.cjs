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
  let html=bundel(bronnen);
  html=once(html,/<html lang="nl" data-jh-theme="folio">/g,'<html lang="nl" data-jh-theme="folio" data-jn-screen="jobs">');
  html=once(html,/<nav class="jh-rail"[\s\S]*?<\/nav>/g,native.nav);
  html=once(html,/<\/header>/g,native.mobileGear+'</header>');
  html=once(html,/<p id="k-eigenaar-label">[^<]*<\/p>/g,
    '<div id="k-eigenaar-label"><span id="jn-native-state">Niet gekoppeld · geen echte trackerdata · alleen lezen</span><button type="button" id="jn-demo-toggle">Open fictieve demo</button></div>');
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
  js=once(js,/window\.JHKaartenBron = window\.JHEigenaarBron\.maakBron\(window\.JHEigenaarBron\.googleRpc\(window\.google\)\);/g,
    native.script+'\nwindow.JHKaartenBron = window.JHEigenaarBron.maakBron(window.JHNativeUI.lees);');
  js=once(js,/acties\.className = 'k-card-actie';acties\.append\(mailKnop,compareKnop\);/g,
    "acties.className = 'k-card-actie';acties.append(mailKnop,compareKnop,window.JHNativeUI.favoriteButton(item,window.JHEigenaarBron.actieveItems(alleItems),card));");
  js=once(js,/tekenKaarten\(lijst, actief\); vergelijkFocus=null;/g,
    'window.JHNativeUI.herstelFavorieten(window.JHEigenaarBron.actieveItems(alleItems));tekenKaarten(lijst, actief); vergelijkFocus=null;window.JHNativeUI.naKaarten();');
  js+='\nwindow.JHNativeUI.install();\n';
  html=once(html,/<script>[\s\S]*?<\/script>/g,'<script src="app.js"></script>');
  if (/<script\b[^>]*\bsrc\s*=\s*["'](?!app\.js["'])/i.test(html)||/\b(?:src|href)\s*=\s*["']https?:/i.test(html))
    throw Error('External source in native bundle');
  return {html,css,js};
}
function bouw(map=__dirname){
  const kaarten=path.resolve(map,'../kaarten'),owner=path.resolve(map,'../server/eigenaar');
  const read=(basis,naam)=>fs.readFileSync(path.join(basis,naam),'utf8');
  const a=maakNative({html:read(kaarten,'kaarten.html'),css:read(kaarten,'kaarten.css'),logica:read(kaarten,'logica.js'),scherm:read(kaarten,'kaarten.js'),client:read(owner,'client.js')},read(map,'native.css'));
  const dist=path.resolve(map,'dist');
  fs.mkdirSync(dist,{recursive:true});
  // Only these locally built assets; no private config or generated tracker data.
  for(const [name,value] of [['index.html',a.html],['style.css',a.css],['app.js',a.js]])fs.writeFileSync(path.join(dist,name),value);
  return a;
}
if(require.main===module)bouw();
module.exports={maakNative,bouw};
