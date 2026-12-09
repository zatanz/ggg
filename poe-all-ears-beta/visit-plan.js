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
    "bandit-decisions":["เก็บหัวข้อในเมืองที่เปิดแล้วให้ครบในเที่ยวเดียว แต่ในเส้นฆ่าทั้งสามต้องคุย Eramir ระหว่างการฆ่า และลำดับการคุยก่อน–หลัง Ancient Seal ยังมีแหล่งข้อมูลขัดกัน","Batch currently available town topics, but keep the Eramir visits between kills on the kill-all branch. Sources still disagree on initial Bandit dialogue relative to the Ancient Seal."]
  },
  3:{
    bracelet:["ส่ง Bracelet ในเที่ยวเดียว: คุย Hargan ขณะยังถือของ → ส่ง Clarissa → คุยหัวข้อที่เพิ่งเปิด ไม่ต้องออกเมืองคั่นกลาง","Use one town visit: speak to Hargan while holding the Bracelet, turn it in to Clarissa, then hear the newly available topics."],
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
    "safe-passage-docks":["เที่ยวเตรียมตัว: หลัง Safe Passage คุย Lilly #471/#472 ตามที่เปิด แล้วเช็กว่าเควสต์ของ Lilly, Weylam และ Lani เปิดรับครบก่อนออกจาก Oriath Docks","Preparation visit: after Safe Passage, hear Lilly #471/#472 as available. Check whether Lilly, Weylam and Lani offer all three quests before leaving Oriath Docks."],
    "reliquary-teardrop":["ถ้าใช้แผนทดลองด้านล่าง ให้เก็บ Teardrop และ Waypoint ก่อน แต่ยังไม่ติ๊กเควสต์เสร็จจนกว่าจะส่ง Lilly","If using the trial below, collect the Teardrop and Waypoint now. Do not mark the quest complete until you hand it in to Lilly."],
    "ossuary-elixir":["เก็บ Elixir แล้วเก็บไว้ส่งรวมได้เฉพาะเมื่อเกมยังให้เดินต่อและเควสต์ยังเปิด ไม่เช่นนั้นให้กลับตามเส้นทางเดิม","Hold the Elixir for a combined hand-in only while the game allows progress and the quest remains open; otherwise follow the original turn-in."],
    "vilenta-controls":["เปิด Waypoint แล้วจัดการ Vilenta ถ้าลองรวมเที่ยวสำเร็จ ให้ส่งทั้งสามเควสต์ที่ Oriath Docks และตรวจรางวัลก่อนติ๊กทีละเควสต์","Activate the Waypoint and defeat Vilenta. If the batch works, hand in all three quests at Oriath Docks and check each reward before marking it."],
  }
};
for(const [act, list] of Object.entries(notes)){
  for(const [id, copy] of Object.entries(list)){
    const stage=guide.acts[act].find(x=>x.id===id);
    if(!stage) throw Error("Visit note target missing: "+act+"/"+id);
    stage.visitNote=copy;
    if(+act===7&&["ashen-greust","northern-memorial"].includes(id))stage.visitSourceCheck=true;
    if(+act===10)stage.batchVisitTrial=true;
  }
}
})();
