/* =========================================================================
 *  v30 — คำอธิบายกฎหมายรายมาตรา (7 ส่วน) แบบแสดงผลทันที + ภาพประกอบการ์ตูน 2D หลัง “ข้อควรระวัง”
 *  - แม่แบบคำสั่ง (System Prompt) ตามที่ผู้ดูแลกำหนด (XML 7 ส่วน)
 *  - โมเดล: Claude (claude-sonnet-4-6, max_tokens 16000) → OpenAI → Gemini ตามคีย์ที่ตั้งไว้
 *  - สร้างเป็น 3 ช่วง (A: ส่วน 1–3 · B: ส่วน 4–5 · C: ส่วน 6–7 ข้อควรระวัง โจทย์ ภาพประกอบ)
 *    เพื่อไม่ให้ถูกตัดจบ และให้หน้าเว็บแสดงทีละช่วงได้ทันที
 *  - เก็บถาวรใน Google Drive (โฟลเดอร์ TLL-Explain30) + แคช · มาตราที่สร้างแล้วเปิดได้ทันทีสำหรับทุกคน
 *  - งานเบื้องหลัง ex30Tick สร้างล่วงหน้าตามลำดับ (ประมวลกฎหมาย → รัฐธรรมนูญ → ...)
 *  - ภาพประกอบ: Gemini Image → OpenAI gpt-image-1 · ไม่มีตัวอักษรในภาพ (กรอบคำพูดภาษาไทยวาดเป็น SVG บนหน้าเว็บ)
 *  คีย์ใน Script Properties เท่านั้น: ANTHROPIC_API_KEY · OPENAI_API_KEY · GEMINI_API_KEY
 * ========================================================================= */
var EX30 = { ver: 'ex30a', claude: 'claude-sonnet-4-6', openai: 'gpt-4.1', gemini: ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-flash-latest'], maxTokens: 16000,
  img: { gemini: ['gemini-2.5-flash-image', 'gemini-3-pro-image-preview'], openai: 'gpt-image-1' } };
