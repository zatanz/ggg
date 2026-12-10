/* Travel notes for the existing campaign route; no new progress or achievement IDs. */
(function(){
"use strict";
const guide=window.POE_STEAM_WALK;
const notes={
  1:{
    pool:["เก็บ A Dirty Job ให้จบใน Fetid Pool และ The Deep Dweller เมื่อแวะ Flooded Depths รอบที่ผ่าน Submerged Passage จดงานส่ง Tarkleigh ไว้; ถ้าในเกมมีหัวข้อก่อนเดินเรื่องขึ้นมา ให้ทำตอนนั้น ไม่รอรวมส่ง","Finish A Dirty Job in the Fetid Pool and defeat The Deep Dweller when you branch off the Submerged Passage. Queue Tarkleigh’s turn-ins only if no time-sensitive dialogue needs that visit."],
    prison:["ก่อนฆ่า Brutus ให้เก็บหัวข้อจาก Nessa, Bestel และ Tarkleigh ในการกลับเมืองเที่ยวเดียว ถ้าพบ Piety และอ่าน Shavronne’s Journal ครบแล้ว อย่าฆ่าบอสเพื่อรอเก็บทีหลัง","Before killing Brutus, use one town visit for the open Nessa, Bestel and Tarkleigh topics if both Piety and Shavronne’s Journal triggers are already available. Do not kill the boss first."],
    fairgraves:["เที่ยวกลับหา Bestel เป็นส่วนของลำดับ Fairgraves → Bestel → Fairgraves ก่อนหยิบ Allflame ไม่ใช่เที่ยวส่งเควสต์ที่ควรรวมทีหลัง","The Bestel visit is part of the Fairgraves → Bestel → Fairgraves sequence before picking up the Allflame, not an optional hand-in."]
  },
  2:{
    "sins-before-helena":["ต้องกลับคุย Yeena ก่อนช่วย Helena; วงรอบนี้รวมกับบทสนทนาหลังช่วย Helena ไม่ได้","Return to Yeena before rescuing Helena. Do not batch this with post-rescue dialogue."],
    "bandits-before-seal":["คู่มือ Steam สำหรับ 3.30 ให้เปิด Ancient Seal ก่อนคุยโจร ส่วน Wiki เก่าให้คุยก่อน ยังไม่ยืนยันผลแยกของทั้งสองวิธี คงจุด STOP นี้ไว้และอย่าฆ่าหรือช่วยก่อนเวลา","The Steam 3.30 guide opens the Ancient Seal first; the older Wiki starts with Bandit conversations. This comparison is not independently verified. Keep the STOP and do not kill or side with a Bandit early."],
    "bandit-decisions":["อย่ารวมรอบคุย Eramir: ในเส้นฆ่าทั้งสามให้กลับคุยระหว่างฆ่าทีละตัว ส่วนจังหวะพบโจรครั้งแรก ให้ดูข้อขัดแย้งในจุด STOP ก่อนเปิด Ancient Seal","Keep the Eramir visits between kills on the kill-all route. For first contact with the Bandits, see the sources at the STOP before the Ancient Seal."],
  },
  3:{
    bracelet:["ส่ง Bracelet ในเที่ยวเดียว: ฟัง Hargan: Introduction และ Grigor: Tolman ขณะยังถือของ → ส่ง Clarissa → คุยหัวข้อที่เพิ่งเปิด ไม่ต้องออกเมืองคั่นกลาง","Use one town visit: hear Hargan: Introduction and Grigor: Tolman while holding the Bracelet, then turn it in to Clarissa, then hear the newly available topics."],
    "dialla-intro":["เที่ยวหา Dialla ครั้งแรกต้องไม่ถือ Sulphite หรือ Ribbon Spool; อย่าวางแผนเก็บของทั้งสองจากแมพก่อนเพื่อหวังลดเที่ยว","On the first visit to Dialla, carry neither Sulphite nor Ribbon Spool. Do not pre-collect both to save travel."],
    "gravicius-before-piety":["หลัง Gravicius รวม NPC ที่เปิดหัวข้อแล้วไว้ในเที่ยวกลับเมืองเดียว แต่คงลำดับรับรางวัลและบทสนทนาก่อนฆ่า Piety","After Gravicius, make one town sweep of the unlocked topics, keeping reward and dialogue order before killing Piety."]
  },
  4:{
    "highgate-followups":["คุยแนะนำตัวและวนเก็บหัวข้อที่เปิดตาม NPC ภายใน Highgate ก่อนออกเมือง ไม่ต้องวาร์ปคั่นระหว่างสองหน้าของคู่มือ","Finish introductions and the newly unlocked cross-NPC topics in the same Highgate visit. No waypoint travel is needed between those guide steps."],
    "voll-mines":["อย่ารวมบทสนทนา Deshret ก่อนและหลังช่วยเข้าด้วยกัน; กลับคุย Kira ก่อนช่วย Deshret ตามจุด STOP","Do not merge the pre-rescue and post-rescue Deshret dialogue; return to Kira before freeing Deshret."],
    "harvest-before":["อยู่ The Harvest ต่อได้ แต่ต้องคุย Piety ก่อนส่งอวัยวะชิ้นสุดท้าย แล้วค่อยเก็บหัวข้อหลังส่งครบ","Stay in The Harvest if possible, but hear Piety before handing over the final organ, then collect the post-hand-in topic."]
  },
  5:{
    "innocence-lore":["เก็บ Waypoint และ Lore ใน Chamber of Innocence เที่ยวนี้ แล้วหลังชนะบอสคุย Sin ทันทีในห้องเดิม ไม่ต้องออกไปกลับมา","Collect the Waypoint and lore on this Chamber of Innocence visit. After the boss, speak to Sin in the same room before leaving."],
    "oriath-courts":["ก่อน Avarius ให้เช็ก Waypoint #44 และ #45 และบทสนทนา Utula/Lani ตามจังหวะเดิม อย่าเลื่อนจุดตรวจไปหลังบอส","Verify Waypoints #44 and #45 and the Utula/Lani dialogue at their original timing before Avarius. Do not defer them until after the boss."]
  },
  6:{
    "eye-before":["Eye of Conquest มีคนละเงื่อนไข: คุย Tarkleigh ก่อนใช้ Eye แล้วกลับคุยอีกครั้งหลังเปิดประตูแต่ยังไม่เข้าป้อม อย่ายุบเป็นเที่ยวเดียว","The Eye of Conquest requires distinct states: hear Tarkleigh before using the Eye, then return again after opening the gate but before entering."],
    "beacon-entered":["เก็บ Waypoint, Letter Fragment และ Templar Report ให้ครบใน Beacon รอบนี้ก่อนกลับหา Lilly; หัวข้อครั้งนี้เปิดหลังเข้าพื้นที่","Collect the Waypoint, Letter Fragment and Templar Report on this Beacon visit before returning to Lilly. This topic unlocks after entry."]
  },
  7:{
    "bridge-sin-weylam":["สามขั้นแรกทำใน Bridge Encampment เที่ยวเดียว: Sin/Weylam/Eramir → Yeena/Helena → วนคุยหัวข้อที่เพิ่งเปิด แล้วค่อยออกเมือง","Do the first three steps in one Bridge Encampment visit: Sin/Weylam/Eramir → Yeena/Helena → unlocked cross-dialogue, then leave town."],
    "ashen-greust":["หลังชนะ Greust ให้เช็ก Sin: The Mother of Despair ก่อนเข้า Northern Forest ตามคู่มือ Steam 3.30 ถ้าหัวข้อเปิดแล้วให้ฟังตอนนี้ แต่ถ้าไม่ขึ้น ให้เช็กอีกครั้งเมื่อรับ Queen of Despair ตาม PoE Wiki ยังไม่ยืนยันว่าข้ามโซนแล้วพลาดถาวร","After Greust, check Sin for The Mother of Despair before entering the Northern Forest, as the Steam 3.30 guide advises. Hear it now if available. Otherwise check again when Queen of Despair starts, per PoE Wiki. A permanent miss after zone entry is not verified."],
    "northern-memorial":["ก่อนออกจาก Ashen Fields ให้เช็กหัวข้อ The Mother of Despair ของ Sin ไว้ก่อนถ้าขึ้น หากฟังไปแล้วให้ติ๊กหัวข้อเดิมในช่วง Queen of Despair ไม่ใช่หัวข้อใหม่","Before leaving Ashen Fields, check Sin's The Mother of Despair if available. If already heard, mark the existing Queen of Despair stage entry; it is not a second dialogue."],
    "kishara-start":["ถ้าเพิ่งกลับมาส่งสร้อยให้ Helena และ Weylam เปิด Kishara’s Star แล้ว ให้รับและคุย Weylam ก่อนออกเมืองรอบเดียวกัน","If you just returned the necklace to Helena and Weylam offers Kishara’s Star, accept it and hear his topic in the same town visit."],
    "fireflies-return":["เมื่อครบ 7 Fireflies ให้กลับฟัง Yeena ตามจุด STOP เดิม; อย่าค้างไว้ไปส่งรวมเมื่อถึง Vaal City","Return to hear Yeena once you have all seven Fireflies, keeping the original STOP. Do not delay this visit until the Vaal City."]
  },
  8:{
    "quay-tolman-after":["หลัง Tolman อยู่ใน Quay จนได้ทั้งสองหัวข้อ Clarissa แล้วจึงออก อย่ารวมกับเที่ยวคุย Hargan ก่อนสู้","Stay in The Quay after Tolman until both Clarissa topics are heard. This cannot be combined with the pre-fight Hargan visit."],
    "wings-return":["กลับเมืองเที่ยวเดียว: ส่งปีกให้ Hargan → คุย Sin: Yugul → คุย Hargan: Yugul แล้วค่อยไป High Gardens","One town visit: hand the Wings to Hargan → hear Sin: Yugul → hear Hargan: Yugul, then travel to the High Gardens."],
    "orbs-town":["เที่ยวส่ง Orbs ใช้หลังถือ Sun Orb และ Moon Orb ครบทั้งคู่เท่านั้น; ไม่แทนหัวข้อก่อนหน้าหลัง Doedre","Use this Orb visit only once you hold both Sun and Moon Orbs. It does not replace the earlier post-Doedre topics."]
  },
  9:{
    "desert-storm-blade":["อย่าเข้า Foothills จนได้ General Adus และ Queen of the Sands ตามเงื่อนไขเดิม การรวมเที่ยวส่ง Storm Blade กับหัวข้อหลังเห็นพายุยังต้องลองในเกม","Do not enter the Foothills before both required topics. Combining the Storm Blade hand-in with the post-sandstorm topic remains an in-game test candidate."],
    "ruler-irasha-choice":["ถ้าหัวข้อก่อนส่งขนนกครบแล้ว ค่อยเลือกผู้ปกครองและฟังหัวข้อหลังเลือกในเมืองเที่ยวเดียว การเลือกคนละฝั่งไม่รับรองว่ารายการ All Ears จะเหมือนกัน","Once the pre-feather topics are heard, choose the ruler and collect the post-choice topics on the same town visit. The alternate branch is not certified."]
  },
  10:{
    "safe-passage-docks":["หลังช่วย Bannon ฟัง Lilly: Tsoatha และ The Teardrop ที่ Oriath Docks ให้ครบ (All Ears #471/#472) การหาและส่งไอเท็มเป็นเควสต์เสริมคนละรายการ","After rescuing Bannon, hear Lilly’s Tsoatha and The Teardrop topics at Oriath Docks (All Ears #471/#472). Retrieving and handing in the item is a separate side quest."],
    "chamber-staff":["ก่อนส่งไม้เท้าให้ Bannon ให้ฟัง Sin: Kitava และ Bannon (#479–480) ก่อน ส่วน Lilly: Innocence (#481) ให้ฟังหลังจบ Death and Rebirth","Hear Sin: Kitava and Bannon (#479–480) before giving Bannon the staff. Hear Lilly: Innocence (#481) after Death and Rebirth."],
    "bannon-sacrifice":["ฟัง Sin: Kitava และ Bannon (#479–480) ก่อนส่งไม้เท้า ถ้าฟังจากรอบกลับเมืองก่อนหน้าแล้วให้ติ๊กได้เลย จบเควสต์แล้วค่อยฟัง Lilly: Innocence (#481)","Hear Sin: Kitava and Bannon (#479–480) before handing over the staff. Mark them if already heard on the previous visit. Hear Lilly: Innocence (#481) after the quest."],
    "kitava-after":["ก่อนออกไป Karui Shores ลองคุย Weylam: Kitava และ Sin: Innocence ด้วยถ้าหัวข้อขึ้น ยังไม่ยืนยันว่าบทไหนเพิ่มตัวนับใน 3.30","Before sailing to Karui Shores, also check Weylam: Kitava and Sin: Innocence if offered. Which topics count in 3.30 is unverified."],
    "reliquary-teardrop":["เควสต์เสริม No Loose Ends · เก็บ The Teardrop และเปิด Waypoint ที่ The Reliquary แล้วส่ง Lilly ตามขั้นตอนเดิม ไม่ต้องติ๊กบทพูดซ้ำ","No Loose Ends side quest · Pick up The Teardrop and activate the Reliquary Waypoint, then return to Lilly as shown below. Do not mark the dialogue twice."],
    "ossuary-elixir":["เควสต์เสริม No Loose Ends · เก็บ Elixir of Allure ใน The Ossuary แล้วส่ง Weylam ตามเดิม ไม่ใช่จุดฟังบทพูด All Ears","No Loose Ends side quest · Collect the Elixir of Allure in the Ossuary and return it to Weylam as before. This is not an All Ears dialogue checkpoint."],
    "vilenta-controls":["เควสต์เสริม No Loose Ends · เปิด Waypoint ที่ The Control Blocks ฆ่า Vilenta แล้วกลับรับ Book of Skill จาก Lani ตามเดิม","No Loose Ends side quest · Activate the Control Blocks Waypoint, defeat Vilenta and collect the Book of Skill from Lani as before."],
  }
};
for(const [act, list] of Object.entries(notes)){
  for(const [id, copy] of Object.entries(list)){
    const stage=guide.acts[act].find(x=>x.id===id);
    if(!stage) throw Error("Visit note target missing: "+act+"/"+id);
    stage.visitNote=copy;
    if(+act===7&&["ashen-greust","northern-memorial"].includes(id))stage.visitSourceCheck=true;
    if(+act===3&&id==="bracelet")stage.braceletSourceCheck=true;
    if(+act===10&&id==="safe-passage-docks")stage.act10SourceCheck=true;
    if(+act===10&&["reliquary-teardrop","ossuary-elixir","vilenta-controls"].includes(id))stage.visitSideQuest=true;
    if(+act===10&&["chamber-staff","bannon-sacrifice","kitava-after"].includes(id))stage.act10TimingSource=id;
    if(+act===2&&["bandits-before-seal","bandit-decisions"].includes(id))stage.banditSourceCheck=true;
  }
}
})();
