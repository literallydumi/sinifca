// Kültür ve Dil Elçisi: Türk öğrenciler arkadaşlarının dilinden selamlaşmayı öğrenir
"use strict";

AS.sayfalar.kultur = {
  baslik: "Kültür ve Dil Elçisi", ikon: "🤝",
  async ciz(kap) {
    let secili = 0;
    const sekmeler = el("div", { class: "sekmeler" });
    const govde = el("div");
    const puanKey = "elci-puan";
    let puan = yerelOku(puanKey, 0);
    const puanYazi = el("span", { class: "rozet altin" }, `🏅 Elçi puanı: ${puan}`);

    const ciz = () => {
      const k = KULTUR[secili];
      const d = dilBilgi(k.dil);
      govde.innerHTML = "";
      govde.append(el("div", { class: "izgara iki" },
        el("div", { class: "kart" },
          el("h2", {}, `${k.bayrak} ${d.ad} öğren — arkadaşını kendi dilinde selamla!`),
          el("div", { class: "tablo-kap" }, el("table", { class: "tablo" },
            el("tr", {}, el("th", {}, "Türkçe"), el("th", {}, d.ad), el("th", {}, "Okunuşu"), el("th", {})),
            ...k.ifadeler.map(([tr, yerel, okunus]) => el("tr", {},
              el("td", {}, tr),
              el("td", { dir: d.rtl ? "rtl" : "ltr", style: { fontSize: "20px" } }, yerel),
              el("td", {}, el("em", {}, okunus)),
              el("td", {}, sesVarMi(d.ses) ? sesDugmesi(yerel, k.dil) : el("span", { class: "soluk kucuk", title: "Bu dil için bilgisayarda ses paketi yok" }, "—")))))),
          el("div", { class: "satir", style: { marginTop: "12px" } },
            el("button", { class: "dugme ana-d", onclick: () => this.mini(govde, k) }, "🎲 Mini sınav"))),
        el("div", { class: "kart yigin" },
          el("h2", {}, `🌍 ${k.ulke} hakkında`),
          el("ul", {}, k.bilgi.map(b => el("li", { style: { marginBottom: "8px" } }, b))),
          el("div", { class: "bilgi" }, "💡 Etkinlik önerisi: Bu hafta yabancı uyruklu arkadaşını kendi dilinde “Günaydın” diyerek selamla. O da sana Türkçe cevap versin! Böylece ikiniz de birbirinizin dilini öğrenirsiniz."),
          el("h3", {}, "⭐ Ortak kelimeler"),
          el("p", { class: "soluk kucuk", style: { margin: 0 } }, "Bu kelimeler Türkçede ve bu dilde benzer söylenir:"),
          el("div", { class: "satir" }, AS.sozluk.kelimeler.filter(w => (w.ortak || "").split(",").includes(k.dil)).map(w =>
            el("span", { class: "anahtar" }, `${w.emoji} ${w.tr} = `, el("span", { dir: d.rtl ? "rtl" : "ltr" }, w[k.dil])))))
      ));
    };

    KULTUR.forEach((k, i) => sekmeler.append(el("button", { class: i === 0 ? "aktif" : "", onclick: (e) => {
      secili = i; sekmeler.querySelectorAll("button").forEach(b => b.classList.remove("aktif")); e.target.classList.add("aktif"); ciz();
    } }, `${k.bayrak} ${dilBilgi(k.dil).ad}`)));

    kap.append(
      el("div", { class: "bilgi", style: { marginBottom: "14px" } },
        el("strong", {}, "Çift yönlü iletişim köprüsü: "), "Uyum yalnızca yabancı uyruklu öğrencinin Türkçe öğrenmesiyle olmaz. Bu modülde Türk öğrenciler de arkadaşlarının dilinden selamlaşma ve teşekkür etmeyi, kültürlerinden ilginç bilgileri öğrenir. ",
        puanYazi),
      sekmeler, govde);
    this.puanEkle = (n) => { puan += n; yerelYaz(puanKey, puan); puanYazi.textContent = `🏅 Elçi puanı: ${puan}`; };
    ciz();
  },

  mini(govde, k) {
    const d = dilBilgi(k.dil);
    const sorular = karistir(k.ifadeler).slice(0, 4);
    let i = 0, dogru = 0;
    const panel = el("div", { class: "kart yigin", style: { marginTop: "16px" } });
    govde.append(panel);
    const soru = () => {
      const [tr, yerel] = sorular[i];
      const secenekler = karistir([sorular[i], ...karistir(k.ifadeler.filter(x => x[0] !== tr)).slice(0, 2)]);
      panel.innerHTML = "";
      const sec = el("div", { class: "secenekler" });
      panel.append(el("h3", {}, `Soru ${i + 1}/${sorular.length}: “${tr}” ${d.ad} nasıl söylenir?`), sec);
      for (const [t2, y2, o2] of secenekler) {
        sec.append(el("button", { class: "secenek", onclick: async (e) => {
          sec.querySelectorAll("button").forEach(b => b.disabled = true);
          const ok = t2 === tr;
          e.target.classList.add(ok ? "dogru" : "yanlis");
          if (ok) { dogru++; this.puanEkle(5); }
          if (sesVarMi(d.ses)) seslendir(yerel, k.dil);
          await bekle(1100);
          i++;
          if (i < sorular.length) soru();
          else {
            panel.innerHTML = "";
            panel.append(el("h3", {}, `🏅 ${sorular.length} sorudan ${dogru} doğru!`), el("p", {}, dogru === sorular.length ? "Harika! Artık gerçek bir Dil Elçisisin." : "Güzel! Tekrar deneyerek elçi puanını artırabilirsin."));
            if (dogru === sorular.length) konfeti();
          }
        } }, el("div", { dir: d.rtl ? "rtl" : "ltr", style: { fontSize: "22px" } }, y2), el("div", { class: "soluk kucuk" }, o2)));
      }
    };
    soru();
    panel.scrollIntoView({ behavior: "smooth" });
  }
};