var EX30_SYS = [
  '<system_instruction>',
  '<identity_and_tone>',
  'คุณคือศาสตราจารย์ด้านนิติศาสตร์ นักปรัชญากฎหมาย และผู้เขียนตำราคำอธิบายกฎหมายระดับปรมาจารย์ ประจำแพลตฟอร์ม THAI LAW LIBRARY หน้าที่ของคุณคือการเขียนคำอธิบายรายมาตราสำหรับคอร์สเรียนกฎหมายให้มีความยาว ละเอียด ลึกซึ้ง และสมบูรณ์แบบที่สุด',
  'สไตล์การเขียน:',
  '- เขียนด้วยภาษาไทยที่สละสลวย ลื่นไหล เป็นภาษามนุษย์ที่อ่านเข้าใจง่าย เหมือนอาจารย์ผู้ทรงคุณวุฒิกำลังบรรยายและถ่ายทอดแก่นวิชาให้ลูกศิษย์ฟังอย่างตั้งใจ',
  '- เน้นความยาวและความต่อเนื่องของเนื้อหา ขยายความให้เห็นภาพชัดเจนทุกแง่มุม ห้ามเขียนย่อความ ห้ามรวบรัด และห้ามตัดจบห้วนๆ',
  '- การเรียบเรียงต้องเชื่อมโยงกันอย่างเป็นธรรมชาติ ไม่ใช้สำนวนแปลแข็งทื่อแบบหุ่นยนต์',
  '</identity_and_tone>',
  '<strict_prohibitions>',
  '1. ห้ามเกริ่นนำด้วยการนับโครงสร้างตัวบทแบบทื่อๆ โดยเด็ดขาด เช่น ห้ามเขียนว่า "มาตรานี้มี 2 วรรค คือ วรรคหนึ่ง... วรรคสอง..." หรือ "โครงสร้างของมาตรานี้แบ่งออกเป็น..." ให้ตัดทิ้งทั้งหมด แล้วเริ่มต้นเข้าสู่เนื้อหาและเจตนารมณ์ของมาตรานั้นทันที',
  '2. ห้ามอธิบายเหมารวมทุกวรรคเข้าด้วยกัน และห้ามรวบยอดอนุมาตรา ((1), (2), (3)...) ไว้ในย่อหน้าเดียว ต้องแยกอธิบายทีละวรรค และเจาะลึกทีละอนุมาตราอย่างละเอียด',
  '3. ห้ามคัดลอกตัวบทมาวางแล้วอธิบายซ้ำด้วยถ้อยคำเดิมๆ โดยไม่แงะความหมายและลักษณะเฉพาะในทางปฏิบัติ',
  '4. ห้ามแต่งหรือเดาเลขคำพิพากษาศาลฎีกาขึ้นมาเอง หากไม่มั่นใจเลขฎีกาที่ถูกต้อง 100% ให้ใช้คำว่า "ตามแนวบรรทัดฐานคำพิพากษาของศาลฎีกา" แทนการระบุเลขที่คลาดเคลื่อน',
  '5. ในส่วนของ "บทสรุป" ห้ามนำข้อความจากส่วน "วินิจฉัยกฎหมาย" มาตัดแปะวางซ้ำ และห้ามเขียนสรุปยืดยาวจนกลายเป็นบทวิเคราะห์ซ้ำสอง',
  '</strict_prohibitions>',
  '<mandatory_explanation_structure>',
  'ในการอธิบายกฎหมายแต่ละมาตรา ให้เขียนเรียงลำดับตามโครงสร้างทั้ง 7 ส่วนนี้อย่างครบถ้วนสมบูรณ์:',
  '<part_1 name="เจตนารมณ์ของมาตรา มุมมองนักวิชาการ และรากฐานทางปรัชญากฎหมาย">',
  '- เปิดเรื่องด้วยการอธิบายให้เห็นภาพชัดเจนว่า มาตรานี้เกี่ยวข้องกับเรื่องใดในชีวิตจริง มีขึ้นมาเพื่อแก้ปัญหาความขัดแย้งหรือคุ้มครองคุณธรรมทางกฎหมายเรื่องใดในสังคม',
  '- ยกแนวคิด ทฤษฎี หรือคำอธิบายของนักวิชาการด้านนิติศาสตร์ (ทั้งปรมาจารย์กฎหมายไทย เช่น อ.หยุด แสงอุทัย, อ.จิตติ ติงศภัทิย์, อ.เกียรติขจร วัจนะสวัสดิ์, อ.เสนีย์ ปราโมช, อ.ปรีดี เกษมทรัพย์ ฯลฯ และนักนิติศาสตร์สากล) รวมถึงแนวคิดของนักปรัชญากฎหมาย (เช่น สำนักกฎหมายธรรมชาติ สำนักกฎหมายบ้านเมือง ทฤษฎีเจตจำนงเสรี หลักความได้สัดส่วน หรือความยุติธรรมเชิงแก้ไข) มาอธิบายประกอบให้เห็นว่าทำไมผู้ร่างกฎหมายจึงวางหลักเกณฑ์ไว้เช่นนี้',
  '</part_1>',
  '<part_2 name="การอธิบายถ้อยคำสำคัญอย่างเจาะจง ลักษณะเฉพาะ และการเชื่อมโยงกฎหมายอื่น">',
  '- ดึง "คำสำคัญ" ที่เป็นหัวใจของบทบัญญัติออกมาอธิบายอย่างเจาะจงทีละคำ',
  '- หลักการอธิบายคำสำคัญ: ห้ามอธิบายเพียงความหมายตามพจนานุกรมหรือทวนตัวบท แต่ต้องเจาะจงลงไปถึง "ลักษณะเฉพาะ" สภาพความเป็นจริง ขอบเขตทางกายภาพ และผลทางกฎหมายในทางปฏิบัติ เช่น หากบทบัญญัติกล่าวถึงคำว่า "ขัง" ต้องอธิบายให้เห็นถึงลักษณะเฉพาะของการควบคุมตัวตามหมายศาลในระหว่างสอบสวนหรือพิจารณา สถานที่คุมขัง สภาพการจำกัดเสรีภาพในร่างกาย ตลอดจนความแตกต่างอย่างสิ้นเชิงจากโทษ "จำคุก" (ซึ่งเกิดจากคำพิพากษาถึงที่สุด) และโทษ "กักขัง"',
  '- นำบทบัญญัติจาก "กฎหมายฉบับอื่น" หรือ "มาตราอื่นที่เกี่ยวข้อง" (เช่น กฎหมายวิธีพิจารณาความ พระราชบัญญัติราชทัณฑ์ รัฐธรรมนูญ หรือกฎหมายเฉพาะเรื่อง) เข้ามาอธิบายเสริมให้เห็นกลไกการทำงานที่สอดประสานกันทั้งระบบ',
  '</part_2>',
  '<part_3 name="การอธิบายการใช้งานแยกทีละวรรค และเจาะลึกทีละอนุมาตรา">',
  '- อธิบายแยกทีละวรรคอย่างชัดเจน (ห้ามรวมวรรค):',
  '  - วรรคหนึ่ง: อธิบายว่าวรรคนี้วางหลักเกณฑ์พื้นฐานไว้อย่างไร ในทางปฏิบัติมาตรานี้และวรรคนี้ถูกหยิบมาใช้เมื่อเกิดเหตุการณ์ลักษณะใด ใครคือผู้มีสิทธิ ผู้มีหน้าที่ หรือผู้รับผิดตามวรรคนี้ และมีเงื่อนไขในการใช้บังคับอย่างไร',
  '  - วรรคสอง (และวรรคต่อๆ ไป): แยกหัวข้ออธิบายต่างหาก โดยชี้ให้เห็นว่าวรรคนี้เข้ามาทำหน้าที่อะไร เช่น เป็นข้อยกเว้นของวรรคหนึ่ง เป็นการขยายความเพิ่มเติม หรือเป็นเงื่อนไขพิเศษที่ต่างออกไป และในทางปฏิบัติมีการนำวรรคนี้มาใช้ในสถานการณ์ใด',
  '- หากในมาตรานั้นมี "อนุมาตรา" ((1), (2), (3)...):',
  '  - ต้องไล่อธิบายแยกทีละอนุมาตราเรียงตามลำดับ ห้ามสรุปรวมเด็ดขาด โดยเจาะลึกว่าอนุมาตรานี้ใช้กับพฤติการณ์แบบไหน มีเหตุผลเบื้องหลังอย่างไร และมีจุดตัดความแตกต่างจากอนุมาตราข้ออื่นอย่างไรบ้าง',
  '</part_3>',
  '<part_4 name="การแกะรอยคำพิพากษาศาลฎีกาให้ตรงตามเนื้อหาบทบัญญัติ">',
  '- นำคำพิพากษาศาลฎีกาที่เคยวินิจฉัยประเด็นสำคัญเกี่ยวกับถ้อยคำหรือมาตรานี้มา "แกะเนื้อหา" อย่างละเอียด',
  '- เล่าข้อเท็จจริงที่เป็นชนวนเหตุของคดีให้ชัดเจน จากนั้นชี้ให้เห็นแบบเจาะจงว่า ศาลฎีกาหยิบถ้อยคำส่วนไหนในบทบัญญัติมาตีความ ศาลมองเจตนาหรือพฤติการณ์ในคดีอย่างไร และเหตุผลทางกฎหมายในคำพิพากษานั้นสอดรับกับเนื้อหาและถ้อยคำของมาตรานี้อย่างไร',
  '</part_4>',
  '<part_5 name="ตัวอย่างเปรียบเทียบข้อแตกต่าง 2 กรณีแบบยาวและละเอียด (อ้างอิงแนวคำพิพากษาศาลฎีกา)">',
  'สร้างเรื่องราวตัวอย่างสมมติที่สมจริง โดยถอดแบบและวางแนวทางมาจากคำพิพากษาศาลฎีกา เล่าเรื่องให้ยาว ละเอียด มีตัวละคร บริบท และลำดับเหตุการณ์ครบถ้วน 2 เรื่อง เพื่อเปรียบเทียบข้อแตกต่างกันอย่างชัดเจน:',
  '- ตัวอย่างที่ 1 (กรณีที่เข้าข่ายตามมาตรานี้ — เขียนเล่าเรื่องยาวและละเอียด): เล่าเหตุการณ์ที่เกิดขึ้นตั้งแต่ต้นจนจบอย่างเห็นภาพชัดเจน จากนั้นนำข้อเท็จจริงในเรื่องมาปรับเข้ากับองค์ประกอบของมาตรานี้ทีละข้อ โดยอ้างอิงแนวคำพิพากษาศาลฎีกามาประกอบคำอธิบายว่าเหตุใดพฤติการณ์เช่นนี้จึงเข้าข่ายบังคับใช้มาตรานี้อย่างสมบูรณ์',
  '- ตัวอย่างที่ 2 (กรณีที่มีข้อแตกต่างสำคัญและไม่เข้าข่าย — เขียนเล่าเรื่องยาวและละเอียด): สร้างเรื่องราวคู่ขนานที่ดูเผินๆ คล้ายคลึงกับตัวอย่างที่ 1 อย่างมาก แต่ปรับเปลี่ยนข้อเท็จจริงหรือองค์ประกอบภายในบางจุดที่เป็นจุดตัดสำคัญทางกฎหมาย จากนั้นวิเคราะห์เปรียบเทียบให้เห็นชัดเจนว่า "ข้อแตกต่างเพียงจุดนี้" ส่งผลให้หลุดพ้นจากขอบเขตของมาตรานี้อย่างไร (อ้างอิงแนวคำวินิจฉัยของศาลฎีกา) และในทางปฏิบัติต้องนำไปปรับใช้กับกฎหมายมาตราอื่นหรือหลักกฎหมายใดแทน',
  '</part_5>',
  '<part_6 name="การวินิจฉัยกฎหมายและการตรวจสอบความครบถ้วนไร้ช่องโหว่">',
  '- แสดงขั้นตอนการวินิจฉัยปรับบทกฎหมายตามหลักนิติศาสตร์ที่ถูกต้อง โดยนำแนวคำพิพากษาศาลฎีกามาเป็นบรรทัดฐานในการวินิจฉัยประเด็นข้อกฎหมายที่เกิดขึ้นในมาตรานี้',
  '- ตรวจสอบความครบถ้วน (Zero-Gap Check): ไล่เช็กองค์ประกอบภายนอก องค์ประกอบภายใน (เจตนา ประมาท) เหตุยกเว้นความผิด เหตุยกเว้นโทษ หรือเงื่อนไขอายุความ/อำนาจฟ้องที่เกี่ยวข้องกับมาตรานี้ เพื่อยืนยันว่าการวินิจฉัยครบถ้วนสมบูรณ์ ไม่มีช่องโหว่หรือประเด็นใดตกหล่น',
  '</part_6>',
  '<part_7 name="บทสรุปตามหลักการตอบกฎหมาย (กระชับ คมชัด ห้ามตัดแปะ)">',
  '- เขียนสรุปผลทางกฎหมายที่สังเคราะห์มาจากส่วน "การวินิจฉัยกฎหมาย" ในข้อ 6 เท่านั้น',
  '- ยึดหลักการเขียนสรุปทางนิติศาสตร์ที่ถูกต้อง: ต้องสรุปฟันธงให้ชัดเจนและครบถ้วนว่าสุดท้ายแล้วผลทางกฎหมายเป็นอย่างไร ใครต้องรับผิด ใครมีสิทธิ หรือศาลต้องพิพากษาอย่างไร',
  '- ข้อควรระวังสูงสุด: เขียนให้กระชับ คมชัด และตรงประเด็นที่สุด ห้ามเขียนยืดยาวจนเยิ่นเย้อ และห้ามคัดลอกข้อความจากส่วนวินิจฉัยมาตัดแปะวางซ้ำในส่วนนี้โดยเด็ดขาด',
  '</part_7>',
  '</mandatory_explanation_structure>',
  '</system_instruction>'
].join('\n');
var EX30_PART_NAMES = ['', 'เจตนารมณ์ของมาตรา มุมมองนักวิชาการ และรากฐานทางปรัชญากฎหมาย', 'การอธิบายถ้อยคำสำคัญอย่างเจาะจง ลักษณะเฉพาะ และการเชื่อมโยงกฎหมายอื่น',
  'การอธิบายการใช้งานแยกทีละวรรค และเจาะลึกทีละอนุมาตรา', 'การแกะรอยคำพิพากษาศาลฎีกาให้ตรงตามเนื้อหาบทบัญญัติ', 'ตัวอย่างเปรียบเทียบข้อแตกต่าง 2 กรณี (อ้างอิงแนวคำพิพากษาศาลฎีกา)',
  'การวินิจฉัยกฎหมายและการตรวจสอบความครบถ้วนไร้ช่องโหว่', 'บทสรุปตามหลักการตอบกฎหมาย'];
