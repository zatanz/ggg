/* Browser-level smoke tests. Run from repository root after installing playwright + chromium. */
'use strict';
const {chromium}=require('playwright');

async function clickHeaderAction(page, selector){
 const control=page.locator(selector);
 if(!await control.isVisible()){
  const menu=page.locator('#hubSettings');
  if(await control.evaluate(node=>node.closest('#hubSettings')!==null) && !await menu.evaluate(node=>node.open)) {
   await menu.locator(':scope > summary').click();
  }
 }
 await control.click();
}
async function selectRouteArea(page,value){
 const control=page.locator('#hubCampaignAct');
 const menu=page.locator('#hubSettings');
 const reveal=!await control.isVisible()&&await control.evaluate(node=>node.closest('#hubSettings')!==null)&&!await menu.evaluate(node=>node.open);
 if(reveal)await menu.locator(':scope > summary').click();
 await control.selectOption(value);
 if(reveal&&await menu.evaluate(node=>node.open))await menu.locator(':scope > summary').click();
}
async function resolveStopModal(page, decision, required=false) {
 const modal=page.locator('dialog.hubStopDialog[open]');
 if(!await modal.count()){
  assert.equal(required,false,'expected a STOP confirmation');
  return;
 }
 const cancel=modal.locator('[data-stop-dialog-cancel]');
 assert.equal(await cancel.evaluate(button=>document.activeElement===button),true,'STOP initially focuses Cancel');
 await (decision==='dismiss'?cancel:modal.locator('[data-stop-dialog-confirm]')).click();
 await page.locator('dialog.hubStopDialog').waitFor({state:'detached'});
}
async function chooseRouteStep(page,picker,step,decision='accept',required=false) {
 await picker.selectOption(step);
 await resolveStopModal(page,decision,required);
}

const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

async function verifyQuestSelectorAndSkippedRisk(browser,url){
 const context=await browser.newContext({viewport:{width:375,height:812}});
 try{
  const page=await context.newPage();
  await page.goto(url+'#route');
  await selectRouteArea(page,'3');
  let chooser=page.locator('#hubView [data-steam-act="3"] .hubWalkNavigator select');
  const first=chooser.locator('option[value="0"]');
  assert.match(await first.textContent(),/Clarissa/,'Act 3 selector identifies the quest action rather than only the Sarn location');
  assert.equal(await first.getAttribute('data-stop-pending'),'true','unresolved Sarn-entry STOP is identified in the selector');
  assert.match(await chooser.locator('option[value="1"]').textContent(),/Tolman/,'successive Act 3 phases have distinguishing action labels');
  await chooser.selectOption('1');
  let risk=page.locator('#hubView [data-skipped-risk="3"]');
  assert.equal(await risk.count(),1,'unreviewed Act 3 STOP remains visible after previewing another step');
  assert.match(await risk.innerText(),/Clarissa/,'initial jump identifies the actual Sarn-entry risk');
  await chooser.selectOption('2');
  risk=page.locator('#hubView [data-skipped-risk="3"]');
  assert.equal(await risk.count(),1,'subsequent jump still identifies the skipped STOP');
  assert.match(await risk.innerText(),/Tolman/,'subsequent jump identifies the current bracelet checkpoint, not an older unrelated STOP');
  await risk.getByRole('button',{name:'กลับไปตรวจจุดแรก'}).click();
  assert.equal(await page.locator('[data-steam-act="3"]').getAttribute('data-phase'),'bracelet','recovery from a second jump returns to the newly skipped stage');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'action-labelled phase selector fits mobile viewport');
  await selectRouteArea(page,'2');
  chooser=page.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select');
  const reviewLabel=await chooser.locator('option[value="7"]').textContent();
  assert.match(reviewLabel,/ตรวจคำเตือน/,'Bandit source review is named separately in the navigator');
  assert.equal(reviewLabel.includes('1 รายการค้าง'),false,'manual review does not become an achievement item count');
 }finally{await context.close();}
}

async function verifyAct5FirstContactSource(browser,url){
 const context=await browser.newContext({viewport:{width:390,height:844}});
 try{
  const page=await context.newPage();
  await page.goto(url+'#route');
  const rows=await page.evaluate(()=>{
   const ids=[264,267,266,272,273,274,276];
   return ids.map(id=>{
    const item=window.ALL_EARS_DATA.items.find(x=>x.id===id);
    const guide=window.POE_ITEM_DESCRIPTIONS.get('ears',item);
    const english=window.POE_LANGUAGE.englishHelp('ears',item,guide);
    return {id,npc:item.npc,th:guide.action,en:english.action,caution:guide.caution};
   });
  });
  const expected=[
   [264,'Lani','Utula'],[267,'Vilenta','Utula'],
   [266,'Vilenta','Lani'],[272,'Utula','Lani'],
   [273,'Utula','Vilenta'],[274,'Lani','Vilenta'],
   [276,'Lani','The Templar Courts']
  ];
  for(const [id,npc,condition] of expected){
   const item=rows.find(x=>x.id===id);
   assert.equal(item.npc,npc,'canonical NPC unchanged: '+id);
   assert.match(item.th,new RegExp(condition),'Thai unlock instruction names source event: '+id);
   assert.match(item.en,new RegExp(condition),'English unlock instruction names source event: '+id);
   assert.equal(item.caution,'','historical first-contact unlock is not an unsupported STOP: '+id);
  }
  await selectRouteArea(page,'5');
  let phases=page.locator('[data-steam-act="5"] .hubWalkNavigator select');
  await phases.selectOption('1');
  const tower=page.locator('[data-phase="tower-intros"] .hubWalkInstructions:has(> .hubWalkActions)');
  await tower.locator('summary').click();
  const copy=await tower.innerText();
  assert.match(copy,/Lani: Utula/,'Tower stage explains the return to Lani after first Utula contact');
  assert.match(copy,/Utula: Vilenta/,'Tower stage explains the return to Utula after first Vilenta contact');
  await phases.selectOption('3');
  const court=page.locator('[data-phase="oriath-courts"] .hubWalkInstructions:has(> .hubWalkActions)');
  await court.locator('summary').click();
  assert.match(await court.innerText(),/หลังเข้า The Templar Courts ครั้งแรก/,'Lani Oriath Square unlock starts after Templar Courts entry');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'new stage guidance fits a narrow mobile viewport');
 }finally{await context.close();}
}

async function verifyAct4SourceAfterEvents(browser,url){
 const context=await browser.newContext({viewport:{width:390,height:844}});
 try{
  const page=await context.newPage();
  await page.goto(url+'#route');
  const rows=await page.evaluate(()=>{
   const ids=[217,225,240,242,244,249,250,251,252,253];
   return ids.map(id=>{
    const item=window.ALL_EARS_DATA.items.find(x=>x.id===id);
    const guide=window.POE_ITEM_DESCRIPTIONS.get('ears',item);
    return {id,npc:item.npc,dialogue:item.dialog,th:guide.action,en:window.POE_LANGUAGE.englishHelp('ears',item,guide).action,caution:guide.caution};
   });
  });
  const cases=[[217,'Breaking the Seal'],[225,'The Crystal Veins'],[240,'The Belly of the Beast'],
   [242,'Piety'],[244,'Tasuni: Malachai'],[249,'Malachai'],[250,'Malachai'],
   [251,'Malachai'],[252,'Malachai'],[253,'Malachai']];
  for(const [id,event] of cases){
   const row=rows.find(x=>x.id===id);
   assert.match(row.th,new RegExp(event),'Thai Act4 event unlock: '+id);
   assert.match(row.en,new RegExp(event),'English Act4 event unlock: '+id);
   assert.equal(row.caution,'','Act4 after-event does not invent a permanent STOP: '+id);
  }
  await selectRouteArea(page,'4');
  const readPhase=async(index,id,expected)=>{
   const selector=page.locator('[data-steam-act="4"] .hubWalkNavigator select');
   await selector.selectOption(String(index));
   const panel=page.locator('[data-phase="'+id+'"] .hubWalkInstructions:has(> .hubWalkActions)');
   await panel.locator('summary').click();
   const text=await panel.innerText();
   assert.match(text,expected,'Act4 step source timing is visible: '+id);
  };
  await readPhase(2,'voll-mines',/Breaking the Seal/);
  await readPhase(4,'crystal-veins',/ID 225/);
  await readPhase(7,'belly-intro',/ID 240/);
  await readPhase(9,'piety-town',/ID 244/);
  await readPhase(12,'malachai-after',/ID 249/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'Act4 source guidance fits 390px mobile');
 }finally{await context.close();}
}

async function verifySourceUnlockCorrections(browser,url){
 const context=await browser.newContext({viewport:{width:390,height:844}});
 try{
  const page=await context.newPage();
  await page.goto(url+'#route');
  const results=await page.evaluate(()=>{
   const ids=[145,147,149,151,154,155,332],records=window.ALL_EARS_DATA.items;
   return ids.map(id=>{
    const item=records.find(x=>x.id===id),guide=window.POE_ITEM_DESCRIPTIONS.get('ears',item);
    const english=window.POE_LANGUAGE.englishHelp('ears',item,guide);
    return {id,th:guide.action,en:english.action,caution:guide.caution,unlock:guide.unlock};
   });
  });
  const byId=new Map(results.map(x=>[x.id,x]));
  assert.match(byId.get(154).th,/หลังส่ง Ribbon Spool ให้ Lady Dialla/,'Thai #154 requires handing in Ribbon Spool');
  assert.match(byId.get(154).en,/After GIVING the Ribbon Spool/,'English #154 must match the hand-in state');
  assert.match(byId.get(149).en,/first time/,'Hargan #149 references first Dialla meeting');
  assert.equal(byId.get(149).caution,'','Hargan #149 does not claim an unsupported permanent cutoff');
  assert.equal(byId.get(332).caution,'','Act 6 Bestel #332 no longer invents a Western Forest cutoff');
  assert.match(byId.get(332).th,/Prisoner's Gate/,'Bestel #332 gives correct Nessa trigger');
  assert.match(byId.get(151).en,/After completing The Gemling Queen/,'Grigor Gemlings requires quest completion');
  assert.match(byId.get(145).en,/Chitus' Plum/,'Fairgraves Resurrection follows the Plum topic');
  assert.match(byId.get(155).en,/After GIVING Thaumetic Sulphite/,'Infernal Talc follows sulphite hand-in');
  assert.match(byId.get(147).en,/After first entering The Solaris Temple/,'Clarissa source unlock follows Solaris entry');
  await selectRouteArea(page,'3');
  let select=page.locator('#hubView [data-steam-act="3"] .hubWalkNavigator select');
  await select.selectOption('5');
  assert.equal(await page.locator('[data-phase="dialla-intro"] input[data-track-id="151"]').count(),0,'post-quest Grigor #151 is not inside Lady Dialla first-contact stage');
  await select.selectOption('6');
  const allSteps=page.locator('[data-phase="dialla-items"] .hubWalkInstructions:has(> .hubWalkActions)');
  await allSteps.locator('summary').click();
  assert.match(await allSteps.innerText(),/หลังส่ง Ribbon Spool/,'post-item quest stage visibly explains the hand-in');
  assert.equal(await page.evaluate(()=>window.POE_STEAM_WALK.acts[3].find(p=>p.id==='dialla-items').dialogueIds.includes(151)),true,'Grigor #151 appears in the post-quest stage');
 }finally{await context.close();}
}

async function verifyGuidedEntry(browser,url){
 const context=await browser.newContext({viewport:{width:320,height:812},hasTouch:true,reducedMotion:'reduce'});
 try{
   const page=await context.newPage();
   await page.goto(url+'#route');
   const task=page.locator('#hubView .hubWalkthrough');
   const taskTop=await task.evaluate(node=>Math.round(node.getBoundingClientRect().top));
   assert.equal(taskTop<406,true,'the first quest starts in the first half of a 320px viewport');
   console.log('Guided entry: 320px viewport, first quest at '+taskTop+'px');
   await page.keyboard.press('Tab');
   assert.equal(await page.locator('#hubSkip').evaluate(node=>node===document.activeElement),true,'keyboard entry starts with a skip link');
   await page.keyboard.press('Enter');
   assert.equal(await page.locator('#hubView').evaluate(node=>node===document.activeElement),true,'skip link moves focus to the active workspace');
   await selectRouteArea(page,'2');
   await chooseRouteStep(page,page.locator('.hubWalkNavigator select'),'1');
   const confirmedPhase=await page.locator('.hubWalkthrough').getAttribute('data-phase');
   const confirmation=page.locator('.hubQuestConfirmation input');
   assert.equal(await page.locator('[data-stop-phase="old-fields"] button').getByText('กลับไปตรวจบทสนทนาที่ยังค้าง').count(),1,'Silk pre-quest dialogue is directly reachable from the unresolved STOP');
   await confirmation.check();
   const reports=page.locator('.hubTaskFeedback');
   assert.equal(await reports.count(),1,'feedback remains available without crowding the current quest');
   await reports.locator(':scope > summary').click();
   const report=reports.locator('.hubReport').filter({hasText:/ต้องเข้าสู่ระบบ GitHub/});
   const reportUrl=new URL(await report.getAttribute('href'));
   assert.equal(reportUrl.host,'github.com','feedback uses GitHub');
   assert.match(reportUrl.searchParams.get('body'),/Act: 2/,'report includes the current Act');
   assert.match(reportUrl.searchParams.get('body'),/ID: /,'report includes an ID field');
   assert.match(await report.innerText(),/GitHub/,'report discloses GitHub login');
   const feedback=page.locator('.hubNextAction [data-feedback-draft="true"]');
   assert.equal(await feedback.count(),1,'current quest has one optional no-login copy draft');
   await feedback.locator('summary').click();
   const draft=feedback.locator('textarea');
   const feedbackText=await draft.inputValue();
   assert.equal(await draft.getAttribute('readonly')!==null,true,'feedback draft is read-only, not a submitted form');
   assert.match(feedbackText,/Act: 2/,'feedback copy includes current Act');
   assert.match(feedbackText,/Step: old-fields/,'feedback copy includes selected quest step');
   assert.equal((await feedback.innerText()).includes('ไม่ถูกส่งโดยอัตโนมัติ'),true,'feedback explicitly states no automatic submission');
   await feedback.locator('[data-copy-feedback="true"]').click();
   assert.equal(await draft.inputValue(),feedbackText,'copy action does not mutate report context');

   await page.reload();
   assert.equal(await page.locator('#hubCampaignAct').inputValue(),'2','reload restores the selected Act for this character');
   assert.equal(await page.locator('.hubWalkNavigator select').inputValue(),'1','reload restores the selected quest step for this character');
   assert.equal(await page.locator('.hubQuestConfirmation input').isChecked(),true,'manual quest confirmation survives reload');
   const layout=await task.evaluate(node=>{
     const selector=node.querySelector('.hubWalkNavigator select');
     const nav=selector.parentElement;
     const rect=selector.getBoundingClientRect();
     return {overflow:document.documentElement.scrollWidth>innerWidth,selectorUsesRow:rect.width>=nav.clientWidth-2};
   });
   if(layout.overflow){
     const overflowers=await page.evaluate(()=>[...document.querySelectorAll('body *')].map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,cls:typeof el.className==='string'?el.className.slice(0,70):'',left:Math.round(r.left),right:Math.round(r.right),scroll:el.scrollWidth,client:el.clientWidth};}).filter(x=>x.right>innerWidth+2||x.left< -2||x.scroll>x.client+2).sort((a,b)=>b.right-a.right).slice(0,12));
     console.log('320px overflow diagnostics: '+JSON.stringify(overflowers));
   }
   assert.deepEqual(layout,{overflow:false,selectorUsesRow:true},'320px quest selector uses the full row without overflow');
   const firstCharacter=await page.locator('#character').inputValue();
   page.once('dialog',dialog=>dialog.accept('Independent route position'));
   await clickHeaderAction(page,'#addChar');
   assert.equal(await page.locator('#hubCampaignAct').inputValue(),'1','a new character starts in Act 1');
   await page.locator('#character').selectOption(firstCharacter);
   assert.equal(await page.locator('.hubWalkNavigator select').inputValue(),'1','switching back restores that character’s last position');
   assert.equal(await page.locator('.hubQuestConfirmation input').isChecked(),true,'manual confirmation is restored for the original character');
   await clickHeaderAction(page,'#hubNav [data-tab="review"]');
   const pendingDownload=page.waitForEvent('download');
   await page.getByRole('button',{name:'ดาวน์โหลด Backup รวม'}).click();
   const saved=await pendingDownload;
   const chunks=[];for await(const chunk of await saved.createReadStream())chunks.push(chunk);
   const backup=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   assert.equal(backup.characters[0].confirmedStages['2:'+confirmedPhase],true,'combined export preserves manual quest confirmation');
   const reloaded=page.waitForEvent('load');
   page.once('dialog',dialog=>dialog.accept());
   await page.locator('#hubView input[type="file"]').setInputFiles({name:'roundtrip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
   await reloaded;
   const imported=await page.locator('#character option').nth(2).getAttribute('value');
   await page.locator('#character').selectOption(imported);
   await clickHeaderAction(page,'#hubNav [data-tab="route"]');
   await selectRouteArea(page,'2');
   await chooseRouteStep(page,page.locator('.hubWalkNavigator select'),'1');
   assert.equal(await page.locator('.hubQuestConfirmation input').isChecked(),true,'import restores manually confirmed quest steps');
 }finally{await context.close();}
}

async function verifyEditorialGuidance(browser,url){
 const context=await browser.newContext({viewport:{width:820,height:1000}});
 try{
   const page=await context.newPage();
   await page.goto(url+'#route');
   const approved=await page.evaluate(()=>window.POE_APPROVED_GUIDANCE);
   const settings=page.locator('#hubSettings > summary');
   const chooseLanguage=async language=>{
     await settings.click();
     await page.locator('#hubDescriptionLanguage').selectOption(language);
     await settings.click();
   };
   await chooseRouteStep(page,page.locator('.hubWalkNavigator select'),'3');
   const mudflats=page.locator('[data-phase="mudflats"]');
   for(const language of ['th','en']){
     await chooseLanguage(language);
     assert.equal((await mudflats.locator('.hubWalkActions li').allTextContents()).includes(approved.undeadRhoas[language]),true);
     const warning=await mudflats.locator('[data-stop-phase]').innerText();
     assert.match(warning,/The Submerged Passage/);
     assert.match(warning,/The Fetid Pool/);
     assert.match(warning,/Glyph Wall/);
   }
   assert.equal(await mudflats.locator('input[data-track-type="ears"][data-track-id="21"]').count(),1,'approved Bestel wording retains the canonical checkbox');
   await selectRouteArea(page,'8');
   await chooseRouteStep(page,page.locator('.hubWalkNavigator select'),'2');
   const cesspool=page.locator('[data-phase="doedre-cesspool"]');
   for(const language of ['th','en']){
     await chooseLanguage(language);
     assert.equal((await cesspool.locator('.hubWalkActions li').allTextContents()).includes(approved.toxicConduits[language]),true);
   }
   await cesspool.locator('.hubWalkArchive > summary').click();
   await cesspool.locator('[data-walk-extra="waypoints"] > summary').click();
   const waypoint=cesspool.locator('.hubItem').filter({has:page.locator('input[data-track-type="waypoints"][data-track-id="71"]')});
   assert.match(await waypoint.innerText(),/The Toxic Conduits/);
   assert.equal(await waypoint.locator('input').isChecked(),false,'visiting the guide never checks the waypoint');
   await waypoint.locator('.hubItemHelp > summary').click();
   assert.equal((await waypoint.locator('.hubFact span').allTextContents()).includes(approved.toxicConduits.en),true,'waypoint reference uses the same approved instruction');
 }finally{await context.close();}
}

async function verifyHistoricalWaypointBackup(browser,url){
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 try{
  const page=await context.newPage();
  await page.goto(url+'#route');
  await clickHeaderAction(page,'#hubNav [data-tab="review"]');
  const backup={app:'poe-unified-companion',schema:2,characters:[{name:'Legacy waypoint QA',ears:[],lore:[],waypoints:[90,91],sidequests:[]}]};
  const reload=page.waitForEvent('load');
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#hubView input[type="file"]').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await reload;
  await page.locator('#character').selectOption({label:'Legacy waypoint QA'});
  await page.locator('#hubAdvancedDashboard > summary').click();
  const score=await page.locator('.hubMissionScore b').innerText();
  assert.equal(score,'0 / 744','historical waypoints do not increase active progress');
  await clickHeaderAction(page,'#hubNav [data-tab="route"]');
  await selectRouteArea(page,'Epilogue');
  assert.equal((await page.locator('[data-special-scope="Epilogue"]').innerText()).includes('Karui Shores'),true,'Epilogue directs players to the currently mapped Karui Shores Waypoint');
  assert.equal((await page.locator('[data-special-scope="Epilogue"] .hubNotice').innerText()).includes('90 จุด'),true,'Epilogue distinguishes the Wiki 90 waypoint list from the 89 legacy-mapped records');
  await page.locator('[data-special-scope="Epilogue"] > details > summary').click();
  assert.equal(await page.locator('[data-special-scope="Epilogue"] input:checked').count(),2,'legacy waypoints survive import');
  await clickHeaderAction(page,'#hubNav [data-tab="review"]');
  await page.locator('#hubView select[aria-label="เลือก Achievement ที่จะตรวจ"]').selectOption('waypoints');
  assert.equal((await page.locator('#hubView p.hubNotice').innerText()).includes('Karui Shores'),true,'waypoint count review includes the separately tracked Epilogue location');
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'ดาวน์โหลด Backup รวม'}).click();
  const saved=await pending;
  const chunks=[];for await(const chunk of await saved.createReadStream())chunks.push(chunk);
  const exported=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  assert.deepEqual(exported.characters.find(c=>c.name==='Legacy waypoint QA').waypoints,[90,91],'legacy waypoint IDs survive export');
 assert.equal(exported.characters.find(c=>c.name==='Legacy waypoint QA').rulerChoice,'undecided','older backups without a ruler field remain valid');
 assert.equal(exported.characters.find(c=>c.name==='Legacy waypoint QA').karuiShores,false,'older backups without Karui field import as unmarked');
 }finally{await context.close();}
}

