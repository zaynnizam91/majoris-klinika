// Telegram bot webhook: bemor QR kodni skanerlab botga kiradi, telefon raqamini yuboradi
// va klinikada har tashrifida bajarilgan ishlardan 1% chegirma oladi.
// Webhook tg.js ({type:"qr"}) orqali o'rnatiladi. Token faqat Netlify'da: TG_PATIENT_BOT_TOKEN (bemorlar uchun alohida bot, ixtiyoriy) yoki TG_BOT_TOKEN.
const crypto = require("crypto");
const SB = "https://pccggjtidnxtwhfegmeq.supabase.co";
const KEY = "sb_publishable_LIgpNDvbE1-RHqiFK20HzA_C3VTeXI0";
const DISC = 1; // foiz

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
      await tg(T, "sendMessage", { chat_id: chat, text: `✅ Rahmat, ${nm}! Ro‘yxatdan o‘tdingiz.\n\n🎁 Endi klinikaga har safar kelganingizda bajarilgan ishlardan ${DISC}% chegirma olasiz.\n\nKassada telefon raqamingizni ayting: +998 ${k.slice(0, 2)} ${k.slice(2, 5)} ${k.slice(5, 7)} ${k.slice(7)}` });
      return ok();
    }
    if (me && me.step === "name") { await tg(T, "sendMessage", { chat_id: chat, text: "✍️ Ism va familiyangizni yozing. Masalan: Aliyev Vali" }); return ok(); }
    if (me && !/^\/start/.test(txt)) {
      await tg(T, "sendMessage", { chat_id: chat, text: `Siz ro‘yxatdasiz ✅ (${me.ph}).\nHar tashrifda ${DISC}% chegirma avtomatik qo‘llanadi.` });
      return ok();
    }
    await tg(T, "sendMessage", {
      chat_id: chat,
      text: me
        ? `Assalomu alaykum! Siz ro‘yxatdasiz ✅ (${me.ph}).\nHar tashrifda ${DISC}% chegirma avtomatik qo‘llanadi.`
        : `Assalomu alaykum! 👋\n\n«LOR Doktor M» klinikasining chegirma tizimiga xush kelibsiz.\n🎁 Ro‘yxatdan o‘tsangiz, har tashrifingizda bajarilgan ishlardan ${DISC}% chegirma olasiz.\n\nPastdagi tugmani bosib telefon raqamingizni yuboring 👇`,
      reply_markup: me ? undefined : ASK,
    });
  } catch (e) {}
  return ok();
};