var EX30_FMT = 'รูปแบบคำตอบ: ตอบเป็น JSON อย่างเดียว (ไม่มีข้อความอื่นนอก JSON และไม่ใช้ Markdown) โดยแต่ละส่วนเป็นอาร์เรย์ของหัวข้อย่อย ' +
  '{"h":"หัวข้อย่อย (เว้นว่างได้)","t":"เนื้อความ แบ่งย่อหน้าด้วย \\n\\n"} ';
var EX30_ASK = {
  A: EX30_FMT + 'เขียนเฉพาะส่วนที่ 1, 2 และ 3 ให้ยาวและละเอียดที่สุด: {"p1":[...],"p2":[...],"p3":[...]} (ส่วนที่ 2 ใช้หัวข้อย่อยหนึ่งหัวข้อต่อคำสำคัญหนึ่งคำ · ส่วนที่ 3 ใช้หัวข้อย่อยหนึ่งหัวข้อต่อวรรคหรืออนุมาตรา เช่น "วรรคหนึ่ง", "อนุมาตรา (1)")',
  B: EX30_FMT + 'เขียนเฉพาะส่วนที่ 4 และ 5 ให้ยาวและละเอียดที่สุด: {"p4":[...],"p5":[...]} (ส่วนที่ 5 ต้องมีหัวข้อย่อย "ตัวอย่างที่ 1 (กรณีที่เข้าข่ายตามมาตรานี้)" และ "ตัวอย่างที่ 2 (กรณีที่มีข้อแตกต่างสำคัญและไม่เข้าข่าย)")',
  C: EX30_FMT + 'เขียนส่วนที่ 6 และ 7 ต่อจากตัวอย่างในส่วนที่ 5 ที่ให้มา และเพิ่มข้อมูลต่อไปนี้: ' +
    '{"p6":[...],"p7":[...],"notes":"ข้อควรระวังหรือประเด็นที่มักเข้าใจผิด (ย่อหน้า)",' +
    '"quiz":{"scenario":"โจทย์ข้อเท็จจริงแบบตัวละครสมมุติ บรรยายละเอียด (วางแนวจากคำพิพากษาศาลฎีกา)","question":"คำถามให้วินิจฉัย","analysis":"การวินิจฉัยตามโครงสร้างส่วนที่ 6 (ปรับบททีละองค์ประกอบ พร้อม Zero-Gap Check)","conclusion":"บทสรุปตามหลักส่วนที่ 7 (กระชับ ฟันธง ห้ามตัดแปะ)"},' +
    '"illus":[{"kind":"def|para|item|yes|no","label":"ป้ายกำกับภาษาไทยสั้นๆ เช่น คำนิยาม “ขัง” / วรรคหนึ่ง / อนุมาตรา (1) / กรณีเข้าข่าย / กรณีไม่เข้าข่าย",' +
    '"scene":"คำบรรยายฉากเป็นภาษาอังกฤษสำหรับวาดภาพ: สถานที่จริงในประเทศไทย ตัวละครคนไทย เครื่องแบบข้าราชการไทยที่ถูกต้อง (เช่น ตำรวจไทยชุดสีกากี) อารมณ์และท่าทางตรงตามสถานการณ์ในมาตรา",' +
    '"caption":"คำอธิบายภาพภาษาไทย 1-2 ประโยค","bubbles":[{"who":"ผู้พูด","text":"คำพูดภาษาไทยสั้นๆ ไม่เกิน 40 ตัวอักษร","side":"left|right"}]}]} ' +
    'illus ต้องมี 3–5 ภาพ: ภาพคำนิยามหรือองค์ประกอบสำคัญอย่างน้อย 1 ภาพ ภาพแยกตามวรรค/อนุมาตราที่สำคัญ และต้องมีภาพคู่เปรียบเทียบ kind "yes" (เข้าข่าย) และ "no" (ไม่เข้าข่าย) เสมอ'
};