async function verifyKaruiShoresSupplement(browser,url){
 const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
 try{
  const page=await context.newPage();
  await page.goto(url+'#route');
  const primaryId=await page.locator('#character').inputValue();
  await selectRouteArea(page,'Epilogue');
  const mark=page.locator('[data-karui-shores="true"] input[type="checkbox"]');
  assert.equal(await mark.isChecked(),false,'Karui Shores never auto-completes on a fresh character');
  assert.equal((await page.locator('[data-special-scope="Epilogue"]').innerText()).includes('90 จุด'),true,'Wiki count is clearly qualified');
  assert.equal(await page.locator('#hubView [data-special-scope="Epilogue"] > .hubItem').count(),1,'separate current Waypoint is visible without expanding legacy records');
  await page.locator('#hubAdvancedDashboard > summary').click();
  assert.equal(await page.locator('.hubMissionScore b').innerText(),'0 / 744','current mapped checklist includes one Karui Shores mark');
  await clickHeaderAction(page,'#hubNav [data-tab="review"]');
  await page.locator('#hubView select[aria-label="เลือก Achievement ที่จะตรวจ"]').selectOption('waypoints');
  await page.locator('#hubView input[aria-label="กรอกจำนวนที่เกมแสดง"]').fill('0');
  await page.getByRole('button',{name:'บันทึกจุดที่ยอดตรงกัน'}).click();
  await clickHeaderAction(page,'#hubNav [data-tab="route"]');
  await selectRouteArea(page,'Epilogue');
  await mark.check();
  assert.equal(await mark.isChecked(),true,'current Karui Shores state is checked manually');
  assert.equal(await mark.evaluate(n=>document.activeElement===n),true,'keyboard focus is restored after Karui update');
  assert.equal(await page.locator('.hubMissionScore b').innerText(),'1 / 744','Karui progress counts exactly once');
  assert.equal((await page.locator('#hubStats [data-mission-scope="selected"]').innerText()).includes('1 / 1'),true,'Epilogue marks as one of one');
  await clickHeaderAction(page,'#hubNav [data-tab="review"]');
  await page.locator('#hubView select[aria-label="เลือก Achievement ที่จะตรวจ"]').selectOption('waypoints');
  await page.locator('#hubView input[aria-label="กรอกจำนวนที่เกมแสดง"]').fill('0');
  await page.getByRole('button',{name:'เปรียบเทียบยอด'}).click();
  assert.equal((await page.locator('#hubView .hubSection li').allTextContents()).includes('Karui Shores'),true,'new Karui check appears in the post-checkpoint discrepancy list');
  await clickHeaderAction(page,'#hubNav [data-tab="route"]');
  await selectRouteArea(page,'Epilogue');
  await page.reload();
  assert.equal(await page.locator('[data-karui-shores="true"] input').isChecked(),true,'Karui mark survives reload');
  page.once('dialog',d=>d.accept('Karui separate character'));
  await clickHeaderAction(page,'#addChar');
  await selectRouteArea(page,'Epilogue');
  assert.equal(await page.locator('[data-karui-shores="true"] input').isChecked(),false,'new character has no inherited Karui mark');
  await page.locator('#character').selectOption(primaryId);
  assert.equal(await page.locator('[data-karui-shores="true"] input').isChecked(),true,'original character retains Karui mark');
  // Simulate a standalone legacy Extras page rewriting its own storage record. The new mark lives separately.
  await page.evaluate(()=>localStorage.setItem('poe-companion-extras-v1',JSON.stringify({version:1,byCharacter:{}})));
  await page.reload();
  assert.equal(await page.locator('[data-karui-shores="true"] input').isChecked(),true,'legacy Extras saves cannot erase the separate Karui mark');
  await clickHeaderAction(page,'#hubNav [data-tab="review"]');
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'ดาวน์โหลด Backup รวม'}).click();
  const downloaded=await pending,chunks=[];
  for await(const chunk of await downloaded.createReadStream())chunks.push(chunk);
  const backup=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  assert.equal(backup.schema,2,'Karui field is an optional schema 2 extension');
  assert.equal(backup.characters.length,2,'both characters are exported');
  assert.equal(backup.characters[0].karuiShores,true,'export preserves original Karui Shores');
  assert.equal(backup.characters[1].karuiShores,false,'export does not infer marks on other characters');
  const before=await page.locator('#character option').count(),reload=page.waitForEvent('load');
  page.once('dialog',d=>d.accept());
  await page.locator('#hubView input[type="file"]').setInputFiles({name:'karui-roundtrip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await reload;
  assert.equal(await page.locator('#character option').count(),before+2,'Karui backup import adds characters without replacing originals');
  const restoredId=await page.locator('#character option').nth(before).getAttribute('value');
  await page.locator('#character').selectOption(restoredId);
  const restoredCheckpoints=await page.evaluate(id=>JSON.parse(localStorage.getItem('poe-unified-review-v2')).byCharacter[id].baselines,restoredId);
  assert.deepEqual(restoredCheckpoints,backup.characters[0].baselines,'the exported matching-count checkpoint is restored to the imported character');
  await clickHeaderAction(page,'#hubNav [data-tab="route"]');
  await selectRouteArea(page,'Epilogue');
  assert.equal(await page.locator('[data-karui-shores="true"] input').isChecked(),true,'import restores Karui mark to newly generated character ID');
  assert.equal(await page.locator('[data-special-scope="Epilogue"] > details > summary').count(),1,'two obsolete legacy records are still available but collapsed');
  await page.locator('[data-karui-shores="true"] input').uncheck();
  assert.equal(await page.locator('[data-karui-shores="true"] input').isChecked(),false,'Karui mark can be undone');
  await page.locator('#character').selectOption(primaryId);
  assert.equal(await page.locator('[data-karui-shores="true"] input').isChecked(),true,'undo on imported character never changes original');
  await clickHeaderAction(page,'#hubNav [data-tab="review"]');
  const malformed={app:'poe-unified-companion',schema:2,characters:[{name:'bad Karui',ears:[],lore:[],waypoints:[],sidequests:[],karuiShores:'true'}]};
  const count=await page.locator('#character option').count();
  const rejectedDialog=page.waitForEvent('dialog');
  await page.locator('#hubView input[type="file"]').setInputFiles({name:'invalid-karui.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(malformed))});
  const rejected=await rejectedDialog;
  assert.equal(rejected.type(),'alert','invalid Karui backup triggers an alert, not a save or confirmation');
  await rejected.accept();
  assert.equal(await page.locator('#character option').count(),count,'invalid Karui type is rejected without modifying profiles');
 }finally{await context.close();}
}

async function verifyAct2PreSealConflict(browser,url){
 const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
 try{
  const page=await context.newPage();
  await page.goto(url+'#route');
  const originalId=await page.locator('#character').inputValue();
  await selectRouteArea(page,'2');
  const phasePicker=page.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select');
  assert.equal(await phasePicker.locator('option').count(),11,'Act 2 now includes its first-contact source conflict checkpoint');
  await phasePicker.selectOption('7');
  assert.equal(await page.locator('#hubView [data-steam-act="2"]').getAttribute('data-phase'),'bandits-before-seal','the source conflict is presented before opening Ancient Seal');
  const warning=page.locator('[data-stop-phase="bandits-before-seal"]'),ack=page.locator('[data-manual-review="true"] input[type="checkbox"]');
  assert.equal(await warning.getAttribute('data-stop-state'),'hold','pre-Seal review starts unacknowledged');
  assert.equal(await ack.isChecked(),false,'the review is not auto-accepted');
  assert.equal((await page.locator('[data-conflict="steam-vs-wiki"]').innerText()).includes('Steam'),true,'both source interpretations are shown at the actual decision point');
  assert.equal(await page.locator('[data-phase="bandits-before-seal"] .hubConflictLinks a').count(),2,'the Wiki and Steam primary guide links are accessible');
  assert.equal(await page.locator('[data-bandit-preflight="true"] > summary').count(),1,'the existing per-character Bandit talk notes are accessible on demand');
  const reviewStatus=page.locator('[data-phase-progress="bandits-before-seal"]');
  assert.equal(await reviewStatus.getAttribute('data-source-review'),'pending','unread conflict must have its own review state');
  assert.equal((await reviewStatus.innerText()).includes('ยังไม่ได้รับทราบ'),true,'unread source conflict is not displayed as achievement progress');
  assert.equal(await reviewStatus.locator('progress').count(),0,'manual source review must not show an achievement progress meter');
  assert.equal((await reviewStatus.innerText()).includes('0 / 1'),false,'unread source review must not be presented as a checklist count');
  const marksBefore=await page.evaluate(()=>['poe-all-ears-user-data-v1','poe-companion-lore-v1','poe-companion-extras-v1','poe-karui-shores-waypoint-v1'].map(key=>localStorage.getItem(key)));
  await chooseRouteStep(page,phasePicker,'8','dismiss',true);
  assert.equal(await page.locator('[data-steam-act="2"]').getAttribute('data-phase'),'bandits-before-seal','Cancel prevents silently skipping the disputed Ancient Seal boundary');
  assert.equal(await ack.isChecked(),false,'cancel must not invent a user acknowledgement');
  await ack.check();
  assert.equal(await page.locator('[data-stop-phase="bandits-before-seal"]').getAttribute('data-stop-state'),'review','manual review changes visible STOP status without certifying gameplay');
  const acknowledged=page.locator('[data-phase-progress="bandits-before-seal"]');
  assert.equal(await acknowledged.getAttribute('data-source-review'),'acknowledged','acknowledgement is a separate source-review state');
  assert.equal((await acknowledged.innerText()).includes('อ่านและรับทราบแล้ว'),true,'acknowledgement is labelled as review, not quest completion');
  assert.equal((await acknowledged.innerText()).includes('1 / 1'),false,'source-review acknowledgement must not look like achievement completion');
  assert.equal(await acknowledged.locator('progress').count(),0,'source-review acknowledgement must never show the achievement progress meter');
  assert.deepEqual(await page.evaluate(()=>['poe-all-ears-user-data-v1','poe-companion-lore-v1','poe-companion-extras-v1','poe-karui-shores-waypoint-v1'].map(key=>localStorage.getItem(key))),marksBefore,'manual review leaves all achievement item marks and the Karui supplement unchanged');
  await page.reload();
  await selectRouteArea(page,'2');
  await chooseRouteStep(page,page.locator('[data-steam-act="2"] .hubWalkNavigator select'),'7');
  assert.equal(await page.locator('[data-manual-review="true"] input').isChecked(),true,'review persists across reload for the same character');
  await chooseRouteStep(page,page.locator('[data-steam-act="2"] .hubWalkNavigator select'),'8');
  assert.equal(await page.locator('[data-steam-act="2"]').getAttribute('data-phase'),'ancient-seal','reviewed player may preview the next step without a fabricated achievement checkmark');
  page.once('dialog',d=>d.accept('Pre-seal QA second character'));
  await clickHeaderAction(page,'#addChar');
  await selectRouteArea(page,'2');
  await chooseRouteStep(page,page.locator('[data-steam-act="2"] .hubWalkNavigator select'),'7');
  assert.equal(await page.locator('[data-manual-review="true"] input').isChecked(),false,'a new character never inherits the pre-Seal review');
  await page.locator('#character').selectOption(originalId);
  await chooseRouteStep(page,page.locator('[data-steam-act="2"] .hubWalkNavigator select'),'7');
  assert.equal(await page.locator('[data-manual-review="true"] input').isChecked(),true,'original character retains the review');
  await clickHeaderAction(page,'#hubNav [data-tab="review"]');
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'ดาวน์โหลด Backup รวม'}).click();
  const archive=await download,parts=[];for await(const chunk of await archive.createReadStream())parts.push(chunk);
  const backup=JSON.parse(Buffer.concat(parts).toString('utf8'));
  assert.equal(backup.characters.length,2,'combined backup includes both isolated characters');
  assert.equal(backup.characters[0].confirmedStages['2:bandits-before-seal'],true,'pre-Seal review is saved using the existing backup schema');
  assert.equal(backup.characters[1].confirmedStages?.['2:bandits-before-seal']===true,false,'unreviewed character stays unreviewed in backup');
  const initial=await page.locator('#character option').count(),loaded=page.waitForEvent('load');
  page.once('dialog',d=>d.accept());
  await page.locator('#hubView input[type="file"]').setInputFiles({name:'pre-seal-roundtrip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await loaded;
  const imported=await page.locator('#character option').nth(initial).getAttribute('value');
  await page.locator('#character').selectOption(imported);
  await clickHeaderAction(page,'#hubNav [data-tab="route"]');
  await selectRouteArea(page,'2');
  await chooseRouteStep(page,page.locator('[data-steam-act="2"] .hubWalkNavigator select'),'7');
  assert.equal(await page.locator('[data-manual-review="true"] input').isChecked(),true,'combined backup restores reviewed state to the new character ID');
 }finally{await context.close();}
}

(async()=>{
 const browser=await chromium.launch({
   headless:true,args:['--no-sandbox'],
   executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined
 });
 try {
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 context.setDefaultTimeout(7000);
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const url=pathToFileURL(path.join(__dirname,'index.html')).href;
 await verifyGuidedEntry(browser,url);
 await verifyQuestSelectorAndSkippedRisk(browser,url);
 await verifyEditorialGuidance(browser,url);
 await verifySourceUnlockCorrections(browser,url);
 await verifyAct4SourceAfterEvents(browser,url);
 await verifyAct5FirstContactSource(browser,url);
 await verifyHistoricalWaypointBackup(browser,url);
 await verifyKaruiShoresSupplement(browser,url);
 await verifyAct2PreSealConflict(browser,url);
 await page.goto(url);
 await clickHeaderAction(page,'#hubNav [data-tab="collection"]');
 await page.locator('#results input[type="checkbox"]').first().waitFor();
 assert.equal(await page.locator('#results input[type="checkbox"]').count(),484,'484 checkboxes on initial load');
 await page.locator('#results input[type="checkbox"]').first().check();
 assert.equal(await page.locator('#progress').innerText(),'1');
 await page.reload();
 assert.equal(await page.locator('#progress').innerText(),'1','checkbox persists across reload');
 page.once('dialog',d=>d.accept('QA second character'));
 await clickHeaderAction(page,'#addChar');
 assert.equal(await page.locator('#progress').innerText(),'0','new character has separate progress');
 assert.equal(await page.locator('#character option').count(),2);
 const first=await page.locator('#character option').first().getAttribute('value');
 await page.locator('#character').selectOption(first);
 assert.equal(await page.locator('#progress').innerText(),'1','original character retains progress');
 await page.locator('#hubSettings > summary').click();
 await page.locator('#hubManage > summary').click();
 const downloadPromise=page.waitForEvent('download');
 await page.locator('#export').click();
 const download=await downloadPromise;
 const chunks=[];for await(const chunk of await download.createReadStream())chunks.push(chunk);
 const backup=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 assert.equal(backup.app,'poe-all-ears');
 assert.equal(backup.characters.length,2);
 const bad={app:'poe-all-ears',version:1,characters:[{id:'fake',name:'bad',checked:[999]}]};
 await page.locator('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
 assert.equal(await page.locator('#character option').count(),2,'invalid backup must not create characters');
 page.once('dialog',d=>d.accept());
 await page.locator('#file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await page.locator('#character option').nth(3).waitFor({state:'attached',timeout:10000});
 assert.equal(await page.locator('#character option').count(),4,'valid import adds characters');
 await page.evaluate(()=>{window.__originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('QuotaExceededError')};});
 const beforeCount=await page.locator('#character option').count();
 page.once('dialog',d=>d.accept('Must not persist'));
 await clickHeaderAction(page,'#addChar');
 assert.equal(await page.locator('#character option').count(),beforeCount,'failed localStorage write must roll back character addition');
 const beforeProgress=await page.locator('#progress').innerText();
 await page.evaluate(()=>{document.querySelector('#results input[type="checkbox"]').click();});
 assert.equal(await page.locator('#progress').innerText(),beforeProgress,'failed localStorage write must roll back checkbox change');
 await page.evaluate(()=>{Storage.prototype.setItem=window.__originalSetItem;});
 await page.locator('#patch').selectOption('3.30');
 assert.equal(await page.locator('#results').isHidden(),true,'unsupported patch hides historical checklist');
 await page.locator('#patch').selectOption('legacy-3.9');
 assert.equal(await page.locator('#results').isVisible(),true);
 assert.deepEqual(errors,[],'browser JavaScript errors');
 await page.setViewportSize({width:375,height:812});
 await page.reload();
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+2);
 assert.equal(overflow,false,'mobile horizontal overflow');
 const walk=await page.context().newPage();await walk.setViewportSize({width:375,height:812});
 const walkErrors=[];walk.on('pageerror',e=>walkErrors.push(e.message));
 await walk.goto(pathToFileURL(path.join(__dirname,'walkthrough.html')).href);
 assert.equal(await walk.locator('#guide').isVisible(),true,'walkthrough loads saved character');
 await walk.locator('#act').selectOption('9');
 assert.equal(await walk.locator('#counter').innerText(),'1 / 36','Act 9 has 36 Wiki-ordered steps');
 assert.equal(await walk.locator('#act2Branches').innerText().then(t=>t.includes('Highgate')),true,'Act 9 shows mutually exclusive ruler branch warning');
 await walk.locator('#act').selectOption('10');
 assert.equal(await walk.locator('#counter').innerText(),'1 / 32','Act 10 has 32 Wiki-ordered steps');
 await walk.locator('#act').selectOption('1');
 const walkBefore=await walk.locator('#actProgress').innerText();
 await walk.locator('#mark').click();
 const walkAfter=await walk.locator('#actProgress').innerText();
 assert.notEqual(walkAfter,walkBefore,'walkthrough mark updates progress');
 await page.reload();
 assert.equal(await page.locator('#results input[type="checkbox"]').first().isChecked(),await walk.locator('#mark').innerText().then(t=>t.includes('ยกเลิก')),'walkthrough and checklist share checkbox state');
 await walk.evaluate(()=>{window.__oldSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('QuotaExceededError')}});
 const oldActCount=await walk.locator('#actProgress').innerText();
 walk.once('dialog',d=>d.accept());
 await walk.locator('#mark').click();
 assert.equal(await walk.locator('#actProgress').innerText(),oldActCount,'walkthrough checkbox rollback on storage failure');
 await walk.evaluate(()=>{Storage.prototype.setItem=window.__oldSetItem});
 assert.deepEqual(walkErrors,[],'walkthrough browser JavaScript errors');
 const lore=await context.newPage();
 const loreErrors=[];lore.on('pageerror',e=>loreErrors.push(e.message));
 await lore.goto(pathToFileURL(path.join(__dirname,'companion.html')).href);
 await lore.locator('#loreList input[type="checkbox"]').first().waitFor();
 assert.equal(await lore.locator('#loreList input[type="checkbox"]').count(),140,'Lore companion lists 140 entries');
 await lore.locator('#loreList input[type="checkbox"]').first().check();
 assert.equal((await lore.locator('#loreTotal').innerText()).includes('1'),true,'Lore checkbox progress');
 await lore.reload();
 assert.equal(await lore.locator('#loreList input[type="checkbox"]').first().isChecked(),true,'Lore persists across reload');
 await lore.locator('#gameCount').fill('0');
 await lore.locator('#compare').click();
 assert.equal((await lore.locator('#compareResult').innerText()).includes('Checklist มากกว่าเกม 1'),true,'Recheck highlights count mismatch');
 await lore.locator('#gameCount').fill('1');
 await lore.locator('#compare').click();
 assert.equal((await lore.locator('#compareResult').innerText()).includes('ยอดตรงกัน'),true,'Recheck exact count');
 await lore.locator('#checkpoint').click();
 assert.equal((await lore.locator('#baselineText').innerText()).includes('1/140'),true,'Recheck baseline saved');
 await lore.locator('#showVaal').click();
 assert.equal(await lore.locator('#loreList input[type="checkbox"]').count(),16,'Vaal Letter and Journal group has 16');
 await lore.locator('#vaalArea').fill('Concealed Caldarium');
 await lore.locator('#lookup').click();
 assert.equal((await lore.locator('#vaalResult').innerText()).includes('#130'),true,'Vaal lookup resolves known area');
 await lore.locator('[data-safety="alira"]').check();
 assert.equal(await lore.locator('[data-safety="alira"]').isChecked(),true,'Act 2 safety box checked');
 await lore.reload();
 assert.equal(await lore.locator('[data-safety="alira"]').isChecked(),true,'Act 2 safety persists across reload');
 const firstLoreChar=await lore.locator('#character').inputValue();
 const firstLoreOption=await lore.locator('#character option').first().getAttribute('value');
 const secondLoreChar=firstLoreOption===firstLoreChar?await lore.locator('#character option').nth(1).getAttribute('value'):firstLoreOption;
 await lore.locator('#character').selectOption(secondLoreChar);
 assert.equal(await lore.locator('#loreList input[type="checkbox"]').first().isChecked(),false,'Lore independent by character');
 await lore.reload();
 assert.equal(await lore.locator('#character').inputValue(),secondLoreChar,'Lore selected character persists');
 await lore.locator('#character').selectOption(firstLoreChar);
 assert.equal(await lore.locator('#loreList input[type="checkbox"]').first().isChecked(),true,'Original Lore character intact');

 assert.deepEqual(loreErrors,[],'Companion JavaScript errors');
 await lore.setViewportSize({width:375,height:812});
 await lore.reload();
 assert.equal(await lore.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+2),false,'Companion mobile horizontal overflow');
 const extras=await context.newPage();
 const extraErrors=[];extras.on('pageerror',e=>extraErrors.push(e.message));
 await extras.goto(pathToFileURL(path.join(__dirname,'extras.html')).href);
 await extras.locator('#items input[type="checkbox"]').first().waitFor();
 assert.equal(await extras.locator('#items input[type="checkbox"]').count(),91,'91 historical waypoint records');
 await extras.locator('#items input[type="checkbox"]').first().check();
 assert.equal(await extras.locator('#wayCount').innerText(),'1 / 91','Waypoint mark count');
 await extras.locator('#type').selectOption('sidequests');
 assert.equal(await extras.locator('#items input[type="checkbox"]').count(),30,'30 historical sidequests');
 await extras.locator('#items input[type="checkbox"]').first().check();
 await extras.reload();
 assert.equal(await extras.locator('#wayCount').innerText(),'1 / 91','Waypoint progress persists');
 assert.equal(await extras.locator('#questCount').innerText(),'1 / 30','Sidequest progress persists');
 const extrasFirst=await extras.locator('#character').inputValue();
 const firstExtraOption=await extras.locator('#character option').first().getAttribute('value');
 const extrasSecond=firstExtraOption===extrasFirst?await extras.locator('#character option').nth(1).getAttribute('value'):firstExtraOption;
 await extras.locator('#character').selectOption(extrasSecond);
 assert.equal(await extras.locator('#wayCount').innerText(),'0 / 91','Waypoints independent by character');
 await extras.reload();
 assert.equal(await extras.locator('#character').inputValue(),extrasSecond,'Extras selected character persists');
 await extras.locator('#character').selectOption(extrasFirst);
 assert.equal(await extras.locator('#wayCount').innerText(),'1 / 91','Original waypoint progress intact');

 await extras.setViewportSize({width:375,height:812});
 await extras.reload();
 assert.equal(await extras.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+2),false,'Extras mobile horizontal overflow');
 assert.deepEqual(extraErrors,[],'Extra tracker browser JS errors');
 const hub=await context.newPage();
 const hubErrors=[];hub.on('pageerror',e=>hubErrors.push(e.message));
 await hub.goto(url+'#route');
 const openDisclosure=async (selector)=>{
   const details=hub.locator(selector);
   if(!await details.evaluate(node=>node.open))await details.locator(':scope > summary').click();
 };
 const selectSetting=async(id,value)=>{
   await openDisclosure('#hubSettings');
   await hub.locator('#'+id).selectOption(value);
   await hub.locator('#hubSettings > summary').click();
 };
 const stageItems=async type=>hub.locator('#hubView .hubWalkthrough input[data-track-type="'+type+'"]').count();
 await hub.locator('#hubNav button').first().waitFor({state:'attached'});
 assert.equal(await hub.locator('#hubNav button').count(),3,'primary navigation has three clear modes');
 assert.equal(await hub.locator('#hubSettings').evaluate(node=>node.open),false,'Settings starts collapsed for first-time players');
 assert.equal(await hub.locator('#patch').isVisible(),true,'game patch selector is immediately visible without opening Settings');
 assert.equal(await hub.locator('#hubPatchLabel').textContent(),'แพตช์ที่เล่น',"visible patch control names the user’s game version");
 assert.equal(await hub.locator('#patch').count(),1,'the original patch picker is relocated, not duplicated');
 assert.equal(await hub.locator('#hubSettings #patch').count(),0,'the game-patch picker is not buried in the Settings disclosure');
 await hub.locator('#patch').selectOption('3.30');
 assert.equal(await hub.locator('#hubView [data-patch-gate="3.30"]').count(),1,'first-time current-patch selection shows the honest unsupported-route gate');
 assert.equal(await hub.locator('#hubView [data-patch-preview-action="enable"]').count(),1,'the current-patch gate offers the existing explicit historical-reference opt-in');
 await hub.locator('#patch').selectOption('legacy-3.9');
 assert.equal(await hub.locator('#hubView [data-steam-act="1"]').count(),1,'historical baseline route remains usable after patch-picker quick check');
 const contrast=await hub.evaluate(()=>{
   const lum=css=>{
     const nums=(css.match(/[\d.]+/g)||[]).slice(0,3).map(v=>Number(v)/255);
     return nums.map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
       .reduce((acc,n,i)=>acc+n*[0.2126,0.7152,0.0722][i],0);
   };
   const calc=el=>{
      const s=getComputedStyle(el),fg=lum(s.color),bg=lum(s.backgroundColor);
      return (Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05);
   };
   return {active:calc(document.querySelector('#hubNav [aria-pressed="true"]')),
     inactive:calc(document.querySelector('#hubNav [aria-pressed="false"]')),
     act:calc(document.querySelector('.vdActRail button[aria-current]')||document.querySelector('#hubCampaignAct'))};
 });
 assert.equal(Math.min(contrast.active,contrast.inactive,contrast.act)>=4.5,true,'active and inactive menus must have at least 4.5:1 text contrast');

 assert.equal(await hub.locator('#hubCampaignAct option').count(),13,'area picker exposes all ten Acts and all additional areas');
 assert.equal(await hub.locator('#hubAdvancedDashboard').evaluate(x=>x.open),false,'long technical dashboard is collapsed by default for first-time players');
 assert.equal(await hub.locator('#hubView [data-steam-act="1"]').isVisible(),true,'current quest is available at entry');
 await openDisclosure('#hubAdvancedDashboard');
 await hub.locator('#hubStats .hubStat').first().waitFor();
 assert.equal(await hub.locator('#hubAdvancedDashboard').evaluate(x=>x.open),true,'advanced users can opt into all four completion dashboards');
 
 assert.equal(await hub.locator('#hubStats .hubStat').count(),4,'unified dashboard four achievements');
 assert.equal(await hub.locator('#hubStats .hubMissionTotal').count(),1,'four-achievement 100% mission dashboard is prominent');
 assert.equal((await hub.locator('#hubStats .hubMissionHeading').innerText()).includes('4 Achievement'),true,'dashboard describes four tracked achievements without promising 100% game completion');
 assert.equal(await hub.locator('#hubStats .hubRunPreflight').count(),1,'100 percent route exposes a collapsed pre-run risk checklist');
 await hub.locator('#hubStats .hubRunPreflight > summary').click();
 assert.equal((await hub.locator('#hubStats .hubRunPreflight').innerText()).includes('Ruthless'),true,'difficulty caveat warns about Vaal Side Areas in Ruthless');
 assert.equal((await hub.locator('#hubStats .hubRunPreflight').innerText()).includes('Fairgraves'),true,'pre-run warning surfaces unresolved 3.29 Fairgraves condition');

 assert.equal(await hub.locator('#hubStats .hubMissionStage').count(),13,'active journey includes Epilogue Karui Shores');
 const coverage=await hub.locator('#hubStats .hubMissionStage span').allTextContents();
 assert.equal(coverage.reduce((sum,t)=>sum+Number(t.match(/\/ (\d+)/)[1]),0),744,'active journey includes Karui Shores while excluding two obsolete Waypoints');
 assert.equal(await hub.locator('#hubStats [data-current-risk="fairgraves-329"]').count(),1,'3.29 player-reported Fairgraves blocker appears before walkthrough');
 assert.equal((await hub.locator('#hubStats [data-current-risk="fairgraves-329"]').innerText()).includes('#34–38'),true,'community-sourced Fairgraves warning identifies exact five entries');
 assert.equal(await hub.locator('#hubStats [data-current-risk="fairgraves-329"] a').count(),3,'Fairgraves warning includes the 3.30 follow-up alongside historical reports');
 assert.equal(await hub.locator('#hubStats [data-current-risk="fairgraves-329"]').evaluate(x=>x.open),true,'Act 1 defaults to expanded Fairgraves evidence because risk is relevant now');
 const taskOrder=await hub.locator('#hubStats .hubMissionTotal').evaluate(x=>{
   const children=[...x.children],mission=x.querySelector(':scope > .hubMissionNext'),risk=x.querySelector(':scope > [data-current-risk="fairgraves-329"]');
   return children.indexOf(mission)<children.indexOf(risk);
 });
 assert.equal(taskOrder,true,'primary next-step action precedes the community report on the dashboard');
 assert.equal((await hub.locator('#hubStats [data-mission-scope="selected"]').innerText()).includes('กำลังดู: Act 1'),true,'dashboard describes actively selected Act, not only first globally incomplete Act');
 assert.equal((await hub.locator('#hubStats [data-mission-scope="selected"]').innerText()).includes('ช่วงที่ควรตรวจต่อ'),true,'dashboard exposes next actionable quest step for current Act');
 await hub.locator('#hubStats .hubMissionRoadmap > summary').click();
 await selectRouteArea(hub,'Epilogue');
 assert.equal(await hub.locator('#hubView [data-special-scope="Epilogue"]').count(),1,'journey roadmap opens selected milestone and its matching view');
 assert.equal((await hub.locator('#hubStats [data-mission-scope="selected"]').innerText()).includes('Epilogue'),true,'summary identifies the historical area');
 assert.equal(await hub.locator('#hubStats [data-first-missing="1"]').count(),1,'earliest overall incomplete Act remains accessible as compact fallback');
 await hub.locator('#hubStats [data-first-missing="1"] button').click();
 assert.equal(await hub.locator('#hubView [data-steam-act="1"]').count(),1,'compact earliest-missing button returns to original pending Act');
 assert.equal((await hub.locator('#hubStats [data-mission-scope="selected"]').innerText()).includes('Act 1'),true,'earliest-missing action updates active area');
 await selectRouteArea(hub,'1');
 assert.equal(await hub.locator('#hubView .hubReferenceShelf').evaluate(x=>x.open),false,'Reference inventory stays collapsed while the player follows the main Act route');
 assert.equal(await hub.locator('#hubView [data-steam-act="1"]').isVisible(),true,'Current quest step is visible without expanding historical reference panels');
 await hub.locator('#hubView .hubReferenceShelf > summary').click();
 assert.equal(await hub.locator('#hubView .hubReferenceShelf').evaluate(x=>x.open),true,'Reference shelf exposes all historical panels on explicit request');
 assert.equal(await hub.locator('#hubView').isVisible(),true,'route view is visible');
 assert.equal(await hub.locator('#hubView [data-goal-act="1"] .hubActMissionItem').count(),4,'Act 1 100% checklist covers four achievement categories');
 assert.equal(await hub.locator('#hubView [data-goal-act="1"] .hubActMissionWarning').count(),1,'missable checkpoint is exposed above generic lists');
 assert.equal(await hub.locator('#hubView [data-goal-category="sidequests"]').count(),1,'Act quest checklist is one-tap accessible from 100% guide');

 assert.equal((await hub.locator('#hubView').innerText()).includes('All Ears'),true,'act route shows All Ears and other achievements');
 assert.equal(await hub.locator('#hubView [data-evidence-act="1"]').evaluate(x=>x.open),true,'current-league Fairgraves evidence is expanded by default');
 assert.equal(await hub.locator('#hubView [data-steam-act="1"]').count(),1,'Act 1 has source-backed area walkthrough');
 assert.equal(await hub.locator('#hubView .hubWalkNavigator select option').count(),9,'Act 1 has nine source-ordered player phases');
 assert.equal(await hub.evaluate(()=>window.POE_STEAM_WALK.acts[1].find(p=>p.id==='prison').stopIds.join(',')),'26,27,28,29','Act 1 live guidance conservatively protects all four pre-Brutus topics');
 assert.equal(await hub.evaluate(()=>window.POE_CRITICAL_CHECKPOINTS.acts[1].find(p=>p.id==='a1-brutus').stopRule.requiredIds.join(',')),'26,27,28,29','Historical risk STOP agrees with the current Steam cautions #28/#29');
 // A one-item step must shift keyboard focus to the next-stage action rather than
 // leaving it on a checkbox removed during the render.
 const strandMark=hub.locator('#hubView [data-phase="strand"] .hubInlineCurrentChecklist input[type="checkbox"]');
 hub.once('dialog',d=>d.accept());
 await strandMark.press('Space');
 const strandAdvance=hub.locator('#hubView [data-phase="strand"] [data-inline-advance="true"]');
 assert.equal(await strandAdvance.count(),1,'completed one-item stage offers in-place next-step action');
 assert.equal(await strandAdvance.evaluate(x=>document.activeElement===x),true,'after final inline mark keyboard focus moves to next-step action');
 const strandUndo=hub.locator('#hubView [data-phase="strand"] [data-inline-undo]');
 await strandUndo.press('Enter');
 assert.equal(await hub.locator('#hubView [data-phase="strand"] .hubInlineCurrentChecklist input[data-track-id="1"]').count(),1,'undo brings first item back without changing the saved stage');
 assert.equal(await strandMark.evaluate(x=>document.activeElement===x),true,'undo restores focus to the original checkbox');
 hub.once('dialog',d=>d.accept());
 await strandMark.press('Space');
 assert.equal(await hub.locator('#hubView [data-phase="strand"] [data-step-nav="next"]').isVisible(),false,'completed step has a single visible next action');
 await strandAdvance.press('Enter');
 assert.equal(await hub.locator('#hubView [data-phase="town"] .hubWalkFocus h2').evaluate(x=>document.activeElement===x),true,'next step moves focus to the new quest heading');
 await chooseRouteStep(hub,hub.locator('#hubView .hubWalkNavigator select'),'3');
 assert.equal(await hub.locator('#hubView [data-phase="mudflats"]').count(),1,'Mud Flats focus is selected');
 assert.equal(await hub.locator('#hubView [data-steam-act="1"] .hubWalkNavigator select').evaluate(x=>document.activeElement===x),true,'quest-stage selector retains keyboard focus after replacing route DOM');
 assert.equal((await hub.locator('#hubView [data-stop-phase="mudflats"]').innerText()).includes('ยังไม่ควร'),true,'unsafe quest transition has red stop gate');
 assert.equal(await hub.locator('#hubView [data-next-action="mudflats"]').count(),1,'Act 1 shows one next action for currently selected phase');
 assert.equal(await hub.locator('#hubView [data-next-action="mudflats"] .hubWalkActions li').count()>0,true,'detailed instructions are inside the single primary task area');
 assert.equal(await hub.locator('#hubView [data-next-action="mudflats"] .hubWalkInstructions:has(> .hubWalkActions)').evaluate(x=>x.open),false,'secondary full walkthrough is collapsed by default');
 await hub.locator('#hubView [data-next-action="mudflats"] .hubWalkInstructions:has(> .hubWalkActions) > summary').click();
 assert.equal(await hub.locator('#hubView [data-next-action="mudflats"] .hubWalkInstructions:has(> .hubWalkActions)').evaluate(x=>x.open),true,'secondary full walkthrough opens on demand');
 assert.equal(await hub.locator('#hubView [data-phase="mudflats"] > .hubWalkActions').count(),0,'no duplicate nested instruction panel outside primary task');
 const order=await hub.locator('#hubView [data-phase="mudflats"]').evaluate(node=>{
   const flow=['.hubQuestLocation','.hubStopGate','.hubCurrentTaskFacts','.hubInlineCurrentChecklist','.hubStageLinks','.hubWalkActions'].map(selector=>node.querySelector(selector));
   return flow.every((element,i)=>element&&(i===0||Boolean(flow[i-1].compareDocumentPosition(element)&Node.DOCUMENT_POSITION_FOLLOWING)));
 });
 assert.equal(order,true,'STOP follows location and precedes details, completion, navigation and optional instructions');
 assert.equal(await hub.locator('#hubView [data-next-action="mudflats"] .hubInlineCurrentChecklist input[type="checkbox"]').count(),1,'current quest task includes its own checkbox beside the instructions');
 assert.equal(await hub.locator('#hubView [data-next-action="mudflats"] .hubWalkArchive').count(),0,'historical inventory is not nested inside the live task');
 assert.equal(await hub.locator('#hubView .hubWalkArchive').evaluate(x=>x.open),false,'historical bulk checklist starts closed');
 assert.equal(await hub.locator('#hubView [data-next-action="mudflats"] .hubCurrentTaskFact').count()>0,true,'next pending dialogue includes specific action / location / timing from source-backed item guidance');
 assert.equal((await hub.locator('#hubView [data-next-action="mudflats"] .hubWalkActions').textContent()).includes('หากเข้าไปก่อน บทสนทนาอาจไม่ปรากฏอีก'),true,'Mud Flats shows the approved full Thai instruction');
 const actionCountBefore=await hub.locator('#hubStats .hubStat').first().innerText();
 const currentInline=hub.locator('#hubView [data-next-action="mudflats"] .hubInlineCurrentChecklist input[type="checkbox"]');
 assert.equal(await currentInline.isVisible(),true,'current checkbox is visible without scrolling to the archive');
 assert.equal(await hub.locator('#hubStats .hubStat').first().innerText(),actionCountBefore,'displaying next-item checkbox does not auto-complete achievement data');
 assert.equal(await currentInline.getAttribute('data-track-type'),'ears','primary checkbox tracks the canonical achievement category');
 await hub.setViewportSize({width:375,height:812});
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'inline quest flow fits a narrow phone without horizontal scrolling');
 assert.equal(await currentInline.isVisible(),true,'current quest checkbox remains visible in the route on mobile');
 assert.equal(await currentInline.evaluate(x=>{const r=x.labels[0]?.getBoundingClientRect();return Boolean(r&&r.width>=44&&r.height>=44);}),true,'mobile checkbox label is a 44px touch target');
 assert.equal(await hub.locator('#hubNav').evaluate(x=>getComputedStyle(x).position),'static','mobile navigation scrolls away from the active task');
 await hub.setViewportSize({width:1280,height:900});
 assert.equal(await hub.locator('#hubView [data-next-action="mudflats"] .hubInlineMark .hubText').count(),0,'active task does not repeat a second full checklist card');
 assert.equal(await hub.locator('#hubView [data-phase="mudflats"] .hubWalkArchive [data-walk-type="ears"]').count(),1,'historical dialogue inventory remains available without appearing beside the live task');
 const initialInlineId=await currentInline.getAttribute('data-track-id');
 await hub.locator('#hubView [data-phase="mudflats"] .hubWalkArchive > summary').click();
 assert.equal(await hub.locator('#hubView [data-phase="mudflats"] input[data-track-type="ears"][data-track-id="'+initialInlineId+'"]').count(),1,'opening bulk review does not duplicate the active checkbox');
 await hub.locator('#hubView [data-phase="mudflats"] .hubWalkArchive > summary').click();
 hub.once('dialog',d=>d.dismiss());
 await currentInline.press('Space');
 assert.equal(await currentInline.isChecked(),false,'cancelling the item confirmation does not mark the dialogue');
 assert.equal(await currentInline.getAttribute('data-track-id'),initialInlineId,'cancelling preserves the current task');
 hub.once('dialog',d=>d.accept());
 await currentInline.press('Space');
 assert.equal(await hub.locator('#hubView [data-phase="mudflats"] .hubInlineCurrentChecklist input[type="checkbox"]').getAttribute('data-track-id')!==initialInlineId,true,'checking the active item surfaces the next unfinished entry in-place');
 assert.equal(await hub.locator('#hubView [data-phase="mudflats"] .hubInlineCurrentChecklist input[type="checkbox"]').evaluate(x=>document.activeElement===x),true,'inline workflow keeps keyboard focus on the next unfinished item');
 await hub.locator('#hubView [data-phase="mudflats"] .hubWalkArchive > summary').click();
 const originalInline=hub.locator('#hubView [data-phase="mudflats"] .hubWalkArchive input[data-track-type="ears"][data-track-id="'+initialInlineId+'"]');
 assert.equal(await originalInline.isChecked(),true,'archived checklist mirrors the inline completion');
 await hub.locator('#hubView [data-phase="mudflats"] [data-inline-undo]').press('Enter');
 assert.equal(await hub.locator('#hubView [data-phase="mudflats"] .hubInlineCurrentChecklist input[type="checkbox"]').getAttribute('data-track-id'),initialInlineId,'undoing a mark restores that task in the primary workflow');
 await hub.locator('#hubView .hubQuestVisual > summary').click();
 await hub.waitForFunction(()=>{const img=document.querySelector('#hubView .hubQuestVisual img');return !!img&&img.complete&&img.naturalWidth>0;},{},{timeout:10000});
 assert.equal(await hub.locator('#hubView .hubQuestVisual img').getAttribute('alt')!==null,true,'illustrative quest journal asset has accessible alt text');
 const statBeforeCheckpoint=await hub.locator('#hubStats .hubStat').first().innerText();
 hub.once('dialog',d=>d.accept());
 await currentInline.press('Space');
 assert.equal(await originalInline.isChecked(),true,'archived dialogue shares canonical All Ears checkbox state');
 assert.notEqual(await hub.locator('#hubStats .hubStat').first().innerText(),statBeforeCheckpoint,'walking checkpoint updates character achievement count');
 await chooseRouteStep(hub,hub.locator('#hubView .hubWalkNavigator select'),'7');
 assert.equal((await hub.locator('#hubView [data-fairgraves-alert="true"]').innerText()).includes('3.29'),true,'3.29 Fairgraves issue surfaced as current-patch evidence gap');
 assert.equal((await hub.locator('#hubView [data-phase="fairgraves"] .hubStopGate').innerText()).includes('Allflame'),true,'Fairgraves Allflame quest boundary is prominent');
 for(const [index,phase,file] of [["5","prison","brutus-quest-illustration.svg"],["7","fairgraves","fairgraves-quest-illustration.svg"]]){
   await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="1"] .hubWalkNavigator select'),index);
   const visual=hub.locator('#hubView [data-visual-phase="'+phase+'"]');
   assert.equal(await visual.count(),1,'Act 1 visual belongs to its true quest phase: '+phase);
   assert.equal(await visual.evaluate(x=>x.open),false,'large image remains collapsed until requested');
   await visual.locator(':scope > summary').click();
   await hub.waitForFunction(key=>{const img=document.querySelector('[data-visual-phase="'+key+'"] img');return !!img&&img.complete&&img.naturalWidth>0;},phase,{timeout:10000});
   assert.equal((await visual.locator('img').getAttribute('src')).endsWith(file),true,'phase illustration matches correct quest: '+phase);
   assert.equal((await visual.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'phase illustration is not passed off as a real screenshot');
   assert.equal((await visual.locator('.hubVisualLinks a').first().getAttribute('target'))==='_blank',true,'full-size image opens independently');
 }
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="1"] .hubWalkNavigator select'),'0');

 await chooseRouteStep(hub,hub.locator('#hubView .hubWalkNavigator select'),'0');
 
 assert.equal(await hub.locator('#hubView details.hubRewards').count(),1,'Act rewards grouped inside same page');
 await hub.locator('#hubView details.hubRewards > summary').click();
 assert.equal(await hub.locator('#hubView details.hubRewards .hubRewardRow').count(),9,'Act 1 has nine historical quest reward categories');
 assert.equal((await hub.locator('#hubView details.hubRewards').innerText()).includes('The Marooned Mariner'),true,'passive reward quest is shown');
 assert.equal((await hub.locator('#hubView details.hubRewards').innerText()).includes('Passive Skill Point'),true,'passive reward type visible');
 assert.equal(await hub.locator('#hubView details.hubRewards input[type="checkbox"]').count(),0,'quest rewards do not count toward Achievement progress');

 assert.equal(await hub.locator('#hubView details[data-group="ears"]').evaluate(x=>x.open),false,'all-detail NPC list remains collapsed until requested');
 await hub.locator('#hubView details[data-group="ears"] > summary').click();
 assert.equal((await hub.locator('#hubView details[data-group="ears"] .hubName').first().innerText()).includes('Dying Exile'),true,'Act 1 dialogue still accessible on demand');
 assert.equal(await hub.locator('#hubView .hubWalkStageProgress progress').count(),1,'one step progress meter is visible');
 assert.equal(await hub.locator('.hubReferenceFilters select[aria-label="ตัวกรองสถานะ"]').inputValue(),'all','default filter must show both completed and incomplete rows');
 await hub.locator('#hubView details[data-group="ears"] .hubItemHelp > summary').first().click();
 assert.equal((await hub.locator('#hubView details[data-group="ears"] .hubItemHelpBody').first().innerText()).includes('The Twilight Strand'),true,'Act 1 contextual instructions include source location');
 assert.equal((await hub.locator('#hubView details[data-group="ears"] .hubItemHelpBody').first().innerText()).includes('ยังไม่รับรองครบทุกกรณีของ 3.29'),true,'Every guide discloses current patch uncertainty');
 await hub.locator('#hubView .hubActSummaryMore > summary').click();
 await hub.locator('#hubView .hubActMissionGate > summary').click();
 await hub.locator('#hubView [data-goal-category="sidequests"]').click();
 assert.equal(await hub.locator('#hubView [data-group="sidequests"]').evaluate(x=>x.open),true,'100% goal shortcut expands its specific missing category');
 assert.equal(await hub.locator('.hubReferenceFilters select[aria-label="ตัวกรองสถานะ"]').inputValue(),'todo','goal shortcut filters to uncompleted entries');
 await hub.locator('.hubReferenceFilters select[aria-label="ตัวกรองสถานะ"]').selectOption('all');
 const actSearch=hub.locator('.hubReferenceFilters input');
 await actSearch.pressSequentially('Dying Exile');
 assert.equal(await actSearch.inputValue(),'Dying Exile','typing survives Act inventory re-renders');
 assert.equal(await hub.locator('#hubView details[data-group="ears"] .hubItem').count(),1,'Act inventory search finds the exact dialogue');
 await actSearch.clear();
 await selectRouteArea(hub,'3');
 assert.equal(await hub.locator('#hubView [data-steam-act="3"]').count(),1,'Act 3 source-linked walkthrough renders');
 assert.equal(await hub.locator('#hubView [data-steam-act="3"] .hubWalkNavigator select option').count(),12,'Act 3 has twelve phase navigation steps');
 assert.equal(await hub.locator('#hubView [data-reference-act="3"] [data-group="ears"] .hubChapterCount').textContent().then(text=>Number(text.split('/').at(-1))),71,'Act 3 uses real dialogue count rather than hard-coded Act 2 total');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="3"] .hubWalkNavigator select'),'1');
 assert.equal(await hub.locator('#hubView [data-skipped-risk="3"]').count(),1,'Act 3 shows persistent skipped-STOP notice on quest-phase jump');
 assert.equal((await hub.locator('#hubView [data-skipped-risk="3"]').innerText()).includes('จุดแรก'),true,'Act 3 skip notice identifies first unresolved stage');
 await hub.locator('#hubView [data-skipped-risk="3"] button').click();
 assert.equal(await hub.locator('#hubView [data-steam-act="3"]').getAttribute('data-phase'),'sarn-entry','Act 3 skipped STOP review button returns to original stage');
 assert.equal(await hub.locator('#hubView [data-skipped-risk="3"]').count(),0,'returning to first skipped stage clears notice');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="3"] .hubWalkNavigator select'),'1');
 assert.equal((await hub.locator('#hubView [data-stop-phase="bracelet"]').innerText()).includes('Tolman'),true,'Bracelet quest stop is explicit');
 const clarissaVisual=hub.locator('#hubView [data-visual-phase="bracelet"]');
 await clarissaVisual.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const img=document.querySelector('[data-visual-phase="bracelet"] img');return !!img&&img.complete&&img.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await clarissaVisual.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Act 3 mock image labelled conceptual');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="3"] .hubWalkNavigator select'),'4');
 assert.equal((await hub.locator('#hubView [data-fairgraves-alert="true"]').innerText()).includes('3.29'),true,'Act 3 Fairgraves historical patch caution shown');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="3"] .hubWalkNavigator select'),'10');
 assert.equal(await stageItems('lore'),18,'Library phase contains 18 historical lore references including Imperial Gardens');
 await selectRouteArea(hub,'1');

 await selectRouteArea(hub,'4');
 assert.equal(await hub.locator('#hubView [data-steam-act="4"]').count(),1,'Act 4 source-led walkthrough renders');
 assert.equal(await hub.locator('#hubView [data-steam-act="4"] .hubWalkNavigator select option').count(),13,'Act 4 has 13 zone/quest-state phases');
 assert.equal(await hub.locator('#hubView [data-reference-act="4"] [data-group="ears"] .hubChapterCount').textContent().then(text=>Number(text.split('/').at(-1))),72,'Act 4 All Ears count remains 72');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="4"] .hubWalkNavigator select'),'0');
 assert.equal(await hub.locator('#hubView [data-walk-extra="waypoints"]').count(),1,'Act 4 first phase includes canonical Waypoints');
 await openDisclosure('#hubView .hubWalkArchive');
 await openDisclosure('#hubView [data-walk-extra="waypoints"]');
 assert.equal(await stageItems('waypoints'),2,'Aqueduct and Highgate Waypoints appear once');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="4"] .hubWalkNavigator select'),'2');
 assert.equal((await hub.locator('#hubView [data-stop-phase="voll-mines"]').innerText()).includes('Deshret'),true,'Kira pre-freeing STOP visible');
 assert.equal(await hub.locator('#hubView [data-phase="voll-mines"] .hubInlineCurrentChecklist input').getAttribute('data-track-id'),'220','Deshret STOP dialogue is available directly');
 const deshretVisual=hub.locator('#hubView [data-visual-phase="voll-mines"]');
 await deshretVisual.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="voll-mines"] img');return x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await deshretVisual.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Deshret artwork marked as conceptual');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="4"] .hubWalkNavigator select'),'3');
 assert.equal(await hub.locator('#hubView [data-skipped-risk="4"]').count(),1,'Act 4 warns after jumping past unchecked Deshret STOP');
 assert.equal((await hub.locator('#hubView [data-skipped-risk="4"]').innerText()).includes('Deshret'),true,'Act 4 skipped-risk notice describes quest boundary');
 await openDisclosure('#hubView .hubWalkArchive');
 await openDisclosure('#hubView [data-walk-extra="sidequests"]');
 assert.equal(await stageItems('sidequests'),1,'Act 4 sidequest uses original No Loose Ends record');
 assert.equal((await hub.locator('#hubView [data-walk-extra="sidequests"] .hubItem').innerText()).includes('An Indomitable Spirit'),true,'Act 4 sidequest correctly named');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="4"] .hubWalkNavigator select'),'10');
 assert.equal((await hub.locator('#hubView [data-stop-phase="harvest-before"]').innerText()).includes('Piety'),true,'Pre-organ Piety STOP shown');
 const organVisual=hub.locator('#hubView [data-visual-phase="harvest-before"]');
 await organVisual.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="harvest-before"] img');return x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await organVisual.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Organ turn-in art marked as conceptual');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="4"] .hubWalkNavigator select'),'11');
 assert.equal((await hub.locator('#hubView [data-stop-phase="harvest-after"]').innerText()).includes('Dialla'),true,'Post-organ Dialla STOP is separate');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),4,'Original Act 4 critical checkpoints preserved');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('#hubView [data-stop-phase="harvest-after"]').innerText()).includes('AFTER handing in all organs but BEFORE killing Malachai'),true,'English Act 4 Piety/Dialla timing is fully authored');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="4"] .hubWalkNavigator select'),'5');
 assert.equal((await hub.locator('#hubView [data-stop-phase="daresso-after"]').innerText()).includes('Entering Kaom\'s Dream alone is not the sourced deadline'),true,'Act 4 Daresso STOP deadline matches Wiki #231–232, not an invented Kaom deadline');
 assert.equal((await hub.locator('#hubView [data-steam-act="4"] .hubWalkActions').textContent()).includes('BEFORE entering The Belly of the Beast'),true,'English Act 4 guidance follows exact current source condition');
 await selectSetting('hubDescriptionLanguage','th');


 // Act 5: 66 canonical items, source-bound decisions, images and persisted independent bilingual preferences.
 assert.equal(await hub.locator('#hubDescriptionLanguage').inputValue(),'th','Thai guidance is the initial default');
 assert.equal(await hub.locator('#hubGameNames').inputValue(),'en','canonical English in-game names are the initial default');
 await selectRouteArea(hub,'5');
 assert.equal(await hub.locator('#hubStats [data-current-risk="fairgraves-329"]').evaluate(x=>x.open),false,'Act 5 shows compact Fairgraves issue without displacing current Act');
 await hub.locator('#hubStats [data-current-risk="fairgraves-329"] > summary').click();
 assert.equal(await hub.locator('#hubStats [data-current-risk="fairgraves-329"]').evaluate(x=>x.open),true,'player can expand external evidence explicitly even outside Act 1');
 assert.equal(await hub.locator('#hubStats [data-current-risk="fairgraves-329"] a').count(),3,'all three reports remain accessible after disclosure toggle');
 assert.equal((await hub.locator('#hubStats [data-mission-scope="selected"]').innerText()).includes('Act 5'),true,'Act strip updates active progress without changing collection marks');
 assert.equal(await hub.locator('#hubStats [data-first-missing="1"]').count(),1,'earliest-missing fallback persists while browsing Act 5');
 assert.equal(await hub.locator('#hubStats [data-mission-scope="selected"] button').count(),1,'active Act has a single primary jump action');
 await hub.locator('#hubStats [data-mission-scope="selected"] button').click();
 assert.equal(await hub.locator('#hubView [data-phase="slave-pens"]').count(),1,'active Act CTA navigates to the first unmarked quest phase');
 assert.equal(await hub.locator('#hubView [data-steam-act="5"]').count(),1,'Act 5 route is integrated');
 assert.equal(await hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select option').count(),12,'Act 5 has twelve source-aligned phases');
 assert.equal(await hub.locator('#hubView [data-reference-act="5"] [data-group="ears"] .hubChapterCount').textContent().then(text=>Number(text.split('/').at(-1))),44,'Act 5 has 44 canonical dialogue IDs');
 assert.equal(await hub.locator('#hubView [data-phase-progress="slave-pens"] progress').count(),1,'Act 5 current phase displays all-category progress');
 assert.equal(await stageItems('waypoints'),1,'The Slave Pens Waypoint is included');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select'),'2');
 assert.equal((await hub.locator('#hubView [data-stop-phase="casticus-return"]').innerText()).includes('Utula'),true,'Utula Casticus checkpoint STOP visible');
 assert.equal((await hub.locator('#hubView [data-stop-phase="casticus-return"]').innerText()).includes('ก่อนฆ่า Avarius'),true,'Act 5 uses the source-reviewed Utula #275 deadline');
 await hub.locator('#hubView [data-source-note="casticus-return"] > summary').click();
 assert.equal((await hub.locator('#hubView [data-source-note="casticus-return"]').innerText()).includes('PoE Wiki'),true,'Act 5 explains difference between legacy and Wiki deadline');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('Miasmeter'),true,'Act 5 source item names appear in the quest phase');
 assert.equal(await stageItems('sidequests'),1,'In Service to Science side quest appears in phase');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select'),'3');
 assert.equal(await stageItems('waypoints'),2,'Both Oriath Square and The Templar Courts Waypoints appear before Avarius');
 assert.equal(await hub.locator('#hubView [data-stop-phase="oriath-courts"]').getAttribute('data-stop-state'),'hold','Act 5 STOP remains active while either missable Waypoint is unmarked');
 const preAvariusWarning=await hub.locator('#hubView [data-stop-phase="oriath-courts"]').innerText();
 assert.equal(preAvariusWarning.includes('Oriath Square')&&preAvariusWarning.includes('The Templar Courts'),true,'Waypoint STOP identifies both locations before Avarius');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select'),'4','dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="5"]').getAttribute('data-phase'),'oriath-courts','forward dropdown cannot silently skip missable Act 5 Waypoints');
 await hub.locator('#hubView .hubStageLinks [data-step-nav="next"]').click();
 await resolveStopModal(hub,'dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="5"]').getAttribute('data-phase'),'oriath-courts','next step asks before bypassing the two unchecked Waypoints');
 await hub.locator('#hubView [data-source-note="oriath-courts"] > summary').click();
 assert.equal((await hub.locator('#hubView [data-source-note="oriath-courts"]').innerText()).includes('PoE Wiki'),true,'Act 5 missable Waypoint STOP carries a historical source explanation');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select'),'4','accept',false);
 assert.equal(await stageItems('lore'),9,'Nine Chamber of Innocence lore entries are grouped');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select'),'5');
 assert.equal((await hub.locator('#hubView [data-stop-phase="innocence-sin"]').innerText()).includes('Sin'),true,'Sin before chamber exit is prominent');
 const beforeBlocked=await hub.locator('#hubView [data-steam-act="5"]').getAttribute('data-phase');
 await hub.locator('#hubView .hubStageLinks [data-step-nav="next"]').click();
 await resolveStopModal(hub,'dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="5"]').getAttribute('data-phase'),beforeBlocked,'Unchecked STOP Next asks confirmation and respects cancel');
 const sinArt=hub.locator('#hubView [data-visual-phase="innocence-sin"]');
 await sinArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="innocence-sin"] img');return x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await sinArt.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Sin image identified as concept');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select'),'9');
 assert.equal(await hub.locator('#hubView .hubQuestItem').count(),3,'Kitava Torments has three separate key items');
 assert.equal(await stageItems('lore'),3,'Reliquary lore appears exactly three times');
 assert.equal(await stageItems('sidequests'),1,'Kitava Torments quest completion linked to original ID');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select'),'10');
 assert.equal((await hub.locator('#hubView [data-stop-phase="ossuary-sin"]').innerText()).includes('Sign of Purity'),true,'Ossuary Sin stop uses correct quest item');
 const ossuaryArt=hub.locator('#hubView [data-visual-phase="ossuary-sin"]');
 await ossuaryArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="ossuary-sin"] img');return x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await ossuaryArt.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Ossuary image marked conceptual');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes('The Ossuary'),true,'English route guidance covers actual quest steps');
 assert.equal((await hub.locator('#hubView [data-stop-phase="ossuary-sin"]').innerText()).includes('Do not leave'),true,'English STOP retains source-specific condition');
 await selectSetting('hubGameNames','both');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('Sign of Purity'),true,'English source term retained in both-name mode');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('สัญลักษณ์'),true,'Thai editorial translation appears in both-name mode');
 assert.equal(await hub.locator('#hubView [data-steam-act="5"]').getAttribute('data-phase'),'ossuary-sin','Language switches preserve current stage');
 assert.equal(await hub.locator('#hubDescriptionLanguage').inputValue(),'en','English description setting retained after name selection');
 await hub.reload();
 await hub.locator('#hubView .hubReferenceShelf > summary').click();
 assert.equal(await hub.locator('#hubDescriptionLanguage').inputValue(),'en','Guidance language persists after reload');
 assert.equal(await hub.locator('#hubGameNames').inputValue(),'both','Game-name mode persists independently after reload');
 await selectSetting('hubGameNames','th');
 await selectRouteArea(hub,'5');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="5"] .hubWalkNavigator select'),'10');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('สัญลักษณ์'),true,'Thai name-only mode displays editorial term');
 assert.equal(await hub.locator('#hubView .hubQuestItem').getAttribute('title'),'Sign of Purity','Thai-only display keeps original English title');
 await selectSetting('hubGameNames','en');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('Sign of Purity'),true,'Canonical English mode is recoverable');
 await selectSetting('hubDescriptionLanguage','th');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),3,'Act 5 old critical checkpoint groups preserved');

 // Act 6: original 44 dialogue, 6 lore, 10 Waypoint, 4 side quest records in 15 bilingual stages.
 await selectRouteArea(hub,'6');
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').count(),1,'Act 6 quest journey renders');
 assert.equal(await hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select option').count(),16,'Act 6 has 16 quest-state stages including pre- and post-Beacon');
 assert.equal(await hub.locator('#hubView [data-reference-act="6"] [data-group="ears"] .hubChapterCount').textContent().then(text=>Number(text.split('/').at(-1))),44,'Act 6 source route has 44 dialogues');
 assert.equal(await hub.locator('#hubView [data-act-summary="6"]').evaluate(x=>x.open),false,'Secondary achievement overview starts collapsed');
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').evaluate(x=>!!(x.compareDocumentPosition(document.querySelector('[data-act-summary="6"]'))&Node.DOCUMENT_POSITION_FOLLOWING)),true,'Current quest step is ordered before detailed overview');
 assert.equal(await hub.locator('#hubView [data-jump-type="ears"]').count(),1,'Optional archive retains task-specific jumps');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'1');
 assert.equal(await stageItems('lore'),2,'Early Act 6 source-backed lore');
 assert.equal(await stageItems('sidequests'),2,'Fallen from Grace and Bestel Epic optional quests');
 await openDisclosure('#hubView .hubWalkArchive');
 await hub.locator('#hubView [data-jump-type="lore"]').click();
 assert.equal(await hub.locator('#hubView [data-walk-type="lore"]').evaluate(x=>x.open),true,'Jump to Lore opens its section');
 const act6Lore=hub.locator('#hubView [data-walk-type="lore"] input[type="checkbox"]').first();
 if(await act6Lore.isChecked())await act6Lore.uncheck();
 await act6Lore.check();
 assert.equal(await hub.locator('#hubView [data-walk-type="lore"]').evaluate(x=>x.open),true,'Expanded Lore remains open after checking an item');
 if(!await hub.locator('#hubView .hubWalkArchive').evaluate(x=>x.open)) await hub.locator('#hubView .hubWalkArchive > summary').click();
 await hub.locator('#hubView [data-jump-type="sidequests"]').click();
 assert.equal(await hub.locator('#hubView [data-walk-type="sidequests"]').evaluate(x=>x.open),true,'Side quest jump expands correct section');
 const act6Character=await hub.locator('#character').inputValue();

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'3');
 assert.equal((await hub.locator('#hubView [data-stop-phase="eye-before"]').innerText()).includes('Eye of Conquest'),true,'Before using the Eye: STOP visible');
 const phaseBefore=await hub.locator('#hubView [data-steam-act="6"]').getAttribute('data-phase');
 await hub.locator('#hubView .hubStageLinks [data-step-nav="next"]').click();
 await resolveStopModal(hub,'dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').getAttribute('data-phase'),phaseBefore,'Next cannot silently skip unchecked STOP');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'4');
 assert.equal((await hub.locator('#hubView [data-stop-phase="eye-after"]').innerText()).includes('The Karui Fortress'),true,'After-using Eye before-entering Fortress is a separate STOP');
 const karuiImage=hub.locator('#hubView [data-visual-phase="eye-after"]');
 await karuiImage.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="eye-after"] img');return !!x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await karuiImage.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Eye quest diagram is not represented as a real screenshot');
 await selectSetting('hubGameNames','both');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('Eye of Conquest'),true,'English item name persists alongside Thai translation');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('ดวงตา'),true,'Thai Eye term appears in bilingual name mode');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes('Return to Tarkleigh'),true,'English Act 6 guidance is phase-specific');
 assert.equal((await hub.locator('#hubView [data-stop-phase="eye-after"]').innerText()).includes('STOP:'),true,'English critical warning is explicit');
 await selectSetting('hubGameNames','th');
 assert.equal(await hub.locator('#hubView .hubQuestItem').getAttribute('title'),'Eye of Conquest','Thai-only display preserves original English source term');
 assert.equal(await hub.locator('#character').inputValue(),act6Character,'Language change preserves selected character');
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').getAttribute('data-phase'),'eye-after','Language change preserves Act 6 phase');
 await selectSetting('hubGameNames','en');
 await selectSetting('hubDescriptionLanguage','th');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'8');
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').getAttribute('data-phase'),'nessa-ships','Nessa warning is immediately after Prisoners Gate rather than after Western Forest');
 assert.equal(await stageItems('waypoints'),0,'early Nessa dialogue cannot incorrectly request Southern Forest Waypoint');
 assert.equal((await hub.locator('#hubView [data-stop-phase="nessa-ships"]').innerText()).includes('Bestel'),true,'Act 6 ship graveyard route warns for Bestel as well as Tarkleigh');
 assert.equal((await hub.locator('#hubView [data-stop-phase="nessa-ships"]').innerText()).includes('Western Forest'),true,'Act 6 legacy #332 earlier boundary is not omitted');
 assert.equal((await hub.locator('#hubView [data-stop-phase="nessa-ships"]').innerText()).includes('Cavern of Anger'),true,'Act 6 Wiki #333 later boundary remains explicit');
 await hub.locator('#hubView [data-source-note="nessa-ships"] > summary').click();
 assert.equal((await hub.locator('#hubView [data-source-note="nessa-ships"]').innerText()).includes('PoE Wiki'),true,'Act 6 #332 source-level difference is visible');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'9','dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').getAttribute('data-phase'),'nessa-ships','unchecked Nessa dialogues prevent silent preview into Western Forest');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'11','accept',false);
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').getAttribute('data-phase'),'cavern-sin','the post-Western Forest journey follows the Nessa guard');
 assert.equal(await stageItems('waypoints'),1,'The Southern Forest Waypoint #57 moved to the correct later part of Act 6');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'12');
 assert.equal((await hub.locator('#hubView [data-stop-phase="beacon-flag"]').innerText()).includes('ก่อนเข้า The Beacon'),true,'Act 6 warns before entering the Beacon per legacy #336');
 assert.equal(await stageItems('waypoints'),0,'pre-Beacon Black Flag checkpoint does not yet include Beacon Waypoint');
 assert.equal(await stageItems('lore'),0,'pre-Beacon Black Flag checkpoint does not falsely mark Beacon lore');
 assert.equal(await stageItems('ears'),1,'the only pre-Beacon dialogue is Lilly Black Flag #336');
 await hub.locator('#hubView [data-source-note="beacon-flag"] > summary').click();
 assert.equal((await hub.locator('#hubView [data-source-note="beacon-flag"]').innerText()).includes('PoE Wiki'),true,'Act 6 distinguishes burning-flag Wiki timing');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'13','dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').getAttribute('data-phase'),'beacon-flag','unchecked Lilly Black Flag cannot be silently skipped before entering Beacon');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('#hubView [data-stop-phase="beacon-flag"]').innerText()).includes('Before entering The Beacon'),true,'English Act 6 includes earliest legacy precaution');
 await selectSetting('hubDescriptionLanguage','th');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'13','accept',false);
 assert.equal(await hub.locator('#hubView [data-steam-act="6"]').getAttribute('data-phase'),'beacon-entered','post-Beacon step is separate from pre-entry Lilly dialogue');
 assert.equal(await stageItems('waypoints'),1,'Beacon Waypoint #58 is checked only after entering Beacon');
 assert.equal(await stageItems('lore'),2,'both Beacon lore entries remain present after entering');
 assert.equal(await stageItems('ears'),1,'Lilly Brine King #337 is after first entering Beacon');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes('Lioneye'),true,'collapsed post-Beacon instructions still explicitly send player to Lilly in town');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="6"] .hubWalkNavigator select'),'14');
 assert.equal((await hub.locator('#hubView [data-stop-phase="reef-weylam"]').innerText()).includes('Weylam Roth'),true,'Reef pre-Tsoagoth STOP names Weylam');
 assert.equal((await hub.locator('#hubView [data-stop-phase="reef-weylam"]').innerText()).includes('2 บทสนทนา'),true,'Weylam requires two distinct dialogue entries');
 const reefImage=hub.locator('#hubView [data-visual-phase="reef-weylam"]');
 await reefImage.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="reef-weylam"] img');return !!x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await reefImage.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Reef quest diagram marked as conceptual');
 await openDisclosure('#hubView .hubWalkArchive');
 await openDisclosure('#hubView [data-walk-type="lore"]');
 assert.equal((await hub.locator('#hubView [data-walk-type="lore"]').innerText()).includes('Shrine to the Brine King'),true,'Reef lore linked in correct phase');
 assert.equal(await stageItems('waypoints'),1,'Reef Waypoint linked in correct phase');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),6,'Act 6 historical risk panel still accessible');
 await hub.setViewportSize({width:375,height:812});
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'Act 6 does not overflow narrow mobile viewport');
 await hub.setViewportSize({width:1280,height:900});
 // Act 7 covers four original achievement sets and protects quest-state navigation.
 await selectRouteArea(hub,'7');
 assert.equal(await hub.locator('#hubView [data-steam-act="7"]').count(),1,'Act 7 source-led player route renders');
 assert.equal(await hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select option').count(),19,'Act 7 has 19 quest-state stages');
 assert.equal(await hub.locator('#hubView [data-reference-act="7"] [data-group="ears"] .hubChapterCount').textContent().then(text=>Number(text.split('/').at(-1))),45,'Act 7 uses 45 canonical dialogue IDs');
 assert.equal(await hub.locator('#hubView [data-jump-incomplete="true"]').isDisabled(),true,'First incomplete step is the default selection');
 assert.equal(await hub.locator('#hubView [data-act-summary="7"]').evaluate(e=>e.open),false,'Act-wide overview starts collapsed');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select'),'3');
 assert.equal(await stageItems('sidequests'),1,'The Silver Locket sidequest correctly linked');
 assert.equal(await stageItems('waypoints'),2,'Two Broken Bridge / Crypt route Waypoints linked');
 assert.equal(await hub.locator('#hubView [data-phase="broken-bridge-crypt"] .hubQuestItem').count(),2,'Silver Locket and Maligaro Map displayed in context');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select'),'5');
 assert.equal((await hub.locator('#hubView [data-stop-phase="maligaro-after"]').innerText()).includes('Sin: Maligaro'),true,'Maligaro after-boss Sin warning is explicit');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select'),'7','dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="7"]').getAttribute('data-phase'),'maligaro-after','Unmarked STOP prevents accidental jump in phase dropdown');
 assert.equal(await hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select').inputValue(),'5','Canceled skip restores previous dropdown option');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select'),'7','accept',false);
 assert.equal((await hub.locator('#hubView [data-stop-phase="den-before"]').innerText()).includes('Helena'),true,'Helena: The Den before-entry STOP is visible');
 assert.equal((await hub.locator('#hubView [data-stop-phase="den-before"]').innerText()).includes('ก่อนเดินต่อสู่ The Den'),true,'Act 7 Helena warning uses the reviewed boundary');
 const denSources=hub.locator('#hubView [data-source-note="den-before"]');
 await denSources.locator(':scope > summary').click();
 assert.equal((await denSources.innerText()).includes('Fellshrine'),true,'Legacy Den timing conflict is disclosed');
 await hub.locator('#hubView [data-jump-incomplete="true"]').click();
 assert.equal(await hub.locator('#hubView [data-steam-act="7"]').getAttribute('data-phase'),'bridge-sin-weylam','First incomplete button returns to earliest pending dialogue');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select'),'11','accept',false);
 assert.equal((await hub.locator('#hubView [data-stop-phase="gruthkul-before"]').innerText()).includes('Eramir'),true,'Pre-Gruthkul Eramir warning attached to correct stage');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select'),'13','accept',false);
 assert.equal((await hub.locator('#hubView [data-stop-phase="fireflies-return"]').innerText()).includes('Fireflies'),true,'After seven Fireflies Yeena timing warning visible');
 assert.equal((await hub.locator('#hubView [data-stop-phase="fireflies-return"]').innerText()).includes('ก่อนเข้า The Causeway'),true,'Act 7 Yeena #382 uses earlier legacy boundary');
 assert.equal(await hub.locator('#hubView [data-source-note="fireflies-return"]').count(),1,'Old Causeway / Wiki Vaal City source disagreement accessible');
 const fireVisual=hub.locator('#hubView [data-visual-phase="fireflies-return"]');
 await fireVisual.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="fireflies-return"] img');return !!x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await fireVisual.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Fireflies picture is not claimed to be a real screenshot');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select'),'14','accept',false);
 assert.equal(await hub.locator('#hubView [data-phase="causeway-kishara"] .hubWalkCategory').count(),0,'Lore/Waypoint stage does not render empty NPC list');
 assert.equal(await hub.locator('#hubView [data-jump-type="ears"]').count(),0,'Empty NPC group does not create fake navigation choice');
 assert.equal(await stageItems('lore'),1,'Causeway lore follows the current zone');
 assert.equal(await stageItems('sidequests'),1,'Kishara Star sidequest linked to Causeway');
 const act7Character=await hub.locator('#character').inputValue();
 await selectSetting('hubGameNames','both');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes("Kishara's Star"),true,'English proper name remains present in bilingual names');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('คิชารา'),true,'Act7 Thai name displayed in bilingual mode');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes("Kishara's Star"),true,'Concrete English Act7 guidance available');
 await selectSetting('hubGameNames','th');
 assert.equal(await hub.locator('#hubView .hubQuestItem').getAttribute('title'),"Kishara's Star",'Canonical English item title preserved in Thai-only display');
 assert.equal(await hub.locator('#character').inputValue(),act7Character,'Switching languages keeps selected character');
 assert.equal(await hub.locator('#hubView [data-steam-act="7"]').getAttribute('data-phase'),'causeway-kishara','Switching languages preserves selected phase');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="7"] .hubWalkNavigator select'),'17');
 assert.equal((await hub.locator('#hubView [data-stop-phase="temple-arakaali-after"]').innerText()).includes('before leaving'),true,'English post-Arakaali Yeena STOP preserves exact location');
 const arakaaliVisual=hub.locator('#hubView [data-visual-phase="temple-arakaali-after"]');
 await arakaaliVisual.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="temple-arakaali-after"] img');return !!x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await arakaaliVisual.locator('.hubVisualCheck').innerText()).includes('INSIDE Temple of Decay'),true,'English visual follow-up identifies exact dialogue location');
 await selectSetting('hubGameNames','en');
 await selectSetting('hubDescriptionLanguage','th');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),5,'Act7 old five warning groups remain accessible');
 await hub.setViewportSize({width:375,height:812});
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'Act7 walkthrough and buttons fit mobile 375px without overflow');
 await hub.setViewportSize({width:1280,height:900});


 // Act 8: 30 All Ears + 1 lore + 10 Waypoints + 4 side quests in sixteen bilingual stages.
 await selectRouteArea(hub,'8');
 assert.equal(await hub.locator('#hubView [data-steam-act="8"]').count(),1,'Act 8 source-led guide is integrated');
 assert.equal(await hub.locator('#hubView [data-steam-act="8"] .hubWalkNavigator select option').count(),16,'Act 8 route offers sixteen quest stages');
 assert.equal(await hub.locator('#hubView [data-reference-act="8"] [data-group="ears"] .hubChapterCount').textContent().then(text=>Number(text.split('/').at(-1))),30,'Act 8 includes 30 original All Ears dialogues');
 assert.equal(await hub.locator('#hubView [data-act-summary="8"]').evaluate(x=>x.open),false,'Act 8 main quest is prioritized above secondary checklist');
 assert.equal(await hub.locator('#hubView [data-jump-incomplete="true"]').isDisabled(),true,'At first incomplete Act 8 phase, recovery button is disabled');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="8"] .hubWalkNavigator select'),'2');
 assert.equal((await hub.locator('#hubView [data-stop-phase="doedre-cesspool"]').innerText()).includes('Sin: Doedre'),true,'Sin post-Doedre caution appears after the boss');
 assert.equal((await hub.locator('#hubView [data-stop-phase="doedre-cesspool"]').innerText()).includes('ข้อมูลเก่า'),true,'Act 8 exit warning remains historical, not a verified 3.29 miss');
 assert.equal((await hub.locator('#hubView [data-stop-phase="doedre-cesspool"]').innerText()).includes('3.30'),false,'Act 8 current guidance no longer prioritizes unreleased patch');
 assert.equal(await stageItems('waypoints'),1,'Shared Toxic Conduits/Cesspool waypoint uses one canonical tracker entry');
 if(!await hub.locator('#hubView .hubWalkArchive').evaluate(x=>x.open)) await hub.locator('#hubView .hubWalkArchive > summary').click();
 await openDisclosure('#hubView [data-walk-type="waypoints"]');
 assert.equal(await hub.locator('#hubView [data-walk-type="waypoints"]').evaluate(x=>x.open),true,'Act 8 Waypoint shortcut opens correct checklist');
 assert.equal(await hub.locator('#hubView [data-source-note="doedre-cesspool"]').count(),1,'Doedre Cesspool historical caveat is visible as source disagreement');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="8"] .hubWalkNavigator select'),'4','dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="8"]').getAttribute('data-phase'),'doedre-cesspool','Act 8 dropdown cannot silently bypass an unchecked Doedre STOP');
 assert.equal(await hub.locator('#hubView [data-steam-act="8"] .hubWalkNavigator select').inputValue(),'2','Declining STOP bypass restores selected phase');
 const doedreArt=hub.locator('#hubView [data-visual-phase="doedre-cesspool"]');
 await doedreArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const image=document.querySelector('[data-visual-phase="doedre-cesspool"] img');return !!image&&image.complete&&image.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await doedreArt.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Doedre quest visual explicitly marked as concept');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="8"] .hubWalkNavigator select'),'4','accept',false);
 assert.equal((await hub.locator('#hubView [data-stop-phase="quay-love-pre"]').innerText()).includes('Hargan'),true,'Love is Dead Hargan before completion is separate stage');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('Ankh of Eternity'),true,'Ankh item is contextual in pre-completion step');
 const act8Character=await hub.locator('#character').inputValue();
 await selectSetting('hubGameNames','both');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('Ankh of Eternity'),true,'Game canonical English item name remains in bilingual mode');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('อังก์'),true,'Editorial Thai name is available independently');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes('Hargan'),true,'Act 8 precise English instructions display in English guidance mode');
 assert.equal((await hub.locator('#hubStats [data-mission-scope="selected"]').innerText()).includes('Viewing: Act 8'),true,'global active-area summary follows English guidance language');
 assert.equal((await hub.locator('#hubView [data-next-action="quay-love-pre"] .hubWalkInstructions:has(> .hubWalkActions) > summary').innerText()).includes('All instructions'),true,'collapsed full-instructions label is translated with guidance language');
 assert.equal((await hub.locator('#hubView [data-next-action="quay-love-pre"] .hubPrimaryTaskFact').innerText()).includes('Do this'),true,'English exact-item help explains the actionable step');
 assert.equal(await hub.getByRole('checkbox',{name:/Mark only after completing in game.*Hargan/}).count(),1,'English route retains the labelled manual checkbox');
 assert.equal((await hub.locator('#hubView [data-stop-phase="quay-love-pre"]').innerText()).includes('STOP:'),true,'English pre-completion STOP remains visible');
 await selectSetting('hubGameNames','th');
 assert.equal(await hub.locator('#hubView .hubQuestItem').getAttribute('title'),'Ankh of Eternity','Thai-only proper name retains canonical English on hover');
 assert.equal(await hub.locator('#character').inputValue(),act8Character,'Language mode does not mutate selected character');
 assert.equal(await hub.locator('#hubView [data-steam-act="8"]').getAttribute('data-phase'),'quay-love-pre','Language mode does not mutate quest phase');
 await selectSetting('hubGameNames','en');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="8"] .hubWalkNavigator select'),'5','accept',false);
 assert.equal((await hub.locator('#hubView [data-stop-phase="quay-tolman-after"]').innerText()).includes('Clarissa'),true,'Post-Tolman Clarissa warning includes original NPC');
 assert.equal((await hub.locator('#hubView [data-stop-phase="quay-tolman-after"]').innerText()).includes('The Quay'),true,'Post-Tolman warning names exact area before exit');
 const tolmanArt=hub.locator('#hubView [data-visual-phase="quay-tolman-after"]');
 await tolmanArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const image=document.querySelector('[data-visual-phase="quay-tolman-after"] img');return !!image&&image.complete&&image.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await tolmanArt.locator('.hubVisualCheck').innerText()).includes('BEFORE leaving The Quay'),false,'Exact English visual text may use lowercase but must not be generic');
 assert.equal((await tolmanArt.locator('.hubVisualCheck').innerText()).includes('before leaving The Quay'),true,'English visual action check explains Clarissa timing');
 await selectSetting('hubDescriptionLanguage','th');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="8"] .hubWalkNavigator select'),'7','accept',false);
 assert.equal(await hub.locator('#hubView [data-phase="grain-gate"] .hubWalkCategory').count(),0,'Grain Gate lore/sidequest-only step does not show an empty NPC list');
 assert.equal(await stageItems('lore'),1,'Act 8 lone Official Orders lore is in the Grain Gate');
 assert.equal(await stageItems('sidequests'),1,'Act 8 Gemling Legion quest is linked to the Grain Gate');
 assert.equal(await hub.locator('#hubView [data-jump-type="ears"]').count(),0,'No NPC quick jump for a phase without dialogue');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="8"] .hubWalkNavigator select'),'11');
 assert.equal((await hub.locator('#hubView [data-stop-phase="yugul-before"]').innerText()).includes('Sin'),true,'Sin before Yugul warning is present');
 assert.equal((await hub.locator('#hubView [data-stop-phase="yugul-before"]').innerText()).includes('Hargan'),true,'Hargan before Yugul warning is present');
 const yugulArt=hub.locator('#hubView [data-visual-phase="yugul-before"]');
 await yugulArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const image=document.querySelector('[data-visual-phase="yugul-before"] img');return !!image&&image.complete&&image.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await yugulArt.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Yugul explanatory image disclaims source origin');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),2,'Original Act 8 Love/Yugul checkpoint groups preserved');
 await hub.setViewportSize({width:375,height:812});
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'Act 8 route does not cause horizontal mobile overflow');
 await hub.setViewportSize({width:1280,height:900});


 // Act 9: 36 canonical dialogue + 6 Waypoints + 4 side quests, quest-state STOPs and per-character ruler choice.
 await selectRouteArea(hub,'9');
 assert.equal(await hub.locator('#hubView [data-steam-act="9"]').count(),1,'Act 9 source-led player route renders');
 assert.equal(await hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select option').count(),11,'Act 9 exposes eleven quest stages');
 assert.equal(await hub.locator('#hubView [data-reference-act="9"] [data-group="ears"] .hubChapterCount').textContent().then(text=>Number(text.split('/').at(-1))),36,'Act 9 retains exactly 36 historical All Ears dialogues');
 assert.equal(await hub.locator('#hubView [data-act-summary="9"]').evaluate(x=>x.open),false,'Act 9 detailed overview secondary to route');
 assert.equal(await stageItems('waypoints'),2,'Blood Aqueduct and Highgate Waypoints mapped');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'1');
 assert.equal((await hub.locator('#hubView [data-stop-phase="desert-storm-blade"]').innerText()).includes('General Adus'),true,'General Adus pre-Foothills dialogue is a STOP');
 const atAct9Stop=await hub.locator('#hubView [data-steam-act="9"]').getAttribute('data-phase');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'6','dismiss',true);
 assert.equal(await hub.locator('#hubView [data-steam-act="9"]').getAttribute('data-phase'),atAct9Stop,'Act 9 dropdown warns on unresolved STOPs');
 assert.equal(await hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select').inputValue(),'1','Cancelled Act9 jump restores original selector');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'6','accept',false);
 const rulers=hub.locator('#hubView .hubBranchChoice');
 assert.equal(await rulers.count(),1,'Highgate irreversible branch has its own explicit choice control');
 assert.equal(await rulers.locator('select').inputValue(),'undecided','No ruler inferred without player input');
 assert.equal((await hub.locator('#hubView [data-phase="ruler-irasha-choice"]').innerText()).includes('Irasha'),true,'Irasha branch mapped to historic stable IDs');
 assert.equal((await hub.locator('#hubView .hubBranchChoice').innerText()).includes('บันทึกการเลือกที่ทำไปแล้วในเกม'),true,'Ruler choice field is explicitly a record of the actual game decision');
 assert.equal(await stageItems('ears'),4,'Both post-Feather branch dialogs plus Irasha follow-ups remain inspectable');
 await rulers.locator('select').selectOption('Tasuni');
 assert.equal(await rulers.locator('select').evaluate(x=>document.activeElement===x),true,'Tasuni record retains focus after rendering branch-specific guidance');
 assert.equal(await hub.locator('#hubView [data-ruler-branch="Tasuni"]').count(),1,'Tasuni choice is preserved as a distinct state');
 const irashaEntry=hub.locator('#hubView [data-track-type="ears"][data-track-id="443"]').first();
 await irashaEntry.evaluate(node=>{for(let parent=node.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;});
 if(!await irashaEntry.isChecked()){
  hub.once('dialog',d=>d.accept());
  await irashaEntry.click();
  assert.equal(await irashaEntry.isChecked(),false,'Tasuni choice cannot mark an Irasha-branch entry as a substitute');
 }
 assert.equal((await hub.locator('#hubView .hubBranchChoice').innerText()).includes('100%'),true,'Tasuni branch warns against asserting 100% from unsupported IDs');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'7');
 assert.equal(await hub.locator('#hubView [data-ruler-integrity="Tasuni"]').count(),1,'Tasuni mismatch warning persists beyond the choice phase');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'6');
 await hub.locator('#hubView .hubBranchChoice select').selectOption('Irasha');
 assert.equal(await hub.locator('#hubView .hubBranchChoice select').evaluate(x=>document.activeElement===x),true,'Irasha record retains keyboard focus after rerender');
 assert.equal(await hub.locator('#hubView [data-ruler-branch="Irasha"]').count(),1,'Irasha choice matches existing local ID branch');
 const act9Character=await hub.locator('#character').inputValue();
 const otherCharacter=await hub.locator('#character option').first().getAttribute('value')===act9Character
 ? await hub.locator('#character option').nth(1).getAttribute('value')
 : await hub.locator('#character option').first().getAttribute('value');
 await hub.locator('#character').selectOption(otherCharacter);
 await selectRouteArea(hub,'9');
 await chooseRouteStep(hub,hub.locator('.hubWalkNavigator select'),'6','accept',false);
 assert.equal(await hub.locator('#hubView .hubBranchChoice select').inputValue(),'undecided','Second character has independent ruler choice');
 await hub.locator('#character').selectOption(act9Character);
 assert.equal(await hub.locator('#hubView .hubBranchChoice select').inputValue(),'Irasha','Original character retains its selected ruler');
 const featherArt=hub.locator('#hubView [data-visual-phase="garukhan-post"]');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'5');
 await featherArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const a=document.querySelector('[data-visual-phase="garukhan-post"] img');return !!a&&a.complete&&a.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await featherArt.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Feather decision diagram is clearly conceptual');
 await selectSetting('hubGameNames','both');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('Sekhema Feather'),true,'Act9 canonical Feather name retained');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('เซเคห์มา'),true,'Act9 editorial Thai item name visible');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('#hubView [data-stop-phase="garukhan-post"]').innerText()).includes('STOP:'),true,'Act9 English STOP text visible');
 await selectSetting('hubGameNames','en');
 await selectSetting('hubDescriptionLanguage','th');

 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'7','accept',false);
 assert.equal((await hub.locator('#hubView [data-stop-phase="powder-acid"]').innerText()).includes('The Belly of the Beast'),true,'Both ingredients before Belly STOP appears');
 assert.equal((await hub.locator('#hubView [data-stop-phase="powder-acid"]').innerText()).includes('#446'),true,'Sin The Black Core is checked BEFORE Belly of the Beast');
 assert.equal((await hub.locator('#hubView [data-stop-phase="powder-acid"]').innerText()).includes('#447'),true,'Sin Cataclysm is checked BEFORE Belly of the Beast');
 assert.equal(await stageItems('ears'),3,'All three distinct Sin topics are available in pre-Belly stage');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'8');
 assert.equal(await hub.locator('#hubView [data-phase="black-core"] .hubWalkCategory').count(),0,'Post-entry Belly phase does not misplace two earlier dialogues');
 // The act-wide 100% dashboard can still offer All Ears shortcuts; the phase-specific NPC list is correctly empty.
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'7');
 const emberArt=hub.locator('#hubView [data-visual-phase="powder-acid"]');
 await emberArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const a=document.querySelector('[data-visual-phase="powder-acid"] img');return !!a&&a.complete&&a.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await emberArt.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Act9 Dark Ember source image is conceptual');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="9"] .hubWalkNavigator select'),'9','accept',false);
 assert.equal((await hub.locator('#hubView [data-stop-phase="trinity-rescue"]').innerText()).includes('Act 10'),true,'Act9 Weylam rescue before Act10 warning visible');
 const rescueArt=hub.locator('#hubView [data-visual-phase="trinity-rescue"]');
 await rescueArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const a=document.querySelector('[data-visual-phase="trinity-rescue"] img');return !!a&&a.complete&&a.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await rescueArt.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Act9 pre-Act10 graphic labelled illustration');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),4,'Original Act9 four research checkpoints still inspectable');

 // Act 10: 32 dialogues, three Cultist Tracts, five Waypoints, three side quests.
 await selectRouteArea(hub,'10');
 assert.equal(await hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select option').count(),10,'Act10 source route has ten stages');
 assert.equal(await hub.locator('#hubView [data-reference-act="10"] [data-group="ears"] .hubChapterCount').textContent().then(text=>Number(text.split('/').at(-1))),32,'Act10 all 32 dialogue IDs preserved');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'1');
 assert.equal(await stageItems('lore'),1,'Act10 first Cultist Tract in Ravaged Square');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'2');
 assert.equal(await hub.getByRole('checkbox',{name:/ทำในเกมแล้วจึงติ๊กตรงนี้.*Lilly/}).count(),1,'Act10 Tsoatha dialogue requires post-Safe Passage Lilly');
 assert.equal(await hub.locator('#hubView [data-post-quest-review="safe-passage-docks"]').evaluate(x=>x.open),true,'Act 10 post-Safe Passage review is opened by default');
 assert.equal((await hub.locator('#hubView [data-post-quest-review="safe-passage-docks"] > summary').innerText()).includes('หลังจบเควสต์'),true,'Act 10 source note has useful after-quest labeling, not an unexplained source disagreement');
 const lillyVisual=hub.locator('#hubView [data-visual-phase="safe-passage-docks"]');
 await lillyVisual.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="safe-passage-docks"] img');return !!x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await lillyVisual.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Act10 Lilly quest-art is explicitly not an in-game screenshot');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'3');
 assert.equal(await stageItems('sidequests'),1,'Act10 Map to Tsoatha optional quest correctly linked');
 assert.equal(await stageItems('waypoints'),1,'Act10 Reliquary Waypoint mapped');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'4');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('Elixir of Allure'),true,'Act10 Ossuary quest item explicit');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'5');
 assert.equal(await stageItems('sidequests'),1,'Act10 Vilenta Vengeance optional quest linked');
 assert.equal(await stageItems('waypoints'),1,'Act10 Control Blocks Waypoint linked');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'6');
 assert.equal(await stageItems('lore'),1,'Act10 Desecrated Chambers Cultist Tract mapped');
 assert.match(await hub.locator('#hubView .hubWalkActions').textContent(),/ก่อนส่ง The Staff of Purity.*#479.*#480.*หลังส่ง.*#481/,'Thai Act 10 orders Sin before the staff hand-in and Lilly after');
 assert.match(await hub.locator('#hubView .hubVisitNote').innerText(),/#479–480.*ก่อน.*#481.*หลัง/,'The pre-hand-in reminder is visible outside collapsed instructions');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('The Staff of Purity'),true,'Act10 Death and Rebirth correct item');
 const staffArt=hub.locator('#hubView [data-visual-phase="chamber-staff"]');
 await staffArt.locator(':scope > summary').click();
 await hub.waitForFunction(()=>{const x=document.querySelector('[data-visual-phase="chamber-staff"] img');return !!x&&x.complete&&x.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await staffArt.innerText()).includes('ไม่ใช่ภาพหน้าจอเกมจริง'),true,'Act10 Staff diagram is source-labelled mock');
 await selectSetting('hubGameNames','both');
 assert.equal((await hub.locator('#hubView .hubQuestItems').innerText()).includes('คทา'),true,'Act10 independent Thai item translation works');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes('Bannon'),true,'Act10 English story instructions concrete');
 assert.equal((await staffArt.locator('.hubVisualCheck').innerText()).includes('Staff of Purity'),true,'Act10 English visual check identifies item');
 assert.match(await staffArt.locator('.hubVisualCheck').innerText(),/#479–480.*before handing over.*#481.*after completing/,'English Act 10 visual guidance orders Sin before the hand-in and Lilly after');
 await selectSetting('hubGameNames','en');
 await selectSetting('hubDescriptionLanguage','th');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'7');
 assert.equal(await hub.locator('#hubView [data-post-quest-review="bannon-sacrifice"]').evaluate(x=>x.open),true,'Act10 Death and Rebirth post-quest check is explicit');
 assert.equal((await hub.locator('#hubView [data-post-quest-review="bannon-sacrifice"]').innerText()).includes('#481'),true,'Act10 Lilly: Innocence condition names canonical ID 481');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'8');
 assert.equal(await stageItems('lore'),1,'Act10 final Cultist Tract linked to The Canals');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="10"] .hubWalkNavigator select'),'9');
 assert.equal((await hub.locator('#hubView [data-phase="kitava-after"]').innerText()).includes('Lilly'),true,'Act10 post-Kitava Lilly dialogue present');
 assert.equal(await hub.locator('#hubView [data-post-quest-review="kitava-after"]').evaluate(x=>x.open),true,'Act10 post-Kitava review is visible and accessible');
 assert.equal((await hub.locator('#hubView [data-post-quest-review="kitava-after"]').innerText()).includes('484'),true,'Act10 final post-quest explanation distinguishes historical All Ears counter');
 assert.match(await hub.locator('#hubView .hubWalkActions').textContent(),/Karui Shores.*Weylam: Kitava.*Sin: Innocence/,'Act 10 offers the conflicting post-Kitava topics as additional observations');
 await hub.setViewportSize({width:375,height:812});
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'Act9/10 source-guided route fits 375px mobile');
 await hub.setViewportSize({width:1280,height:900});


 await selectRouteArea(hub,'1');

 await clickHeaderAction(hub,'#hubNav [data-tab="collection"]');
 await hub.locator('#hubToolbar [data-category="lore"]').click();
 assert.equal((await hub.locator('#hubView').innerText()).includes('No Stone Unturned'),true,'Lore tab renders without leaving page');
 assert.equal(await hub.locator('#hubToolbar select').first().inputValue(),'all','full collection defaults to all Acts rather than inherited campaign Act');
 assert.equal((await hub.locator('#hubView .hubItem .hubName').first().innerText()).includes('Letters of Exile'),true,'Lore name is visible in compact card');
 await hub.locator('#hubView .hubItemHelp > summary').first().click();
 assert.equal((await hub.locator('#hubView .hubItemHelpBody').first().innerText()).includes('ชื่อจดหมายอาจออกซ้ำ'),true,'Random Letters of Exile explanation visible');

 await hub.locator('#hubView .hubVaal > summary').click();
 await hub.locator('#hubView input[aria-label="ค้นหาชื่อ Vaal Side Area"]').fill('Concealed Caldarium');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Wiki #128'),true,'Vaal area links local ID to Wiki row');

 const firstLore=hub.locator('#hubView .hubSection > .hubList > .hubItem input[type="checkbox"]').first();
 if(await firstLore.isChecked())await firstLore.uncheck();
 assert.equal((await firstLore.getAttribute('aria-label')).startsWith('ทำเครื่องหมายว่าเก็บแล้ว'),true,'unchecked checkbox must announce a mark action, not falsely say already completed');
 await firstLore.focus();
 const prev=await hub.locator('#hubStats .hubStat').nth(1).innerText();
 await firstLore.check();
 const next=await hub.locator('#hubStats .hubStat').nth(1).innerText();
 assert.equal((await firstLore.getAttribute('aria-label')).startsWith('ยกเลิกเครื่องหมายว่าเก็บแล้ว'),true,'checked checkbox now announces the unmark action');
 assert.equal(await firstLore.evaluate(el=>document.activeElement===el),true,'keyboard focus returns to the item after checklist rerender');
 assert.notEqual(next,prev,'inline Lore checkbox updates dashboard');
 assert.equal(await hub.locator('#hubView .hubSection > .hubList > .hubItem').first().getAttribute('data-state'),'done','completed item remains in place and clearly marked');
 assert.equal((await hub.locator('#hubView .hubSection > .hubList > .hubItem .hubItemState').first().innerText()).includes('เก็บแล้ว'),true,'checklist shows explicit done label');
 await hub.locator('#hubToolbar [data-category="waypoints"]').click();
 assert.equal((await hub.locator('#hubView').innerText()).includes('Locomancer'),true,'Waypoint panel renders');
 await hub.locator('#hubToolbar [data-category="sidequests"]').click();
 assert.equal((await hub.locator('#hubView').innerText()).includes('No Loose Ends'),true,'sidequest panel renders');
 assert.equal((await hub.locator('#hubView .hubItem .hubName').first().innerText()).includes('A Dirty Job'),true,'Quest name is visible in compact card');
 await hub.locator('#hubView .hubItemHelp > summary').first().click();
 assert.equal((await hub.locator('#hubView .hubItemHelpBody').first().innerText()).includes('ยังไม่มีรายละเอียดเงื่อนไขรายรายการ'),true,'Unverified quest details clearly labelled');
 await hub.locator('#hubToolbar select').nth(1).selectOption('all');
 const dirtyJob=hub.locator('#hubView .hubSection > .hubList > .hubItem').filter({hasText:'A Dirty Job'}).first();
 await dirtyJob.locator('.hubItemHelp > summary').click();
 assert.equal((await dirtyJob.locator('.hubItemHelpBody').innerText()).includes('รางวัลเควสต์'),true,'matching side quest shows reward reference');
 assert.equal((await dirtyJob.locator('.hubItemHelpBody').innerText()).includes('Passive Refund'),true,'A Dirty Job sidequest reward shown');


 await clickHeaderAction(hub,'#hubNav [data-tab="review"]');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Backup รวม'),true,'unified backup section renders');
 await hub.locator('#hubView details.hubChapter > summary').first().click();
 await hub.locator('#hubView [data-safety="oak"]').check();
 assert.equal(await hub.locator('#hubView [data-safety="oak"]').isChecked(),true,'Act 2 preflight toggles');
 const united=hub.waitForEvent('download');
 await hub.getByRole('button',{name:'ดาวน์โหลด Backup รวม'}).click();
 const archive=await united;
 const buffer=[];for await(const chunk of await archive.createReadStream())buffer.push(chunk);
 const data=JSON.parse(Buffer.concat(buffer).toString('utf8'));
 assert.equal(data.app,'poe-unified-companion','new combined backup format');
 assert.equal(data.schema,2);
 assert.equal(data.characters.length,4,'combined backup captures all imported profiles');
 assert.equal(Array.isArray(data.characters[0].lore),true,'combined backup includes lore');
 const storedAct9Index=await hub.locator('#character option').evaluateAll((nodes,id)=>nodes.findIndex(n=>n.value===id),act9Character);
 assert(storedAct9Index>=0,'Act 9 character is present before export');
 assert.equal(data.characters[storedAct9Index].rulerChoice,'Irasha','combined export preserves the actual recorded Highgate ruler');
 assert.equal(data.characters.every(c=>["undecided","Irasha","Tasuni"].includes(c.rulerChoice)),true,'all archived characters have safe ruler-choice values');
 assert.equal(data.characters.every(c=>typeof c.karuiShores==='boolean'),true,'all combined backups include a safely typed Karui mark');
 const beforeUnifiedImport=await hub.locator('#character option').count();
 const reloadPromise=hub.waitForEvent('load');
 hub.once('dialog',d=>d.accept());
 await hub.locator('#hubView input[type="file"]').setInputFiles({name:'combined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await reloadPromise;
 assert.equal(await hub.locator('#character option').count(),beforeUnifiedImport+data.characters.length,'combined import adds profiles without replacing existing ones');
 const importedAct9Id=await hub.locator('#character option').nth(beforeUnifiedImport+storedAct9Index).getAttribute('value');
 assert.equal(await hub.evaluate(id=>JSON.parse(localStorage.getItem('poe-act9-ruler-choice-v1')||'{}')[id],importedAct9Id),'Irasha','combined import restores the selected Highgate ruler on a new character ID');
 const renamedBackup={app:'poe-unified-companion',schema:2,characters:[{name:'bad',ears:[999],lore:[],waypoints:[],sidequests:[]}]};
 const prevCount=await hub.locator('#character option').count();
 // Await each expected rejection alert before registering another handler. A stale
 // page.once('dialog') can otherwise accept the later alert twice, making master CI flaky.
 const badImportAlert=hub.waitForEvent('dialog');
 const badImportUpload=hub.locator('#hubView input[type="file"]').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(renamedBackup))});
 const badImportDialog=await badImportAlert;
 assert.equal(badImportDialog.type(),'alert','invalid achievement ID must present a rejection alert');
 await badImportDialog.accept();
 await badImportUpload;
 assert.equal(await hub.locator('#character option').count(),prevCount,'invalid combined import must not change profiles');
 const invalidBranchBackup={app:'poe-unified-companion',schema:2,characters:[{name:'invalid ruler',ears:[],lore:[],waypoints:[],sidequests:[],rulerChoice:'both'}]};
 const badBranchAlert=hub.waitForEvent('dialog');
 const badBranchUpload=hub.locator('#hubView input[type="file"]').setInputFiles({name:'invalid-branch.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalidBranchBackup))});
 const badBranchDialog=await badBranchAlert;
 assert.equal(badBranchDialog.type(),'alert','invalid Act 9 ruler choice must present a rejection alert');
 await badBranchDialog.accept();
 await badBranchUpload;
 assert.equal(await hub.locator('#character option').count(),prevCount,'invalid ruler choice cannot change imported profiles');

 await clickHeaderAction(hub,'#hubNav [data-tab="collection"]');
 await hub.locator('#hubToolbar [data-category="ears"]').click();
 assert.equal(await hub.locator('#results').isVisible(),true,'classic list still usable in unified page');
 await clickHeaderAction(hub,'#hubNav [data-tab="route"]');
 await selectRouteArea(hub,'2');
 assert.equal(await hub.locator('#hubView .hubReferenceShelf').evaluate(x=>x.open),false,'Backup import resets transient reference drawer to a compact default');
 await hub.locator('#hubView .hubReferenceShelf > summary').click();
 assert.equal((await hub.locator('#hubView [data-evidence-act="2"]').innerText()).includes('PoE Wiki: คุย Bandits ทุกคนก่อนเปิด Ancient Seal'),true,'Act 2 clearly describes Wiki pre-Seal talk order');
 assert.equal((await hub.locator('#hubView [data-evidence-act="2"]').innerText()).includes('ห้ามชัดเจนทั้งคุยและฆ่า Bandits ก่อน The Darkness'),true,'Act 2 reports the explicit Steam no-talk prohibition faithfully');
 await hub.locator('#hubView [data-evidence-act="2"] > summary').click();
 assert.equal(await hub.locator('#hubView [data-evidence-act="2"]').evaluate(x=>x.open),false,'player can close detailed contradictory-source disclosure');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select'),'1');
 assert.equal(await hub.locator('#hubView [data-evidence-act="2"]').evaluate(x=>x.open),false,'Act2 source-disagreement panel stays closed across quest steps');
 await hub.locator('#hubView [data-evidence-act="2"] > summary').click();
 assert.equal(await hub.locator('#hubView [data-evidence-act="2"]').evaluate(x=>x.open),true,'player can re-open conflicting sources and inspect them');
 assert.equal(await hub.locator('#hubView [data-steam-act="2"]').count(),1,'Act 2 opens with zone-based source chronology rather than seven stacked risk groups');
 assert.equal(await hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select option').count(),11,'Act 2 has an additional zero-canonical-ID pre-Seal source conflict gate');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select'),'2');
 assert.equal((await hub.locator('#hubView [data-phase="western-forest"] .hubStopGate').innerText()).includes('Chamber of Sins'),true,'Act 2 explicitly stops premature Chamber of Sins progress');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select'),'9','accept',false);
 assert.equal((await hub.locator('#hubView [data-phase="bandit-decisions"] .hubResearchConflict').innerText()).includes('Steam'),true,'Act 2 bandit first-contact timing is flagged as contradictory');
 await hub.locator('#hubView [data-phase="bandit-decisions"] .hubQuestVisual > summary').click();
 await hub.waitForFunction(()=>{const img=document.querySelector('#hubView [data-phase="bandit-decisions"] .hubQuestVisual img');return !!img&&img.complete&&img.naturalWidth>0;},{},{timeout:10000});
 assert.equal((await hub.locator('#hubView [data-phase="bandit-decisions"] .hubQuestVisual').innerText()).includes('ภาพประกอบ'),true,'Act 2 quest image is clearly labelled illustrative, not a game screenshot');
 for(const [index,phase,file] of [["3","sins-before-helena","sins-quest-illustration.svg"],["6","roots","roots-quest-illustration.svg"]]){
   await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select'),index);
   const visual=hub.locator('#hubView [data-visual-phase="'+phase+'"]');
   assert.equal(await visual.count(),1,'Act 2 source-linked quest visual exists: '+phase);
   await visual.locator(':scope > summary').click();
   await hub.waitForFunction(key=>{const img=document.querySelector('[data-visual-phase="'+key+'"] img');return !!img&&img.complete&&img.naturalWidth>0;},phase,{timeout:10000});
   assert.equal((await visual.locator('img').getAttribute('src')).endsWith(file),true,'illustration asset matches phase: '+phase);
   assert.equal((await visual.locator('.hubVisualCheck').innerText()).includes('จุดที่ต้องตรวจในเกมจริง'),true,'visual identifies real-world in-game follow-up rather than decorative image');
   assert.equal((await visual.locator('figcaption').innerText()).includes('ตัวอย่างแนวคิด'),true,'figure caption says illustrated concept');
 }
 await hub.setViewportSize({width:390,height:844});
 const lastImage=hub.locator('#hubView [data-visual-phase="roots"] img');
 const rect=await lastImage.evaluate(img=>({width:img.getBoundingClientRect().width,viewport:window.innerWidth,overflow:document.documentElement.scrollWidth>window.innerWidth+2}));
 assert.equal(rect.width<=rect.viewport&&rect.overflow===false,true,'quest visual remains readable and does not cause horizontal overflow at 390px');
 await hub.setViewportSize({width:1280,height:900});
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select'),'9','accept',false);


 assert.equal((await hub.locator('#hubView [data-phase="bandit-decisions"] .hubStopGate').innerText()).includes('ยังไม่ควร'),true,'Bandit killing must wait for relevant Darkness dialogue');
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks').count(),1,'risk-specific source rows remain available on demand');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),7,'detailed Act 2 wiki danger groups are preserved');
 await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select').selectOption('3');
 assert.equal(await hub.locator('#hubView .hubCheckpoint[data-stage="a2-darkness"]').evaluate(x=>x.open),true,'Act 2 hazard crosswalk opens selected Bandit guard');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a2-darkness"] .hubCheckpointRowTrigger').first().innerText()).includes('Ancient Seal'),true,'row-level unlock conditions remain visible');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a2-darkness"]').innerText()).includes('The Darkness'),true,'danger panel explains the Darkness conditions');
 assert.equal((await hub.locator('#hubView .hubHistoricalRisks [data-conflict="steam-vs-wiki"]').innerText()).includes('Steam'),true,'historical guide inconsistency is not silenced in detailed mode');
 assert.equal((await hub.locator('#hubView [data-stop-stage="a2-darkness"]').innerText()).includes('ยังไม่ควร'),true,'Bandit irreversible action is protected by a linked stop gate');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a2-darkness"]').innerText()).includes('หากเลือกช่วย Bandit'),true,'help-bandit branch remains marked unverified');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a2-darkness"]').innerText()).includes('Deal with the Bandits'),true,'Bandit quest reward is still related to the correct quest');
 
 assert.equal(await hub.locator('#hubView details.hubRewards .hubRewardRow').count(),5,'Act 2 has five quest rewards');
 await hub.locator('#hubView details.hubRewards > summary').click();
 assert.equal((await hub.locator('#hubView details.hubRewards').innerText()).includes('Deal with the Bandits'),true,'Act 2 bandit reward remains available');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Bandits'),true,'Act 2 preflight visible in integrated Act view');
 assert.equal(await hub.locator('#hubView details[data-group]').count(),4,'Act view offers four collapsible achievement groups');
 assert.equal(await hub.locator('#hubView details[data-group="ears"]').evaluate(e=>e.open),false,'NPC detail list defaults collapsed for each new Act');
 await hub.locator('#hubView details[data-group="ears"] > summary').click();
 assert.equal(await hub.locator('#hubView details[data-group="lore"]').evaluate(e=>e.open),false,'Lore group collapsed by default');
 await hub.locator('#hubView [data-kill="first"]').selectOption('Alira');
 await hub.locator('#hubView [data-kill="second"]').selectOption('Kraityn');
 assert.equal(await hub.locator('#hubView details[data-group="ears"]').evaluate(x=>x.open),true,'Act NPC list remains expanded after editing Bandit safety options');
 await hub.locator('#hubView details[data-group="ears"] .hubShowMore').click();
 assert.equal(await hub.locator('#hubView details[data-group="ears"] .hubItem').count(),69,'Act 2 expanded list shows all 69 source-matched dialogues');
 assert.equal((await hub.locator('#hubView details[data-group="ears"]').innerText()).includes('Bandit ที่ฆ่าคนแรก (Alira)'),true,'Act 2 first-kill description reacts to selected Alira');
 assert.equal((await hub.locator('#hubView details[data-group="ears"]').innerText()).includes('Bandit ที่ยังมีชีวิต (Oak)'),true,'Act 2 second-kill description shows survivor Oak');
 await selectSetting('hubDescriptionLanguage','en');
 const banditEN=await hub.locator('#hubView details[data-group="ears"]').textContent();
 assert.equal(banditEN.includes('First defeated Bandit (Alira)'),true,'Bandit first kill label is English and retains chosen Alira');
 assert.equal(banditEN.includes('Surviving Bandit (Oak)'),true,'Bandit survivor label is English and retains actual remaining Oak');
 const englishBanditLabels=await hub.locator('#hubView details[data-group="ears"] .hubItem .hubName').allTextContents();
 assert.equal(englishBanditLabels.some(x=>x.includes('Bandit ที่ฆ่าคนแรก')||x.includes('Bandit ที่ยังมีชีวิต')),false,'English-facing Bandit labels are translated while original Thai source notes remain available');
 await selectSetting('hubDescriptionLanguage','th');
 await selectRouteArea(hub,'3');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubCheckpoint').count(),1,'Act 3 retains one historic checkpoint at a time');
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),5,'Act 3 five source-linked legacy checkpoints remain accessible');
 assert.equal(await hub.locator('#hubView .hubCheckpoint[data-stage="a3-clarissa"]').evaluate(x=>x.open),true,'Clarissa pre-handoff checkpoint opens by default');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a3-clarissa"]').innerText()).includes("Tolman's Bracelet"),true,'Act 3 warning names quest turn-in prerequisite');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a3-clarissa"] .hubCheckpointRowTrigger').first().innerText()).includes("Tolman's Bracelet"),true,'Act 3 dialogue timing is translated and displayed per row');
 await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select').selectOption('4');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a3-piety"]').innerText()).includes('Piety'),true,'Piety warning accessible by step selection');
 await selectRouteArea(hub,'2');


 await hub.reload();
 await selectRouteArea(hub,'2');
 await hub.locator('#hubView .hubReferenceShelf > summary').click();
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select').selectOption('3');
 assert.equal(await hub.locator('#hubView [data-safety="oak"]').isChecked(),true,'Act 2 safety persists after reload');
 await selectRouteArea(hub,'9');
 await hub.locator('#hubView .hubHistoricalRisks > summary').click();
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubCheckpoint').count(),1,'Act 9 legacy research checkpoint still accessible');
 assert.equal(await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select option').count(),4,'Act 9 retains its four historical research checkpoint choices');
 await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select').selectOption('3');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a9-rescue"]').innerText()).includes('Act 10'),true,'Act 9 rescue warning accessible by step navigation');
 await selectRouteArea(hub,'10');
 assert.equal(await hub.locator('#hubView .hubCritical:not(.hubPostQuests) .hubCheckpoint').count(),0,'Act 10 does not invent unsourced irreversible quest checkpoints');
 assert.equal(await hub.locator('#hubView .hubPostQuests .hubPostQuest').count(),3,'Act 10 has three post-quest reminders sourced from Wiki');
 assert.equal(await hub.locator('#hubView .hubPostQuests [data-post-stage="a10-safe-passage"]').evaluate(x=>x.open),true,'Act 10 post-quest reminder opens by default');
 assert.equal((await hub.locator('#hubView .hubPostQuests').innerText()).includes('Safe Passage'),true,'Act 10 Safe Passage dialogue reminder visible');
 assert.equal((await hub.locator('#hubView').innerText()).includes('ไม่ได้หมายความว่าปลอดภัยในเกม 3.29'),true,'Act 10 missing historic warning markers is explicitly disclosed');
 await selectRouteArea(hub,'Epilogue');
 assert.equal(await hub.locator('#hubView [data-special-scope="Epilogue"] details').first().evaluate(x=>x.open),false,'obsolete Epilogue records are collapsed');
 assert.equal((await hub.locator('#hubView [data-special-scope="Epilogue"]').innerText()).includes('Waypoint #90 Oriath และ #91 The Templar Laboratory เป็นข้อมูลประวัติศาสตร์'),true,'Epilogue records are explicitly historical');
 assert.equal(await hub.locator('#hubView [data-special-scope="Epilogue"] details .hubItem').count(),2,'both legacy records remain accessible');
 await selectRouteArea(hub,'Labyrinth');
 assert.equal(await hub.locator('#hubView .hubSpecialGroup').count(),4,'Labyrinth has three Lore groups plus its one separate Waypoint');
 assert.equal(await hub.locator('#hubView [data-special-group="lab-waypoint"] .hubItem').count(),1,'Labyrinth Locomancer waypoint is not omitted from 100% roadmap');
 assert.equal((await hub.locator('#hubView .hubActProgress').innerText()).includes('/ 10'),true,'Labyrinth count uses its ten existing No Stone IDs');
 assert.equal((await hub.locator('#hubView [data-special-group="lab-plaza"]').innerText()).includes('The Just Goddess'),true,'Labyrinth plaza plaque has readable corrected name');
 await selectRouteArea(hub,'Vaal');
 assert.equal(await hub.locator('#hubView .hubSpecialGroup').count(),2,'Vaal Letters and Research Journals are correctly separated');
 assert.equal((await hub.locator('#hubView .hubResearchConflict').innerText()).includes('Ruthless'),true,'Vaal guide warns players not to expect all lore in Ruthless');
 assert.equal((await hub.locator('#hubView .hubActProgress').innerText()).includes('/ 16'),true,'Vaal category count is sixteen within No Stone');
 await hub.locator('#hubView input[aria-label="ค้นหาชื่อ Vaal Side Area"]').fill('Concealed Caldarium');
 assert.equal((await hub.locator('#hubView .hubVaalGuide').innerText()).includes('Wiki #128'),true,'special Vaal finder resolves name to historical lore');
 const vaalProgress=await hub.locator('#hubStats .hubStat').nth(1).innerText();
 await hub.locator('#hubView .hubVaalGuide .hubItem button').first().click();
 assert.notEqual(await hub.locator('#hubStats .hubStat').nth(1).innerText(),vaalProgress,'Vaal finder updates the canonical Lore progress');
 assert.equal(await hub.locator('#hubView input[aria-label="ค้นหาชื่อ Vaal Side Area"]').inputValue(),'Concealed Caldarium','Vaal finder search survives checkbox refresh');
 assert.equal((await hub.locator('#hubView .hubVaalGuide').innerText()).includes('สำรวจแล้ว'),true,'matched Vaal lore reflects saved completion after re-render');

 await selectRouteArea(hub,'2');

 await clickHeaderAction(hub,'#hubNav [data-tab="collection"]');
 await hub.locator('#hubToolbar [data-category="ears"]').click();
 await selectSetting('patch','3.30');
 assert.equal((await hub.locator('#patch option[value="3.30"]').textContent()).includes('แพตช์ล่าสุด'),true,'3.30 selector is current but remains not certified');
 assert.equal((await hub.locator('#patchStatus').textContent()).includes('ยังไม่มีข้อมูลยืนยัน'),true,'released 3.30 remains explicitly unverified, not labelled legacy');
 await clickHeaderAction(hub,'#hubNav [data-tab="review"]');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Backup รวม'),true,'backup always accessible when a patch is unverified');
 const canonicalBeforePreview=await hub.evaluate(()=>localStorage.getItem('poe-all-ears-user-data-v1'));
 await clickHeaderAction(hub,'#hubNav [data-tab="route"]');
 assert.equal((await hub.locator('#hubView').innerText()).includes('ยังไม่มีคู่มือรับรองแยกสำหรับแพตช์นี้'),true,'unverified patch blocks route until explicit reference approval');
 assert.equal(await hub.locator('#hubView .hubItem').count(),0,'3.30 must not expose historical rows before reference approval');
 assert.equal(await hub.locator('#results').getAttribute('hidden'),'','legacy native rows remain hidden before user opts in');
 await hub.locator('#hubView [data-patch-preview-action="enable"]').click();
 assert.equal(await hub.locator('#patch').inputValue(),'3.30','opening reference never switches the game patch to legacy 3.9');
 assert.equal(await hub.locator('#patchStatus').textContent(),'ยังไม่มีข้อมูลยืนยัน','3.30 retains explicitly unverified patch status even inside collapsed Settings');
 assert.equal(await hub.locator('#hubView [data-patch-reference="3.30"]').count(),1,'persistent historical-data caution appears on the route');
 assert.equal((await hub.locator('#hubView [data-patch-reference="3.30"]').innerText()).includes('ไม่ได้รับรอง'),true,'reference warning is plain-language and explicit');
 assert.equal(await hub.locator('#results').getAttribute('hidden'),null,'legacy native checklist is accessible after approval, not relabeled certified');
 assert.equal(await hub.locator('#hubCampaignAct').count(),1,'original guided route is usable under patch 3.30 after reference consent');
 await selectRouteArea(hub,'2');
 assert.equal(await hub.locator('#hubView [data-steam-act="2"]').count(),1,'Act 2 safety checkpoints remain usable within the current patch reference view');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select'),'0');
 assert.equal((await hub.locator('#hubView [data-stop-phase="forest-encampment"]').innerText()).includes('ยังไม่ควร'),true,'existing source-based STOP still visible in reference preview');
 await clickHeaderAction(hub,'#hubNav [data-tab="collection"]');
 assert.equal(await hub.locator('#hubView [data-patch-reference="3.30"]').count(),1,'warning remains visible in collection view');
 assert.equal(await hub.locator('#results .entry').count()>0,true,'current patch historical reference enables the actual original All Ears checklist');
 await clickHeaderAction(hub,'#hubNav [data-tab="review"]');
 assert.equal(await hub.locator('#hubView [data-patch-reference="3.30"]').count(),1,'warning remains visible in count review and backup view');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Backup รวม'),true,'backups remain available during reference preview');
 assert.equal(await hub.evaluate(()=>localStorage.getItem('poe-all-ears-user-data-v1')),canonicalBeforePreview,'consent and page navigation cannot edit the saved achievement marks');
 await hub.reload();
 assert.equal(await hub.locator('#patch').inputValue(),'3.30','selected 3.30 patch persists across reload');
 assert.equal(await hub.locator('#hubView [data-patch-reference="3.30"]').count(),1,'opt-in remains active after reload with a visible warning');
 assert.equal(await hub.locator('#results').getAttribute('hidden'),null,'approved reference remains available after reload');
 await clickHeaderAction(hub,'#hubNav [data-tab="route"]');
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal((await hub.locator('[data-patch-reference="3.30"]').innerText()).includes('NOT patch-certified'),true,'English preview warning is explicit and remains visible');
 await selectSetting('hubDescriptionLanguage','th');
 await hub.locator('#hubView [data-patch-preview-action="disable"]').click();
 assert.equal(await hub.locator('#patch').inputValue(),'3.30','disabling historical reference retains the chosen current game patch');
 assert.equal(await hub.locator('#hubView [data-patch-gate="3.30"]').count(),1,'turning off preview restores the unsupported-patch gate');
 assert.equal(await hub.locator('#results').getAttribute('hidden'),'','disabling reference re-hides uncertified legacy native rows');
 await hub.reload();
 assert.equal(await hub.locator('#hubView [data-patch-gate="3.30"]').count(),1,'disabled reference stays disabled after reload');
 await selectSetting('patch','3.29');
 assert.equal(await hub.locator('#hubView [data-patch-gate="3.29"]').count(),1,'preview approval for 3.30 never bypasses the 3.29 unsupported-patch gate');
 await selectSetting('patch','legacy-3.9');
 assert.equal(await hub.locator('#patch').inputValue(),'legacy-3.9','historical profile can still be selected explicitly');
 assert.equal((await hub.locator('#hubView').innerText()).includes('All Ears'),true,'original historical guide remains available');
 assert.equal((await hub.locator('.hubDataNotice').innerText()).includes('3.30'),true,'global data evidence notice continues to identify current patch limitations');

 await hub.setViewportSize({width:375,height:812});
 await hub.reload();
 assert.equal(await hub.locator('#patch').isVisible(),true,'mobile users can select their patch without opening Settings');
 const patchBounds=await hub.locator('#patch').boundingBox();
 assert.equal(Boolean(patchBounds&&patchBounds.x>=0&&patchBounds.x+patchBounds.width<=375),true,'game-patch selector remains fully within a 375px phone viewport');
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+2),false,'unified page mobile overflow');
 await hub.locator('#hubView .hubReferenceShelf > summary').click();
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'expanded reference drawer fits mobile viewport');
 await selectRouteArea(hub,'10');

 // Editorial language pass: English must carry the same quest actions and STOP timing as Thai for Acts 1–3.
 await selectSetting('hubDescriptionLanguage','en');
 assert.equal(await hub.locator('#hubPatchLabel').textContent(),'Game patch','the visible patch label follows the selected guidance language');
 assert.equal((await hub.locator('#hubStats .hubMissionHeading').innerText()).includes('Goal:'),true,'Dashboard heading follows the English guidance setting');
 assert.equal((await hub.locator('#hubStats .hubMissionNext').innerText()).includes('Viewing: Act 10'),true,'Main dashboard names the selected Act in English rather than a misleading global first-incomplete state');
 assert.equal(await hub.locator('#patch').inputValue(),'legacy-3.9','citing a newer community source never silently switches or certifies the historical patch');
 assert.equal((await hub.locator('.tips').innerText()).includes('Source status:'),true,'Outdated Thai-only source-status warning now has complete English copy');
 await openDisclosure('#hubSettings');
 assert.equal((await hub.locator('#hubLanguagePanel .hubLanguageNote').innerText()).includes('All ten Acts'),true,'Language policy accurately describes full Act 1–10 bilingual coverage');
 await hub.locator('#hubSettings > summary').click();

 await selectRouteArea(hub,'1');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="1"] .hubWalkNavigator select'),'7');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes('Allflame'),true,'Act 1 authored English guide covers Fairgraves item timing');
 assert.equal((await hub.locator('#hubView [data-stop-phase="fairgraves"]').innerText()).includes('STOP:'),true,'Act 1 English STOP preserves the Allflame risk');
 assert.equal(/[\u0E00-\u0E7F]/.test(await hub.locator('#hubView .hubWalkActions').textContent()),false,'Act 1 English route instructions contain no untranslated Thai fragments');

 await selectRouteArea(hub,'2');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select'),'7');
 if(!await hub.locator('#hubView [data-manual-review="true"] input').isChecked())await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="2"] .hubWalkNavigator select'),'9','accept',false);
 assert.equal(await hub.locator('#hubView [data-steam-act="2"]').getAttribute('data-phase'),'bandit-decisions','English inspection explicitly previews Act 2 after the pre-Seal STOP');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes('explicitly forbids both talking and killing'),true,'Act 2 English route accurately states explicit Steam restriction before The Darkness');
 assert.equal((await hub.locator('#hubView [data-stop-phase="bandit-decisions"]').innerText()).includes('BETWEEN kills'),true,'Act 2 English Bandit STOP names intermediate Eramir return');
 assert.equal(/[\u0E00-\u0E7F]/.test(await hub.locator('#hubView .hubWalkActions').textContent()),false,'Act 2 English route has no Thai text');

 await selectRouteArea(hub,'3');
 await chooseRouteStep(hub,hub.locator('#hubView [data-steam-act="3"] .hubWalkNavigator select'),'1');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes("Tolman's Bracelet"),true,'Act 3 English guide identifies the exact item and NPC hand-in state');
 assert.equal((await hub.locator('#hubView [data-stop-phase="bracelet"]').innerText()).includes('Clarissa'),true,'Act 3 English STOP retains the Clarissa prerequisite');

 // Checklist explanation now points to a concrete, source-led stage instead of a generic instruction.
 await clickHeaderAction(hub,'#hubNav [data-tab="collection"]');
 await hub.locator('#hubToolbar [data-category="lore"]').click();
 await hub.locator('#hubToolbar .hubControls select').first().selectOption('1');
 const firstGuide=hub.locator('#hubView .hubItem').filter({hasText:'Letters of Exile'}).first();
 await firstGuide.locator('.hubItemHelp > summary').click();
 assert.equal((await firstGuide.locator('.hubItemHelpBody').innerText()).includes('What to do'),true,'English individual-item help has actionable headings');
 assert.equal(await firstGuide.locator('[data-open-stage="town"]').count(),1,'Act1 Letters of Exile lore links to its exact Lioneye town quest phase');
 await firstGuide.locator('[data-open-stage="town"]').click();
 assert.equal(await hub.locator('#hubView [data-steam-act="1"]').getAttribute('data-phase'),'town','Lore checklist-to-route jump reaches Act 1 source phase');
 await selectSetting('hubDescriptionLanguage','th');
 assert.equal((await hub.locator('#hubView .hubWalkActions').textContent()).includes('Nessa'),true,'Switching back to Thai restores original specific quest guidance');
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'Linked stage navigation does not create mobile overflow at 375px');


 // English wording is complete for the non-campaign scopes and count-comparison workflow.
 const waypointCopy=await hub.evaluate(()=>{
   const x=window.POE_EXTRA_TRACKERS.waypoints.find(x=>x.id===71);
   return window.POE_ITEM_DESCRIPTIONS.get('waypoints',x).action;
 });
 assert.match(waypointCopy,/เปิดใช้งานแล้วบนแผนที่.*ไม่จำเป็นต้องคลิกเปิดเอง/,'Thai Waypoint explanation verifies active map status without manual clicking');
 await selectSetting('hubDescriptionLanguage','en');
 await selectRouteArea(hub,'Labyrinth');
 assert.equal((await hub.locator('#hubView .hubSpecialSteps').innerText()).includes("Aspirants' Plaza"),true,'English Labyrinth route has authored, actionable Lore steps');
 assert.equal((await hub.locator('#hubView .hubSpecialGroup').first().innerText()).includes('Before entering the Labyrinth'),true,'English Labyrinth section headings and evidence are translated');
 await selectRouteArea(hub,'Vaal');
 assert.equal((await hub.locator('#hubView .hubSpecialSteps').innerText()).includes('Side Area'),true,'English Vaal guidance is sourced and not Thai-only');
 assert.equal((await hub.locator('#hubView .hubVaalGuide').innerText()).includes('Find the Vaal Side Area'),true,'English Vaal area lookup instructions are translated');
 await selectRouteArea(hub,'Epilogue');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Legacy IDs #90 Oriath and #91 The Templar Laboratory are historical save entries'),true,'Epilogue instructions adapt to English');
 await clickHeaderAction(hub,'#hubNav [data-tab="review"]');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Compare achievement counts'),true,'Achievement count comparison has English explanation');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Back up all tracked achievements'),true,'Combined backup has English instructions');
 await selectSetting('hubDescriptionLanguage','th');

 // Per-item English Lore must explain random and duplicated entries, not just repeat the generic checklist wording.
 await selectSetting('hubDescriptionLanguage','en');
 await clickHeaderAction(hub,'#hubNav [data-tab="collection"]');
 await hub.locator('#hubToolbar [data-category="lore"]').click();
 await hub.locator('#hubToolbar .hubControls select').first().selectOption('1');
 const letterItem=hub.locator('#hubView .hubItem').filter({hasText:'Letters of Exile'}).first();
 await letterItem.locator('.hubItemHelp > summary').click();
 const englishLetter=await letterItem.locator('.hubItemHelpBody').innerText();
 assert.equal(englishLetter.includes('Letters of Exile are random'),true,'English letter explanation warns about duplicates');
 assert.equal(englishLetter.includes('Lioneye'),true,'English letter guide identifies the location');
 await selectSetting('hubDescriptionLanguage','th');


 // Bilingual source panels: risk timing and Bandit choices must not revert to Thai-only paragraphs.
 await selectSetting('hubDescriptionLanguage','en');
 await clickHeaderAction(hub,'#hubNav [data-tab="route"]');
 await selectRouteArea(hub,'2');
 const riskOpen=hub.locator('#hubView .hubHistoricalRisks');
 if(!(await riskOpen.evaluate(x=>x.open)))await riskOpen.locator(':scope > summary').click();
 const riskSelect=hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select');
 await riskSelect.selectOption('3');
 const darkness=hub.locator('#hubView .hubCheckpoint[data-stage="a2-darkness"]');
 assert.equal(await darkness.count(),1,'Original source-linked Bandit risk group remains accessible');
 assert.equal((await darkness.locator('.hubCheckpointTitle').innerText()).includes('Ancient Seal / The Darkness'),true,'English risk heading identifies the actual Bandits quest state');
 assert.equal((await darkness.locator('.hubCheckpointAction').innerText()).includes('Alira and Oak'),true,'English risk action explains who must be heard while alive');
 assert.equal((await darkness.locator('.hubCheckpointRowTrigger').first().innerText()).includes('Available when:'),true,'English per-dialogue unlock conditions visible in risk panel');
 assert.equal((await darkness.locator('.hubResearchConflict').innerText()).includes('explicitly says DO NOT TALK TO OR KILL'),true,'Act 2 English caveat faithfully reports Steam no-talk-before-Darkness instruction');
 assert.equal((await darkness.locator('.hubCheckpointSafety').innerText()).includes('First Bandit you killed'),true,'Bandit choice labels change to English without losing original choice state');
 assert.equal((await darkness.locator('.hubCheckpointSafety').innerText()).includes('Book of Reform'),true,'Bandit helper retains a historical uncertainty warning in English');
 assert.equal(await darkness.locator('.hubOriginalThai').count()>0,true,'English risk panel allows review of historical Thai source without forcing it into the primary text');
 await hub.locator('#hubView .hubHistoricalRisks .hubStepNavigator select').selectOption('4');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a2-first-kill"] .hubCheckpointAction').innerText()).includes('first Bandit'),true,'First-kill Eramir checkpoint names the relevant decision, not a fixed survivor');
 await selectRouteArea(hub,'5');
 const act5Risks=hub.locator('#hubView .hubHistoricalRisks');
 if(!(await act5Risks.evaluate(x=>x.open)))await act5Risks.locator(':scope > summary').click();
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a5-utula"] .hubStopGate').innerText()).includes('STOP before:'),true,'English critical STOP still blocks premature Avarius transition');
 assert.equal((await hub.locator('#hubView .hubCheckpoint[data-stage="a5-utula"]').innerText()).includes('Justicar Casticus'),true,'English STOP tells player exactly which NPC topic to hear');
 await selectRouteArea(hub,'10');
 assert.equal((await hub.locator('#hubView .hubPostQuests').innerText()).includes('After quest completion'),true,'English Act 10 post-quest reminders are visible');
 assert.equal((await hub.locator('#hubView [data-post-stage="a10-safe-passage"] .hubCheckpointTitle').innerText()).includes('Lilly Roth'),true,'Act 10 post-quest card preserves NPC name');
 assert.equal((await hub.locator('#hubView').innerText()).includes('Act 10: the 2025 source'),true,'Act 10 uncertainty notice is available in English');
 const act10Rewards=hub.locator('#hubView details.hubRewards');
 assert.equal((await act10Rewards.locator(':scope > summary').innerText()).includes('Quest rewards in this Act'),true,'Historical reward heading follows the guidance language');
 await act10Rewards.locator(':scope > summary').click();
 assert.equal((await act10Rewards.innerText()).includes('not an achievement'),true,'Reward section distinguishes rewards and tracked achievements in English');
 await clickHeaderAction(hub,'#hubNav [data-tab="collection"]');
 await hub.locator('#hubToolbar [data-category="lore"]').click();
 assert.equal((await hub.locator('#hubView').innerText()).includes('140 historical Lore entries'),true,'Lore collection overview has English context');
 assert.equal(await hub.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'English risk panels and collection summary fit the 375px layout');
 await selectSetting('hubDescriptionLanguage','th');

 assert.deepEqual(hubErrors,[],'single-page runtime errors');
 if(process.env.POE_BROWSER_ARTIFACTS){
   const output=process.env.POE_BROWSER_ARTIFACTS;
   await fs.mkdir(output,{recursive:true});
   const captures=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce',hasTouch:true});
   const capture=await captures.newPage();
   await capture.goto(url+'#route');
   await capture.screenshot({path:path.join(output,'after-desktop-first-1280.png')});
   const first=capture.locator('[data-phase="strand"]');
   await first.screenshot({path:path.join(output,'after-desktop-last-task.png')});
   capture.once('dialog',d=>d.accept());
   await first.locator('.hubInlineMark input').press('Space');
   await first.screenshot({path:path.join(output,'after-desktop-step-complete.png')});
   await first.locator('[data-inline-undo]').press('Enter');
   for(const width of [820,375,320]){
     await capture.setViewportSize({width,height:width===820?1000:812});
     await capture.evaluate(()=>window.scrollTo(0,0));
     assert.equal(await capture.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'first-visit layout fits '+width+'px');
     await capture.screenshot({path:path.join(output,'after-first-'+width+'.png')});
   }
   await chooseRouteStep(capture,capture.locator('.hubWalkNavigator select'),'3');
   const task=capture.locator('[data-next-action="mudflats"]');
   await capture.setViewportSize({width:1280,height:900});
   await task.screenshot({path:path.join(output,'after-desktop-thai-stop.png')});
   await capture.setViewportSize({width:375,height:812});
   await capture.locator('#hubSettings > summary').click();
   await capture.locator('#hubDescriptionLanguage').selectOption('en');
   await capture.locator('#hubGameNames').selectOption('both');
   await capture.locator('#hubSettings > summary').click();
   await task.screenshot({path:path.join(output,'after-mobile-english-stop.png')});
   const mark=task.locator('.hubInlineMark');
   capture.once('dialog',d=>d.accept());
   await mark.tap({position:{x:120,y:25}});
   assert.equal(await task.locator('[data-inline-undo]').isVisible(),true,'touching the label away from the checkbox marks the item');
   await capture.keyboard.press('Tab');
   await task.locator('[data-inline-undo]').focus();
   await task.screenshot({path:path.join(output,'after-mobile-next-task-undo.png')});
   await capture.locator('.hubWalkArchive > summary').click();
   await capture.locator('.hubWalkArchive').screenshot({path:path.join(output,'after-mobile-review-archive.png')});
   await captures.close();
 }
 console.log('Browser smoke: PASS — Chromium '+browser.version()+' | 745 canonical records, Acts 1–10, desktop, tablet, 375/320px mobile, keyboard focus, undo, bilingual controls, approved #21/#71, STOP, character resume, legacy and combined backup');
 } finally {
   await browser.close();
 }
 require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'test-frontend-menu.cjs')],{stdio:'inherit'});
})().catch(e=>{console.error(e);process.exit(1)});
