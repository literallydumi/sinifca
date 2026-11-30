// Telaffuz Atölyesi: dinle -> söyle -> kelime kelime analiz
"use strict";

// Hedef cümle ile tanınan metni kelime düzeyinde hizalar (dinamik programlama).
function kelimeHizala(hedef, soylenen) {
  const h = normalize(hedef).split(" ").filter(Boolean);
  const s = normalize(soylenen).split(" ").filter(Boolean);
  const m = h.length, n = s.length;
  const maliyet = (a, b) => 1 - benzerlik(a, b);
  const d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) d[i][0] = i;
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + maliyet(h[i - 1], s[j - 1]) * 1.2);
  }
  // Geri izleme
  const sonuc = [];
  let i = m, j = n;
  while (i > 0) {
    if (j > 0 && Math.abs(d[i][j] - (d[i - 1][j - 1] + maliyet(h[i - 1], s[j - 1]) * 1.2)) < 1e-9) {
      sonuc.unshift({ hedef: h[i - 1], soylenen: s[j - 1], skor: benzerlik(h[i - 1], s[j - 1]) }); i--; j--;
    } else if (j > 0 && Math.abs(d[i][j] - (d[i][j - 1] + 1)) < 1e-9) { j--; }
    else { sonuc.unshift({ hedef: h[i - 1], soylenen: "", skor: 0 }); i--; }
  }
  return sonuc;
}

function telaffuzPuani(hedef, alternatifler) {
  // Ses tanımanın verdiği alternatiflerden hedefe en yakın olanı seç
  let enIyi = null;
  for (const a of alternatifler) {
    const hiza = kelimeHizala(hedef, a.metin);
    const ort = hiza.reduce((t, k) => t + k.skor, 0) / Math.max(hiza.length, 1);
    if (!enIyi || ort > enIyi.ort) enIyi = { hiza, ort, metin: a.metin, guven: a.guven };
  }
  // Puan: kelime doğruluğu (%85) + tanıma güveni (%15)
  const guven = enIyi.guven > 0 ? enIyi.guven : 0.8;
  enIyi.puan = Math.round(Math.min(100, (enIyi.ort * 0.85 + guven * 0.15) * 100));
  return enIyi;
}

