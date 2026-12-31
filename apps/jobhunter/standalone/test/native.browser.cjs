'use strict';
// Browser-equivalent local asset smoke, not an actual Windows/Android runtime.
// Only fixture data and no external network. Requires optional Playwright.
const assert=require('node:assert/strict');
const http=require('node:http');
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
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const host='http://127.0.0.1:'+server.address().port;
    await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
    await page.goto(host);
    await page.locator('#jn-native-state').waitFor();
    assert.match(await page.locator('#jn-native-state').textContent(),/Niet gekoppeld/);
    assert.equal(await page.locator('#k-vacatures .k-card').count(),0);
    await page.locator('#jn-demo-toggle').click();
    await page.waitForURL(/#demo$/);
    await page.locator('#k-vacatures .k-card').first().waitFor();
    assert.match(await page.locator('#jn-native-state').textContent(),/DEMO/);
    assert.equal(await page.locator('#k-vacatures .k-card').count(),5);
    for(const width of [360,390,1440]){
      await page.setViewportSize({width,height:900});
      for(const id of ['folio','signal','nordic','lounge']){
        await page.locator(width<=700?'#jn-settings-gear':'#jh-nav-settings').click();
        await page.locator('#jh-theme-'+id).check();
        await page.locator('#jh-nav-jobs').click();
        assert.equal(await page.locator('#jn-page-title').textContent(),'Vacatures');
        assert.equal(await page.locator('html').getAttribute('data-jh-theme'),id);
        assert.equal(await page.locator('#k-actiebalk').isVisible(),false);
        assert.equal(await page.locator('.jh-lola').isVisible(),['nordic','lounge'].includes(id));
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        assert.equal(await page.evaluate(()=>{let e=document.getElementById('k-main');return e.scrollWidth<=e.clientWidth+1;}),true);
        await page.locator('.k-mail-knop').first().click();
        assert.equal(await page.locator('#k-detail').isVisible(),true);
        assert.equal(await page.locator('#k-main').isVisible(),width>=1100);
        if(width>=1100){
          const main=await page.locator('#k-main').boundingBox(),detail=await page.locator('#k-detail').boundingBox();
          assert.ok(main.x+main.width<=detail.x+1);assert.ok(main.width>400&&detail.width>400);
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
    await page.locator('#jn-demo-toggle').click();
    await page.waitForURL(u=>!u.hash);
    await page.locator('#jn-native-state').waitFor();
    assert.match(await page.locator('#jn-native-state').textContent(),/Niet gekoppeld/);
    assert.equal(await page.locator('#k-vacatures .k-card').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Native local UI: 360/390/1440, four themes, master-detail, tabs, focus, favorites, compare, history, disconnected/demo');
  }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);process.exitCode=1;});
