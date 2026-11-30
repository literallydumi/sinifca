// Etkileşimli Dil Koçu: senaryolu (çevrimdışı) ve yapay zekâlı (serbest) sesli sohbet
"use strict";

// Öğrencinin cevabı beklenen anahtar kelimelerden birini içeriyor mu?
// Türkçe ekler ve küçük yazım/ses tanıma hataları tolere edilir.
function cevapEslestir(cevap, beklenenler) {
  const n = " " + sadeHarf(cevap) + " ";
  const kelimeler = n.trim().split(" ");
  const hedefler = beklenenler.map(b => [b, sadeHarf(b)]).filter(([, h]) => h);
  // 1) Tam kelime / ifade ("süt" cevabında "su" eşleşmesin diye önce tam eşleşme)
  for (const [b, h] of hedefler) if (n.includes(" " + h + " ")) return b;
  // 2) Ek almış kelime: "kitaplar", "suriyeliyim"
  for (const [b, h] of hedefler) if (h.length >= 3 && n.includes(" " + h)) return b;
  // 3) Kelime içinde geçen ek kalıpları: "liyim", "den geldim"
  for (const [b, h] of hedefler) if (h.length >= 4 && n.includes(h)) return b;
  // 4) Ses tanımanın küçük hataları: kelime başında 1 harf fark
  for (const [b, h] of hedefler) {
    if (h.length < 5 || h.includes(" ")) continue;
    for (const k of kelimeler) if (k.length >= h.length - 1 && levenshtein(k.slice(0, h.length), h) <= 1) return b;
  }
  return null;
}

function nezaketVarMi(cevap) {
  const n = sadeHarf(cevap);
  return /\b(lutfen|tesekkur|sag ol|sagol|rica|merhaba|gunaydin|iyi gunler|kolay gelsin)/.test(n);
}

