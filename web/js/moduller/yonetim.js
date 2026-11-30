// Öğrenciler, Rapor, Ayarlar, Hakkında
"use strict";

AS.sayfalar.ogrenciler = {
  baslik: "Öğrenciler", ikon: "👥",
  async ciz(kap) {
    const ad = el("input", { type: "text", placeholder: "Ad veya takma ad", maxlength: 40 });
    const sinif = el("input", { type: "text", placeholder: "Örn. 6-B", maxlength: 10 });
    const dil = dilSecici("ar");
    const liste = el("div", { class: "tablo-kap" });

    const yukle = async () => {
      await ogrencileriYukle();
      liste.innerHTML = "";
      const o = AS.ogrenciListesi;
      if (!o.length) { liste.append(el("p", { class: "soluk" }, "Henüz öğrenci eklenmedi.")); return; }
      liste.append(el("table", { class: "tablo" },
        el("tr", {}, el("th", {}, "Öğrenci"), el("th", {}, "Sınıf"), el("th", {}, "Ana dil"), el("th", {})),
        ...o.map(x => el("tr", {},
          el("td", {}, el("strong", {}, x.ad)), el("td", {}, x.sinif || "—"),
          el("td", {}, `${dilBilgi(x.anaDil).bayrak} ${dilBilgi(x.anaDil).ad}`),
          el("td", { class: "satir" },
            el("button", { class: "dugme mini", onclick: () => { yerelYaz("aktifOgrenci", x.id); location.hash = "#anasayfa"; ogrencileriYukle().then(git); } }, "Seç"),
            el("button", { class: "dugme mini", onclick: async () => {
              if (!confirm(`${x.ad} ve tüm sonuçları silinsin mi?`)) return;
              await api("/api/ogrenciler/" + x.id, { method: "DELETE" });
              if (yerelOku("aktifOgrenci", "") === x.id) yerelYaz("aktifOgrenci", "");
              yukle();
            } }, "🗑️ Sil"))))));
    };

    kap.append(el("div", { class: "kart yigin" },
      el("h2", {}, "➕ Öğrenci ekle"),
      el("div", { class: "izgara uc" },
        el("label", { class: "alan" }, el("span", {}, "Ad"), ad),
        el("label", { class: "alan" }, el("span", {}, "Sınıf"), sinif),
        el("label", { class: "alan" }, el("span", {}, "Ana dili"), dil)),
      el("div", { class: "satir" }, el("button", { class: "dugme ana-d", onclick: async () => {
        try {
          const o = await api("/api/ogrenciler", { govde: { ad: ad.value, sinif: sinif.value, anaDil: dil.value } });
          ad.value = ""; bildir(`${o.ad} eklendi`); yukle();
        } catch (e) { bildir(e.message); }
      } }, "Ekle")),
      el("p", { class: "soluk kucuk", style: { margin: 0 } }, "🔒 Gizlilik: Veriler yalnızca bu bilgisayarda (exe'nin yanındaki AkilliSinifVerileri klasöründe) saklanır. Gerçek ad yerine takma ad kullanabilirsiniz.")),
      el("div", { class: "kart" }, el("h2", {}, "📋 Öğrenci listesi"), liste));
    yukle();
  }
};

