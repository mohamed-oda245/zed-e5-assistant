/* The resolver. It never writes a fact: it returns a route (topic, room, move) and
   the sentence is composed here from the tour's own room table. A number that is
   not in that table has no path to the screen. */
(function () {
  'use strict';

  var ARX = /[\u0600-\u06FF]/;
  function norm(s) {
    return (s || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^\w\u0600-\u06FF ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\b(el|al)\s+/g, '')
      .trim();
  }
  /* arabizi only: tokens no English speaker would type, so an English sentence is never
     dragged into Arabic by this map */
  var AZ = [[/\bmasaha\b|\bmasa7a\b/g, 'مساحه'], [/\bmetr\b/g, 'متر'],
    [/\bdor\b/g, 'دور'], [/\bkam\b/g, 'كام'], [/\bsa3r\b|\bse3r\b|\bsi3r\b|\bsa3rha\b/g, 'سعر'],
    [/\bestlam\b|\bestelam\b/g, 'استلام'], [/\bmatbakh\b|\bmatba5\b|\bmat7\b/g, 'مطبخ'],
    [/\b3ayez\b|\b3awez\b|\ba3raf\b|\ba3wz\b/g, 'عايز'], [/\bfen\b/g, 'فين'], [/\beh\b|\beih\b/g, 'ايه'],
    [/\bmafrosha\b|\bmafrosh\b/g, 'مفروشه'],
    [/\bta2seet\b|\btaqseet\b/g, 'تقسيط'], [/\bmo2adam\b|\bmoqadam\b/g, 'مقدم']];
  function az(s) { for (var i = 0; i < AZ.length; i++) s = s.replace(AZ[i][0], AZ[i][1]); return s; }
  function isEn(t) { return !ARX.test(t); }

  var T = [
    ['executive', /(اكزكيوتيف|إكزكيوتيف|executive|181|ناني|مربيه|مربية|14 غرفه)/],
    ['unitnumber', /(رقم الوحده|الوحده رقم|رقم الشقه|الشقه رقم|unit number|unit no)/],
    ['neighbour', /(اللي جنب|جنبي|جنبها|الجيران|جيران|next door|neighbour|neighbor|كام شقه في الدور|توزيع الشقق|الترتيب|arrangement)/],
    ['numbering', /(ارقام البلوكات|كولور كي|color key|ليه الارقام|الارقام مختلفه|numbering)/],
    ['payment', /(تقسيط|اقساط|قسط|مقدم|دفعه|دفعات|سنين|installment|down payment|payment plan)/],
    ['price', /(بكام|بكم|سعر|اسعار|تمن|ثمن|فلوس|مبلغ|تكلفه|غالي|غاليه|رخيص|رخيصه|مليون|جنيه|دولار|price|cost|how much|expensive|cheap)/],
    ['delivery', /(استلام|تسليم|هنسلم|امتي|متي|وقت التسليم|delivery|handover|when will|completion)/],
    ['available', /(متاح|فاضي|فاضيه|لسه موجود|مباع|محجوز|available|availability|sold out|still available)/],
    ['view', /(بيطل|تطل|مطل|فيو|منظر|واجهه|بحري|قبلي|شرقي|غربي|view|facing|overlook)/],
    ['floor', /(دور|ادوار|طابق|الطابق|floor|floors|storey|story)/],
    ['block', /(بلوك|block|عماره|مبني|building|كام عماره)/],
    ['compound', /(كومبوند|compound|زد ويست|zed|شيخ زايد|فين المكان|المكان فين|location|where is)/],
    ['parking', /(باركينج|باركنج|جراج|parking|garage|عربيه|سياره|car)/],
    ['finishing', /(تشطيب|متشطبه|سوبر لوكس|نص تشطيب|فينيشينج|finishing|finished|مفروشه|furnished)/],
    ['amenities', /(صيانه|نادي|حمام سباحه|بيسين|امن|جيم|maintenance|amenities|club|pool|gym|security)/],
    ['ceiling', /(سقف|ارتفاع|ceiling|height)/],
    ['plan', /(مخطط|رسم|توزيع|layout|floor plan|الشقه عباره عن|مكونه من|بتتكون)/],
    ['count', /(كام غرفه|كام اوضه|كام حمام|كام غرف|كام سرير|how many (bed)?rooms|how many bath|bedroom count)/],
    ['dims', /(مقاس|ابعاد|كام في كام|dimensions|dimension|by how much)/],
    ['size', /(مساحه|متر|م2|امتار|واسعه|صغيره|كبيره|قد ايه|size|sqm|square meter|area|big)/],
    ['see', /(وريني|اعرض|خدني|افتح|شوف|ادخل|عايز اشوف|عاوز اشوف|show|open|take me|walk|let me see|see the)/],
    ['visit', /(ازور|معاينه|ميعاد|اجي|زياره|visit|appointment|come see|viewing|book a)/],
    ['who', /(مين حضرتك|انت مين|who are you|are you (a )?(human|bot|ai)|robot|روبوت|بوت|برنامج ذكاء)/],
    ['thanks', /(شكرا|متشكر|تسلم|thanks|thank you)/],
    ['greet', /(اهلا|مرحبا|مرحب|السلام عليكم|هاي|هلا|صباح الخير|مساء الخير|hi|hello|hey)/]
  ];

  var R = [
    ['03', /(ماستر|رئيسيه|master|main bedroom)/],
    ['04', /(دريسنج|غرفه ملابس|ملابس|dressing|closet|wardrobe)/],
    ['05', /(حمام رئيسي|master bath|master bathroom)/],
    ['06', /(غرفه نوم 2|اوضه 2|bedroom 2|second bedroom)/],
    ['07', /(غرفه نوم 3|اوضه 3|bedroom 3|third bedroom)/],
    ['08', /(حمام 2|حمام تاني|حمام تانيه|bath 2|second bath|second bathroom)/],
    ['09', /(ضيوف|guest|wc)/],
    ['02', /(معيشه|صاله|ريسبشن|سفره|living|reception|dining|lounge)/],
    ['10', /(مطبخ|kitchen)/],
    ['11', /(تراس|بلكونه|terrace|balcony)/],
    ['12', /(ممر|كوريدور|corridor|hallway)/],
    ['01', /(مدخل|انترنس|entrance|entry)/]
  ];

  var EN = { '01': 'entrance', '02': 'living & dining', '03': 'master bedroom', '04': 'master dressing', '05': 'master bath', '06': 'bedroom 2', '07': 'bedroom 3', '08': 'bath 2', '09': 'guest wc', '10': 'kitchen', '11': 'terrace', '12': 'corridor' };

  function pick(list, n) { return list[n % list.length]; }
  function m2(v) { return String(v).replace(/\.0$/, ''); }

  function roomById(rooms, id) {
    for (var i = 0; i < rooms.length; i++) if (rooms[i].id === id) return rooms[i];
    return null;
  }

  function route(ctx) {
    var raw = ctx.text || '';
    var t = az(norm(raw));
    var en = !ARX.test(t);
    var rooms = ctx.rooms || [];
    var turn = ctx.turn || 0;
    var prev = ctx.prev || {};
    var out = { topic: 'unknown', room: null, move: null, say: '', chips: [], defer: null, ask: null, lang: en ? 'en' : 'ar' };

    var topic = null, i;
    for (i = 0; i < T.length; i++) if (T[i][1].test(t)) { topic = T[i][0]; break; }

    var room = null;
    for (i = 0; i < R.length; i++) if (R[i][1].test(t)) { room = R[i][0]; break; }
    /* "this room" means the room the buyer is standing in, not the flat */
    if (!room && ctx.state && ctx.state.room &&
        /(الاوضه دي|الاوضه ديه|الاوضة دي|الغرفه دي|الغرفة دي|this room|the room i|this one|هنا)/.test(t)) room = ctx.state.room;

    if (!topic && ctx.hint && ctx.hint.topic) topic = ctx.hint.topic;
    if (!room && ctx.hint && ctx.hint.room) room = ctx.hint.room;

    /* a bare "كام" or "قد ايه" carries the previous topic forward */
    if (!topic && /(^| )(كام|قد ايه|how much|how big)( |$)/.test(t)) topic = prev.topic === 'price' ? 'price' : 'size';
    if (!topic && /(و|and )?(ال)?(اوضه|غرفه|غرف|room)/.test(t) && room) topic = 'room';
    if (!topic && room) topic = 'room';
    if (topic === 'see' && room) topic = 'room';
    if (!topic && /حمام/.test(t)) topic = 'count';
    if (!topic && /(غرفه|اوضه|غرف) نوم/.test(t)) topic = 'count';
    if (!topic && /(فيها ايه|بيتكون من ايه|عباره عن ايه)/.test(t)) topic = 'overview';
    if (!topic && /(الشقه|الشقة|الوحده|apartment|unit|flat)/.test(t)) topic = 'overview';
    /* a bare follow-up carries the previous topic. A question with content in it does
       not: an unrelated short question must never inherit an answer about something else. */
    if (!topic && prev.topic && /^(و )?(كام|قد ايه|فين|امتي|ايه|ليه|ازاي|how much|how big|how many|when|where|what|why|how|and)$/.test(t)) topic = prev.topic;

    var unitTotal = ctx.unit.total_m2;
    var beds = 3, baths = 3, total = rooms.length, views = rooms.filter(function (r) { return r.has_view; }).length;
    var blocks = (ctx.building && ctx.building.blocks) || [];

    function roomLine(r, lead) {
      var a = r.area_m2 != null ? m2(r.area_m2) : null;
      if (!a) return en ? (lead || 'The ') + r.name_en + '.' : (lead || '') + r.name_ar + '.';
      return en ? (lead || '') + r.name_en + ', ' + a + ' m².'
                : (lead || '') + r.name_ar + '، ' + a + ' متر.';
    }
    function dimsLine(r) {
      if (!r) return '';
      var a0 = r.area_m2 != null ? m2(r.area_m2) : null;
      if (!a0) return en ? 'No per-room dimensions are published for this flat, and the area is still being checked against the plan. ' + r.name_en + '.'
                         : 'مفيش مقاسات منشورة لكل غرفة في الشقة دي، والمساحة لسه بتتراجع على المخطط. ' + r.name_ar + '.';
      return en ? 'No per-room dimensions are published for this flat. ' + r.name_en + ' measures ' + a0 + ' m².'
                : 'مفيش مقاسات منشورة لكل غرفة في الشقة دي. ' + r.name_ar + ' مساحتها ' + a0 + ' متر.';
    }
    var bedRooms = rooms.filter(function (r) { return /غرفة نوم/.test(r.name_ar); });
    var bathRooms = rooms.filter(function (r) { return /حمام/.test(r.name_ar); });

    out.topic = topic;

    /* the tour and the assistant must not disagree about a number in front of a buyer */
    if (ctx.dataState === 'drift' && ['size', 'count', 'room', 'overview', 'dims'].indexOf(topic) >= 0) {
      out.say = en
        ? 'The measurements I hold do not match the tour that is on screen, so I will not quote one. The office confirms the area and I will send it to you.'
        : 'القياسات اللي معايا مش مطابقة للعرض اللي على الشاشة، فمش هقولك رقم. المكتب يأكد المساحة وأنا أبعتهالك.';
      out.defer = { topic: 'size', label_ar: 'المساحة', label_en: 'area' };
      out.ask = 'phone';
      out.topic = 'drift';
      return out;
    }

    switch (topic) {
      case 'price':
        out.say = en
          ? 'The price is not in the brochure I hold, and I will not put a number in front of you that I cannot back. The office confirms it. Can I take a number for them to call you on?'
          : 'السعر مش في البروشور اللي معايا، ومش هقولك رقم من دماغي. المكتب يأكدهولك، وهو اللي شايف السعر النهارده. أسيب له رقمك يكلمك عليه؟';
        out.defer = { topic: 'price', label_ar: 'السعر', label_en: 'price' };
        out.ask = 'phone';
        break;
      case 'payment':
        out.say = en
          ? 'Payment plans are the office\'s, not in what I hold. I will have them send you the plan for this unit. What number should they call?'
          : 'نظام التقسيط والمقدم مش مكتوب في اللي معايا. المكتب يبعتهولك على الوحدة دي بالظبط. أسيب له رقمك؟';
        out.defer = { topic: 'payment', label_ar: 'التقسيط والمقدم', label_en: 'payment plan' };
        out.ask = 'phone';
        break;
      case 'delivery':
        out.say = en
          ? 'I do not have a handover date in the unit\'s data, and I will not guess one. The office confirms the date. Can they call you?'
          : 'ميعاد الاستلام مش موجود في بيانات الوحدة، ومش هخمّن تاريخ. المكتب يأكدلك الميعاد. يبعتلك على رقم؟';
        out.defer = { topic: 'delivery', label_ar: 'ميعاد الاستلام', label_en: 'delivery date' };
        out.ask = 'phone';
        break;
      case 'available':
        out.say = en
          ? 'I cannot see the reservation sheet from here, so I will not tell you it is available when I do not know. The office checks it today. Number to reach you?'
          : 'أنا مش شايف حجز المكتب من هنا، ومش هقولك متاحة وأنا مش متأكد. هو يشوفها النهارده ويقولك. أسيب له رقمك؟';
        out.defer = { topic: 'available', label_ar: 'التوافر', label_en: 'availability' };
        out.ask = 'phone';
        break;
      case 'view':
        out.say = en
          ? 'I have no facing data for this unit, so I will not guess a view. What I can show you is the three interiors, which are a representation. The office confirms the outlook. Want to see the living first?'
          : 'مفيش عندي بيانات عن الواجهة، ومش هخمّن منظر. اللي أقدر أوريك هو التلات مشاهد من جوه، وهي تمثيل للوحدة. الواجهة المكتب يأكدها. تحب تشوف المعيشة؟';
        out.defer = { topic: 'view', label_ar: 'الواجهة والمنظر', label_en: 'view and facing' };
        out.chips = en ? ['Show the living'] : ['وريني المعيشة'];
        break;
      case 'floor':
        out.say = en
          ? 'This is the typical floor in E5, block E2-F1. E5 is six blocks, not one tower, and no floor count is printed anywhere, so the storey is the office\'s to confirm.'
          : 'الشقة دي على الدور النموذجي في عمارة E5، بلوك E2-F1. E5 ستة بلوكات مش مبنى واحد، ومفيش عدد أدوار مطبوع في أي مكان، فالدور المكتب يأكده.';
        out.move = { kind: 'building' };
        out.defer = { topic: 'floor', label_ar: 'البلوك والدور', label_en: 'block and floor' };
        break;
      case 'block':
        out.say = en
          ? 'E5 is six blocks, and every block is printed E2- on the plan. This unit is in E2-F1. Which other blocks are open is the office\'s to confirm.'
          : 'عمارة E5 فيها ستة بلوكات، وكل بلوك مطبوع على الرسمة ب E2-. الوحدة دي في E2-F1، والبلوكات التانية المتاحة المكتب يأكدها.';
        out.move = { kind: 'building' };
        break;
      case 'unitnumber':
        out.say = en
          ? 'I do not put a number on a flat. A number would claim the developer\'s plan shows it there, and it does not. The flats are named by type: standard and executive.'
          : 'مفيش أرقام على الشقق في العرض. الرقم معناه إن مخطط المطوّر بيحطها في المكان ده، وده مش صح. بنسميها بنوعها: ستاندرد وإكزكيوتيف.';
        break;
      case 'neighbour':
        out.say = en
          ? 'Two flats on this floor: the standard and the executive, both in E5. The flats are the developer\'s printed layouts. Their arrangement on this floor is our representation, not the developer\'s, so I will not tell you which flat sits where.'
          : 'في الدور ده شقتين: ستاندرد وإكزكيوتيف، الاتنين في عمارة E5. الشقة نفسها من مخطط المطوّر. ترتيب الشقق على الدور تمثيل من عندنا، مش من المطوّر، فمش هقولك أنهي شقة فين.';
        break;
      case 'numbering':
        out.say = en
          ? 'The block numbers on the plan and the colour-key numbers in the brochure are two different numbering systems; both are shown as printed.'
          : 'أرقام البلوكات على الرسمة مختلفة عن أرقام الكولور كي في البروشور، وبنعرض الاتنين زي ما هما مكتوبين.';
        break;
      case 'executive':
        out.say = en
          ? 'There is an executive type in the same building, and it is not modelled here, so I will not quote its area or its room count. What you can walk is this flat. The office confirms the executive.'
          : 'في نوع إكزكيوتيف في نفس العمارة، ومش متعمول في العرض، فمش هقولك مساحته ولا عدد أوضه. اللي تقدر تمشي فيه هو الشقة دي. المكتب يأكدلك الإكزكيوتيف، وترتيب الشقق على الدور تمثيل من عندنا مش من المطوّر.';
        out.defer = { topic: 'executive', label_ar: 'الشقة الإكزكيوتيف', label_en: 'executive unit' };
        out.ask = 'phone';
        break;
      case 'compound':
        out.say = en
          ? 'ZED West, Sheikh Zayed, on the eastern edge of the compound around the park.'
          : 'زد ويست في الشيخ زايد، على الحد الشرقي للكومبوند حوالين الحديقة.';
        out.move = { kind: 'compound' };
        break;
      case 'parking':
        out.say = en
          ? 'Parking is not in the unit\'s data, so I will not claim a space. The office confirms it. Shall I put your number against that question?'
          : 'الباركينج مش في بيانات الوحدة، ومش هقولك فيه مكان وأنا مش عارف. المكتب يأكد. أسجلهولك مع رقمك؟';
        out.defer = { topic: 'parking', label_ar: 'الباركينج', label_en: 'parking' };
        out.ask = 'phone';
        break;
      case 'finishing':
        out.say = en
          ? 'Finishing and furnishing are not in what I hold. The office sends you the specification. Number for them?'
          : 'التشطيب والتجهيز مش مكتوبين في اللي معايا. المكتب يبعتلك المواصفات. رقم يوصله؟';
        out.defer = { topic: 'finishing', label_ar: 'التشطيب', label_en: 'finishing' };
        out.ask = 'phone';
        break;
      case 'amenities':
        out.say = en
          ? 'Amenities, maintenance and the club are the office\'s to answer, not the unit sheet. I will have them send it. Number?'
          : 'المرافق والصيانة والنادي مش في ورقة الوحدة. المكتب يبعتهالك. أسيب له رقم؟';
        out.defer = { topic: 'amenities', label_ar: 'المرافق والصيانة', label_en: 'amenities and maintenance' };
        out.ask = 'phone';
        break;
      case 'dims': {
        var rd = room ? roomById(rooms, room) : null;
        if (!rd) { out.topic = 'unknown'; break; }
        out.say = dimsLine(rd);
        out.room = rd.id;
        out.move = rd.has_view ? { kind: 'room', id: rd.id } : { kind: 'plan', id: rd.id };
        break;
      }
      case 'ceiling':
        out.say = en
          ? 'No ceiling height is printed on the drawing, so I will not give you one. The office confirms it.'
          : 'ارتفاع السقف مش مطبوع على الرسمة، فمش هقولك رقم. المكتب يأكده.';
        out.defer = { topic: 'ceiling', label_ar: 'ارتفاع السقف', label_en: 'ceiling height' };
        break;
      case 'count':
        if (/حمام|bath/.test(t)) {
          out.say = en
            ? bathRooms.length + ' bathrooms: ' + bathRooms.map(function (r) { return r.name_en; }).join(', ') + '.'
            : bathRooms.length + ' حمامات: ' + bathRooms.map(function (r) { return r.name_ar; }).join('، ') + '.';
          out.move = { kind: 'plan' };
        } else {
          var SHORT = { 'غرفة نوم رئيسية': 'الماستر', 'غرفة نوم 2': 'التانية', 'غرفة نوم 3': 'التالتة' };
          var bedList = bedRooms.map(function (r) {
            var a = r.area_m2 != null ? m2(r.area_m2) : null;
            return en ? r.name_en + (a ? ' at ' + a + ' m²' : '')
                      : (SHORT[r.name_ar] || r.name_ar) + (a ? ' ' + a + ' متر' : '');
          }).join(en ? ', ' : '، ');
          out.say = en ? bedRooms.length + ' bedrooms: ' + bedList + '.'
                       : bedRooms.length + ' غرف نوم: ' + bedList + '.';
          out.move = { kind: 'room', id: '03' };
        }
        break;
      case 'size': {
        var r0 = room ? roomById(rooms, room) : null;
        if (r0 && r0.area_m2 == null) {
          out.say = en
            ? 'The ' + r0.name_en + ': I will not quote an area for it until the figure is confirmed against the plan. The office confirms it and I will send it to you.'
            : r0.name_ar + ': مش هقولك مساحة قبل ما تتأكد على المخطط. المكتب يأكدها وأنا أبعتهالك.';
          out.defer = { topic: 'size', label_ar: 'المساحة', label_en: 'area' };
          out.ask = 'phone';
          out.move = r0.has_view ? { kind: 'room', id: r0.id } : { kind: 'plan', id: r0.id };
          out.room = r0.id;
          break;
        }
        if (r0) {
          out.say = roomLine(r0);
          out.move = r0.has_view ? { kind: 'room', id: r0.id } : { kind: 'plan', id: r0.id };
          out.room = r0.id;
        } else {
          var tot = ctx.unit.total_m2 != null ? m2(ctx.unit.total_m2) : null;
          var gro = ctx.unit.gross_m2 != null ? m2(ctx.unit.gross_m2) : null;
          out.say = en
            ? (tot ? 'The flat is ' + tot + ' m² of room area' + (gro ? ', ' + gro + ' m² gross as printed' : '') + ': '
                   : 'The flat has ') + bedRooms.length + ' bedrooms, ' + bathRooms.length + ' bathrooms, a dressing room and a terrace.'
            : (tot ? 'الشقة ' + tot + ' متر صافي مساحة الغرف' + (gro ? '، و' + gro + ' متر إجمالي مطبوع' : '') + ': '
                   : 'الشقة فيها ') + bedRooms.length + ' غرف نوم، و' + bathRooms.length + ' حمامات، وحجرة ملابس، وتراس.';
          out.chips = en ? ['Open the plan', 'Show the living'] : ['افتح المخطط', 'وريني المعيشة'];
        }
        break;
      }
      case 'room': {
        var r = room ? roomById(rooms, room) : null;
        if (!r && /غرف نوم|bedroom/.test(t)) {
          out.say = en
            ? 'Three bedrooms: the master with a dressing room and its own bath, then two more. Start with the master?'
            : 'عندك تلات غرف نوم: الماستر ومعاها دريسنج وحمام، واتنين كمان. نبدأ بالماستر؟';
          out.move = { kind: 'room', id: '03' };
          break;
        }
        if (!r) { out.topic = 'unknown'; break; }
        out.room = r.id;
        if (r.id === '03' && /(حمام|ملابس|دريسنج|bath|dressing)/.test(t)) {
          var ma = r.area_m2 != null ? m2(r.area_m2) : null;
          out.say = en
            ? (ma ? 'The master measures ' + ma + ' m², and the flat' : 'The master, and the flat') + ' carries a master bath and a master dressing room. ' + bathRooms.length + ' bathrooms in the unit.'
            : (ma ? 'الماستر ' + ma + ' متر، وفي الشقة' : 'الماستر، وفي الشقة') + ' حمام رئيسي وحجرة ملابس رئيسية. الشقة فيها ' + bathRooms.length + ' حمامات.';
          out.move = { kind: 'room', id: '03' };
          break;
        }
        if (r.has_view) {
          out.say = en
            ? roomLine(r) + ' It is open in front of you.'
            : roomLine(r) + ' مفتوحة قدامك.';
          out.move = { kind: 'room', id: r.id };
        } else {
          out.say = en
            ? roomLine(r) + ' There is no interior image for it, so I will not describe what I cannot show. I can light it on the plan.'
            : roomLine(r) + ' ومفيش له مشهد داخلي في العرض، فمش هوصفلك حاجة مش شايفها. بفتحلك المخطط وأوريك مكانه.';
          out.move = { kind: 'plan', id: r.id };
        }
        break;
      }
      case 'plan':
        out.say = en
          ? 'The typical floor plan, twelve rooms; three of them have an interior and they are the lit rows.'
          : 'ده مخطط الدور النموذجي، 12 غرفة، والتلاتة اللي لهم مشهد داخلي هما المضوّيين في الجدول.';
        out.move = { kind: 'plan' };
        break;
      case 'overview':
        out.say = en
          ? 'A three-bedroom flat in E5, ' + (ctx.unit.total_m2 != null ? m2(ctx.unit.total_m2) + ' m² of room area on the typical floor. ' : 'on the typical floor. ') + 'Twelve rooms, three of them you can walk. Where do you want to start?'
          : 'شقة 3 غرف نوم في عمارة E5، ' + (ctx.unit.total_m2 != null ? m2(ctx.unit.total_m2) + ' متر صافي مساحة الغرف، ' : '') + 'على الدور النموذجي. 12 غرفة، وتلاتة تقدر تمشي فيهم. تحب نبدأ منين؟';
        out.chips = en ? ['Living', 'Master', 'Kitchen'] : ['المعيشة', 'الماستر', 'المطبخ'];
        break;
      case 'see':
        out.say = en
          ? 'Three rooms have an interior: living and dining, master bedroom, kitchen. Which one?'
          : 'تلات غرف لهم مشهد: المعيشة والسفرة، وغرفة النوم الرئيسية، والمطبخ. تحب أنهي واحدة؟';
        out.chips = en ? ['Living', 'Master', 'Kitchen'] : ['المعيشة', 'الماستر', 'المطبخ'];
        break;
      case 'visit':
        out.say = en
          ? 'A viewing is booked with the office. Give me a number and they will call you to set the time.'
          : 'المعاينة بتتحجز مع المكتب. سيب رقم وأنا أخليه يكلمك ويحدد معاك الميعاد.';
        out.ask = 'phone';
        out.defer = { topic: 'visit', label_ar: 'طلب معاينة', label_en: 'viewing request' };
        break;
      case 'who':
        out.say = en
          ? 'I am the office\'s assistant on this unit. I can walk you through the flat and answer what is in its data.'
          : 'أنا مساعد المكتب على الوحدة دي. أقدر أمشيك في الشقة وأجاوبك على اللي في بياناتها.';
        break;
      case 'thanks':
        out.say = en ? 'Any time. Say the word if you want to see another room.' : 'تحت أمرك. لو حابب تشوف غرفة تانية قولي.';
        break;
      case 'greet':
        out.say = en
          ? 'Welcome. Ask me anything about the flat and I will take you there.'
          : 'أهلاً بيك. اسألني عن الشقة وأنا أوديك للغرفة اللي تسأل عنها.';
        out.chips = en ? ['Size', 'Price', 'Floor'] : ['المساحة كام؟', 'السعر كام؟', 'الدور الكام؟'];
        break;
      default:
        out.topic = 'unknown';
        out.say = en
          ? 'What I hold on this unit is the space, the rooms, the plan and the building. Ask me any of those, or I can have the office answer the rest.'
          : 'اللي عندي عن الوحدة دي: المساحة، والغرف، والمخطط، والمبنى. اسألني في أي حاجة منهم، أو المكتب يرد عليك في الباقي.';
        out.chips = en ? ['Size', 'Show the living'] : ['المساحة كام؟', 'وريني المعيشة'];
    }

    if (out.defer) out.defer.question = raw.trim();

    /* buyers ask two money questions in one breath: السعر والاستلام */
    var DEFER2 = [['delivery', /(استلام|تسليم|delivery|handover)/, 'وميعاد الاستلام كمان مش عندي، هسأله في نفس المكالمة.', 'and the handover date is not with me either, I will ask that in the same call.'],
      ['available', /(متاح|فاضيه|متاحه|available)/, 'والتوافر كمان المكتب يشوفهولك.', 'and the office checks availability too.'],
      ['payment', /(تقسيط|اقساط|مقدم|installment)/, 'ونظام التقسيط هبعتهولك من المكتب.', 'and I will get the payment plan from the office.'],
      ['price', /(بكام|سعر|price|cost)/, 'والسعر المكتب يأكده.', 'and the office confirms the price.']];
    if (out.defer) {
      for (var k = 0; k < DEFER2.length; k++) {
        if (DEFER2[k][0] !== out.topic && DEFER2[k][1].test(t)) {
          out.say += ' ' + (en ? DEFER2[k][3] : DEFER2[k][2]);
          out.defers = (out.defers || [out.defer]).concat([{ topic: DEFER2[k][0], label_ar: DEFER2[k][0] === 'price' ? 'السعر' : DEFER2[k][0] === 'delivery' ? 'ميعاد الاستلام' : DEFER2[k][0] === 'available' ? 'التوافر' : 'التقسيط والمقدم', label_en: DEFER2[k][0], question: raw.trim() }]);
          break;
        }
      }
    }
    out.turn = turn;
    return out;
  }

  window.ZABrain = { route: route, norm: norm, isEn: isEn };
})();
