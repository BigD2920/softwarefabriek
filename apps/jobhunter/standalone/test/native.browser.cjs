'use strict';
// Browser-equivalent local asset smoke, not an actual Windows/Android runtime.
// Only fixture data and no external network. Requires optional Playwright.
const assert=require('node:assert/strict');
const http=require('node:http');const fs=require('node:fs');const path=require('node:path');
const {chromium}=require('playwright-core');
const {bouw}=require('../build.cjs');
(async()=>{
  const a=bouw();
  const server=http.createServer((req,res)=>{
    const files={'/':['text/html',a.html],'/index.html':['text/html',a.html],'/style.css':['text/css',a.css],'/app.js':['text/javascript',a.js]};
    const f=files[req.url];if(!f){res.writeHead(404);res.end();return;}
    res.setHeader('content-type',f[0]+'; charset=utf-8');res.end(f[1]);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('UI script error:',e.message);});
    const host='http://127.0.0.1:'+server.address().port;
    await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
    await page.goto(host);
    await page.locator('#jn-mode-badge').waitFor();
    const initial=await page.evaluate(()=>({mode:document.documentElement.dataset.jnDemo,connected:document.documentElement.dataset.jnConnected,screen:document.documentElement.dataset.jnScreen,mainHidden:document.getElementById('k-main').classList.contains('hidden'),ctaDisplay:getComputedStyle(document.getElementById('jn-demo-entry')).display,scriptReady:typeof window.JHNativeUI?.lees==='function'}));
    assert.deepEqual(errors,[],'Native UI init errors');console.log('Native disconnected fixture init:',JSON.stringify(initial));
    assert.equal(initial.scriptReady,true);assert.equal(initial.mode,'false');assert.equal(initial.connected,'false');assert.equal(initial.screen,'jobs');assert.equal(initial.mainHidden,false);
    assert.match(await page.locator('#jn-mode-badge').textContent(),/Niet gekoppeld/);
    assert.equal(await page.locator('#k-vacatures .k-card').count(),0);
    await page.locator('#jn-demo-entry').click();
    await page.waitForURL(/#demo$/);
    await page.locator('#k-vacatures .k-card').first().waitFor();
    assert.match(await page.locator('#jn-mode-badge').textContent(),/DEMO/);
    assert.equal(await page.locator('#k-vacatures .k-card').count(),5);
    for(const width of [360,390,1440]){
      await page.setViewportSize({width,height:900});
      for(const id of ['folio','signal','nordic','lounge']){
        await page.locator(width<=700?'#jn-settings-gear':'#jh-nav-settings').click();
        assert.equal(await page.locator('#jn-auth-start').isDisabled(),true);
        await page.locator('#jh-theme-'+id).check();
        await page.locator('#jh-nav-jobs').click();
        assert.equal(await page.locator('#jn-page-title').textContent(),'Vacatures');
        assert.equal(await page.locator('html').getAttribute('data-jh-theme'),id);
        assert.equal(await page.locator('#k-actiebalk').isVisible(),false);
        assert.equal(await page.locator('.jh-lola').isVisible(),['nordic','lounge'].includes(id));
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        assert.equal(await page.evaluate(()=>{let e=document.getElementById('k-main');return e.scrollWidth<=e.clientWidth+1;}),true);
        const first=await page.locator('#k-vacatures .k-card').first().boundingBox();
        if(width<=700){assert.ok(first.y<=230,'First card below compact fold: '+id+' '+width+' '+first.y);console.log('First card',id,width,Math.round(first.y));}
        if(process.env.NATIVE_SCREENSHOTS_DIR&&width!==390){fs.mkdirSync(process.env.NATIVE_SCREENSHOTS_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.NATIVE_SCREENSHOTS_DIR,id+'-'+width+'-vacatures.png')});}
        assert.equal(await page.locator('#jn-filter-open,#jh-nav-filters').count(),0);
        assert.equal(await page.locator('#k-filter-box').isVisible(),false);
        await page.locator('.k-mail-knop').first().click();
        assert.equal(await page.locator('#k-detail').isVisible(),true);
        assert.equal(await page.locator('#k-main').isVisible(),width>=1100);
        if(width>=1100){
          const main=await page.locator('#k-main').boundingBox(),detail=await page.locator('#k-detail').boundingBox();
          assert.ok(main.x+main.width<=detail.x+1);assert.ok(main.width>400&&detail.width>400);
          if(process.env.NATIVE_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.NATIVE_SCREENSHOTS_DIR,id+'-1440-dossier.png')});
        }
        await page.locator('#jn-tab-data').click();
        assert.match(await page.locator('#jn-detail-data').textContent(),/Score/);
        assert.equal(await page.locator('#k-detail-brief').isVisible(),false);
        await page.locator('#jn-tab-brief').click();
        assert.equal(await page.locator('#k-detail-brief').isVisible(),true);
        await page.locator('#k-detail-sluit').click();
        assert.equal(await page.locator('.k-mail-knop').first().evaluate(e=>e===document.activeElement),true);
      }
      await page.locator('.jn-save').first().click();
      await page.locator('#jh-nav-favorites').click();
      assert.equal(await page.locator('#k-vacatures .k-card').count(),1);
      await page.locator('.jn-save').first().click();
      assert.equal(await page.locator('#k-vacatures .k-card').count(),0);
      await page.locator('#jh-nav-jobs').click();
      await page.locator('.jh-vergelijk-knop').nth(0).click();
      await page.locator('.jh-vergelijk-knop').nth(1).click();
      await page.locator('#jh-nav-compare').click();
      assert.equal(await page.locator('.jh-vergelijk-kaart').count(),2);
      await page.locator('#jh-vergelijk-wis').click();
      await page.locator('#jh-nav-history').click();
      assert.match(await page.locator('#k-eigenaar-historie-lijst').textContent(),/Afgeronde voorbeeldfunctie/);
      await page.locator('#jh-nav-jobs').click();
    }
    // Selected mail, not another dossier: body and envelope are visible before any approval.
    await page.setViewportSize({width:1440,height:900});
    await page.locator('#jh-nav-settings').click();
    await page.locator('#k-filter-box summary').click();
    await page.locator('#f-reistijd').fill('20');await page.locator('#k-filter-btn').click();
    await page.locator('#jh-nav-jobs').click();assert.equal(await page.locator('#k-vacatures .k-card').count(),1);
    await page.locator('#jh-reset').click();assert.equal(await page.locator('#k-vacatures .k-card').count(),5);
    const mail=page.locator('#k-vacatures .k-card').filter({hasText:'Procesplanner'});
    await mail.locator('.k-mail-knop').click();
    assert.match(await page.locator('#jn-mail-envelope').textContent(),/Fictief: sollicitatie Procesplanner.*recruitment@example.invalid.*CV-DEMO.pdf/);
    assert.match(await page.locator('#k-detail-brief').textContent(),/Met vriendelijke groet/);
    assert.equal(await page.locator('#jn-review-step').textContent(),'Gelezen · verder');
    await page.locator('#jn-review-step').click();
    assert.match(await page.locator('#jn-review-step').textContent(),/Keur voorstel goed/);
    await page.locator('#k-detail-sluit').click();await mail.locator('.k-mail-knop').click();
    assert.equal(await page.locator('#jn-review-step').textContent(),'Gelezen · verder');
    await page.locator('#jn-review-step').click();await page.locator('#jn-review-step').click();
    assert.match(await page.locator('#jn-review-step').textContent(),/Bevestig simulatie/);
    await page.locator('#jn-review-step').click();
    assert.match(await page.locator('#jn-mail-actions').textContent(),/niets verstuurd of opgeslagen/);
    assert.equal(await page.locator('#jn-review-step').count(),0);
    await page.locator('#k-detail-sluit').click();
    await mail.locator('.jn-reject-open').click();
    assert.equal(await mail.getByRole('button',{name:'Bevestig afwijzing (demo)'}).isDisabled(),true);
    await mail.getByRole('button',{name:'Anders',exact:true}).click();
    assert.equal(await mail.getByRole('button',{name:'Bevestig afwijzing (demo)'}).isDisabled(),true);
    await mail.getByRole('textbox',{name:'Toelichting afwijzing'}).fill('Fictieve toelichting');
    await mail.getByRole('button',{name:'Bevestig afwijzing (demo)'}).click();
    assert.match(await mail.locator('.jn-reject-panel').textContent(),/DEMO afgewezen · Anders · Fictieve toelichting/);
    await mail.getByRole('button',{name:'Ongedaan maken'}).click();
    assert.equal(await mail.locator('.jn-reject-open').isVisible(),true);
    await page.locator('#jh-nav-settings').click();await page.locator('#jn-demo-toggle').click();
    await page.waitForURL(u=>!u.hash);
    await page.locator('#jn-mode-badge').filter({hasText:'Niet gekoppeld'}).waitFor();
    assert.match(await page.locator('#jn-mode-badge').textContent(),/Niet gekoppeld/);
    assert.equal(await page.locator('#k-vacatures .k-card').count(),0);
    assert.deepEqual(errors,[]);
    // Synthetic stand-in for an owner read-only native projection, never a real connection.
    const realPage=await browser.newPage({viewport:{width:1440,height:900}});const realCalls=[];
    await realPage.exposeFunction('recordReadCommand',cmd=>{realCalls.push(cmd);});
    await realPage.addInitScript(()=>{window.__TAURI__={core:{invoke:async cmd=>{
      await window.recordReadCommand(cmd);
      if(cmd==='native_auth_status')return {configured:true,authorized:true};
      if(cmd==='lees_vacatures')return {ok:true,alleen_lezen:true,noodstop:false,score_max:5,gelezen_op:'2027-01-01T10:00:00.000Z',items:[{id:'synthetic-read-only',titel:'Synthetische leesproef',bedrijf:'Voorbeeld',status:'concept_wacht',kanaal:'Mail',brief:'<img src=x onerror=alert(1)>\\nExacte concepttekst',demoMail:{subject:'MAG NIET TONEN',recipient:'fake@example.invalid',attachments:['niet-tonen.pdf']}}]};
      throw Error('Niet toegestaan in fixture');
    }}};});
    await realPage.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());await realPage.goto(host);
    await realPage.locator('#k-vacatures .k-card').first().waitFor();assert.equal(await realPage.locator('#jn-mode-badge').textContent(),'Tracker gelezen');await realPage.locator('.k-mail-knop').first().click();
    assert.match(await realPage.locator('#k-detail-brief').textContent(),/<img src=x onerror=alert\(1\)>/);
    assert.equal(await realPage.locator('#k-detail-brief img').count(),0);
    assert.doesNotMatch(await realPage.locator('#jn-mail-envelope').textContent(),/MAG NIET TONEN|fake@example.invalid|niet-tonen.pdf/);
    assert.match(await realPage.locator('#jn-mail-envelope').textContent(),/Niet beschikbaar/);assert.equal(await realPage.locator('#jn-review-step,.jn-reject-open').count(),0);
    assert.equal(await realPage.locator('#k-actiebalk').isVisible(),false);assert.ok(realCalls.includes('lees_vacatures'));assert.ok(realCalls.every(x=>['lees_vacatures','native_auth_status'].includes(x)));
    await realPage.close();
    console.log('Native local UI: 360/390/1440, four themes, master-detail, tabs, focus, favorites, compare, history, disconnected/demo');
  }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);process.exitCode=1;});
