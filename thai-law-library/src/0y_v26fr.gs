/* =========================================================================
 *  v26 — คำพิพากษาศาลฝรั่งเศส (Cour de cassation) ดึงจากเว็บไซต์ทางการของศาลโดยตรง
 *  เหตุผล: ชุดข้อมูลเดิม (Hugging Face datasets-server) ใช้งานไม่ได้แล้ว — ตอบกลับ “Scan size limit exceeded”
 *  แหล่งข้อมูล: courdecassation.fr (Judilibre · ข้อมูลเปิด Licence Ouverte 2.0)
 *  - รายการ: หน้าค้นหาของศาล เรียงจากล่าสุด · ค้นหาด้วยคำหรือเลข Pourvoi · กรองตามปี
 *  - ฉบับเต็ม: หน้าคำพิพากษาของศาล ข้อความตามต้นฉบับ ไม่แก้ไข ไม่ตัดทอน
 *  รูปแบบข้อมูลที่ส่งให้หน้าเว็บเหมือนเดิม (frList / frGet)
 * ========================================================================= */
var FR26 = { base: 'https://www.courdecassation.fr', per: 20, ttl: 21600 };
function fr26Lines_(html) {
  var h = String(html || '').replace(/<(script|style|noscript|svg|form)[\s\S]*?<\/\1>/gi, '');
  h = h.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li|dt|dd|tr|section|article|header|span class="[^"]*title[^"]*")>/gi, '\n').replace(/<(h\d)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '');
  return jp26Ent_(h).split('\n').map(function (s) { return s.replace(/[ \t ]+/g, ' ').trim(); }).filter(Boolean);
}
var FR26_MON = { janvier: 1, 'février': 2, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, 'août': 8, aout: 8, septembre: 9, octobre: 10, novembre: 11, 'décembre': 12, decembre: 12 };
function fr26Iso_(s) {
  var m = /(\d{1,2})(?:er)?\s+([a-zéû]+)\s+(\d{4})/i.exec(String(s || '')); if (!m) return '';
  var mo = FR26_MON[m[2].toLowerCase()]; if (!mo) return '';
  return m[3] + '-' + ('0' + mo).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}
