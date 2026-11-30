// Seviye Tespiti (A1-A2-B1) ve Kelime Testi (ön test / son test)
"use strict";

function ogrenciGerekli(kap) {
  if (AS.ogrenci) return true;
  kap.append(el("div", { class: "bilgi uyari" },
    "Sonuçların kaydedilmesi için sağ üstten bir öğrenci seçin. Öğrenci yoksa ",
    el("a", { href: "#ogrenciler" }, "Öğrenciler"), " sayfasından ekleyin. (Misafir olarak da deneyebilirsiniz.)"));
  return false;
}

AS.sayfalar.seviye = {
  baslik: "Seviye Tespiti", ikon: "🎯",
  async ciz(kap) {
    ogrenciGerekli(kap);
    const dil = ogrenciDili();
    const sorular = SEVIYE_SORULARI;
    let i = 0;
    const cevaplar = [];
    const alan = el("div", { class: "kart yigin" });
    kap.append(alan);

    const soruCiz = async () => {
      const s = sorular[i];
      alan.innerHTML = "";
      const sec = el("div", { class: "secenekler" });
      alan.append(
        el("div", { class: "satir ara" }, el("span", { class: "rozet mavi" }, `Soru ${i + 1} / ${sorular.length}`), el("div", { class: "ilerleme", style: { flex: 1, maxWidth: "300px" } }, el("div", { style: { width: (i / sorular.length * 100) + "%" } }))),
        s.metin ? el("div", { class: "kart", style: { fontSize: "18px" } }, s.metin, " ", sesDugmesi(s.metin, "tr")) : null,
        s.emoji ? el("div", { class: "soru-emoji" }, s.emoji) : null,
        s.ses ? el("div", { class: "ortala" }, el("button", { class: "dugme ana-d buyuk-d", onclick: () => seslendir(s.ses, "tr", { hiz: 0.85 }) }, "🔊 Dinle")) : null,
        el("h2", { class: "ortala" }, s.soru),
        sec);
      if (s.ses) setTimeout(() => seslendir(s.ses, "tr", { hiz: 0.85 }), 300);
      karistir(s.secenekler.map((t, j) => [t, j])).forEach(([t, j]) => {
        sec.append(el("button", { class: "secenek", style: s.tur === "dinleme" && /\p{Emoji}/u.test(t) ? { fontSize: "44px" } : {}, onclick: async (e) => {
          sec.querySelectorAll("button").forEach(b => b.disabled = true);
          const dogru = j === s.dogru;
          e.target.classList.add(dogru ? "dogru" : "yanlis");
          cevaplar.push({ seviye: s.seviye, dogru });
          await bekle(700);
          i++;
          i < sorular.length ? soruCiz() : sonuc();
        } }, t));
      });
    };

    const sonuc = async () => {
      const dogru = cevaplar.filter(c => c.dogru).length;
      const seviyeDogru = (sv) => cevaplar.filter(c => c.seviye === sv && c.dogru).length;
      const seviyeToplam = (sv) => cevaplar.filter(c => c.seviye === sv).length;
      // A2 için A1'in %70'i, B1 için ayrıca A2'nin %70'i gerekir
      let seviye = "A0 (yeni başlayan)";
      if (seviyeDogru("A1") / seviyeToplam("A1") >= 0.6) seviye = "A1";
      if (seviye === "A1" && seviyeDogru("A2") / seviyeToplam("A2") >= 0.6) seviye = "A2";
      if (seviye === "A2" && seviyeDogru("B1") / seviyeToplam("B1") >= 0.6) seviye = "B1";
      const kisa = seviye.slice(0, 2) === "A0" ? "A1" : seviye.slice(0, 2);
      yerelYaz("seviye-" + (AS.ogrenci?.id || "misafir"), kisa);
      await sonucKaydet("seviye", "Seviye: " + seviye, dogru, sorular.length, { seviye });
      const oneriler = {
        "A0": ["Kelime Kartları ile sınıf eşyaları ve günlük ifadelerden başla.", "Canlı derste altyazıları kendi dilinde takip et.", "Dil Koçu'nda “Sınıfta Tanışma” senaryosunu dene."],
        "A1": ["Dil Koçu'nda “Kantinde Alışveriş” ve “Teneffüste Oyun” senaryolarını tamamla.", "Telaffuz Atölyesi'nde ı, ö, ü seslerini çalış.", "Ders metinlerini A1 seviyesinde sadeleştirilmiş oku."],
        "A2": ["“Kütüphanede”, “Revirde” ve “Okulda Yol Sorma” senaryolarını dene.", "Ders terimleri kartlarını (matematik, fen) çalış.", "Ders metinlerini A2 seviyesinde oku, zor kelimeleri not al."],
        "B1": ["Serbest sohbette her gün 10 dakika konuş.", "Tekerlemelerle telaffuzunu geliştir.", "Ders metinlerini B1 seviyesinde veya orijinal hâliyle okumayı dene."]
      }[kisa === "A1" && seviye.startsWith("A0") ? "A0" : kisa];
      alan.innerHTML = "";
      konfeti();
      alan.append(el("div", { class: "ortala yigin" },
        el("div", { style: { fontSize: "60px" } }, "🎯"),
        el("h2", {}, "Türkçe seviyen: ", el("span", { class: "rozet mavi", style: { fontSize: "22px" } }, seviye)),
        el("div", { class: "soluk" }, `${sorular.length} sorudan ${dogru} doğru`),
        el("div", { class: "izgara uc" }, ...["A1", "A2", "B1"].map(sv => el("div", { class: "kart istatistik" }, el("div", { class: "sayi" }, `${seviyeDogru(sv)}/${seviyeToplam(sv)}`), el("div", { class: "soluk" }, sv + " soruları"))))),
        el("h3", {}, "📌 Sana önerilerimiz"),
        el("ul", {}, oneriler.map(o => el("li", {}, o))),
        el("button", { class: "dugme", onclick: () => { i = 0; cevaplar.length = 0; soruCiz(); } }, "🔄 Tekrar çöz"));
    };

    alan.append(el("div", { class: "ortala yigin" },
      el("div", { style: { fontSize: "60px" } }, "🎯"),
      el("h2", {}, "Türkçe seviyeni öğrenelim!"),
      el("p", { class: "soluk" }, "15 soru: resimli kelime, dinleme, dil bilgisi ve okuma. Yaklaşık 5 dakika sürer. Sonunda Avrupa Dil Çerçevesi'ne (A1-A2-B1) göre seviyen ve sana özel çalışma önerileri gösterilir."),
      dil !== "tr" ? el("p", { class: "soluk", dir: rtlMi(dil) ? "rtl" : "ltr" }, "…") : null,
      el("button", { class: "dugme ana-d buyuk-d", onclick: soruCiz }, "Başla ▶")));
    if (dil !== "tr") {
      const p = alan.querySelector("p[dir]");
      cevir("Türkçe seviyeni öğrenelim! Soruları dikkatlice oku ve dinle.", dil).then(c => { p.textContent = c.metin || ""; });
    }
  }
};