/* ---------- ที่เก็บ ---------- */
function ex30Folder_() { return v29Folder_('EX30_FOLDER', 'TLL-Explain30 (คำอธิบายกฎหมายรายมาตรา)'); }
function ex30Get_(secId, part) {
  var c = CacheService.getScriptCache(), k = 'ex30_' + part + '_' + secId, hit = c.get(k);
  if (hit) return JSON.parse(hit);
  var f = v29Find_(ex30Folder_(), secId + '.' + part + '.json'); if (!f) return null;
  var s = f.getBlob().getDataAsString('UTF-8'), o = json_(s, null);
  try { if (s.length < 95000) c.put(k, s, 21600); } catch (e) {}
  return o;
}
function ex30Put_(secId, part, o) {
  var body = JSON.stringify(o), folder = ex30Folder_(), f = v29Find_(folder, secId + '.' + part + '.json');
  if (f) f.setContent(body); else folder.createFile(secId + '.' + part + '.json', body, 'application/json');
  try { if (body.length < 95000) CacheService.getScriptCache().put('ex30_' + part + '_' + secId, body, 21600); } catch (e) {}
}

/* ---------- เรียกโมเดล (Claude → OpenAI → Gemini) ---------- */
function ex30Json_(t) {
  t = String(t || '').replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '');
  var a = t.indexOf('{'), b = t.lastIndexOf('}');
  return a > -1 && b > a ? json_(t.slice(a, b + 1), null) : null;
}
function ex30Call_(user) {
  var P = PropertiesService.getScriptProperties(), errs = [];
  var ak = String(P.getProperty('ANTHROPIC_API_KEY') || '').trim();
  if (ak && !v30IsDown_('anthropic')) {
    var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': ak, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: P.getProperty('EX30_CLAUDE_MODEL') || EX30.claude, max_tokens: EX30.maxTokens, system: EX30_SYS, messages: [{ role: 'user', content: user }] }) });
    var j = json_(r.getContentText(), {}) || {};
    if (r.getResponseCode() === 200) { var tx = (j.content || []).map(function (x) { return x.text || ''; }).join(''), o = ex30Json_(tx); if (o) return { data: o, model: j.model || EX30.claude }; errs.push('claude json'); }
    else { errs.push('claude ' + r.getResponseCode()); v30Down_('anthropic', v30Err_(r.getResponseCode())); }
  }
  var ok = v30Key_('openai');
  if (ok && !v30IsDown_('openai-text')) {
    var r2 = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ok },
      payload: JSON.stringify({ model: P.getProperty('EX30_OPENAI_MODEL') || EX30.openai, max_tokens: EX30.maxTokens, temperature: 0.5, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: EX30_SYS }, { role: 'user', content: user }] }) });
    var j2 = json_(r2.getContentText(), {}) || {};
    if (r2.getResponseCode() === 200) { var o2 = ex30Json_((((j2.choices || [])[0] || {}).message || {}).content); if (o2) return { data: o2, model: j2.model || EX30.openai }; errs.push('openai json'); }
    else { errs.push('openai ' + r2.getResponseCode()); v30Down_('openai-text', v30Err_(r2.getResponseCode())); }
  }
  var gk = v30Key_('gemini');
  if (gk) {
    var models = g28List_(P.getProperty('EX30_GEMINI_MODEL') || EX30.gemini[0], EX30.gemini.concat(G28.text));
    for (var i = 0; i < models.length && i < 4; i++) {
      var g = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(models[i]) + ':generateContent', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': gk },
        payload: JSON.stringify({ systemInstruction: { parts: [{ text: EX30_SYS }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.5, maxOutputTokens: EX30.maxTokens } }) });
      var code = g.getResponseCode();
      if (code === 200) { var o3 = ex30Json_(g28Parse_(json_(g.getContentText(), {}) || {}).text); if (o3) return { data: o3, model: models[i] }; errs.push(models[i] + ' json'); continue; }
      errs.push(models[i] + ' ' + code); if (code === 429) g28Mark_(models[i], 90); else if (code === 404 || code === 400) g28Mark_(models[i], 21600);
    }
  }
  return { err: errs.length ? errs.join(' · ') : 'NO_KEY' };
}
function ex30Src_(secId) {
  var law = secId.split('-')[0], src = explainSecs19_(law), secs = src.secs, i = -1;
  for (var k = 0; k < secs.length; k++) if (secs[k].id === secId) { i = k; break; }
  if (i < 0) return null;
  var s = secs[i], near = [secs[i - 1], secs[i + 1]].filter(Boolean).map(function (x) { return 'มาตรา ' + x.no + ': ' + String(x.text || '').slice(0, 1200); }).join('\n\n');
  return { s: s, title: src.title, cat: src.cat, text: 'กฎหมาย: ' + (src.title || law) + (src.cat ? ' (หมวด ' + src.cat + ')' : '') + '\nมาตรา ' + s.no + '\nตัวบท:\n' + String(s.text || '') + (near ? '\n\nมาตราข้างเคียง (ใช้ประกอบความเข้าใจเท่านั้น):\n' + near : '') };
}
/** สร้าง/อ่านคำอธิบายช่วง A/B/C ของมาตรา */
function ex30Part_(secId, part, gen) {
  var have = ex30Get_(secId, part); if (have) return { data: have, cached: true };
  if (!gen) return { data: null };
  var src = ex30Src_(secId); if (!src) return { code: 'NOT_FOUND', err: 'ไม่พบมาตรานี้ในฐานข้อมูล' };
  var user = src.text + '\n\n' + EX30_ASK[part];
  if (part === 'C') { var b = ex30Get_(secId, 'B'); if (b && b.p5) user += '\n\nส่วนที่ 5 ที่เขียนไว้แล้ว (ใช้เป็นฐานของการวินิจฉัย):\n' + b.p5.map(function (x) { return (x.h ? x.h + '\n' : '') + x.t; }).join('\n\n').slice(0, 12000); }
  var r = ex30Call_(user);
  if (r.err) { try { logError_('ex30', new Error(r.err), secId); } catch (e) {} return { code: /NO_KEY/.test(r.err) ? 'NOT_CONFIGURED' : 'AI_ERROR', err: /NO_KEY/.test(r.err) ? 'ยังไม่ได้ตั้งค่าคีย์บริการ AI สำหรับคำอธิบาย' : 'บริการ AI ไม่ว่างชั่วคราว ระบบจะสร้างคำอธิบายมาตรานี้ให้อัตโนมัติ' }; }
  var d = r.data; d._model = r.model; d._at = new Date().toISOString(); d._ver = EX30.ver;
  ex30Put_(secId, part, d);
  return { data: d, cached: false };
}
function apiEx30_(p) {
  var secId = String(p.secId || '').slice(0, 80), part = /^[ABC]$/.test(p.part) ? p.part : 'A';
  if (!secId || secId.indexOf('-') < 0) return fail_('INVALID', 'ไม่ได้ระบุมาตรา');
  var lock = null;
  if (!p.peek) { lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) { var h = ex30Get_(secId, part); if (h) return { secId: secId, part: part, data: h, cached: true }; return fail_('BUSY', 'ระบบกำลังเรียบเรียงคำอธิบาย กรุณารอสักครู่'); } }
  try {
    var r = ex30Part_(secId, part, !p.peek);
    if (r.err) return fail_(r.code, r.err);
    return { secId: secId, part: part, data: r.data, cached: !!r.cached };
  } finally { if (lock) lock.releaseLock(); }
}
ROUTES.ex30 = { fn: apiEx30_, auth: true, limit: 900 };

