// Telegram bot webhook: bemor QR kodni skanerlab botga kiradi, telefon raqamini yuboradi
// va klinikada har tashrifida bajarilgan ishlardan 1% cashback yig‘adi.
// Webhook tg.js ({type:"qr"}) orqali o'rnatiladi. Token faqat Netlify'da: TG_PATIENT_BOT_TOKEN (bemorlar uchun alohida bot, ixtiyoriy) yoki TG_BOT_TOKEN.
const crypto = require("crypto");
const SB = "https://pccggjtidnxtwhfegmeq.supabase.co";
const KEY = "sb_publishable_LIgpNDvbE1-RHqiFK20HzA_C3VTeXI0";
const DISC = 1; // foiz
const MON = 6, MAXP = 50;
const pad = (n) => String(n).padStart(2, "0");
const today = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
function addMon(d, n) { let y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n; const dd = +d.slice(8, 10); y += Math.floor(m / 12); m %= 12; const last = new Date(y, m + 1, 0).getDate(); return `${y}-${pad(m + 1)}-${pad(Math.min(dd, last))}`; }
function lots(E) {
  const t = today(), L = [];
  (E || []).slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).forEach((e) => {
    if (e.d > t) return;
    L.forEach((l) => { if (l.exp <= e.d) l.a = 0; });
    if (e.a > 0) L.push({ a: e.a, exp: e.exp || addMon(e.d, MON) });
    else { let u = -e.a; L.forEach((l) => { const x = Math.min(l.a, u); l.a -= x; u -= x; }); }
  });
  return L.filter((l) => l.a > 0 && l.exp > t);
}
const fm = (n) => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const dmy = (d) => d.split("-").reverse().join(".");
async function balText(me) {
  const cb = await get("sett", `cbk:${me.ph.slice(-9)}`);
  const L = lots(cb && cb.e), b = L.reduce((a, l) => a + l.a, 0);
  let t = `💰 Cashback hisobingiz: <b>${fm(b)} so‘m</b>`;
  if (b > 0) { const n = L.slice().sort((x, y) => (x.exp < y.exp ? -1 : 1))[0]; t += `\n⏳ ${fm(n.a)} so‘m — ${dmy(n.exp)} gacha ishlating`; }
  return t + `\n\nHar to‘lovdan ${DISC}% cashback yig‘iladi. Kassada «cashbackdan to‘layman» deng — to‘lovning ${MAXP}% igacha yopiladi.`;
}
const MENU = { keyboard: [[{ text: "💰 Hisobim" }]], resize_keyboard: true };

const ok = () => ({ statusCode: 200, body: "ok" });
const dk = (ph) => { const d = String(ph || "").replace(/\D/g, ""); return d.length >= 9 ? d.slice(-9) : ""; };

async function tg(T, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${T}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json().catch(() => ({}));
}
async function put(coll, id, data) {
  await fetch(`${SB}/rest/v1/records?on_conflict=coll,id`, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify([{ coll, id, data, deleted: false, updated_at: new Date().toISOString() }]),
  });
}
async function get(coll, id) {
  const r = await fetch(`${SB}/rest/v1/records?select=data&coll=eq.${coll}&id=eq.${encodeURIComponent(id)}&deleted=eq.false`, { headers: { apikey: KEY } });
  if (!r.ok) return null;
  const a = await r.json();
  return a[0] && a[0].data;
}
async function byTg(tgid) {
  const r = await fetch(`${SB}/rest/v1/records?select=data&coll=eq.sett&id=like.tgp:*&data->>tg=eq.${tgid}&deleted=eq.false`, { headers: { apikey: KEY } });
  if (!r.ok) return null;
  const a = await r.json();
  return a[0] && a[0].data;
}

const ASK = { keyboard: [[{ text: "📱 Telefon raqamni yuborish", request_contact: true }]], resize_keyboard: true, one_time_keyboard: true };

