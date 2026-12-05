<script>
/* ==========================================================================
   v30 — กฎการพิมพ์ PDF ทุกฉบับที่ผ่านหน้าตัวอย่าง (pv22)
   - v32: A4 แนวตั้ง (210×297 มม.) สำหรับเอกสารทุกประเภท (คำพิพากษา ตัวบท คำอธิบาย รายงาน) · เฉพาะ “เขียนกฎหมาย” เป็นแนวนอน (lw29Print)
   - ย่อทั้งหน้าให้พอดีจอ ไม่จัดเรียงใหม่ (zoom) ทั้งแนวตั้ง/แนวนอน
   - เนื้อหา 12pt หัวข้อ 13.5pt ระยะบรรทัด 1.8 · สระ/วรรณยุกต์ไม่ชนเส้นขอบบน-ล่าง · ไม่ตัดกลางบรรทัด
   - พิมพ์แบบเวกเตอร์ของเบราว์เซอร์ (ไม่ใช้ html2canvas) · text-size-adjust 100% กัน iOS ขยายตัวอักษรเอง
   ========================================================================== */
(function () {
  var base = pv22Build;
  var CSS30 = '<style id="pv30css">' +
    'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}' +
    '@page{size:A4 portrait;margin:0}' +
    '.pv-page{width:210mm !important;height:296mm !important;padding:16mm 15mm 14mm 20mm !important}' +
    '.pv-page.raw{width:210mm !important;height:auto !important;padding:0 !important}' +
    '.pv-c,.pv-c p,.pv-c div,.pv-c li,.pv-c td,.pv-c th,.pv-c span:not(.z){font-size:12pt !important;line-height:1.8 !important}' +
    '.pv-c h1,.pv-c h2,.pv-c h3,.pv-c h4,.pv-c h1 *,.pv-c h2 *,.pv-c h3 *,.pv-c h4 *,.pv-c .band,.pv-c .ttl{font-size:13.5pt !important;line-height:1.8 !important}' +
    '.pv-c p,.pv-c li{text-align:justify;text-justify:inter-character;text-align-last:left;padding-top:1pt;padding-bottom:1pt}' +
    '.pv-c p,.pv-c li,.pv-c h1,.pv-c h2,.pv-c h3,.pv-c h4,.pv-c tr{break-inside:avoid;page-break-inside:avoid}' +
    '.pv-h .rh *{font-size:11pt !important;line-height:1.8 !important}.pv-f .rf,.pv-f .rf *{font-size:10pt !important;line-height:1.8 !important}' +
    '.pv-h .rh{padding:3pt 0 4pt !important}.pv-f .rf{padding:4pt 0 0 !important}' +
    'span.z{font-size:0 !important}' +
    '</style>';
  pv22Build = function (html, meta) {
    return base.apply(this, arguments).then(function (out) {
      out = String(out);
      if (/class="pv-page raw|pv25-raw/.test(out)) return out;   // แบบฟอร์มที่วางทับภาพต้นฉบับ (ขนาดคงที่ตามต้นฉบับ)
      return out.replace('</head>', CSS30 + '</head>');
    });
  };
})();
</script>
