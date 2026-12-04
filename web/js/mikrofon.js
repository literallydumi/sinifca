// Mikrofon kaynağı: tahta ve öğretmen telefonu aynı modülü kullanır.
//  • Ses seviyesini ölçer (gürültü tabanını öğrenir → sinyal/gürültü oranı).
//  • Tarayıcı destekliyorsa konuşmayı yazıya döker (tr-TR).
//  • Her şeyi sunucudaki Ses Hakemi'ne bildirir; hakem birden çok mikrofon
//    arasından en net sesi seçer ve cümleyi doğrular.
// Yazıya dökemeyen tarayıcılarda (ör. Pardus'taki Firefox) yalnızca ses ölçer:
// bu durumda mikrofon "doğrulama mikrofonu" olur.
"use strict";

class MikrofonKaynagi {
  constructor({ ad, tur = "telefon", olay = () => {} }) {
    this.ad = ad;
    this.tur = tur;
    this.olay = olay;               // olay(tur, veri): durum | ara | son | seviye | hata
    this.id = yerelOku("mikId." + tur, "") || (tur + "-" + Math.random().toString(36).slice(2, 10));
    yerelYaz("mikId." + tur, this.id);
    this.acik = false;
    this.tanima = null;
    this.tanimaVar = sesTanimaVarMi();
    this.akim = null; this.ses = null; this.analiz = null;
    this.taban = null;              // gürültü tabanı (dBFS)
    this.db = -100; this.snr = 0; this.konusuyor = false;
    this.konusmaToplam = 0; this.konusmaSayi = 0;
    this.sonAra = 0; this.hataSayisi = 0;
  }

  async baslat() {
    if (this.acik) return;
    this.acik = true;
    await this.metreAc();
    if (this.tanimaVar) this.tanimaAc();
    this.nabizZaman = setInterval(() => this.nabiz(), 300);
    this.nabiz();
    this.olay("durum", this.durumYazisi());
  }

  durdur() {
    this.acik = false;
    clearInterval(this.nabizZaman);
    clearInterval(this.olcumZaman);
    try { this.tanima?.stop(); } catch { /* yok say */ }
    this.tanima = null;
    this.metreKapat();
    this.olay("durum", "Durduruldu.");
  }

  durumYazisi() {
    if (this.tanimaVar && this.analiz) return "🔴 Dinliyorum — ses kalitesi ölçülüyor.";
    if (this.tanimaVar) return "🔴 Dinliyorum.";
    if (this.analiz) return "👂 Bu tarayıcı yazıya dökemiyor; doğrulama mikrofonu olarak sesi dinliyor.";
    return "⚠️ Mikrofon açılamadı.";
  }

