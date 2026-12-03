<script>
/* v27: ผู้ที่ยังไม่เข้าสู่ระบบก็เห็นข้อมูลตรงกับ Google ชีท — ping ทุก 5 วินาทีส่งเลขรุ่นข้อมูล (cv) เมื่อเปลี่ยน โหลดรายการกฎหมายใหม่ */
(function () {
  var base = api, busy = false;
  api = function (action, payload, opt) {
    return base(action, payload, opt).then(function (r) {
      try {
        if (action === 'ping' && !S.token && r && r.cv && S.catVer && r.cv !== S.catVer && !busy) {
          busy = true;
          loadCatalog(true).then(function () { busy = false; }, function () { busy = false; });
        }
      } catch (e) {}
      return r;
    });
  };
})();
</script>
