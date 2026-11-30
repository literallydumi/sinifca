"use strict";

AS.sayfalar.anasayfa = {
  baslik: "Ana Sayfa", ikon: "🏠",
  async ciz(kap) {
    const ogr = AS.ogrenci;
    kap.append(el("div", { class: "karsilama" },
      el("h1", {}, ogr ? `Hoş geldin, ${ogr.ad}! 👋` : "Hoş geldiniz! 👋"),
      el("p", {}, "Yapay zekâ destekli bu asistan; derste anlatılanı öğrencinin ana diline anlık çevirir, okul dışında Türkçe konuşma ve telaffuz pratiği yaptırır, Türk ve yabancı uyruklu öğrencileri birbirinin diliyle tanıştırır.")
    ));

    const moduller = [
      ["canli", "Öğretmenin konuşmasını yazıya döker, Arapça, Farsça, Rusça ve başka dillere çevirip tahtaya ve öğrenci telefonlarına yansıtır."],
      ["koc", "Kantin, kütüphane ve revir gibi okul senaryolarında sesli konuşma pratiği. Yapay zekâ ile serbest sohbet."],
      ["telaffuz", "Türkçe cümleyi dinle, sen söyle; sistem kelime kelime puan versin ve ana diline göre ipucu versin."],
      ["kartlar", "Sınıf eşyaları ve ders terimleri: resimli, sesli, 5 dilde kartlar ve hafıza oyunu."],
      ["kamera", "Teachable Machine ile eğittiğiniz modeli yükleyin: kameraya gösterilen eşyanın Türkçesini ve çevirisini söylesin."],
      ["sadelestir", "Ders metnini öğrencinin anlayacağı sade Türkçeye indirger, okunabilirlik puanı hesaplar."],
      ["seviye", "15 soruluk sınavla öğrencinin Türkçe seviyesini (A1-A2-B1) belirler."],
      ["kelimetesti", "Uygulamanın etkisini ölçmek için ön test / son test yapar."],
      ["rapor", "Öğrencilerin gelişimini grafiklerle gösterir; Excel'e aktarılabilir."],
      ["kultur", "Türk öğrenciler, arkadaşlarının dilinde selamlaşmayı ve kültürünü öğrenir."]
    ];
    const izgara = el("div", { class: "izgara uc", style: { marginTop: "18px" } });
    for (const [id, aciklama] of moduller) {
      const s = AS.sayfalar[id];
      izgara.append(el("a", { class: "kart modul-kart", href: "#" + id },
        el("div", { class: "ikon" }, s.ikon), el("h3", {}, s.baslik), el("p", {}, aciklama)));
    }
    kap.append(izgara);

    const ipuclari = el("div", { class: "kart", style: { marginTop: "18px" } },
      el("h2", {}, "🚀 Hızlı başlangıç"),
      el("ol", {},
        el("li", {}, "Öğrenciler sayfasından yabancı uyruklu öğrencilerinizi ve ana dillerini ekleyin."),
        el("li", {}, "Her öğrenciye önce Seviye Tespiti ve Kelime Testi (ön test) yaptırın."),
        el("li", {}, "Derste Canlı Ders Çevirisi'ni açın; öğrenciler telefonlarından QR kodu okutarak altyazıları kendi dillerinde izlesin."),
        el("li", {}, "Öğrenciler Dil Koçu, Telaffuz ve Kelime Kartları ile pratik yapsın; bir hafta sonra son testi yapıp Rapor'dan gelişimi görün.")
      ),
      !sesTanimaVarMi() ? sesTanimaUyarisi() : null
    );
    kap.append(ipuclari);
  }
};
