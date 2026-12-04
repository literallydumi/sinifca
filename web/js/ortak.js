// Ortak yardımcılar: API, ses tanıma, metin okuma, Türkçe metin işleme.
"use strict";

const AS = window.AS = {
  sozluk: null,
  ogrenci: null,       // aktif öğrenci
  bilgi: {},
  sayfalar: {},
};

// ---------- DOM ----------
// append/prepend: null, undefined ve false değerlerini yok say (koşullu öğeler için)
for (const P of [Element.prototype, DocumentFragment.prototype]) {
  for (const ad of ["append", "prepend"]) {
    const asil = P[ad];
    P[ad] = function (...c) { return asil.apply(this, c.filter(x => x !== null && x !== undefined && x !== false)); };
  }
}
function el(etiket, ozellik = {}, ...cocuklar) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of cocuklar.flat()) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}
function $(s, kok = document) { return kok.querySelector(s); }
function kacis(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

function bildir(mesaj, sure = 3200) {
  let kutu = $(".toast-kutu");
  if (!kutu) { kutu = el("div", { class: "toast-kutu", role: "status", "aria-live": "polite" }); document.body.append(kutu); }
  const t = el("div", { class: "toast" }, mesaj);
  kutu.append(t);
  setTimeout(() => t.remove(), sure);
}

// İnternet yokken tam çeviri yerine sözlükten bulunan anahtar kelimeleri gösterir
function anahtarCipleri(anahtarlar, dil) {
  const kap = el("span", { class: "satir", dir: "ltr", style: { display: "inline-flex", gap: "4px" } });
  kap.append(el("span", { class: "soluk kucuk", title: "İnternet yok: yalnızca sözlükteki kelimeler" }, "🔑"));
  for (const k of anahtarlar || []) {
    kap.append(el("span", { class: "anahtar" }, k.tr, k[dil] ? el("span", { dir: rtlMi(dil) ? "rtl" : "ltr" }, "= " + k[dil]) : null));
  }
  return kap;
}

// ---------- API ----------
async function api(yol, secenek = {}) {
  const ayar = { method: secenek.method || (secenek.govde ? "POST" : "GET"), headers: {} };
  if (AS.anahtar) ayar.headers["X-Ogretmen-Anahtar"] = AS.anahtar; // eşleştirilmiş öğretmen telefonu
  if (secenek.govde !== undefined) { ayar.body = JSON.stringify(secenek.govde); ayar.headers["Content-Type"] = "application/json"; }
  const r = await fetch(yol, ayar);
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(v.hata || ("Hata " + r.status));
  return v;
}

async function cevir(metin, hedef, kaynak = "tr") {
  if (!metin || hedef === kaynak) return { metin, kaynak: "ayni" };
  try {
    return await api(`/api/ceviri?metin=${encodeURIComponent(metin)}&hedef=${hedef}&kaynak=${kaynak}`);
  } catch { return { metin: "", kaynak: "yok" }; }
}

async function sozlukYukle() {
  if (AS.sozluk) return AS.sozluk;
  const s = await (await fetch("/data/sozluk.json")).json();
  s.tumDiller = { ...s.diller, ...s.ekDiller };
  AS.sozluk = s;
  try {
    const ozel = await api("/api/kelimeler");
    for (const k of ozel) s.kelimeler.push({ tr: k.tr, kat: k.kat || "ozel", emoji: k.emoji || "⭐", gorsel: k.gorsel, ozel: true, ...k.ceviri });
    if (ozel.length && !s.kategoriler.find(k => k.id === "ozel")) s.kategoriler.push({ id: "ozel", ad: "Öğretmenin Eklediği", ikon: "⭐" });
  } catch { /* öğrenci cihazında yetki yok */ }
  return s;
}

function dilBilgi(kod) {
  const d = AS.sozluk?.tumDiller?.[kod];
  return d || { ad: kod, yerel: kod, bayrak: "🌐", rtl: false, ses: kod };
}
function rtlMi(kod) { return !!dilBilgi(kod).rtl; }
function dilSecici(secili, { ekDiller = true, tr = false } = {}) {
  const s = el("select");
  const diller = ekDiller ? AS.sozluk.tumDiller : AS.sozluk.diller;
  if (tr) s.append(el("option", { value: "tr" }, "🇹🇷 Türkçe"));
  for (const [kod, d] of Object.entries(diller)) {
    s.append(el("option", { value: kod, selected: kod === secili }, `${d.bayrak} ${d.ad} — ${d.yerel}`));
  }
  return s;
}

// ---------- Türkçe metin işleme ----------
function kucult(s) { return String(s || "").toLocaleLowerCase("tr-TR"); }
function normalize(s) {
  return kucult(s).replace(/[â]/g, "a").replace(/[î]/g, "i").replace(/[û]/g, "u")
    .replace(/[^\p{L}\p{N}\s']/gu, " ").replace(/\s+/g, " ").trim();
}
// Türkçe özel harfleri olmayan klavyeyle yazılmış metni de kabul etmek için
function sadeHarf(s) { return normalize(s).replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ö/g, "o").replace(/ü/g, "u"); }

function levenshtein(a, b) {
  a = [...a]; b = [...b];
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let onceki = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const simdi = [i];
    for (let j = 1; j <= n; j++) {
      simdi[j] = Math.min(onceki[j] + 1, simdi[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    onceki = simdi;
  }
  return onceki[n];
}
function benzerlik(a, b) {
  a = normalize(a); b = normalize(b);
  const uz = Math.max([...a].length, [...b].length);
  return uz ? 1 - levenshtein(a, b) / uz : 1;
}
const SESLILER = "aeıioöuü";
function heceSay(kelime) { return [...kucult(kelime)].filter(h => SESLILER.includes(h)).length || 1; }

// ---------- Metin okuma (TTS) ----------
let sesler = [];
function sesleriYukle() { sesler = speechSynthesis.getVoices(); }
if ("speechSynthesis" in window) { sesleriYukle(); speechSynthesis.onvoiceschanged = sesleriYukle; }

function sesBul(dilKodu) {
  const hedef = (dilKodu || "tr-TR").toLowerCase();
  const kisa = hedef.split("-")[0];
  const adaylar = sesler.filter(v => v.lang.toLowerCase().replace("_", "-").startsWith(kisa));
  // Edge'in doğal (nöral) sesleri çok daha anlaşılırdır
  return adaylar.find(v => /natural|online|neural/i.test(v.name) && v.lang.toLowerCase().startsWith(hedef))
    || adaylar.find(v => /natural|online|neural/i.test(v.name))
    || adaylar.find(v => v.lang.toLowerCase().replace("_", "-") === hedef)
    || adaylar[0] || null;
}
function sesVarMi(dilKodu) { return !!sesBul(dilKodu); }

function seslendir(metin, dil = "tr", { hiz = 0.9, bitince } = {}) {
  if (!("speechSynthesis" in window) || !metin) { bitince?.(); return; }
  const kod = dil.includes("-") ? dil : (dil === "tr" ? "tr-TR" : dilBilgi(dil).ses);
  const u = new SpeechSynthesisUtterance(metin);
  u.lang = kod; u.rate = hiz;
  const v = sesBul(kod);
  if (v) u.voice = v;
  if (bitince) { u.onend = bitince; u.onerror = bitince; }
  speechSynthesis.speak(u);
}
function sesDurdur() { if ("speechSynthesis" in window) speechSynthesis.cancel(); }
function sesDugmesi(metin, dil = "tr", etiket = "🔊") {
  return el("button", { class: "dugme mini", title: "Sesli dinle", type: "button", onclick: (e) => { e.stopPropagation(); sesDurdur(); seslendir(typeof metin === "function" ? metin() : metin, dil); } }, etiket);
}

// ---------- Ses tanıma (STT) ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function sesTanimaVarMi() { return !!SR; }
function sesTanimaUyarisi() {
  return el("div", { class: "bilgi uyari" },
    "Bu tarayıcı ses tanımayı desteklemiyor. Lütfen programı Microsoft Edge veya Google Chrome ile açın. ",
    "Mikrofon yoksa metni yazarak da devam edebilirsiniz.");
}

// Tek seferlik dinleme: { metin, alternatifler:[{metin, guven}] } döndürür.
function birKezDinle(dil = "tr-TR", { araSonuc } = {}) {
  return new Promise((coz, reddet) => {
    if (!SR) return reddet(new Error("Ses tanıma desteklenmiyor"));
    const r = new SR();
    r.lang = dil; r.interimResults = !!araSonuc; r.maxAlternatives = 5; r.continuous = false;
    let sonuc = null;
    r.onresult = (e) => {
      const res = e.results[e.results.length - 1];
      if (res.isFinal) {
        const alt = [...res].map(a => ({ metin: a.transcript.trim(), guven: a.confidence }));
        sonuc = { metin: alt[0].metin, alternatifler: alt };
      } else araSonuc?.(res[0].transcript);
    };
    r.onerror = (e) => reddet(new Error(e.error === "not-allowed" ? "Mikrofon izni verilmedi" : e.error === "no-speech" ? "Ses algılanmadı, tekrar deneyin" : "Ses tanıma hatası: " + e.error));
    r.onend = () => sonuc ? coz(sonuc) : reddet(new Error("Ses algılanmadı, tekrar deneyin"));
    r.start();
  });
}

// ---------- Öğrenci ----------
async function sonucKaydet(tur, baslik, puan, toplam, detay) {
  if (!AS.ogrenci) return null;
  try {
    return await api("/api/sonuclar", { govde: { ogrenciId: AS.ogrenci.id, tur, baslik, puan, toplam, detay } });
  } catch (e) { bildir("Sonuç kaydedilemedi: " + e.message); return null; }
}
function ogrenciDili() { return AS.ogrenci?.anaDil || yerelOku("varsayilanDil", "ar"); }

function yerelOku(anahtar, varsayilan) {
  try { const v = localStorage.getItem("as." + anahtar); return v === null ? varsayilan : JSON.parse(v); } catch { return varsayilan; }
}
function yerelYaz(anahtar, deger) { try { localStorage.setItem("as." + anahtar, JSON.stringify(deger)); } catch { /* yok say */ } }

function karistir(dizi) {
  const a = [...dizi];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function bekle(ms) { return new Promise(r => setTimeout(r, ms)); }

function konfeti() {
  const renk = ["#3b5bdb", "#0ca678", "#f59f00", "#e03131", "#7048e8"];
  for (let i = 0; i < 40; i++) {
    const p = el("div", { style: { position: "fixed", left: Math.random() * 100 + "vw", top: "-10px", width: "10px", height: "14px", background: renk[i % 5], zIndex: 200, borderRadius: "2px", transition: "transform 1.6s ease-in, opacity 1.6s", pointerEvents: "none" } });
    document.body.append(p);
    requestAnimationFrame(() => { p.style.transform = `translate(${(Math.random() - .5) * 200}px, ${window.innerHeight + 40}px) rotate(${Math.random() * 720}deg)`; p.style.opacity = ".6"; });
    setTimeout(() => p.remove(), 1700);
  }
}
