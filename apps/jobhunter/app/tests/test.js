const {chromium}=require('playwright');const fs=require('fs');
const APP=process.argv[3]||require('path').join(__dirname,'..','index.html');
const out=process.argv[2]||require('path').join(require('os').tmpdir(),'jh-shots');fs.mkdirSync(out,{recursive:true});
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('✓',m)}else{fail++;console.log('✗',m)}};
(async()=>{const b=await chromium.launch();
await Promise.all([['gsm',{width:390,height:844}],['pc',{width:1440,height:900}]].map(async([naam,vp])=>{
 const ctx=await b.newContext({viewport:vp,deviceScaleFactor:1});await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:'file://'}).catch(()=>{});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{errs.push('dialog '+d.message());d.dismiss()});
 await p.addInitScript({path:require('path').join(__dirname,'mock.js')});
 await p.goto('file://'+APP);await p.waitForTimeout(400);
 const go=async(v)=>{await p.locator(`[data-a=nav][data-v=${v}]:visible`).first().click();await p.waitForTimeout(60);};
 const ov=async(t)=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)),`${naam}: geen zijwaarts scrollen (${t})`);
 ok(await p.evaluate(()=>document.documentElement.getAttribute('data-theme'))==='dark',`${naam}: donker standaard`);
 await p.screenshot({path:`${out}/${naam}-0-leeg.png`});
 await p.click('[data-a=scan]');await p.waitForFunction(()=>!window.__JH.bezig,null,{timeout:8000});
 const n=await p.evaluate(()=>window.__JH.jobs.size);ok(n===2||n===3,`${naam}: vacatures opgeslagen (${n})`);
 ok(await p.evaluate(()=>[...window.__JH.jobs.values()].filter(j=>j.verborgen).length)>=1,`${naam}: heftruck weggefilterd`);
 ok(!(await p.evaluate(()=>document.querySelector('#main').innerHTML.includes('<script>'))),`${naam}: titel ontsnapt (geen HTML-injectie)`);
 ok(await p.evaluate(()=>![...document.querySelectorAll('a')].some(a=>a.href.startsWith('javascript'))),`${naam}: geen javascript-links`);
 await ov('vandaag');await p.screenshot({path:`${out}/${naam}-1-vandaag.png`});
 // tweede scan: geen dubbels
 await p.evaluate(()=>window.__JH.meta.gezien=[]);await p.click('[data-a=scan]');await p.waitForFunction(()=>!window.__JH.bezig,null,{timeout:8000});
 ok(await p.evaluate(()=>window.__JH.jobs.size)===n,`${naam}: geen dubbels bij herscan`);
 // solliciteer met email
 await p.click('.card [data-a=solliciteer]');await p.waitForFunction(()=>!window.__JH.bezig&&window.__JH.view==='pakket',null,{timeout:8000});
 ok(await p.$('#briefTekst')!==null,`${naam}: brief gemaakt`);ok(await p.$('.dock [data-a=keurgoed]')!==null,`${naam}: knop Goedkeuren`);
 ok(await p.$('[data-a=verzonden]')===null,`${naam}: vóór goedkeuring geen knop verzonden`);
 await ov('pakket');await p.screenshot({path:`${out}/${naam}-2-nalezen.png`,fullPage:naam==='gsm'});
 const drafts=()=>p.evaluate(()=>window.__calls.filter(c=>c[1]==='create_draft'));
 const jobVan=(b)=>p.evaluate((x)=>[...window.__JH.jobs.values()].find(j=>j.bedrijf===x),b);
 const rust=()=>p.waitForFunction(()=>!window.__JH.concept&&!window.__JH.bezig,null,{timeout:8000});
 // aangepaste tekst + dubbeltik: precies één concept
 await p.fill('#briefTekst','Beste,\n\nAangepaste brief.\n\nGroeten');
 await p.evaluate(()=>{window.__draftWacht=80;const k=document.querySelector('.dock [data-a=keurgoed]');k.click();k.click();});await p.waitForTimeout(60);await rust();
 let d=await drafts();ok(d.length===1,`${naam}: dubbeltik maakt precies 1 concept`);
 ok(d[0]&&d[0][2].to[0]==='jobs@voorbeeld.example'&&d[0][2].attachments.length===2&&d[0][2].body.includes('In bijlage'),`${naam}: concept met juiste ontvanger, mailtekst, CV + brief`);
 {const pdf=d[0]?atob(d[0][2].attachments[1].content):'';ok(pdf.startsWith('%PDF-1.4')&&pdf.includes('(Aangepaste brief')&&pdf.includes('%%EOF'),`${naam}: brief-PDF bevat de aangepaste brief`);}
 {const j=await jobVan('Voorbeeld NV');ok(j.conceptId&&j.nagelezen&&!j.verstuurd&&j.status==='voorbereid',`${naam}: goedgekeurd is nog niet verstuurd`);}
 ok(await p.$('.dock a[href^="https://mail.google.com/"]')!==null,`${naam}: knop Open in Gmail`);
 await p.screenshot({path:`${out}/${naam}-3-goedgekeurd.png`,fullPage:naam==='gsm'});
 // wijziging na goedkeuring
 await p.type('#briefTekst',' x');await p.waitForTimeout(50);
 {const j=await jobVan('Voorbeeld NV');ok(!j.nagelezen&&j.conceptOud&&!j.conceptId,`${naam}: wijziging trekt goedkeuring in en meldt oud concept`);}
 await p.click('.dock [data-a=keurgoed]');await p.waitForTimeout(50);await rust();
 ok((await drafts()).length===2&&(await jobVan('Voorbeeld NV')).brief.includes(' x'),`${naam}: echte klik na typen werkt, tekst bewaard`);
 ok((await p.textContent('#main')).includes('ouder concept'),`${naam}: waarschuwing voor het oude concept`);
 await p.click('[data-a=conceptweg]');await p.waitForTimeout(50);ok(!(await p.textContent('#main')).includes('ouder concept'),`${naam}: waarschuwing weg na Weggegooid`);
 // intrekken, fouten
 await p.click('[data-a=terug]');await p.waitForTimeout(50);
 await p.evaluate(()=>{window.__draftFout=1;});await p.click('.dock [data-a=keurgoed]');await p.waitForTimeout(50);await rust();
 {const j=await jobVan('Voorbeeld NV');ok(j.nagelezen&&!j.conceptId&&(await p.textContent('#meld')).includes('Concepten'),`${naam}: Gmail-fout: geen vals concept, duidelijke melding`);}
 await p.evaluate(()=>{window.__draftFout=0;window.__cvStuk=1;});const voor=(await drafts()).length;
 await p.click('.dock [data-a=keurgoed]');await p.waitForTimeout(50);await rust();
 ok((await drafts()).length===voor&&(await p.textContent('#meld')).includes('CV'),`${naam}: kapot CV-bestand: geen concept`);
 await p.evaluate(()=>{window.__cvStuk=0;});await p.click('.dock [data-a=keurgoed]');await p.waitForTimeout(50);await rust();
 ok((await jobVan('Voorbeeld NV')).conceptId!=='',`${naam}: opnieuw proberen lukt`);
 await p.click('.dock [data-a=verzonden]');await p.waitForTimeout(80);
 {const j=await jobVan('Voorbeeld NV');ok(j.status==='verstuurd'&&!!j.verstuurd,`${naam}: Ik heb verzonden zet verstuurd met datum`);}
 await p.click('[data-a=ongedaan]');await p.waitForTimeout(50);ok(!(await jobVan('Voorbeeld NV')).verstuurd,`${naam}: ongedaan maken`);
 await p.click('.dock [data-a=verzonden]');await p.waitForTimeout(50);
 // manueel (geen e-mail)
 await go('vandaag');
 await p.click('.card [data-a=solliciteer]');await p.waitForFunction(()=>!window.__JH.bezig&&!!document.querySelector('#briefTekst'),null,{timeout:8000});
 ok(await p.$('.webstap a[href="https://x.example/2"]')!==null&&await p.$('[data-a=kopieermail]')!==null&&await p.$('[data-a=briefpdf]')!==null,`${naam}: website-route toont link, kopieer mailtekst en PDF`);
 ok(await p.evaluate(()=>{const w=document.querySelector('.webstap'),b=document.querySelector('#briefTekst');return w&&b&&(w.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);}),`${naam}: link staat vóór de brief`);
 ok((await p.inputValue('#mailTekst')).includes('In bijlage'),`${naam}: mailtekst standaard gemaakt`);
 await ov('pakket');await p.screenshot({path:`${out}/${naam}-6-website.png`,fullPage:naam==='gsm'});
 await p.click('[data-a=briefpdf]');await p.waitForTimeout(100);
 {const s=await p.evaluate(()=>window.__saved.at(-1));ok(s&&s.head.startsWith('%PDF')&&/\.pdf$/.test(s.filename),`${naam}: brief als PDF bewaard`);
  ok(s&&s.txt.includes('\x80')&&s.txt.includes('\x91quotes\x92'),`${naam}: € en aanhalingstekens correct in PDF`);}
 const nD=(await drafts()).length;await p.click('.dock [data-a=keurgoed]');await p.waitForTimeout(80);
 ok(await p.$('.dock [data-a=verzonden]')!==null&&(await p.textContent('.dock')).includes('gesolliciteerd'),`${naam}: zonder e-mail → Ik heb gesolliciteerd`);
 ok((await drafts()).length===nD,`${naam}: geen concept zonder adres`);
 await p.click('.dock [data-a=verzonden]');await p.waitForTimeout(50);
 // link plakken
 await go('vandaag');await p.fill('#linkUrl','https://www.vdab.be/vindeenjob/vacatures/1/werkvoorbereider');await p.click('[data-a=vanlink]');
 await p.waitForFunction(()=>!window.__JH.bezig&&!!document.querySelector('#mailTekst'),null,{timeout:8000});
 ok(await p.evaluate(()=>[...window.__JH.jobs.values()].some(j=>j.bedrijf==='Link BV'&&j.url.includes('vdab')&&j.mailtekst&&j.brief)),`${naam}: link → brief + mailtekst`);
 await go('vandaag');await p.fill('#linkUrl','javascript:alert(1)');await p.click('[data-a=vanlink]');await p.waitForTimeout(80);
 ok((await p.textContent('#meld')).includes('https://'),`${naam}: ongeldige link geweigerd`);await p.click('[data-a=sluitfout]').catch(()=>{});
 // filter per site
 await p.evaluate(()=>{const S=window.__JH;['VDAB','Randstad'].forEach((b,i)=>S.jobs.set('jf'+i,{id:'jf'+i,titel:'Filtertest '+b,bedrijf:'F'+i,plaats:'Voorbeeldstad',bronnen:[b],status:'nieuw',score:70,reden:'x',verborgen:false,reis:{modus:'trein',minuten:7}}));});
 await go('vandaag');await p.waitForTimeout(50);
 ok(await p.$('.bronfilter [data-b="Randstad"]')!==null,`${naam}: filter per site zichtbaar`);
 await p.click('.bronfilter [data-b="Randstad"]');await p.waitForTimeout(50);
 {const tx=await p.textContent('#main');ok(tx.includes('Filtertest Randstad')&&!tx.includes('Filtertest VDAB'),`${naam}: filter toont alleen die site`);}
 await p.click('.bronfilter [data-b=""]');await p.waitForTimeout(50);
 ok((await p.textContent('#main')).includes('Filtertest VDAB'),`${naam}: Alle toont weer alles`);
 // installeren als app
 await p.click('#studioGear button');await p.waitForTimeout(80);await p.click('[aria-label="Versie en updates"]');await p.waitForTimeout(150);
 await p.screenshot({path:`${out}/${naam}-7-installeren.png`});
 {const k=await p.$('.sup-install button');ok(k&&(await k.textContent()).includes('Download als app'),`${naam}: 🔄-paneel toont Download als app`);if(k){await k.click();await p.waitForTimeout(80);}
  ok((await p.evaluate(()=>window.__inst.length))===1,`${naam}: installeren gevraagd`);}
 await p.keyboard.press('Escape');await p.mouse.click(5,300);await p.waitForTimeout(80);
 // goedkeuringskaarten, brieven in één keer, statusflow, weekoverzicht
 const uur=(n)=>new Date(Date.now()-n*36e5).toISOString();
 await p.evaluate((g)=>{const S=window.__JH;S.jobs.clear();Object.keys(window.__store).filter(k=>k.startsWith('jobs/')).forEach(k=>delete window.__store[k]);
  const b={plaats:'Voorbeeldstad',bronnen:['VDAB'],gevonden:g,status:'nieuw',reden:'Past goed.',verborgen:false,categorie:'admin',reis:{modus:'trein',minuten:7,zeker:true},brief:'',controle:[],nagelezen:null,verstuurd:null,url:'https://x.example/v'};
  [['k1','Commerciële binnendienst medewerker','A <b>NV</b>',92,{email:'a@voorbeeld.example'}],['k2','BINNENDIENSTMEDEWERKER COMMERCIËLE AFDELING','B',91],['k3','Helpdesk medewerker','C',85],['k4','Magazijnier','D',60],['k5','Verborgen job','E',95,{verborgen:true}],['k6','Onthaal','F',0]].forEach(([id,titel,bedrijf,score,x])=>{window.__store['jobs/'+id]={...b,id,titel,bedrijf,score,...(x||{})};S.jobs.set(id,window.__store['jobs/'+id]);});},uur(0));
 const J=(id)=>p.evaluate((x)=>window.__store['jobs/'+x],id);
 await go('goedkeuren');
 ok(await p.$('[data-kies=k5]')===null,`${naam}: weggefilterde vacature niet bij de kandidaten`);
 ok(await p.isChecked('[data-kies=k1]')&&!(await p.isChecked('[data-kies=k2]'))&&await p.isChecked('[data-kies=k3]'),`${naam}: gelijkaardige vacature niet aangevinkt`);
 await p.uncheck('[data-kies=k4]');await p.waitForTimeout(50);ok(!(await p.isChecked('[data-kies=k4]')),`${naam}: vinkje uitzetten blijft staan`);
 await p.screenshot({path:`${out}/${naam}-8-kandidaten.png`,fullPage:naam==='gsm'});
 await p.click('[data-a=batch]');await p.waitForFunction(()=>!window.__JH.batch,null,{timeout:8000});await p.waitForTimeout(50);
 ok(!!(await J('k1')).brief&&!!(await J('k3')).brief&&!(await J('k2')).brief&&!(await J('k4')).brief,`${naam}: alleen aangevinkte brieven geschreven`);
 ok((await p.$$('.keur')).length===2,`${naam}: 2 goedkeuringskaarten`);
 {const tx=await p.textContent('[data-kaart=k1]');ok(['92','Past goed.','7 min','CV_X_Administratie','a@voorbeeld.example','Goedkeuren','Afwijzen','zonder de volledige vacaturetekst'].every(x=>tx.includes(x)),`${naam}: kaart toont score, reden, reistijd, CV, ontvanger`);}
 ok(await p.$('.keur .co b')===null,`${naam}: kaart ontsnapt HTML`);
 await p.click('[data-kaart=k1] summary');await p.waitForTimeout(60);await p.evaluate(()=>{window.__JH.melding='';});await go('goedkeuren');
 ok(await p.$('[data-kaart=k1] details[open]')!==null,`${naam}: opengeklapte brief blijft open`);
 await ov('goedkeuren');await p.screenshot({path:`${out}/${naam}-9-goedkeuren.png`,fullPage:naam==='gsm'});
 const n0=(await drafts()).length;await p.click('[data-kaart=k1] [data-a=keurgoed]');await p.waitForTimeout(50);await rust();
 ok((await drafts()).length===n0+1&&(await J('k1')).conceptId&&await p.$('[data-kaart=k1]')===null,`${naam}: goedkeuren op kaart maakt concept`);
 await p.click('[data-kaart=k3] [data-a=overslaan]');await p.waitForTimeout(50);ok((await J('k3')).status==='overgeslagen',`${naam}: afwijzen op kaart`);
 await p.click('[data-a=ongedaan]');await p.waitForTimeout(50);ok(await p.$('[data-kaart=k3]')!==null,`${naam}: afwijzen ongedaan maken`);
 await p.click('[data-kaart=k3] [data-a=keurgoed]');await p.waitForTimeout(80);ok(!!(await J('k3')).nagelezen&&!(await J('k3')).verstuurd,`${naam}: website-vacature goedgekeurd, niet verstuurd`);
 await p.screenshot({path:`${out}/${naam}-10-goedgekeurd.png`,fullPage:naam==='gsm'});
 await p.click('[data-a=verzonden][data-id=k1]');await p.waitForTimeout(50);await p.click('[data-a=verzonden][data-id=k3]');await p.waitForTimeout(50);
 await go('sollicitaties');await ov('sollicitaties');
 const pijp=()=>p.$$eval('.pijp b',x=>x.map(b=>b.textContent).join(','));ok(await pijp()==='1,2,0,0,2,0',`${naam}: tellers per stap (${await pijp()})`);
 await p.click('[data-a=fase][data-id=k1][data-k=gesprek]');await p.waitForTimeout(50);
 {const j=await J('k1');ok(j.status==='gesprek'&&!!j.antwoordOp&&await pijp()==='1,2,0,0,1,1',`${naam}: antwoord aantikken`);}
 await p.evaluate(()=>{const s=document.querySelector('select[data-id=k3]');s.closest('details').open=true;});await p.selectOption('select[data-id=k3]','geen');await p.waitForTimeout(50);
 {const j=await J('k3');ok(j.status==='afgerond'&&!j.antwoordOp,`${naam}: afgesloten zonder antwoord telt niet als antwoord`);}
 await p.selectOption('select[data-id=k3]','verstuurd');await p.waitForTimeout(50);ok((await J('k3')).status==='verstuurd',`${naam}: stap zelf verbeteren`);
 await p.evaluate((t)=>{window.__store['jobs/k3'].verstuurd=t;window.__JH.jobs.get('k3').verstuurd=t;},uur(24*8));await go('sollicitaties');
 ok((await p.textContent('#main')).includes('tijd om op te volgen'),`${naam}: na 7 dagen opvolgen`);await p.screenshot({path:`${out}/${naam}-4-sollicitaties.png`,fullPage:naam==='gsm'});
 await go('vandaag');const wk=()=>p.$$eval('[data-week]',x=>x.map(b=>b.textContent).join(','));
 ok(await wk()==='5,3,1,1',`${naam}: weekoverzicht (${await wk()})`);await ov('week');await p.screenshot({path:`${out}/${naam}-1-week.png`});
 await p.click('[data-a=week][data-d="1"]');await p.waitForTimeout(50);ok((await p.textContent('.week')).includes('Vorige week')&&(await wk()).startsWith('0,0,'),`${naam}: vorige week`);await p.click('[data-a=week][data-d="-1"]');
 ok((await p.evaluate(()=>window.__calls.filter(c=>/send|reply|forward/.test(c[1])).length))===0,`${naam}: app verstuurt nooit een mail`);
 await p.evaluate(()=>{const S=window.__JH;const j={...window.__store['jobs/k5'],id:'k7',filterReden:'Heftruckattest verplicht'};window.__store['jobs/k7']=j;S.jobs.set('k7',j);});
 // weggefilterd
 await go('vandaag');await go('weggefilterd');
 ok((await p.textContent('#main')).includes('Heftruckattest'),`${naam}: weggefilterd toont reden`);
 // cv
 await go('cv');ok((await p.textContent('#main')).includes('CV_X_IT'),`${naam}: CV's live uit Drive`);await ov('cv');await p.screenshot({path:`${out}/${naam}-5-cv.png`});
 // spontaan leeg
 await go('spontaan');ok((await p.textContent('#main')).includes('Nog geen bedrijven'),`${naam}: spontaan leeg-toestand`);
 // oefenen
 await go('oefenen');await p.click('#oefTaal [data-t=en]');await p.click('[data-a=oefstart]');await p.waitForTimeout(150);
 await p.fill('#oefAntw','I solved a problem.');await p.click('[data-a=oefantw]');await p.waitForTimeout(150);
 ok((await p.textContent('#main')).includes('Voeg een resultaat toe'),`${naam}: oefenen geeft feedback`);await ov('oefenen');await p.screenshot({path:`${out}/${naam}-6-oefenen.png`});
 // menu melden
 await p.click('#studioGear .sgm-btn');await p.waitForTimeout(80);
 const icons=await p.$$eval('#studioGear .sgm-bar button',x=>x.map(b=>b.getAttribute('aria-label')||b.textContent));ok(icons.length>=7,`${naam}: ⚙ heeft ${icons.length} iconen`);
 await p.click('#studioGear .sgm-bar button[aria-label="Probleem of idee melden"]').catch(e=>console.log('meld-knop',e.message));await p.waitForTimeout(80);
 await p.fill('#meldTekst','Testmelding');await p.click('text=Verstuur melding');await p.waitForTimeout(80);
 ok(await p.evaluate(()=>Object.keys(window.__store).some(k=>k.startsWith('meldingen/'))),`${naam}: melding bewaard`);await ov('menu');await p.screenshot({path:`${out}/${naam}-7-menu-melden.png`});
 ok(errs.length===0,`${naam}: geen scriptfouten ${errs.join(' | ')}`);
 await ctx.close();}));
