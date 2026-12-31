'use strict';
// Optional real browser check: npm-installed playwright on the test computer.
// No dependency added to the app; synthetic RPC only; never opens Google.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const {bundel}=require('./bouw.cjs');
const read=p=>fs.readFileSync(path.resolve(__dirname,p),'utf8');
const html=bundel({html:read('../../kaarten/kaarten.html'),css:read('../../kaarten/kaarten.css'),logica:read('../../kaarten/logica.js'),scherm:read('../../kaarten/kaarten.js'),client:read('./client.js')});
(async()=>{
  const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');res.end(html);});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
    const ctx=await browser.newContext();
    const page=await ctx.newPage();
    const errs=[];
    page.on('pageerror',e=>errs.push(e.message));
    await page.addInitScript(()=>{
      let success;
      const runner={withSuccessHandler(fn){success=fn;return runner;},withFailureHandler(){return runner;},jhLijstVoorEigenaar(){
        success({ok:true,alleen_lezen:true,score_max:5,items:[
          {id:'sample1',titel:'Voorbeeldcoördinator',bedrijf:'Fictief BV',status:'concept_wacht',score:4,reistijd_min:25,loon_van:3000,deadline:'FORMULIER: fictieve route · deadline 2027-01-11',brief:'Fictief testconcept'},
          {id:'sample3',titel:'Fictieve planner',bedrijf:'Fictief Noord',gemeente:'Schoten',status:'concept_wacht',score:5,reistijd_min:15,loon_van:3200,deadline:'FORMULIER: fictieve route · deadline 2027-01-16'},
          {id:'sample4',titel:'Fictieve testrol',bedrijf:'Fictief Zuid',gemeente:'Antwerpen',status:'concept_wacht',score:3},
          {id:'sample2',titel:'Voorbeeld vroeger',bedrijf:'Fictief BV',status:'vervallen',score:3},
        ]});
      }};
      window.google={script:{run:runner}};
    });
    const url='http://127.0.0.1:'+server.address().port;
    await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    await page.goto(url);
    await page.locator('#k-vacatures .k-card').first().waitFor();
    assert.equal(await page.locator('#k-teller').textContent(),'3 te bekijken');
    for(const width of [360,390,1280]){
      await page.setViewportSize({width,height:800});
      for(const selector of ['#jh-settings summary','#k-filter-box summary','#k-eigenaar-historie summary']){
        const box=await page.locator(selector).boundingBox();
        assert.ok(box && box.height>=44,selector+' heeft geen aanraakdoel van 44px');
      }
      await page.locator('#jh-nav-settings').click();
      for(const id of ['folio','signal','nordic','lounge']){
        await page.locator('#jh-theme-'+id).check();
        assert.equal(await page.locator('html').getAttribute('data-jh-theme'),id);
        assert.equal(await page.locator('.jh-lola').isVisible(),['nordic','lounge'].includes(id));
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        assert.equal(await page.evaluate(()=>{let el=document.getElementById('k-main');return el.scrollWidth<=el.clientWidth+1;}),true);
        assert.equal(await page.locator('#k-actiebalk').isVisible(),false);
      }
      await page.locator('#jh-nav-history').click();
      assert.equal(await page.locator('#k-eigenaar-historie').getAttribute('open'),'');
      assert.match(await page.locator('#k-eigenaar-historie-lijst').textContent(),/Voorbeeld vroeger/);
      await page.locator('#jh-nav-jobs').click();
      await page.locator('#jh-zoek').fill('coordinator');
      assert.equal(await page.locator('#k-vacatures .k-card').count(),1);
      await page.locator('#jh-zoek').fill('geen-resultaat-123');
      assert.match(await page.locator('#k-vacatures').textContent(),/Geen vacatures voor/);
      await page.locator('#jh-reset').click();
      assert.equal(await page.locator('#k-vacatures .k-card').count(),3);
      await page.locator('#jh-sorteer').selectOption('deadline');
      assert.equal(await page.locator('#k-vacatures .k-card').first().getAttribute('data-id'),'sample1');
      await page.locator('#jh-sorteer').selectOption('reistijd');
      assert.equal(await page.locator('#k-vacatures .k-card').first().getAttribute('data-id'),'sample3');
      await page.locator('.jh-vergelijk-knop').nth(0).click();
      assert.equal(await page.locator('.jh-vergelijk-knop').nth(0).evaluate(el=>el===document.activeElement),true);
      await page.locator('.jh-vergelijk-knop').nth(1).click();
      await page.locator('.jh-vergelijk-knop').nth(2).click();
      assert.equal(await page.locator('.jh-vergelijk-kaart').count(),2);
      assert.match(await page.locator('#jh-vergelijk-melding').textContent(),/maximaal twee/);
      await page.locator('#jh-vergelijk-wis').click();
      assert.equal(await page.locator('.jh-vergelijk-kaart').count(),0);
      await page.locator('#jh-reset').click();
      await page.locator('.k-mail-knop').first().click();
      assert.equal(await page.locator('#k-detail').isVisible(),true);
      assert.equal(await page.locator('.k-detail-kop').evaluate(el=>{const p=el.parentElement;const style=getComputedStyle(p);return Math.abs(el.getBoundingClientRect().width-Math.min(1280,p.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)))<=2;}),true);
      await page.locator('#jh-nav-settings').click();
      assert.equal(await page.locator('#k-detail').isVisible(),false);
      assert.equal(await page.locator('#jh-settings summary').evaluate(el=>el===document.activeElement),true);
      assert.equal(await page.locator('#jh-settings').getAttribute('open'),'');
      await page.locator('#jh-theme-nordic').check();
    }
    await page.reload();
    await page.locator('#k-vacatures .k-card').first().waitFor();
    assert.equal(await page.locator('html').getAttribute('data-jh-theme'),'nordic');
    assert.deepEqual(await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))),{'jobhunter.eigenaar.thema.v1':'nordic'});
    assert.deepEqual(errs,[]);
    console.log('OK: 360/390/1280, 4 thema’s, zoeken/sorteren/vergelijken, historie, maildetailbreedte, focus, lokale opslag.');
  } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
