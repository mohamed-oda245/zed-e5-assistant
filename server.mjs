/* One small file: serves the page, keeps the key server-side, and receives leads.
   No dependencies. `node server.mjs` and open http://localhost:8080 */
import { createServer } from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const PORT = process.env.PORT || 4173;
const ROOT = process.cwd();
const GROQ_KEY = process.env.GROQ_API_KEY || '';
const OR_KEY = process.env.OPENROUTER_API_KEY || '';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const LEADS = join(ROOT, 'leads.jsonl');
/* Delivery of the lead record. First channel that is configured wins:
   1. LEAD_WEBHOOK_URL — any endpoint that takes JSON (Apps Script, Make, n8n, the office CRM)
   2. RESEND_API_KEY + LEAD_EMAIL — Resend's free tier, no card, no domain needed
   3. neither — the record stays in leads.jsonl and on office.html                       */
const LEAD_EMAIL = process.env.LEAD_EMAIL || '';
const LEAD_WEBHOOK_URL = process.env.LEAD_WEBHOOK_URL || '';
const RESEND_KEY = process.env.RESEND_API_KEY || '';
const LEAD_FROM = process.env.LEAD_FROM || 'ZED E5 <onboarding@resend.dev>';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

const TOPICS = ['price','payment','delivery','available','view','floor','block','compound','parking',
  'finishing','amenities','ceiling','plan','count','size','see','visit','who','thanks','greet','overview','room'];

function leadText(r) {
  const qs = (r.questions || []).map(q => '- ' + (q.label || '') + ': «' + (q.text || '') + '»').join('\n');
  const th = (r.messages || []).map(m => (m.role === 'user' ? 'العميل: ' : 'المساعد: ') + m.text).join('\n');
  return [
    'عميل جديد · ' + (r.unit || ''),
    'الرقم: ' + (r.phone || 'لم يترك رقمًا'),
    'الاسم: ' + (r.name || '—'),
    'الوقت: ' + new Date(r.at || Date.now()).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' }),
    '',
    'الأسئلة اللي المساعد مكتبش يجاوبها:',
    qs || '- لا شيء',
    '',
    'المحادثة:',
    th
  ].join('\n');
}
function leadHtml(r) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const qs = (r.questions || []).map(q => '<li><b>' + esc(q.label) + '</b><br><span style="color:#6b6558">«' + esc(q.text) + '»</span></li>').join('');
  const th = (r.messages || []).map(m => '<p style="margin:2px 0;color:' + (m.role === 'user' ? '#17140f' : '#5c5548') + '">' + esc(m.text) + '</p>').join('');
  return '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;color:#17140f;max-width:560px">'
    + '<p style="font-size:11px;letter-spacing:.1em;color:#9a7b3f;margin:0 0 6px">' + esc(r.unit) + '</p>'
    + '<p style="font-size:22px;font-family:ui-monospace,Menlo,monospace;direction:ltr;text-align:right;margin:0 0 2px">' + esc(r.phone || 'لم يترك رقمًا') + '</p>'
    + '<p style="font-size:11px;color:#8b8375;margin:0 0 16px">' + new Date(r.at || Date.now()).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' }) + (r.name ? ' · ' + esc(r.name) : '') + '</p>'
    + '<ul style="padding-inline-start:18px;margin:0 0 16px;font-size:14px;line-height:1.8">' + (qs || '<li>لا شيء</li>') + '</ul>'
    + '<div style="border-top:1px dashed #ddd6c8;padding-top:10px;font-size:12px;line-height:1.7">' + th + '</div>'
    + '</div>';
}
async function deliver(r) {
  if (LEAD_WEBHOOK_URL) {
    const res = await fetch(LEAD_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'zed_lead', text: leadText(r), html: leadHtml(r), lead: r }) });
    if (!res.ok) throw new Error('webhook ' + res.status);
    return 'webhook';
  }
  if (RESEND_KEY && LEAD_EMAIL) {
    const subject = 'عميل جديد · ' + (r.questions && r.questions[0] ? r.questions[0].label : 'محادثة') + ' · ' + (r.phone || 'بدون رقم');
    const res = await fetch('https://api.resend.com/emails', { method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + RESEND_KEY },
      body: JSON.stringify({ from: LEAD_FROM, to: [LEAD_EMAIL], subject, text: leadText(r), html: leadHtml(r) }) });
    if (!res.ok) throw new Error('resend ' + res.status + ' ' + (await res.text()).slice(0, 120));
    return 'email';
  }
  return 'local';
}

