const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const root=process.env.POE_UI_URL||pathToFileURL(path.join(__dirname,'index.html')).href;
const offset=el=>{
 const r=el.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);
 const t=range.getBoundingClientRect();
 return [Math.abs((t.left+t.right-r.left-r.right)/2),Math.abs((t.top+t.bottom-r.top-r.bottom)/2)];
};
(async()=>{
 const b=await chromium.launch({args:['--no-sandbox'],executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 let labels=0,native=0,tests=0;
 for(const width of [320,375,700,701,768,999,1000,1024,1280])for(const lang of ['th','en']){
  const isTouch=width<701;
  const ctx=await b.newContext({viewport:{width,height:900},hasTouch:isTouch,isMobile:isTouch});
  const p=await ctx.newPage();p.setDefaultTimeout(3000);
  await p.goto(root+'#route');await p.locator('#hubCurrentStep').waitFor();
  const tap=el=>isTouch?el.tap():el.click();
  const settings=p.locator('#hubSettings > summary');
  await tap(p.locator('.vdQuickLanguage button[lang="'+lang+'"]'));
  await tap(settings);
  const drawer=p.locator('#hubSettings');
  assert.equal(await drawer.evaluate(e=>e.open),true);
  await p.evaluate(()=>document.fonts.ready);
  const nav=p.locator('#hubSettings #hubNav button:visible');
  for(const label of await nav.all()){
   if(!isTouch)await label.hover();
   assert.ok((await label.evaluate(offset)).every(x=>x<=2), 'drawer label not centered at '+width+' '+lang+': '+await label.innerText());
   await label.focus();
   assert.equal(await label.evaluate(e=>e===document.activeElement),true);
   assert.ok((await label.evaluate(offset)).every(x=>x<=2), 'focus moves drawer text');
   labels++;
  }
  const select=p.locator('#hubGameNames');
  await select.focus();
  await select.press('Home'); await select.press('ArrowDown');
  if(await select.inputValue()!=='both')await select.press('Enter');
  assert.equal(await select.inputValue(),'both','keyboard changes native selection, not a visual check of the OS popup');
  native++;
  const gear=p.locator('#hubManage > summary');
  await tap(gear);assert.equal(await p.locator('#hubManage').evaluate(e=>e.open),true);
  for(const label of await p.locator('#hubManage button:visible').all()) {
    const o=await label.evaluate(offset);
    assert.ok(o.every(x=>x<=2),'nested action floats off-center '+o+' '+await label.innerText());labels++;
  }
  await p.keyboard.press('Escape');
  assert.equal(await drawer.evaluate(e=>e.open),false);
  assert.equal(await settings.evaluate(e=>e===document.activeElement),true);
  await tap(settings);
  await tap(p.locator('h1'));assert.equal(await drawer.evaluate(e=>e.open),false);
  await tap(settings);
  const add=p.locator('#addChar');
  p.once('dialog',d=>d.accept(lang==='th'?'ตัวละครทดสอบชื่อยาวมากสำหรับตรวจไม่ให้เมนูล้นกรอบ'.repeat(2):'Long bilingual test character for ellipsis and readable native control '.repeat(2)));
  await tap(add);
  const char=p.locator('.vdCharacterCompact');
  assert.ok((await p.locator('#character').inputValue()).length>0);
  const long=await char.evaluate(e=>({range:e.getBoundingClientRect().width,scroll:e.scrollWidth,ellipsis:getComputedStyle(e).textOverflow,title:e.parentElement.querySelector('select')?.selectedOptions[0]?.label}));
  assert.ok(long.title.length>=35 && long.range>0);
  assert.equal(long.ellipsis,'ellipsis');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  const current=p.locator('#hubCurrentStep');
  assert.equal(await current.count(),1);
  const scope=p.locator('#hubCampaignAct');
  for(const [key,expected] of [['ArrowDown','2'],['ArrowUp','1'],['End','Epilogue']]){
    if(!await scope.isVisible())await tap(settings);
    await scope.press(key);
    assert.equal(await scope.inputValue(),expected,'Act picker honors '+key+' at '+width+' '+lang);
    const stage=expected==='Epilogue'?'#hubView [data-special-scope="Epilogue"]':'#hubView [data-steam-act="'+expected+'"]';
    assert.equal(await p.locator(stage).count(),1,'keyboard selection opens the target route');
  }
  tests++;
  await ctx.close();
 }
 console.log('MENU REGRESSION PASS',JSON.stringify({runs:tests,measuredLabels:labels,nativeKeyboardRuns:native}));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