// ---------------------------------------------------------------------------
function cubukGrafik(veri, { yukseklik = 240, renkler = ["#adb5bd", "#3b5bdb"], etiketler = ["Ön test", "Son test"] } = {}) {
  // veri: [{ad, degerler:[on, son]}], değerler % olarak
  const genislik = Math.max(760, veri.length * 110);
  const sol = 36, alt = 40, ust = 16;
  const ic = yukseklik - alt - ust;
  const grupG = (genislik - sol) / Math.max(veri.length, 1);
  const cub = Math.min(34, grupG / 3);
  let svg = `<svg viewBox="0 0 ${genislik} ${yukseklik}" role="img" aria-label="Ön test ve son test karşılaştırması">`;
  for (let y = 0; y <= 100; y += 25) {
    const py = ust + ic - ic * y / 100;
    svg += `<line x1="${sol}" x2="${genislik}" y1="${py}" y2="${py}" stroke="currentColor" stroke-opacity=".12"/><text x="${sol - 6}" y="${py + 4}" text-anchor="end">${y}</text>`;
  }
  veri.forEach((g, i) => {
    const x0 = sol + i * grupG + grupG / 2 - cub;
    g.degerler.forEach((v, j) => {
      if (v === null || v === undefined) return;
      const h = ic * v / 100;
      const x = x0 + j * cub;
      svg += `<rect x="${x}" y="${ust + ic - h}" width="${cub - 4}" height="${h}" rx="4" fill="${renkler[j]}"><title>${kacis(g.ad)} — ${etiketler[j]}: %${Math.round(v)}</title></rect>`;
      svg += `<text x="${x + (cub - 4) / 2}" y="${ust + ic - h - 4}" text-anchor="middle">${Math.round(v)}</text>`;
    });
    svg += `<text x="${sol + i * grupG + grupG / 2}" y="${yukseklik - alt + 18}" text-anchor="middle">${kacis(g.ad.length > 14 ? g.ad.slice(0, 13) + "…" : g.ad)}</text>`;
  });
  svg += "</svg>";
  const lejant = el("div", { class: "satir kucuk" }, ...etiketler.map((e, j) => el("span", { class: "satir", style: { gap: "4px" } }, el("span", { style: { width: "12px", height: "12px", borderRadius: "3px", background: renkler[j], display: "inline-block" } }), e)));
  const kap = el("div", { class: "grafik" }, lejant);
  kap.insertAdjacentHTML("beforeend", svg);
  return kap;
}

