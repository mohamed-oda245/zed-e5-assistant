/* the assistant panel: caption over the view, conversation on demand, moves in the same act */
(function () {
  'use strict';
  var A = window.ZATour, B = window.ZABrain;
  var KEY = 'za.v1';
  var st = { thread: [], turn: 0, prev: {}, lang: 'ar', phone: null, name: null, leadId: null,
             askPending: false, pending: null, greeted: false, repSaid: false };

  try { var raw = sessionStorage.getItem(KEY); if (raw) st = Object.assign(st, JSON.parse(raw)); } catch (e) {}
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  var el = {};
  function h(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(s) {
    return esc(s).replace(/(\d+(?:\.\d+)?(?:\s*[×x]\s*\d+(?:\.\d+)?)?)/g, '<span class="n">$1</span>');
  }
  function isAr(s) { return /[\u0600-\u06FF]/.test(s); }

  function build() {
    var root = h('div'); root.id = 'za'; root.setAttribute('dir', 'rtl');
    root.innerHTML =
      '<div class="za-sheet" role="region" aria-label="المحادثة">' +
        '<div class="za-sh"><span class="t" data-t>المحادثة</span><a href="office.html" target="_blank" rel="noopener" data-office>سجل المكتب</a></div>' +
        '<div class="za-thread" data-thread></div>' +
        '<div class="za-foot" data-foot>الشقة نفسها من مخطط المطوّر. ترتيب الشقق على الدور تمثيل من عندنا، مش من المطوّر.</div>' +
      '</div>' +
      '<div class="za-dock">' +
        '<button class="za-grip" type="button" aria-label="افتح المحادثة" data-grip><i></i></button>' +
        '<div class="za-quote" data-quote hidden></div>' +
        '<div class="za-live" aria-live="polite" data-live></div>' +
        '<div class="za-chips" data-chips></div>' +
        '<div class="za-phone" data-phone hidden><input inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" aria-label="رقم الموبايل"><button type="button" data-pok>ابعت</button><button type="button" class="x" data-pno>مش دلوقتي</button></div>' +
        '<form data-form><input data-in aria-label="اكتب سؤالك" autocomplete="off" placeholder="اسأل عن الشقة…"><button class="za-send" type="submit" aria-label="ابعت">↑</button></form>' +
        '<div class="za-sr" data-sr></div>' +
      '</div>';
    document.body.appendChild(root);
    document.body.classList.add('za-on');
    el = { root: root, sheet: root.querySelector('.za-sheet'), thread: root.querySelector('[data-thread]'),
           chips: root.querySelector('[data-chips]'), live: root.querySelector('[data-live]'),
           quote: root.querySelector('[data-quote]'), form: root.querySelector('[data-form]'),
           input: root.querySelector('[data-in]'), phone: root.querySelector('[data-phone]'),
           phoneIn: root.querySelector('[data-phone] input'), grip: root.querySelector('[data-grip]'),
           sr: root.querySelector('[data-sr]'), office: root.querySelector('[data-office]') };

    el.grip.addEventListener('click', function () {
      var open = root.classList.toggle('za-open');
      if (open) { var sh = document.getElementById('sheet'); if (sh) { sh.classList.remove('on'); document.body.classList.remove('sheeton'); } }
    });
    el.form.addEventListener('submit', function (e) { e.preventDefault(); var v = el.input.value.trim(); if (v) send(v); });
    root.querySelector('[data-pok]').addEventListener('click', submitPhone);
    root.querySelector('[data-pno]').addEventListener('click', function () { hidePhone(); say(st.lang === 'en' ? 'No problem. Ask me anything else about the flat.' : 'مفيش مشكلة. اسألني في أي حاجة تانية عن الشقة.'); });
    el.phoneIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submitPhone(); } });
    new ResizeObserver(function () {
      document.documentElement.style.setProperty('--za-dock', el.root.querySelector('.za-dock').offsetHeight + 'px');
    }).observe(el.root.querySelector('.za-dock'));
  }

  function setLang(lang) {
    st.lang = lang;
    var en = lang === 'en';
    el.root.classList.toggle('za-en', en);
    el.root.setAttribute('dir', en ? 'ltr' : 'rtl');
    el.input.placeholder = en ? 'Ask about the flat…' : 'اسأل عن الشقة…';
    el.phoneIn.placeholder = '01xxxxxxxxx';
  }

  function paint() {
    el.thread.innerHTML = '';
    st.thread.slice(-40).forEach(function (m) {
      var n = h('div', 'za-m ' + (m.role === 'user' ? 'za-u' : 'za-a'), fmt(m.text));
      el.thread.appendChild(n);
    });
    el.thread.scrollTop = el.thread.scrollHeight;
    var last = st.thread.filter(function (m) { return m.role === 'assistant'; }).pop();
    if (last) el.live.innerHTML = fmt(last.text);
  }

  function push(role, text) {
    st.thread.push({ role: role, text: text, at: Date.now() });
    save(); paint();
  }

  function dots() {
    el.live.innerHTML = '<span class="za-dots"><i></i><i></i><i></i></span>';
  }

  function reveal(text, done) {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { el.live.innerHTML = fmt(text); if (done) done(); return; }
    var i = 0, step = Math.max(1, Math.round(text.length / 55));
    el.live.textContent = '';
    var t = setInterval(function () {
      i += step;
      el.live.textContent = text.slice(0, i);
      if (i >= text.length) { clearInterval(t); el.live.innerHTML = fmt(text); if (done) done(); }
    }, 18);
  }

  function say(text, cb) {
    push('assistant', text);
    el.quote.hidden = true;
    reveal(text, cb);
    el.sr.textContent = text;
  }

  function chips(list) {
    el.chips.innerHTML = '';
    (list || []).forEach(function (c) {
      var b = h('button', 'za-chip', esc(c));
      b.type = 'button';
      b.addEventListener('click', function () { send(c); });
      el.chips.appendChild(b);
    });
  }

  function showPhone() {
    st.askPending = true; save();
    el.phone.hidden = false;
    setTimeout(function () { el.phoneIn.focus(); }, 120);
  }
  function hidePhone() { st.askPending = false; save(); el.phone.hidden = true; el.phoneIn.value = ''; }

  function validPhone(v) {
    var d = String(v).replace(/[^\d+]/g, '').replace(/^\+20/, '0').replace(/^0020/, '0');
    return /^01[0125]\d{8}$/.test(d) ? d : null;
  }

  function submitPhone() {
    var d = validPhone(el.phoneIn.value);
    if (!d) {
      el.phoneIn.focus();
      el.phoneIn.style.borderColor = 'rgba(232,120,120,.8)';
      el.live.innerHTML = fmt(st.lang === 'en' ? 'That number does not look right. Eleven digits, starting 010, 011, 012 or 015.' : 'الرقم شكله مش مظبوط. 11 رقم، يبدأ ب 010 أو 011 أو 012 أو 015.');
      setTimeout(function () { el.phoneIn.style.borderColor = ''; }, 1600);
      return;
    }
    st.phone = d;
    hidePhone();
    touchLead(d);
    say(st.lang === 'en'
      ? 'Saved. The office has your number and the questions I could not answer, and they will call you. Anything else you want to see?'
      : 'تمام، الرقم وصل للمكتب مع الأسئلة اللي مكتبتش أجاوبها، وهو هيكلمك. تحب تشوف حاجة تانية في الشقة؟',
      function () { chips(st.lang === 'en' ? ['Show the master', 'Open the plan'] : ['وريني الماستر', 'افتح المخطط']); });
  }

  /* ---- leads: the office's record, not a log we keep ---- */
  function leads() { try { return JSON.parse(localStorage.getItem('za.leads.v1') || '[]'); } catch (e) { return []; } }
  function saveLeads(l) { try { localStorage.setItem('za.leads.v1', JSON.stringify(l.slice(-50))); } catch (e) {} }

  function touchLead(phone) {
    var l = leads(), rec = null, id = st.leadId;
    if (phone) {
      for (var k = 0; k < l.length; k++) {
        if (l[k].phone === phone && l[k].id !== id && Date.now() - (l[k].at || 0) < 864e5) {
          var cur = l.filter(function (x) { return x.id === id; })[0];
          if (cur && cur.id !== l[k].id) {
            l[k].questions = (l[k].questions || []).concat((cur.questions || []).filter(function (q) {
              return !(l[k].questions || []).some(function (z) { return z.label === q.label && z.text === q.text; });
            }));
            l = l.filter(function (x) { return x.id !== cur.id; });
          }
          st.leadId = l[k].id; id = l[k].id; break;
        }
      }
    }
    for (var i = 0; i < l.length; i++) if (l[i].id === id) rec = l[i];
    if (!rec) {
      rec = { id: 'L' + Date.now().toString(36), at: Date.now(), unit: 'زد ويست · عمارة E5 · بلوك E2-F1 · 3 غرف · ' + (A.unit.total_m2 == null ? 'المساحة تُأكد' : A.unit.total_m2 + ' م²'),
              phone: null, name: null, questions: [], messages: [], lang: st.lang };
      st.leadId = rec.id; l.push(rec); save();
    }
    if (phone) rec.phone = phone;
    rec.updated = Date.now();
    rec.lang = st.lang;
    rec.messages = st.thread.slice(-14).map(function (m) { return { role: m.role, text: m.text }; });
    rec.name = st.name || rec.name;
    saveLeads(l);
    if (phone) {
      try { fetch('/api/lead', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(rec) }).catch(function () {}); } catch (e) {}
    }
  }

  function addQuestion(d) {
    var l = leads(), rec = null;
    touchLead(null);
    l = leads();
    for (var i = 0; i < l.length; i++) if (l[i].id === st.leadId) rec = l[i];
    if (!rec) return;
    if (!rec.questions.some(function (q) { return q.label === d.label && q.text === d.question; })) {
      rec.questions.push({ label: d.label_ar, label_en: d.label_en, text: d.question, at: Date.now() });
      rec.updated = Date.now();
      saveLeads(l);
    }
  }

  /* ---- moves ---- */
  function applyMove(move) {
    if (!move) return Promise.resolve();
    if (move.kind === 'room') return A.openRoom(move.id);
    if (move.kind === 'plan') return A.openUnit().then(function () { return move.id ? A.highlight({ kind: 'room', id: move.id }) : null; });
    if (move.kind === 'building') return A.openBuilding();
    if (move.kind === 'compound') return A.openCompound();
    if (move.kind === 'floor') return A.openFloor(move.floor);
    return Promise.resolve();
  }

  function crossPage(url, route) {
    st.pending = route; save();
    if (window.ZANav) return window.ZANav(url);
    location.href = url;
    return new Promise(function () {});
  }

  /* ---- the turn ---- */
  function send(text, hint) {
    var lang = isAr(text) ? 'ar' : 'en';
    if (lang !== st.lang) setLang(lang);
    chips([]);
    el.quote.hidden = false;
    el.quote.textContent = (lang === 'en' ? 'You: ' : 'أنت: ') + text;
    el.input.value = '';
    push('user', text);
    el.live.innerHTML = '';
    dots();
    var nm = text.match(/(?:اسمي|my name is)\s+([\u0600-\u06FFA-Za-z]{3,})/i);
    if (nm) { st.name = nm[1]; }

    var facts = { unit: A.unit, rooms: A.listRooms(), building: A.getBuilding ? A.getBuilding() : (A.listBuildings() || [])[0] };
    var base = { text: text, turn: st.turn++, prev: st.prev, unit: facts.unit, rooms: facts.rooms,
                 building: facts.building, dataState: A.dataState,
                 state: A.getState ? A.getState() : null, hint: hint || null };
    var route = B.route(base);

    var go = function (r) {
      st.prev = { topic: r.topic, room: r.room }; save();
      var needsRoom = !!(r.move && r.move.kind === 'room' && !document.getElementById('pano'));
      var needsSheet = !!(r.move && r.move.kind === 'plan' && !document.getElementById('sheet'));
      if (needsRoom) { crossPage('room.html?r=' + r.move.id, r); return; }
      if (needsSheet) {
        /* the plan only exists on the room page: land there with the sheet open and
           the asked-about row lit, instead of dropping the buyer into a panorama */
        crossPage('room.html?plan=1&hl=' + (r.move.id || ''), r); return;
      }
      applyMove(r.move).then(function () {
        setTimeout(function () { finishTurn(r); }, r.move ? 260 : 120);
      });
    };

    if (route.topic === 'unknown' && window.ZA_LLM) {
      askModel(text, lang).then(function (hint) {
        go(hint && hint.topic && hint.topic !== 'unknown' ? B.route(Object.assign({}, base, { hint: hint })) : route);
      }).catch(function () { go(route); });
      return;
    }
    go(route);
  }

  function finishTurn(route) {
    say(route.say, function () {
      if (route.chips && route.chips.length) chips(route.chips);
      (route.defers || (route.defer ? [route.defer] : [])).forEach(addQuestion);
      if (route.ask === 'phone' && !st.phone) showPhone();
      if (route.topic === 'price' || route.topic === 'delivery' || route.topic === 'available') { /* question already logged */ }
    });
  }

  function askModel(text, lang) {
    var c = window.ZA_LLM;
    if (!c || !c.on) return Promise.reject(new Error('off'));
    return fetch(c.url || '/api/route', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: text, lang: lang }) })
      .then(function (r) { if (!r.ok) throw new Error('router ' + r.status); return r.json(); });
  }

  /* ---- boot ---- */
  function opening() {
    var onRoom = !!document.getElementById('pano');
    var en = st.lang === 'en';
    if (onRoom) {
      var s = A.getState();
      var r = A.listRooms().filter(function (x) { return x.id === s.room; })[0];
      if (!r) return null;
      var shortName = { '02': 'المعيشة', '03': 'الماستر', '10': 'المطبخ' };
      var other = r.id === '02' ? '03' : '02';
      var o = A.listRooms().filter(function (x) { return x.id === other; })[0];
      var oName = shortName[other] || o.name_ar;
      var rArea = r.area_m2 != null ? r.area_m2 + (en ? ' m²' : ' متر') : null;
      return { say: en ? 'You are in the ' + r.name_en + (rArea ? ', ' + rArea : '') + '. Ask me anything about the flat.'
                       : 'دي ' + r.name_ar + (rArea ? '، ' + rArea : '') + '. اسألني عن أي حاجة في الشقة.',
               chips: en ? ['Size', 'Price', 'Show the ' + o.name_en]
                         : ['المساحة كام؟', 'السعر كام؟', 'وريني ' + oName] };
    }
    var areaTxt = (A.unit.total_m2 == null || A.dataState === 'drift')
      ? (en ? 'area confirmed by the office' : 'المساحة المكتب يأكدها')
      : (en ? A.unit.total_m2 + ' m²' : A.unit.total_m2 + ' متر صافي');
    return { say: en ? 'A three-bedroom flat in E5, ' + areaTxt + '. Ask me what matters to you.'
                     : 'شقة 3 غرف نوم في عمارة E5، ' + areaTxt + '. اسألني اللي يهمك.',
             chips: ['المساحة كام؟', 'السعر كام؟', 'الدور الكام؟', 'الاستلام إمتى؟'] };
  }

  function probeModel() {
    fetch('/api/route', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      .then(function (r) { window.ZA_LLM = { on: r.status !== 503 && r.status !== 404, url: '/api/route' }; })
      .catch(function () { window.ZA_LLM = { on: false }; });
  }

  /* the arrangement line belongs to the moment the walker steps out of a unit into
     the corridor, which is when the floor's arrangement first becomes visible. It is
     said once, never over the first room. */
  function watchCorridor() {
    A.on('roomenter', function (s) {
      if (!s || st.repSaid) return;
      if (s.room === '12' || s.level === 'floor') {
        st.repSaid = true; save();
        say(st.lang === 'en'
          ? "The flats are the developer's printed layouts. Their arrangement on this floor is our representation, not the developer's."
          : 'الشقة نفسها من مخطط المطوّر. ترتيب الشقق على الدور تمثيل من عندنا، مش من المطوّر.');
      }
    });
  }

  function boot() {
    build();
    watchCorridor();
    if (location.protocol === 'http:' || location.protocol === 'https:') probeModel();
    setLang(st.lang);
    if (st.thread.length) paint();
    var wait = Promise.all([A.ready || Promise.resolve(), A.hasIface() ? window.ZEDTour.ready : Promise.resolve()]);
    wait.then(function () { return new Promise(function (r) { setTimeout(r, document.getElementById('pano') ? 700 : 150); }); }).then(function () {
      if (st.pending) {
        var p = st.pending; st.pending = null; save();
        applyMove(p.move).then(function () { setTimeout(function () { finishTurn(p); }, 220); });
        return;
      }
      if (!st.thread.length) {
        var o = opening();
        if (o) { say(o.say); chips(o.chips); }
      }
      if (st.askPending) showPhone();
    });
  }

  /* The page can ask the assistant a question on the buyer's behalf: a tap on a room
     with no interior is still a question, so it gets an answer instead of nothing. */
  window.ZAPanel = {
    ask: function (text, hint) { send(text, hint); },
    askRoom: function (id) {
      var r = A.listRooms().filter(function (x) { return x.id === id; })[0];
      if (!r) return false;
      send(st.lang === 'en' ? r.name_en : r.name_ar, { topic: 'room', room: id });
      return true;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