  // ---------------------------------------------------------- ses ölçümü
  async metreAc() {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      this.akim = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false }
      });
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ses = new AC();
      const kaynak = this.ses.createMediaStreamSource(this.akim);
      this.analiz = this.ses.createAnalyser();
      this.analiz.fftSize = 2048;
      kaynak.connect(this.analiz);
      const tampon = new Float32Array(this.analiz.fftSize);
      this.olcumZaman = setInterval(() => {
        this.analiz.getFloatTimeDomainData(tampon);
        let t = 0;
        for (let i = 0; i < tampon.length; i++) t += tampon[i] * tampon[i];
        const db = 10 * Math.log10(t / tampon.length + 1e-12);
        this.db = db;
        // Gürültü tabanı: sessizliğe hızlı iner, konuşmaya çok yavaş çıkar.
        if (this.taban === null || db < this.taban) this.taban = this.taban === null ? db : this.taban + (db - this.taban) * 0.3;
        else this.taban += (db - this.taban) * 0.004;
        const fark = db - this.taban;
        this.snr = Math.max(0, Math.min(1, fark / 30));
        this.konusuyor = fark > 10 && db > -60;
        if (this.konusuyor) { this.konusmaToplam += this.snr; this.konusmaSayi++; }
        this.olay("seviye", { snr: this.snr, konusuyor: this.konusuyor, db });
      }, 100);
    } catch (e) {
      this.analiz = null;
      this.olay("hata", "Ses ölçümü açılamadı: " + (e.message || e.name));
    }
  }

  metreKapat() {
    clearInterval(this.olcumZaman);
    try { this.akim?.getTracks().forEach(t => t.stop()); } catch { /* yok say */ }
    try { this.ses?.close(); } catch { /* yok say */ }
    this.akim = this.ses = this.analiz = null;
    this.taban = null; this.snr = 0; this.konusuyor = false;
  }

  // ---------------------------------------------------------- konuşma tanıma
  tanimaAc() {
    const r = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    r.lang = "tr-TR"; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onresult = (e) => {
      this.hataSayisi = 0;
      let ara = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          const t = res[0].transcript.trim();
          if (t) this.sonGonder(t.charAt(0).toLocaleUpperCase("tr-TR") + t.slice(1), res[0].confidence);
        } else ara += res[0].transcript;
      }
      if (ara) {
        this.olay("ara", ara);
        const simdi = Date.now();
        if (simdi - this.sonAra > 450) { this.sonAra = simdi; this.gonder({ metin: ara, son: false }); }
      }
    };
    r.onerror = (e) => {
      if (e.error === "audio-capture" && this.analiz) {
        // Bazı telefonlar mikrofonu aynı anda iki işe vermez: ölçümü bırak, tanıma sürsün.
        this.metreKapat();
        this.olay("hata", "Bu telefon ses ölçümüne izin vermedi; yalnızca tanıma güveni kullanılacak.");
      } else if (e.error === "network" && this.tur !== "tahta") {
        this.hataSayisi++;  // telefonda internet anlık gidip gelebilir: denemeye devam
        this.olay("hata", "Ses tanıma için telefonun internet bağlantısı gerekli (mobil veri veya Wi-Fi).");
      } else if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "network") {
        // Yazıya dökme kullanılamıyor (izin yok ya da tarayıcı desteklemiyor, ör. Chromium):
        // ses ölçümü varsa doğrulama mikrofonu olarak devam et.
        this.tanimaVar = false;
        try { r.onend = null; r.stop(); } catch { /* yok say */ }
        this.tanima = null;
        this.olay("hata", e.error === "network"
          ? "Yazıya dökme için internet gerekli (ya da bu tarayıcı desteklemiyor)."
          : "Konuşma tanıma izni verilmedi.");
        if (!this.analiz) { this.durdur(); return; }
        this.olay("durum", this.durumYazisi());
        this.nabiz();
      } else if (e.error !== "no-speech" && e.error !== "aborted") {
        this.hataSayisi++;
      }
    };
    // Tarayıcı dinlemeyi kendiliğinden keser; ders boyunca yeniden başlat.
    r.onend = () => {
      if (!this.acik || this.tanima !== r) return;
      setTimeout(() => { if (this.acik && this.tanima === r) { try { r.start(); } catch { /* yok say */ } } }, this.hataSayisi > 3 ? 1500 : 150);
    };
    this.tanima = r;
    try { r.start(); } catch { /* zaten açık */ }
  }

  sonGonder(metin, guven) {
    const snr = this.konusmaSayi ? this.konusmaToplam / this.konusmaSayi : -1;
    this.konusmaToplam = 0; this.konusmaSayi = 0;
    this.olay("son", metin);
    this.gonder({ metin, son: true, guven: guven || 0, snr });
  }

  async gonder(govde) {
    govde.kaynak = this.id;
    try { await api("/api/canli/metin", { govde }); }
    catch (e) { if (govde.son) this.olay("hata", "Gönderilemedi: " + e.message); }
  }

  nabiz() {
    if (!this.acik) return;
    api("/api/mik/durum", {
      govde: { id: this.id, ad: this.ad, tur: this.tur, tanima: !!(this.tanimaVar && this.tanima), seviye: this.snr, konusuyor: this.konusuyor }
    }).catch(() => {});
  }
}

// Mikrofon listesi kartı: tahta ve telefonda canlı seviye çubukları.
function mikrofonListesiCiz(kutu, veri, benimId) {
  const liste = veri?.liste || [];
  kutu.replaceChildren();
  if (!liste.length) { kutu.append(el("div", { class: "soluk kucuk" }, "Henüz bağlı mikrofon yok.")); return; }
  for (const m of liste) {
    kutu.append(el("div", { class: "mik-satir" + (m.lider ? " lider" : "") },
      el("span", { class: "mik-ad" }, (m.tur === "tahta" ? "🖥️ " : "📱 ") + m.ad + (m.id === benimId ? " (bu cihaz)" : "")),
      el("span", { class: "mik-cubuk", title: "Sinyal/gürültü" },
        el("span", { style: { width: Math.round((m.seviye || 0) * 100) + "%" }, class: m.konusuyor ? "konusuyor" : "" })),
      el("span", { class: "rozet " + (m.tanima ? "mavi" : "") }, m.tanima ? "🎤 yazıya döküyor" : "👂 doğruluyor"),
      m.gonderim ? el("span", { class: "soluk kucuk" }, `🏆 ${m.kazanma}/${m.gonderim}` + (m.puan ? ` · ${m.puan} puan` : "")) : null,
      m.lider ? el("span", { class: "rozet yesil" }, "şu an seçili") : null));
  }
}

// Parça altındaki küçük kaynak/doğrulama etiketi.
function kaynakEtiketi(k) {
  if (!k) return null;
  const d = k.dogrulama === "metin" ? `✅ ${k.adaylar} mikrofon aynı cümleyi duydu`
    : k.dogrulama === "ses" ? `✅ ${k.dogrulayan.join(", ")} sesi doğruladı`
    : k.dogrulama === "yok" ? "⚠️ diğer mikrofonlar duymadı" : "";
  return el("div", { class: "kaynak-etiket" }, `${k.tur === "tahta" ? "🖥️" : "📱"} ${k.ad} · ${k.puan} puan`, d ? " · " + d : "");
}
