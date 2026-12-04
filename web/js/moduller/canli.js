// Canlı Ders Çevirisi: konuşma -> metin -> çeviri -> tahta ve öğrenci ekranları
"use strict";

AS.sayfalar.canli = {
  baslik: "Canlı Ders Çevirisi", ikon: "🎙️",
  durum: null,

  async ciz(kap) {
    const st = this.durum = {
      dinliyor: false, tanima: null, akis: null, parcalar: [],
      diller: yerelOku("tahtaDilleri", ["ar", "fa"]), anlamadimSayisi: 0, tahta: null, sonAra: ""
    };

    // ---- Sol: kontrol paneli
    const mikrofon = el("button", { class: "mikrofon", title: "Dinlemeyi başlat / durdur", "aria-label": "Mikrofon" }, "🎙️");
    const durumYazi = el("div", { class: "soluk" }, "Tahta mikrofonunu açmak için 🎙️ düğmesine basın.");
    const seviye = el("span");
    const seviyeCubugu = el("span", { class: "mik-cubuk", title: "Tahta mikrofonu ses seviyesi" }, seviye);
    const mikListe = el("div", { class: "yigin" });
    const araMetin = el("div", { class: "ara-metin" });
    const elleMetin = el("input", { type: "text", placeholder: "…ya da cümleyi buraya yazıp Enter'a basın" });
    elleMetin.addEventListener("keydown", (e) => { if (e.key === "Enter" && elleMetin.value.trim()) { this.gonder(elleMetin.value.trim(), true); elleMetin.value = ""; } });

    const dilKutulari = el("div", { class: "satir" });
    for (const [kod, d] of Object.entries(AS.sozluk.tumDiller)) {
      const cb = el("input", { type: "checkbox", value: kod, checked: st.diller.includes(kod) });
      cb.onchange = () => {
        st.diller = [...dilKutulari.querySelectorAll("input:checked")].map(i => i.value);
        yerelYaz("tahtaDilleri", st.diller);
        api("/api/canli/tahta", { govde: { diller: st.diller } }).catch(() => {});
      };
      dilKutulari.append(el("label", { class: "rozet", style: { cursor: "pointer" } }, cb, `${d.bayrak} ${d.ad}`));
    }

    const dokum = el("div", { class: "dokum", "aria-live": "polite" });
    const anahtarKutu = el("div");
    const bildirimler = el("div", { class: "yigin" }, el("div", { class: "soluk kucuk" }, "Henüz bildirim yok."));
    const bagliKutu = el("div", { class: "soluk kucuk" }, "Bağlı öğrenci yok.");
    const qrKutu = el("div", { class: "qr" });
    const adresYazi = el("div", { class: "kucuk" });

    st.ui = { mikrofon, durumYazi, araMetin, dokum, anahtarKutu, bildirimler, bagliKutu, dilKutulari, seviye, mikListe };

    mikrofon.onclick = () => st.dinliyor ? this.durdur(true) : this.baslat();

    const telefonKart = this.telefonKarti(mikListe);

    kap.append(
      !sesTanimaVarMi() && !(AS.bilgi.telefonAdresleri || []).length ? sesTanimaUyarisi() : null,
      telefonKart,
      el("div", { class: "izgara iki" },
        el("div", { class: "kart yigin" },
          el("h2", {}, "1. Öğretmen konuşur"),
          el("div", { class: "satir" }, mikrofon, el("div", { style: { flex: 1 } }, durumYazi, seviyeCubugu, araMetin)),
          elleMetin,
          el("h3", {}, "Tahtada gösterilecek diller"),
          dilKutulari,
          el("div", { class: "satir" },
            el("button", { class: "dugme ana-d", onclick: () => this.tahtaAc() }, "🖥️ Akıllı tahtada tam ekran"),
            el("button", { class: "dugme", onclick: () => { if (confirm("Ders dökümü silinsin mi?")) api("/api/canli/temizle", { govde: {} }); } }, "🧹 Temizle"),
            el("a", { class: "dugme", href: "/api/canli/dokum.txt?dil=" + (st.diller[0] || "ar"), download: "" }, "💾 Ders notunu indir")
          )
        ),
        el("div", { class: "kart yigin" },
          el("h2", {}, "2. Öğrenciler bağlanır"),
          el("p", { class: "soluk kucuk", style: { margin: 0 } }, "Öğrenciler aynı Wi-Fi ağındaki telefon veya tabletlerinden QR kodu okutup kendi dillerini seçer. Altyazılar anında ekranlarına gelir; anlamadıkları yerde \"Anlamadım\" düğmesine basarlar."),
          el("div", { class: "satir", style: { alignItems: "flex-start" } }, qrKutu, el("div", { style: { flex: 1, minWidth: "180px" } }, adresYazi, el("h3", { style: { marginTop: "10px" } }, "Bağlı öğrenciler"), bagliKutu)),
          el("h3", {}, "🙋 Anlamadım bildirimleri"),
          bildirimler
        )
      ),
      el("div", { class: "kart", style: { marginTop: "16px" } },
        el("div", { class: "satir ara" }, el("h2", {}, "3. Canlı döküm ve çeviriler"), el("span", { class: "soluk kucuk" }, "Dersin anahtar kelimeleri otomatik bulunur")),
        anahtarKutu, dokum)
    );

    // QR kod ve adres
    const adresler = AS.bilgi.agAdresleri || [];
    if (adresler.length) {
      const url = adresler[0] + "/ogrenci.html";
      const qr = qrcode(0, "M"); qr.addData(url); qr.make();
      qrKutu.innerHTML = qr.createImgTag(5, 8);
      qrKutu.querySelector("img").alt = "Öğrenci bağlantısı QR kodu";
      adresYazi.append(el("div", { class: "soluk" }, "Bağlantı adresi:"), el("strong", { style: { fontSize: "18px", wordBreak: "break-all" } }, url));
      if (adresler.length > 1) adresYazi.append(el("div", { class: "soluk kucuk" }, "Diğer adresler: " + adresler.slice(1).map(a => a + "/ogrenci.html").join(", ")));
    } else {
      qrKutu.classList.add("gizli");
      adresYazi.append(el("div", { class: "bilgi uyari" }, "Bilgisayar bir ağa bağlı görünmüyor. Öğrenci cihazlarının bağlanması için okul Wi-Fi ağına bağlanın."));
    }

    await api("/api/canli/tahta", { govde: { diller: st.diller } }).catch(() => {});
    const g = await api("/api/canli/gecmis").catch(() => ({ parcalar: [] }));
    for (const p of g.parcalar || []) this.parcaEkle(p);
    if (g.durum) this.durumGuncelle(g.durum);

    // Sunucu olay akışı
    st.akis = new EventSource("/api/canli/akis?rol=ogretmen");
    st.akis.onmessage = (e) => this.olay(JSON.parse(e.data));

    // Tahta mikrofonu daha önce açıldıysa (izin verilmişse) otomatik aç: telefon eklenince doğrulama hazır olsun.
    if (yerelOku("tahtaMikAcik", false)) this.baslat();
  },

  // Öğretmen telefonu (mikrofon) eşleştirme QR kodu ve tahta köşe altyazısı kontrolü
  telefonKarti(mikListe) {
    const adresler = AS.bilgi.telefonAdresleri || [];
    const ov = AS.bilgi.overlay || {};
    const qrKutu = el("div", { class: "qr" });
    const sag = el("div", { class: "yigin", style: { flex: 1, minWidth: "240px" } });
    if (adresler.length) {
      const qr = qrcode(0, "M"); qr.addData(adresler[0]); qr.make();
      qrKutu.innerHTML = qr.createImgTag(4, 8);
      qrKutu.querySelector("img").alt = "Öğretmen telefonu QR kodu";
    } else qrKutu.classList.add("gizli");

    sag.append(
      el("ol", { class: "kucuk", style: { margin: 0, paddingLeft: "18px" } },
        el("li", {}, "Telefonunuzu okul Wi-Fi'ına bağlayın ve bu QR kodu kamerayla okutun (Android: Chrome, iPhone: Safari)."),
        el("li", {}, "\"Bağlantınız gizli değil\" uyarısında ", el("b", {}, "Gelişmiş → Devam et"), " deyin (okul içi güvenli bağlantı, bir kez sorulur)."),
        el("li", {}, "Büyük mikrofon düğmesine basın, mikrofona izin verin ve dersi anlatın. Çeviri tahtanın köşesinde belirir."),
        el("li", {}, "Birden fazla telefon eklenebilir. Tahtanın mikrofonu da açıksa ", el("b", {}, "Ses Hakemi"), " her cümlede en net duyan mikrofonu seçer ve cümleyi ikinci mikrofonla doğrular.")),
      adresler.length ? el("div", { class: "soluk kucuk", style: { wordBreak: "break-all" } }, adresler[0].replace(/\?k=.*/, "")) :
        el("div", { class: "bilgi uyari" }, "Tahta bir ağa bağlı görünmüyor. Telefonun bağlanabilmesi için tahtayı okul ağına bağlayın.")
    );

    // Sıkı doğrulama: tahta mikrofonu konuşma duymadıysa telefondan gelen cümle yayınlanmaz.
    const sikiCb = el("input", { type: "checkbox", style: { width: "auto" } });
    sikiCb.onchange = () => api("/api/mik/ayar", { govde: { sikiDogrulama: sikiCb.checked } }).catch(e => bildir(e.message));
    const sikiKutu = el("label", { class: "satir kucuk", title: "Sınıfın dışından gönderilen metinleri engeller" }, sikiCb, "Sıkı doğrulama (tahta duymadıysa yayınlama)");
    this.durum.ui_siki = sikiCb;
    api("/api/mik").then(v => { mikrofonListesiCiz(mikListe, v, yerelOku("mikId.tahta", "")); sikiCb.checked = !!v.sikiDogrulama; }).catch(() => {});

    // Köşe altyazısı (Pardus/Linux tahtalar)
    const ovDurum = el("span", { class: "rozet " + (ov.acik ? "yesil" : "") }, ov.acik ? "köşe altyazısı açık" : "köşe altyazısı kapalı");
    const ovAyar = async (degisen) => { try { await api("/api/overlay", { govde: degisen }); bildir("Altyazı güncellendi"); } catch (e) { bildir(e.message); } };
    const konumSec = el("select", { "aria-label": "Altyazı konumu", onchange: (e) => ovAyar({ konum: e.target.value }) },
      ...[["sag-alt", "↘ Sağ alt"], ["sol-alt", "↙ Sol alt"], ["sag-ust", "↗ Sağ üst"], ["sol-ust", "↖ Sol üst"], ["alt-orta", "↓ Alt orta"], ["ust-orta", "↑ Üst orta"]]
        .map(([v, t]) => el("option", { value: v }, t)));
    const renkSec = el("select", { "aria-label": "Altyazı rengi", onchange: (e) => ovAyar({ renk: e.target.value }) },
      ...[["otomatik", "🎨 Otomatik (arka plana göre)"], ["koyu", "⬛ Koyu"], ["acik", "⬜ Açık"], ["kontrast", "🟨 Yüksek kontrast"], ["mavi", "🟦 Mavi"], ["yesil", "🟩 Yeşil"], ["seffaf", "🔲 Saydam (gölgeli yazı)"]]
        .map(([v, t]) => el("option", { value: v }, t)));
    api("/api/overlay").then(o => { konumSec.value = o.konum; renkSec.value = o.renk; }).catch(() => {});

    const ovKutu = ov.destek === false
      ? el("div", { class: "soluk kucuk" }, "Köşe altyazı penceresi Pardus/Linux tahtalarda çalışır. Windows'ta \"Akıllı tahtada tam ekran\" düğmesini kullanın.")
      : el("div", { class: "yigin" },
        el("div", { class: "satir" }, ovDurum,
          el("button", { class: "dugme mini", onclick: async () => {
            try { await api("/api/overlay/baslat", { govde: {} }); ovDurum.textContent = "köşe altyazısı açık"; ovDurum.className = "rozet yesil"; }
            catch (e) { bildir(e.message); }
          } }, "📺 Köşe altyazısını aç / göster")),
        el("div", { class: "satir" }, konumSec, renkSec),
        el("div", { class: "soluk kucuk" }, "Altyazı penceresini parmağınızla sürükleyebilir, sağ tıklayarak (ya da basılı tutarak) ayarlarını değiştirebilirsiniz."));

    return el("div", { class: "kart yigin", style: { marginBottom: "16px" } },
      el("div", { class: "satir ara" }, el("h2", {}, "📱 Mikrofon ekle"), el("span", { class: "rozet mavi" }, "QR ile")),
      el("p", { class: "soluk kucuk", style: { margin: 0 } }, "Tahtanın mikrofonu sınıfın arkasından iyi duymaz. Telefonunuz yakanızda/cebinizde mikrofon olur; söyledikleriniz tahtanın köşesinde seçtiğiniz dilde altyazı olarak görünür, ders içeriği kapanmaz."),
      el("div", { class: "satir", style: { alignItems: "flex-start" } }, qrKutu, sag),
      el("div", { class: "satir ara" }, el("h3", {}, "🎚️ Mikrofonlar ve Ses Hakemi"), sikiKutu),
      mikListe,
      el("h3", {}, "📺 Tahtadaki köşe altyazısı"),
      ovKutu);
  },

  kapat() {
    const st = this.durum;
    if (!st) return;
    this.durdur();
    st.akis?.close();
    st.tahta?.remove();
  },

  olay(o) {
    const st = this.durum;
    if (o.tur === "parca") this.parcaEkle(o.veri);
    else if (o.tur === "mikrofonlar") {
      mikrofonListesiCiz(st.ui.mikListe, o.veri, st.mik?.id);
      if (st.ui_siki) st.ui_siki.checked = !!o.veri.sikiDogrulama;
    }
    else if (o.tur === "ara") { st.ui.araMetin.textContent = o.veri.tr; if (st.tahta) st.tahta.querySelector(".t-ara").textContent = o.veri.tr; }
    else if (o.tur === "durum") this.durumGuncelle(o.veri);
    else if (o.tur === "temizle") { st.parcalar = []; st.ui.dokum.innerHTML = ""; st.ui.anahtarKutu.innerHTML = ""; this.tahtaGuncelle(); }
    else if (o.tur === "anlamadim") {
      st.anlamadimSayisi++;
      if (st.anlamadimSayisi === 1) st.ui.bildirimler.innerHTML = "";
      const parca = st.parcalar.find(p => p.id === o.veri.parcaId);
      st.ui.bildirimler.prepend(el("div", { class: "bildirim" },
        el("strong", {}, `${dilBilgi(o.veri.dil).bayrak} ${o.veri.ad || "Bir öğrenci"}`), ` anlamadığını bildirdi (${o.veri.zaman})`,
        parca ? el("div", { class: "kucuk soluk" }, "“" + parca.tr + "”") : null));
      bildir(`🙋 ${o.veri.ad || "Bir öğrenci"} anlamadığını bildirdi`);
      if (st.tahta) {
        const b = st.tahta.querySelector(".t-bildirim");
        b.textContent = `🙋 ${o.veri.ad || "Bir öğrenci"} tekrar istiyor`;
        setTimeout(() => { b.textContent = ""; }, 6000);
      }
    }
  },

  durumGuncelle(d) {
    const st = this.durum, ui = st.ui;
    // Diller öğretmen telefonundan değiştirilmiş olabilir: kutuları eşitle.
    if (Array.isArray(d.tahtaDilleri) && d.tahtaDilleri.length && d.tahtaDilleri.join() !== st.diller.join()) {
      st.diller = d.tahtaDilleri;
      yerelYaz("tahtaDilleri", st.diller);
      for (const cb of ui.dilKutulari?.querySelectorAll("input") || []) cb.checked = st.diller.includes(cb.value);
      this.tahtaGuncelle?.();
    }
    const og = d.ogrenciler || [];
    ui.bagliKutu.innerHTML = "";
    if (!og.length) ui.bagliKutu.textContent = "Bağlı öğrenci yok.";
    for (const o of og) ui.bagliKutu.append(el("span", { class: "rozet mavi", style: { margin: "2px" } }, `${dilBilgi(o.dil).bayrak} ${o.ad || "İsimsiz"}`));
  },

  parcaEkle(p) {
    const st = this.durum;
    if (st.parcalar.some(x => x.id === p.id)) return;
    st.parcalar.push(p);
    st.ui.araMetin.textContent = "";
    const cevBloklar = Object.entries(p.ceviriler || {}).map(([dil, c]) => {
      const d = dilBilgi(dil);
      if (!c.metin) return el("div", { class: "cev" }, el("span", { class: "dil-etiket" }, d.bayrak + " " + d.ad),
        c.anahtarlar?.length ? anahtarCipleri(c.anahtarlar, dil) : el("span", { class: "soluk kucuk" }, "⚠️ çeviri yok (internet bağlantısını kontrol edin)"));
      return el("div", { class: "cev", dir: d.rtl ? "rtl" : "ltr" }, el("span", { class: "dil-etiket" }, d.bayrak + " " + d.ad), c.metin);
    });
    st.ui.dokum.append(el("div", { class: "parca" },
      el("div", { class: "satir ara" }, el("span", { class: "tr" }, p.tr), el("span", { class: "soluk kucuk" }, p.zaman)), cevBloklar, kaynakEtiketi(p.kaynak)));
    st.ui.dokum.scrollTop = st.ui.dokum.scrollHeight;
    // Anahtar kelimeler (ders boyunca birikir)
    for (const k of p.anahtarlar || []) {
      if (st.ui.anahtarKutu.querySelector(`[data-tr="${CSS.escape(k.tr)}"]`)) continue;
      const ceviri = st.diller.filter(d => k[d]).map(d => k[d]).join(" · ");
      st.ui.anahtarKutu.append(el("span", { class: "anahtar", "data-tr": k.tr }, `${k.emoji} ${k.tr}`, ceviri ? el("span", { class: "soluk" }, "→ " + ceviri) : null));
    }
    this.tahtaGuncelle();
  },

  async gonder(metin, son) {
    try { await api("/api/canli/metin", { govde: { metin, son } }); }
    catch (e) { if (son) bildir("Gönderilemedi: " + e.message); }
  },

  // Tahtanın kendi mikrofonu: Ses Hakemi'ne katılır. Tarayıcı yazıya dökemiyorsa
  // (Pardus'taki Firefox gibi) yalnızca sesi ölçerek telefonun cümlelerini doğrular.
  async baslat() {
    const st = this.durum;
    if (!navigator.mediaDevices?.getUserMedia && !sesTanimaVarMi()) { bildir("Bu tarayıcı mikrofona erişemiyor."); return; }
    st.mik = new MikrofonKaynagi({
      ad: "Tahta", tur: "tahta",
      olay: (tur, v) => {
        if (tur === "durum") st.ui.durumYazi.textContent = v;
        else if (tur === "hata") st.ui.durumYazi.textContent = "⚠️ " + v;
        else if (tur === "ara") st.ui.araMetin.textContent = v;
        else if (tur === "seviye") st.ui.seviye.style.width = Math.round(v.snr * 100) + "%";
      }
    });
    st.dinliyor = true;
    st.ui.mikrofon.classList.add("dinliyor");
    st.ui.mikrofon.textContent = "⏹️";
    yerelYaz("tahtaMikAcik", true);
    await st.mik.baslat();
    if (!st.mik.analiz && !st.mik.tanima) this.durdur();
  },

  durdur(kullanici) {
    const st = this.durum;
    if (!st) return;
    st.dinliyor = false;
    st.mik?.durdur();
    st.mik = null;
    if (kullanici) yerelYaz("tahtaMikAcik", false);
    if (st.ui) {
      st.ui.mikrofon.classList.remove("dinliyor");
      st.ui.mikrofon.textContent = "🎙️";
      st.ui.durumYazi.textContent = "Tahta mikrofonu kapalı. Açmak için 🎙️ düğmesine basın.";
      st.ui.seviye.style.width = "0";
    }
  },

  tahtaAc() {
    const st = this.durum;
    if (st.tahta) return;
    st.tahta = el("div", { class: "tahta" },
      el("div", { class: "ust-cubuk" },
        el("span", {}, "🎓 Canlı Ders Çevirisi"),
        el("span", { class: "t-bildirim", style: { color: "#ffc078" } }),
        el("span", { class: "satir" },
          el("button", { class: "dugme mini", onclick: () => st.dinliyor ? this.durdur(true) : this.baslat() }, "🎙️ Başlat/Durdur"),
          el("button", { class: "dugme mini", onclick: () => { document.fullscreenElement && document.exitFullscreen(); st.tahta.remove(); st.tahta = null; } }, "✖ Kapat"))),
      el("div", { class: "alan" }, el("div", { class: "anahtarlar" }), el("div", { class: "t-tr" }), el("div", { class: "t-ara" }), el("div", { class: "t-ceviriler yigin" })));
    document.body.append(st.tahta);
    st.tahta.requestFullscreen?.().catch(() => {});
    document.addEventListener("fullscreenchange", function kapandi() {
      if (!document.fullscreenElement) document.removeEventListener("fullscreenchange", kapandi);
    });
    this.tahtaGuncelle();
  },

  tahtaGuncelle() {
    const st = this.durum;
    if (!st?.tahta) return;
    const son = st.parcalar[st.parcalar.length - 1];
    st.tahta.querySelector(".t-tr").textContent = son ? son.tr : "Öğretmen konuşmaya başladığında altyazılar burada görünecek.";
    const kap = st.tahta.querySelector(".t-ceviriler");
    kap.innerHTML = "";
    if (son) {
      for (const dil of st.diller) {
        const c = son.ceviriler?.[dil];
        if (!c) continue;
        const d = dilBilgi(dil);
        kap.append(el("div", { class: "t-cev", dir: c.metin && d.rtl ? "rtl" : "ltr" }, el("span", { class: "etiket" }, d.bayrak + " " + d.ad),
          c.metin || (c.anahtarlar?.length ? anahtarCipleri(c.anahtarlar, dil) : "…")));
      }
    }
    const ak = st.tahta.querySelector(".anahtarlar");
    ak.innerHTML = "";
    for (const k of (son?.anahtarlar || []).slice(0, 6)) {
      ak.append(el("span", { class: "anahtar" }, `${k.emoji} ${k.tr} → ${st.diller.map(d => k[d]).filter(Boolean).join(" · ")}`));
    }
  }
};