// zoekprofiel: staat in de eigen opslag, niet in de code
{const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript('window.__zonderProfiel=true');await p.addInitScript({path:require('path').join(__dirname,'mock.js')});await p.goto('file://'+APP);await p.waitForTimeout(400);
 await p.click('[data-a=scan]');await p.waitForTimeout(100);
 ok((await p.textContent('body')).includes('Vul eerst je zoekprofiel in'),'zonder profiel: duidelijke melding');
 ok(await p.evaluate(()=>window.__calls.length===0),'zonder profiel: geen mails gelezen en Claude niet gebruikt');
 const paneel=async()=>{if(!await p.locator('#inProfiel').isVisible().catch(()=>false)){await p.click('#studioGear .sgm-gear');await p.click('#studioGear [aria-label="Zoekprofiel"]');}};
 await paneel();await p.fill('#inProfiel','- Woont in Testdorp.');await p.fill('#inReis','Trein: Teststad 5 min.');await p.fill('#inMap','geen link!');
 const bewaar=()=>p.locator('.sas-paneel:has(#inProfiel) button:has-text("Bewaren")').click();
 await bewaar();ok(await p.evaluate(()=>!window.__store['jh/profiel']),'zoekprofiel: foute Drive-link wordt geweigerd');
 await p.fill('#inMap','https://drive.google.com/drive/folders/voorbeeldmap_1234567890?usp=sharing');await bewaar();await p.waitForTimeout(100);
 ok(await p.evaluate(()=>{const d=window.__store['jh/profiel'];return d&&d.profiel==='- Woont in Testdorp.'&&d.cvMap==='voorbeeldmap_1234567890'}),'zoekprofiel: bewaard in eigen opslag, map-id uit de link');
 await p.evaluate(()=>{document.querySelector('#inProfiel').value='';});await bewaar();await p.waitForTimeout(50);
 ok(await p.evaluate(()=>window.__store['jh/profiel'].profiel==='- Woont in Testdorp.'),'zoekprofiel: leeg veld wist je profiel niet');
 await p.mouse.click(3,840);await p.click('[data-a=scan]');await p.waitForFunction(()=>!window.__JH.bezig&&window.__JH.jobs.size>0,null,{timeout:8000});
 ok(await p.evaluate(()=>window.__prompts.some(x=>x.includes('Woont in Testdorp')&&x.includes('Teststad 5 min'))),'met profiel: Claude krijgt profiel en reistijden');
 ok(errs.length===0,'zoekprofiel: geen scriptfouten '+errs.join('|'));await ctx.close();}
// zonder claude
{const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+APP);await p.waitForTimeout(500);ok(errs.length===0&&(await p.textContent('body')).includes('JobHunter'),'zonder Claude: laadt zonder fouten');await ctx.close();}
ok(!fs.readFileSync(APP,'utf8').includes('send_message'),'geen verstuurfunctie in de app');
console.log(`\n${pass} geslaagd, ${fail} mislukt`);await b.close();})();
