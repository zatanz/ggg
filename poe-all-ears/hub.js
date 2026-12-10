/* Unified Achievement Companion: progressive single-page UI. Old All Ears v1 stays canonical. */
(function(){
"use strict";
const E=window.ALL_EARS_DATA,L=window.NO_STONE_DATA,X=window.POE_EXTRA_TRACKERS,B=window.POE_HUB_BRIDGE,LANG=window.POE_LANGUAGE;
if(!E||!L||!X||!B||!LANG){return;}
const tr=(th,en)=>LANG.tr(th,en),gameName=s=>LANG.term(s),descEN=()=>LANG.get().description==="en";
const MAIN="poe-all-ears-user-data-v1",LORE="poe-companion-lore-v1",EXTRA="poe-companion-extras-v1",HUB="poe-unified-review-v2",RULER="poe-act9-ruler-choice-v1",KARUI="poe-karui-shores-waypoint-v1";
const collections={ears:E.items,lore:L.entries,waypoints:X.waypoints,sidequests:X.sidequests};
const totals={ears:484,lore:140,waypoints:91,sidequests:30};
const activeTotals={...totals,waypoints:90};
const rewardIndex=window.POE_QUEST_REWARDS?.acts||[];
const rewardsByQuest=new Map(rewardIndex.flatMap(a=>a.quests.map(q=>[String(a.act)+"|"+q.name,q])));
const rewardTypes={passive:"Passive Skill Point",refund:"Passive Refund Point",gem:"Skill / Support Gem",item:"ไอเทม / อุปกรณ์",choice:"ตัวเลือก Bandits"};
const rewardPriority=q=>q.type==="passive"?tr("ควรเก็บ · Passive Point","Useful · Passive Skill Point"):q.type==="refund"?tr("ควรเก็บ · Refund Point","Useful · Passive Refund Point"):q.type==="choice"?tr("ระวัง · มีผลต่อทางเลือก","Choice affects your character"):tr("ตามความต้องการ · ไม่ใช่รางวัล Achievement","Optional reward · not an achievement unlock");
const itemPriority=(type,item,guide)=>type==="ears"&&(guide?.caution||(window.POE_WORKBOOK_WARNINGS?.wikiRows||[]).includes(getRisk({type:"ears",id:item.id,act:item.act})?.wikiRow))?"ระวังพลาด":type==="sidequests"?"จำเป็นต่อ No Loose Ends":type==="ears"?"จำเป็นต่อ All Ears":type==="lore"?"จำเป็นต่อ No Stone Unturned":"จำเป็นต่อ Locomancer";

const names={ears:"All Ears",lore:"No Stone Unturned",waypoints:"Locomancer",sidequests:"No Loose Ends"};
const uiNames={ears:"บทสนทนา NPC",lore:"สำรวจ Lore",waypoints:"จุดวาร์ป (Waypoint)",sidequests:"เควสต์รอง"};
const categoryName=type=>tr(uiNames[type],{ears:"NPC dialogues",lore:"Lore",waypoints:"Waypoints",sidequests:"Side quests"}[type]);
const verbs={ears:"ฟังแล้ว",lore:"สำรวจแล้ว",waypoints:"เปิดแล้ว",sidequests:"ทำสำเร็จ"};
const routeOpen=new Set(); // Detailed category lists start collapsed; the next-step guide is the primary surface.
const criticalOpen=new Set(["a1-glyphs","a2-darkness","a3-clarissa","a4-deshret","a5-utula","a6-karui","a7-den","a8-love","a9-adus"]);
const postQuestOpen=new Set(["a10-safe-passage"]);
const specialOpen=new Set(["lab-plaza"]);
const walkExpanded=new Set(); // Current-step Lore/Waypoint/sidequest disclosures survive checkbox re-renders.
const historicalOpen=new Set();
const routeKeys=[1,2,3,4,5,6,7,8,9,10],routes={};
routeKeys.forEach(a=>{const r=window["ALL_EARS_ROUTE_ACT"+a];if(r&&Array.isArray(r.records))routes[a]=r.records;});
const state={tab:"route",collectionType:"ears",act:"1",routeAct:"1",collectionAct:"all",status:"all",search:"",limit:12,reviewType:"lore",gameCount:"",focusByAct:{},vaalQuery:"",steamFocusByAct:{},skippedRisk:null,fairgravesExpanded:null,referenceShelfOpen:false,evidenceExpandedByAct:{}};
let lastInlineMark=null;
let itemLabelSequence=0;
let journalLayoutObserver;
const $=id=>document.getElementById(id);
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function journalFrame(panel){
 const frame=el("div",undefined,"vdFrame");
 frame.setAttribute("aria-hidden","true");
 for(const corner of ["tl","tr","bl","br"])frame.append(el("span",undefined,"vdCorner vdCorner-"+corner));
 panel.append(frame);
}
function confirmStop(message,trigger,onConfirm){
 if(typeof HTMLDialogElement==="undefined"||typeof HTMLDialogElement.prototype.showModal!=="function"){
  if(confirm(message))onConfirm();
  else trigger?.focus({preventScroll:true});
  return;
 }
 const dialog=el("dialog",undefined,"hubStopDialog");dialog.setAttribute("aria-labelledby","hubStopDialogTitle");
 const title=el("h2",tr("ตรวจจุด STOP ก่อนข้าม","Review STOP before skipping"));title.id="hubStopDialogTitle";
 const description=el("p",message);description.id="hubStopDialogDescription";dialog.setAttribute("aria-describedby",description.id);
 const actions=el("div",undefined,"hubStopDialogActions"),cancel=el("button",tr("ยกเลิก","Cancel")),proceed=el("button",tr("ข้ามจุดนี้","Skip this step"),"hubStopDialogConfirm");
 cancel.type="button";proceed.type="button";cancel.dataset.stopDialogCancel="true";proceed.dataset.stopDialogConfirm="true";
 let settled=false;
 const finish=accepted=>{
  if(settled)return;
  settled=true;dialog.remove();
  if(accepted)onConfirm();
  else if(trigger?.isConnected)trigger.focus({preventScroll:true});
 };
 cancel.onclick=()=>{dialog.close("cancel");finish(false);};
 proceed.onclick=()=>{dialog.close("confirm");finish(true);};
 dialog.addEventListener("cancel",event=>{event.preventDefault();dialog.close("cancel");finish(false);});
 dialog.addEventListener("close",()=>finish(dialog.returnValue==="confirm"),{once:true});
 actions.append(cancel,proceed);dialog.append(title,description,actions);journalFrame(dialog);document.body.append(dialog);dialog.showModal();cancel.focus();
}
function safeParse(key){try{return JSON.parse(localStorage.getItem(key))||null;}catch(e){return null;}}
function validIDs(type,ids){const max=totals[type];return Array.isArray(ids)?[...new Set(ids.filter(i=>Number.isInteger(i)&&i>=1&&i<=max))].sort((a,b)=>a-b):[];}
function active(){const s=B.read(),id=$("character").value;return s.characters.find(c=>c.id===id)||s.characters.find(c=>c.id===s.active)||s.characters[0];}
function rulerChoice(){
 const char=active();
 const stored=safeParse(RULER);
 return char&&stored&&["Irasha","Tasuni"].includes(stored[char.id])?stored[char.id]:"undecided";
}
function saveRulerChoice(choice){
 const char=active();if(!char||!["undecided","Irasha","Tasuni"].includes(choice))return;
 const stored=safeParse(RULER)||{};
 if(choice==="undecided")delete stored[char.id];else stored[char.id]=choice;
 try{localStorage.setItem(RULER,JSON.stringify(stored));renderSummary();renderView();}catch(_){alert(tr("ไม่สามารถบันทึกตัวเลือกผู้ปกครองได้","Could not save the ruler choice."));}
}
function karuiMarked(){const char=active(),stored=safeParse(KARUI);return Boolean(char&&stored&&typeof stored==="object"&&!Array.isArray(stored)&&stored[char.id]===true);}
function saveKaruiMarked(checked){const char=active();if(!char)return false;const raw=safeParse(KARUI),stored=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw:{};if(checked)stored[char.id]=true;else delete stored[char.id];try{localStorage.setItem(KARUI,JSON.stringify(stored));return true;}catch(_){alert(tr("บันทึก Karui Shores ไม่ได้ กรุณาตรวจพื้นที่จัดเก็บของเบราว์เซอร์","Could not save Karui Shores. Check browser storage availability."));return false;}}
function entries(type){const char=active();if(!char)return [];if(type==="ears")return validIDs("ears",char.checked);
const raw=safeParse(type==="lore"?LORE:EXTRA),rec=raw&&raw.version===1&&raw.byCharacter&&raw.byCharacter[char.id];
return validIDs(type,rec&&rec[type]);}
function progress(type){return entries(type).length;}
function activeProgress(type){return type==="waypoints"?entries(type).filter(id=>id!==90&&id!==91).length+Number(karuiMarked()):progress(type);}
function getBackupState(key){const data=safeParse(key);return data&&data.version===1&&data.byCharacter&&typeof data.byCharacter==="object"&&!Array.isArray(data.byCharacter)?data:{version:1,byCharacter:{}};}
function writeMarks(type,id,done){if(type==="ears")return B.mark(id,done);
const key=type==="lore"?LORE:EXTRA, char=active();if(!char)return false;
const s=getBackupState(key),rec=s.byCharacter[char.id]||{},before=validIDs(type,rec[type]),next=done?[...new Set(before.concat(id))]:before.filter(i=>i!==id);
rec[type]=validIDs(type,next);s.byCharacter[char.id]=rec;
try{localStorage.setItem(key,JSON.stringify(s));return true;}catch(e){alert(tr("บันทึกข้อมูลไม่ได้ กรุณาสำรองข้อมูลและตรวจพื้นที่เก็บข้อมูลเบราว์เซอร์","Could not save progress. Back up your data and check browser storage availability."));return false;}}
function getRisk(x){if(x.type!=="ears")return null;return (routes[x.act]||[]).find(r=>r.id===x.id)||null;}
function sortedAllEars(act){const base=E.items.filter(x=>String(x.act)===String(act)),r=routes[Number(act)]||[];if(!r.length)return base;
const byId=new Map(base.map(x=>[x.id,x]));return r.map(x=>byId.get(x.id)).filter(Boolean);}
function records(type,act){if(type==="ears"){if(act==="all")return E.items;return sortedAllEars(act);}return collections[type].filter(x=>act==="all"||String(x.act)===String(act));}
function label(x,type){if(type==="ears"&&x.act===2){const hint=window.POE_ITEM_DESCRIPTIONS?.get(type,x,getSafety());if(hint?.displayLabel)return descEN()&&hint.displayLabelEN?hint.displayLabelEN:hint.displayLabel;}return LANG.entry(type,x,type==="lore"&&x.id===73?"Bronze Plaque — The Just Goddess":x.name);}
function area(x,type){return type==="ears"?"Act "+x.act+(getRisk({id:x.id,act:x.act,type})?.area?" · "+gameName(getRisk({id:x.id,act:x.act,type}).area):""):type==="lore"?gameName(x.area):type==="waypoints"?"Waypoint · "+x.act:"Side Quest · Act "+x.act;}
function warning(x,type){if(type==="ears"){const route=getRisk({id:x.id,act:x.act,type});return route&&(route.before||route.trigger)||x.note||"";}return type==="lore"&&x.random?"จุดปรากฏหรือเนื้อหาอาจสุ่ม ต้องสำรวจซ้ำหรือเข้า Instance ใหม่":"";}
const journeyScopes=[...Array.from({length:10},(_,i)=>String(i+1)),"Labyrinth","Vaal","Epilogue"];
const routePositionKey="poe-companion-route-position-v1";
let positionCharacter;
function restoreRoutePosition(){
 const id=active()?.id;
 if(id===positionCharacter)return;
 positionCharacter=id;
 const stored=safeParse(routePositionKey);
 const saved=stored&&Object.hasOwn(stored,id)?stored[id]:null;
 state.routeAct=journeyScopes.includes(saved?.act)?saved.act:"1";
 state.steamFocusByAct={};
 for(const scope of journeyScopes){
  const phases=window.POE_STEAM_WALK?.acts?.[scope]||[];
  const index=phases.findIndex(phase=>phase.id===saved?.steps?.[scope]);
  if(index>=0)state.steamFocusByAct[scope]=index;
 }
 state.skippedRisk=null;
 const resumed=window.POE_STEAM_WALK?.acts?.[state.routeAct];
 const current=state.steamFocusByAct[state.routeAct];
 if(resumed&&current>0){
  const checked=new Set(entries("ears")),checkedWaypoints=new Set(entries("waypoints"));
  const earlier=resumed.slice(0,current).filter(phase=>phase.stop&&((phase.stopIds||[]).some(id=>!checked.has(id))||(phase.stopWaypointIds||[]).some(id=>!checkedWaypoints.has(id))||(phase.requiresManualConfirmation&&currentReview().confirmedStages?.[state.routeAct+":"+phase.id]!==true)));
  if(earlier.length)state.skippedRisk={act:state.routeAct,from:earlier[0].id,count:earlier.length};
 }
 lastInlineMark=null;
 if(state.tab==="route")state.act=state.routeAct;
}
function rememberRoutePosition(){
 if(!positionCharacter)return;
 const positions=safeParse(routePositionKey)||{};
 const steps={};
 for(const [act,index] of Object.entries(state.steamFocusByAct)){
  const phase=window.POE_STEAM_WALK?.acts?.[act]?.[index];
  if(phase)steps[act]=phase.id;
 }
 try{localStorage.setItem(routePositionKey,JSON.stringify({...positions,[positionCharacter]:{act:state.routeAct,steps}}));}catch(_){}
}
function scopeName(scope){return scope==="Labyrinth"?"The Labyrinth":scope==="Vaal"?"Vaal Letter / Research Journal":scope==="Epilogue"?"Epilogue · Waypoints":"Act "+scope;}
function scopeTypes(scope){return scope==="Labyrinth"?["lore","waypoints"]:scope==="Vaal"?["lore"]:scope==="Epilogue"?["waypoints"]:Object.keys(names);}
function scopeSnapshot(scope){
 if(scope==="Epilogue"){const done=Number(karuiMarked());return {scope,groups:[{type:"waypoints",all:1,done,remaining:done?[]:[{name:"Karui Shores"}]}],all:1,done};}
 const groups=scopeTypes(scope).map(type=>{const rows=records(type,scope).filter(x=>type!=="waypoints"||![90,91].includes(x.id)),marked=new Set(entries(type));return {type,all:rows.length,done:rows.filter(x=>marked.has(x.id)).length,remaining:rows.filter(x=>!marked.has(x.id))};});
 return {scope,groups,all:groups.reduce((n,g)=>n+g.all,0),done:groups.reduce((n,g)=>n+g.done,0)};
}
function openJourneyScope(scope,index){
 if(state.tab!=="route"&&state.tab!=="review")state.collectionAct=state.act;
 if(Number.isInteger(index))state.steamFocusByAct[scope]=index;
 state.act=String(scope);state.routeAct=String(scope);state.skippedRisk=null;state.status="all";state.search="";state.limit=12;
 rememberRoutePosition();
 if(state.tab!=="route")openTab("route");
 else{renderToolbar();renderView();renderSummary();}
}
function focusQuest(){
 const heading=$("hubView").querySelector(".hubWalkFocus h2, .hubSection:not(.hubCampaignRoute) h2")||$("hubView");
 heading.tabIndex=-1;
 heading.focus({preventScroll:true});
 heading.scrollIntoView({block:"start"});
}
function fairgravesCurrentRisk(){
 const card=el("details",undefined,"hubCurrentPatchRisk");card.dataset.currentRisk="fairgraves-329";
 card.open=state.fairgravesExpanded===null?state.routeAct==="1":state.fairgravesExpanded;
 // Persist only an explicit user toggle; automatic defaults track the selected Act.
 card.addEventListener("click",event=>{if(event.target.closest("summary")&&event.currentTarget===card)state.fairgravesExpanded=!card.open;});
 const summary=el("summary");
 summary.append(el("strong",tr("Act 1 · ตรวจ Fairgraves #34–38 ก่อนเก็บ Allflame","Act 1 · check Fairgraves #34–38 before Allflame")),
 el("small",tr("รายงานเก่า 3.29 / ข้อมูลใหม่ 3.30 ยังไม่ยืนยัน","3.29 reports / 3.30 evidence still incomplete")));
 card.append(summary,el("p",tr("ลีก 3.29 มีรายงานว่า Fairgraves/Bestel ไม่เปิดบทสนทนา #34–38 แต่วันที่ 13–14 พ.ย. 2026 มีผู้เล่นระบุว่า Fairgraves กลับมาปกติในลีกใหม่ ทั้งนี้ยังไม่มีหลักฐานยืนยันว่าเก็บครบทั้ง 5 หัวข้อใน 3.30 ได้ทุกสถานะ ตรวจบทสนทนาในเกมจริงก่อนเก็บ Allflame และติ๊กเฉพาะรายการที่ฟังแล้ว","In 3.29, players reported that Fairgraves/Bestel topics #34–38 were inaccessible. On 13–14 Nov 2026, a player reported that Fairgraves was back to normal in the new league, but no complete 3.30 test of all five topics is available. Verify dialogue in-game before collecting Allflame; mark only topics actually heard.")));
 const actions=el("div",undefined,"hubCurrentRiskActions"),button=el("button",tr("ตรวจ Fairgraves ใน Act 1","Review Fairgraves in Act 1"));button.type="button";
 button.onclick=()=>{openJourneyScope("1");const detail=document.querySelector('[data-evidence-act="1"]');if(detail)detail.open=true;detail?.scrollIntoView({block:"start"});};
 const source=el("a",tr("คู่มือและรายงาน Steam","Steam guide and reports"));source.href="https://steamcommunity.com/sharedfiles/filedetails/?id=2948321869";source.target="_blank";source.rel="noopener noreferrer";
 const community=el("a",tr("รายงานผู้เล่น Reddit","Player reports on Reddit"));community.href="https://www.reddit.com/r/pathofexile/comments/1v61ip0/dont_bother_trying_to_complete_the_all_ears/";community.target="_blank";community.rel="noopener noreferrer";
 const latest=el("a",tr("รายงานใหม่ 3.30 (Reddit)","New 3.30 reports (Reddit)"));latest.href="https://www.reddit.com/r/pathofexile/comments/1xvkrni/does_anyone_know_if_the_all_earsno_stone_unturned/";latest.target="_blank";latest.rel="noopener noreferrer";
 actions.append(button,source,community,latest);card.append(actions,el("small",tr("หลักฐานระดับรายงานผู้เล่น ไม่ใช่ผลตรวจจาก GGG · รายงาน Standard ที่ทำสำเร็จในสัปดาห์นี้ไม่ยืนยันว่าครบในลีก 3.30","Community observations, not official GGG validation. A Standard completion reported this week does not certify the 3.30 league."),"hubSubtle"));return card;
}
function renderSummary(){
 const target=$("hubStats");
 if(!$("hubAdvancedDashboard").open)return;
 target.replaceChildren();
 const marked=Object.keys(names).reduce((sum,type)=>sum+activeProgress(type),0),overall=Object.values(activeTotals).reduce((a,b)=>a+b,0);
 const hero=el("div",undefined,"hubMissionTotal");
 const intro=el("div",undefined,"hubMissionHeading");
 intro.append(el("strong",tr("เป้าหมาย: บันทึกสิ่งที่ทำจริงใน 4 Achievement","Goal: record actual progress for four tracked achievements")),el("span",tr("ติ๊กเฉพาะสิ่งที่เก็บแล้วในเกม และเทียบยอด Achievement จริงอีกครั้ง · เว็บไม่ตรวจให้อัตโนมัติ","Mark only items you have collected in-game, then compare actual achievement counts. This site cannot detect your game progress."),"hubSubtle"));
 const score=el("div",undefined,"hubMissionScore");
 score.append(el("b",marked+" / "+overall),el("span",Math.floor(marked/overall*100)+tr("% ที่บันทึกในเว็บ","% marked in this guide")));
 score.append(el("small",tr("Locomancer: 89 Waypoint จากฐานเดิม + Karui Shores แยกอีก 1 จุด = 90 ตาม Wiki · ยังต้องเทียบกับตัวนับเกม 3.30","Locomancer: 89 legacy-mapped Waypoints + one separate Karui Shores mark = the Wiki's 90. Verify the 3.30 in-game counter.")));
 const bar=el("progress");bar.max=overall;bar.value=marked;bar.setAttribute("aria-label",tr("ความคืบหน้า 4 Achievement ที่บันทึกไว้ในเว็บ","Progress marked for four tracked achievements"));hero.append(intro,score,bar);

 if(rulerChoice()==="Tasuni"){
   const integrity=el("div",undefined,"hubBranchWarning");integrity.dataset.rulerIntegrity="Tasuni";
   integrity.append(el("strong",tr("ข้อมูลไม่ครอบคลุมทางเลือก Tasuni ของ Act 9","Act 9 Tasuni branch is not represented in the legacy tracker")),
   el("p",tr("ตัวละครนี้เลือก Tasuni แต่ All Ears #443/#444 มาจากเส้นทาง Irasha · แม้ติ๊กครบ 484/484 ก็ยังไม่ยืนยันว่าเก็บครบจริง","This character chose Tasuni, but All Ears #443/#444 are from the Irasha path. Even 484/484 manual checks cannot certify completion.")));
   hero.append(integrity);
 }
 const snapshots=journeyScopes.map(scopeSnapshot);
 const first=snapshots.find(x=>x.done<x.all);
 const next=el("div",undefined,"hubMissionNext");next.dataset.missionScope="selected";
 const scope=journeyScopes.includes(state.routeAct)?state.routeAct:"1";
 const selected=snapshots.find(x=>x.scope===scope);
 const left=selected?selected.all-selected.done:0;
 const text=el("span",undefined);
 if(scope==="Epilogue"){
  text.append(el("strong",tr("Epilogue · Karui Shores","Epilogue · Karui Shores")+" · "+selected.done+" / 1"),el("small",karuiMarked()?tr("บันทึกแล้ว · ตรวจตัวนับ Locomancer ในเกม","Marked · verify the in-game Locomancer counter"):tr("ยังไม่ได้บันทึก · ตรวจ Waypoint ในเกมก่อนติ๊ก","Not marked · check the in-game Waypoint first")));
  const jump=el("button",tr("เปิดจุดตรวจ Karui Shores","Open Karui Shores check"));jump.type="button";jump.onclick=()=>openJourneyScope(scope);next.append(text,jump);
 }else if(selected){
  text.append(el("strong",tr("กำลังดู: ","Viewing: ")+scopeName(scope)+" · "+selected.done+" / "+selected.all),
    el("small",left?tr("ยังไม่ได้ทำเครื่องหมาย ","Not yet marked: ")+left+tr(" รายการในพื้นที่นี้"," items in this area"):tr("ติ๊กครบในพื้นที่นี้ · ตรวจยอดในเกมก่อนเดินต่อ","All marked in this area · verify in-game progress")));
  const phases=window.POE_STEAM_WALK?.acts?.[scope]||[];
  const checked={ears:new Set(entries("ears")),lore:new Set(entries("lore")),waypoints:new Set(entries("waypoints")),sidequests:new Set(entries("sidequests"))};
  const fields={ears:"dialogueIds",lore:"loreIds",waypoints:"waypointIds",sidequests:"sidequestIds"};
  const confirmedStages=currentReview().confirmedStages||{};
  const pendingIndex=phases.findIndex(p=>(p.requiresManualConfirmation&&confirmedStages[scope+":"+p.id]!==true)||Object.entries(fields).some(([type,key])=>(p[key]||[]).some(id=>!checked[type].has(id))));
  if(left&&pendingIndex>=0){
    const phase=phases[pendingIndex];
    text.append(el("small",tr("ช่วงที่ควรตรวจต่อ: ","Next step to review: ")+(descEN()?(phase.headingEN||phase.place):phase.heading),"hubMissionPhase"));
    const risk=phases.find((p,i)=>i<=pendingIndex&&p.stop&&((p.stopIds||[]).some(id=>!checked.ears.has(id))||(p.stopWaypointIds||[]).some(id=>!checked.waypoints.has(id))||(p.requiresManualConfirmation&&confirmedStages[scope+":"+p.id]!==true)));
    if(risk)text.append(el("small",tr("มีจุด STOP ที่ยังไม่ตรวจ: ","Unchecked STOP checkpoint: ")+(descEN()?(risk.stopEN||risk.headingEN):risk.stop),"hubMissionRisk"));
  }
  const jump=el("button",left?tr("เปิดช่วงที่ต้องทำต่อ","Open next quest step"):tr("ตรวจรายการในพื้นที่นี้","Review this area"));jump.type="button";
  jump.onclick=()=>{openJourneyScope(scope,pendingIndex>=0?pendingIndex:undefined);focusQuest();};
  next.append(text,jump);
 }else next.append(el("strong",tr("ยังไม่พบพื้นที่ที่เลือก","No selected area found")));
 hero.append(next);
 if(first&&first.scope!==scope){
  const earliest=el("div",undefined,"hubFirstMissing");earliest.dataset.firstMissing=first.scope;
  earliest.append(el("span",tr("จุดค้างแรกของทั้งเส้นทาง: ","Earliest unchecked area across the route: ")+scopeName(first.scope)+tr(" · เหลือ "," · remaining ")+(first.all-first.done)),
    el("button",tr("กลับไปตรวจจุดแรก","Review earliest incomplete area")));
  const go=earliest.querySelector("button");go.type="button";go.onclick=()=>openJourneyScope(first.scope);
  hero.append(earliest);
 }else if(!first){
  hero.append(el("p",tr("ติ๊กครบทุกช่องแล้ว แต่ยังต้องเทียบยอด Achievement กับเกมจริง","All manual checklist entries are checked; verify actual achievements in-game."),"hubSubtle"));
 }
 hero.append(fairgravesCurrentRisk());
 const sourceAlert=el("details",undefined,"hubEvidencePanel hubGlobalEvidence");
 sourceAlert.dataset.evidenceScope="global";
 const sourceTitle=el("summary");sourceTitle.append(el("strong",tr("ตรวจข้อมูลที่อาจทำให้พลาด: Waypoint / Bandits / Vaal","Check potentially missable steps: Waypoints / Bandits / Vaal")),
 el("small",tr("ข้อมูลเดิมบางส่วนไม่ตรงกับเวอร์ชันใหม่ · เปิดอ่านก่อนทำตาม","Some old instructions may be obsolete · review before following")));
 sourceAlert.append(sourceTitle);
 const sourceBody=el("div",undefined,"hubEvidenceBody");
 [
 [tr("Locomancer: ฐานข้อมูลเดิม 91 Waypoints แต่ PoE Wiki ระบุว่าเคยแก้ Achievement ให้ใช้ 90 จุดแล้ว และตั้งแต่ 3.25 Waypoint จะเปิดเองเมื่อเดินผ่าน · ยังไม่ได้ยืนยันยอดจริงจากเกม 3.30","Locomancer: this tracker contains 91 legacy Waypoints; PoE Wiki documents a later 90-waypoint requirement and automatic activation since 3.25. The live 3.30 waypoint count is not independently certified."),"https://www.poewiki.net/wiki/Waypoint"],
 [tr("Vaal Side Area: แพตช์ 3.30 นำ Vaal Side Areas ออกจาก Maps แล้ว อย่าใช้วิธีฟาร์มผ่าน Map Device แบบเก่า ให้ตรวจพื้นที่ใน Campaign และ Lore ที่พบจริงก่อนติ๊ก","Vaal Side Areas no longer appear in Maps as of 3.30. Do not follow old Map Device farming instructions; verify Campaign areas and actual lore before marking."),"https://www.pathofexile.com/forum/view-thread/4013680"],
 [tr("Act 2: Wiki ให้คุย Bandits ก่อน Ancient Seal แต่คู่มือ Steam (ชื่อ 3.30; อัปเดต 29 พ.ย. 2026) ห้ามทั้งคุยและฆ่าจนกว่า The Darkness จะเกิด · ไม่มีวิธีที่รับรองกับ 3.30","Act 2: Wiki says TALK before Ancient Seal; Steam guide (titled 3.30; updated 29 Nov 2026) explicitly forbids TALKING or killing until The Darkness. The conflict has no 3.30-certified resolution."),"https://www.poewiki.net/wiki/Guide:All_Ears_achievement"]
 ].forEach(([copy,url])=>{const p=el("p",copy),a=el("a",tr("ดูแหล่งอ้างอิง","View source"));a.href=url;a.target="_blank";a.rel="noopener noreferrer";p.append(document.createTextNode(" · "),a);sourceBody.append(p);});
 sourceAlert.append(sourceBody);hero.append(sourceAlert);
 const prep=el("details",undefined,"hubRunPreflight");prep.dataset.preflight="achievement-100";
 prep.append(el("summary",tr("เช็กก่อนเริ่ม · จุดที่อาจพลาดและข้อจำกัดของแพตช์","Before you start · missable steps and patch limitations")));
 const checklist=el("ul",undefined);
 [[ "Ruthless: คู่มือ PoE Wiki ระบุว่า Vaal Side Area ไม่เกิดในโหมดนี้ จึงไม่ควรใช้เส้นทางนี้เป็นหลักฐานว่าจะเก็บ No Stone Unturned ครบ", "Ruthless: the PoE Wiki says Vaal Side Areas do not spawn in this mode. This route cannot certify No Stone Unturned here." ],
 [ "Act 1: มีรายงานว่า Fairgraves อาจคุยไม่ได้ในแพตช์ 3.29 ทำให้ All Ears ขาดหัวข้อ #34–38 · ยังไม่มีผลตรวจเกม 3.29 ครบทุกสถานะ", "Act 1: Fairgraves dialogue #34–38 was reportedly unavailable in patch 3.29; the issue is not fully reproduced across all 3.29 character states." ],
 [ "Act 2: Wiki ให้คุยก่อน Seal; คู่มือ Steam (ชื่อ 3.30; อัปเดต 29 พ.ย. 2026) ห้ามทั้งคุยและฆ่าก่อน The Darkness · สองคำสั่งทำพร้อมกันไม่ได้ ต้องอ่านจุดตรวจและรับความเสี่ยงก่อนเปิด Seal", "Act 2: Wiki says talk before Seal; Steam guide (titled 3.30; updated 29 Nov 2026) explicitly forbids both talking and killing before The Darkness. These conflict; review the risk before opening Seal." ],
 [ "เปิด Quest Log และหน้า Achievement ในเกมเพื่อเทียบยอดจริง · เครื่องหมายในเว็บเป็นเพียงบันทึกของคุณ", "Open the in-game Quest Log and Achievement panel to compare real counts. Website checkmarks are manual notes, not game verification." ]].forEach(([th,en])=>checklist.append(el("li",tr(th,en))));
 prep.append(checklist);
 const link=el("a","PoE Wiki: Ruthless mode");link.href="https://www.poewiki.net/wiki/Ruthless_mode";link.target="_blank";link.rel="noopener noreferrer";
 prep.append(link);hero.append(prep);
 const roadmap=el("details",undefined,"hubMissionRoadmap");
 roadmap.append(el("summary",tr("ดูรายการที่ต้องเก็บทั้งหมด: Act 1–10 / Labyrinth / Vaal / Epilogue","See all remaining tasks: Acts 1–10 / Labyrinth / Vaal / Epilogue")));
 const list=el("div",undefined,"hubMissionStages");
 for(const s of snapshots){
   const b=el("button",undefined,"hubMissionStage");b.type="button";b.dataset.scope=s.scope;
   b.append(el("strong",scopeName(s.scope)),el("span",s.done+" / "+s.all+(s.done===s.all?tr(" · ติ๊กครบแล้ว"," · all marked"):tr(" · เหลือ "," · remaining ")+(s.all-s.done))));
   b.onclick=()=>openJourneyScope(s.scope);list.append(b);
 }
 roadmap.append(list);hero.append(roadmap);
 target.append(hero);
 Object.keys(names).forEach(k=>{const card=el("button",undefined,"hubStat");card.type="button";card.setAttribute("aria-label",tr("เปิดรายการ ","Open list for ")+names[k]);const count=activeProgress(k);
 card.append(el("span",names[k]),el("b",count+" / "+activeTotals[k]),el("span",count===activeTotals[k]?tr("ติ๊กครบ · ตรวจยอดในเกม","All marked · verify in-game"):tr("เหลือ ","Remaining: ")+(activeTotals[k]-count)));card.onclick=()=>openTab(k);target.append(card);});
}
function findRelevantStage(type,x){
 const stages=window.POE_STEAM_WALK?.acts?.[String(x.act)]||[];
 const field={ears:"dialogueIds",lore:"loreIds",waypoints:"waypointIds",sidequests:"sidequestIds"}[type];
 if(!field)return null;
 const index=stages.findIndex(p=>(p[field]||[]).includes(x.id));
 return index<0?null:{index,phase:stages[index]};
}
function itemGuide(type,item){
 const original=window.POE_ITEM_DESCRIPTIONS?.get(type,item,type==="ears"&&item.act===2?getSafety():undefined);
 const guide=descEN()?LANG.englishHelp(type,item,original):original;
 const notes={
  "lore:28":tr("สำรวจ Sailor's Skin ใน The Cavern of Wrath ก่อน Merveil","Find Sailor's Skin in The Cavern of Wrath before Merveil."),
  "lore:29":tr("Damp Diary อยู่ใน Merveil's Lair และอาจอ่านหลังจัดการ Merveil ได้","Damp Diary is in Merveil's Lair and may be read after Merveil."),
  "waypoints:3":tr("ฟัง Bestel: Undead Rhoas (ID 21) ก่อนเข้า The Submerged Passage","Hear Bestel: Undead Rhoas (ID 21) before entering The Submerged Passage."),
  "waypoints:9":tr("ตรวจ Waypoint บนเส้นทางก่อนสู้ Merveil; ชื่อในรายการเดิมคือ Merveil's Caverns","Check the waypoint before Merveil; the legacy label is Merveil's Caverns."),
  "waypoints:10":tr("ตรวจ The Southern Forest ระหว่างเดินทางจาก Act 1 ไป Forest Encampment","Check The Southern Forest on the route from Act 1 to Forest Encampment."),
  "waypoints:14":tr("ตรวจ Waypoint ที่ The Crossroads พร้อม Etchings on Wood I–IV","Check The Crossroads waypoint and Etchings on Wood I–IV."),
  "waypoints:18":tr("ตรวจ The Northern Forest ระหว่างทางไป The Caverns","Check The Northern Forest on the way to The Caverns."),
  "waypoints:20":tr("ตรวจ The Caverns ก่อนสู้ Vaal Oversoul","Check The Caverns before Vaal Oversoul."),
  "waypoints:27":tr("ตรวจ The Solaris Temple Level 1 ก่อนไป Level 2","Check The Solaris Temple Level 1 before reaching Level 2."),
  "waypoints:34":tr("ตรวจ The Sceptre of God ก่อนสู้ Dominus","Check The Sceptre of God before Dominus."),
  "sidequests:2":tr("แวะ The Flooded Depths สำหรับ The Dweller of the Deep","Take the The Flooded Depths detour for The Dweller of the Deep."),
  "sidequests:3":tr("ตรวจบทสนทนา Fairgraves และ Bestel #34–38 ก่อนทำ The Marooned Mariner; สถานะ 3.29 ยังไม่ยืนยัน","Review Fairgraves and Bestel #34–38 before completing The Marooned Mariner; the 3.29 status remains unverified."),
  "sidequests:4":tr("ฟัง Silk: The Great White Beast (ID 57) ก่อนทำเควสต์สำเร็จ","Hear Silk: The Great White Beast (ID 57) before completing the quest."),
  "sidequests:7":tr("ตรวจ Fairgraves: Introduction (ID 142) แยกจากการทำ A Swig of Hope สำเร็จ","Check Fairgraves: Introduction (ID 142) separately from completing A Swig of Hope.")
 };
 const note=(type==="lore"&&item.id>=32&&item.id<=35)?tr("ตรวจ Etchings on Wood I–IV ที่ The Crossroads ทีละรายการ","Check Etchings on Wood I–IV individually at The Crossroads."):notes[type+":"+item.id];
 return {original,guide:note?{...guide,location:[guide?.location,note].filter(Boolean).join(" · ")}:guide};
}
function reportDraft(type,id,act,phase){
 return "Type: "+type+"\nID: "+(id??"n/a")+"\nAct: "+(act??"n/a")+"\nStep: "+(phase??"n/a")+"\nLanguage: "+LANG.get().description+"\nRevision: "+(document.querySelector('meta[name="poe-revision"]')?.content||"issue-30")+"\n\nProblem type: \nDescription (optional): \nEvidence URL (optional): ";
}
function reportLink(type,id,act,phase){
 const link=el("a",tr("รายงานข้อมูลผิด (ต้องเข้าสู่ระบบ GitHub)","Report an issue (GitHub login required)"),"hubReport");
 const url=new URL("https://github.com/zatanz/ggg/issues/new");
 url.searchParams.set("title","[PoE All Ears R13.1] "+type+" "+(id??phase));
 url.searchParams.set("body",reportDraft(type,id,act,phase));
 link.href=url.toString();link.target="_blank";link.rel="noopener noreferrer";return link;
}
function reportCopyDraft(type,id,act,phase){
 // Copy-only feedback: no account, character identity, or network transmission.
 const panel=el("details",undefined,"hubFeedbackDraft");
 panel.dataset.feedbackDraft="true";
 panel.append(el("summary",tr("ส่งฟีดแบ็กทางอื่น · คัดลอกข้อมูลเควสต์","Share feedback elsewhere · copy quest details")));
 const hint=el("p",tr("คัดลอกไปส่งใน Discord หรือช่องทางที่คุณเลือก ข้อมูลไม่ถูกส่งโดยอัตโนมัติ","Paste this into Discord or a channel of your choice. Nothing is submitted automatically."),"hubSubtle");
 const draft=el("textarea");draft.readOnly=true;draft.rows=8;draft.value=reportDraft(type,id,act,phase);
 draft.setAttribute("aria-label",tr("ข้อความรายงานที่คัดลอกได้","Copyable feedback report"));
 const copy=el("button",tr("คัดลอกข้อความ","Copy report text"));copy.type="button";copy.dataset.copyFeedback="true";
 const status=el("small",undefined,"hubSubtle");status.setAttribute("role","status");
 copy.onclick=async()=>{
  draft.focus();draft.select();
  try{
   if(!navigator.clipboard?.writeText)throw new Error("Clipboard API unavailable");
   await navigator.clipboard.writeText(draft.value);
   status.textContent=tr("คัดลอกแล้ว · นำไปวางในช่องทางที่ต้องการ","Copied. Paste into your preferred channel.");
  }catch(_){
   status.textContent=tr("เลือกข้อความแล้ว · กด Cmd+C หรือ Ctrl+C เพื่อคัดลอก","Text selected. Press Cmd+C or Ctrl+C to copy.");
  }
 };
 panel.append(hint,draft,copy,status);return panel;
}
function itemCheckbox(type,x,done,{original,guide},inlineTask){
 const box=el("input"),canonical=type==="ears"?String(x.npc).replace(/^Lily Roth/,"Lilly Roth")+" — "+x.dialog:type==="lore"&&x.id===73?"Bronze Plaque — The Just Goddess":x.name;
 box.type="checkbox";box.checked=done;
 box.dataset.trackType=type;box.dataset.trackId=String(x.id);
 box.setAttribute("aria-label",(done?tr("ยกเลิกเครื่องหมายว่าเก็บแล้ว — ","Unmark collected — "):tr("ทำเครื่องหมายว่าเก็บแล้ว — ","Mark as collected — "))+canonical);
 box.addEventListener("change",()=>{
   const restoreFocus=document.activeElement===box;
   if(type==="ears"&&box.checked&&[441,442,443,444].includes(x.id)&&rulerChoice()==="Tasuni"){
     box.checked=false;
     alert(tr("ตัวละครนี้เลือก Tasuni แต่รายการนี้เป็นทาง Irasha โปรดตรวจบทสนทนาในเกมและอย่าติ๊กแทนทางเลือกอื่น","This character chose Tasuni. This record belongs to the Irasha branch; check the in-game dialogue and do not mark it as a substitute."));
     return;
   }
   if(type==="ears"&&box.checked&&original?.caution&&!confirm(tr("หัวข้อนี้มีเงื่อนไขที่อาจพลาดได้ (อ้างอิงคู่มือเก่า ยังไม่ยืนยันแพตช์ 3.29):\\n","This dialogue may be missable (historical guide, not patch 3.29-verified):\\n")+(guide?.caution||original.caution)+"\\n\\n"+tr("ฟังหัวข้อนี้ในเกมจบแล้วใช่ไหม?","Did you finish listening to this topic in-game?"))){box.checked=false;return;}
   const wasChecked=box.checked;
   if(!writeMarks(type,x.id,wasChecked)){box.checked=done;return;}
   if(inlineTask){
     state.steamFocusByAct[inlineTask.act]=inlineTask.index;
     lastInlineMark={...inlineTask,type,id:x.id};
     rememberRoutePosition();
   }
   refresh();
   if(restoreFocus){
     const next=inlineTask?document.querySelector('#hubView .hubInlineCurrentChecklist input'):null;
     const same=[...document.querySelectorAll('#hubView input[data-track-type="'+type+'"][data-track-id="'+x.id+'"]')];
     const visible=same.find(node=>node.getClientRects().length>0);
     const advance=inlineTask?(document.querySelector('#hubView [data-inline-advance="true"]')||
       document.querySelector('#hubView [data-inline-undo]')):null;
     const target=next||advance||visible;
     if(target){
       target.focus({preventScroll:true});
       target.scrollIntoView({block:"nearest"});
     }
   }
 });
 return box;
}
function itemCard(type,x){
 const done=entries(type).includes(x.id),details=itemGuide(type,x),{original,guide}=details;
 const row=el("div",undefined,"hubItem"+(done?" done":"")),box=itemCheckbox(type,x,done,details),info=el("div",undefined,"hubText");
 row.dataset.state=done?"done":"todo";
 const shown=label(x,type),canonical=type==="ears"?x.npc+" — "+x.dialog:x.name;
 const name=el("label",shown,"hubName");box.id="hubItemLabel"+(++itemLabelSequence);name.htmlFor=box.id;
 if(LANG.get().names==="th"&&shown!==canonical){name.title=canonical;const originalName=el("small",canonical,"hubCanonicalName");originalName.lang="en";info.append(name,originalName);}else info.append(name);
 const meta=el("div",undefined,"hubCompactMeta");
 const priorityText=type==="ears"&&original?.caution?tr("ต้องฟังก่อนเดินเรื่องต่อ","Check before advancing"):type==="sidequests"?tr("เควสต์รอง · ต้องทำให้จบ","Side quest · finish it"):tr("เก็บรายการนี้ในเกม","Collect this in-game");
 meta.append(el("span",priorityText,"hubPriority"+(type==="ears"&&original?.caution?" hubUrgent":"")));
 if(type==="sidequests"){const reward=rewardsByQuest.get(String(x.act)+"|"+x.name);if(reward)meta.append(el("span",tr("รางวัล: ","Reward: ")+reward.reward,"hubRewardPreview"));}
 info.append(meta);
 if(type==="ears"&&guide?.caution)info.append(el("div",tr("ก่อนเดินเรื่องต่อ: ","Before advancing: ")+guide.caution,"hubRisk"));
 else if(type==="ears"&&(window.POE_WORKBOOK_WARNINGS?.wikiRows||[]).includes(getRisk({type:"ears",id:x.id,act:x.act})?.wikiRow))
   info.append(el("div",tr("ไฟล์ Excel ติด WARNING แต่ยังต้องตรวจเงื่อนไขจากต้นทาง","Historical spreadsheet flag: verify quest conditions in the source before advancing"),"hubRisk hubWorkbookRisk"));
 if(guide){
   const detail=el("details",undefined,"hubItemHelp"),head=el("summary",tr("ทำอย่างไร · ทำตอนไหน · ตรวจจากที่ไหน","What to do · When · Source")),body=el("div",undefined,"hubItemHelpBody");detail.append(head);
   function fact(title,value){if(!value)return;const line=el("div",undefined,"hubFact");line.append(el("strong",title),el("span",value));body.append(line);}
   fact(tr("ต้องทำอะไร","What to do"),guide.action);fact(tr("ไปที่ไหน / หาใคร","Where / who"),guide.location);fact(tr("ทำได้เมื่อไร","When it becomes available"),guide.unlock);fact(tr("อย่าเพิ่งทำอะไร","Before you move on"),guide.caution);fact(tr("ข้อมูลเพิ่มเติม","More information"),guide.tip);
   const linked=findRelevantStage(type,x);
   if(linked){
     const text=descEN()?(linked.phase.headingEN||"Route step "+(linked.index+1)):linked.phase.heading;
     fact(tr("อยู่ในช่วงเควสต์","Related quest stage"),"Act "+x.act+" · "+(linked.index+1)+". "+text);
     const open=el("button",tr("ดูขั้นตอนของช่วงนี้","Open this quest step"),"hubOpenLinkedStage");
     open.type="button";open.dataset.openStage=linked.phase.id;open.dataset.linkedAct=String(x.act);
     open.onclick=()=>{
       openJourneyScope(String(x.act),linked.index);
       focusQuest();
     };
     body.append(open);
   }
   if(type==="sidequests"){const reward=rewardsByQuest.get(String(x.act)+"|"+x.name);if(reward)fact(tr("รางวัลเควสต์","Quest reward"),reward.reward+" · "+tr("ข้อมูลเก่า ไม่ใช่รางวัล Achievement","Historical reward, not an achievement unlock"));}
   if(descEN()&&original?.caution){
      const thai=el("details",undefined,"hubOriginalThai");thai.lang="th";
      thai.append(el("summary","Original Thai source warning"),el("p",original.caution));body.append(thai);
   }
   if(!guide.detailsKnown)body.append(el("p",tr("ยังไม่มีรายละเอียดเงื่อนไขรายรายการที่ยืนยันกับเกม 3.29","Exact conditions have not been verified in-game for patch 3.29"),"hubUnverifiedText"));
   const source=el("a",tr("ดูแหล่งอ้างอิง","Open source"));source.href=guide.source;source.target="_blank";source.rel="noopener noreferrer";
   body.append(el("p",tr("ข้อมูลจากคู่มือเก่า · ยังไม่รับรองครบทุกกรณีของ 3.29","Historical source · not fully verified for 3.29"),"hubSubtle"),source);detail.append(body);info.append(detail);
 }
 info.append(reportLink(type,x.id,x.act,findRelevantStage(type,x)?.phase.id));
 row.append(box,info,el("span",done?tr("เก็บแล้ว","Done"):tr("ยังไม่เก็บ","To do"),"hubItemState"));
 return row;
}
function filterRows(type,act){const done=new Set(entries(type)),query=state.search.toLowerCase();return records(type,act).filter(x=> (state.status==="all"||(state.status==="done"?done.has(x.id):!done.has(x.id)))&&(!query||(LANG.bilingualIndex(type==="ears"?x.dialog:x.name)+" "+label(x,type)+" "+area(x,type)+" "+(window.POE_ITEM_DESCRIPTIONS?.get(type,x,type==="ears"&&x.act===2?getSafety():undefined)?.action||"")+" "+(window.POE_ITEM_DESCRIPTIONS?.get(type,x)?.caution||"")).toLowerCase().includes(query)));}
function addList(target,type,act,max,compact=false){const list=filterRows(type,act),shown=max?list.slice(0,max):list;
if(!compact){const heading=el("div",undefined,"hubInlineRow");heading.append(el("h3",categoryName(type)),el("span",list.length+tr(" รายการที่แสดง"," visible entries"),"hubSubtle"));target.append(heading);}
if(!list.length){target.append(el("div",tr("ไม่มีรายการตามตัวกรอง","No matching items"),"hubEmpty"));return;}
const container=el("div",undefined,"hubList");let oldArea="";
shown.forEach(x=>{
if(state.tab==="route"&&type!=="ears"&&type!=="sidequests"){const group=area(x,type);if(oldArea!==group){container.append(el("div",group,"hubGroup"));oldArea=group;}}
container.append(itemCard(type,x));});target.append(container);
if(shown.length<list.length){const more=el("button",tr("ดูเพิ่มอีก ","Show ")+(list.length-shown.length)+tr(" รายการ"," more items"),"hubShowMore");more.onclick=()=>{state.limit=1000;renderView();};target.append(more);}}
function section(title){const d=el("section",undefined,"hubSection");d.append(el("h2",title));return d;}
function renderActRewards(act){
const group=rewardIndex.find(x=>String(x.act)===String(act));if(!group||!group.quests.length)return null;
const chapter=el("details",undefined,"hubChapter hubRewards");chapter.dataset.extra="rewards";
const summary=el("summary"),heading=el("span",undefined,"hubChapterTitle");
const major=group.quests.filter(q=>q.type==="passive"||q.type==="refund").length;
heading.append(el("strong",tr("รางวัลเควสต์ใน Act นี้","Quest rewards in this Act")),el("small",major+tr(" เควสต์ให้ Passive/Refund Point · "," quests grant Passive / Refund Points · ")+group.quests.length+tr(" เควสต์ในฐานข้อมูล"," quests in the historical reward index")));
summary.append(heading,el("span",tr("เปิดดูรางวัล","View rewards"),"hubChapterCount"));chapter.append(summary);
const content=el("div",undefined,"hubChapterBody");
content.append(el("p",tr("แสดงรางวัลตามเควสต์ (ข้อมูลอ้างอิงเดิม) · ไม่ใช่รายการที่นับใน Achievement · คำว่า ควรเก็บ หมายถึงรางวัล Passive/Refund Point ไม่ได้ยืนยันว่าเป็นเควสต์จำเป็นต่อเนื้อเรื่อง","Historical quest rewards are listed for convenience and do not count as achievement checklist entries. Useful means it grants Passive or Refund Points, not that the quest is mandatory for story progression."),"hubSubtle"));
const list=el("div",undefined,"hubRewardList");
for(const q of [...group.quests].sort((a,b)=>Number(["passive","refund","choice"].includes(b.type))-Number(["passive","refund","choice"].includes(a.type)))){
const card=el("div",undefined,"hubRewardRow"),title=el("div",undefined,"hubRewardName");
title.append(el("strong",q.name),el("span",rewardPriority(q),"hubRewardKind"));
card.append(title,el("p",q.reward,"hubRewardText"));
const achievement=collections.sidequests.some(item=>String(item.act)===String(act)&&item.name===q.name);
card.append(el("p",achievement?tr("จำเป็นต่อ No Loose Ends · เมื่อทำเควสต์นี้สำเร็จ ให้ทำเครื่องหมายในหมวดเควสต์รอง","Tracked by No Loose Ends · mark the side-quest checklist only after finishing the quest"):tr("ไม่อยู่ในรายการ No Loose Ends ที่ใช้อ้างอิง · ไม่ได้หมายความว่าข้ามเควสต์เนื้อเรื่องได้","Not in the historical No Loose Ends checklist · this does not mean you can skip a story quest"),"hubSubtle"));
list.append(card);}
content.append(list);
const source=el("a",tr("ตรวจรางวัลตามแพตช์จาก PoE Wiki","Check current quest rewards on PoE Wiki"));source.href=window.POE_QUEST_REWARDS.source;source.target="_blank";source.rel="noopener noreferrer";content.append(source);chapter.append(content);return chapter;
}
function criticalPanel(act){
 const all=window.POE_CRITICAL_CHECKPOINTS;
 const stages=all?.acts?.[act]||[];
 if(!stages.length)return null;
 const section=el("section",undefined,"hubCritical");
 section.dataset.criticalAct=act;
 const title=el("div",undefined,"hubCriticalTitle");
 title.append(el("h3",tr("ก่อนเดินเควสต์ต่อ · จุดที่อาจพลาด","Before advancing · missable dialogue checkpoints")),el("p",tr("กลุ่มจุดเสี่ยงจากคู่มือปี 2025 · แต่ละบทสนทนาอาจเปิดคนละช่วง ให้ดูเงื่อนไขรายบรรทัดก่อนทำ · ไม่ใช่ลำดับเดินเควสต์ครบทุกเส้นทาง และยังไม่รับรอง 3.30","Historical 2025 risk groups. Individual dialogue topics can unlock at different quest stages; check each condition before acting. This is not a patch 3.30-certified complete route."),"hubSubtle"));
 section.append(title);
 const already=new Set(entries("ears"));
 const sorted=[...stages]; // Preserve authored stage/source grouping; urgency is a label, never reorders quest timing.
 const riskLeft=sorted.filter(s=>!s.ids.every(id=>already.has(id))).length;
 section.append(el("div",tr("ยังมี ","Still unchecked: ")+riskLeft+" / "+stages.length+tr(" กลุ่ม (ติ๊กเองในเว็บ)"," historical checkpoint groups · manual marks only"),"hubCriticalCount"));
 const index=Math.max(0,Math.min(stages.length-1,Number(state.focusByAct[act])||0));
 state.focusByAct[act]=index;
 const nav=el("div",undefined,"hubStepNavigator");
 const position=el("div",tr("ขั้นตรวจ ","Checkpoint ")+(index+1)+" / "+stages.length,"hubStepPosition");
 const select=el("select");select.setAttribute("aria-label",tr("เลือกขั้นตรวจสำคัญ","Select historical risk checkpoint"));
 stages.forEach((stage,i)=>{const eng=window.POE_CRITICAL_LANGUAGE?.acts?.[stage.id];const option=el("option",(i+1)+". "+(descEN()&&eng?eng[0]:stage.heading));option.value=String(i);select.append(option);});
 select.value=String(index);
 select.onchange=()=>{state.focusByAct[act]=Number(select.value);renderView();};
 const previous=el("button",tr("ก่อนหน้า","Previous")),next=el("button",tr("ถัดไป","Next"));
 previous.type="button";previous.disabled=index===0;next.type="button";next.disabled=index===stages.length-1;
 previous.onclick=()=>{state.focusByAct[act]=index-1;renderView();};
 next.onclick=()=>{state.focusByAct[act]=index+1;renderView();};
 nav.append(position,select,previous,next);section.append(nav);
 const idToEntry=new Map(E.items.map(x=>[x.id,x]));
 for(const stage of [sorted[index]]){
  const n=stage.ids.filter(id=>already.has(id)).length;
  const en=descEN()?window.POE_CRITICAL_LANGUAGE?.acts?.[stage.id]:null;
  const details=el("details",undefined,"hubCheckpoint");details.dataset.stage=stage.id;
  details.open=true;
  const summary=el("summary"),heading=el("span",undefined,"hubCheckpointTitle");
  heading.append(el("strong",en?en[0]:stage.heading),el("small",en?en[1]:stage.before));
  const stateText=el("span",n===stage.ids.length?tr("เก็บครบในเว็บ","All marked in this guide"):tr("ยังขาด ","Still unchecked: ")+(stage.ids.length-n),"hubCheckpointState"+(n===stage.ids.length?" complete":""));
  summary.append(heading,stateText);details.append(summary);
  const inside=el("div",undefined,"hubCheckpointBody");
  const rule=stage.stopRule;
  if(rule){
    const missing=rule.requiredIds.filter(id=>!already.has(id));
    const guard=el("div",undefined,"hubStopGate"+(missing.length?" blocked":" reviewed"));
    guard.dataset.stopStage=stage.id;guard.dataset.stopState=missing.length?"hold":"review";
    guard.append(el("strong",missing.length?tr("ยังไม่ควรทำ: ","STOP before: ")+(en?en[2]:rule.action):tr("รายการก่อนผ่านจุดนี้บันทึกครบแล้ว — ตรวจในเกมอีกครั้ง","All required topics are marked · verify in-game before advancing")));
    guard.append(el("p",en?en[1]:rule.note));
    guard.append(el("div",missing.length?tr("ขาดอีก ","Still unchecked: ")+missing.length+tr(" บทสนทนาก่อนผ่านจุดนี้"," dialogues before this transition"):tr("การติ๊กครบไม่รับรองว่าสถานะเควสต์ถูกต้องกับแพตช์ 3.30","Checkmarks do not certify the correct quest state for patch 3.30."),"hubStopPending"));
    inside.append(guard);
  }
  if(stage.sourceConflict){
    const conflict=el("div",undefined,"hubResearchConflict");
    conflict.dataset.conflict=stage.sourceConflict.kind;
    conflict.append(el("strong",tr("ข้อมูลจากสองคู่มือไม่ตรงกัน — ห้ามถือว่าเส้นทางนี้ปลอดภัย","Conflicting sources · do not assume this route is safe")),el("p",en?"PoE Wiki asks you to TALK to every Bandit before the Ancient Seal. Steam guide (titled 3.30; updated 29 Nov 2026) explicitly says DO NOT TALK TO OR KILL a Bandit before The Darkness. The orders conflict; no 3.30 game test resolves which path works.":stage.sourceConflict.summary));
    const steam=el("a",tr("คู่มือ Steam","Steam guide"));steam.href=stage.sourceConflict.sourceA;steam.target="_blank";steam.rel="noopener noreferrer";
    const wiki=el("a","PoE Wiki");wiki.href=stage.sourceConflict.sourceB;wiki.target="_blank";wiki.rel="noopener noreferrer";
    const refs=el("div",undefined,"hubConflictLinks");refs.append(steam,wiki);conflict.append(refs);inside.append(conflict);
  }
  if(stage.patchAlert){inside.append(el("div",en?(stage.id==="a1-fairgraves"?"Patch 3.29 reports describe Fairgraves dialogue #34–38 as unavailable. Patch 3.29 is unverified; do not mark these topics unless actually heard.":"A historical NPC dialogue availability report exists; patch 3.29 is unverified."):stage.patchAlert,"hubResearchConflict"));if(en){const original=el("details",undefined,"hubOriginalThai");original.lang="th";original.append(el("summary","Original Thai patch report"),el("p",stage.patchAlert));inside.append(original);}}
  inside.append(el("p",en?en[1]:stage.action,"hubCheckpointAction"));
  const detailsWhy=el("details",undefined,"hubCheckpointWhy");
  detailsWhy.append(el("summary",tr("ทำไมต้องระวัง / เงื่อนไขเพิ่มเติม","Why this can be missed / source conditions")),el("p",en?en[3]:stage.risk,"hubCheckpointRisk"));
  inside.append(detailsWhy);
  if(act==="2"&&stage.id==="a2-darkness"){
    const safety=el("details",undefined,"hubCheckpointSafety");
    safety.open=true;
    safety.append(el("summary",tr("บันทึกว่าคุยกับ Bandits / เปิด Ancient Seal แล้ว","Record Bandit conversations / Ancient Seal state")),safetyPanel());
    inside.append(safety);
  }
  const req=el("div",undefined,"hubCheckpointRows");
  for(const id of stage.ids){
    const item=idToEntry.get(id);
    if(!item)continue;
    const line=el("label",undefined,"hubCheckpointRow"),check=el("input"),info=el("span",undefined,"hubCheckpointItemInfo"),name=el("span",label(item,"ears"),"hubCheckpointItemName"),marked=el("span",already.has(id)?tr("ฟังแล้ว","Heard in-game"):tr("ยังไม่ฟัง","Not heard yet"),"hubCheckpointRowState");
    const guide=window.POE_ITEM_DESCRIPTIONS?.get("ears",item,act==="2"?getSafety():undefined);
    const fromSource=getRisk({type:"ears",id,act:Number(act)});
    const displayed=descEN()?LANG.englishHelp("ears",item,guide):guide;
    const condition=displayed?.unlock||(descEN()?"":fromSource?.trigger)||"";
    const caution=displayed?.caution||(descEN()?"":fromSource?.before)||"";
    info.append(name);
    if(condition)info.append(el("small",tr("เปิดเมื่อ: ","Available when: ")+condition,"hubCheckpointRowTrigger"));
    if(caution)info.append(el("small",tr("ต้องตรวจ: ","Do not miss: ")+caution,"hubCheckpointRowWarning"));
    if(!condition&&!caution)info.append(el("small",tr("ยังไม่มีเงื่อนไขรายบรรทัดในไฟล์ต้นทาง · ตรวจคู่มือก่อนเดินต่อ","No verified per-topic trigger is available in the historical source; check before advancing."),"hubCheckpointRowUnknown"));
    check.type="checkbox";check.checked=already.has(id);check.dataset.checkpointId=String(id);
    check.setAttribute("aria-label",tr("ฟังบทสนทนาแล้ว — ","Dialogue heard in-game — ")+label(item,"ears"));
    check.addEventListener("change",()=>{
      const hint=window.POE_ITEM_DESCRIPTIONS?.get("ears",item,act==="2"?getSafety():undefined);
      const displayedHint=descEN()?LANG.englishHelp("ears",item,hint):hint;
      if(check.checked&&hint?.caution&&!confirm(tr("จุดที่อาจพลาดตาม Wiki ปี 2025 (ยังไม่รับรอง 3.29):\n","Missable topic in the 2025 Wiki (not verified for patch 3.29):\n")+(displayedHint?.caution||hint.caution)+"\n\n"+tr("ฟังบทสนทนานี้ในเกมจริงแล้วใช่หรือไม่?","Did you finish listening to this topic in-game?"))){check.checked=false;return;}
      if(writeMarks("ears",id,check.checked))refresh();else check.checked=already.has(id);
    });
    line.append(check,info,marked);req.append(line);
  }
  inside.append(req);
  const reward=rewardsByQuest.get(String(act)+"|"+stage.quest);
  if(reward){inside.append(el("div",tr("เควสต์ที่เกี่ยวข้อง: ","Related quest: ")+stage.quest+tr(" · รางวัลอ้างอิง: "," · historical reward: ")+reward.reward,"hubCheckpointReward"));}
  const ref=el("a",tr("ตรวจเงื่อนไขกับ PoE Wiki","Verify conditions on PoE Wiki"));ref.href=stage.source;ref.target="_blank";ref.rel="noopener noreferrer";
  inside.append(el("p",tr("ข้อมูลปี 2025 · ต้องตรวจซ้ำในเกมตามแพตช์ที่เล่น","2025 historical source · verify dialogue and quest state in your actual patch"),"hubSubtle"),ref);
  if(en){const original=el("details",undefined,"hubOriginalThai");original.lang="th";original.append(el("summary","Original Thai source notes"),el("p",stage.before),el("p",stage.action),el("p",stage.risk));inside.append(original);}
  details.append(inside);
  details.addEventListener("toggle",()=>{if(details.open)criticalOpen.add(stage.id);else criticalOpen.delete(stage.id);});
  section.append(details);
 }
 return section;
}
function postQuestPanel(act){
 const stages=window.POE_CRITICAL_CHECKPOINTS?.postQuest?.[act]||[];
 if(!stages.length)return null;
 const section=el("section",undefined,"hubCritical hubPostQuests");
 section.dataset.postAct=String(act);
 const head=el("div",undefined,"hubCriticalTitle");
 head.append(el("h3",tr("หลังจบเควสต์ · กลับไปคุย NPC","After quest completion · revisit the NPC")),el("p",tr("รายการที่คู่มือปี 2025 ระบุว่าเปิดหลังส่งเควสต์ ไม่ใช่คำเตือนว่าพลาดถาวรหรือเส้นทางที่ตรวจแล้วในแพตช์ 3.29","These 2025 source topics unlock after a quest turn-in. They are not automatically permanently missable and have not been gameplay-verified for patch 3.29."),"hubSubtle"));section.append(head);
 const entriesDone=new Set(entries("ears"));
 const lookup=new Map(E.items.map(x=>[x.id,x]));
 for(const stage of stages){
  const detail=el("details",undefined,"hubCheckpoint hubPostQuest"),summary=el("summary");
  detail.dataset.postStage=stage.id;detail.open=postQuestOpen.has(stage.id);
  const title=el("span",undefined,"hubCheckpointTitle"),en=descEN()?window.POE_CRITICAL_LANGUAGE?.postQuest?.[stage.id]:null;title.append(el("strong",en?en[0]:stage.title),el("small",en?en[1]:stage.timing));
  const complete=stage.ids.every(id=>entriesDone.has(id));
  summary.append(title,el("span",complete?tr("บันทึกแล้ว","Marked in guide"):tr("ยังไม่บันทึก","Not marked yet"),"hubCheckpointState"+(complete?" complete":"")));
  detail.append(summary);
  const body=el("div",undefined,"hubCheckpointBody");
  body.append(el("p",en?en[1]: "หลังจบเควสต์แล้ว ให้กลับไปคุย NPC ตามหัวข้อในรายการด้านล่าง และทำเครื่องหมายเมื่อฟังในเกมจริง","hubCheckpointAction"));
  for(const id of stage.ids){const x=lookup.get(id);if(x)body.append(itemCard("ears",x));}
  const reward=rewardsByQuest.get(String(act)+"|"+stage.quest);
  if(reward)body.append(el("p",tr("รางวัลอ้างอิง ","Historical reward for ")+stage.quest+": "+reward.reward+tr(" · ข้อมูลเก่า ยังไม่รับรอง 3.29"," · not patch 3.29-certified"),"hubCheckpointReward"));
  const link=el("a",tr("ตรวจต้นทางบน PoE Wiki","Check the original PoE Wiki entry"));link.href=stage.source;link.target="_blank";link.rel="noopener noreferrer";
  body.append(link);detail.append(body);
  detail.addEventListener("toggle",()=>{if(detail.open)postQuestOpen.add(stage.id);else postQuestOpen.delete(stage.id)});
  section.append(detail);
 }
 return section;
}

function specialLoreRoute(target,scope){
 const guide=window.POE_SPECIAL_LORE,info=scope==="Labyrinth"?guide?.labyrinth:guide?.vaal;
 if(!info)return;
 const items=records("lore",scope),checked=new Set(entries("lore")),done=items.filter(x=>checked.has(x.id)).length;
 const title=scope==="Labyrinth"?tr("The Labyrinth · เก็บ Lore 10 ชิ้น","The Labyrinth · collect 10 Lore entries"):tr("Vaal Side Areas · เก็บ Lore 16 ชิ้น","Vaal Side Areas · collect 16 Lore entries");
 const panel=section(title);panel.classList.add("hubSpecialRoute");
 const metric=el("div",undefined,"hubActProgress");
 metric.append(el("strong",tr("เก็บแล้ว ","Marked: ")+done+" / "+items.length+tr(" รายการ"," entries")),el("span",tr("รายการเหล่านี้นับรวมใน No Stone Unturned 140 ชิ้น ไม่ใช่ Achievement แยก","These entries count toward No Stone Unturned (140), not a separate achievement"),"hubSubtle"));panel.append(metric);
 const note=el("p",scope==="Labyrinth"?tr("ตรวจตามห้องที่พบจริง ผัง Labyrinth เปลี่ยนได้ จึงไม่ใช่เส้นทางตายตัว","Follow the rooms you actually find; Labyrinth layouts can change, so this is not a fixed path."):tr("Vaal Side Area เกิดแบบสุ่ม ไม่ต้องเก็บตามลำดับ ID ด้านล่างมีทั้ง Vaal Letter และ Research Journal","Vaal Side Areas appear unpredictably. Do not follow ID order; check both Vaal Letters and Research Journals."),"hubSubtle");panel.append(note);
 const steps=el("ol",undefined,"hubSpecialSteps");
 const localizedSteps=descEN()?(info.stepsEN||info.steps):info.steps;
 localizedSteps.forEach((value,i)=>{const li=el("li");li.append(el("span",tr("ขั้น ","Step ")+(i+1),"hubSpecialStepNo"),el("span",value));steps.append(li);});panel.append(steps);
 panel.append(el("div",descEN()?(info.caveatEN||info.caveat):info.caveat,"hubNotice"));
 if(scope==="Vaal")panel.append(el("div",tr("ข้อจำกัดโหมด: PoE Wiki ระบุว่า Vaal Side Areas ไม่เกิดใน Ruthless จึงยังใช้คู่มือนี้รับรอง No Stone Unturned 140 ชิ้นในโหมดนั้นไม่ได้","Mode limitation: the PoE Wiki states that Vaal Side Areas do not appear in Ruthless. This historical guide cannot certify all 140 No Stone Unturned entries in that mode."),"hubResearchConflict"));
 const source=el("a",tr("คู่มือ No Stone Unturned (PoE Wiki)","No Stone Unturned guide (PoE Wiki)"));source.href=guide.source;source.target="_blank";source.rel="noopener noreferrer";
 const refs=el("p",undefined,"hubSubtle");refs.append(tr("อ้างอิง Wiki ปี 2025 · ตรวจชื่อ Lore ที่พบจริงใน 3.29 · ","Historical 2025 Wiki reference · confirm the actual 3.29 lore found · "),source);panel.append(refs);
 function group(id,name,hint,ids,defaultOpen){
  const filtered=ids.map(id=>L.entries.find(x=>x.id===id)).filter(Boolean);
  const n=filtered.filter(x=>checked.has(x.id)).length;
  const chapter=el("details",undefined,"hubChapter hubSpecialGroup");chapter.dataset.specialGroup=id;
  chapter.open=specialOpen.has(id)||(!specialOpen.has(id)&&defaultOpen);
  const sum=el("summary"),labelNode=el("span",undefined,"hubChapterTitle");labelNode.append(el("strong",name),el("small",hint));
  sum.append(labelNode,el("span",n+" / "+filtered.length,"hubChapterCount"));chapter.append(sum);
  const body=el("div",undefined,"hubChapterBody");
  const rows=filtered.filter(x=>state.status==="all"||(state.status==="done"?checked.has(x.id):!checked.has(x.id)))
    .filter(x=>!state.search.trim()||(label(x,"lore")+" "+x.area).toLowerCase().includes(state.search.trim().toLowerCase()));
  if(!rows.length)body.append(el("p",tr("ไม่มีรายการตรงกับตัวกรอง","No matching entries"),"hubEmpty"));
  else{const list=el("div",undefined,"hubList");rows.forEach(x=>list.append(itemCard("lore",x)));body.append(list);}
  chapter.append(body);
  chapter.addEventListener("toggle",()=>{if(chapter.open)specialOpen.add(id);else specialOpen.delete(id);});
  panel.append(chapter);
 }
 if(scope==="Labyrinth"){
  const groups=info.groups;
  groups.forEach((g,i)=>{const en=info.groupEN?.[g.id];group("lab-"+g.id,(i+1)+". "+(descEN()&&en?en.name:g.name),descEN()&&en?en.note:g.note,g.ids,i===0);});
  const labWaypoints=records("waypoints","Labyrinth");
  if(labWaypoints.length){
   const chapter=el("details",undefined,"hubChapter hubSpecialGroup");
   chapter.dataset.specialGroup="lab-waypoint";
   const checkedWp=new Set(entries("waypoints"));
   const summary=el("summary"),heading=el("span",undefined,"hubChapterTitle");
   heading.append(el("strong",tr("Waypoint ของ Labyrinth","Labyrinth Waypoints")),el("small",tr("อีก ","")+labWaypoints.length+tr(" จุดใน Locomancer · นับแยกจาก Lore"," Locomancer locations · tracked separately from Lore")));
   summary.append(heading,el("span",labWaypoints.filter(x=>checkedWp.has(x.id)).length+" / "+labWaypoints.length,"hubChapterCount"));chapter.append(summary);
   const list=el("div",undefined,"hubChapterBody"),rows=el("div",undefined,"hubList");
   labWaypoints.forEach(x=>rows.append(itemCard("waypoints",x)));list.append(rows);chapter.append(list);panel.append(chapter);
  }
  const lnk=el("a",tr("ข้อมูลผังและ Trials — The Lord's Labyrinth","Layout and Trials — The Lord's Labyrinth"));lnk.href=info.layoutSource;lnk.target="_blank";lnk.rel="noopener noreferrer";panel.append(lnk);
 }else{
  const finder=el("details",undefined,"hubChapter hubVaalGuide");finder.open=true;
  finder.append(el("summary",tr("1. ค้นหาชื่อ Vaal Side Area ที่พบ","1. Find the Vaal Side Area you entered")),vaalPanel());panel.append(finder);
  group("vaal-letters","2. Vaal Letter",tr("12 ข้อความ · ติ๊กเฉพาะชิ้นที่อ่านจริง","12 entries · mark only letters you have read in-game"),info.letters,false);
  group("vaal-journals","3. Research Journal",tr("4 ข้อความ · นับรวมใน No Stone Unturned","4 entries · part of the same No Stone Unturned achievement"),info.journals,false);
 }
 target.append(panel);
}
function supplementalWarnings(act){
 const rows=window.POE_WORKBOOK_WARNINGS?.wikiRows||[];
 const linked=new Set((window.POE_CRITICAL_CHECKPOINTS?.acts?.[act]||[]).flatMap(step=>step.ids));
 const unmatched=(routes[Number(act)]||[]).filter(r=>rows.includes(r.wikiRow)&&!linked.has(r.id));
 if(!unmatched.length)return null;
 const chapter=el("details",undefined,"hubChapter hubExcelWarnings");
 chapter.dataset.excelAct=String(act);
 const sum=el("summary"),label=el("span",undefined,"hubChapterTitle");
 label.append(el("strong",tr("คำเตือนจาก Excel ที่ต้องตรวจเพิ่ม","More historical spreadsheet warnings")),el("small",tr("อีก ","Still outside the main checkpoints: ")+unmatched.length+tr(" บทสนทนายังไม่อยู่ในขั้นตรวจหลัก · ไม่ได้ยืนยันแพตช์ 3.29"," NPC topics · patch 3.29 not verified")));
 sum.append(label,el("span",unmatched.filter(r=>entries("ears").includes(r.id)).length+" / "+unmatched.length,"hubChapterCount"));chapter.append(sum);
 const body=el("div",undefined,"hubChapterBody");
 body.append(el("p",tr("ไฟล์อ้างอิงติด WARNING ให้รายการเหล่านี้ แต่ยังไม่มีหลักฐานเพียงพอจะวางตำแหน่งในลำดับเควสต์หลักได้อย่างปลอดภัย โปรดตรวจเงื่อนไขก่อนเดินเรื่องต่อ","The original spreadsheet flags these topics, but we lack enough evidence to place them safely in the main quest sequence. Read each source-linked condition before changing quest state."),"hubSubtle"));
 const items=new Map(E.items.map(x=>[x.id,x])),list=el("div",undefined,"hubList");
 unmatched.forEach(r=>{const item=items.get(r.id);if(item)list.append(itemCard("ears",item));});
 body.append(list);chapter.append(body);return chapter;
}
function actSteamGuide(act){
 const data=window.POE_STEAM_WALK,phases=data?.acts?.[act]||[];
 if(!phases.length)return null;
 const allEars=new Set(entries("ears")),allLore=new Set(entries("lore")),allWaypoints=new Set(entries("waypoints")),allSidequests=new Set(entries("sidequests"));
 const checklistReview=currentReview();
 const start=phases.findIndex(p=>(p.requiresManualConfirmation&&checklistReview.confirmedStages?.[act+":"+p.id]!==true)||p.dialogueIds.some(id=>!allEars.has(id))||(p.loreIds||[]).some(id=>!allLore.has(id))||(p.waypointIds||[]).some(id=>!allWaypoints.has(id))||(p.sidequestIds||[]).some(id=>!allSidequests.has(id)));
 const chosen=state.steamFocusByAct[act]===undefined?Math.max(0,start):Math.max(0,Math.min(phases.length-1,state.steamFocusByAct[act]));
 const phase=phases[chosen];
 const review=checklistReview;
 const questKey=act+":"+phase.id;
 const questConfirmed=review.confirmedStages?.[questKey]===true;
 const box=el("section",undefined,"hubWalkthrough");box.dataset.steamAct=String(act);box.dataset.phase=phase.id;journalFrame(box);
 const header=el("div",undefined,"hubWalkHeader");
 const phaseCount={ears:phase.dialogueIds||[],lore:phase.loreIds||[],waypoints:phase.waypointIds||[],sidequests:phase.sidequestIds||[]};
 const checkedGroups={ears:allEars,lore:allLore,waypoints:allWaypoints,sidequests:allSidequests};
 const phaseTotal=Object.values(phaseCount).reduce((n,ids)=>n+ids.length,0)+Number(phase.requiresManualConfirmation===true);
 const phaseDone=Object.entries(phaseCount).reduce((n,[k,ids])=>n+ids.filter(id=>checkedGroups[k].has(id)).length,0)+Number(phase.requiresManualConfirmation===true&&questConfirmed);
 const control=el("div",undefined,"hubStepNavigator hubWalkNavigator");
 const position=el("label",tr("ช่วงที่เปิดล่าสุด ","Last viewed ")+(chosen+1)+" / "+phases.length,"hubStepPosition");
 const select=el("select");select.id="hubCurrentStep";position.htmlFor=select.id;select.setAttribute("aria-label",tr("เลือกช่วงการเดิน Act ","Choose walkthrough step in Act ")+act);
 phases.forEach((p,i)=>{
  // Identify the actual action rather than repeating area names for multiple quest states.
  const pendingItems=[
   ["dialogueIds",allEars],["loreIds",allLore],["waypointIds",allWaypoints],["sidequestIds",allSidequests]
  ].reduce((n,[key,marked])=>n+(p[key]||[]).filter(id=>!marked.has(id)).length,0);
  const pendingReview=p.requiresManualConfirmation&&review.confirmedStages?.[act+":"+p.id]!==true;
  const pendingStop=p.stop&&((p.stopIds||[]).some(id=>!allEars.has(id))||
   (p.stopWaypointIds||[]).some(id=>!allWaypoints.has(id))||pendingReview);
  const actionName=descEN()?(p.headingEN||p.quest||p.place):(p.heading||p.place);
  const note=pendingReview?tr(" · ตรวจคำเตือน"," · review source conflict"):
   pendingItems?(" · "+pendingItems+tr(" รายการค้าง"," unchecked")):"";
  const op=el("option",(i+1)+". "+(pendingStop?"STOP · ":"")+actionName+note);
  op.value=String(i);op.dataset.stopPending=pendingStop?"true":"false";
  select.append(op);
 });
 select.value=String(chosen);
 const goto=(i,reviewSkip=false,focusControl="select")=>{
  const target=Math.max(0,Math.min(phases.length-1,i));
  if(reviewSkip&&target>chosen){
   const outstanding=phases.slice(0,target).filter(p=>p.stop&&((p.stopIds||[]).some(id=>!allEars.has(id))||(p.stopWaypointIds||[]).some(id=>!allWaypoints.has(id))||(p.requiresManualConfirmation&&review.confirmedStages?.[act+":"+p.id]!==true)));
   const forwardRisks=outstanding.filter(p=>phases.indexOf(p)>=chosen);
   const toWarn=Number(act)>=7?(forwardRisks.length?outstanding:[]):forwardRisks.filter(p=>(p.stopWaypointIds||[]).some(id=>!allWaypoints.has(id))||(Number(act)===6&&["nessa-ships","beacon-flag"].includes(p.id)&&(p.stopIds||[]).some(id=>!allEars.has(id)))||(Number(act)===2&&p.requiresManualConfirmation&&review.confirmedStages?.[act+":"+p.id]!==true));
   if(toWarn.length){
    const first=toWarn[0];
    const msg=tr(
      "กำลังข้ามจุดเสี่ยงที่ยังไม่บันทึก "+toWarn.length+" ช่วง\nจุดแรก: "+first.stop+"\n\nการเปลี่ยนหน้าไม่ได้ยืนยันว่าปลอดภัย ต้องการข้ามไปดูช่วงอื่นหรือไม่?",
      "You are skipping "+toWarn.length+" unchecked STOP checkpoint(s).\nFirst: "+(first.stopEN||first.stop)+"\n\nNavigation is not proof of quest safety. Jump anyway?"
    );
    const origin=document.activeElement?.closest(".vdRouteJournal")?document.activeElement:focusControl==="select"?select:document.activeElement;
    select.value=String(chosen);
    confirmStop(msg,origin,()=>{
     state.skippedRisk={act,from:toWarn[0].id,count:toWarn.length};
     goto(target,false,focusControl);
    });
    return;
   }
   // Show the first checkpoint relevant to this jump, not an unrelated older one.
   const visibleSkipped=toWarn.length?toWarn:forwardRisks;
   state.skippedRisk=visibleSkipped.length?{act,from:visibleSkipped[0].id,count:visibleSkipped.length}:null;
  }else if(state.skippedRisk?.act===act&&target<=chosen){state.skippedRisk=null;}
  lastInlineMark=null;
  state.steamFocusByAct[act]=target;rememberRoutePosition();renderView();
  const activePhase=document.querySelector('[data-steam-act="'+act+'"]');
  if(focusControl==="task"){
   focusQuest();
   return;
  }
  const focusTarget=activePhase?.querySelector(".hubWalkNavigator select");
  focusTarget?.focus({preventScroll:true});
  focusTarget?.scrollIntoView({block:"nearest"});
 };
 select.onchange=()=>goto(Number(select.value),true);
 const prev=el("button",tr("ก่อนหน้า","Previous")),next=el("button",tr("ดูช่วงถัดไป","Preview next step"));
 prev.type="button";next.type="button";prev.dataset.stepNav="prev";next.dataset.stepNav="next";prev.disabled=chosen===0;next.disabled=chosen===phases.length-1;
 next.hidden=phaseDone===phaseTotal&&!next.disabled;
 prev.onclick=()=>goto(chosen-1,false,"task");
 next.onclick=()=>{
  // The primary Next action must not silently bypass ordinary unfinished tasks.
  // Keep navigation possible for review, but distinguish it from in-game completion.
  const missing=Object.entries(phaseCount).flatMap(([type,ids])=>
   ids.filter(id=>!checkedGroups[type].has(id)).map(id=>({type,id})));
  const stillMissing=(phase.stopIds||[]).filter(id=>!allEars.has(id)),missingStopWaypoints=(phase.stopWaypointIds||[]).filter(id=>!allWaypoints.has(id)),missingManualReview=phase.requiresManualConfirmation&&!questConfirmed;
  if(phase.stop&&(stillMissing.length||missingStopWaypoints.length||missingManualReview)){
   confirmStop(tr(
    "หยุดตรวจจุดเสี่ยงก่อน: "+phase.stop+"\n\nยังไม่ได้บันทึก "+missing.length+" รายการในช่วงนี้ การไปหน้าถัดไปไม่ได้ทำให้เควสต์ปลอดภัย ต้องการข้ามไปดูช่วงถัดไปหรือไม่?",
    "STOP checkpoint unresolved: "+(phase.stopEN||phase.stop)+"\n\n"+missing.length+" task(s) remain unchecked in this step. Viewing the next step does not make the quest safe. Skip for review?"
   ),next,()=>{
    state.skippedRisk={act,from:phase.id,count:1};
    goto(chosen+1,false,"task");
   });
   return;
  }else if(missing.length){
   const first=missing[0],entry=collections[first.type].find(x=>x.id===first.id);
   const nextName=entry?label(entry,first.type):"ID "+first.id;
   if(!confirm(tr(
    "ยังมี "+missing.length+" รายการที่ไม่ได้ติ๊กในช่วงนี้\nรายการแรก: "+nextName+"\n\nควรตรวจในเกมก่อนเดินเรื่องต่อ ต้องการข้ามไปดูช่วงถัดไปหรือไม่?",
    missing.length+" unchecked task(s) remain in this step.\nFirst: "+nextName+"\n\nCheck these in-game before progressing. Skip to preview the next step?"
   )))return;
  }
  goto(chosen+1,false,"task");
 };
 const jump=el("button",tr("ไปช่วงแรกที่ยังขาด","First incomplete step"),"hubJumpMissing");jump.type="button";
 jump.dataset.jumpIncomplete="true";jump.disabled=start<0||chosen===start;
 jump.onclick=()=>goto(start<0?0:start,true,"task");
 const stepPicker=el("div",undefined,"vdStepSelect");
 const compactStep=el("span",tr("เปลี่ยนช่วง","Change step")+" · "+(chosen+1)+" / "+phases.length,"vdStepShort");
 const selectedStep=el("span",select.options[chosen].textContent,"vdStepFull");
 compactStep.setAttribute("aria-hidden","true");selectedStep.setAttribute("aria-hidden","true");
 select.title=select.options[chosen].textContent;
 stepPicker.append(select,selectedStep,compactStep);control.append(position,stepPicker);
 const status=el("div",undefined,"hubWalkStageProgress");status.dataset.phaseProgress=phase.id;
 if(phase.requiresManualConfirmation){
  // Acknowledging a source conflict is not an achievement mark or a completed quest.
  // Do not present the review as 1/1 progress or an achievement progress meter.
  status.dataset.sourceReview=questConfirmed?"acknowledged":"pending";
  const reviewLabel=questConfirmed?tr("อ่านและรับทราบแล้ว","Acknowledged"):tr("ยังไม่ได้รับทราบ","Not acknowledged");
  status.append(el("strong",tr("ตรวจคำเตือน: ","Source review: ")+reviewLabel));
  status.append(el("small",tr("ไม่ใช่การยืนยันว่าเควสต์สำเร็จหรือเก็บ All Ears ครบ","This does not mean the quest or All Ears is complete"),"hubSubtle"));
 }else{
  status.append(el("strong",tr("รายการติ๊กแล้ว ","Checklist marked ")+phaseDone+" / "+phaseTotal));
  const meter=el("progress");meter.value=phaseDone;meter.max=Math.max(1,phaseTotal);meter.setAttribute("aria-label",tr("ความคืบหน้าในช่วงเควสต์นี้","Achievement checklist progress in this quest step"));status.append(meter);
 }
 control.append(status);
 header.append(control);
 let skippedNotice;
 if(state.skippedRisk?.act===act){
  const skipped=state.skippedRisk,first=phases.findIndex(p=>p.id===skipped.from),origin=phases[first];
  if(origin&&first>=0){
   const notice=el("section",undefined,"hubSkippedRisk");
   notice.dataset.skippedRisk=act;notice.setAttribute("role","status");
   notice.append(el("strong",tr("คุณข้ามจุดตรวจที่ยังไม่ได้บันทึก "+skipped.count+" ช่วง","You skipped "+skipped.count+" unchecked STOP checkpoint(s)")),
    el("p",tr("จุดแรก: ","First unresolved step: ")+(descEN()?(origin.stopEN||origin.headingEN||origin.place):origin.stop||origin.heading)));
   const review=el("button",tr("กลับไปตรวจจุดแรก","Review first missed checkpoint"));review.type="button";
   review.onclick=()=>{state.skippedRisk=null;goto(first,false,"task");};
   notice.append(review,el("small",tr("การเลื่อนหน้าคู่มือไม่เปลี่ยนสถานะเควสต์ในเกม · ยังไม่ใช่หลักฐานว่าเก็บครบ","Guide navigation does not change game quest states or certify achievement completion.")));
   skippedNotice=notice;
  }
 }
 const head=el("div",undefined,"hubWalkFocus");
 head.append(el("span","Act "+["","I","II","III","IV","V","VI","VII","VIII","IX","X"][Number(act)],"vdActSeal"),el("h2",descEN()?(phase.headingEN||("Route step: "+phase.place)):phase.heading));
 const location=el("p",undefined,"hubQuestLocation");
 location.append(el("strong",tr("พื้นที่: ","Area: ")),el("span",gameName(phase.place)+" · "+tr("เควสต์: ","Quest: ")+gameName(phase.quest)));
 if(phase.keyItems?.length){
  const items=el("div",undefined,"hubQuestItems");
  items.append(el("strong",tr("ไอเท็มสำคัญ: ","Key items: ")));
  phase.keyItems.forEach((name,i)=>{const tag=el("span",gameName(name),"hubQuestItem");tag.title=name;tag.lang=LANG.get().names==="th"?"th":"en";items.append(tag)});
  const note=el("small",tr("ชื่อไทยเป็นคำแปลประกอบ ไม่ใช่ชื่อทางการในเกม","Thai terms are editorial aids, not verified in-game names"),"hubSubtle");items.append(note);head.append(items);
 }
 box.append(head);
 if(skippedNotice)box.append(skippedNotice);
 const questStatus=el("label",undefined,"hubQuestConfirmation");
 const questCheck=el("input");questCheck.type="checkbox";questCheck.checked=questConfirmed;
 questCheck.addEventListener("change",()=>{
  const updated=currentReview();
  updated.confirmedStages={...updated.confirmedStages,[questKey]:questCheck.checked};
  if(!saveReview(updated)){questCheck.checked=questConfirmed;return;}
  if(phase.requiresManualConfirmation){refresh();document.querySelector('[data-phase="'+phase.id+'"] [data-manual-review="true"] input')?.focus({preventScroll:true});}
 });
 if(phase.requiresManualConfirmation)questStatus.dataset.manualReview="true";
 questStatus.append(questCheck,el("span",phase.requiresManualConfirmation?tr(phase.manualConfirmLabel||"ฉันอ่านคำเตือนแล้ว (ไม่รับรองความปลอดภัย)",phase.manualConfirmLabelEN||"I reviewed the warning (not a safety guarantee)"):tr("ยืนยันด้วยตนเองว่าเควสต์ช่วงนี้เสร็จในเกม","I confirm this quest step is complete in-game")));
 // Focus on the first unmarked task within the selected stage, prioritizing an unchecked STOP.
 const unchecked=Object.entries(phaseCount).flatMap(([type,ids])=>ids.filter(id=>!checkedGroups[type].has(id)).map(id=>({type,id})));
 const urgent=unchecked.find(x=>x.type==="ears"&&(phase.stopIds||[]).includes(x.id));
 const current=urgent||unchecked[0];
 const focus=el("section",undefined,"hubNextAction");focus.dataset.nextAction=phase.id;
 const actions=el("ol",undefined,"hubWalkActions");
 const instructions=descEN()?(phase.actionsEN||["Check all source-linked NPC and lore entries in this stage.","Review the original Thai quest-state conditions below before changing game state."]):phase.actions;
 instructions.forEach(txt=>actions.append(el("li",txt)));
 const fullSteps=el("details",undefined,"hubWalkInstructions");
 const fullStepsLabel=el("summary");
 fullStepsLabel.append(el("span",tr("ดูขั้นตอนทั้งหมด · ","All instructions · ")+instructions.length+tr(" ข้อ",instructions.length===1?" step":" steps")));
 fullSteps.append(fullStepsLabel,actions);
 if(instructions.length===1){
  focus.append(el("div",undefined,"vdObjective"));
  focus.lastElementChild.append(el("strong",tr("เป้าหมาย","Objective")),el("p",instructions[0]));
 }
 focus.append(location);
 if(phase.visitNote){
  const visit=el("aside",undefined,"hubVisitNote");
  const visitLabel=phase.visitSideQuest?tr("เควสต์เสริม · No Loose Ends","Side quest · No Loose Ends"):tr("การเดินทางรอบนี้","This visit");
  visit.setAttribute("aria-label",visitLabel);
  visit.append(el("strong",visitLabel),el("p",tr(...phase.visitNote)));
  const steam="https://steamcommunity.com/sharedfiles/filedetails/?id=2948321869";
  const wiki="https://www.poewiki.net/wiki/Guide:All_Ears_achievement";
  const visitSources=phase.visitSourceCheck?[["Steam 3.30",steam],["PoE Wiki",wiki+"#Act_7"]]:
    phase.banditSourceCheck?[["Steam 3.30",steam],["Player reports",steam+"#comments"],["PoE Wiki",wiki+"#Act_2"]]:
    phase.braceletSourceCheck?[["PoE Wiki",wiki+"#Act_3"]]:
    phase.act10TimingSource?[["Steam 3.30",steam],["PoE Wiki",wiki+"#Act_10"],["PoEDB",phase.act10TimingSource!=="kitava-after"?"https://poedb.tw/us/Death_and_Rebirth":"https://poedb.tw/us/An_End_to_Hunger"]]:
    phase.act10SourceCheck?[["Steam 3.30",steam],["PoE Wiki",wiki+"#Act_10"],["PoEDB", "https://poedb.tw/us/Act_10"]]:[];
  if(visitSources.length){
   const sources=el("p");
   for(const [name,url] of visitSources){
    if(sources.childElementCount)sources.append(" · ");
    const link=el("a",name);link.href=url;sources.append(link);
   }
   visit.append(sources);
  }
  focus.append(visit);
 }
 // Less-frequent controls follow the current task and the primary step navigation.
 if(phase.requiresManualConfirmation)focus.append(questStatus);
 const charId=active()?.id;
 const previous=lastInlineMark?.act===act&&lastInlineMark.index===chosen&&lastInlineMark.charId===charId&&
   checkedGroups[lastInlineMark.type].has(lastInlineMark.id)?lastInlineMark:null;
 let inline,advance,itemWarning,itemCaution,taskContext,stopReport;
 if(current){
  const item=collections[current.type].find(x=>x.id===current.id);
  const taskHeading=el("div",undefined,"hubTaskHeading");
  taskHeading.append(el("span",names[current.type]),el("h3",item?label(item,current.type):"ID "+current.id,"hubNextActionItem"));
  focus.append(taskHeading);
  // Tell the player what this exact entry requires, not just which achievement category contains it.
  if(item){
   const details=itemGuide(current.type,item),{guide}=details;
   const facts=el("dl",undefined,"hubCurrentTaskFacts");
   for(const [caption,value] of [
     [tr("ต้องทำอะไร","Do this"),instructions.length===1&&instructions.includes(guide?.action)?null:guide?.action],
     [tr("ไปที่ไหน / คุยกับใคร","Where / who"),guide?.location],
     [tr("ทำเมื่อไร","When"),guide?.unlock]
   ]){
    if(!value)continue;
    const pair=el("div",undefined,"hubCurrentTaskFact");
     const genericTiming=caption==="When"&&value===("At quest step: "+phase.headingEN+". Open the linked quest-stage instructions before changing quest state.");
    if(caption!==tr("ไปที่ไหน / คุยกับใคร","Where / who")&&!genericTiming)pair.dataset.primaryFact="true";
    pair.append(el("dt",caption),el("dd",value));facts.append(pair);
   }
   if(facts.childElementCount){
    const primary=[...facts.querySelectorAll("[data-primary-fact]")];
    if(primary.length){
     const objective=el("dl",undefined,"hubCurrentTaskFacts hubPrimaryTaskFact");
     objective.append(...primary);focus.append(objective);
    }
    if(facts.childElementCount){
     const context=el("details",undefined,"hubWalkInstructions hubTaskContext");
     context.append(el("summary",tr("รายละเอียดของรายการ","More about this task")),facts);
     taskContext=context;
    }
   }
   if(guide?.caution){
    itemCaution=guide.caution;
    itemWarning=el("div",undefined,"hubInlineWarning");
    itemWarning.id="hubCurrentItemWarning";
    itemWarning.append(el("strong",tr("ก่อนเดินเรื่องต่อ","Before advancing")),el("p",guide.caution));
   }
   inline=el("div",undefined,"hubInlineCurrentChecklist");
   inline.dataset.inlineChecklist=current.type+":"+current.id;
   const mark=el("label",undefined,"hubInlineMark");
   const checkbox=itemCheckbox(current.type,item,false,details,{act,index:chosen,charId});
   if(itemWarning)checkbox.setAttribute("aria-describedby",itemWarning.id);
   checkbox.setAttribute("aria-label",tr("ทำในเกมแล้วจึงติ๊กตรงนี้","Mark only after completing in game")+" — "+label(item,current.type));
   mark.append(checkbox,el("span",tr("ทำในเกมแล้วจึงติ๊กตรงนี้","Mark only after completing in game")));
   inline.append(mark);
  }else{
   inline=el("p",tr("ไม่พบรายการต้นทางสำหรับรหัสนี้ กรุณาตรวจฐานข้อมูลก่อนทำเครื่องหมาย","The referenced entry is missing from source data; do not mark it until verified."),"hubSubtle");
  }
 }else if(phase.requiresManualConfirmation&&!questConfirmed){
  inline=el("div",undefined,"hubManualReview");
  inline.append(el("h3",tr("หยุดตรวจข้อมูลก่อนเปลี่ยนสถานะเควสต์","Review before changing quest state")),
    el("p",tr("คำแนะนำจาก PoE Wiki และ Steam ขัดแย้งกัน ต้องตัดสินใจจากข้อมูลจริงและทำเครื่องหมายว่าทบทวนแล้วด้านบน · ยังไม่รับรอง 3.30","PoE Wiki and Steam conflict. Check the actual game state and acknowledge reading the conflicting guidance above. No 3.30 route is certified.")));
 }else{
  inline=el("div",undefined,"hubStepComplete");
  inline.append(el("h3",phase.requiresManualConfirmation?tr("ทบทวนคำเตือนแล้ว","Risk review acknowledged"):tr("บันทึกครบสำหรับช่วงนี้","All items in this step are checked")),
    el("p",phase.requiresManualConfirmation?tr("ทำเครื่องหมายว่าทบทวนคำเตือนแล้ว ไม่ใช่การยืนยันว่าเลือกเส้นทางปลอดภัยหรือ All Ears นับครบ","You acknowledged reviewing the source conflict. This does not certify a safe route or an All Ears count."):tr("รายการในช่วงนี้ติ๊กครบแล้ว แต่ยังต้องตรวจยอดในเกมจริงก่อนเดินเรื่องต่อ","Every entry in this step is checked, but you must verify the actual in-game counters before advancing.")));
  if(chosen<phases.length-1){
   advance=el("button",tr("ดูขั้นตอนถัดไป","View next quest step"),"hubInlineAdvance");
   advance.type="button";advance.dataset.inlineAdvance="true";
   advance.onclick=()=>goto(chosen+1,true,"task");
  }else{
   const following=journeyScopes[journeyScopes.indexOf(act)+1];
   advance=el("button",Number(act)<10?tr("ไป Act ","Continue to Act ")+following:tr("ไป Labyrinth","Continue to Labyrinth"),"hubInlineAdvance");
   advance.type="button";advance.dataset.inlineAdvance="true";
   advance.onclick=()=>{
    if(start>=0){goto(start,false,"task");return;}
    openJourneyScope(following);focusQuest();
   };
   if(start>=0)advance.textContent=tr("กลับไปช่วงแรกที่ยังขาด","Return to first incomplete step");
  }
 }
 box.append(focus);
 const pending=(phase.stopIds||[]).filter(id=>!allEars.has(id)),pendingWaypointIds=(phase.stopWaypointIds||[]).filter(id=>!allWaypoints.has(id)),pendingManualReview=phase.requiresManualConfirmation===true&&!questConfirmed;
 const stopPending=pending.length+pendingWaypointIds.length+Number(pendingManualReview);
 if(phase.stop){
   const gate=el("div",undefined,"hubStopGate"+(stopPending?" blocked":" reviewed"));
   gate.dataset.stopPhase=phase.id;gate.dataset.stopState=stopPending?"hold":"review";
   gate.append(el("strong",stopPending?tr("ยังไม่ควรผ่านจุดนี้","STOP: do not progress yet"):phase.requiresManualConfirmation?tr("ทบทวนความขัดแย้งแล้ว · ยังไม่รับรอง 3.30","Conflict reviewed · 3.30 remains unverified"):tr("ติ๊กครบแล้ว · ต้องตรวจในเกมอีกครั้ง","Checked in this guide · verify in-game")),
 el("p",descEN()?(phase.stopEN||"Review all missable dialogue and the original Thai warning before changing quest state."):phase.stop));
 if(descEN()&&!phase.stopEN){const source=el("details",undefined,"hubOriginalThai");source.lang="th";source.append(el("summary","Original Thai STOP detail"),el("p",phase.stop));gate.append(source);}
   if(pending.length){
     const who=pending.map(id=>{const x=E.items.find(z=>z.id===id);return x?label(x,"ears"):"ID "+id;});
     gate.append(el("div",tr("ยังไม่บันทึก ","Still unchecked: ")+pending.length+tr(" บทสนทนา: "," dialogue(s): ")+who.slice(0,3).join(" / ")+(who.length>3?tr(" และอีก "," and ")+(who.length-3)+" more":""),"hubStopPending"));
     const prior=phases.findIndex(entry=>entry.id!==phase.id&&pending.some(id=>(entry.dialogueIds||[]).includes(id)));
     if(prior>=0){
      const review=el("button",tr("กลับไปตรวจบทสนทนาที่ยังค้าง","Review unresolved dialogue"));
      review.type="button";review.onclick=()=>goto(prior,false,"task");gate.append(review);
     }
   }
   if(pendingWaypointIds.length){const places=pendingWaypointIds.map(id=>X.waypoints.find(x=>x.id===id)?.name||"Waypoint #"+id);gate.append(el("div",tr("ยังไม่บันทึก ","Still unchecked: ")+pendingWaypointIds.length+tr(" Waypoint: "," Waypoint(s): ")+places.join(" / "),"hubStopPending"));}
   if(pendingManualReview)gate.append(el("div",tr("ยังไม่ได้ทำเครื่องหมายว่าตรวจคำแนะนำทั้งสองฝ่ายแล้ว","The conflicting sources have not yet been acknowledged"),"hubStopPending"));
 const stopText=descEN()?(phase.stopEN||phase.stop):phase.stop;
   const normalizedWarning=value=>value.toLowerCase().replace(/^stop[ :·—-]+/,"").replace(/[.!]+$/,"").trim();
   if(itemCaution&&!normalizedWarning(stopText).includes(normalizedWarning(itemCaution)))gate.append(itemWarning);
   stopReport=reportLink("stop",(phase.stopIds||[]).join(",")||null,act,phase.id);
   gate.id="hubCurrentStop";
   // Show the route stop just after the location, before optional instructions and navigation.
   // Moving the actual node keeps keyboard order and aria-describedby consistent with the screen.
   location.after(gate);
   const checkbox=inline.querySelector("input");
   if(checkbox)checkbox.setAttribute("aria-describedby",gate.id);
 }else if(itemWarning)focus.append(itemWarning);
 const confirmations=el("div",undefined,"hubTaskConfirmations");
 if(previous){
  const undo=el("button",tr("เลิกทำเครื่องหมายล่าสุด","Undo last check"),"hubInlineUndo");
  undo.type="button";undo.dataset.inlineUndo="true";
  undo.onclick=()=>{
   if(!writeMarks(previous.type,previous.id,false))return;
   lastInlineMark=null;
   refresh();
   const restored=document.querySelector("#hubView .hubInlineCurrentChecklist input");
   restored?.focus({preventScroll:true});
   restored?.scrollIntoView({block:"nearest"});
  };
  confirmations.append(undo);
 }
 const stageLinks=el("div",undefined,"hubStageLinks");
 const resume=el("button",tr("ต่อจากช่วงล่าสุด","Continue from last viewed step"),"hubResume");
 resume.type="button";resume.onclick=focusQuest;
 const stepPair=el("div",undefined,"vdStepPair"),stepTools=el("div",undefined,"vdStepTools");
 for(const [button,glyph] of [[prev,"‹"],[next,"›"]]){
   const arrow=el("span",glyph,"vdStepArrow");arrow.setAttribute("aria-hidden","true");
   const label=el("span",button.textContent,"vdStepLabel");
   button.replaceChildren(...(button===prev?[arrow,label]:[label,arrow]));
 }
 stepPair.append(prev,next);stepTools.append(jump,resume);stageLinks.append(stepPair);header.append(stepTools);
 if(phase.sourceConflict){
   const conflict=el("div",undefined,"hubResearchConflict");conflict.dataset.conflict="steam-vs-wiki";
   conflict.append(el("strong",tr("คู่มือ Bandits สั่งตรงข้ามกัน · ยังไม่รับรอง 3.30","Bandit first-talk instructions directly conflict · 3.30 unverified")),
 el("p",descEN()?"PoE Wiki (2025) says TALK to every Bandit before activating the Ancient Seal. Steam guide (titled 3.30; updated 29 Nov 2026) explicitly says DO NOT TALK TO OR KILL Bandits until The Darkness. Players have reported completing All Ears with the Steam guide in 3.30. The effect of speaking early was not tested separately.":phase.sourceConflict));
   if(descEN()){const original=el("details",undefined,"hubOriginalThai");original.lang="th";original.append(el("summary","Original Thai source note"),el("p",phase.sourceConflict));conflict.append(original);}
   const links=el("div",undefined,"hubConflictLinks");
   const steam=el("a",tr("คู่มือ Steam","Steam walkthrough"));steam.href=data.source;steam.target="_blank";steam.rel="noopener noreferrer";
   const wiki=el("a","PoE Wiki");wiki.href=data.wiki;wiki.target="_blank";wiki.rel="noopener noreferrer";
   links.append(steam,wiki);conflict.append(links);focus.append(conflict);
 }
 if(act==="2"&&phase.requiresManualConfirmation){
 const notes=el("details",undefined,"hubChapter");notes.dataset.banditPreflight="true";
 notes.append(el("summary",tr("บันทึกว่าคุย Alira / Oak / Kraityn แล้วหรือยัง","Record actual conversations: Alira / Oak / Kraityn")),safetyPanel());
 focus.append(notes);
}
if(act==="9"&&phase.branchChoice){
 const chosenRuler=rulerChoice();
 const frame=el("section",undefined,"hubBranchChoice");frame.dataset.rulerBranch=chosenRuler;
 const heading=el("strong",tr("ตัดสินใจครั้งเดียว · ผู้ปกครอง Highgate","Irreversible choice · Highgate ruler"));
 const label=el("label",tr("ผู้ที่ได้รับ Sekhema Feather:","Who received the Sekhema Feather:"));
 const select=el("select");select.setAttribute("aria-label",tr("บันทึกผู้ปกครอง Highgate ที่เลือกแล้วในเกม","Record the Highgate ruler actually chosen in-game"));
 [["undecided",tr("ยังไม่เลือก","Not chosen yet")],["Irasha","Irasha"],["Tasuni","Tasuni"]].forEach(([value,name])=>{const o=el("option",name);o.value=value;select.append(o);});
 select.value=chosenRuler;select.onchange=()=>{
  saveRulerChoice(select.value);
  const replacement=document.querySelector('#hubView [data-phase="ruler-irasha-choice"] .hubBranchChoice select');
  replacement?.focus({preventScroll:true});
 };label.append(select);
 const msg=chosenRuler==="Tasuni"?
 tr("เส้นทาง Tasuni ไม่ตรงกับ ID #443/#444 ในฐานข้อมูลเก่า: ห้ามติ๊กสองรายการนั้นแทนบทสนทนา Irasha และยังยืนยัน All Ears 100% จากรายการนี้ไม่ได้","Tasuni route is NOT represented by historic IDs #443/#444. Do not check these as substitutes. This tracker cannot certify All Ears 100% for the Tasuni branch."):
 chosenRuler==="Irasha"?
 tr("ตรงกับฐานข้อมูลเดิม: หลังส่ง Feather ให้ Irasha ตรวจ Tasuni: Feather, Petarus and Vanja: Irasha ก่อนติ๊ก ID #443/#444","Matches the original tracker: after giving the Feather to Irasha, hear Tasuni: Feather and Petarus and Vanja: Irasha before marking #443/#444."):
 tr("ยังไม่เลือก: สำรวจบทสนทนาก่อนส่ง Feather ให้ฝ่ายใดฝ่ายหนึ่ง เพราะฐานข้อมูลเดิมมี ID สำหรับ Irasha เท่านั้น","No choice yet: check dialogue before handing in the Feather. The historical dataset has stable IDs for Irasha's branch only.");
 frame.append(heading,el("p",tr("ช่องนี้บันทึกการเลือกที่ทำไปแล้วในเกมเท่านั้น ไม่ได้เลือกผู้ปกครองให้ตัวละคร และไม่เปลี่ยนผลเควสต์ในเกม","This field only records the choice you have already made in-game. It does not choose a ruler or change the game's quest outcome."),"hubSubtle"),label,el("p",msg));
 const citation=el("a",tr("ดูผลของการเลือกทั้งสองแบบจาก PoE Wiki","Compare both ruler branches on PoE Wiki"));
 citation.href="https://www.poewiki.net/wiki/Guide:All_Ears_achievement#Act_9";citation.target="_blank";citation.rel="noopener noreferrer";frame.append(citation);
 focus.append(frame);
 }
 if(act==="9"&&rulerChoice()==="Tasuni"&&!phase.branchChoice){
 const banner=el("div",undefined,"hubBranchWarning");banner.dataset.rulerIntegrity="Tasuni";
 banner.append(el("strong",tr("คำเตือน: ตัวละครนี้เลือก Tasuni","Warning: this character chose Tasuni")),el("p",tr("Checklist ประวัติศาสตร์มี #443/#444 ของทาง Irasha เท่านั้น ไม่รองรับการยืนยัน All Ears 100% ในทาง Tasuni","Historical #443/#444 represent the Irasha path only; the tracker cannot certify the Tasuni path as 100%.")));
 focus.append(banner);
 }
 if(phase.sourceNote){
   const caution=el("details",undefined,"hubSourceDiscrepancy");caution.dataset.sourceNote=phase.id;
   if(phase.postQuestReview){caution.dataset.postQuestReview=phase.id;caution.open=true;}
   const summary=el("summary",phase.postQuestReview?
     tr("ตรวจบทสนทนาหลังจบเควสต์ · ฟังแล้วจึงติ๊ก","After-quest dialogue check · mark only after hearing"):
     tr("ข้อแตกต่างระหว่างแหล่งข้อมูล · ยังไม่รับรองแพตช์","Historical sources disagree · not patch-certified"));
   caution.append(summary,el("p",descEN()?(phase.sourceNoteEN||"Review the original Thai source difference before advancing."):phase.sourceNote));
   const links=el("div",undefined,"hubConflictLinks");
   const wiki=el("a","PoE Wiki · All Ears Act "+act);wiki.href="https://www.poewiki.net/wiki/Guide:All_Ears_achievement#Act_"+act;wiki.rel="noopener noreferrer";wiki.target="_blank";
   const legacy=el("a",tr("หมายเหตุเดิมใน Act "+act+" Inventory","Legacy Act "+act+" source notes"));legacy.href="./act"+act+"-inventory.json";legacy.rel="noopener noreferrer";legacy.target="_blank";
   if(act==="8"){const waypoint=el("a","PoE Wiki · Waypoint");waypoint.href="https://www.poewiki.net/wiki/Waypoint";waypoint.rel="noopener noreferrer";waypoint.target="_blank";links.append(waypoint);}
   links.append(wiki,legacy);caution.append(links);box.append(caution);
 }
 if(phase.patchProblem){
   const alert=el("div",undefined,"hubResearchConflict");alert.dataset.fairgravesAlert="true";
   alert.append(el("strong",tr("ปัญหาที่มีรายงานจากแพตช์ 3.29","Reported issue from patch 3.29")),
 el("p",descEN()?"Community reports describe inaccessible NPC dialogue in 3.29. This project's 3.29 gameplay reproduction is still incomplete.":phase.patchProblem),
 el("p",tr("หากคุย NPC ไม่ได้ ห้ามติ๊กว่าฟังแล้ว และอย่าสรุปว่าตัวละครนี้สามารถทำ All Ears ครบได้","If an NPC topic is unavailable, do not mark it heard or assume this character can complete All Ears."),"hubSubtle"));
 if(descEN()){const original=el("details",undefined,"hubOriginalThai");original.lang="th";original.append(el("summary","Original Thai report"),el("p",phase.patchProblem));alert.append(original);}
 focus.append(alert);
 }
 if(descEN()&&!phase.actionsEN){
  const original=el("details",undefined,"hubOriginalThai hubWalkSource");original.lang="th";
  original.append(el("summary","Original Thai step-by-step instructions"));
  const list=el("ol");phase.actions.forEach(txt=>list.append(el("li",txt)));original.append(list);box.append(original);
 }
 focus.append(inline);
 if(advance)confirmations.prepend(advance);
 if(confirmations.childElementCount)focus.append(confirmations);
 focus.append(stageLinks);
 if(!phase.requiresManualConfirmation)focus.append(questStatus);
 focus.append(fullSteps);
 if(taskContext)focus.append(taskContext);
 focus.append(header);
 const feedback=el("details",undefined,"hubWalkInstructions hubTaskFeedback");
 feedback.append(el("summary",tr("แจ้งปัญหาในช่วงนี้","Report an issue with this step")));
 if(stopReport){stopReport.textContent=tr("แจ้งปัญหาจุด STOP (GitHub)","Report a STOP issue (GitHub)");feedback.append(stopReport);}
 feedback.append(reportLink(current?.type||"quest",current?.id,act,phase.id),
  reportCopyDraft(current?.type||"quest",current?.id,act,phase.id));
 focus.append(feedback);
 const taskNav=el("div",undefined,"hubWalkTaskNav");taskNav.setAttribute("role","group");taskNav.setAttribute("aria-label",tr("รายการในช่วงปัจจุบัน","Tasks in this step"));
 for(const [type,ids] of Object.entries(phaseCount)){
   if(!ids.some(id=>current?.type!==type||current.id!==id))continue;
   const saved=checkedGroups[type],finished=ids.filter(id=>saved.has(id)).length;
   const button=el("button",undefined,"hubWalkTaskJump"+(finished===ids.length?" isDone":""));
   button.type="button";button.dataset.jumpType=type;
   const noun=type==="ears"?tr("บทสนทนา","Dialogues"):type==="lore"?"Lore":type==="waypoints"?"Waypoints":tr("เควสต์รอง","Side quests");
   button.append(el("span",noun),el("strong",finished+" / "+ids.length));
   button.setAttribute("aria-label",noun+": "+finished+" / "+ids.length);
   button.onclick=()=>{
     const area=box.querySelector('[data-walk-type="'+type+'"]');
     if(area?.tagName==="DETAILS")area.open=true;
     const heading=area?.querySelector("h4, summary");
     if(heading){
      if(heading.tagName!=="SUMMARY")heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:"center"});
     }
   };
   taskNav.append(button);
 }
 if(phase.visual){
   const v=phase.visual;
   const visual=el("details",undefined,"hubQuestVisual");
   visual.dataset.visualPhase=phase.id;
   const visualKey=act+":"+phase.id+":visual";
   visual.open=walkExpanded.has(visualKey);
   visual.addEventListener("toggle",()=>{if(!visual.isConnected)return;if(visual.open)walkExpanded.add(visualKey);else walkExpanded.delete(visualKey);});
   visual.append(el("summary",tr("ดูภาพจำลองหน้า Quest · ","Show concept quest UI · ")+gameName(v.title)));
   const body=el("div",undefined,"hubQuestVisualBody");
   const label=el("div",undefined,"hubVisualSourceWarning");
   label.append(el("strong",tr("ภาพจำลองเพื่ออธิบาย — ไม่ใช่ภาพหน้าจอเกมจริง","Concept illustration — NOT an actual in-game screenshot")),
     el("span",tr("รูปแบบ UI เป็นภาพประกอบ ไม่ใช่หลักฐานยืนยันเงื่อนไขเควสต์ใน 3.29","Mock interface only; not evidence that the quest works in 3.29.")));
   body.append(label);
   const figure=el("figure",undefined,"hubQuestFigure");
   const assetUrl=phase.id==="chamber-staff"?v.asset+"?v=r12":v.asset;
   const img=el("img");img.src=assetUrl;img.alt=v.alt;img.width=960;img.height=540;img.loading="lazy";img.decoding="async";
   figure.append(img,el("figcaption",tr("ตัวอย่างแนวคิดหน้า World / Quest (ปุ่ม U ตามค่าปกติ) · ","Concept World / Quest screen (U by default) · ")+gameName(v.title)));body.append(figure);
   const check=el("div",undefined,"hubVisualCheck");
   check.append(el("strong",tr("จุดที่ต้องตรวจในเกมจริง","What to verify in the actual game")),el("p",descEN()?(v.checkEN||"Verify the quest state and NPC dialogue in the live game. Switch guidance to Thai for the original detailed check."):v.check));
   body.append(check);
   const links=el("div",undefined,"hubVisualLinks");
   const full=el("a",tr("เปิดภาพจำลองขนาดเต็ม","Open full-size illustration"));full.href=assetUrl;full.target="_blank";full.rel="noopener noreferrer";
   const source=el("a",tr("ตรวจเงื่อนไขเควสต์จาก PoE Wiki","Verify quest details at PoE Wiki"));source.href=v.source;source.target="_blank";source.rel="noopener noreferrer";
   links.append(full,source);body.append(links);
   visual.append(body);box.append(visual);
 }
 function appendReviewItems(list,type,ids){
  for(const id of ids){
   if(current?.type===type&&current.id===id)continue;
   const item=collections[type].find(entry=>entry.id===id);
   if(item)list.append(itemCard(type,item));
  }
 }
 if(phase.dialogueIds.length){
 const npc=el("details",undefined,"hubWalkCategory");npc.dataset.walkType="ears";
 npc.append(el("summary",tr("บทสนทนาอื่นในช่วงนี้ · ","Other dialogues in this step · ")+phase.dialogueIds.length));
 const rows=el("div",undefined,"hubList");
 appendReviewItems(rows,"ears",phase.dialogueIds);
 npc.append(rows);
 box.append(npc);
 }
 if(phase.loreIds?.length){
   const found=phase.loreIds.filter(id=>allLore.has(id)).length;
   const section=el("details",undefined,"hubWalkLore");section.dataset.walkType="lore";
   const sectionKey=act+":"+phase.id+":lore";section.open=walkExpanded.has(sectionKey);
   section.addEventListener("toggle",()=>{if(!section.isConnected)return;if(section.open)walkExpanded.add(sectionKey);else walkExpanded.delete(sectionKey)});
   section.append(el("summary",tr("Lore ในช่วงนี้ · ","Lore in this step · ")+found+" / "+phase.loreIds.length));
   section.append(el("p",tr(act==="1"?"Letters of Exile อาจสุ่มซ้ำ ให้ตรวจยอดใน Achievement ที่เกมนับจริง":phase.id==="library"?"หนังสือใน Library อาจมีข้อความซ้ำ ให้ตรวจชื่อครบทั้ง 17 แบบกับยอดในเกมจริง":"อ่าน Lore ตามชื่อและพื้นที่ในเกมก่อนทำเครื่องหมาย; ข้อมูลยังไม่รับรองแพตช์ 3.29","Check each exact lore title in-game before marking. Historic mapping is not patch 3.29 certified."),"hubSubtle"));
   const list=el("div",undefined,"hubList");
   appendReviewItems(list,"lore",phase.loreIds);
   section.append(list);box.append(section);
 }
 for(const [type,ids,checked,heading] of [
  ["waypoints",phase.waypointIds||[],allWaypoints,tr("Locomancer · Waypoint","Locomancer · Waypoints")],
  ["sidequests",phase.sidequestIds||[],allSidequests,tr("No Loose Ends · เควสต์รอง","No Loose Ends · Side quests")]
 ]){
   if(!ids.length)continue;
   const group=el("details",undefined,"hubWalkLore hubWalkExtra");group.dataset.walkExtra=type;group.dataset.walkType=type;
   const groupKey=act+":"+phase.id+":"+type;group.open=walkExpanded.has(groupKey);
   group.addEventListener("toggle",()=>{if(!group.isConnected)return;if(group.open)walkExpanded.add(groupKey);else walkExpanded.delete(groupKey)});
   group.append(el("summary",heading+tr(" ในช่วงนี้ · "," in this step · ")+ids.filter(id=>checked.has(id)).length+" / "+ids.length));
   const sharedWaypoint=type==="waypoints"&&ids.includes(71)&&act==="8";
   const waypointCopy=sharedWaypoint?
     tr("ตรวจว่าจุดเดินทางเปิดใช้งานแล้วบนแผนที่ก่อนติ๊กใน Checklist","Check that the waypoint is unlocked on the world map before marking the checklist"):
     tr("Waypoint เปิดใช้งานอัตโนมัติเมื่อเดินเข้าใกล้ตั้งแต่แพตช์ 3.25 ให้ตรวจบนแผนที่ว่าเปิดแล้วก่อนติ๊กในเว็บ · ไม่ต้องกดที่จุดเดินทาง","Since patch 3.25, Waypoints unlock automatically when you walk near them. Check the world map before marking the guide; no manual interaction is required.");
   group.append(el("p",type==="waypoints"?waypointCopy:tr("ติ๊กหลังทำเควสต์เสร็จในเกม · รหัสเดิมร่วมกับสรุป Act","Check only after completing this optional quest in-game."),"hubSubtle"));
   const list=el("div",undefined,"hubList");
   appendReviewItems(list,type,ids);
   group.append(list);box.append(group);
 }
 // Historical inventory remains accessible, but never competes with the current
 // instruction + checkbox. Reuse the exact same entries and persistence handlers.
 const archived=[...box.querySelectorAll("[data-walk-type]")];
 if(archived.some(group=>group.querySelector("input"))){
  const shelf=el("details",undefined,"hubWalkArchive");
  shelf.dataset.archivePhase=phase.id;
   const archiveKey=act+":"+phase.id+":archive";
  shelf.open=walkExpanded.has(archiveKey);
  shelf.addEventListener("toggle",()=>{if(!shelf.isConnected)return;
   if(shelf.open)walkExpanded.add(archiveKey);else walkExpanded.delete(archiveKey);
  });
  const archivedCount=archived.reduce((count,group)=>count+group.querySelectorAll("input[data-track-id]").length,0);
  shelf.append(el("summary",tr("ตรวจรายการอื่นในช่วงนี้ · ","Review other items in this step · ")+archivedCount+tr(" รายการ"," items")));
  shelf.append(el("p",tr("ใช้เมื่ออยากย้อนตรวจหลายรายการพร้อมกัน ไม่จำเป็นต้องเปิดเพื่อทำรายการปัจจุบัน","Optional bulk review. You do not need this section to mark the current task."),"hubSubtle"));
  if(taskNav.childElementCount>1) shelf.append(taskNav);
  archived.forEach(node=>{
   if(node.querySelector("input"))shelf.append(node);
   else node.remove();
  });
  box.append(shelf);
 }else archived.forEach(node=>node.remove());
 const foot=el("div",undefined,"hubWalkFooter");
 const ref=el("a",tr("ตรวจลำดับกับคู่มือ Steam","Review historical Steam route"));ref.href=data.source;ref.target="_blank";ref.rel="noopener noreferrer";
 foot.append(el("span",tr("ยังไม่ได้ทดสอบจริงในแพตช์ 3.29 · สีแดงคือข้อควรหยุดตรวจ ไม่ใช่สถานะที่เกมส่งมา","Not tested in patch 3.29 · STOP warnings are based on research, not live game telemetry")),ref);box.append(foot);
 return box;
}
function journeyActGuide(act){
 const card=el("section",undefined,"hubActMission");
 card.dataset.goalAct=act;
 const types=scopeTypes(act),summaries=types.map(type=>{
   const list=records(type,act),done=new Set(entries(type));
   return {type,total:list.length,done:list.filter(x=>done.has(x.id)).length,left:list.filter(x=>!done.has(x.id))};
 }).filter(x=>x.total>0);
 const complete=summaries.every(x=>x.done===x.total);
 const h=el("div",undefined,"hubActMissionHead");
 h.append(el("h3",complete?"Act "+act+" · "+tr("Checklist บันทึกครบแล้ว","All checklist entries marked"):"Act "+act+" · "+tr("ทำอย่างไรให้เก็บครบ","What to collect")),el("p",tr(complete?"ตรวจยอดที่เกมนับจริงก่อนออกจาก Act; การติ๊กครบไม่ยืนยัน Achievement จากเกม":"ก่อนเดินเรื่องต่อ ให้ตรวจบทสนทนาที่เสี่ยงพลาด แล้วเก็บ Lore, Waypoint และเควสต์รองที่พบใน Act นี้",complete?"Check actual in-game counters before leaving the Act; manual marks are not proof of an unlock.":"Review missable NPC dialogue before story transitions, plus the Act’s Lore, Waypoints and optional quests."),"hubSubtle"));
 card.append(h);
 const risk=(window.POE_CRITICAL_CHECKPOINTS?.acts?.[act]||[]).filter(s=>s.ids.some(id=>!entries("ears").includes(id)));
 if(risk.length){
   const top=el("div",undefined,"hubActMissionWarning");
   const text=el("div",undefined);text.append(el("strong",tr("จุดเสี่ยงจากคู่มือเก่าที่ยังไม่บันทึกครบ: ","Unchecked historical risk groups: ")+risk.length),el("span",tr("ตรวจเหตุการณ์ก่อนเปลี่ยนสถานะเควสต์ · ไม่ใช่ลำดับเดินเกมที่รับรอง","Review quest transitions before acting. This is not a certified safe route.")));
   const jump=el("button",tr("ดูจุดตรวจที่ยังขาด","Open next risk checkpoint"));jump.type="button";jump.onclick=()=>{
      if(["1","2","3","4","5","6","7","8","9","10"].includes(act)){const phases=window.POE_STEAM_WALK?.acts?.[act]||[];const found=phases.findIndex(p=>p.dialogueIds.some(id=>risk[0].ids.includes(id)));openJourneyScope(act,Math.max(0,found));focusQuest();return;}
      const stages=window.POE_CRITICAL_CHECKPOINTS?.acts?.[act]||[];
      state.focusByAct[act]=stages.findIndex(s=>s.id===risk[0].id);renderView();
      const section=document.querySelector('[data-critical-act="'+act+'"]');section?.scrollIntoView({block:"start"});
   };
   top.append(text,jump);card.append(top);
 }
 const list=el("div",undefined,"hubActMissionList");
 for(const s of summaries){
   const row=el("div",undefined,"hubActMissionItem");
   const left=el("div",undefined,"hubActMissionItemText");
   left.append(el("strong",categoryName(s.type)),el("small",s.done+" / "+s.total+(s.done===s.total?tr(" · บันทึกครบ"," · done"):tr(" · ขาด "," · remaining ")+(s.total-s.done))));
   if(s.left.length){
      const example=el("span",tr("รายการที่ยังขาด: ","Next unchecked: ")+label(s.left[0],s.type),"hubActMissionExample");
      left.append(example);
   }
   const btn=el("button",s.done===s.total?tr("เปิดตรวจซ้ำ","Review"):tr("ดูรายการที่ยังขาด","Show remaining"));btn.type="button";
   btn.dataset.goalCategory=s.type;
   btn.onclick=()=>{
     for(const type of types)routeOpen.delete(act+":"+type);
     routeOpen.add(act+":"+s.type);state.status=s.done===s.total?"all":"todo";state.search="";state.limit=12;
     renderToolbar();renderView();
     document.querySelector('#hubView [data-group="'+s.type+'"]')?.scrollIntoView({block:"start"});
   };
   row.append(left,btn);list.append(row);
 }
 const gate=el("details",undefined,"hubActMissionGate");
 const gateHead=el("summary",undefined);
 const missing=summaries.reduce((sum,x)=>sum+x.total-x.done,0);
 gateHead.append(el("strong",tr("ก่อนออกจาก Act นี้ · ตรวจ ","Before leaving this Act · Review ")+summaries.length+tr(" หมวด"," groups")),el("span",missing===0?tr("บันทึกครบทุกหมวดแล้ว","All groups checked"):tr("ยังขาด ","Remaining: ")+missing+tr(" รายการ"," entries")));
 gate.append(gateHead,list);card.append(gate);
 const bottom=el("p",tr("ใช้ช่องติ๊กเฉพาะหลังทำจริงในเกม · แต่ละ Achievement ต้องตรวจยอดของเกมอีกครั้ง · ข้อมูลเควสต์ยังไม่รับรองแพตช์ 3.29","Check entries only after actual gameplay. Verify each achievement counter in-game; quest guidance is not certified for patch 3.29."),"hubSubtle");
 card.append(bottom);return card;
}
function epilogueRoute(target){
 const all=records("waypoints","Epilogue"),done=new Set(entries("waypoints"));
 const panel=section(tr("Epilogue · ตรวจ Karui Shores","Epilogue · check Karui Shores"));panel.dataset.specialScope="Epilogue";
 panel.append(el("p",tr("หลังจบ Act 10 ไป Karui Shores แล้วเปิดแผนที่ (U) ตรวจว่า Waypoint ใช้งานได้ จากนั้นจึงติ๊กบันทึกเอง · ข้อมูล Wiki ระบุ 90 จุด ยังไม่รับรองยอดเกม 3.30","After Act 10, visit Karui Shores, open the world map (U), and confirm its Waypoint is active before marking it. The Wiki lists 90; the 3.30 game counter remains unverified."),"hubNotice"));
 const karuiRow=el("label",undefined,"hubItem"+(karuiMarked()?" done":""));karuiRow.dataset.karuiShores="true";
 const mark=el("input");mark.type="checkbox";mark.checked=karuiMarked();mark.setAttribute("aria-label",tr("บันทึกว่าเปิด Waypoint Karui Shores แล้ว","Mark Karui Shores Waypoint as activated"));
 const karuiText=el("div",undefined,"hubText");karuiText.append(el("div","Karui Shores","hubName"),el("div",tr("Epilogue · Waypoint ตาม PoE Wiki #89 · บันทึกเมื่อเห็นว่าเปิดแล้วในเกม","Epilogue · PoE Wiki Waypoint #89 · mark only after checking in-game"),"hubMeta"));
 mark.onchange=()=>{const wanted=mark.checked;if(!saveKaruiMarked(wanted)){mark.checked=!wanted;return;}refresh();const restored=document.querySelector('[data-karui-shores="true"] input');restored?.focus({preventScroll:true});};
 karuiRow.append(mark,karuiText);panel.append(karuiRow);
 const source=el("a",tr("อ้างอิง: PoE Wiki — Waypoint","Source: PoE Wiki — Waypoint"));source.href="https://www.poewiki.net/wiki/Waypoint";source.target="_blank";source.rel="noopener noreferrer";panel.append(source);
 panel.append(el("p",tr("Waypoint #90 Oriath และ #91 The Templar Laboratory เป็นข้อมูลประวัติศาสตร์สำหรับเซฟเก่า ไม่ใช่ Karui Shores อย่าติ๊กแทนกัน","Legacy IDs #90 Oriath and #91 The Templar Laboratory are historical save entries, not Karui Shores. Do not mark them as substitutes."),"hubSubtle"));
 const details=el("details");
 details.append(el("summary",tr("รายการประวัติศาสตร์","Historical records")));
 const count=el("div",tr("ติ๊กแล้ว ","Marked: ")+all.filter(x=>done.has(x.id)).length+" / "+all.length,"hubActProgress");details.append(count);
 const list=el("div",undefined,"hubList");
 all.forEach(x=>list.append(itemCard("waypoints",x)));details.append(list);panel.append(details);target.append(panel);
}
// Show conflicts where a player decides what to do, not only in the footer.
function routeEvidencePanel(act){
 const issues={
  "1":[["Fairgraves #34–38 · current 3.29 reports","Fairgraves #34–38 · รายงานใน 3.29","Community reports describe five inaccessible Fairgraves/Bestel dialogues after the Act 1 rework. If the NPC cannot be spoken to, do not mark these as heard or assume the achievement is possible on this league character.","มีรายงานว่าการปรับเควสต์ Act 1 ทำให้บทสนทนา Fairgraves/Bestel 5 รายการเข้าไม่ถึง หากคุยไม่ได้ อย่าติ๊กว่าได้ฟังแล้ว และอย่าสรุปว่าตัวละครในลีกนี้เก็บ All Ears ได้แน่นอน","https://steamcommunity.com/sharedfiles/filedetails/?id=2948321869"]],
  "2":[["Bandits / The Darkness","Bandits / The Darkness","PoE Wiki: talk to each Bandit before the Ancient Seal, but do not kill before The Darkness. Steam guide (titled 3.30; updated 29 Nov 2026) explicitly says DO NOT KILL OR TALK to any Bandit until The Darkness. These are conflicting first-talk instructions without a verified 3.30 resolution. In the local tracker, #101 is Eramir: Oak after Alira, #102 is Oak: The Darkness, and #103 is Eramir: Bandit Lords. PoE Wiki's 101–103 are row numbers with different meanings. Patch 3.30 remains untested.","PoE Wiki: คุย Bandits ทุกคนก่อนเปิด Ancient Seal และยังไม่ฆ่าจนกว่าจะเก็บ The Darkness ส่วนคู่มือ Steam (ชื่อ 3.30; อัปเดต 29 พ.ย. 2026) ห้ามชัดเจนทั้งคุยและฆ่า Bandits ก่อน The Darkness จึงขัดแย้งกันตรงเวลาเริ่มคุยอย่างแท้จริง ไม่สามารถทำตามสองคู่มือพร้อมกันในตัวละครเดียวได้ ต้องตรวจบทสนทนาในเกมก่อนตัดสินใจ และแยกเลขฐานข้อมูล: #101 Eramir: Oak หลังฆ่า Alira, #102 Oak: The Darkness, #103 Eramir: Bandit Lords (เลขแถว Wiki 101–103 ไม่ใช่ ID เดียวกัน) · ยังไม่รับรอง 3.30","https://www.poewiki.net/wiki/Guide:All_Ears_achievement"],["Steam 3.30 guide route","ลำดับตามคู่มือ Steam ชื่อ 3.30","Compare the historical Steam and Wiki routes before irreversible Bandit choices; neither is gameplay-certified for 3.30.","เทียบลำดับจากคู่มือ Steam กับ Wiki ก่อนตัดสินใจฆ่าหรือช่วย ทั้งคู่ยังไม่มีผลทดสอบครบใน 3.30","https://steamcommunity.com/sharedfiles/filedetails/?id=2948321869"]],
  "7":[["Yeena / Helena timing","จังหวะ Yeena / Helena","Source guides differ on several before/after conversations. Check the current STOP step before entering the next area.","คู่มือเก่ามีจังหวะบทสนทนาบางจุดไม่ตรงกัน ตรวจจุดหยุดก่อนเข้าพื้นที่ถัดไป","https://www.poewiki.net/wiki/Guide:All_Ears_achievement"]],
  "9":[["Irasha / Tasuni branch","ทางเลือก Irasha / Tasuni","The legacy #443/#444 identifiers describe one ruler branch. Do not assume a complete 484/484 check proves the alternate route.","ID #443/#444 ในข้อมูลเดิมอ้างถึงทางเลือกผู้ปกครองฝั่งหนึ่ง ห้ามถือว่าติ๊ก 484/484 แล้วยืนยันอีกทางเลือกได้","https://www.poewiki.net/wiki/Guide:All_Ears_achievement"]]
 };
 const list=issues[String(act)]||[];
 if(!list.length)return null;
 const box=el("details",undefined,"hubEvidencePanel");
 box.dataset.evidenceAct=String(act);
 // The initial message stays compact; explicit differences remain one click away.
 box.open=Object.hasOwn(state.evidenceExpandedByAct,String(act))?state.evidenceExpandedByAct[String(act)]:["1","2","9"].includes(String(act));
 const summary=el("summary");
 summary.addEventListener("click",()=>{state.evidenceExpandedByAct[String(act)]=!box.open;});
 summary.append(el("strong",tr("แหล่งข้อมูลมีข้อขัดแย้ง · ตรวจลำดับก่อนเล่นต่อ","Source disagreement · verify before advancing")),el("small",tr("ยังไม่มีหลักฐานเกม 3.29 ยืนยันทุกเงื่อนไข · "+list.length+" ประเด็น","Not fully verified in live 3.29 · "+list.length+" issue(s)")));
 box.append(summary);
 const body=el("div",undefined,"hubEvidenceBody");
 list.forEach(([en,th,detailEN,detailTH,href])=>{
  const entry=el("div",undefined,"hubEvidenceIssue");
  entry.append(el("strong",tr(th,en)),el("p",tr(detailTH,detailEN)));
  const source=el("a",tr("เปิดหลักฐานต้นทาง","Read original source"));
  source.href=href;source.target="_blank";source.rel="noopener noreferrer";
  entry.append(source);body.append(entry);
 });
 body.append(el("p",tr("ระดับหลักฐาน: คู่มือเก่าและ Wiki · ยังไม่มีหลักฐาน 3.29 ครบทุกทางเลือก ห้ามถือว่าเป็นเส้นทางปลอดภัยที่รับรองแล้ว","Evidence: historical guides and Wiki; no complete 3.29 branch-by-branch gameplay verification. Not a certified missable-safe route."),"hubSubtle"));
 box.append(body);return box;
}
function renderRoute(target){if(state.act==="Labyrinth"||state.act==="Vaal"){specialLoreRoute(target,state.act);return;}if(state.act==="Epilogue"){epilogueRoute(target);return;}const act=state.act==="all"?"1":state.act, panel=section("Act "+act+" · "+tr("รายการเก็บ Achievement","Achievement route"));
panel.classList.add("hubCampaignRoute");
panel.firstElementChild.classList.add("sr");
const reference=el("details",undefined,"hubReferenceShelf");reference.dataset.referenceAct=act;
reference.open=state.referenceShelfOpen;
reference.addEventListener("toggle",()=>{if(reference.isConnected)state.referenceShelfOpen=reference.open;});
const referenceTitle=el("summary");
// Record the user's explicit choice before native details toggle; frequent route re-renders can occur before an async toggle event.
referenceTitle.addEventListener("click",()=>{state.referenceShelfOpen=!reference.open;});
  referenceTitle.append(el("strong",tr("แหล่งอ้างอิงและรายการ Act นี้","Sources and full Act checklist")));
reference.append(referenceTitle);
const filters=el("div",undefined,"hubControls hubReferenceFilters");
const search=el("input");search.type="search";search.value=state.search;
search.placeholder=tr("ค้นหาใน Act นี้…","Search this Act…");search.setAttribute("aria-label",tr("ค้นหาใน Act นี้","Search this Act"));
const filter=el("select");filter.setAttribute("aria-label",tr("ตัวกรองสถานะ","Filter by collection status"));
for(const [id,caption] of [["all",tr("ทุกสถานะ","All statuses")],["todo",tr("ยังไม่เก็บ","Not collected")],["done",tr("เก็บแล้ว","Collected")]]){
 const option=el("option",caption);option.value=id;filter.append(option);
}
filter.value=state.status;
search.oninput=()=>{const caret=search.selectionStart;state.search=search.value;state.limit=40;renderView();const replacement=document.querySelector(".hubReferenceFilters input");replacement.focus({preventScroll:true});replacement.setSelectionRange(caret,caret);};
filter.onchange=()=>{state.status=filter.value;state.limit=40;renderView();document.querySelector(".hubReferenceFilters select").focus({preventScroll:true});};
const searchLabel=el("label",tr("ค้นหาใน Act นี้","Search this Act")),filterLabel=el("label",tr("สถานะรายการ","Item status"));
searchLabel.append(search);filterLabel.append(filter);filters.append(searchLabel,filterLabel);reference.append(filters);
const actMission=journeyActGuide(act);
if(["1","2","3","4","5","6","7","8","9","10"].includes(act)){
 const route=actSteamGuide(act);
 if(route){
  panel.append(route);
  const currentStep=route.querySelector(".hubWalkNavigator select");
  if(currentStep){
   const journal=el("nav",undefined,"vdRouteJournal");
   const heading=tr("Act "+act+" · เส้นทาง","Act "+act+" · Route");
   journal.setAttribute("aria-label",heading);
   journal.append(el("h3",heading));journalFrame(journal);
   const phases=window.POE_STEAM_WALK.acts[act], selected=Number(currentStep.value), marks={
    dialogueIds:new Set(entries("ears")),loreIds:new Set(entries("lore")),
    waypointIds:new Set(entries("waypoints")),sidequestIds:new Set(entries("sidequests"))
   }, confirmations=currentReview().confirmedStages||{};
   const pages=el("ol");
   for(let index=0;index<phases.length;index++){
    const phase=phases[index], item=el("li");
    const text=descEN()?(phase.headingEN||phase.quest||phase.place):(phase.heading||phase.place);
    const button=el("button");
    button.type="button";
    const stateMark=el("span",undefined,"vdRouteState");stateMark.setAttribute("aria-hidden","true");
    button.append(el("span",text,"vdRouteTitle"),stateMark);
    const pending=Object.entries(marks).some(([field,done])=>(phase[field]||[]).some(id=>!done.has(id)));
    const reviewPending=phase.requiresManualConfirmation&&confirmations[act+":"+phase.id]!==true;
    const hasWork=Object.keys(marks).some(field=>phase[field]?.length)||phase.requiresManualConfirmation;
    const checkedStop=(phase.stopIds||[]).every(id=>marks.dialogueIds.has(id))&&(phase.stopWaypointIds||[]).every(id=>marks.waypointIds.has(id));
    if(index===selected)button.setAttribute("aria-current","step");
    if(hasWork&&!pending&&!reviewPending&&checkedStop){
     button.dataset.checked="true";stateMark.textContent="✓";
     button.setAttribute("aria-label",text+" · "+tr("ติ๊กครบในคู่มือ","Checklist marked"));
    }
    if(currentStep.options[index]?.dataset.stopPending==="true"){
     button.dataset.risk="true";stateMark.textContent="♦";
     button.setAttribute("aria-label",text+" · "+tr("ยังมีจุด STOP","STOP pending"));
    }
    button.onclick=()=>{
     if(index===selected){focusQuest();return;}
     currentStep.value=String(index);
     currentStep.dispatchEvent(new Event("change",{bubbles:true}));
    };
    item.append(button);pages.append(item);
   }
   journal.append(pages);
   panel.insertBefore(journal,route);
   const fitJournalRows=()=>{
    if(!pages.isConnected||!pages.clientWidth)return;
    const style=getComputedStyle(pages),limit=parseFloat(style.maxHeight);
    const padding=parseFloat(style.paddingBottom),top=pages.getBoundingClientRect().top;
    let lastEdge=0;
    for(const row of pages.children){
     const edge=row.getBoundingClientRect().bottom-top+pages.scrollTop;
     if(edge+padding>limit)break;
     lastEdge=edge;
    }
    const desired=lastEdge?Math.ceil(lastEdge+padding)+"px":"";
    if(pages.style.blockSize!==desired)pages.style.blockSize=desired;
    const current=pages.querySelector('[aria-current="step"]'),list=pages.getBoundingClientRect();
    const bottom=current?.getBoundingClientRect().bottom;
    if(bottom>list.bottom-padding)pages.scrollTop+=bottom-list.bottom+padding;
   };
   let journalWidth,fitPending=false;
   const queueJournalFit=()=>{
    if(fitPending||!pages.isConnected)return;
    fitPending=true;
    requestAnimationFrame(()=>{fitPending=false;fitJournalRows();});
   };
   // Defer geometry writes outside the observed frame (notably WebKit).
   journalLayoutObserver=new ResizeObserver(([entry])=>{
    if(journalWidth===entry.contentRect.width)return;
    journalWidth=entry.contentRect.width;
    queueJournalFit();
   });
   journalLayoutObserver.observe(journal);
   document.fonts.ready.then(queueJournalFit);
  }
 }
 const moreMission=el("details",undefined,"hubActSummaryMore");moreMission.dataset.actSummary=act;
 moreMission.append(el("summary",tr("ดูภาพรวม 4 Achievement / รายการที่ยังขาด","View four-achievement overview and remaining tasks")),actMission);
 reference.append(moreMission);
 if(["2","3","4","5","6","7","8","9","10"].includes(act)){const more=el("details",undefined,"hubHistoricalRisks");more.dataset.historicalRisks=act;more.open=historicalOpen.has(act);const summary=el("summary",tr("ตรวจจุดเสี่ยงรายเควสต์เพิ่มเติม · แหล่งอ้างอิง PoE Wiki","More historic quest warnings · PoE Wiki evidence"));summary.onclick=()=>{if(more.open)historicalOpen.delete(act);else historicalOpen.add(act);};more.append(summary);const critical=criticalPanel(act);if(critical)more.append(critical);more.addEventListener("toggle",()=>{if(!more.isConnected)return;if(more.open)historicalOpen.add(act);else historicalOpen.delete(act);});reference.append(more);}
 }else{reference.append(actMission);const critical=criticalPanel(act);if(critical)reference.append(critical);}
const extraWarn=supplementalWarnings(act);if(extraWarn)reference.append(extraWarn);
if(act==="10"){reference.append(el("p",tr("Act 10: ฐานข้อมูลปี 2025 ไม่มีคำเตือนก่อนเปลี่ยนสถานะเควสต์แยกต่างหาก ไม่ได้หมายความว่าปลอดภัยในเกม 3.29","Act 10: the 2025 source has no separate pre-transition STOP groups. This is not proof of safety or 3.29 gameplay verification."),"hubNotice"));const followup=postQuestPanel(act);if(followup)reference.append(followup);}
["ears","lore","waypoints","sidequests"].forEach(type=>{
const rows=records(type,act),count=rows.filter(x=>entries(type).includes(x.id)).length;
const chapter=el("details",undefined,"hubChapter");chapter.dataset.group=type;
chapter.open=routeOpen.has(act+":"+type)||!!state.search.trim();
const summary=el("summary"),left=el("span",undefined,"hubChapterTitle");
left.append(el("strong",categoryName(type)),el("small",names[type]));summary.append(left,el("span",count+" / "+rows.length,"hubChapterCount"));
chapter.append(summary);
const content=el("div",undefined,"hubChapterBody");
if(type==="ears"){const note=el("p",undefined,"hubSubtle");const source=el("a","PoE Wiki · All Ears / Act "+act);source.href="https://www.poewiki.net/wiki/Guide:All_Ears_achievement#Act_"+act;source.target="_blank";source.rel="noopener noreferrer";note.append(tr("เรียงตามแถว Wiki 2025 · ","Ordered by 2025 Wiki rows · "),source);content.append(note);}
addList(content,type,act,state.limit,true);chapter.append(content);
summary.addEventListener("click",()=>{if(state.search.trim())return;const key=act+":"+type;if(chapter.open)routeOpen.delete(key);else routeOpen.add(key);});
chapter.addEventListener("toggle",()=>{if(!chapter.isConnected||state.search.trim())return;const key=act+":"+type;if(chapter.open)routeOpen.add(key);else routeOpen.delete(key);});
reference.append(chapter);
});const rewardChapter=renderActRewards(act);if(rewardChapter)reference.append(rewardChapter);
panel.append(reference);
const evidence=routeEvidencePanel(act);if(evidence)panel.insertBefore(evidence,reference);
target.append(panel);}
function renderCategory(target,type){const panel=section(categoryName(type)+" · "+names[type]);
const desc={lore:tr("Lore 140 รายการแบ่งเป็น Campaign, Labyrinth และ Vaal Side Areas โดย Letters of Exile และหนังสือ Library อาจออกซ้ำ ต้องนับเฉพาะข้อความ/เล่มที่ยังไม่ได้เก็บจริง","140 historical Lore entries across the campaign, Labyrinth and Vaal Side Areas. Letters of Exile and Library book variants can repeat; only mark a distinct entry after encountering it."),
waypoints:tr("Waypoint เดิม 91 รายการ (รวมจุดเก่า 2 จุด) และมี Karui Shores แยกไว้ใน Epilogue · ยอดตาม Wiki 90 จุด แต่ยังไม่รับรองในเกม 3.30","91 historical Waypoint records (including two obsolete entries) plus a separate Karui Shores mark in Epilogue. The Wiki lists 90; 3.30 is not gameplay-certified."),
sidequests:tr("Side Quest 30 รายการจากชุดอ้างอิง 3.9 ต้องตรวจ quest-state ก่อนรับรอง","30 historical optional quest entries. Confirm each quest state and turn-in in-game before marking it."),
ears:tr("All Ears 484 บทสนทนา (รายการเดิมแสดงด้านล่าง)","All Ears: 484 historical dialogue topics. Mark only conversations actually heard in-game.")};
panel.append(el("p",desc[type],"hubSubtle"));
if(type==="waypoints"){const shortcut=el("button",tr(karuiMarked()?"Karui Shores · บันทึกแล้ว (เปิดตรวจ)":"Karui Shores · ยังไม่บันทึก (เปิดตรวจ)","Karui Shores · "+(karuiMarked()?"marked":"not marked")+" (review)"));shortcut.type="button";shortcut.onclick=()=>openJourneyScope("Epilogue");panel.append(shortcut);}
if(type==="lore"){
 const specialPick=el("div",undefined,"hubLoreNavigation");
 specialPick.append(el("p",tr("No Stone Unturned: Campaign 114 · Labyrinth 10 · Vaal Side Areas 16 (รวม 140 ชิ้น)","No Stone Unturned: Campaign 114 · Labyrinth 10 · Vaal Side Areas 16 (total 140 Lore entries)"),"hubSubtle"));
 [["Labyrinth",tr("เปิดขั้นตอน The Labyrinth · 10","Open Labyrinth guide · 10")],["Vaal",tr("เปิดคู่มือ Vaal Letter · 16","Open Vaal Letter guide · 16")]].forEach(([scope,txt])=>{
  const btn=el("button",txt);btn.type="button";btn.onclick=()=>{openJourneyScope(scope);focusQuest();};specialPick.append(btn);
 });
 panel.append(specialPick);
const tips=el("p",tr("สำรวจ Lore ในเกมโดยคลิกวัตถุให้ระบบนับ ไม่จำเป็นต้องอ่านข้อความจนจบ · Letters of Exile และหนังสือใน The Library อาจต้องเข้า Instance ใหม่เพื่อให้พบทุกชิ้น","Interact with each Lore object in-game and verify the counter; you do not need to read every line. Letters of Exile and Library books may repeat across instances, so revisit until you find each distinct entry."),"hubNotice");panel.append(tips);
const vaal=el("details",undefined,"hubChapter hubVaal");vaal.append(el("summary",tr("ค้นหา Vaal Letter ตามชื่อ Vaal Side Area","Find Vaal Letters by Side Area name")),vaalPanel());panel.append(vaal);
}
addList(panel,type,state.act,state.limit);target.append(panel);}
function getSafety(){const c=active(),s=getBackupState(LORE),r=s.byCharacter[c.id]||{};return r.safety&&typeof r.safety==="object"?r.safety:{};}
function updateSafety(key,value){const c=active(),s=getBackupState(LORE),r=s.byCharacter[c.id]||{};r.safety=Object.assign({},r.safety||{}, {[key]:value});s.byCharacter[c.id]=r;
try{localStorage.setItem(LORE,JSON.stringify(s));refresh();}catch(e){alert(tr("บันทึกคำเตือน Act 2 ไม่ได้","Could not save Act 2 quest preflight."));}}
function safetyPanel(){
 const wrap=el("div",undefined,"hubPanel");
 wrap.append(
   el("h3",tr("ก่อนตัดสินใจกับ Bandits · ตรวจ The Darkness","Before choosing Bandits · check The Darkness")),
   el("p",tr("PoE Wiki ให้คุย Bandits ก่อน Ancient Seal แต่คู่มือ Steam (ชื่อ 3.30; อัปเดต 29 พ.ย. 2026) ห้ามคุยและฆ่าก่อน The Darkness · ลำดับแรกพบขัดแย้งกันโดยตรง ยังไม่มีผลทดสอบ 3.30 ยืนยันทางใด บันทึกเฉพาะสิ่งที่พบจริงและตรวจบทสนทนาก่อนฆ่าหรือช่วย",
     "PoE Wiki says TALK to Bandits before Ancient Seal, but Steam guide (titled 3.30; updated 29 Nov 2026) explicitly says DO NOT TALK or KILL before The Darkness. The instructions conflict; no route is verified for 3.30. Record only observed dialogue, and review before killing or helping."),"hubSubtle")
 );
 wrap.append(el("p",tr(
   "สำคัญสำหรับ All Ears: คู่มือปี 2025 อธิบายหัวข้อ Eramir หลังฆ่า Bandits ตัวแรก ตัวที่สอง และหลังฆ่าครบทั้งสาม หากเลือกช่วย Bandit เส้นทางนี้จะใช้ตามลำดับเดียวกันไม่ได้ และยังไม่มีหลักฐานทดสอบในโปรเจกต์ว่า Book of Reform กู้หัวข้อที่พลาดไปใน 3.30 ได้",
   "All Ears caution: the 2025 route includes distinct Eramir topics after your first kill, second kill and all three kills. Helping a Bandit does not follow the same route. No in-game 3.30 evidence here establishes that Book of Reform can restore missed dialogue."
 ),"hubCheckpointRisk"));
 const s=getSafety(),grid=el("div",undefined,"hubCheckGrid");
 const checks=[
  ["alira","เคยคุย Alira (ยังไม่รับรองเวลา)","Spoke to Alira (timing unverified)"],
  ["oak","เคยคุย Oak (ยังไม่รับรองเวลา)","Spoke to Oak (timing unverified)"],
  ["kraityn","เคยคุย Kraityn (ยังไม่รับรองเวลา)","Spoke to Kraityn (timing unverified)"],
  ["seal","เปิด Ancient Seal แล้ว","Opened the Ancient Seal"],
  ["darkness","ฟัง The Darkness ครบตามเงื่อนไขแล้ว","Heard all applicable Darkness topics"]
 ];
 checks.forEach(([id,th,en])=>{
   const label=el("label"),checkbox=el("input");
   checkbox.type="checkbox";checkbox.checked=s[id]===true;checkbox.dataset.safety=id;
   checkbox.onchange=()=>updateSafety(id,checkbox.checked);
   label.append(checkbox,document.createTextNode(tr(th,en)));grid.append(label);
 });
 wrap.append(grid);
 const choices=el("div",undefined,"hubControls");
 [["first","Bandit ที่ฆ่าคนแรก","First Bandit you killed"],["second","Bandit ที่ฆ่าคนที่สอง","Second Bandit you killed"]].forEach(([key,th,en])=>{
   const group=el("div"),name=el("label",tr(th,en)),select=el("select");
   select.dataset.kill=key;
   [["",tr("ยังไม่ได้ฆ่า / ไม่แน่ใจ","Not killed / unsure")],["Alira","Alira"],["Oak","Oak"],["Kraityn","Kraityn"]].forEach(([value,title])=>{
      const opt=el("option",title);opt.value=value;select.append(opt);
   });
   select.value=s[key]||"";
   select.onchange=()=>{
     const value=select.value,other=key==="first"?"second":"first";
     if(value&&value===getSafety()[other]){
       alert(tr("Bandits ที่ฆ่าคนแรกและคนที่สองต้องต่างกัน","Your first and second defeated Bandits must be different."));
       select.value=s[key]||"";return;
     }
     updateSafety(key,value);
   };
   group.append(name,select);choices.append(group);
 });
 wrap.append(choices);
 const state=el("div",undefined,"hubNotice"),saved=getSafety(),sealed=!!(saved.seal&&saved.darkness);
 let message=sealed?
   tr("บันทึก Ancient Seal และ The Darkness แล้ว · ตรวจบทสนทนาของ Bandits ที่ยังมีอยู่ก่อนเลือกฆ่าหรือช่วย",
      "Ancient Seal and Darkness are marked. Verify all available Bandit dialogue before deciding whom to kill or help."):
   tr("ยังไม่ได้บันทึก Ancient Seal และ The Darkness ครบ · อย่าเพิ่งฆ่าหรือช่วย Bandits",
      "Ancient Seal and Darkness are not both marked. Do not kill or help Bandits yet.");
 if((saved.first||saved.second)&&!sealed)message=tr(
   "ระวัง: บันทึกว่าฆ่า Bandit แล้ว แต่ยังไม่ยืนยัน Ancient Seal / The Darkness · อาจพลาดบทสนทนา",
   "Warning: a Bandit kill was recorded before Seal / Darkness verification. Dialogue may already have been missed."
 );
 state.textContent=message;wrap.append(state);
 if(saved.first||saved.second){
   const remaining=["Alira","Oak","Kraityn"].filter(n=>n!==saved.first&&n!==saved.second);
   wrap.append(el("p",tr(
     "หลังฆ่าตัวแรก ให้คุย Eramir ตามชื่อ Bandit ที่ฆ่า; หลังฆ่าตัวที่สอง ให้คุยตามชื่อ Bandit ที่ยังรอด (",
     "After your first kill, hear Eramir's topic for the defeated Bandit. After your second, hear the topic for the survivor ("
   )+(remaining.join(", ")||tr("ไม่มี","none"))+tr(") · ต้องตรวจหัวข้อจริงในเกม (Wiki แถว 101–103)",") · verify actual in-game topics (Wiki rows 101–103)."),"hubSubtle"));
 }
 const wiki=el("a",tr("อ่านเงื่อนไข Act 2 จาก PoE Wiki","Review Act 2 requirements on PoE Wiki"));
 wiki.href="https://www.poewiki.net/wiki/Guide:All_Ears_achievement#Act_2";wiki.target="_blank";wiki.rel="noopener noreferrer";wrap.append(wiki);
 return wrap;
}
const vaalMap=[
["Abandoned Dam","Atziri Is My","The Dried Lake"],["Ancient Catacomb","Queen Atziri Forfeited","The Dried Lake"],["Arcane Chambers","What Did I","The Lunaris Temple"],["Blind Alley","Atziri Is My","The Quay / Grain Gate"],
["Clouded Ledge","I Had Nothing","The Ridge"],["Concealed Caldarium","I Had Nothing","The Bath House"],["Concealed Cavity","Atziri Promises Us","The Coast / Tidal Island (Act 6)"],["Covered-up Hollow","There Was No","The Den / Fellshrine Ruins"],["Cremated Archives","I Am Templar","The Torched Courts"],["Deathly Chambers","I Have Been","The Ossuary"],
["Desolate Isle","I Had Nothing","The Boiling Lake"],["Desolate Track","For Seven Years","The Ascent / Descent"],["Disused Furnace","I Should Have","The Crematorium"],["Entombed Alcove","Atziri Is My","The Crypt"],["Entombed Chamber","Queen Atziri Forfeited","The Catacombs"],
["Flooded Complex","I Had Nothing","The Causeway"],["Forbidden Archives","I Am Templar","The Templar Courts"],["Forbidden Chamber","For Seven Years","The Vaal Ruins / Caverns"],["Forgotten Conduit","I Had Nothing","The Aqueduct"],["Forgotten Oubliette","Atziri Promises Us","The Lower Prison (Act 6)"],
["Haunted Mineshaft","I Should Have","The Crystal Veins / Tunnel"],["Hidden Patch","I Should Have","The Old Fields / Crossroads"],["Inner Grounds","A Ring","The Imperial Gardens"],["Moonlit Chambers","What Did I","The Lunaris Temple (Act 8)"],["Mystical Clearing","I Was To","The Riverways"],
["Narrow Ravine","I Am But","The Western Forest / Wetlands"],["Neglected Cellar","Our Queen Has","The Marketplace / Battlefront"],["Quarantined Quarters","I Was To","The Slums"],["Radiant Pools","I Had Nothing","The Mud Flats (Act 6)"],["Reclaimed Barracks","The Artefacts Which","The Control Blocks"],
["Remote Gulch","What Did I","Prisoner's Gate / Ship Graveyard"],["Restricted Collection","My Beautiful Queen","The Reliquary"],["Restricted Gallery","What Did I","The Library / Archives"],["Sacred Chambers","I Am But","Solaris Temple"],["Sealed Basement","I Am Templar","Oriath Square / Ravaged Square"],
["Sealed Corridors","For Seven Years","The Sceptre of God"],["Sealed Repository","I Had Nothing","The Crypt (Act 7)"],["Secluded Canal","The Artefacts Which","Oriath Square / Canals"],["Secluded Copse","Our Queen Has","Northern Forest / Dread Thicket"],
["Secret Laboratory","There Was No","Chamber of Sins"],["Shifting Sands","I Had Nothing","The Vastiri Desert"],["Side Chapel","My Beautiful Queen","Cathedral Rooftop"],["Stagnant Canal","There Was No","The Docks"],["Strange Sinkhole","Atziri Promises Us","Cavern of Wrath / Coast"],["Sunken Shingle","I Had Nothing","The Ship Graveyard / Reef"],["Twisted Inquisitorium","I Have Been","Chamber of Innocence"],["Walled-off Ducts","I Had Nothing","The Sewers / Toxic Conduits"]
];
function vaalPanel(){const box=el("div",undefined,"hubPanel");box.append(el("h3",tr("Vaal Letter / Research Journal · ค้นหาตามชื่อพื้นที่","Vaal Letter / Research Journal · search by Side Area name")),el("p",tr("Vaal Side Area เกิดแบบสุ่ม ข้อมูลชื่อพื้นที่มาจาก PoE Wiki ปี 2025 ต้องเทียบสิ่งที่พบจริงใน 3.30 ก่อนทำเครื่องหมาย","Vaal Side Areas appear at random. This area-to-lore mapping is from the 2025 Wiki; confirm what you encounter in 3.30 before marking it."),"hubSubtle"));
box.append(el("div",tr("สำหรับ 3.30: Vaal Side Areas ไม่เกิดใน Maps แล้ว ตารางนี้เป็นข้อมูล Lore เก่าตามชื่อพื้นที่ ไม่ใช่คำรับรองเส้นทางฟาร์มใน Campaign ตรวจพื้นที่และ Lore ที่พบจริงก่อนติ๊ก","For 3.30: Vaal Side Areas no longer spawn in Maps. This is a historical area-to-lore list, not a certified Campaign farming route. Verify the actual area and lore before checking."),"hubNotice"));
const input=el("input");input.type="search";input.placeholder=tr("พิมพ์ชื่อ เช่น Concealed Caldarium","Type an area name, e.g. Concealed Caldarium");input.value=state.vaalQuery;input.setAttribute("aria-label",tr("ค้นหาชื่อ Vaal Side Area","Search Vaal Side Area name"));const result=el("div",undefined,"hubList");box.append(input,result);
const show=()=>{result.replaceChildren();const q=input.value.trim().toLowerCase();if(q.length<2){result.append(el("p",tr("พิมพ์ชื่อพื้นที่อย่างน้อย 2 ตัวอักษร","Enter at least 2 characters to search for an area"),"hubSubtle"));return;}const entries=vaalMap.filter(x=>(x[0]+" "+x[2]).toLowerCase().includes(q)).slice(0,10);
entries.forEach(m=>{const lore=L.entries.find(x=>x.act==="Vaal"&&x.name.toLowerCase().includes(m[1].toLowerCase()));const r=el("div",undefined,"hubItem"),info=el("div",undefined,"hubText");info.append(el("div",m[0],"hubName"),el("div",m[2]+" · "+(lore?lore.name+" · Wiki #"+(lore.wikiRow||"?"):tr("ยังไม่พบรายการที่ตรงกัน","No exact lore match yet")),"hubMeta"));if(lore){const b=el("button",entriesForVaal(lore)?tr("สำรวจแล้ว · ยกเลิก","Marked · undo"):tr("บันทึกว่าสำรวจแล้ว","Mark as collected"));b.onclick=()=>{if(writeMarks("lore",lore.id,!entriesForVaal(lore)))refresh();};r.append(b);}r.prepend(info);result.append(r)});
if(!entries.length)result.append(el("div",tr("ไม่พบชื่อพื้นที่ในตารางต้นทาง อย่าเดาชื่อ Lore จากพื้นที่ที่ชื่อคล้ายกัน","This area is not in the checked reference list. Do not guess a Lore item from a similar name."),"hubNotice"));};input.oninput=()=>{state.vaalQuery=input.value;show();};show();const ref=el("a",tr("ที่มา: PoE Wiki — Vaal side area","Source: PoE Wiki — Vaal side area"));ref.href="https://www.poewiki.net/wiki/Vaal_side_area";ref.target="_blank";ref.rel="noopener noreferrer";box.append(ref);return box;}
function entriesForVaal(lore){return entries("lore").includes(lore.id);}
function currentReview(){const c=active(),s=safeParse(HUB);return s&&s.schema===2&&s.byCharacter&&s.byCharacter[c.id]||{};}
function saveReview(review){const c=active(),raw=safeParse(HUB),s=raw&&raw.schema===2&&raw.byCharacter?raw:{schema:2,byCharacter:{}};s.byCharacter[c.id]=review;try{localStorage.setItem(HUB,JSON.stringify(s));return true;}catch(e){alert("บันทึกจุดตรวจสอบไม่ได้");return false;}}
function reviewPanel(){const panel=section(tr("ตรวจยอด Achievement กับเกม","Compare achievement counts with your game"));
panel.append(el("p",tr("กรอกยอด Achievement ที่เกมแสดง แล้วเทียบกับจำนวนที่ติ๊กไว้ในเว็บ · หากไม่ตรง ให้ย้อนตรวจรายการก่อนหน้า เว็บไม่รู้ว่าชิ้นใดเกมยังไม่นับ","Enter the achievement count shown in-game and compare it with your marked entries. If they differ, review previous steps; this site cannot identify which items the game did not count."),"hubSubtle"));
if(state.reviewType==="waypoints")panel.append(el("p",tr("Locomancer: 89 Waypoint จากฐานเดิม + Karui Shores 1 จุดที่บันทึกแยกใน Epilogue · ตรวจบนแผนที่ (U) และเทียบยอดเกมจริง","Locomancer: 89 legacy-mapped Waypoints plus one separate Karui Shores checkbox in Epilogue. Check the world map (U) and compare the real in-game total."),"hubNotice"));
const controls=el("div",undefined,"hubControls hubCountControls"),select=el("select"),input=el("input"),cmp=el("button",tr("เปรียบเทียบยอด","Compare counts"));
select.setAttribute("aria-label",tr("เลือก Achievement ที่จะตรวจ","Select achievement to compare"));Object.entries(names).forEach(([k,v])=>{const o=el("option",v);o.value=k;select.append(o)});select.value=state.reviewType;select.onchange=()=>{state.reviewType=select.value;state.gameCount="";renderView();};input.type="number";input.min="0";input.max=String(state.reviewType==="waypoints"?activeTotals.waypoints:totals[state.reviewType]);input.step="1";input.value=state.gameCount;input.placeholder=tr("จำนวนที่เกมแสดง","Count shown in-game");input.setAttribute("aria-label",tr("กรอกจำนวนที่เกมแสดง","Enter actual in-game count"));input.oninput=()=>state.gameCount=input.value;
cmp.className="primary";const out=el("div");cmp.onclick=()=>{const n=Number(input.value);out.replaceChildren();if(input.value.trim()===""||!Number.isInteger(n)||n<0||n>(state.reviewType==="waypoints"?activeTotals.waypoints:totals[state.reviewType])){out.append(el("div",tr("กรอกจำนวนเต็มตั้งแต่ 0 ถึง ","Enter a whole number from 0 to ")+(state.reviewType==="waypoints"?activeTotals.waypoints:totals[state.reviewType]),"hubNotice"));return;}const checked=activeProgress(state.reviewType),diff=checked-n;const summary=el("div",tr("ที่ติ๊กในเว็บ: ","Marked in guide: ")+checked+tr(" / เกม: "," / in-game: ")+n+". "+(diff===0?tr("ยอดเท่ากัน แต่ยังต้องตรวจว่าทุกชิ้นถูกนับจริง","Counts match, but you still need to verify each item is counted in-game"):diff>0?tr("เว็บมากกว่าเกม ","Guide marks exceed game count by ")+diff+tr(" รายการ"," items"):tr("เกมมากกว่าเว็บ ","Game count exceeds guide marks by ")+(-diff)+tr(" รายการ"," items")),diff===0?"hubGood":"hubNotice");out.append(summary);const baseline=currentReview()?.baselines?.[state.reviewType];if(diff!==0&&baseline){const added=entries(state.reviewType).filter(id=>(state.reviewType!=="waypoints"||id!==90&&id!==91)&&!baseline.ids.includes(id)),addedKarui=state.reviewType==="waypoints"&&karuiMarked()&&baseline.karuiShores!==true,t=el("div",undefined,"hubSection");t.append(el("p",tr("รายการที่ติ๊กเพิ่มหลังจากครั้งล่าสุดที่ยอดตรงกัน ใช้ช่วยย้อนตรวจ ไม่ได้หมายความว่าเกมไม่นับรายการเหล่านี้:","Items marked since the last matching-count checkpoint. Use this list for review; it does not prove the game failed to count these entries:"),"hubSubtle"));const ul=el("ul");added.slice(0,45).forEach(id=>{const x=collections[state.reviewType].find(z=>z.id===id);if(x)ul.append(el("li",label(x,state.reviewType)))});if(addedKarui)ul.append(el("li","Karui Shores"));if(!added.length&&!addedKarui)ul.append(el("li",tr("ไม่มีรายการที่ติ๊กเพิ่มหลังจุดเทียบยอด ลองตรวจรายการก่อนหน้านั้นและรายการที่ยังค้าง","No new marks since your checkpoint. Review earlier and still-unchecked entries.")));t.append(ul);out.append(t);}};
const checkpoint=el("button",tr("บันทึกจุดที่ยอดตรงกัน","Save matching-count checkpoint"));checkpoint.onclick=()=>{const n=Number(input.value),type=state.reviewType;if(input.value.trim()===""||!Number.isInteger(n)||n!==activeProgress(type)){alert(tr("บันทึกได้เมื่อยอดในเกมเท่ากับจำนวนที่ติ๊กไว้ในเว็บเท่านั้น","You can save a checkpoint only when the in-game count matches your guide marks."));return;}const s=currentReview();if(!s.baselines)s.baselines={};s.baselines[type]={count:n,ids:entries(type).filter(id=>type!=="waypoints"||id!==90&&id!==91),karuiShores:type==="waypoints"&&karuiMarked(),at:new Date().toISOString()};if(saveReview(s)){out.replaceChildren();out.append(el("div",tr("บันทึกจุดเทียบยอดแล้ว (ยืนยันเฉพาะตัวเลข ไม่ใช่การปลด Achievement)","Matching-count checkpoint saved (numbers only, not achievement unlock confirmation)."),"hubGood"));}};
const countSelect=el("label",undefined,"hubCountField");
countSelect.append(el("span",tr("Achievement","Achievement")),select);
const countInput=el("label",undefined,"hubCountField");
countInput.append(el("span",tr("ยอดที่เกมแสดง","In-game count")),input);
input.placeholder="0";
controls.append(countSelect,countInput,cmp,checkpoint);panel.append(controls,out);
const old=currentReview()?.baselines?.[state.reviewType];if(old)panel.append(el("p",tr("จุดเทียบยอดล่าสุด: ","Last matching checkpoint: ")+old.count+tr(" รายการ · "," entries · ")+old.at,"hubSubtle"));
const safety=el("details",undefined,"hubChapter");safety.append(el("summary",tr("ตรวจจุดเสี่ยง Act 2 · Bandits / Ancient Seal","Review Act 2 risks · Bandits / Ancient Seal")),safetyPanel());
panel.append(safety,exportPanel());return panel;}
function importedBaselines(value){
 const result={};
 for(const type of Object.keys(names)){
  const checkpoint=value?.[type];
  if(!checkpoint||!Number.isInteger(checkpoint.count)||checkpoint.count<0||checkpoint.count>totals[type]||
   !Array.isArray(checkpoint.ids)||typeof checkpoint.at!=="string"||!Number.isFinite(Date.parse(checkpoint.at)))continue;
  const restored={count:checkpoint.count,ids:validIDs(type,checkpoint.ids),at:checkpoint.at};
  if(typeof checkpoint.karuiShores==="boolean")restored.karuiShores=checkpoint.karuiShores;
  result[type]=restored;
 }
 return result;
}
function exportPanel(){const panel=el("div",undefined,"hubPanel");panel.append(el("h3",tr("สำรองข้อมูลทุก Achievement","Back up all tracked achievements")),el("p",tr("ส่งออกเป็นไฟล์เดียวสำหรับทุกตัวละคร · เมื่อนำเข้าจะเพิ่มเป็นตัวละครใหม่ ไม่เขียนทับข้อมูลเดิม","Export one file for all characters. Import adds new character entries and does not overwrite existing ones."),"hubSubtle"));
const row=el("div",undefined,"hubInlineRow"),exp=el("button",tr("ดาวน์โหลด Backup รวม","Download combined backup")),imp=el("button",tr("นำเข้า Backup รวม","Import combined backup")),file=el("input");file.type="file";file.accept="application/json,.json";file.hidden=true;
exp.className="primary";exp.onclick=()=>{const s=B.read(),l=getBackupState(LORE),x=getBackupState(EXTRA),h=safeParse(HUB)||{},r=safeParse(RULER)||{};const characters=s.characters.map(c=>{const lr=l.byCharacter[c.id]||{},ex=x.byCharacter[c.id]||{},rv=h.byCharacter&&h.byCharacter[c.id]||{};return {name:c.name,ears:validIDs("ears",c.checked),lore:validIDs("lore",lr.lore),waypoints:validIDs("waypoints",ex.waypoints),sidequests:validIDs("sidequests",ex.sidequests),safety:lr.safety||{},baselines:rv.baselines||{},confirmedStages:rv.confirmedStages||{},rulerChoice:["Irasha","Tasuni"].includes(r[c.id])?r[c.id]:"undecided",karuiShores:(safeParse(KARUI)||{})[c.id]===true};});const blob=new Blob([JSON.stringify({app:"poe-unified-companion",schema:2,exportedAt:new Date().toISOString(),characters},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download="poe-achievements-all-characters.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);};
imp.onclick=()=>file.click();file.onchange=async()=>{const f=file.files[0];file.value="";if(!f||f.size>4e6){alert(tr("ไฟล์ไม่ถูกต้องหรือใหญ่เกิน 4 MB","Invalid file or larger than 4 MB."));return;}try{const obj=JSON.parse(await f.text()),records=obj.characters;if(obj.app!=="poe-unified-companion"||obj.schema!==2||!Array.isArray(records)||!records.length||records.length>100)throw Error("invalid");
for(const c of records){if(!c||typeof c.name!=="string"||!c.name.trim()||c.name.length>60)throw Error("name");if(c.rulerChoice!==undefined&&!["undecided","Irasha","Tasuni"].includes(c.rulerChoice))throw Error("ruler");if(c.karuiShores!==undefined&&typeof c.karuiShores!=="boolean")throw Error("karui");for(const type of Object.keys(names)){const ids=c[type];if(!Array.isArray(ids)||ids.length>totals[type]||ids.some(z=>!Number.isInteger(z)||z<1||z>totals[type]))throw Error("ids");}}
const main=B.read();if(main.characters.length+records.length>100)throw Error("limit");if(!confirm(tr("นำเข้า ","Import ")+records.length+tr(" ตัวละครเป็นรายการใหม่? จะไม่ลบข้อมูลเดิม และโหลดหน้าใหม่เมื่อสำเร็จ"," character(s) as new entries? Existing data will remain and the page will reload after success.")))return;
const originals=[MAIN,LORE,EXTRA,HUB,RULER,KARUI].map(key=>[key,localStorage.getItem(key)]),newMain=JSON.parse(JSON.stringify(main)),newLore=getBackupState(LORE),newExtras=getBackupState(EXTRA),newHub=safeParse(HUB)||{schema:2,byCharacter:{}},newRuler=safeParse(RULER)||{},newKarui=safeParse(KARUI)||{};if(!newHub.byCharacter)newHub.byCharacter={};
records.forEach((c,i)=>{const id="hub-"+Date.now().toString(36)+"-"+i+"-"+Math.random().toString(36).slice(2,9);newMain.characters.push({id,name:c.name.trim(),checked:validIDs("ears",c.ears)});newLore.byCharacter[id]={lore:validIDs("lore",c.lore),safety:c.safety&&typeof c.safety==="object"?c.safety:{},checkpoint:null};newExtras.byCharacter[id]={waypoints:validIDs("waypoints",c.waypoints),sidequests:validIDs("sidequests",c.sidequests)};newHub.byCharacter[id]={baselines:importedBaselines(c.baselines),confirmedStages:c.confirmedStages&&typeof c.confirmedStages==="object"&&!Array.isArray(c.confirmedStages)?Object.fromEntries(Object.entries(c.confirmedStages).filter(([key,value])=>/^(?:[1-9]|10):[a-z0-9-]+$/.test(key)&&value===true)): {}};if(["Irasha","Tasuni"].includes(c.rulerChoice))newRuler[id]=c.rulerChoice;if(c.karuiShores===true)newKarui[id]=true;});
try{localStorage.setItem(MAIN,JSON.stringify(newMain));localStorage.setItem(LORE,JSON.stringify(newLore));localStorage.setItem(EXTRA,JSON.stringify(newExtras));localStorage.setItem(HUB,JSON.stringify(newHub));localStorage.setItem(RULER,JSON.stringify(newRuler));localStorage.setItem(KARUI,JSON.stringify(newKarui));location.reload();}catch(e){originals.forEach(([k,v])=>{try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(_e){}});alert(tr("นำเข้าไม่สำเร็จ ระบบพยายามคืนข้อมูลเดิมแล้ว กรุณาตรวจ Backup ก่อนลองซ้ำ","Import failed. The app attempted to restore your previous data. Verify your backup before retrying."));}
}catch(e){alert(tr("ไฟล์ Backup ไม่ถูกต้องหรือเกินขีดจำกัดตัวละคร","Invalid backup file or character limit exceeded."));}};
row.append(exp,imp,file);panel.append(row);return panel;}
function renderView(){journalLayoutObserver?.disconnect();const panel=$("hubView");panel.replaceChildren();
const currentPatch=$("patch").value,preview330=currentPatch==="3.30"&&B.historicalReferenceEnabled?.()===true;
if(state.tab==="ears"&&currentPatch==="legacy-3.9")return;
if(currentPatch!=="legacy-3.9"&&state.tab!=="review"&&!preview330){
  const warning=el("div",undefined,"hubPanel");warning.dataset.patchGate=currentPatch;
  warning.append(el("h2",tr("ยังไม่มีคู่มือรับรองแยกสำหรับแพตช์นี้","No separately certified guide for this patch")),
   el("p",tr("ข้อมูลที่มีเป็นคู่มืออ้างอิงจาก PoE Wiki ปี 2025 และชุดเดิม 3.9 ยังไม่มีผลทดสอบยืนยันเส้นทางปลอดภัยสำหรับแพตช์ที่เลือก","Available guidance comes from the 2025 PoE Wiki and legacy 3.9 records. Its missable-safe route has not been verified for the selected patch."),"hubNotice"));
  const button=el("button",currentPatch==="3.30"?tr("เปิดคู่มืออ้างอิงสำหรับเล่น 3.30 (ยังไม่รับรอง)","Open historical reference for 3.30 (unverified)"):tr("ดูรายการประวัติศาสตร์ (ยังไม่รับรองแพตช์)","View historical guide (not patch-certified)"));
  button.type="button";button.dataset.patchPreviewAction=currentPatch==="3.30"?"enable":"legacy";
  button.onclick=()=>{
    if(currentPatch==="3.30"){B.enableHistoricalReference(true);renderView();return;}
    $("patch").value="legacy-3.9";$("patch").dispatchEvent(new Event("change",{bubbles:true}));
  };
  warning.append(button);panel.append(warning);return;
}
if(preview330){
  const notice=el("div",undefined,"hubPanel hubReferenceMode");notice.dataset.patchReference="3.30";notice.setAttribute("role","status");
  notice.append(el("strong",tr("3.30 · กำลังดูคู่มือเก่าที่ไม่ได้รับรอง","3.30 · Historical reference, NOT patch-certified")),
    el("p",tr("อ้างอิง Wiki 2025 / 3.9 · ตรวจ STOP และสถานะในเกมจริงก่อนเดินเรื่องต่อ","Based on Wiki 2025 / legacy 3.9 · verify STOP steps and in-game quest state before advancing"),"hubSubtle"));
  const turnOff=el("button",tr("หยุดแสดงข้อมูลเก่า","Hide historical reference"));turnOff.type="button";turnOff.dataset.patchPreviewAction="disable";turnOff.onclick=()=>{B.enableHistoricalReference(false);renderView();};notice.append(turnOff);panel.append(notice);
}
if(state.tab==="ears")return;
if(state.tab==="route"){renderRoute(panel);return;}
if(state.tab==="review"){
 if(currentPatch!=="legacy-3.9"&&!preview330)panel.append(el("div",tr("หมายเหตุ: ตัวเลขและข้อมูลอ้างอิงยังเป็นชุดประวัติศาสตร์ ไม่รับรองสำหรับแพตช์ที่เลือก แต่ยังสำรองข้อมูลได้ตามปกติ","Note: counts and references are historical, not certified for the selected patch. You can still back up your progress."),"hubNotice"));
 panel.append(reviewPanel());return;
}
renderCategory(panel,state.tab);}
function renderToolbar(){const t=$("hubToolbar");t.replaceChildren();
const rail=$("vdActRail");
if(rail){
 rail.hidden=state.tab!=="route";
 rail.replaceChildren();
 if(!rail.hidden){
  const acts=["I","II","III","IV","V","VI","VII","VIII","IX","X"];
  rail.setAttribute("aria-label",tr("เลือก Act","Choose Act"));
  acts.forEach((label,index)=>{
   const value=String(index+1),button=el("button");
   button.append(el("span","Act "+label,"vdRailLabel"));
   button.type="button";button.dataset.act=value;
   if(state.act===value)button.setAttribute("aria-current","step");
   button.onclick=()=>{openJourneyScope(value);rail.querySelector('[data-act="'+value+'"]')?.focus({preventScroll:true});};
   rail.append(button);
  });
 }
}
if(state.tab==="review")return;
if(state.tab!=="route"){
const pick=el("div",undefined,"hubCategoryPicker");pick.setAttribute("role","group");pick.setAttribute("aria-label",tr("เลือกประเภท Achievement","Choose achievement category"));
Object.keys(names).forEach(type=>{const button=el("button",categoryName(type));button.type="button";button.dataset.category=type;button.setAttribute("aria-pressed",String(state.tab===type));button.onclick=()=>openTab(type);pick.append(button);});
t.append(pick);
}
if(state.tab==="ears")return;
if(state.tab==="route"){
 const picker=el("label",undefined,"hubCampaignField");
 const select=el("select");
 select.id="hubCampaignAct";
 const acts=el("optgroup"),additional=el("optgroup");
 acts.label=tr("แคมเปญ","Campaign");additional.label=tr("พื้นที่เพิ่มเติม","Additional areas");
 for(const scope of journeyScopes){
  const option=el("option",scopeName(scope));option.value=scope;
  (Number(scope)?acts:additional).append(option);
 }
 select.append(acts,additional);select.value=state.act;select.title=select.selectedOptions[0]?.textContent||"";
 select.onchange=()=>{
  const menu=select.closest("#hubSettings");
  openJourneyScope(select.value);
  if(menu){
   menu.open=false;
   menu.querySelector(":scope > summary").focus({preventScroll:true});
  }else $("hubCampaignAct").focus({preventScroll:true});
 };
 const row=el("div",undefined,"vdScopePicker");
 const scopeDisplay=el("span",select.selectedOptions[0]?.textContent,"vdScopeValue");
 scopeDisplay.setAttribute("aria-hidden","true");
 const scopeField=el("span",undefined,"vdScopeField");
 scopeField.append(select,scopeDisplay);
 picker.append(el("span",tr("Act หรือพื้นที่","Act or area")),scopeField);
 const actIndex=journeyScopes.indexOf(state.act);
 for(const [delta,name,glyph] of [[-1,tr("Act หรือพื้นที่ก่อนหน้า","Previous Act or area"),"‹"],[1,tr("Act หรือพื้นที่ถัดไป","Next Act or area"),"›"]]){
  const arrow=el("button",undefined,"vdScopeArrow"),icon=el("span",glyph);icon.setAttribute("aria-hidden","true");arrow.append(icon);arrow.type="button";arrow.dataset.scopeDirection=String(delta);
  arrow.setAttribute("aria-label",name);arrow.disabled=!journeyScopes[actIndex+delta];
  arrow.onclick=()=>{openJourneyScope(journeyScopes[actIndex+delta]);$("hubCampaignAct").focus({preventScroll:true});};
  if(delta<0)row.append(arrow,picker);else row.append(arrow);
 }
 t.append(row);
 return;
}
const controls=el("div",undefined,"hubControls"),act=el("select"),status=el("select"),search=el("input");
act.setAttribute("aria-label",tr("เลือก Act หรือพื้นที่","Select Act or area"));
const acts=[["all",tr("ทุก Act","All Acts")],...[1,2,3,4,5,6,7,8,9,10].map(a=>[String(a),"Act "+a]),["Labyrinth","Labyrinth"],["Vaal","Vaal Side Areas"],["Epilogue","Epilogue"]];
acts.filter(([v])=>state.tab!=="route"||v!=="all").forEach(([v,label])=>{const o=el("option",label);o.value=v;act.append(o);});
act.value=state.act;if(act.selectedIndex<0){act.value="all";state.act=act.value;}
act.onchange=()=>{state.act=act.value;state.limit=40;renderView();renderSummary();};search.type="search";search.value=state.search;search.placeholder=tr("ค้นหา…","Search…");search.setAttribute("aria-label",tr("ค้นหาชื่อ NPC หัวข้อ หรือพื้นที่","Search NPCs, dialogue topics or areas"));search.oninput=()=>{state.search=search.value;state.limit=40;renderView();};
[["all",tr("ทั้งหมด (พร้อมสถานะ)","All items and statuses")],["todo",tr("ยังไม่เก็บ","Not collected")],["done",tr("เก็บแล้ว","Collected")]].forEach(([v,l])=>{const o=el("option",l);o.value=v;status.append(o);});status.value=state.status;status.setAttribute("aria-label",tr("ตัวกรองสถานะ","Filter by collection status"));status.onchange=()=>{state.status=status.value;state.limit=40;renderView();};
controls.append(act,search,status);t.append(controls);}
function openTab(tab){if(tab==="collection")tab=state.collectionType||"ears";
const previous=state.tab==="route"?"route":state.tab==="review"?"review":"collection";
if(previous==="route")state.routeAct=state.act;
if(previous==="collection")state.collectionAct=state.act;
if(Object.keys(names).includes(tab))state.collectionType=tab;
state.tab=tab;document.body.dataset.hubTab=tab;
const group=tab==="route"||tab==="review"?tab:"collection";
if(group==="route")state.act=state.routeAct;
if(group==="collection")state.act=state.collectionAct;
[...document.querySelectorAll("#hubNav button")].forEach(btn=>{const yes=btn.dataset.tab===group;btn.setAttribute("aria-pressed",String(yes));});
$("hubCampaignIntro").hidden=tab!=="route";
if(tab==="route")$("vdRouteControls").append($("hubToolbar"));
else $("hubView").before($("hubToolbar"));
$("hubView").setAttribute("role",tab==="ears"?"region":"main");
$("hubView").hidden=tab==="ears"&&$("patch").value==="legacy-3.9";$("hubToolbar").hidden=tab==="review";state.limit=40;state.search="";renderToolbar();renderView();renderSummary();
if(tab==="ears")document.dispatchEvent(new Event("poe-guide-language-changed"));
try{history.replaceState(null,"","#"+tab);}catch(e){}
}
function refresh(){renderSummary();if(state.tab!=="ears")renderView();}
function boot(){const wrap=document.querySelector(".wrap"),header=wrap.querySelector("header"),profile=wrap.querySelector('section[aria-label="เลือกตัวละคร"]');if(!header||!profile)return;
document.body.classList.add("companionApp");
const footer=wrap.querySelector("footer");
const skip=el("a",undefined,"hubSkip");skip.id="hubSkip";skip.href="#hubView";
skip.onclick=event=>{event.preventDefault();const target=state.tab==="ears"?$("results"):$("hubView");target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:"start"});};
wrap.prepend(skip);
const nav=el("nav",undefined);nav.id="hubNav";nav.setAttribute("aria-label","เมนูหลัก");const tabs=[["route","ตาม Act"],["collection","เช็กลิสต์ทั้งหมด"],["review","ตรวจยอด / สำรอง"]];
tabs.forEach(([id,label])=>{const b=el("button",label);b.type="button";b.dataset.tab=id;b.onclick=()=>openTab(id);nav.append(b);});
 const languagePanel=el("section",undefined,"hubLanguagePanel");languagePanel.id="hubLanguagePanel";
 const heading=el("div",undefined,"hubLanguageHeading"),languageTitle=el("strong"),languageSubtitle=el("small");heading.append(languageTitle,languageSubtitle);
 const languageChoices=el("div",undefined,"hubLanguageChoices");
 function choose(id,options){
   const wrap=el("label",undefined,"hubLanguageChoice"),title=el("span"),select=el("select");select.id=id;
   options.forEach(([value,label])=>{const item=el("option",label);item.value=value;select.append(item);});
   wrap.append(title,select);languageChoices.append(wrap);return {title,select};
 }
 const guidance=choose("hubDescriptionLanguage",[["th","ไทย · คำอธิบาย"],["en","English · Instructions"]]);
 const namesChoice=choose("hubGameNames",[["en","English · In-game names"],["both","ไทย + English"],["th","ไทย · คำแปลประกอบ"]]);
 const languageNote=el("p",undefined,"hubLanguageNote");languagePanel.append(heading,languageChoices,languageNote);
 const quickLanguage=el("div",undefined,"vdQuickLanguage");
 quickLanguage.setAttribute("role","group");
 const languageButtons=["th","en"].map(code=>{
  const button=el("button",code.toUpperCase());
  button.type="button";button.lang=code;
  button.setAttribute("aria-label",code==="th"?"TH · คำแนะนำภาษาไทย":"EN · English instructions");
  button.onclick=()=>changeLanguage("description",code);
  quickLanguage.append(button);
  return button;
 });
 const ledger=el("div",undefined,"vdLedger");
 const brand=el("div",undefined,"vdBrand"),title=header.querySelector("h1");
 header.insertBefore(brand,title);
 const leftFlank=el("span",undefined,"vdFlank vdFlankLeft"),rightFlank=el("span",undefined,"vdFlank vdFlankRight");
 leftFlank.setAttribute("aria-hidden","true");rightFlank.setAttribute("aria-hidden","true");
 brand.append(title,header.querySelector(".kicker"),leftFlank,rightFlank);
 header.append(nav,quickLanguage,ledger);journalFrame(wrap);
 const updateLanguageLabels=()=>{
   const locale=LANG.get();document.documentElement.lang=locale.description;document.body.dataset.descriptionLang=locale.description;
   guidance.select.value=locale.description;namesChoice.select.value=locale.names;
   document.dispatchEvent(new Event("poe-guide-language-changed"));
   languageTitle.textContent=tr("ตั้งค่าภาษาในการเล่น","Language and in-game terminology");
   languageSubtitle.textContent=tr("แยกคำแนะนำออกจากชื่อเควสต์/ไอเท็ม","Guidance language and game names are independent");
   guidance.title.textContent=tr("คำอธิบาย / วิธีเก็บ","Guidance / instructions");
   namesChoice.title.textContent=tr("ชื่อเควสต์ พื้นที่ และไอเท็ม","Quest, area and item names");
   languageNote.textContent=tr(
    "ชื่อไทยเป็นคำแปลช่วยอ่าน ไม่ใช่ชื่อทางการในเกม · Act 1–10 มีคำแนะนำตามช่วงเควสต์ทั้งไทยและอังกฤษ แต่ยังต้องตรวจเงื่อนไขกับแพตช์จริง",
    "Thai names are editorial aids, not official game localization. All ten Acts have Thai and English quest-stage instructions, but patch-specific conditions still require in-game verification."
   );
   const title=header.querySelector("h1"),intro=header.querySelector("p");
   if(title){title.textContent="PoE All Ears";title.lang="en";}
   header.querySelector(".kicker").textContent=tr("คู่มือ Achievement · Path of Exile 1","Campaign achievement guide · Path of Exile 1");
   languageButtons.forEach(button=>button.setAttribute("aria-pressed",String(button.lang===locale.description)));
   const recordCount=Object.values(totals).reduce((n,value)=>n+value,0);
   const routeCount=Object.values(window.POE_STEAM_WALK?.acts||{}).reduce((n,steps)=>n+steps.length,0);
   const ledgerCopy=el("span",undefined,"vdLedgerCopy");
   ledgerCopy.append(el("b",recordCount),document.createTextNode(tr(" รายการอ้างอิง"," records")+" · "),
      el("b",routeCount),document.createTextNode(tr(" ขั้นตอน"," route steps")));
   ledger.replaceChildren(ledgerCopy);
   if(intro)intro.textContent=tr("ทำตามช่วงเควสต์ทีละขั้น เก็บบทสนทนา Lore จุดวาร์ป และเควสต์รอง โดยดูคำเตือนก่อนข้ามเหตุการณ์ที่พลาดได้","Follow one quest stage at a time, collecting dialogue, Lore, Waypoints and side quests. Review STOP warnings before changing irreversible quest states.");
   skip.textContent=tr("ข้ามไปเนื้อหาหลัก","Skip to main content");
   nav.setAttribute("aria-label",tr("เมนูหลัก","Main navigation"));
   document.querySelector('.hubProfileLabel')?.replaceChildren(tr("ตัวละคร","Character"));
   const settingsSummary=$("hubSettings")?.querySelector("summary");
   if(settingsSummary){const glyph=el("span","☰");glyph.setAttribute("aria-hidden","true");settingsSummary.replaceChildren(glyph,el("span",tr("เมนูและการตั้งค่า","Menu and settings"),"sr"));}
   const visiblePatchLabel=$("hubPatchLabel");
   if(visiblePatchLabel)visiblePatchLabel.textContent=tr("แพตช์ที่เล่น","Game patch");
   $("hubCampaignIntro")?.replaceChildren(tr("เลือกตัวละครและ Act ที่กำลังเล่น แล้วเริ่มจากเควสต์ด้านล่าง","Choose your character and Act, then follow the quest below."));
   $("addChar").textContent=$("addChar").closest(".vdMenuActions")?tr("เพิ่มตัวละคร","Add character"):"+";
   $("addChar").setAttribute("aria-label",tr("เพิ่มตัวละคร","Add character"));
   const generalReport=$("hubGeneralReport");
   if(generalReport){const replacement=reportLink("ui",null,null,null);replacement.id="hubGeneralReport";generalReport.replaceWith(replacement);}
   const statusNote=wrap.querySelector(".tips");
   if(statusNote){
     const overview=el("p");
     const wiki=el("a","PoE Wiki");wiki.href="https://www.poewiki.net/wiki/Guide:All_Ears_achievement";wiki.target="_blank";wiki.rel="noopener noreferrer";
     overview.append(el("strong",tr("สถานะข้อมูล: ","Source status: ")),
       document.createTextNode(tr("มีคู่มือตามช่วงเควสต์ Act 1–10 ครบสองภาษาแล้ว แต่ยังไม่ได้ทดสอบยืนยันเงื่อนไขทั้งหมดในเกม 3.30 ตรวจบทสนทนาที่เสี่ยงพลาดเทียบกับ ","Acts 1–10 have bilingual quest-stage guidance, but patch 3.30 conditions have not been fully gameplay-certified. Compare missable dialogue against ")),
       wiki,document.createTextNode(tr(" ก่อนเดินเรื่องต่อ"," before advancing")));
     const warning=el("p");
     warning.append(el("strong",tr("จุดที่ต้องระวัง: ","Important: ")),
       document.createTextNode(tr("All Ears ต้องเก็บกับตัวละครเดียว ระวังบทสนทนาที่หายหลังฆ่าบอส ส่งเควสต์ หรือเลือกทางแยก โดยเฉพาะ Act 2 Bandits, Act 3 Clarissa และ Act 9 Sekhema Feather","All Ears must be completed on one character. Some dialogue disappears after a boss fight, quest hand-in or irreversible choice. Pay particular attention to Act 2 Bandits, Act 3 Clarissa and Act 9 Sekhema Feather.")));
     statusNote.replaceChildren(overview,warning);
   }
   [["route","เควสต์","Quests"],["collection","เช็กลิสต์","Checklists"],["review","สำรองและตรวจยอด","Backup & verify"]].forEach(([id,th,en])=>{const btn=nav.querySelector('[data-tab="'+id+'"]');if(btn)btn.textContent=tr(th,en);});
   for(const [id,th,en] of [["renameChar","แก้ชื่อ","Rename"],["deleteChar","ลบตัวละคร","Delete character"],["export","ส่งออก All Ears","Export All Ears"],["import","นำเข้า All Ears","Import All Ears"],["reset","ล้างเครื่องหมาย","Clear marks"]]){
    const node=$(id);if(node)node.textContent=tr(th,en);
   }
   const profileNote=document.querySelector(".vdProfileNote");
   if(profileNote)profileNote.textContent=tr(profileNote.dataset.th,"Progress is saved per character in this browser.");
   const legacyFooter=footer.querySelectorAll(".headlinks a");
   const linkLabels=[tr("คู่มือแบบเดิม","Legacy walkthrough"),"PoE Wiki",tr("ซอร์สโค้ด / แจ้งปัญหา","Source code / report")];
   legacyFooter.forEach((a,i)=>{if(linkLabels[i])a.textContent=linkLabels[i];});
   const sourceDisclosure=footer.querySelector(".vdFooterSource > summary");
   if(sourceDisclosure)sourceDisclosure.textContent=tr("รายละเอียดแหล่งข้อมูล","Original source details (Thai)");
   const storage=footer.querySelector(".vdFooterStorage");
   if(storage)storage.textContent=tr(storage.dataset.th,"Progress lives in this browser. Export a backup before clearing site data or moving devices. Character names and checklist marks are not sent to a server.");
   const manageTitle=document.querySelector("#hubManage>summary");if(manageTitle)manageTitle.textContent=tr("จัดการตัวละครและสำรองข้อมูล All Ears แบบเดิม","Manage characters and legacy All Ears backup");
   const overviewTitle=document.querySelector("#hubOverview>h2");if(overviewTitle)overviewTitle.textContent=tr("เส้นทางสู่ 100%","Path to 100%");
   const overviewSub=document.querySelector("#hubOverview>p");if(overviewSub)overviewSub.textContent=tr("เป้าหมาย 4 Achievement · ความคืบหน้าเป็นบันทึกส่วนตัว ไม่ใช่การยืนยันจากเกม","Four tracked achievements · checklist records are manual, not game-provided proof");
   const advancedSummary=document.querySelector("#hubAdvancedDashboard>summary");if(advancedSummary)advancedSummary.textContent=tr("ข้อมูลเพิ่มเติม · ความคืบหน้าทั้งหมดและแหล่งอ้างอิง","More tools · complete progress and references");
   updatePatchStatus();
 };
 const changeLanguage=(key,value)=>{if(!LANG.set(key,value))return;updateLanguageLabels();renderToolbar();renderSummary();renderView();};
 guidance.select.onchange=()=>changeLanguage("description",guidance.select.value);
 namesChoice.select.onchange=()=>changeLanguage("names",namesChoice.select.value);
// Use the original patch control as a first-class game setting; never duplicate its selection or persistence.
const patchPanel=wrap.querySelector('section[aria-label="เลือกแพตช์"]');
if(patchPanel){
 patchPanel.classList.add("hubPatchInline");
 patchPanel.querySelector(".panel-title")?.classList.add("sr");
 const patchSelect=$("patch"),patchField=el("span",undefined,"vdPatchSelect"),compact=el("span",undefined,"vdPatchCompact");
 compact.setAttribute("aria-hidden","true");patchSelect.before(patchField);patchField.append(patchSelect,compact);
 const paintPatch=()=>{const option=patchSelect.selectedOptions[0];if(!option)return;const short=option.value==="legacy-3.9"?"3.9":option.value;
  const full=option.value==="legacy-3.9"?tr("อ้างอิง 3.9","Legacy 3.9"):short;
  compact.replaceChildren(el("span",full,"vdPatchVerbose"),el("span",short,"vdPatchVersion"));
  patchSelect.title=option.textContent;};
 patchSelect.addEventListener("change",paintPatch);document.addEventListener("poe-guide-language-changed",paintPatch);
 const patchLabel=patchPanel.querySelector('label[for="patch"]');
 if(patchLabel){patchLabel.classList.remove("sr");patchLabel.id="hubPatchLabel";}
}
const profileRows=profile.querySelectorAll(".ctrls");
const preferences=el("div",undefined,"vdPreferences");
const settings=el("details");settings.id="hubSettings";
document.addEventListener("keydown",event=>{
 if(event.key!=="Escape"||!settings.open||document.querySelector("dialog[open]"))return;
 event.preventDefault();
 settings.open=false;settings.querySelector(":scope > summary")?.focus({preventScroll:true});
});
document.addEventListener("pointerdown",event=>{
 if(settings.open&&!settings.contains(event.target))settings.open=false;
});
const mobileActions=el("div",undefined,"vdMenuActions");
const selectedCharacter=el("span",undefined,"vdCharacterCompact");
selectedCharacter.setAttribute("aria-hidden","true");
if(profileRows.length>=2){
  const manage=el("details",undefined,"hubManage");manage.id="hubManage";
  manage.append(el("summary",tr("จัดการตัวละครและสำรองข้อมูล All Ears แบบเดิม","Manage characters and legacy All Ears backup")));
  const tools=el("div",undefined,"ctrls");
  ["renameChar","deleteChar","export","import","reset"].forEach(id=>{const button=$(id);if(button)tools.append(button);});
  manage.append(tools);const fileInput=$("file");if(fileInput)manage.append(fileInput);
  profileRows[1].remove();
  const label=profile.querySelector('label[for="character"]');label.className="hubProfileLabel";
  const profileNote=profile.querySelector(".minor");
  profile.querySelector(".panel-title").remove();
  profile.className="hubProfile";
  const emblem=el("img",undefined,"vdCharacterAnchor");emblem.alt="";emblem.width=144;emblem.height=144;emblem.src="./assets/vd001-supplemental/character-anchor.webp";
  const characterField=el("span",undefined,"vdCharacterSelect");
  $("character").before(characterField);characterField.append($("character"),selectedCharacter);
  profileRows[0].prepend(emblem);profileRows[0].before(label);
  profileNote?.remove();
  const patchSource=el("div");patchSource.id="vdPatchSource";
  const patchDetails=el("div",undefined,"vdMenuPatch");
  patchDetails.append($("patchStatus"),$("patchNotice"),patchSource);
  settings.append(el("summary"),languagePanel,manage);
  languagePanel.before(mobileActions,patchDetails);
  if(profileNote){profileNote.classList.add("vdProfileNote");profileNote.dataset.th=profileNote.textContent;settings.append(profileNote);}
}
const advanced=el("details",undefined,"hubAdvancedDashboard");advanced.id="hubAdvancedDashboard";
try{advanced.open=localStorage.getItem("poe-guide-dashboard-details-v1")==="open";}catch(_){}
const advancedSummary=el("summary",tr("ข้อมูลเพิ่มเติม · ความคืบหน้าทั้งหมดและแหล่งอ้างอิง","More tools · complete progress and references"));
advanced.addEventListener("toggle",()=>{try{localStorage.setItem("poe-guide-dashboard-details-v1",advanced.open?"open":"closed");}catch(_){}if(advanced.open)renderSummary();});
advanced.append(advancedSummary);
const overview=el("section",undefined,"hubPanel");overview.id="hubOverview";overview.append(el("h2",tr("เส้นทางสู่ 100%","Path to 100%")),el("p",tr("เป้าหมาย 4 Achievement · ความคืบหน้าเป็นบันทึกส่วนตัว ไม่ใช่การยืนยันจากเกม","Four tracked achievements · checklist records are manual, not game-provided proof"),"hubSubtle"));const stats=el("div",undefined,"hubStats");stats.id="hubStats";overview.append(stats);advanced.append(overview);
const bar=el("div");bar.id="hubCampaignBar";
const context=el("div",undefined,"hubCampaignContext");
const intro=el("p");intro.id="hubCampaignIntro";
const status=el("p",undefined,"hubDataNotice");
context.append(intro);
if(patchPanel)context.append(patchPanel);
context.append(status);
function updatePatchStatus(){
 const notice=document.querySelector(".hubDataNotice");
 const patch29=$("patch").value==="3.29";
 const versions=patch29?"3.29 / 3.30":"3.30";
 notice.textContent=tr("อ้างอิง PoE Wiki 2025 / ฐานเดิม 3.9 · ยังไม่รับรองแพตช์ ","Historical Wiki 2025 / legacy 3.9 · NOT certified for ")+versions;
}
const controls=el("div");controls.id="hubToolbar";
const view=el("section");view.id="hubView";view.tabIndex=-1;
const actRail=el("nav",undefined,"vdActRail");actRail.id="vdActRail";actRail.hidden=true;
const routeControls=el("div",undefined,"vdRouteControls");routeControls.id="vdRouteControls";
preferences.append(quickLanguage,context,settings);
header.append(bar,preferences,actRail,routeControls);
header.after(view);
bar.append(profile);routeControls.append(controls,nav);
const compactHeader=matchMedia("(max-width: 700px)");
const railHeader=matchMedia("(min-width: 1000px)");
function placeHeaderActions(){
  const add=$("addChar"), focused=document.activeElement;
  const menuNavigation=compactHeader.matches||railHeader.matches;
  (compactHeader.matches?mobileActions:profileRows[0]).append(add);
  (menuNavigation?mobileActions:routeControls).append(nav);
  (railHeader.matches?mobileActions:header).append(routeControls);
  mobileActions.hidden=!menuNavigation;
  add.textContent=compactHeader.matches?tr("เพิ่มตัวละคร","Add character"):"+";
  if(add===focused||nav.contains(focused)||routeControls.contains(focused)){
    const visible=focused.getClientRects().length;
    (visible?focused:settings.querySelector("summary")).focus({preventScroll:true});
  }
}
compactHeader.addEventListener("change",placeHeaderActions);
railHeader.addEventListener("change",placeHeaderActions);
placeHeaderActions();
const characterPicker=$("character");
let menuCharacter;
$("addChar").addEventListener("click",()=>{menuCharacter=characterPicker.value;},true);
$("addChar").addEventListener("click",()=>{
  if(!compactHeader.matches||menuCharacter===characterPicker.value)return;
  settings.open=false;
  characterPicker.focus();
});
document.addEventListener("pointerdown",event=>{
  if(settings.open&&!settings.contains(event.target))settings.open=false;
});
settings.addEventListener("keydown",event=>{
  if(event.key!=="Escape"||!settings.open)return;
  event.preventDefault();
  settings.open=false;
  settings.querySelector("summary").focus();
});
nav.addEventListener("click",event=>{
  if(!settings.contains(nav)||!event.target.closest("button"))return;
  settings.open=false;
  if(view.hidden){
    const results=$("results");results.tabIndex=-1;results.focus();
  }else view.focus();
});
footer.before(advanced);
const [sourceText,storageText]=footer.querySelectorAll(":scope > p");
const sourceDetails=el("details",undefined,"vdFooterSource");sourceText.lang="th";sourceText.before(sourceDetails);
sourceDetails.append(el("summary"),sourceText);
storageText.classList.add("vdFooterStorage");storageText.dataset.th=storageText.textContent;
const statusNote=wrap.querySelector(".tips");if(statusNote)footer.prepend(statusNote);
const legacyLinks=header.querySelector(".headlinks");footer.prepend(legacyLinks);
const feedback=reportLink("ui",null,null,null);feedback.id="hubGeneralReport";legacyLinks.append(feedback);
updateLanguageLabels();
$("patch").addEventListener("change",()=>{updatePatchStatus();if(state.tab==="ears")$("hubView").hidden=$("patch").value==="legacy-3.9";renderView();});
function refreshCharacterName(){const name=characterPicker.selectedOptions[0]?.textContent||"";selectedCharacter.textContent=name;characterPicker.title=name;}
function refreshCharacter(){refreshCharacterName();restoreRoutePosition();renderToolbar();refresh();}
characterPicker.addEventListener("change",refreshCharacter);
const obs=new MutationObserver(()=>{
 if(active()?.id!==positionCharacter)refreshCharacter();
 else refreshCharacterName();
});
obs.observe(characterPicker,{childList:true});
refreshCharacterName();
window.addEventListener("storage",e=>{if([MAIN,LORE,EXTRA,HUB].includes(e.key))refresh();});
restoreRoutePosition();
const initial=["route","ears","lore","waypoints","sidequests","review","collection"].includes(location.hash.slice(1))?location.hash.slice(1):"route";openTab(initial);
}
boot();
})();
