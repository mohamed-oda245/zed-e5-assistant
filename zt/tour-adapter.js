/* ZED Tour view contract v1.0 + floor plate slot contract v1.0, assistant side.
   If the spatial layer ships window.ZEDTour, navigation goes through it.
   The fact side (types, rooms, blocks) is served here either way, so the words and
   the drawing read the same table. */
(function () {
  'use strict';

  /* One data file, zt/unit.json, is the single source: it can be regenerated from the
     plan manifest without touching this file. The copy below is the fallback for a
     page opened from disk, where fetch cannot read it. */
  var DATA = null, TYPES = {}, BUILDING = null, CURRENT = { type: '3bs', block: 'E2-F1', storey: null };
  /* the one switch that decides whether any area figure may be printed. unit.json owns it. */
  var AREAS = { status: 'pending' };

  function fallbackData() {
    function R(id, ar, en, view) {
      return { id: id, name_ar: ar, name_en: en, area_m2: null, has_view: !!view };
    }
    return {
      version: 2,
      building: { id: 'e5', label_ar: 'عمارة E5', label_en: 'Building E5', blockCount: 6, blocksComplete: false,
        blocks: [{ id: 'E2-F1', label_ar: 'بلوك E2-F1', label_en: 'Block E2-F1' }],
        storeyLabel_ar: 'الدور النموذجي', storeyLabel_en: 'typical floor', floors: null,
        arrangementNote_ar: 'الشقة نفسها من مخطط المطوّر. ترتيب الشقق على الدور تمثيل من عندنا، مش من المطوّر.',
        arrangementNote_en: "The flats are the developer's printed layouts. Their arrangement on this floor is our representation, not the developer's.",
        numberingNote_ar: 'أرقام البلوكات على الرسمة مختلفة عن أرقام الكولور كي في البروشور، وبنعرض الاتنين زي ما هما مكتوبين.',
        numberingNote_en: 'The block numbers on the plan and the colour-key numbers in the brochure are two different numbering systems; both are shown as printed.' },
      current: { type: '3bs', block: 'E2-F1' },
      types: [
        { id: '3bs', name_ar: '3 غرف نوم', name_en: '3 bed', total_m2: null, gross_m2: null,
          has_interiors: true, modelled: true, measured: true, rooms: [
          R('01', 'مدخل', 'entrance hall', false),
          R('02', 'معيشة وسفرة', 'living and dining', true),
          R('03', 'غرفة نوم رئيسية', 'master bedroom', true),
          R('04', 'غرفة ملابس رئيسية', 'master wardrobe', false),
          R('05', 'حمام رئيسي', 'master bathroom', false),
          R('06', 'غرفة نوم 2', 'bedroom 2', false),
          R('07', 'غرفة نوم 3', 'bedroom 3', false),
          R('08', 'حمام 2', 'bathroom 2', false),
          R('09', 'حمام ضيوف', 'guest toilet', false),
          R('10', 'مطبخ', 'kitchen', true),
          R('11', 'تراس', 'terrace', false),
          R('12', 'ممر', 'corridor', false) ] },
        { id: '3be', name_ar: '3 غرف نوم إكزكيوتيف', name_en: '3 bed executive', total_m2: null,
          has_interiors: false, modelled: false, measured: false, roomsKnown: false, rooms: [] }
      ]
    };
  }

  /* The rows may only print a per-room figure when all twelve exist and their sum is
     the stated total. A set that does not add up is a set that would contradict the
     total on the same sheet, so it prints nothing at all. */
  function sumOfRooms() {
    var t = TYPES[CURRENT.type] || {}, rooms = t.rooms || [], s = 0;
    for (var i = 0; i < rooms.length; i++) {
      if (rooms[i].area_m2 == null) return null;
      s += rooms[i].area_m2;
    }
    return rooms.length ? Math.round(s * 100) / 100 : null;
  }
  function printable() {
    var t = TYPES[CURRENT.type] || {};
    if (AREAS.status !== 'final' || t.total_m2 == null) return false;
    var s = sumOfRooms();
    return s != null && Math.abs(s - t.total_m2) <= 0.02;
  }

  function applyData(d) {
    DATA = d;
    AREAS.status = d.areas_status || 'pending';
    TYPES = {};
    (d.types || []).forEach(function (t) { TYPES[t.id] = t; });
    BUILDING = d.building;
    CURRENT = d.current || CURRENT;
  }
  applyData(fallbackData());

  var ERRORS = { no_view: 'no_view', unknown_room: 'unknown_room', unknown_slot: 'unknown_slot',
                 no_interior: 'no_interior', not_modelled: 'not_modelled', entry_unknown: 'entry_unknown' };

  var api = {
    version: '1.1', ready: null, source: 'fallback', ERRORS: ERRORS,
    areas: AREAS,
    unit: { id: 'e5-3bs', type: '3bs', block: 'E2-F1', total_m2: null, gross_m2: null,
            ceiling_m: null, envelope_m: null, source: 'مخطط المطوّر + جدول البروشور صفحة 39' },
    dataState: 'ok', drift: null
  };

  /* the brochure's per-room printed pairs are not shown or spoken: six of the twelve
     are geometrically impossible against the room's own walls. Measured area only. */
  function view(r) {
    return { id: r.id, name_ar: r.name_ar, name_en: r.name_en,
             area_m2: printable() ? r.area_m2 : null, has_view: r.has_view };
  }

  api.listUnitTypes = function () {
    return Object.keys(TYPES).map(function (k) {
      var t = TYPES[k];
      return { id: t.id, name_ar: t.name_ar, name_en: t.name_en, total_m2: t.total_m2,
               roomCount: t.rooms.length, hasInteriors: t.has_interiors, modelled: t.modelled };
    });
  };
  api.getType = function (id) { return TYPES[id || CURRENT.type] || null; };
  api.listRooms = function (typeId) {
    var t = TYPES[typeId || CURRENT.type];
    return t ? t.rooms.map(view) : [];
  };
  api.listBuildings = function () { return [BUILDING]; };
  api.getBuilding = function () { return BUILDING; };
  api.listBlocks = function () { return BUILDING.blocks; };
  /* no slot is known to this build; the plate lane publishes them and until then
     the assistant names no slot at all */
  api.listSlots = function () { return []; };
  api.slotsKnown = false;
  api.getState = function () {
    if (window.ZEDTour && window.ZEDTour.getState) return window.ZEDTour.getState();
    return { level: isRoomPage() ? 'room' : 'building', building: 'e5', block: CURRENT.block,
             floor: CURRENT.storey, unit: 'e5-3bs', room: currentRoom() };
  };
  api.currentType = function () { return CURRENT.type; };

  function isRoomPage() { return !!(window.__viewer && document.getElementById('pano')); }
  function currentRoom() {
    if (!isRoomPage()) return null;
    var q = new URLSearchParams(location.search);
    return window.__viewer.ROOMS[q.get('r')] ? q.get('r') : '02';
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hasIface() { return !!(window.ZEDTour && window.ZEDTour.openRoom); }
  api.hasIface = hasIface;

  api.openRoom = function (id, typeId) {
    var t = TYPES[typeId || CURRENT.type];
    var r = t && t.rooms.filter(function (x) { return x.id === id; })[0];
    if (!r) return Promise.resolve({ ok: false, code: ERRORS.unknown_room });
    if (!t.has_interiors || !r.has_view) return Promise.resolve({ ok: false, code: ERRORS.no_view });
    if (hasIface()) return Promise.resolve(window.ZEDTour.openRoom(id)).then(function () { return { ok: true }; });
    if (isRoomPage()) {
      if (!window.__viewer.ROOMS[id]) return Promise.resolve({ ok: false, code: ERRORS.no_view });
      closePlan();
      try { window.__viewer.go(id); } catch (e) {}
      return wait(950).then(function () { emit('roomenter', { level: 'room', room: id }); return { ok: true }; });
    }
    return navigate('room.html?r=' + id);
  };

  api.openType = function (typeId) {
    var t = TYPES[typeId];
    if (!t || !t.modelled) return Promise.resolve({ ok: false, code: ERRORS.not_modelled });
    CURRENT.type = typeId;
    return Promise.resolve({ ok: true });
  };

  api.openUnit = function () {
    if (hasIface()) return Promise.resolve(window.ZEDTour.openUnit('e5-3bs'));
    if (isRoomPage()) { openPlan(); return wait(420).then(function () { return { ok: true }; }); }
    return navigate('room.html?r=02&plan=1');
  };

  api.openFloor = function (f) {
    if (hasIface()) return Promise.resolve(window.ZEDTour.openFloor(f));
    return Promise.resolve({ ok: false, code: 'no_floor_data' });
  };
  api.openBlock = function (id) {
    if (hasIface() && window.ZEDTour.openBuilding) return Promise.resolve(window.ZEDTour.openBuilding('e5'));
    if (isRoomPage()) return navigate('index.html');
    return Promise.resolve({ ok: true });
  };
  api.openBuilding = function () { return api.openBlock(CURRENT.block); };
  api.openCompound = function () {
    if (hasIface()) return Promise.resolve(window.ZEDTour.openCompound());
    if (isRoomPage()) return navigate('index.html');
    return Promise.resolve({ ok: true });
  };
  api.back = function () {
    if (hasIface()) return Promise.resolve(window.ZEDTour.back());
    if (isRoomPage()) return navigate('index.html');
    return Promise.resolve({ ok: true });
  };

  api.highlight = function (t) {
    if (hasIface()) return Promise.resolve(window.ZEDTour.highlight(t));
    if (!t || t.kind !== 'room') return Promise.resolve({ ok: false });
    openPlan();
    var row = document.querySelector('.r[data-room="' + t.id + '"]');
    if (row) {
      row.classList.add('za-lit');
      row.scrollIntoView({ block: 'center' });
      setTimeout(function () { row.classList.remove('za-lit'); }, 4000);
    }
    return wait(380).then(function () { return { ok: !!row }; });
  };
  api.clearHighlight = function () {
    if (hasIface()) return window.ZEDTour.clearHighlight();
    Array.prototype.forEach.call(document.querySelectorAll('.za-lit'), function (e) { e.classList.remove('za-lit'); });
  };
  api.lookAt = function (t) {
    if (hasIface()) return Promise.resolve(window.ZEDTour.lookAt(t));
    return Promise.resolve({ ok: false });
  };

  var handlers = {};
  function emit(ev, s) { (handlers[ev] || []).forEach(function (f) { try { f(s); } catch (e) {} }); }
  api.on = function (ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); if (window.ZEDTour && window.ZEDTour.on) window.ZEDTour.on(ev, fn); };
  api.off = function (ev, fn) { handlers[ev] = (handlers[ev] || []).filter(function (f) { return f !== fn; }); if (window.ZEDTour && window.ZEDTour.off) window.ZEDTour.off(ev, fn); };

  function closePlan() {
    var sheet = document.getElementById('sheet');
    if (sheet) { sheet.classList.remove('on'); document.body.classList.remove('sheeton'); }
  }
  api.closePlan = closePlan;

  function openPlan() {
    var sheet = document.getElementById('sheet'), pill = document.getElementById('pill');
    if (sheet && !sheet.classList.contains('on')) {
      if (pill) pill.click(); else { sheet.classList.add('on'); document.body.classList.add('sheeton'); }
    }
  }

  function navigate(url) {
    if (window.ZANav) return window.ZANav(url);
    location.href = url;
    return new Promise(function () {});
  }

  /* ASSUMPTION: rectangular envelope. Both types are stepped on the plan and the
     outline polygon is coming; when it lands, this is the place that changes. */
  api.rectangularEnvelope = true;

  /* the single source: zt/unit.json, regenerated from the manifest. Fetch fails on
     file:// and the fallback copy above stands in. */
  api.loadData = function () {
    if (!/^https?:/.test(location.protocol) || typeof fetch !== 'function') return Promise.resolve(api.dataState);
    return fetch('zt/unit.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.types && d.types.length) { applyData(d); syncUnit(); }
        return checkDrift();
      })
      .catch(function () { return api.dataState; });
  };

  function syncUnit() {
    var t = TYPES[CURRENT.type] || {};
    api.unit = { id: 'e5-' + CURRENT.type, type: CURRENT.type, block: CURRENT.block,
      total_m2: t.total_m2 == null ? null : t.total_m2, gross_m2: t.gross_m2 == null ? null : t.gross_m2,
      ceiling_m: null, envelope_m: null, source: 'مخطط المطوّر + جدول البروشور صفحة 39' };
  }

  /* If the tour publishes its own rooms, the assistant must not quote an area that
     disagrees with the room the buyer is standing in. A mismatch is loud, not quiet. */
  function checkDrift() {
    api.drift = null;
    if (!(window.ZEDTour && typeof window.ZEDTour.listRooms === 'function')) { api.dataState = 'ok'; return api.dataState; }
    var mine = ((TYPES[CURRENT.type] || {}).rooms || []).map(view),
        theirs = window.ZEDTour.listRooms(api.unit.id) || [], bad = [];
    if (theirs.length !== mine.length) bad.push({ kind: 'count', mine: mine.length, theirs: theirs.length });
    theirs.forEach(function (t) {
      var m = mine.filter(function (x) { return x.id === t.id; })[0];
      if (!m) { bad.push({ kind: 'missing', room: t.id }); return; }
      if (t.area_m2 != null && m.area_m2 != null && Math.abs(t.area_m2 - m.area_m2) > 0.05) {
        bad.push({ kind: 'area', room: t.id, mine: m.area_m2, theirs: t.area_m2 });
      }
    });
    api.dataState = bad.length ? 'drift' : 'ok';
    api.drift = bad.length ? bad : null;
    return api.dataState;
  }
  api.checkDrift = checkDrift;


  /* ---- the one place an area figure becomes words -------------------------
     Nothing else in the build prints a square metre. unit.json carries the number
     and the areas_status switch; while the status is not 'final', every caller gets
     a sentence with no figure in it, so a half-confirmed area cannot reach a page. */
  function num(v) { return String(v).replace(/\.0$/, ''); }
  /* the sheet is a measured table, so its cells keep the read's two decimals */
  function m2f(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  api.areasOpen = function () { return AREAS.status !== 'final'; };
  api.roomAreasPrintable = printable;
  api.roomAreaSum = sumOfRooms;
  api.roomArea = function (id, lang) {
    var en = lang === 'en';
    var r = api.listRooms().filter(function (x) { return x.id === id; })[0];
    if (!r || r.area_m2 == null) return '';
    return en ? m2f(r.area_m2) + ' m²' : m2f(r.area_m2) + ' م²';
  };
  api.totalLine = function (lang) {
    var t = TYPES[CURRENT.type] || {};
    if (api.areasOpen() || t.total_m2 == null) return '';
    return lang === 'en' ? m2f(t.total_m2) + ' m² net' : m2f(t.total_m2) + ' م² صافي الغرف';
  };
  api.areasNote = function (lang) {
    return lang === 'en'
      ? 'Areas are being checked against the published developer\'s plan, so no figure is shown until it is confirmed.'
      : 'المساحات بتتظبط على مخطط المطوّر المنشور دلوقتي، ومش بنعرض رقم قبل ما يتأكد.';
  };
  api.footnote = function (lang) {
    var en = lang === 'en', t = TYPES[CURRENT.type] || {};
    var open = api.areasOpen() || t.total_m2 == null;
    if (en) {
      var s = open ? api.areasNote('en')
                   : 'Room areas measured from the published developer\'s plan to the inner faces of the partitions, walls and finishes excluded, terrace included: ' + num(t.total_m2) + ' m² net.';
      if (!open && t.gross_m2 != null) s += ' The unit is stated at ' + num(t.gross_m2) + ' m²; the difference is walls.';
      s += ' The flat is stepped, so net room area and any stated area will not reconcile by arithmetic.';
      return s + ' Interior views are a representation.';
    }
    var a = open ? api.areasNote('ar')
                 : 'المساحات مقاسة من مخطط المطوّر المنشور على الوش الداخلي للقواطيع، من غير الحوائط والتشطيبات، والتراس محسوب ضمنها: صافي مساحة الغرف ' + num(t.total_m2) + ' م².';
    if (!open && t.gross_m2 != null) a += ' مساحة الوحدة المعلنة ' + num(t.gross_m2) + ' م²، والفرق بينهم حوائط.';
    a += ' الشقة غير مستطيلة، فمساحة الغرف الصافية وأي مساحة معلنة ما بيتساووش بالحساب.';
    return a + ' المشاهد الداخلية تمثيل للوحدة وليست صورًا للمطوّر.';
  };

  window.ZATour = api;
  api.ready = api.loadData();
})();
