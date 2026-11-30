// Uygulama kabuğu: menü, sayfa yönlendirme, aktif öğrenci seçimi.
"use strict";

const MENU = [
  { grup: "Başlangıç", sayfalar: ["anasayfa"] },
  { grup: "Sınıfta", sayfalar: ["canli", "kamera", "sadelestir"] },
  { grup: "Öğrenci Pratiği", sayfalar: ["koc", "telaffuz", "kartlar"] },
  { grup: "Ölçme", sayfalar: ["seviye", "kelimetesti", "rapor"] },
  { grup: "Sosyal Uyum", sayfalar: ["kultur"] },
  { grup: "Yönetim", sayfalar: ["ogrenciler", "ayarlar", "hakkinda"] }
];

let aktifSayfa = null;

function menuCiz() {
  const m = $("#menu");
  m.innerHTML = "";
  for (const g of MENU) {
    m.append(el("div", { class: "menu-baslik" }, g.grup));
    for (const id of g.sayfalar) {
      const s = AS.sayfalar[id];
      if (!s) continue;
      m.append(el("a", { href: "#" + id, "data-id": id }, el("span", { class: "i" }, s.ikon), s.baslik));
    }
  }
}

async function git() {
  const id = (location.hash || "#anasayfa").slice(1).split("?")[0];
  const s = AS.sayfalar[id] || AS.sayfalar.anasayfa;
  if (aktifSayfa?.kapat) { try { aktifSayfa.kapat(); } catch { /* yok say */ } }
  sesDurdur();
  aktifSayfa = s;
  document.querySelectorAll("#menu a").forEach(a => a.classList.toggle("aktif", a.dataset.id === id));
  $("#sayfa-baslik").textContent = s.ikon + "  " + s.baslik;
  document.title = s.baslik + " — Akıllı Sınıf";
  $("#kenar").classList.remove("acik");
  const kap = $("#icerik");
  kap.innerHTML = "";
  try { await s.ciz(kap); } catch (e) { console.error(e); kap.append(el("div", { class: "bilgi uyari" }, "Sayfa yüklenirken hata oluştu: " + e.message)); }
  window.scrollTo(0, 0);
}

async function ogrencileriYukle() {
  const sec = $("#aktif-ogrenci");
  let liste = [];
  try { liste = await api("/api/ogrenciler"); } catch { /* yok say */ }
  AS.ogrenciListesi = liste;
  const secili = yerelOku("aktifOgrenci", "");
  sec.innerHTML = "";
  sec.append(el("option", { value: "" }, "— Misafir (kaydetme) —"));
  for (const o of liste) {
    sec.append(el("option", { value: o.id, selected: o.id === secili }, `${dilBilgi(o.anaDil).bayrak} ${o.ad}${o.sinif ? " (" + o.sinif + ")" : ""}`));
  }
  AS.ogrenci = liste.find(o => o.id === secili) || null;
  if (!AS.ogrenci) sec.value = "";
}

async function bilgiYukle() {
  try {
    AS.bilgi = await api("/api/bilgi");
    const r = $("#yz-durum");
    r.className = "rozet " + (AS.bilgi.yzHazir ? "yesil" : "");
    r.textContent = AS.bilgi.yzHazir ? "🤖 YZ açık" : "🤖 YZ kapalı";
    r.title = AS.bilgi.yzHazir ? "Claude yapay zekâsı bağlı" : "Serbest sohbet ve YZ sadeleştirme için Ayarlar'dan API anahtarı girin. Diğer tüm modüller çalışır.";
    if (AS.bilgi.okulAdi) $("#okul-adi").textContent = AS.bilgi.okulAdi;
  } catch { /* yok say */ }
}

function temaUygula(t) {
  if (t) document.documentElement.dataset.tema = t; else delete document.documentElement.dataset.tema;
}

(async function baslat() {
  temaUygula(yerelOku("tema", ""));
  $("#tema").onclick = () => {
    const koyuMu = document.documentElement.dataset.tema === "koyu" ||
      (!document.documentElement.dataset.tema && matchMedia("(prefers-color-scheme: dark)").matches);
    const yeni = koyuMu ? "acik" : "koyu";
    yerelYaz("tema", yeni); temaUygula(yeni);
  };
  $("#menu-ac").onclick = () => $("#kenar").classList.toggle("acik");
  $("#aktif-ogrenci").onchange = (e) => {
    yerelYaz("aktifOgrenci", e.target.value);
    AS.ogrenci = AS.ogrenciListesi.find(o => o.id === e.target.value) || null;
    bildir(AS.ogrenci ? `Aktif öğrenci: ${AS.ogrenci.ad}` : "Misafir modu: sonuçlar kaydedilmez");
    git();
  };
  await sozlukYukle();
  await Promise.all([ogrencileriYukle(), bilgiYukle()]);
  menuCiz();
  window.addEventListener("hashchange", git);
  git();
})();
