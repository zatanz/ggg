/* Act 10: historical source-led stages, not fully gameplay-certified for 3.29. Karui Shores dialogue excluded from original 484. */
(function(){
"use strict";const guide=window.POE_STEAM_WALK;if(!guide||guide.patchCertified!==false||guide.acts[10])throw Error("Cannot attach Act10 guide");
guide.acts[10]=[
  {
    "id": "oriath-docks-intro",
    "place": "Oriath Docks",
    "heading": "เริ่ม Act 10 · คุยทุกคนที่ Oriath Docks",
    "headingEN": "Start Act 10 · speak to everyone at Oriath Docks",
    "quest": "Safe Passage / Death and Rebirth",
    "dialogueIds": [
      453,
      454,
      455,
      456,
      457,
      458,
      459,
      460,
      461,
      462,
      463,
      464,
      465,
      466,
      469,
      470,
      467,
      468
    ],
    "loreIds": [],
    "waypointIds": [
      85
    ],
    "sidequestIds": [],
    "actions": [
      "มาถึง Oriath Docks แล้วเปิด Waypoint ก่อนเดินเรื่องต่อ",
      "ฟัง Sin, Lilly Roth, Weylam Roth และ Lani ทุกหัวข้อที่เปิด รวมถึง Welcome, Trading, Vilenta, Kitava และ The Dark Ember",
      "กลับไปคุย Lani: Lilly หลังรู้จัก Lilly Roth และ Lani: Weylam หลังคุย Weylam แล้ว ฟัง Lani: Vilenta (#466) ในรอบนี้ก่อนออกไปล่า Vilenta บทตอนรับรางวัลใช้ชื่อเดียวกันแต่เป็นคนละบท"
    ],
    "actionsEN": [
      "Upon arrival at Oriath Docks, activate its Waypoint.",
      "Speak to Sin, Lilly Roth, Weylam Roth and Lani about their available topics, including Welcome, Trading, Vilenta, Kitava and The Dark Ember.",
      "After meeting Lilly and Weylam, revisit Lani for those topics. Hear Lani: Vilenta (#466) on this first visit before hunting Vilenta; the reward dialogue has the same title but is a different line."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [],
    "sourceNote": null,
    "sourceNoteEN": null,
    "confidence": "historical-source-only"
  },
  {
    "id": "ravaged-bannon",
    "place": "The Cathedral Rooftop / The Ravaged Square",
    "heading": "ช่วย Bannon และเก็บ Cultist Tract แผ่นแรก",
    "headingEN": "Reach Bannon and collect the first Cultist Tract",
    "quest": "Safe Passage",
    "dialogueIds": [
      473,
      474,
      475,
      476,
      477,
      478
    ],
    "loreIds": [
      122
    ],
    "waypointIds": [
      86
    ],
    "sidequestIds": [],
    "actions": [
      "ผ่าน The Cathedral Rooftop ไป The Ravaged Square เปิด Waypoint แล้วค้น Cultist Tract - Relish In Hunger (#122)",
      "คุยกับ Bannon ในช่วงที่เควสต์ Safe Passage เปิด แล้วฟัง Welcome Back, Kitava's Cultists, Kitava, Innocence, Chamber of Innocence และ Kitava's Horns",
      "ตรวจทุกหัวข้อก่อนเปลี่ยนสถานะ Death and Rebirth; หากเพิ่งพบ Bannon ให้กลับตรวจอีกครั้งหลังส่ง Safe Passage"
    ],
    "actionsEN": [
      "Reach The Ravaged Square through The Cathedral Rooftop, activate its Waypoint and read Cultist Tract - Relish In Hunger (lore #122).",
      "Rescue/speak with Bannon as Safe Passage progresses, and hear Welcome Back, Kitava's Cultists, Kitava, Innocence, Chamber of Innocence and Kitava's Horns.",
      "Check the full list before changing Death and Rebirth quest state; revisit Bannon after Safe Passage if topics were not yet available."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [],
    "sourceNote": null,
    "sourceNoteEN": null,
    "confidence": "historical-source-only"
  },
  {
    "id": "safe-passage-docks",
    "place": "Oriath Docks",
    "heading": "หลังจบ Safe Passage · คุย Lilly: Tsoatha",
    "headingEN": "After Safe Passage · hear Lilly on Tsoatha",
    "quest": "Safe Passage / Map to Tsoatha",
    "dialogueIds": [
      471,
      472
    ],
    "loreIds": [],
    "waypointIds": [],
    "sidequestIds": [],
    "actions": [
      "หลังช่วย Bannon และทำ Safe Passage สำเร็จ ให้กลับ Oriath Docks แล้วคุย Lilly Roth หัวข้อ Tsoatha (ID 471)",
      "ตรวจ Lilly Roth: The Teardrop (ID 472) เมื่อหัวข้อเปิด แล้วรับเควสต์ Map to Tsoatha",
      "ในรอบกลับเมืองนี้ ให้คุย Sin เรื่อง Kitava (#479) และ Bannon (#480) ด้วยถ้าหัวข้อขึ้น อย่ารอจนส่งไม้เท้าให้ Bannon ส่วนการหาและส่ง The Teardrop เป็นเควสต์เสริมอีกขั้น"
    ],
    "actionsEN": [
      "After rescuing Bannon and completing Safe Passage, return to Oriath Docks and hear Lilly Roth: Tsoatha (#471).",
      "Hear Lilly Roth: The Teardrop (#472) when available, and accept Map to Tsoatha.",
      "On this visit also hear Sin’s Kitava (#479) and Bannon (#480) topics if offered; do not wait until after handing over the staff. Finding and delivering The Teardrop is a separate side quest."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [],
    "sourceNote": "All Ears #471 เป็นหัวข้อที่เปิดหลังทำ Safe Passage สำเร็จ ไม่ใช่ก่อนรับเควสต์ และ #472 เป็นหัวข้อคนละรายการของ Lilly ต้องฟังจริงจึงติ๊ก การทำ Map to Tsoatha ยังต้องนำ The Teardrop ไปส่ง แยกจากการติ๊กบทสนทนา",
    "sourceNoteEN": "All Ears #471 unlocks AFTER Safe Passage, not merely after accepting it. #472 is a separate Lilly topic. Check each only when heard, and keep Map to Tsoatha's Teardrop turn-in separate from dialogue progress.",
    "confidence": "historical-source-only",
    "visual": {
      "asset": "./assets/act10-lilly-tsoatha-quest.svg",
      "title": "Safe Passage / Map to Tsoatha · QUEST CHANGES AVAILABLE TOPICS",
      "alt": "ภาพจำลองลำดับเควสต์ Safe Passage / Map to Tsoatha บอกว่าต้องตรวจบทสนทนาเมื่อใด ไม่ใช่ภาพหน้าจอเกมจริง",
      "check": "หลังทำ Safe Passage สำเร็จ ให้คุย Lilly Roth: Tsoatha (#471) และ The Teardrop (#472) ก่อนหา The Teardrop ใน Reliquary และกลับส่งเควสต์",
      "checkEN": "After completing Safe Passage, hear Lilly Roth: Tsoatha (#471) and The Teardrop (#472). Then retrieve The Teardrop from the Reliquary and turn in Map to Tsoatha.",
      "source": "https://www.poewiki.net/wiki/Guide:All_Ears_achievement#Act_10",
      "status": "mock-not-in-game"
    },
    "postQuestReview": true
  },
  {
    "id": "reliquary-teardrop",
    "place": "The Reliquary",
    "heading": "หา The Teardrop · ส่ง Map to Tsoatha",
    "headingEN": "The Reliquary · recover The Teardrop",
    "quest": "Map to Tsoatha",
    "dialogueIds": [],
    "loreIds": [],
    "waypointIds": [
      89
    ],
    "sidequestIds": [
      29
    ],
    "actions": [
      "จาก The Ravaged Square เข้า The Reliquary แล้วเปิด Waypoint",
      "ค้น The Teardrop ใน The Reliquary นำกลับไปส่ง Lilly Roth ที่ Oriath Docks เพื่อจบ Map to Tsoatha",
      "ติ๊กเควสต์รอง No Loose Ends เฉพาะหลังส่งไอเท็มและรับรางวัลจริง"
    ],
    "actionsEN": [
      "Enter The Reliquary from The Ravaged Square and activate its Waypoint.",
      "Find The Teardrop and return it to Lilly Roth at Oriath Docks to complete Map to Tsoatha.",
      "Check the side quest only after handing in the item and confirming completion."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [
      "The Teardrop"
    ],
    "sourceNote": null,
    "sourceNoteEN": null,
    "confidence": "historical-source-only"
  },
  {
    "id": "ossuary-elixir",
    "place": "The Ossuary",
    "heading": "หา Elixir of Allure · ส่ง Weylam",
    "headingEN": "The Ossuary · collect Elixir of Allure",
    "quest": "No Love for Old Ghosts",
    "dialogueIds": [],
    "loreIds": [],
    "waypointIds": [],
    "sidequestIds": [
      30
    ],
    "actions": [
      "รับ No Love for Old Ghosts จาก Weylam Roth แล้วเข้า The Ossuary จาก The Ravaged Square",
      "ค้น Elixir of Allure ใน The Ossuary แล้วนำกลับไปให้ Weylam Roth",
      "ติ๊กเควสต์รองหลังส่ง Elixir จริง และตรวจรางวัล Passive Respec Points ในเกม"
    ],
    "actionsEN": [
      "Accept No Love for Old Ghosts from Weylam Roth and enter The Ossuary from The Ravaged Square.",
      "Recover Elixir of Allure in The Ossuary and return it to Weylam.",
      "Mark the optional quest only after completing the hand-in and checking the in-game Passive Respec Points reward."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [
      "Elixir of Allure"
    ],
    "sourceNote": null,
    "sourceNoteEN": null,
    "confidence": "historical-source-only"
  },
  {
    "id": "vilenta-controls",
    "place": "The Control Blocks",
    "heading": "เข้าถึง Control Blocks · จัดการ Vilenta",
    "headingEN": "Control Blocks · defeat Vilenta and finish quest",
    "quest": "Vilenta's Vengeance",
    "dialogueIds": [],
    "loreIds": [],
    "waypointIds": [
      88
    ],
    "sidequestIds": [
      28
    ],
    "actions": [
      "รับ Vilenta's Vengeance จาก Lani แล้วเข้า The Control Blocks ที่เชื่อมกับ The Ravaged Square",
      "เปิด Waypoint The Control Blocks ก่อนหา Vilenta และจัดการบอส",
      "กลับคุย Lani รับ Book of Skill / Passive Skill Point แล้วจึงติ๊กเควสต์รอง"
    ],
    "actionsEN": [
      "Accept Vilenta's Vengeance from Lani, then enter The Control Blocks from The Ravaged Square.",
      "Activate The Control Blocks Waypoint before defeating Vilenta.",
      "Return to Lani for the Book of Skill / Passive Skill Point reward before checking the side quest."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [],
    "sourceNote": null,
    "sourceNoteEN": null,
    "confidence": "historical-source-only"
  },
  {
    "id": "chamber-staff",
    "place": "The Torched Courts / The Desecrated Chambers",
    "heading": "Death and Rebirth · หา Staff of Purity",
    "headingEN": "Death and Rebirth · recover the Staff of Purity",
    "quest": "Death and Rebirth",
    "dialogueIds": [],
    "loreIds": [
      123
    ],
    "waypointIds": [
      87
    ],
    "sidequestIds": [],
    "actions": [
      "ผ่าน The Torched Courts ไป The Desecrated Chambers แล้วตรวจ Waypoint",
      "อ่าน Cultist Tract - And Our Father (Lore ID 123) และหา The Staff of Purity",
      "ก่อนส่ง The Staff of Purity ให้ Bannon ตรวจว่าฟัง Sin: Kitava (#479) และ Bannon (#480) แล้ว หลังส่งและจบเควสต์จึงตรวจ Lilly: Innocence (#481)"
    ],
    "actionsEN": [
      "Enter The Desecrated Chambers via The Torched Courts and activate its Waypoint.",
      "Read Cultist Tract - And Our Father (lore #123) and recover The Staff of Purity from the ruined Chamber of Innocence.",
      "Before handing Bannon the Staff of Purity, check that you heard Sin: Kitava (#479) and Bannon (#480). Check Lilly: Innocence (#481) after completing Death and Rebirth."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [
      "The Staff of Purity"
    ],
    "sourceNote": null,
    "sourceNoteEN": null,
    "confidence": "historical-source-only",
    "visual": {
      "asset": "./assets/act10-bannon-staff-quest.svg",
      "title": "Death and Rebirth · KEEP QUEST-STATE ORDER",
      "alt": "ภาพจำลองลำดับเควสต์ Death and Rebirth บอกว่าต้องตรวจบทสนทนาเมื่อใด ไม่ใช่ภาพหน้าจอเกมจริง",
      "check": "ฟัง Sin: Kitava/Bannon (#479–480) ก่อนส่งไม้เท้า จบเควสต์แล้วจึงตรวจ Lilly: Innocence (#481)",
      "checkEN": "Hear Sin: Kitava / Bannon (#479–480) before handing over the Staff of Purity. Check Lilly: Innocence (#481) after completing Death and Rebirth.",
      "source": "https://www.poewiki.net/wiki/Guide:All_Ears_achievement#Act_10",
      "status": "mock-not-in-game"
    }
  },
  {
    "id": "bannon-sacrifice",
    "place": "Oriath Docks",
    "heading": "ก่อนส่งไม้เท้าคุย Sin · หลังจบเควสต์คุย Lilly",
    "headingEN": "Sin before handing in the staff · Lilly after the quest",
    "quest": "Death and Rebirth",
    "dialogueIds": [
      479,
      480,
      481
    ],
    "loreIds": [],
    "waypointIds": [],
    "sidequestIds": [],
    "actions": [
      "Sin: Kitava (#479) และ Bannon (#480) ให้ฟังหลังช่วย Bannon และก่อนส่ง The Staff of Purity ถ้าฟังแล้วให้ติ๊กสองหัวข้อนี้ ไม่ต้องฟังซ้ำ",
      "กลับคุย Lilly Roth: Innocence (#481) ซึ่งเปิดหลัง Death and Rebirth",
      "หากส่งไม้เท้าไปแล้วแต่ยังไม่ได้ฟัง Sin ให้ตรวจว่าหัวข้อยังขึ้นไหม อย่าติ๊กแทนการฟังจริง"
    ],
    "actionsEN": [
      "Hear Sin: Kitava (#479) and Bannon (#480) after rescuing Bannon and before handing over the Staff of Purity. If already heard, mark the two existing entries.",
      "Return to Lilly Roth for Innocence (#481), unlocked after Death and Rebirth.",
      "If you already handed over the staff, check whether Sin still offers the topics. Do not mark them unless heard."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [],
    "sourceNote": "ข้อมูลเควสต์และคู่มือ Steam ระบุให้ตรวจ Sin ก่อนส่งไม้เท้า ส่วน Wiki วาง Lilly: Innocence หลังจบเควสต์ ยังไม่ยืนยันว่าบท Sin หายถาวรหลังส่งใน 3.30",
    "sourceNoteEN": "Quest data and the Steam guide put Sin’s topics before the hand-in; the Wiki lists Lilly: Innocence after the quest. A permanent miss after the hand-in has not been verified in 3.30.",
    "confidence": "historical-source-only",
    "postQuestReview": true
  },
  {
    "id": "canals-tract",
    "place": "The Canals",
    "heading": "เก็บ Cultist Tract ใน Canals ก่อนสู้ Kitava",
    "headingEN": "The Canals · read Cultist Tract before Kitava",
    "quest": "An End to Hunger",
    "dialogueIds": [],
    "loreIds": [
      124
    ],
    "waypointIds": [],
    "sidequestIds": [],
    "actions": [
      "ผ่าน Kitava's Horns เข้าสู่ The Canals ตามเนื้อเรื่อง",
      "อ่าน Cultist Tract - This Is How (#124) และตรวจยอด No Stone Unturned ก่อนเข้า The Feeding Trough",
      "ห้ามข้าม Lore ชิ้นนี้โดยคิดว่าจะมีโอกาสย้อนกลับได้แน่นอน"
    ],
    "actionsEN": [
      "Pass Kitava's Horns into The Canals as the campaign progresses.",
      "Read Cultist Tract - This Is How (lore #124) before entering The Feeding Trough.",
      "Check the No Stone Unturned counter rather than assuming the lore can always be revisited."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [],
    "sourceNote": null,
    "sourceNoteEN": null,
    "confidence": "historical-source-only"
  },
  {
    "id": "kitava-after",
    "place": "The Feeding Trough / Oriath Docks",
    "heading": "หลังชนะ Kitava · ตรวจบทสนทนาที่ Oriath Docks",
    "headingEN": "After Kitava · check Oriath Docks dialogue",
    "quest": "An End to Hunger",
    "dialogueIds": [
      482,
      483,
      484
    ],
    "loreIds": [],
    "waypointIds": [],
    "sidequestIds": [],
    "actions": [
      "หลังจบ An End to Hunger / จัดการ Kitava ให้กลับตรวจ Lilly Roth: Kitava (#482) ที่เปิดหลังเควสต์",
      "ฟัง Innocence: Exile (#483) และ Sin (#484) เมื่อพบ Innocence ตามลำดับเนื้อเรื่อง",
      "ก่อนเดินทางไป Karui Shores ให้เช็ก Weylam: Kitava และ Sin: Innocence ด้วยถ้าหัวข้อขึ้น (ตามคู่มือ Steam) แล้วดูตัวนับในเกม อย่าใช้สองหัวข้อนี้ติ๊กแทนรายการของ Lilly หรือ Innocence"
    ],
    "actionsEN": [
      "After completing An End to Hunger and defeating Kitava, check Lilly Roth: Kitava (#482) in the post-quest state.",
      "Listen to Innocence: Exile (#483) and Sin (#484) when available during this concluding sequence.",
      "Before sailing to Karui Shores, also check Weylam: Kitava and Sin: Innocence if offered (Steam guide), then check the in-game counter. Do not substitute those topics for the existing Lilly or Innocence entries."
    ],
    "stop": null,
    "stopEN": null,
    "stopIds": [],
    "keyItems": [],
    "sourceNote": "Wiki กับคู่มือ Steam ระบุ NPC ที่นับช่วงท้ายไม่ตรงกัน จึงคงรายการเดิมและแนะนำให้ตรวจบทเพิ่มเติมถ้าขึ้น ยังไม่ได้ยืนยันว่าหัวข้อไหนทำให้ตัวนับเพิ่มใน 3.30 (484 รายการตามคู่มือเดิม)",
    "sourceNoteEN": "The Wiki and Steam guide disagree about which NPCs count at the end. The original entries remain, with extra topics to check if offered. Which titles increment the 3.30 counter has not been verified (484 entries in the historical guide).",
    "confidence": "historical-source-only",
    "postQuestReview": true
  }
];
})();