AS.sayfalar.rapor = {
  baslik: "Gelişim Raporu", ikon: "📊",
  async ciz(kap) {
    const [ogrenciler, sonuclar] = await Promise.all([api("/api/ogrenciler"), api("/api/sonuclar")]);
    const ogr = Object.fromEntries(ogrenciler.map(o => [o.id, o]));
    const yuzde = (s) => s.toplam ? s.puan / s.toplam * 100 : 0;

    // Ön / son test karşılaştırması (öğrenci bazında, en son ön ve son test)
    const karsilastirma = [];
    for (const o of ogrenciler) {
      const on = sonuclar.filter(s => s.ogrenciId === o.id && s.tur === "on-test");
      const son = sonuclar.filter(s => s.ogrenciId === o.id && s.tur === "son-test");
      if (!on.length && !son.length) continue;
      const onS = on[0], sonS = son[son.length - 1];
      karsilastirma.push({ ad: o.ad, o, degerler: [onS ? yuzde(onS) : null, sonS ? yuzde(sonS) : null], onS, sonS });
    }
    const ikisiDe = karsilastirma.filter(k => k.onS && k.sonS);
    const ort = (d) => d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0;
    const onOrt = ort(ikisiDe.map(k => k.degerler[0])), sonOrt = ort(ikisiDe.map(k => k.degerler[1]));
    const telaffuz = sonuclar.filter(s => s.tur === "telaffuz");
    const senaryo = sonuclar.filter(s => s.tur === "sohbet");

    kap.append(
      el("div", { class: "izgara dort" },
        this.istatistik(ogrenciler.length, "Öğrenci"),
        this.istatistik(sonuclar.length, "Toplam etkinlik"),
        this.istatistik(ikisiDe.length ? `%${Math.round(onOrt)} → %${Math.round(sonOrt)}` : "—", "Ön → son test ortalaması"),
        this.istatistik(telaffuz.length ? Math.round(ort(telaffuz.map(yuzde))) : "—", "Ortalama telaffuz puanı"),
        this.istatistik(senaryo.length, "Tamamlanan sohbet")),
      el("div", { class: "kart", style: { marginTop: "16px" } },
        el("div", { class: "satir ara" }, el("h2", {}, "📈 Ön test / son test karşılaştırması"),
          el("div", { class: "satir" },
            el("a", { class: "dugme", href: "/api/rapor.csv" }, "⬇️ Excel'e aktar (CSV)"),
            el("button", { class: "dugme", onclick: () => print() }, "🖨️ Yazdır / PDF"))),
        karsilastirma.length ? cubukGrafik(karsilastirma) : el("p", { class: "soluk" }, "Henüz ön test / son test sonucu yok. “Kelime Testi” sayfasından başlayın."),
        ikisiDe.length ? el("div", { class: "bilgi basari", style: { marginTop: "12px" } },
          `${ikisiDe.length} öğrencinin kelime bilgisi ortalama %${Math.round(onOrt)}'den %${Math.round(sonOrt)}'e çıktı (${sonOrt - onOrt >= 0 ? "+" : ""}${Math.round(sonOrt - onOrt)} puan). `,
          `Örnek: “Uygulamayı kullanmadan önce 10 kelimeden ortalama ${(onOrt / 10).toFixed(1)} tanesini biliyorlardı, son testte ${(sonOrt / 10).toFixed(1)} tanesini bildiler.”`) : null),
      el("div", { class: "kart" }, el("h2", {}, "👤 Öğrenci bazında"), this.ogrenciTablosu(ogrenciler, sonuclar)),
      el("div", { class: "kart" }, el("h2", {}, "🕒 Son etkinlikler"), this.sonEtkinlikler(sonuclar, ogr)));
  },

  istatistik(deger, etiket) {
    return el("div", { class: "kart istatistik" }, el("div", { class: "sayi" }, deger), el("div", { class: "soluk kucuk" }, etiket));
  },

  ogrenciTablosu(ogrenciler, sonuclar) {
    if (!ogrenciler.length) return el("p", { class: "soluk" }, "Öğrenci yok.");
    const yuzde = (s) => s.toplam ? Math.round(s.puan / s.toplam * 100) : 0;
    return el("div", { class: "tablo-kap" }, el("table", { class: "tablo" },
      el("tr", {}, ...["Öğrenci", "Dil", "Seviye", "Ön test", "Son test", "Telaffuz ort.", "Etkinlik"].map(t => el("th", {}, t))),
      ...ogrenciler.map(o => {
        const s = sonuclar.filter(x => x.ogrenciId === o.id);
        const seviye = s.filter(x => x.tur === "seviye").pop();
        const on = s.filter(x => x.tur === "on-test")[0];
        const son = s.filter(x => x.tur === "son-test").pop();
        const tel = s.filter(x => x.tur === "telaffuz");
        return el("tr", {},
          el("td", {}, el("strong", {}, o.ad), o.sinif ? el("span", { class: "soluk" }, " · " + o.sinif) : null),
          el("td", {}, dilBilgi(o.anaDil).bayrak + " " + dilBilgi(o.anaDil).ad),
          el("td", {}, seviye?.detay?.seviye ? el("span", { class: "rozet mavi" }, seviye.detay.seviye) : "—"),
          el("td", {}, on ? `${on.puan}/${on.toplam}` : "—"),
          el("td", {}, son ? el("span", {}, `${son.puan}/${son.toplam} `, on ? el("span", { class: "rozet " + (yuzde(son) >= yuzde(on) ? "yesil" : "kirmizi") }, (yuzde(son) - yuzde(on) >= 0 ? "+" : "") + (yuzde(son) - yuzde(on)) + "%") : null) : "—"),
          el("td", {}, tel.length ? Math.round(tel.reduce((a, b) => a + yuzde(b), 0) / tel.length) : "—"),
          el("td", {}, s.length));
      })));
  },

  sonEtkinlikler(sonuclar, ogr) {
    const son = [...sonuclar].sort((a, b) => b.tarih.localeCompare(a.tarih)).slice(0, 25);
    if (!son.length) return el("p", { class: "soluk" }, "Henüz etkinlik yok.");
    const turAd = { "on-test": "📝 Ön test", "son-test": "📝 Son test", telaffuz: "🗣️ Telaffuz", seviye: "🎯 Seviye", sohbet: "🤖 Sohbet", kamera: "📷 Kamera", oyun: "🧠 Oyun" };
    return el("div", { class: "tablo-kap" }, el("table", { class: "tablo" },
      el("tr", {}, ...["Tarih", "Öğrenci", "Etkinlik", "Başlık", "Puan", ""].map(t => el("th", {}, t))),
      ...son.map(s => el("tr", {},
        el("td", { class: "kucuk" }, new Date(s.tarih).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })),
        el("td", {}, ogr[s.ogrenciId]?.ad || "?"),
        el("td", {}, turAd[s.tur] || s.tur),
        el("td", { class: "kucuk" }, s.baslik),
        el("td", {}, `${s.puan}/${s.toplam}`),
        el("td", {}, el("button", { class: "dugme mini", title: "Sil", onclick: async (e) => { if (confirm("Bu sonuç silinsin mi?")) { await api("/api/sonuclar/" + s.id, { method: "DELETE" }); e.target.closest("tr").remove(); } } }, "🗑️"))))));
  }
};