AS.sayfalar.koc = {
  baslik: "Dil Koçu (Sohbet Robotu)", ikon: "🤖",
  st: null,

  async ciz(kap) {
    const dil = ogrenciDili();
    this.st = { senaryo: null, adim: 0, gecmis: [], yildiz: 0, deneme: 0, dil, mod: "senaryo" };
    const seviye = yerelOku("seviye-" + (AS.ogrenci?.id || "misafir"), "A1");

    const sekmeler = el("div", { class: "sekmeler" });
    const govde = el("div");
    const sekmeCiz = (mod) => {
      this.st.mod = mod;
      sekmeler.querySelectorAll("button").forEach(b => b.classList.toggle("aktif", b.dataset.mod === mod));
      govde.innerHTML = "";
      if (mod === "senaryo") this.senaryoListesi(govde);
      else this.sohbetEkrani(govde, null, seviye);
    };
    sekmeler.append(
      el("button", { "data-mod": "senaryo", onclick: () => sekmeCiz("senaryo") }, "🎭 Okul senaryoları"),
      el("button", { "data-mod": "serbest", onclick: () => sekmeCiz("serbest") }, "💬 Serbest sohbet" + (AS.bilgi.yzHazir ? " (YZ)" : ""))
    );
    kap.append(
      el("div", { class: "bilgi", style: { marginBottom: "14px" } },
        "Koç Türkçe konuşur; altında senin dilinde çevirisi görünür. Cevabını 🎙️ ile söyle veya yaz. ",
        "Doğru ve kibar cevaplar ⭐ kazandırır!"),
      !sesTanimaVarMi() ? sesTanimaUyarisi() : null,
      sekmeler, govde);
    sekmeCiz("senaryo");
  },

  senaryoListesi(kap) {
    const izgara = el("div", { class: "izgara uc" });
    for (const s of SENARYOLAR) {
      izgara.append(el("button", { class: "kart senaryo-kart", onclick: () => { kap.innerHTML = ""; this.sohbetEkrani(kap, s); } },
        el("div", { style: { fontSize: "36px" } }, s.ikon),
        el("h3", { style: { margin: "6px 0" } }, s.ad, " ", el("span", { class: "rozet mavi" }, s.seviye)),
        el("div", { class: "soluk kucuk" }, s.aciklama)));
    }
    kap.append(izgara);
  },

  sohbetEkrani(kap, senaryo, seviye = "A1") {
    const st = this.st;
    Object.assign(st, { senaryo, adim: 0, gecmis: [], yildiz: 0, deneme: 0 });
    const sohbet = el("div", { class: "sohbet", "aria-live": "polite" });
    const giris = el("input", { type: "text", placeholder: "Cevabını yaz veya mikrofona bas…" });
    const mik = el("button", { class: "dugme yuvarlak ana-d", title: "Konuş", "aria-label": "Konuş" }, "🎙️");
    const ipucuD = el("button", { class: "dugme" }, "💡 İpucu");
    const yildizYazi = el("span", { class: "yildizlar buyuk" }, "");
    const ilerleme = el("div", { class: "ilerleme", style: { flex: 1 } }, el("div", { style: { width: "0%" } }));
    const seviyeSec = el("select", { style: { width: "auto" } }, ...["A1", "A2", "B1"].map(s => el("option", { value: s, selected: s === seviye }, "Seviye " + s)));
    st.ui = { sohbet, giris, yildizYazi, ilerleme, seviyeSec };

    const gonder = async (metin) => {
      metin = metin.trim();
      if (!metin) return;
      giris.value = "";
      await this.ogrenciMesaji(metin);
    };
    giris.addEventListener("keydown", (e) => { if (e.key === "Enter") gonder(giris.value); });
    mik.onclick = async () => {
      mik.classList.add("kirmizi"); mik.textContent = "⏺️";
      try {
        const r = await birKezDinle("tr-TR", { araSonuc: (t) => { giris.value = t; } });
        await gonder(r.metin);
      } catch (e) { bildir(e.message); }
      finally { mik.classList.remove("kirmizi"); mik.textContent = "🎙️"; }
    };
    ipucuD.onclick = () => this.ipucu();

    kap.append(el("div", { class: "kart yigin" },
      el("div", { class: "satir ara" },
        el("h2", { style: { margin: 0 } }, senaryo ? `${senaryo.ikon} ${senaryo.ad}` : "💬 Serbest sohbet"),
        el("div", { class: "satir" }, senaryo ? null : seviyeSec, yildizYazi,
          el("button", { class: "dugme", onclick: () => { kap.innerHTML = ""; if (senaryo) this.senaryoListesi(kap); else this.sohbetEkrani(kap, null, seviyeSec.value); } }, senaryo ? "↩ Senaryolar" : "🔄 Yeniden başla"))),
      senaryo ? el("div", { class: "satir" }, el("span", { class: "soluk kucuk" }, "İlerleme"), ilerleme) : null,
      sohbet,
      el("div", { class: "satir" }, mik, el("div", { style: { flex: 1, minWidth: "200px" } }, giris),
        el("button", { class: "dugme ana-d", onclick: () => gonder(giris.value) }, "Gönder"), ipucuD)
    ));

    if (senaryo) this.kocKonus(senaryo.adimlar[0].koc);
    else if (AS.bilgi.yzHazir) this.yzYanit();
    else {
      kap.prepend(el("div", { class: "bilgi uyari", style: { marginBottom: "12px" } },
        "Yapay zekâ anahtarı girilmediği için basit sohbet modu çalışıyor. Öğretmeniniz Ayarlar sayfasından Claude API anahtarı girerse koç her konuda, seviyene uygun sohbet eder ve hatalarını düzeltir."));
      this.kocKonus("Merhaba! Ben Dil Koçu. Bugün nasılsın?");
    }
  },

  async kocKonus(metin, { ceviri, duzeltme, ipucu } = {}) {
    const st = this.st;
    st.gecmis.push({ rol: "koc", metin });
    const d = dilBilgi(st.dil);
    const cevKutu = el("div", { class: "alt", dir: d.rtl ? "rtl" : "ltr" }, ceviri || "…");
    const balon = el("div", { class: "balon koc" },
      el("div", { class: "satir" }, el("span", { style: { flex: 1 } }, "🤖 " + metin), sesDugmesi(metin, "tr")),
      st.dil !== "tr" ? cevKutu : null,
      ipucu ? el("div", { class: "alt soluk" }, "💡 Örnek: " + ipucu) : null);
    if (duzeltme) {
      st.ui.sohbet.append(el("div", { class: "balon koc" }, el("div", { class: "duzeltme" }, "✏️ Şöyle söyleyebilirsin: ", el("strong", {}, duzeltme), " ", sesDugmesi(duzeltme, "tr"))));
    }
    st.ui.sohbet.append(balon);
    st.ui.sohbet.scrollTop = st.ui.sohbet.scrollHeight;
    seslendir(metin, "tr");
    if (!ceviri && st.dil !== "tr") {
      const c = await cevir(metin, st.dil);
      if (c.metin) cevKutu.textContent = c.metin;
      else { cevKutu.textContent = ""; cevKutu.dir = "ltr"; cevKutu.append(c.anahtarlar?.length ? anahtarCipleri(c.anahtarlar, st.dil) : "(çeviri için internet gerekli)"); }
    }
  },

  ogrenciBalonu(metin) {
    const st = this.st;
    st.gecmis.push({ rol: "ogrenci", metin });
    st.ui.sohbet.append(el("div", { class: "balon ogr" }, metin));
    st.ui.sohbet.scrollTop = st.ui.sohbet.scrollHeight;
  },

  async ogrenciMesaji(metin) {
    const st = this.st;
    this.ogrenciBalonu(metin);
    if (!st.senaryo) {
      if (AS.bilgi.yzHazir) return this.yzYanit();
      const kural = SERBEST_KURALLAR.find(k => cevapEslestir(metin, k.bekle));
      return this.kocKonus(kural ? kural.yanit : "Çok güzel! Biraz daha anlatır mısın?");
    }
    const adim = st.senaryo.adimlar[st.adim];
    const eslesen = cevapEslestir(metin, adim.bekle);
    if (eslesen) {
      let puan = st.deneme === 0 ? 2 : 1;
      if (nezaketVarMi(metin)) { puan++; bildir("🌟 Kibar konuştun! +1 yıldız"); }
      st.yildiz += puan;
      st.deneme = 0;
      st.ui.yildizYazi.textContent = "⭐ " + st.yildiz;
      const tepki = adim.tepki.startsWith("{x}")
        ? adim.tepki.replace("{x}", eslesen.charAt(0).toLocaleUpperCase("tr-TR") + eslesen.slice(1))
        : adim.tepki.replace("{x}", eslesen);
      st.adim++;
      st.ui.ilerleme.firstChild.style.width = (st.adim / st.senaryo.adimlar.length * 100) + "%";
      if (adim.son || st.adim >= st.senaryo.adimlar.length) {
        await this.kocKonus(tepki);
        return this.senaryoBitti();
      }
      return this.kocKonus(tepki + " " + st.senaryo.adimlar[st.adim].koc);
    }
    st.deneme++;
    if (st.deneme >= 2) {
      return this.kocKonus("Sorun değil! Şöyle diyebilirsin: “" + adim.ornek + "” Şimdi sen söyle.", {});
    }
    return this.kocKonus("Hmm, tam anlayamadım. Tekrar dener misin? " + adim.koc);
  },

  ipucu() {
    const st = this.st;
    if (st.senaryo) {
      const adim = st.senaryo.adimlar[st.adim];
      if (!adim) return;
      st.ui.giris.value = adim.ornek;
      seslendir(adim.ornek, "tr");
      cevir(adim.ornek, st.dil).then(c => c.metin && bildir("💡 " + c.metin, 5000));
    } else {
      const son = [...st.gecmis].reverse().find(m => m.ipucu);
      st.ui.giris.value = son?.ipucu || "Ben iyiyim, teşekkür ederim.";
    }
  },

  async yzYanit() {
    const st = this.st;
    const bekle = el("div", { class: "balon koc soluk" }, "🤖 yazıyor…");
    st.ui.sohbet.append(bekle);
    try {
      const y = await api("/api/yz/sohbet", { govde: {
        gecmis: st.gecmis.map(m => ({ rol: m.rol, metin: m.metin })),
        seviye: st.ui.seviyeSec.value, anaDil: st.dil, ad: AS.ogrenci?.ad || "", senaryo: ""
      } });
      bekle.remove();
      if (st.gecmis.some(m => m.rol === "ogrenci")) {
        st.yildiz += y.yildiz || 0;
        st.ui.yildizYazi.textContent = "⭐ " + st.yildiz;
      }
      await this.kocKonus(y.yanit, { ceviri: y.ceviri, duzeltme: y.duzeltme, ipucu: y.ipucu });
      st.gecmis[st.gecmis.length - 1].ipucu = y.ipucu;
      const ogrMesaj = st.gecmis.filter(m => m.rol === "ogrenci").length;
      if (ogrMesaj > 0 && ogrMesaj % 5 === 0) sonucKaydet("sohbet", "Serbest sohbet (YZ)", st.yildiz, ogrMesaj * 3, { mesaj: ogrMesaj });
    } catch (e) {
      bekle.remove();
      st.ui.sohbet.append(el("div", { class: "bilgi uyari" }, "Yapay zekâya ulaşılamadı: " + e.message));
    }
  },

  async senaryoBitti() {
    const st = this.st;
    const enCok = st.senaryo.adimlar.length * 3;
    konfeti();
    st.ui.sohbet.append(el("div", { class: "bilgi basari" },
      el("strong", {}, `🏆 Tebrikler! “${st.senaryo.ad}” senaryosunu tamamladın.`), ` Toplam ⭐ ${st.yildiz} yıldız.`));
    st.ui.sohbet.scrollTop = st.ui.sohbet.scrollHeight;
    await sonucKaydet("sohbet", st.senaryo.ad, st.yildiz, enCok, { senaryo: st.senaryo.id });
  }
};