function json(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
async function body(req) {
  let b = '';
  for await (const c of req) { b += c; if (b.length > 1e6) break; }
  try { return JSON.parse(b || '{}'); } catch { return {}; }
}

async function routeWithModel(payload) {
  const sys = `You route a buyer's message to one intent for an Egyptian real-estate tour assistant.
Return ONLY JSON: {"topic":"<one of: ${TOPICS.join('|')}>","room":"<01..12 or null>"}
Rules: never answer the question, never write a number, never add fields.
topic "price" for money/cost, "payment" for instalments or down payment, "delivery" for handover date,
"available" for is-it-still-available, "view" for outlook, "floor" for floor, "block" for building/blocks,
"compound" for location, "size" for area/dimensions, "count" for how many rooms/baths,
"room" for one named room, "see" for show-me requests, "plan" for the layout, "visit" for a viewing,
"who"/"thanks"/"greet" for those, "overview" for the unit as a whole, "unknown" if nothing fits.
Room ids: 01 entrance, 02 living & dining, 03 master bedroom, 04 master dressing, 05 master bath,
06 bedroom 2, 07 bedroom 3, 08 bath 2, 09 guest wc, 10 kitchen, 11 terrace, 12 corridor.`;
  const user = JSON.stringify({ message: payload.text, lang: payload.lang || 'ar' });
  const useOR = !GROQ_KEY && OR_KEY;
  const url = useOR ? 'https://openrouter.ai/api/v1/chat/completions' : 'https://api.groq.com/openai/v1/chat/completions';
  const key = useOR ? OR_KEY : GROQ_KEY;
  const model = useOR ? (process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free') : GROQ_MODEL;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ model, temperature: 0, max_tokens: 40,
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] })
  });
  if (!r.ok) throw new Error('model ' + r.status);
  const d = await r.json();
  const txt = d?.choices?.[0]?.message?.content || '{}';
  const out = JSON.parse(txt);
  if (!TOPICS.includes(out.topic) && out.topic !== 'unknown') out.topic = 'unknown';
  if (out.room && !/^(0[1-9]|1[0-2])$/.test(out.room)) out.room = null;
  return out;
}

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST' && u.pathname === '/api/route') {
    if (!GROQ_KEY && !OR_KEY) return json(res, 503, { error: 'no_model_key' });
    try { return json(res, 200, await routeWithModel(await body(req))); }
    catch (e) { return json(res, 502, { error: String(e.message || e) }); }
  }
  if (req.method === 'POST' && u.pathname === '/api/lead') {
    const lead = await body(req);
    if (!lead || !lead.id) return json(res, 400, { error: 'bad_lead' });
    await appendFile(LEADS, JSON.stringify(lead) + '\n');
    let delivered = 'local';
    try { delivered = await deliver(lead); } catch (e) { delivered = 'failed: ' + e.message; }
    return json(res, 200, { ok: true, delivered });
  }
  if (u.pathname === '/api/leads') {
    if (!existsSync(LEADS)) return json(res, 200, { leads: [] });
    const txt = await readFile(LEADS, 'utf8');
    const by = {};
    txt.split('\n').filter(Boolean).forEach(l => { try { const r = JSON.parse(l); by[r.id] = r; } catch {} });
    return json(res, 200, { leads: Object.values(by) });
  }
  let p = decodeURIComponent(u.pathname);
  if (p === '/') p = '/index.html';
  const file = join(ROOT, normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  const buf = await readFile(file);
  res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
    'cache-control': 'no-cache' });
  res.end(buf);
}).listen(PORT, () => console.log('zed assistant on http://localhost:' + PORT
  + (GROQ_KEY || OR_KEY ? ' · model router on' : ' · resolver only')
  + (LEAD_WEBHOOK_URL ? ' · leads by webhook' : RESEND_KEY && LEAD_EMAIL ? ' · leads by email to ' + LEAD_EMAIL : ' · leads local only')));