// ---------------------------------------------------------------------------
AS.sayfalar.ayarlar = {
  baslik: "Ayarlar", ikon: "⚙️",
  async ciz(kap) {
    const a = await api("/api/ayarlar");
    const anahtar = el("input", { type: "password", placeholder: a.apiAnahtariMaske ? "Kayıtlı: " + a.apiAnahtariMaske + " (değiştirmek için yeni anahtar girin)" : "sk-ant-…", autocomplete: "off" });
    const model = el("select", {},
      ...[["claude-opus-5-5", "Claude Opus 5.5 (önerilen, en iyi kalite)"], ["claude-sonnet-5-5", "Claude Sonnet 5.5 (daha hızlı, daha ucuz)"], ["claude-haiku-5-5", "Claude Haiku 5.5 (en hızlı, en ucuz)"]]
        .map(([v, t]) => el("option", { value: v, selected: v === a.model }, t)));
    const cevrimici = el("input", { type: "checkbox", checked: a.cevrimiciCeviri });
    const okul = el("input", { type: "text", value: a.okulAdi || "", placeholder: "Örn. Atatürk Ortaokulu" });
    const varsayilanDil = dilSecici(yerelOku("varsayilanDil", "ar"));
    const sesDurum = el("div", { class: "satir" });

    const kaydet = async (silAnahtar = false) => {
      const govde = { model: model.value, cevrimiciCeviri: cevrimici.checked, okulAdi: okul.value };
      if (silAnahtar) govde.apiAnahtari = "";
      else if (anahtar.value.trim()) govde.apiAnahtari = anahtar.value.trim();
      await api("/api/ayarlar", { govde });
      yerelYaz("varsayilanDil", varsayilanDil.value);
      bildir("Ayarlar kaydedildi");
      await bilgiYukle();
      git();
    };

    kap.append(
      el("div", { class: "kart yigin" },
        el("h2", {}, "🏫 Genel"),
        el("label", { class: "alan" }, el("span", {}, "Okul adı"), okul),
        el("label", { class: "alan" }, el("span", {}, "Misafir modunda varsayılan çeviri dili"), varsayilanDil),
        el("label", { class: "satir" }, cevrimici, "İnternet varsa çevrimiçi çeviri servislerini kullan (kapalıysa yalnızca yerleşik sözlük)")),
      el("div", { class: "kart yigin" },
        el("h2", {}, "🤖 Yapay zekâ (isteğe bağlı)"),
        el("p", { class: "soluk", style: { margin: 0 } }, "Claude API anahtarı girilirse: Dil Koçu her konuda seviyeye uygun serbest sohbet eder ve hataları düzeltir; metinler A1/A2/B1 seviyesine yapay zekâ ile sadeleştirilir; çeviri servisleri yanıt vermezse yapay zekâ çeviri yapar. Anahtar yalnızca bu bilgisayarda saklanır."),
        el("label", { class: "alan" }, el("span", {}, "Claude API anahtarı"), anahtar),
        el("label", { class: "alan" }, el("span", {}, "Model"), model),
        el("div", { class: "satir" },
          el("button", { class: "dugme ana-d", onclick: () => kaydet() }, "💾 Kaydet"),
          a.apiAnahtariMaske ? el("button", { class: "dugme", onclick: () => confirm("API anahtarı silinsin mi?") && kaydet(true) }, "Anahtarı sil") : null)),
      el("div", { class: "kart yigin" },
        el("h2", {}, "🔊 Bu bilgisayardaki sesler"),
        el("p", { class: "soluk kucuk", style: { margin: 0 } }, "Metin okuma için Windows'un sesleri kullanılır. Microsoft Edge'de tüm diller için doğal sesler hazır gelir. Eksik bir dil için: Windows Ayarları → Saat ve dil → Konuşma → Ses ekle."),
        sesDurum,
        el("button", { class: "dugme", onclick: () => seslendir("Merhaba, ben Akıllı Sınıf Asistanı.", "tr") }, "🔊 Türkçe sesi dene")));

    const sesleriGoster = () => {
      sesDurum.innerHTML = "";
      for (const [kod, d] of Object.entries({ tr: { ad: "Türkçe", bayrak: "🇹🇷", ses: "tr-TR" }, ...AS.sozluk.tumDiller })) {
        const var_ = sesVarMi(d.ses);
        sesDurum.append(el("span", { class: "rozet " + (var_ ? "yesil" : "kirmizi") }, `${d.bayrak} ${d.ad} ${var_ ? "✔" : "✘"}`));
      }
    };
    sesleriGoster();
    setTimeout(sesleriGoster, 1200);
  }
};