exports.handler = async (ev) => {
  const T = process.env.TG_PATIENT_BOT_TOKEN || process.env.TG_BOT_TOKEN;
  if (!T || ev.httpMethod !== "POST") return { statusCode: 404, body: "" };
  const sec = crypto.createHash("sha256").update(T).digest("hex").slice(0, 40);
  const h = ev.headers || {};
  if ((h["x-telegram-bot-api-secret-token"] || h["X-Telegram-Bot-Api-Secret-Token"]) !== sec) return { statusCode: 403, body: "" };
  let u = {};
  try { u = JSON.parse(ev.body || "{}"); } catch (e) { return ok(); }
  try {
    // guruhlarni eslab qolish (Telegram sahifasidagi «Guruh ID larini topish» uchun)
    const gc = (u.message || u.channel_post || u.my_chat_member || {}).chat;
    if (gc && gc.id < 0) { await put("tgdup", `chat:${gc.id}`, { id: gc.id, title: gc.title || String(gc.id), type: gc.type, t: Date.now() }); return ok(); }

    const m = u.message;
    if (!m || !m.chat || m.chat.type !== "private") return ok();
    const chat = m.chat.id, from = m.from || {};

    if (m.contact) {
      if (m.contact.user_id && m.contact.user_id !== from.id) {
        await tg(T, "sendMessage", { chat_id: chat, text: "Iltimos, o‘zingizning raqamingizni pastdagi tugma orqali yuboring.", reply_markup: ASK });
        return ok();
      }
      const k = dk(m.contact.phone_number);
      if (!k) { await tg(T, "sendMessage", { chat_id: chat, text: "Raqam noto‘g‘ri. Qaytadan yuboring.", reply_markup: ASK }); return ok(); }
      const id = `tgp:${k}`, old = await get("sett", id);
      await put("sett", id, { ...(old || {}), id, ph: "+998" + k, tg: from.id, un: from.username || "", tgn: [from.first_name, from.last_name].filter(Boolean).join(" "), at: (old && old.at) || Date.now(), step: "name", ts: Date.now() });
      await tg(T, "sendMessage", { chat_id: chat, text: "✍️ Endi ism va familiyangizni yozing.\nMasalan: Aliyev Vali", reply_markup: { remove_keyboard: true } });
      return ok();
    }

    const txt = String(m.text || "").trim();
    const me = await byTg(from.id);
    if (me && me.step === "name" && txt && !/^\//.test(txt)) {
      const nm = txt.replace(/\s+/g, " ").slice(0, 80);
      if (nm.length < 3 || /\d/.test(nm)) { await tg(T, "sendMessage", { chat_id: chat, text: "Iltimos, ism va familiyangizni harflar bilan yozing. Masalan: Aliyev Vali" }); return ok(); }
      const k = me.ph.slice(-9);
      await put("sett", me.id, { ...me, n: nm, step: "", ts: Date.now() });
      await tg(T, "sendMessage", { chat_id: chat, text: `✅ Rahmat, ${nm}! Ro‘yxatdan o‘tdingiz.\n\n💰 Endi har to‘lovingizdan ${DISC}% cashback hisobingizga yig‘iladi. Keyingi tashriflarda uni to‘lovga ishlatasiz (to‘lovning ${MAXP}% igacha). Cashback ${MON} oy amal qiladi.\n\nKassada telefon raqamingizni ayting: +998 ${k.slice(0, 2)} ${k.slice(2, 5)} ${k.slice(5, 7)} ${k.slice(7)}`, reply_markup: MENU });
      return ok();
    }
    if (me && me.step === "name") { await tg(T, "sendMessage", { chat_id: chat, text: "✍️ Ism va familiyangizni yozing. Masalan: Aliyev Vali" }); return ok(); }
    if (me) {
      await tg(T, "sendMessage", { chat_id: chat, text: (/^\/start/.test(txt) ? `Assalomu alaykum, ${me.n || ""}! ✅\n\n` : "") + (await balText(me)), parse_mode: "HTML", reply_markup: MENU });
      return ok();
    }
    await tg(T, "sendMessage", {
      chat_id: chat,
      text: `Assalomu alaykum! 👋\n\n«LOR Doktor M» klinikasining cashback tizimiga xush kelibsiz.\n💰 Ro‘yxatdan o‘tsangiz, har to‘lovingizdan ${DISC}% cashback hisobingizga yig‘iladi va keyingi tashriflarda uni ishlatasiz.\n\nPastdagi tugmani bosib telefon raqamingizni yuboring 👇`,
      reply_markup: ASK,
    });
  } catch (e) {}
  return ok();
};
