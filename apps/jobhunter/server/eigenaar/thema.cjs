'use strict';
// Private owner-only presentation. Nothing here reads tracker records or calls RPC.
const THEMES = Object.freeze([
  { id:'folio', name:'A · Folio Focus', desc:'Warm papier · terracotta', colors:['#f5eee4','#fffaf3','#a33d24'] },
  { id:'signal', name:'B · Signal Terminal', desc:'Mat antraciet · signaaloranje', colors:['#181b1e','#24292e','#ff9d59'] },
  { id:'nordic', name:'C · Nordic Lola', desc:'Bosgroen · salie · crème', colors:['#e8eee4','#fffdf4','#315d47'] },
  { id:'lounge', name:'D · Lounge Ink', desc:'Aubergine · zacht roze · editorial', colors:['#2d2130','#38293d','#f2a9bf'] },
]);
const icons = {
  jobs:'<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16M10 12v2h4v-2"/>',
  filters:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M10 3h4l1 3 3 1 3 3v4l-3 3-3 1-1 3h-4l-1-3-3-1-3-3v-4l3-3 3-1z"/>'
};
function icon(id){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';}
const nav = '<nav class="jh-rail" aria-label="JobHunter navigatie"><span class="jh-rail-logo" aria-hidden="true">JH</span>'+[
 ['jobs','Vacatures'],['filters','Filters'],['history','Historie'],['settings','Instellingen']
].map(([id,label])=>'<button type="button" class="jh-nav" id="jh-nav-'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(id)+'<span>'+label+'</span></button>').join('')+'</nav>';
const mascot = '<svg class="jh-lola" viewBox="0 0 40 40" aria-hidden="true"><path fill="#d0c8b7" d="M5 18 5 5l11 6 8 0L35 5v13l4 9-6 7-13 4-13-4-6-7z"/><path fill="#555053" d="M8 9 14 14 8 19zm24 0-6 5 6 5zM10 19l7-4 3 6 3-6 7 4-3 10H13z"/><path fill="#f3eddf" d="m9 24 7-2 4 2 4-2 7 2-3 7-8 4-8-4z"/><path fill="#29282b" d="M13 20h3v3h-3zm11 0h3v3h-3zm-7 6h6l-3 3z"/><path d="M17 31q3 2 6 0" fill="none" stroke="#29282b" stroke-width="1.5" stroke-linecap="round"/></svg>';
const settings = '<details class="k-filter-box jh-settings" id="jh-settings"><summary>Instellingen · thema</summary><p>Kies de vormgeving. Alleen deze themakeuze blijft op dit apparaat bewaard (indien toegestaan); trackerdata niet.</p><fieldset><legend>Themapakket</legend><div class="jh-theme-grid">'+THEMES.map(t=>'<label class="jh-theme-option jh-preview-'+t.id+'"><input id="jh-theme-'+t.id+'" type="radio" name="jh-theme" value="'+t.id+'"><span class="jh-swatch" aria-hidden="true" style="--sw-bg:'+t.colors[0]+';--sw-card:'+t.colors[1]+';--sw-acc:'+t.colors[2]+'"><i></i><b></b><em></em></span><strong>'+t.name+'</strong><span>'+t.desc+'</span></label>').join('')+'</div></fieldset><p id="jh-theme-status" role="status" aria-live="polite"></p></details>';
function initTheme(win, doc) {
  const values=['folio','signal','nordic','lounge'];
  const key='jobhunter.eigenaar.thema.v1';
  let active='folio', writable=true;
  const get=id=>doc.getElementById(id);
  try { const saved=win.localStorage.getItem(key); if(values.includes(saved))active=saved; } catch (_) { writable=false; }
  function apply(value, save) {
    if(!values.includes(value)) return;
    active=value;
    doc.documentElement.setAttribute('data-jh-theme',active);
    for(const id of values)get('jh-theme-'+id).checked=id===active;
    if(save) {
      try { win.localStorage.setItem(key,active); writable=true; } catch (_) { writable=false; }
    }
    get('jh-theme-status').textContent=writable?'Themakeuze op dit apparaat.':'Thema alleen voor deze sessie; opslag is niet beschikbaar.';
  }
  for(const id of values)get('jh-theme-'+id).onchange=()=>apply(id,true);
  apply(active,false);
  function open(id, details) {
    if(get('k-main').classList.contains('hidden')) get('k-detail-sluit').click();
    const el=get(id);
    if(details) el.open=true;
    const target=details?el.querySelector('summary'):el;
    target.focus({preventScroll:true});
    el.scrollIntoView({block:'start'});
  }
  for(const [id,target,details] of [['jobs','k-vacatures',false],['filters','k-filter-box',true],['history','k-eigenaar-historie',true],['settings','jh-settings',true]]) {
    get('jh-nav-'+id).onclick=()=>open(target,details);
  }
}
const script = '('+initTheme.toString()+')(window,document);';
const css = `
html[data-jh-theme=folio]{--bg:#f5eee4;--card:#fffaf3;--ink:#30251e;--muted:#665548;--line:#c6b7a7;--acc:#a33d24;--accink:#fff;--ok:#285f45;--warn:#7f5308;--bad:#9d2c28;--chip:#ebe1d3;--link:#815021;--rail:#252323;--radius:5px;--heading:Georgia,serif;--shadow:0 3px 12px #50331b0c;color-scheme:light}
html[data-jh-theme=signal]{--bg:#181b1e;--card:#24292e;--ink:#f3f5f6;--muted:#b5c0c9;--line:#58616b;--acc:#ff9d59;--accink:#1b1916;--ok:#77d9a1;--warn:#f7ce77;--bad:#ff8c86;--chip:#30373e;--link:#86cfff;--rail:#131518;--radius:3px;--heading:system-ui,sans-serif;--shadow:none;color-scheme:dark}
html[data-jh-theme=nordic]{--bg:#e8eee4;--card:#fffdf4;--ink:#243a2d;--muted:#526257;--line:#a9b8a6;--acc:#315d47;--accink:#fff;--ok:#2a6241;--warn:#805207;--bad:#a03831;--chip:#dce7dc;--link:#315d47;--rail:#20352c;--radius:15px;--heading:Georgia,serif;--shadow:0 5px 20px #2548330d;color-scheme:light}
html[data-jh-theme=lounge]{--bg:#2d2130;--card:#38293d;--ink:#fcf1f5;--muted:#d0bacb;--line:#876f83;--acc:#f2a9bf;--accink:#302130;--ok:#a5dfb6;--warn:#f4d493;--bad:#ff9a9d;--chip:#49364d;--link:#ffd0df;--rail:#211724;--radius:8px;--heading:Georgia,serif;--shadow:0 5px 16px #0f001826;color-scheme:dark}
[hidden]{display:none!important}
.k-shell{--rail-width:64px;display:grid;grid-template-columns:var(--rail-width) minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr);position:relative}
.jh-rail{grid-column:1;grid-row:1/-1;background:var(--rail,#252323);color:#f4f1ef;display:flex;flex-direction:column;align-items:center;gap:8px;padding:13px 6px;overflow-y:auto}
.jh-rail-logo{display:grid;place-items:center;width:40px;height:40px;border:1px solid #9a9696;border-radius:12px;font-size:13px;font-weight:800;letter-spacing:.05em;margin-bottom:15px}
.jh-nav{display:grid;place-items:center;min-height:48px;min-width:48px;padding:7px;background:transparent;color:inherit;border:1px solid transparent;border-radius:9px}
.jh-nav:hover{background:#ffffff20}
.jh-nav:focus-visible{outline:2px solid #fff;outline-offset:1px}
.jh-nav svg{width:24px;height:24px}
.jh-nav span{display:none}
.k-header{grid-column:2;grid-row:1;padding:16px clamp(14px,3vw,34px);background:var(--card)}
.k-title{font-family:var(--heading);font-size:clamp(1.35rem,3vw,1.9rem);line-height:1.05;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.k-title small{font-family:system-ui,sans-serif;font-size:.79rem;flex-basis:100%}
.jh-lola{display:none;width:34px;height:34px;flex:none}
[data-jh-theme=nordic] .jh-lola,[data-jh-theme=lounge] .jh-lola{display:inline-block}
#k-eigenaar-label{grid-column:2;grid-row:2;margin:0;padding:10px clamp(14px,3vw,34px);border:0;border-bottom:1px solid var(--line);border-radius:0;font-size:.8rem;color:var(--muted);background:var(--card)}
.k-banner{grid-column:2;grid-row:3;overflow-wrap:anywhere}
.k-main,.k-detail{grid-column:2;grid-row:4;padding:clamp(12px,3vw,30px);overscroll-behavior:contain}
.k-main>*,.k-detail>*{max-width:1280px;margin-inline:auto}
.k-detail{border:0}
.k-filter-box,.k-card,.k-brief{border-radius:var(--radius);box-shadow:var(--shadow)}
.k-card{border:1px solid var(--line);padding:16px;gap:12px}
.k-card h2,.k-detail h3{font-family:var(--heading);font-size:1.2rem;font-weight:700}
.k-card.on{border-color:var(--acc)}
.k-mail-knop{min-height:44px}
.k-refresh,.k-sluit,.k-filter-btns button{min-height:44px;min-width:44px}
.k-filters input,.k-filters select{min-height:44px}
.k-filters input:focus-visible,.k-filters select:focus-visible,summary:focus-visible,a:focus-visible,section:focus-visible{outline:2px solid var(--acc);outline-offset:3px}
.k-meta{gap:7px;line-height:1.4}
.k-meta span{padding:3px 7px;border-radius:4px;background:var(--chip);overflow-wrap:anywhere}
[data-jh-theme=signal] .k-card h2{letter-spacing:.025em}
[data-jh-theme=signal] .k-score,[data-jh-theme=signal] .k-reistijd{font-family:ui-monospace,monospace}
[data-jh-theme=folio] .k-card{border-top:3px solid var(--acc)}
[data-jh-theme=nordic] .k-afstand{border-radius:20px}
[data-jh-theme=lounge] .k-card h2{font-size:1.38rem;letter-spacing:-.025em}
[data-jh-theme=lounge] .k-card{border-left:3px solid var(--acc)}
.jh-settings p{font-size:.86rem;color:var(--muted);margin:10px 0}
.jh-settings fieldset{margin:0;padding:0;border:0}
.jh-settings legend{font-weight:700;margin-bottom:8px}
.jh-theme-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:10px}
.jh-theme-option{display:grid;grid-template-columns:24px minmax(0,1fr);align-items:center;gap:5px 7px;padding:10px;border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);cursor:pointer}
.jh-theme-option:has(input:checked){outline:2px solid var(--acc);outline-offset:-2px}
.jh-theme-option:focus-within{outline:3px solid var(--acc);outline-offset:2px}
.jh-theme-option input{accent-color:var(--acc);width:20px;height:20px;margin:0}
.jh-theme-option strong{grid-column:2;font-size:.88rem}
.jh-theme-option>span:last-child{grid-column:1/-1;font-size:.76rem;color:var(--muted)}
.jh-swatch{grid-column:2;grid-row:1;display:grid;grid-template-columns:12% 1fr;grid-template-rows:10px 1fr;gap:4px;height:48px;background:var(--sw-bg);border-radius:4px;padding:4px;border:1px solid var(--line)}
.jh-swatch i{grid-row:1/-1;background:#242124;border-radius:2px}
.jh-swatch b{background:var(--sw-acc);border-radius:2px}
.jh-swatch em{background:var(--sw-card);border-radius:2px;border:1px solid #888}
#jh-theme-status{min-height:1.4em}
#k-eigenaar-historie ul{padding-left:22px;overflow-wrap:anywhere}
.k-filter-box summary{min-height:44px;padding:12px 0;line-height:1.4}
@media(min-width:900px){.k-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.k-filters{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:700px){
 .k-shell{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr) auto}
 .jh-rail{grid-column:1;grid-row:5;flex-direction:row;justify-content:space-around;gap:2px;padding:4px 4px calc(5px + env(safe-area-inset-bottom,0px));overflow:visible}
 .jh-rail-logo{display:none}.jh-nav{min-height:48px;padding:4px 1px;flex:1;font-size:.65rem;gap:2px}.jh-nav svg{width:20px;height:20px}.jh-nav span{display:block}
 .k-header,.k-main,.k-detail,.k-banner,#k-eigenaar-label{grid-column:1}
 .k-header{padding:10px 12px}.k-title{gap:5px}.k-sync{padding:4px 7px;font-size:.72rem}.k-main,.k-detail{padding:12px}
 .k-card{padding:12px}.jh-lola{width:26px;height:26px}.k-title small{font-size:.75rem}
}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
`;
module.exports={THEMES,nav,mascot,settings,script,css,initTheme};