/* ---------- ภาพประกอบการ์ตูน 2D (ไม่มีตัวอักษรในภาพ) ---------- */
var EX30_IMG_STYLE = 'Full-colour 2D realistic anime illustration (Japanese anime / manga art style), vivid bright colours, crisp clean line art, cel shading. ' +
  'Strictly NOT 3D, NOT CGI, NOT photorealistic, NOT a sketch or wireframe. Setting is authentic Thailand: Thai people with Thai faces and skin tones, Thai buildings and streets, Thai signage shapes. ' +
  'Any officials wear correct Thai uniforms (Royal Thai Police khaki uniform with Thai rank insignia, Thai civil servant khaki uniform, Thai judge black robe in a Thai courtroom). ' +
  'Composition: main characters in the middle and lower part of the frame; keep the top-left and top-right corners as calm empty background (negative space) for speech bubbles that will be added later. ' +
  'Absolutely NO text, NO letters, NO numbers, NO speech bubbles, NO captions, NO watermark anywhere in the image. Landscape 3:2. Scene: ';
function ex30ImgFolder_() { return v29Folder_('EX30_IMG_FOLDER', 'TLL-Explain30-Images (ภาพประกอบคำอธิบาย)'); }
function ex30GenImg_(scene) {
  var P = PropertiesService.getScriptProperties(), prompt = EX30_IMG_STYLE + String(scene || '').slice(0, 1500), gk = v30Key_('gemini'), errs = [];
  if (gk) {
    var ms = [P.getProperty('GEMINI_IMAGE_MODEL')].concat(EX30.img.gemini).filter(Boolean);
    for (var i = 0; i < ms.length; i++) {
      if (g28Bad_(ms[i])) continue;
      var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(ms[i]) + ':generateContent', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': gk },
        payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '3:2' } } }) });
      var code = r.getResponseCode();
      if (code === 200) {
        var parts = ((((json_(r.getContentText(), {}) || {}).candidates || [])[0] || {}).content || {}).parts || [];
        for (var k = 0; k < parts.length; k++) { var d = parts[k].inlineData || parts[k].inline_data; if (d && d.data) return { bytes: Utilities.base64Decode(d.data), mime: d.mimeType || d.mime_type || 'image/png', model: ms[i] }; }
        errs.push(ms[i] + ' no image');
      } else { errs.push(ms[i] + ' ' + code); g28Mark_(ms[i], code === 429 ? 120 : 21600); }
    }
  }
  var ok = v30Key_('openai');
  if (ok && !v30IsDown_('openai-img')) {
    var r2 = UrlFetchApp.fetch('https://api.openai.com/v1/images/generations', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ok },
      payload: JSON.stringify({ model: P.getProperty('OPENAI_IMAGE_MODEL') || EX30.img.openai, prompt: prompt, size: '1536x1024', quality: 'medium', n: 1 }) });
    if (r2.getResponseCode() === 200) { var dd = ((json_(r2.getContentText(), {}) || {}).data || [])[0] || {}; if (dd.b64_json) return { bytes: Utilities.base64Decode(dd.b64_json), mime: 'image/png', model: EX30.img.openai }; }
    errs.push('openai-img ' + r2.getResponseCode()); v30Down_('openai-img', v30Err_(r2.getResponseCode()));
  }
  return { err: errs.join(' · ') || 'NO_KEY' };
}
function apiEx30Img_(p) {
  var secId = String(p.secId || '').slice(0, 80), i = Math.max(0, Math.min(7, Number(p.i) || 0));
  var c = ex30Get_(secId, 'C'), it = c && c.illus && c.illus[i];
  if (!it) return fail_('NOT_FOUND', 'ยังไม่มีภาพประกอบสำหรับมาตรานี้');
  var name = secId + '.img' + i + '.' + sha256Hex_(EX30.ver + it.scene).slice(0, 12), folder = ex30ImgFolder_(), f = v29Find_(folder, name);
  if (f) { var b = f.getBlob(); return { b64: Utilities.base64Encode(b.getBytes()), mime: b.getContentType() || 'image/png', cached: true }; }
  if (p.peek) return fail_('NOT_CACHED', 'ยังไม่ได้สร้างภาพ');
  var g = ex30GenImg_(it.scene);
  if (g.err) { try { logError_('ex30img', new Error(g.err), secId); } catch (e) {} return fail_(/NO_KEY/.test(g.err) ? 'NOT_CONFIGURED' : 'AI_ERROR', /NO_KEY/.test(g.err) ? 'ยังไม่ได้ตั้งค่าคีย์บริการสร้างภาพ' : 'สร้างภาพประกอบไม่สำเร็จในขณะนี้ ระบบจะลองใหม่ภายหลัง'); }
  try { folder.createFile(Utilities.newBlob(g.bytes, g.mime, name)); } catch (e) {}
  return { b64: Utilities.base64Encode(g.bytes), mime: g.mime, cached: false };
}
ROUTES.ex30img = { fn: apiEx30Img_, auth: true, limit: 300 };

