// Metin Sadeleştirici: Ateşman okunabilirlik formülü + kural tabanlı sadeleştirme + (varsa) YZ
"use strict";

function cumlelereBol(metin) {
  return String(metin).replace(/\s+/g, " ").trim()
    .split(/(?<=[.!?…])\s+(?=[A-ZÇĞİÖŞÜ0-9"“'(])/u).map(c => c.trim()).filter(Boolean);
}
function kelimeler(metin) { return (String(metin).match(/[\p{L}\p{N}']+/gu) || []); }

// Ateşman (1997) Türkçe okunabilirlik formülü
function atesman(metin) {
  const c = cumlelereBol(metin), k = kelimeler(metin);
  if (!k.length || !c.length) return null;
  const hece = k.reduce((t, w) => t + heceSay(w), 0);
  const puan = 198.825 - 40.175 * (hece / k.length) - 2.610 * (k.length / c.length);
  const aralik = ATESMAN_ARALIK.find(a => puan >= a.min);
  return { puan: Math.max(0, Math.min(100, Math.round(puan))), cumle: c.length, kelime: k.length, ortHece: hece / k.length, ortKelime: k.length / c.length, ...aralik };
}

// "üret" -> "üretiyor", "anla" -> "anlıyor", "veril" -> "veriliyor" (büyük ünlü uyumu)
function iyorKipi(kok) {
  const k = kucult(kok);
  if (k === "et") return "ediyor";
  if (k.endsWith("git")) return k.slice(0, -3) + "gidiyor";
  let govde = k;
  if ("aeıioöuü".includes(govde.at(-1))) govde = govde.slice(0, -1);
  const sonUnlu = [...govde].reverse().find(h => "aeıioöuü".includes(h)) || "e";
  const unlu = { a: "ı", ı: "ı", e: "i", i: "i", o: "u", u: "u", ö: "ü", ü: "ü" }[sonUnlu];
  return govde + unlu + "yor";
}

// Ek fiil: "önemli" -> "önemlidir", "var olan" -> "var olandır", "yüksek" -> "yüksektir"
function kopulaEki(kelime) {
  const k = kucult(kelime);
  const sonUnlu = [...k].reverse().find(h => "aeıioöuü".includes(h)) || "e";
  const unlu = { a: "ı", ı: "ı", e: "i", i: "i", o: "u", u: "u", ö: "ü", ü: "ü" }[sonUnlu];
  return ("çfhkpsşt".includes(k.at(-1)) ? "t" : "d") + unlu + "r";
}

// Kural tabanlı sadeleştirme
function kuralSadelestir(metin, enUzun = 12) {
  let t = " " + metin.replace(/\s+/g, " ") + " ";
  // 1) Zor / resmî kelimeleri değiştir (uzun ifadeler önce)
  const anahtarlar = Object.keys(SADE_SOZLUK).sort((a, b) => b.length - a.length);
  const degisenler = [];
  for (const a of anahtarlar) {
    const ek = a.includes(" ") ? "" : "(d[ıiuü]r|t[ıiuü]r)?";
    const re = new RegExp(`(^|[\\s,;(])(${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})${ek}(?=[\\s,.;:!?)])`, "giu");
    t = t.replace(re, (m, on, bulunan, kopula) => {
      const yeni = SADE_SOZLUK[a] + (kopula ? kopulaEki(SADE_SOZLUK[a]) : "");
      degisenler.push([bulunan, SADE_SOZLUK[a]]);
      const buyuk = bulunan[0] === bulunan[0].toLocaleUpperCase("tr-TR") && bulunan[0] !== bulunan[0].toLocaleLowerCase("tr-TR");
      return on + (buyuk ? yeni[0].toLocaleUpperCase("tr-TR") + yeni.slice(1) : yeni);
    });
  }
  // 2) Resmî "-mektedir / -maktadır / -mekte" kipini günlük "-iyor" kipine çevir
  t = t.replace(/(^|[\s,;(])([a-zçğıöşü]{2,}?)(mekte|makta)(dır|dir)?(?=[\s,.;:!?)])/giu, (m, on, kok) => {
    const yeni = iyorKipi(kok);
    degisenler.push([m.trim(), yeni]);
    return on + yeni;
  });
  // 3) Uzun cümleleri bağlaçlardan böl
  const cumleler = cumlelereBol(t.trim()).flatMap(c => {
    if (kelimeler(c).length <= enUzun) return [c];
    const parcalar = c.split(/\s*[;]\s*|,\s+(?=(?:ama|çünkü|ve|bu yüzden|sonra|böylece|yani)\s)|(?<=(?:yor|[dt][ıiuü]r|[ıiuüae]r))\s+ve\s+(?=(?:\S+\s+){3})/u);
    return parcalar.map(p => {
      p = p.trim().replace(/^(ama|çünkü|ve|bu yüzden|sonra|böylece|yani)\s+/iu, (m) => m);
      p = p.charAt(0).toLocaleUpperCase("tr-TR") + p.slice(1);
      return /[.!?…]$/.test(p) ? p : p + ".";
    });
  });
  return { metin: cumleler.join(" "), degisenler, cumleler };
}

// Öğrenci için zor olabilecek kelimeler: 4+ heceli veya sözlükte "zor" listesinde olanlar
function zorKelimeler(metin) {
  const set = new Map();
  for (const k of kelimeler(metin)) {
    const n = kucult(k);
    if (heceSay(n) >= 4 || SADE_SOZLUK[n]) set.set(n, k);
  }
  return [...set.values()].slice(0, 20);
}

AS.sayfalar.sadelestir = {
  baslik: "Metin Sadeleştirici", ikon: "✂️",
  async ciz(kap) {
    let dil = ogrenciDili();
    const giris = el("textarea", { placeholder: "Ders kitabından bir paragraf yapıştırın…" });
    giris.value = yerelOku("sadeMetin", "Bitkiler, yapraklarında bulunan klorofil vasıtasıyla güneş enerjisini kullanarak kendi besinlerini üretmektedir; bu olaya fotosentez denilmektedir. Fotosentez esnasında havadan alınan karbondioksit ve topraktan alınan su kullanılmaktadır, ancak bu olayın gerçekleşmesi için ışık elzemdir. Neticede havaya oksijen verilmekte ve canlıların yaşamı açısından son derece mühim bir süreç tamamlanmaktadır.");
    const seviye = el("select", { style: { width: "auto" } }, el("option", { value: "A1" }, "A1 (başlangıç)"), el("option", { value: "A2", selected: true }, "A2 (temel)"), el("option", { value: "B1" }, "B1 (orta)"));
    const dilSec = dilSecici(dil);
    dilSec.onchange = () => { dil = dilSec.value; };
    const solOlcum = el("div");
    const cikti = el("div", { class: "yigin" });

    const olcumCiz = (kutu, metin, baslik) => {
      const a = atesman(metin);
      kutu.innerHTML = "";
      if (!a) return;
      kutu.append(el("div", { class: "yigin" },
        el("div", { class: "satir ara" }, el("strong", {}, baslik), el("span", { class: "rozet " + a.renk }, `${a.puan} · ${a.ad} (${a.seviye})`)),
        el("div", { class: "okunabilirlik" }, el("span", { class: "kucuk" }, "Zor"), el("div", { class: "olcek" }, el("div", { class: "im", style: { left: `calc(${a.puan}% - 2px)` } })), el("span", { class: "kucuk" }, "Kolay")),
        el("div", { class: "soluk kucuk" }, `${a.cumle} cümle · ${a.kelime} kelime · cümle başına ${a.ortKelime.toFixed(1)} kelime · kelime başına ${a.ortHece.toFixed(2)} hece`)));
      return a;
    };

    const kelimeYardimi = async (kutu, metin) => {
      const zor = zorKelimeler(metin);
      if (!zor.length || dil === "tr") return;
      kutu.append(el("h3", {}, `🔑 Zor kelimeler → ${dilBilgi(dil).ad}`));
      const liste = el("div", { class: "satir" });
      kutu.append(liste);
      try {
        const r = await api("/api/ceviri", { govde: { metinler: zor, hedefler: [dil] } });
        zor.forEach((k, i) => {
          const c = r[dil]?.[i]?.metin;
          liste.append(el("span", { class: "anahtar" }, k, c ? el("span", { dir: rtlMi(dil) ? "rtl" : "ltr" }, "→ " + c) : null, sesDugmesi(k, "tr")));
        });
      } catch { liste.append(el("span", { class: "soluk" }, "Çeviri için internet gerekli.")); }
    };

    const kuralla = async () => {
      yerelYaz("sadeMetin", giris.value);
      const enUzun = { A1: 8, A2: 12, B1: 16 }[seviye.value];
      const r = kuralSadelestir(giris.value, enUzun);
      const once = atesman(giris.value);
      cikti.innerHTML = "";
      const olcum = el("div");
      cikti.append(el("h2", {}, "📄 Sadeleştirilmiş metin (kural tabanlı)"),
        el("div", { class: "kart", style: { fontSize: "19px", lineHeight: 1.8 } }, ...r.cumleler.map(c => el("div", {}, "• ", c, " ", sesDugmesi(c, "tr")))),
        olcum);
      const sonra = olcumCiz(olcum, r.metin, "Okunabilirlik (sonra)");
      if (once && sonra) cikti.append(el("div", { class: "bilgi basari" }, `Okunabilirlik puanı ${once.puan} → ${sonra.puan} (${sonra.puan - once.puan >= 0 ? "+" : ""}${sonra.puan - once.puan})`));
      if (r.degisenler.length) cikti.append(el("div", { class: "kucuk" }, el("strong", {}, "Değiştirilen kelimeler: "), r.degisenler.map(([a, b]) => `${a} → ${b}`).join(", ")));
      if (dil !== "tr") {
        const cev = el("div", { class: "kart soluk", dir: rtlMi(dil) ? "rtl" : "ltr" }, "Çevriliyor…");
        cikti.append(el("h3", {}, `🌍 ${dilBilgi(dil).ad} çevirisi (anlamı kontrol etmek için)`), cev);
        cevir(r.metin, dil).then(c => { cev.textContent = c.metin || "Çeviri için internet gerekli."; cev.classList.remove("soluk"); });
      }
      await kelimeYardimi(cikti, giris.value);
    };

    const yzIle = async (d) => {
      d.disabled = true;
      cikti.innerHTML = ""; cikti.append(el("div", { class: "soluk" }, "🤖 Yapay zekâ metni sadeleştiriyor…"));
      try {
        const r = await api("/api/yz/sadelestir", { govde: { metin: giris.value, seviye: seviye.value, anaDil: dil } });
        cikti.innerHTML = "";
        const olcum = el("div");
        cikti.append(el("h2", {}, `🤖 Yapay zekâ ile ${seviye.value} seviyesine sadeleştirildi`),
          el("div", { class: "kart", style: { fontSize: "19px", lineHeight: 1.8 } }, r.metin, " ", sesDugmesi(r.metin, "tr")), olcum);
        olcumCiz(olcum, r.metin, "Okunabilirlik (sonra)");
        if (r.kelimeler?.length) {
          cikti.append(el("h3", {}, "🔑 Anahtar terimler"), el("div", { class: "tablo-kap" }, el("table", { class: "tablo" },
            el("tr", {}, el("th", {}, "Terim"), el("th", {}, "Basit anlamı"), el("th", {}, dilBilgi(dil).ad)),
            ...r.kelimeler.map(k => el("tr", {}, el("td", {}, el("strong", {}, k.kelime), " ", sesDugmesi(k.kelime, "tr")), el("td", {}, k.anlam), el("td", { dir: rtlMi(dil) ? "rtl" : "ltr" }, k.ceviri))))));
        }
      } catch (e) { cikti.innerHTML = ""; cikti.append(el("div", { class: "bilgi uyari" }, e.message)); }
      finally { d.disabled = false; }
    };

    giris.oninput = () => olcumCiz(solOlcum, giris.value, "Okunabilirlik (önce)");
    const yzD = el("button", { class: "dugme", disabled: !AS.bilgi.yzHazir, title: AS.bilgi.yzHazir ? "" : "Ayarlar'dan API anahtarı girin" }, "🤖 YZ ile sadeleştir");
    yzD.onclick = () => yzIle(yzD);

    kap.append(el("div", { class: "kart yigin" },
      el("p", { class: "soluk", style: { margin: 0 } }, "Ders metnini yapıştırın. Sistem Ateşman okunabilirlik formülüyle zorluğu ölçer, resmî kelimeleri günlük karşılıklarıyla değiştirir, uzun cümleleri böler ve zor kelimeleri öğrencinin diline çevirir."),
      giris, solOlcum,
      el("div", { class: "satir" },
        el("label", { class: "satir" }, "Hedef seviye:", seviye),
        el("label", { class: "satir", style: { minWidth: "260px" } }, "Öğrencinin dili:", dilSec)),
      el("div", { class: "satir" }, el("button", { class: "dugme ana-d", onclick: kuralla }, "✂️ Sadeleştir"), yzD)),
      el("div", { class: "kart", style: { marginTop: "16px" } }, cikti));
    olcumCiz(solOlcum, giris.value, "Okunabilirlik (önce)");
  }
};