/** หน้าคำพิพากษา → ข้อมูลตามต้นฉบับ */
function fr26Parse_(html, id) {
  var h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html), head = h1 ? jp26Ent_(h1[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() : '';
  var lines = fr26Lines_(html), at = function (re, from) { for (var i = from || 0; i < lines.length; i++) if (re.test(lines[i])) return i; return -1; };
  var i0 = head ? at(/Pourvoi n°|Cour de cassation/) : -1;
  var num = (/Pourvoi n°\s*([0-9]{2}-[0-9]{2}\.[0-9]{3})/.exec(head) || /n°\s*([0-9]{2}-[0-9]{2}\.[0-9]{3})/.exec(lines.join(' ')) || [])[1] || '';
  if (!num && !/Cour de cassation/.test(head)) return { id: id, ok: false };
  var iTit = at(/^Titres et sommaires$/i), iTxt = at(/^Texte de la d[ée]cision$/i), iEnd = at(/^(Travaux Pr[ée]paratoires|D[ée]cision attaqu[ée]e|Textes appliqu[ée]s|Les dates cl[ée]s|Restez inform[ée])$/i, iTxt > -1 ? iTxt : 0);
  var iAtt = at(/^D[ée]cision attaqu[ée]e$/i), iApp = at(/^Textes appliqu[ée]s$/i), iKey = at(/^(Les dates cl[ée]s|Restez inform[ée]|Rapprochements de jurisprudence)$/i, Math.max(iApp, iAtt, 0));
  var meta = i0 > -1 ? lines.slice(i0 + 1, iTit > -1 ? iTit : (iTxt > -1 ? iTxt : i0 + 6)) : [];
  var text = iTxt > -1 ? lines.slice(iTxt + 1, iEnd > iTxt ? iEnd : lines.length) : [];
  var themes = iTit > -1 ? lines.slice(iTit + 1, iTxt > iTit ? iTxt : iTit + 4) : [];
  var sol = ''; for (var k = 0; k < Math.min(text.length, 14); k++) { if (/^(Arr[êe]t|Ordonnance|D[ée]cision) du /i.test(text[k]) && text[k + 1] && text[k + 1].length < 60) { sol = text[k + 1]; break; } }
  var type = /^Arr[êe]t/i.test(text.filter(function (x) { return /^(Arr[êe]t|Ordonnance|Avis) (n°|du)/i.test(x); })[0] || '') ? 'Arrêt' : (text.some(function (x) { return /^Ordonnance/i.test(x); }) ? 'Ordonnance' : 'Autre');
  var o = {
    id: id, row: id, date: fr26Iso_(head), number: num,
    chamber: (meta.filter(function (x) { return /Chambre|Assembl[ée]e|Premi[èe]re pr[ée]sidence/i.test(x); })[0] || '').replace(/\s*-\s*$/, ''),
    formation: meta.filter(function (x) { return /^Formation/i.test(x); })[0] || '',
    publication: meta.filter(function (x) { return /Publi[ée]|In[ée]dit|Bulletin|Rapport/i.test(x) && !/^ECLI/.test(x); }),
    ecli: (meta.filter(function (x) { return /^ECLI:/.test(x); })[0] || ''),
    themes: themes.slice(0, 6), solution: sol, type: type,
    summary: themes.join('\n'), text: text.join('\n'),
    contested: iAtt > -1 ? lines.slice(iAtt + 1, iApp > iAtt ? iApp : iAtt + 5).join(' ') : '',
    visa: iApp > -1 ? lines.slice(iApp + 1, iKey > iApp ? iKey : iApp + 6) : [],
    jurisdiction: 'Cour de cassation', source: FR26.base + '/decision/' + id, imported: Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd')
  };
  o.ok = !!(o.number || o.text);
  return o;
}
function fr26Fetch_(ids) {
  var out = {}, need = [];
  ids.forEach(function (id) { var h = cacheGetBig_('fr26d_' + id); if (h) out[id] = h; else need.push(id); });
  if (need.length) {
    var rs = UrlFetchApp.fetchAll(need.map(function (id) { return { url: FR26.base + '/decision/' + id, muteHttpExceptions: true, followRedirects: true, headers: { 'Accept-Language': 'fr-FR,fr;q=0.9' } }; }));
    rs.forEach(function (r, k) {
      var id = need[k]; if (r.getResponseCode() !== 200) { out[id] = { id: id, ok: false }; return; }
      var o = fr26Parse_(r.getContentText('UTF-8'), id); out[id] = o;
      if (o.ok) try { cachePutBig_('fr26d_' + id, o, FR26.ttl); } catch (e) {}
    });
  }
  return out;
}
function fr26Card_(o) { return { row: o.id, id: o.id, date: o.date, number: o.number, chamber: o.chamber, solution: o.solution, type: o.type, themes: o.themes, summary: String(o.summary || '').slice(0, 420), publication: o.publication, ecli: o.ecli }; }
function apiFrList26_(p) {
  var q = String(p.q || '').trim().slice(0, 120), page = Math.max(0, Math.floor(Number(p.page) || 0)), year = Number(p.year) || 0;
  var url = FR26.base + '/recherche-judilibre?search_api_fulltext=' + encodeURIComponent(q) + '&sort=' + (year && !q ? 'date-asc' : 'date-desc') + '&items_per_page=' + FR26.per + '&page=' + page;
  if (year >= 1800 && year <= 2100) url += '&date_du=' + year + '-01-01&date_au=' + year + '-12-31';
  var key = 'fr26l_' + sha256Hex_(url).slice(0, 24), hit = cacheGetBig_(key), ids, pages;
  if (hit) { ids = hit.ids; pages = hit.pages; }
  else {
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'Accept-Language': 'fr-FR,fr;q=0.9' } });
    if (r.getResponseCode() !== 200) return fail_('UPSTREAM', 'เว็บไซต์ศาล Cour de cassation ตอบสนองช้าชั่วคราว กรุณาลองอีกครั้ง');
    var t = r.getContentText('UTF-8'), re = /\/decision\/([0-9a-f]{24})/g, m; ids = [];
    if (/queue-fair|waiting room|file d'attente/i.test(t) && !/\/decision\/[0-9a-f]{24}/.test(t)) return fail_('UPSTREAM', 'เว็บไซต์ศาลฝรั่งเศสมีผู้ใช้จำนวนมาก (ระบบคิวของศาล) กรุณาลองอีกครั้งในอีกสักครู่');
    while ((m = re.exec(t))) if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
    var pm = /Page\s+\d+\s+sur\s+([\d\s ]+)/i.exec(t); pages = pm ? Number(pm[1].replace(/\D/g, '')) : 0;
    try { cachePutBig_(key, { ids: ids, pages: pages }, 1800); } catch (e) {}
  }
  var got = fr26Fetch_(ids.slice(0, FR26.per));
  var items = ids.slice(0, FR26.per).map(function (id) { return got[id]; }).filter(function (o) { return o && o.ok; }).map(fr26Card_);
  var out = { total: null, pages: pages, imported: Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd'), items: items, page: page, source: url };
  if (q) out.found = pages ? null : items.length;
  if (year) out.year = year;
  return out;
}
function apiFrGet26_(p) {
  var id = String(p.row || p.id || '').trim();
  if (!/^[0-9a-f]{24}$/.test(id)) return fail_('NOT_FOUND', 'ไม่พบคำพิพากษานี้ (รายการเดิมจากแหล่งข้อมูลเก่า) กรุณาเปิดจากรายการใหม่อีกครั้ง');
  var o = fr26Fetch_([id])[id];
  if (!o || !o.ok) return fail_('NOT_FOUND', 'ไม่พบคำพิพากษานี้บนเว็บไซต์ Cour de cassation');
  return o;
}
ROUTES.frList = Object.assign({}, ROUTES.frList || ROUTES.dekaGet || {}, { fn: apiFrList26_, limit: 600 });
ROUTES.frGet = Object.assign({}, ROUTES.frGet || ROUTES.dekaGet || {}, { fn: apiFrGet26_, limit: 600 });