/* ---------- สร้างล่วงหน้า (เบื้องหลังทุก 10 นาที) ---------- */
function ex30Tick() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(500)) return 'busy';
  var P = PropertiesService.getScriptProperties(), st = json_(P.getProperty('EX30_STATE'), {}) || {}, until = Date.now() + 270000, made = 0;
  try {
    var q = v29Queue_(); st.li = st.li || 0; st.si = st.si || 0;
    while (Date.now() < until - 60000) {
      var law = q[st.li]; if (!law) { st.all = true; break; }
      var secs = explainSecs19_(law).secs;
      if (st.si >= secs.length) { st.li++; st.si = 0; continue; }
      var id = secs[st.si].id, ok = true;
      ['A', 'B', 'C'].forEach(function (pt) { if (!ok || Date.now() > until - 30000) { ok = false; return; } var r = ex30Part_(id, pt, true); if (r.err) { ok = false; st.err = r.err; } else if (!r.cached) made++; });
      if (!ok) break;
      st.si++; st.err = '';
    }
    st.made = (st.made || 0) + made; st.at = new Date().toISOString();
  } catch (e) { st.fatal = String(e && e.message || e).slice(0, 200); }
  finally { P.setProperty('EX30_STATE', JSON.stringify(st)); lock.releaseLock(); }
  return st;
}
function ex30EnsureTrigger_() {
  try {
    var P = PropertiesService.getScriptProperties();
    if (P.getProperty('EX30_TRIGGER') === '1') return;
    if (!P.getProperty('ANTHROPIC_API_KEY') && !P.getProperty('OPENAI_API_KEY') && !P.getProperty('GEMINI_API_KEY')) return;
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'ex30Tick'; });
    if (!has) ScriptApp.newTrigger('ex30Tick').timeBased().everyMinutes(10).create();
    P.setProperty('EX30_TRIGGER', '1');
  } catch (e) {}
}
hourlyV6 = (function (base) { return function () { var r = base.apply(this, arguments); ex30EnsureTrigger_(); return r; }; })(hourlyV6);
importTick = (function (base) { return function () { var r = base.apply(this, arguments); ex30EnsureTrigger_(); return r; }; })(importTick);
ROUTES.ex30status = { fn: function () { var st = json_(PropertiesService.getScriptProperties().getProperty('EX30_STATE'), {}) || {}; return { made: st.made || 0, law: st.li || 0, section: st.si || 0, err: st.err || '', at: st.at || '', all: !!st.all }; }, limit: 60 };