// ---------------------------------------------------------------------------
// Kelime testi: aynı kelime seti ile önce ön test, 1 hafta pratik sonrası son test
// ---------------------------------------------------------------------------
AS.sayfalar.kelimetesti = {
  baslik: "Kelime Testi (Ön / Son)", ikon: "📝",
  async ciz(kap) {
    ogrenciGerekli(kap);
    const s = AS.sozluk;
    let dil = ogrenciDili();
    if (!s.diller[dil]) dil = "en";
    const katSec = el("select", {}, ...s.kategoriler.filter(k => s.kelimeler.filter(w => w.kat === k.id).length >= 4)
      .map(k => el("option", { value: k.id }, `${k.ikon} ${k.ad}`)));
    const turSec = el("select", {}, el("option", { value: "on-test" }, "Ön test (uygulamayı kullanmadan önce)"), el("option", { value: "son-test" }, "Son test (uygulamayı kullandıktan sonra)"));
    const yontemSec = el("select", {}, el("option", { value: "resim" }, "Resme bak, Türkçesini seç"), el("option", { value: "dinle" }, "Türkçesini dinle, resmi seç"), el("option", { value: "ceviri" }, "Kendi dilindeki kelimenin Türkçesini seç"));
    const alan = el("div", { class: "kart yigin", style: { marginTop: "16px" } });

    // Önceki ön test yapılmışsa aynı kategoriyi öner
    if (AS.ogrenci) {
      try {
        const sn = await api("/api/sonuclar?ogrenci=" + AS.ogrenci.id);
        const sonOn = sn.filter(x => x.tur === "on-test").pop();
        if (sonOn?.detay?.kategori) { katSec.value = sonOn.detay.kategori; turSec.value = "son-test"; }
      } catch { /* yok say */ }
    }

    kap.append(el("div", { class: "kart yigin" },
      el("p", { class: "soluk", style: { margin: 0 } }, "Projenin etkisini ölçmek için: öğrenci uygulamayı kullanmadan önce bir kategoride ön test çözer; bir hafta boyunca kartlar, kamera ve koç ile çalıştıktan sonra aynı kategoride son test çözer. Sonuçlar Rapor sayfasında grafik olarak karşılaştırılır."),
      el("div", { class: "izgara uc" },
        el("label", { class: "alan" }, el("span", {}, "Kelime seti"), katSec),
        el("label", { class: "alan" }, el("span", {}, "Test türü"), turSec),
        el("label", { class: "alan" }, el("span", {}, "Soru tipi"), yontemSec)),
      el("button", { class: "dugme ana-d", onclick: () => this.basla(alan, katSec.value, turSec.value, yontemSec.value, dil) }, "Testi başlat ▶")), alan);
    alan.classList.add("gizli");
  },

  basla(alan, kat, tur, yontem, dil) {
    alan.classList.remove("gizli");
    const s = AS.sozluk;
    const havuz = s.kelimeler.filter(k => k.kat === kat);
    const sorular = karistir(havuz).slice(0, 10);
    let i = 0, dogru = 0;
    const detay = [];
    const d = dilBilgi(dil);

    const soru = () => {
      const k = sorular[i];
      const yanlislar = karistir(havuz.filter(x => x.tr !== k.tr && x.emoji !== k.emoji)).slice(0, 3);
      const secenekler = karistir([k, ...yanlislar]);
      alan.innerHTML = "";
      const sec = el("div", { class: "secenekler" });
      let ust;
      if (yontem === "resim") ust = [el("div", { class: "soru-emoji" }, k.emoji), el("h2", { class: "ortala" }, "Bu nedir?")];
      else if (yontem === "dinle") {
        ust = [el("div", { class: "ortala" }, el("button", { class: "dugme ana-d buyuk-d", onclick: () => seslendir(k.tr, "tr") }, "🔊 Dinle")), el("h2", { class: "ortala" }, "Duyduğun kelimeyi seç")];
        setTimeout(() => seslendir(k.tr, "tr"), 300);
      } else ust = [el("div", { class: "ortala", style: { fontSize: "40px", fontWeight: 700 }, dir: d.rtl ? "rtl" : "ltr" }, k[dil] || k.en), el("h2", { class: "ortala" }, "Türkçesi hangisi?")];
      alan.append(el("div", { class: "satir ara" }, el("span", { class: "rozet mavi" }, `${tur === "on-test" ? "Ön test" : "Son test"} · ${i + 1}/${sorular.length}`), el("span", { class: "rozet yesil" }, `✔ ${dogru}`)), ...ust, sec);
      for (const sc of secenekler) {
        sec.append(el("button", { class: "secenek", style: yontem === "dinle" ? { fontSize: "40px" } : {}, onclick: async (e) => {
          sec.querySelectorAll("button").forEach(b => b.disabled = true);
          const ok = sc.tr === k.tr;
          if (ok) dogru++;
          detay.push({ kelime: k.tr, dogru: ok });
          e.target.classList.add(ok ? "dogru" : "yanlis");
          if (!ok) [...sec.children].find(b => b.dataset.tr === k.tr)?.classList.add("dogru");
          await bekle(ok ? 600 : 1300);
          i++;
          i < sorular.length ? soru() : bitir();
        }, "data-tr": sc.tr }, yontem === "dinle" ? sc.emoji : sc.tr));
      }
    };

    const bitir = async () => {
      const katAd = s.kategoriler.find(k => k.id === kat)?.ad || kat;
      await sonucKaydet(tur, katAd, dogru, sorular.length, { kategori: kat, yontem, kelimeler: detay });
      alan.innerHTML = "";
      if (dogru >= sorular.length * 0.7) konfeti();
      alan.append(el("div", { class: "ortala yigin" },
        el("div", { class: "puan-daire", style: { borderColor: "var(--primary)", color: "var(--primary)" } }, `${dogru}/${sorular.length}`),
        el("h2", {}, tur === "on-test" ? "Ön test tamamlandı!" : "Son test tamamlandı!"),
        el("p", { class: "soluk" }, AS.ogrenci ? "Sonuç kaydedildi. Rapor sayfasında karşılaştırmayı görebilirsiniz." : "Misafir modunda sonuç kaydedilmedi."),
        el("div", { class: "satir", style: { justifyContent: "center" } }, ...detay.map(x => el("span", { class: "rozet " + (x.dogru ? "yesil" : "kirmizi") }, (x.dogru ? "✔ " : "✘ ") + x.kelime))),
        el("div", { class: "satir", style: { justifyContent: "center" } },
          el("a", { class: "dugme", href: "#kartlar" }, "🃏 Kartlarla çalış"), el("a", { class: "dugme ana-d", href: "#rapor" }, "📊 Rapora git"))));
    };
    soru();
  }
};
