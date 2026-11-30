// Görsel destekli kelime ve kavram kartları + hafıza oyunu + öğretmenin kelime eklemesi
"use strict";

function yzGorselUrl(kelime) {
  const istem = `simple cute flat vector illustration for a children's school dictionary, white background, single object: ${kelime}`;
  return "https://image.pollinations.ai/prompt/" + encodeURIComponent(istem) + "?width=256&height=256&nologo=true&seed=7";
}

function kelimeGorseli(k, yzAcik, boyut = 52) {
  const emoji = el("div", { class: "emoji", style: { fontSize: boyut + "px" } }, k.emoji || "⭐");
  const url = k.gorsel || (yzAcik ? yzGorselUrl(k.en || k.tr) : null);
  if (!url) return emoji;
  const img = el("img", { class: "yz-gorsel", src: url, alt: k.tr, loading: "lazy" });
  img.onerror = () => img.replaceWith(emoji);
  return img;
}

AS.sayfalar.kartlar = {
  baslik: "Kelime ve Kavram Kartları", ikon: "🃏",
  async ciz(kap) {
    const s = AS.sozluk;
    let dil = ogrenciDili();
    if (!s.diller[dil]) dil = "en";
    let kat = "esya", arama = "", yzAcik = yerelOku("yzGorsel", false);
    const ogrKey = "ogrendim-" + (AS.ogrenci?.id || "misafir");
    const ogrendim = new Set(yerelOku(ogrKey, []));

    const dilSec = dilSecici(dil, { ekDiller: false });
    const araKutu = el("input", { type: "text", placeholder: "🔎 Kelime ara (Türkçe veya kendi dilinde)" });
    const yzKutu = el("input", { type: "checkbox", checked: yzAcik });
    const sekmeler = el("div", { class: "sekmeler" });
    const izgara = el("div", { class: "izgara dort" });
    const durum = el("div", { class: "soluk kucuk" });

    const ciz = () => {
      izgara.innerHTML = "";
      const liste = s.kelimeler.filter(k => arama ? (normalize(k.tr).includes(arama) || String(k[dil] || "").toLowerCase().includes(arama)) : k.kat === kat);
      const d = dilBilgi(dil);
      for (const k of liste) {
        const kart = el("div", { class: "kelime-kart", tabindex: 0, role: "button", "aria-label": k.tr });
        const isaret = el("button", { class: "dugme mini ogrendim", title: "Öğrendim", onclick: (e) => {
          e.stopPropagation();
          ogrendim.has(k.tr) ? ogrendim.delete(k.tr) : ogrendim.add(k.tr);
          yerelYaz(ogrKey, [...ogrendim]);
          isaret.textContent = ogrendim.has(k.tr) ? "✅" : "☐";
          durumYaz();
        } }, ogrendim.has(k.tr) ? "✅" : "☐");
        kart.append(el("div", { class: "ic" },
          el("div", { class: "yuz" },
            k.ortak ? el("span", { class: "rozet altin ortak-rozet", title: "Bu kelime senin dilinde de benzer! (" + k.ortak + ")" }, "⭐ ortak") : null,
            isaret,
            kelimeGorseli(k, yzAcik),
            el("div", { class: "tr" }, k.tr),
            el("div", { class: "satir" }, sesDugmesi(k.tr, "tr"))),
          el("div", { class: "yuz arka" },
            el("div", { class: "emoji", style: { fontSize: "34px" } }, k.emoji || "⭐"),
            el("div", { class: "yerel", dir: d.rtl ? "rtl" : "ltr" }, k[dil] || "—"),
            el("div", { class: "soluk kucuk" }, k.tr),
            el("div", { class: "satir" }, k[dil] ? sesDugmesi(k[dil], dil) : null, sesDugmesi(k.tr, "tr", "🔊TR")))));
        const cevir = () => kart.classList.toggle("cevrik");
        kart.onclick = cevir;
        kart.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cevir(); } };
        izgara.append(kart);
      }
      if (!liste.length) izgara.append(el("div", { class: "soluk" }, "Sonuç bulunamadı."));
      durumYaz();
    };
    const durumYaz = () => { durum.textContent = `Öğrendiğin kelime: ${ogrendim.size} / ${s.kelimeler.length}  ·  Karta tıklayınca çevirisi görünür.`; };

    for (const k of s.kategoriler) {
      sekmeler.append(el("button", { class: k.id === kat ? "aktif" : "", onclick: (e) => {
        kat = k.id; arama = ""; araKutu.value = "";
        sekmeler.querySelectorAll("button").forEach(b => b.classList.remove("aktif")); e.target.classList.add("aktif");
        ciz();
      } }, `${k.ikon} ${k.ad}`));
    }
    dilSec.onchange = () => { dil = dilSec.value; ciz(); };
    araKutu.oninput = () => { arama = normalize(araKutu.value); ciz(); };
    yzKutu.onchange = () => { yzAcik = yzKutu.checked; yerelYaz("yzGorsel", yzAcik); ciz(); };

    kap.append(
      el("div", { class: "kart yigin" },
        el("div", { class: "izgara uc" },
          el("label", { class: "alan" }, el("span", {}, "Çeviri dili"), dilSec),
          el("label", { class: "alan" }, el("span", {}, "Ara"), araKutu),
          el("div", { class: "yigin" },
            el("label", { class: "satir", title: "Kelimenin görselini yapay zekâ ile üretir (internet gerekir)" }, yzKutu, "🎨 YZ ile görsel üret"),
            el("div", { class: "satir" },
              el("button", { class: "dugme yesil", onclick: () => this.hafizaOyunu(kap, kat, dil) }, "🧠 Hafıza oyunu"),
              AS.bilgi.ogretmen ? el("button", { class: "dugme", onclick: () => this.kelimeEkle(kap) }, "➕ Kelime ekle") : null))),
        durum),
      el("div", { style: { marginTop: "14px" } }, sekmeler),
      izgara);
    ciz();
  },

  hafizaOyunu(kap, kat, dil) {
    const havuz = karistir(AS.sozluk.kelimeler.filter(k => k.kat === kat && k[dil])).slice(0, 6);
    if (havuz.length < 3) { bildir("Bu kategoride yeterli kelime yok."); return; }
    const kartlar = karistir(havuz.flatMap(k => [{ id: k.tr, yazi: k.tr, dil: "tr" }, { id: k.tr, yazi: k[dil], dil }]));
    let acik = [], eslesen = 0, hamle = 0;
    const d = dilBilgi(dil);
    const tahta = el("div", { class: "hafiza" });
    const bilgi = el("div", { class: "satir ara" });
    const bilgiYaz = () => { bilgi.innerHTML = ""; bilgi.append(el("strong", {}, `🧠 Eşleştir: Türkçe ↔ ${d.ad}`), el("span", { class: "soluk" }, `Hamle: ${hamle} · Eşleşen: ${eslesen}/${havuz.length}`)); };
    for (const k of kartlar) {
      const b = el("button", { dir: k.dil !== "tr" && d.rtl ? "rtl" : "ltr" }, k.yazi);
      b.onclick = async () => {
        if (acik.length === 2 || b.classList.contains("acik") || b.classList.contains("eslesti")) return;
        b.classList.add("acik"); acik.push([b, k]);
        seslendir(k.yazi, k.dil);
        if (acik.length === 2) {
          hamle++;
          const [[b1, k1], [b2, k2]] = acik;
          if (k1.id === k2.id) {
            b1.classList.add("eslesti"); b2.classList.add("eslesti"); eslesen++; acik = [];
            if (eslesen === havuz.length) {
              konfeti();
              const puan = Math.max(0, Math.round(100 - (hamle - havuz.length) * 8));
              bildir(`🏆 Tebrikler! ${hamle} hamlede bitirdin.`);
              sonucKaydet("oyun", "Hafıza oyunu: " + (AS.sozluk.kategoriler.find(x => x.id === kat)?.ad || kat), puan, 100, { hamle });
            }
          } else {
            await bekle(1000);
            b1.classList.remove("acik"); b2.classList.remove("acik"); acik = [];
          }
          bilgiYaz();
        }
      };
      tahta.append(b);
    }
    bilgiYaz();
    const panel = el("div", { class: "kart yigin", style: { marginBottom: "16px" } }, bilgi, tahta,
      el("button", { class: "dugme", onclick: () => panel.remove() }, "Oyunu kapat"));
    kap.prepend(panel);
    panel.scrollIntoView({ behavior: "smooth" });
  },

  kelimeEkle(kap) {
    const tr = el("input", { type: "text", placeholder: "Örn. fotosentez" });
    const emoji = el("input", { type: "text", placeholder: "Emoji (isteğe bağlı) 🌿", maxlength: 8 });
    const yz = el("input", { type: "checkbox", checked: true });
    const mesaj = el("div");
    const panel = el("div", { class: "kart yigin", style: { marginBottom: "16px" } },
      el("h2", {}, "➕ Ders terimi ekle"),
      el("p", { class: "soluk kucuk", style: { margin: 0 } }, "Terimi Türkçe yazın; İngilizce, Arapça, Farsça, Rusça ve Ukraynaca çevirileri otomatik eklenir (internet gerekir)."),
      el("div", { class: "izgara uc" }, el("label", { class: "alan" }, el("span", {}, "Türkçe terim"), tr), el("label", { class: "alan" }, el("span", {}, "Emoji"), emoji),
        el("label", { class: "satir" }, yz, "🎨 Yapay zekâ ile görsel üret")),
      mesaj,
      el("div", { class: "satir" },
        el("button", { class: "dugme ana-d", onclick: async (e) => {
          if (!tr.value.trim()) return;
          e.target.disabled = true; mesaj.textContent = "Çevriliyor…";
          try {
            const en = await cevir(tr.value.trim(), "en");
            const k = await api("/api/kelimeler", { govde: { tr: tr.value.trim(), emoji: emoji.value.trim(), kat: "ozel", gorsel: yz.checked ? yzGorselUrl(en.metin || tr.value) : "", ceviri: { en: en.metin } } });
            AS.sozluk = null; await sozlukYukle();
            bildir(`“${k.tr}” eklendi`);
            git(); // sayfayı yeni kelimeyle yeniden çiz
          } catch (err) { mesaj.textContent = "Eklenemedi: " + err.message; e.target.disabled = false; }
        } }, "Kaydet"),
        el("button", { class: "dugme", onclick: () => panel.remove() }, "Vazgeç")));
    kap.prepend(panel);
    tr.focus();
  }
};