// ---------------------------------------------------------------------------
AS.sayfalar.hakkinda = {
  baslik: "Proje Hakkında", ikon: "ℹ️",
  async ciz(kap) {
    const tek = (ad, aciklama) => el("tr", {}, el("td", {}, el("strong", {}, ad)), el("td", {}, aciklama));
    kap.append(
      el("div", { class: "kart yigin" },
        el("h2", {}, "🎓 Akıllı Sınıf ve Dil Asistanı"),
        el("p", {}, "Tema: ", el("strong", {}, "Eğitim ve Öğrenmenin Geleceği"), ". Okulumuzdaki yabancı uyruklu öğrencilerin Türkçe dil yetersizliği nedeniyle dersleri anlayamaması ve sosyal uyum sorunu yaşaması problemine yapay zekâ ile çözüm üretir."),
        el("p", { class: "soluk" }, "Sürüm " + (AS.bilgi.surum || "?"))),
      el("div", { class: "kart" },
        el("h2", {}, "🧠 Kullanılan yapay zekâ teknolojileri"),
        el("div", { class: "tablo-kap" }, el("table", { class: "tablo" },
          tek("Konuşma tanıma (ASR)", "Öğretmenin ve öğrencinin Türkçe konuşmasını yazıya döker (Web Speech API, derin öğrenme tabanlı)."),
          tek("Doğal dil işleme / makine çevirisi", "Türkçe cümleleri öğrencinin ana diline çevirir (nöral makine çevirisi + internetsiz yerleşik sözlük)."),
          tek("Metinden sese (TTS)", "Kelimeleri, cümleleri ve çevirileri doğal sesle okur."),
          tek("Görüntü işleme", "Teachable Machine ile eğitilen evrişimli sinir ağı (MobileNet, transfer öğrenme) kameradaki eşyayı tanır."),
          tek("Büyük dil modeli (Claude)", "Seviyeye uygun sohbet eder, hataları kibarca düzeltir, metinleri sadeleştirir."),
          tek("Telaffuz analizi", "Söylenen cümle hedef cümleyle kelime kelime hizalanır (Levenshtein uzaklığı + tanıma güveni)."),
          tek("Okunabilirlik analizi", "Ateşman (1997) Türkçe okunabilirlik formülü ile metin zorluğu ölçülür.")))),
      el("div", { class: "kart" },
        el("h2", {}, "🔒 Gizlilik ve güvenlik"),
        el("ul", {},
          el("li", {}, "Tüm öğrenci verileri yalnızca öğretmen bilgisayarında saklanır; bulut hesabı gerekmez."),
          el("li", {}, "Kamera görüntüsü bilgisayardan dışarı gönderilmez; tanıma tarayıcının içinde yapılır."),
          el("li", {}, "Öğrenci cihazları ağ üzerinden yalnızca altyazıları görebilir; ayarlara ve öğrenci kayıtlarına erişemez."),
          el("li", {}, "Ses tanıma ve çevrimiçi çeviri için konuşma metni ilgili servislere gönderilir; internetsiz modda yalnızca yerleşik sözlük kullanılır."))));
  }
};