AS.sayfalar.telaffuz = {
  baslik: "Telaffuz Atölyesi", ikon: "🗣️",
  async ciz(kap) {
    const dil = ogrenciDili();
    let grupIndex = 0, cumleIndex = 0;
    const hedefKutu = el("div", { class: "hedef-cumle" });
    const cevKutu = el("div", { class: "ortala soluk buyuk" });
    const sonucKutu = el("div", { class: "yigin" });
    const sekmeler = el("div", { class: "sekmeler" });
    const sayac = el("span", { class: "soluk kucuk" });

    const harfleriVurgula = (metin) => {
      const kap = el("span");
      for (const h of metin) kap.append(OZEL_HARFLER.test(h) ? el("span", { class: "ozel-harf" }, h) : h);
      return kap;
    };
    const goster = async () => {
      const g = TELAFFUZ[grupIndex];
      const c = g.cumleler[cumleIndex];
      hedefKutu.innerHTML = ""; hedefKutu.append(harfleriVurgula(c));
      sayac.textContent = `${cumleIndex + 1} / ${g.cumleler.length}`;
      sonucKutu.innerHTML = "";
      cevKutu.textContent = "";
      cevKutu.dir = rtlMi(dil) ? "rtl" : "ltr";
      if (dil !== "tr") { const t = await cevir(c, dil); cevKutu.textContent = t.metin || ""; }
    };
    TELAFFUZ.forEach((g, i) => sekmeler.append(el("button", { class: i === 0 ? "aktif" : "", onclick: (e) => {
      grupIndex = i; cumleIndex = 0;
      sekmeler.querySelectorAll("button").forEach(b => b.classList.remove("aktif")); e.target.classList.add("aktif");
      goster();
    } }, `${g.grup} · ${g.seviye}`)));

    const kaydet = el("button", { class: "dugme ana-d buyuk-d" }, "🎙️ Şimdi sen söyle");
    kaydet.onclick = async () => {
      const hedef = TELAFFUZ[grupIndex].cumleler[cumleIndex];
      kaydet.disabled = true; kaydet.textContent = "⏺️ Dinliyorum…";
      sonucKutu.innerHTML = "";
      try {
        const r = await birKezDinle("tr-TR");
        const p = telaffuzPuani(hedef, r.alternatifler);
        this.sonucGoster(sonucKutu, hedef, p, dil);
        sonucKaydet("telaffuz", hedef, p.puan, 100, { duyulan: p.metin });
      } catch (e) { sonucKutu.append(el("div", { class: "bilgi uyari" }, e.message)); }
      finally { kaydet.disabled = false; kaydet.textContent = "🎙️ Şimdi sen söyle"; }
    };

    const ipuclari = TELAFFUZ_IPUCLARI[dil] || TELAFFUZ_IPUCLARI.en;
    kap.append(
      !sesTanimaVarMi() ? sesTanimaUyarisi() : null,
      sekmeler,
      el("div", { class: "izgara iki" },
        el("div", { class: "kart yigin" },
          el("div", { class: "satir ara" }, el("h2", { style: { margin: 0 } }, "Bu cümleyi söyle"), sayac),
          hedefKutu, cevKutu,
          el("div", { class: "satir", style: { justifyContent: "center" } },
            el("button", { class: "dugme buyuk-d", onclick: () => seslendir(TELAFFUZ[grupIndex].cumleler[cumleIndex], "tr", { hiz: 0.85 }) }, "🔊 Dinle"),
            el("button", { class: "dugme buyuk-d", onclick: () => seslendir(TELAFFUZ[grupIndex].cumleler[cumleIndex], "tr", { hiz: 0.55 }) }, "🐢 Yavaş"),
            kaydet),
          el("div", { class: "satir", style: { justifyContent: "center" } },
            el("button", { class: "dugme", onclick: () => { cumleIndex = (cumleIndex - 1 + TELAFFUZ[grupIndex].cumleler.length) % TELAFFUZ[grupIndex].cumleler.length; goster(); } }, "◀ Önceki"),
            el("button", { class: "dugme", onclick: () => { cumleIndex = (cumleIndex + 1) % TELAFFUZ[grupIndex].cumleler.length; goster(); } }, "Sonraki ▶")),
          sonucKutu),
        el("div", { class: "kart yigin" },
          el("h2", {}, `💡 ${dilBilgi(dil).ad} konuşanlar için ipuçları`),
          el("ul", { class: "yigin", style: { paddingLeft: "20px", margin: 0 } }, ipuclari.map(t => el("li", {}, t))),
          el("p", { class: "soluk kucuk" }, "Turuncu altı çizili harfler (ı, ğ, ş, ç, ö, ü) Türkçeye özgü seslerdir; bunlara özellikle dikkat et."))
      ));
    goster();
  },

  sonucGoster(kap, hedef, p, dil) {
    const renk = p.puan >= 85 ? "var(--accent)" : p.puan >= 60 ? "var(--gold)" : "var(--danger)";
    const mesaj = p.puan >= 85 ? "Harika! Çok net söyledin. 🌟" : p.puan >= 60 ? "İyi gidiyorsun! Kırmızı kelimeleri tekrar dene." : "Hadi bir kez daha! Önce yavaş dinle, sonra söyle.";
    const kelimeler = el("div", { class: "ortala" });
    const zorlar = [];
    for (const k of p.hiza) {
      const sinif = k.skor >= 0.85 ? "dogru" : k.skor >= 0.5 ? "yakin" : "yanlis";
      if (sinif !== "dogru") zorlar.push(k.hedef);
      kelimeler.append(el("span", { class: "kelime-sonuc " + sinif, title: k.soylenen ? "Duyulan: " + k.soylenen : "Duyulmadı" }, k.hedef));
    }
    kap.append(
      el("div", { class: "puan-daire", style: { borderColor: renk, color: renk } }, p.puan),
      el("div", { class: "ortala", style: { fontWeight: 700 } }, mesaj),
      kelimeler,
      el("div", { class: "ortala soluk kucuk" }, "Sistemin duyduğu: “" + p.metin + "”"),
      zorlar.length ? el("div", { class: "satir", style: { justifyContent: "center" } },
        el("span", { class: "soluk kucuk" }, "Tekrar dinle:"), ...zorlar.map(z => el("button", { class: "dugme mini", onclick: () => seslendir(z, "tr", { hiz: 0.6 }) }, "🔊 " + z))) : null
    );
    if (p.puan >= 85) konfeti();
  }
};
