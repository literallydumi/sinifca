// Kamera ile Nesne Tanıma (Teachable Machine modeli) -> Türkçe + ana dil + seslendirme
"use strict";

function betikYukle(src) {
  return new Promise((coz, reddet) => {
    if (document.querySelector(`script[src="${src}"]`)) return coz();
    const s = el("script", { src });
    s.onload = coz; s.onerror = () => reddet(new Error(src + " yüklenemedi"));
    document.head.append(s);
  });
}

AS.sayfalar.kamera = {
  baslik: "Kamera ile Nesne Tanıma", ikon: "📷",
  st: null,

  async ciz(kap) {
    const dil = ogrenciDili();
    const st = this.st = { model: null, kamera: null, calisiyor: false, sonEtiket: "", sabitSayac: 0, sonSoylenen: "", sonZaman: 0, dil, gorulen: new Set() };

    const urlKutu = el("input", { type: "text", placeholder: "https://teachablemachine.withgoogle.com/models/XXXXXXX/", value: yerelOku("tmUrl", "") });
    const dosyaKutu = el("input", { type: "file", multiple: true, accept: ".json,.bin" });
    const durum = el("div", { class: "soluk" }, "Model yüklenmedi.");
    const kameraAlan = el("div", { class: "kamera-alan" }, el("div", { class: "ortala", style: { color: "#aaa", paddingTop: "45%" } }, "Kamera kapalı"));
    const tahminler = el("div", { class: "yigin" });
    const tanimaKart = el("div", { class: "kart tanima-kart" }, el("div", { class: "soluk" }, "Kameraya bir eşya gösterin…"));
    const esik = el("input", { type: "range", min: 50, max: 99, value: 85 });
    const dilSec = dilSecici(dil);
    dilSec.onchange = () => { st.dil = dilSec.value; st.sonSoylenen = ""; };
    st.ui = { durum, kameraAlan, tahminler, tanimaKart, esik };

    const yukleD = el("button", { class: "dugme ana-d" }, "📥 Modeli yükle");
    yukleD.onclick = async () => {
      yukleD.disabled = true;
      try { await this.modelYukle(urlKutu.value.trim(), dosyaKutu.files); yerelYaz("tmUrl", urlKutu.value.trim()); }
      catch (e) { durum.textContent = "❌ " + e.message; }
      finally { yukleD.disabled = false; }
    };

    kap.append(el("div", { class: "izgara iki" },
      el("div", { class: "kart yigin" },
        el("h2", {}, "1. Modeli yükle"),
        el("p", { class: "soluk kucuk", style: { margin: 0 } }, "Teachable Machine'de sınıf eşyalarını (kalem, defter, silgi…) tanıyan bir görüntü modeli eğitin. Sınıf adlarını Türkçe yazın (ör. “kalem”). Modeli “Upload (shareable link)” ile paylaşıp bağlantıyı yapıştırın ya da “Download” ile indirdiğiniz 3 dosyayı (model.json, metadata.json, weights.bin) seçin."),
        el("label", { class: "alan" }, el("span", {}, "Model bağlantısı (internet gerekir)"), urlKutu),
        el("label", { class: "alan" }, el("span", {}, "…veya indirilen dosyalar (internetsiz çalışır)"), dosyaKutu),
        el("div", { class: "satir" }, yukleD, el("button", { class: "dugme", onclick: () => this.kameraAc() }, "📷 Kamerayı aç"), el("button", { class: "dugme", onclick: () => this.kapat() }, "⏹ Durdur")),
        durum,
        el("label", { class: "alan" }, el("span", {}, "Çeviri dili"), dilSec),
        el("label", { class: "alan" }, el("span", {}, "Tanıma eşiği (kesinlik %)"), esik),
        el("h3", {}, "Olasılıklar"), tahminler),
      el("div", { class: "yigin" },
        kameraAlan,
        tanimaKart,
        el("div", { class: "bilgi kucuk" }, "Nasıl çalışır? Kamera görüntüsü, evrişimli sinir ağı (MobileNet) tabanlı model ile saniyede birkaç kez sınıflandırılır. Bir eşya 1 saniye boyunca eşiğin üstünde tanınırsa Türkçesi ve çevirisi gösterilip sesli okunur. Görüntü bilgisayardan dışarı gönderilmez."))));

    if (urlKutu.value) durum.textContent = "Kayıtlı model bağlantısı bulundu. “Modeli yükle”ye basın.";
  },

  async modelYukle(url, dosyalar) {
    const st = this.st;
    st.ui.durum.textContent = "⏳ Yapay zekâ kütüphanesi yükleniyor…";
    await betikYukle("vendor/tf.min.js");
    await betikYukle("vendor/teachablemachine-image.min.js");
    st.ui.durum.textContent = "⏳ Model yükleniyor…";
    if (dosyalar && dosyalar.length >= 3) {
      const bul = (ad) => [...dosyalar].find(f => f.name.toLowerCase().includes(ad));
      const m = bul("model.json"), meta = bul("metadata"), w = bul(".bin");
      if (!m || !meta || !w) throw new Error("model.json, metadata.json ve weights.bin dosyalarının üçünü de seçin.");
      st.model = await tmImage.loadFromFiles(m, w, meta);
    } else if (url) {
      if (!url.endsWith("/")) url += "/";
      st.model = await tmImage.load(url + "model.json", url + "metadata.json");
    } else throw new Error("Model bağlantısı girin veya dosyaları seçin.");
    const siniflar = st.model.getClassLabels();
    st.ui.durum.innerHTML = "";
    st.ui.durum.append("✅ Model hazır. Tanıyabildiği eşyalar: ", ...siniflar.map(s => el("span", { class: "rozet mavi", style: { margin: "2px" } }, s)));
    await this.kameraAc();
  },

  async kameraAc() {
    const st = this.st;
    if (!st.model) { bildir("Önce modeli yükleyin."); return; }
    if (st.calisiyor) return;
    st.kamera = new tmImage.Webcam(320, 320, true);
    try { await st.kamera.setup(); } catch { bildir("Kameraya erişilemedi. İzin verdiğinizden emin olun."); return; }
    await st.kamera.play();
    st.ui.kameraAlan.innerHTML = "";
    st.ui.kameraAlan.append(st.kamera.canvas);
    st.calisiyor = true;
    let son = 0;
    const dongu = async (t) => {
      if (!st.calisiyor) return;
      st.kamera.update();
      if (t - son > 200) { son = t; await this.tahmin(); }
      requestAnimationFrame(dongu);
    };
    requestAnimationFrame(dongu);
  },

  async tahmin() {
    const st = this.st;
    const sonuc = await st.model.predict(st.kamera.canvas);
    sonuc.sort((a, b) => b.probability - a.probability);
    st.ui.tahminler.innerHTML = "";
    for (const p of sonuc.slice(0, 5)) {
      const y = Math.round(p.probability * 100);
      st.ui.tahminler.append(el("div", { class: "tahmin-satir" }, el("span", {}, p.className),
        el("div", { class: "ilerleme" }, el("div", { style: { width: y + "%" } })), el("span", { class: "kucuk" }, y + "%")));
    }
    const enIyi = sonuc[0];
    const esik = st.ui.esik.value / 100;
    if (enIyi.probability >= esik) {
      st.sabitSayac = enIyi.className === st.sonEtiket ? st.sabitSayac + 1 : 0;
      st.sonEtiket = enIyi.className;
      // 5 ardışık tahmin (~1 sn) aynıysa ve yeni bir eşyaysa göster
      if (st.sabitSayac === 5 && (st.sonSoylenen !== enIyi.className || Date.now() - st.sonZaman > 8000)) {
        st.sonSoylenen = enIyi.className; st.sonZaman = Date.now();
        await this.tanindi(enIyi.className);
      }
    } else { st.sabitSayac = 0; st.sonEtiket = ""; }
  },

  async tanindi(etiket) {
    const st = this.st;
    if (/^(arka ?plan|background|bos|boş|hiçbiri|yok)$/i.test(etiket.trim())) return;
    const n = normalize(etiket);
    const k = AS.sozluk.kelimeler.find(x => normalize(x.tr) === n);
    let ceviri = k?.[st.dil];
    if (!ceviri) ceviri = (await cevir(etiket, st.dil)).metin || "";
    const d = dilBilgi(st.dil);
    st.ui.tanimaKart.innerHTML = "";
    st.ui.tanimaKart.append(
      el("div", { style: { fontSize: "70px" } }, k?.emoji || "🔍"),
      el("div", { class: "tr" }, k?.tr || etiket),
      el("div", { class: "yerel", dir: d.rtl ? "rtl" : "ltr" }, ceviri),
      el("div", { class: "satir", style: { justifyContent: "center", marginTop: "8px" } }, sesDugmesi(k?.tr || etiket, "tr", "🔊 Türkçe"), ceviri ? sesDugmesi(ceviri, st.dil, "🔊 " + d.ad) : null));
    sesDurdur();
    seslendir(k?.tr || etiket, "tr", { bitince: () => ceviri && seslendir(ceviri, st.dil) });
    if (!st.gorulen.has(etiket)) {
      st.gorulen.add(etiket);
      sonucKaydet("kamera", "Kamera ile öğrenilen: " + etiket, 1, 1, { kelime: etiket });
    }
  },

  kapat() {
    const st = this.st;
    if (!st) return;
    st.calisiyor = false;
    try { st.kamera?.stop(); } catch { /* yok say */ }
    st.kamera = null;
  }
};
