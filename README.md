# 🎓 Sınıfça — Akıllı Sınıf ve Dil Asistanı

**Live classroom translation for foreign-national students, built for Turkish public schools and Pardus smart boards.**

[English](#-in-english) · [Türkçe](#-türkçe)

## 🇬🇧 In English

Children from Syria, Afghanistan, Iraq, Iran and Ukraine sit in Turkish-language lessons they cannot yet follow. **Sınıfça** ("as a whole class") turns the classroom's existing smart board into a live translation surface:

- **Phone as microphone:** the teacher scans a QR code, and their phone becomes a wireless microphone.
- **Corner captions:** speech is transcribed and translated in real time. It appears as an always-on-top caption in a corner of the board, and the caption's colour adapts to the content behind it, so the lesson stays visible.
- **Voice referee:** the board's microphone and any number of phones listen at once. Every sentence is scored by recognition confidence, signal-to-noise ratio and completeness, and the best one is published. The board's microphone cross-verifies each sentence, which blocks text sent from outside the room.
- **Student phones:** students follow in their own language (15 languages, including Arabic, Farsi/Dari, Pashto, Ukrainian and Russian) and can tap "I didn't understand".
- **Learning modules:**
  - pronunciation practice and a voice chatbot with school scenarios;
  - illustrated vocabulary cards and CEFR level placement;
  - text simplification measured with the Ateşman readability formula;
  - object recognition with a Teachable Machine model;
  - pre/post tests that produce charts;
  - a two-way *Culture & Language Ambassador* module, where Turkish students learn their classmates' languages.

**Why Pardus:** Turkey's Ministry of National Education (MEB) wants school computers and smart boards to run Pardus, the national Linux distribution. Sınıfça runs natively on Pardus (`.deb` package, GTK caption window) and also ships as a single Windows `.exe`.

**Design principles:**
- single binary, no accounts;
- offline-first (built-in dictionary, local models);
- student data never leaves the school's machine;
- optional Claude integration for the conversation coach and adaptive simplification.

Built for a nationwide school competition in Turkey (theme: *The Future of Education and Learning*). MIT licensed.

```bash
# Pardus / Debian
sudo apt install ./sinifca_1.2.0_amd64.deb && sinifca
# From source (Go 1.24+)
go test ./... && go build -o sinifca .
```

## 🇹🇷 Türkçe

> **Tema:** Eğitim ve Öğrenmenin Geleceği
> **Problem:** Yabancı uyruklu öğrenciler Türkçe dil yetersizliği yüzünden dersleri anlayamıyor ve sosyal uyum sorunu yaşıyor.
> **Çözüm:** Konuşma tanıma, makine çevirisi, metinden sese, görüntü tanıma ve büyük dil modeli kullanan, **tek dosyalık (.exe)** bir okul uygulaması. Uygulama Windows'ta ve **Pardus akıllı tahtalarda** çalışır.

## ⬇️ İndir ve çalıştır

1. [`dist/Sinifca.exe`](dist/Sinifca.exe) dosyasını indirin (kurulum gerekmez, Windows 10/11).
2. Çift tıklayın. Program **Microsoft Edge** içinde uygulama penceresi olarak açılır.
3. Windows Güvenlik Duvarı sorarsa **"Özel ağlar"a izin verin**. Böylece öğrenci telefonları aynı Wi-Fi'dan bağlanabilir.
4. Kapatmak için siyah konsol penceresini kapatın.

> Windows SmartScreen "Tanınmayan uygulama" uyarısı verirse: **Ek bilgi → Yine de çalıştır**. (İmzasız okul projelerinde bu uyarı normaldir.)

### 🐧 Pardus akıllı tahta

1. [`dist/sinifca_1.2.0_amd64.deb`](dist/sinifca_1.2.0_amd64.deb) paketini çift tıklayarak kurun.
2. Öğretmen, tahtadaki QR kodu telefonuyla okutur ve dersi telefon mikrofonuyla anlatır.
3. QR ile birden çok mikrofon eklenebilir. Tahtanın mikrofonu da açıksa **Ses Hakemi** her cümlede en net duyan mikrofonu seçer (tanıma güveni + sinyal/gürültü oranı). Cümleyi ikinci mikrofonla **doğrular**.
4. Çeviri, tahtanın köşesinde **her zaman üstte duran** bir altyazı penceresinde görünür. Pencerenin rengi arkasındaki içeriğe göre kendini ayarlar.

Ayrıntılar için: [Pardus Kurulum Rehberi](docs/PARDUS_KURULUM.md)

Veriler exe'nin yanında oluşan `SinifcaVerileri` klasöründe saklanır. Bu klasörü kopyalayarak yedek alabilirsiniz.

## 🧩 Modüller

| Modül | Ne yapar? | Yapay zekâ teknolojisi |
|---|---|---|
| 🎙️ **Canlı Ders Çevirisi** | Öğretmenin konuşmasını (tahta mikrofonu ya da **öğretmenin telefonu**) yazıya döker. 15 dile çevirip akıllı tahtanın köşesine (renge uyarlanan altyazı) ve öğrenci telefonlarına (QR kod ile) yansıtır. Öğrenci "Anlamadım" düğmesine basarsa öğretmen ekranına bildirim düşer. Ders notu indirilebilir. | Konuşma tanıma (ASR), nöral makine çevirisi |
| 🤖 **Dil Koçu** | Kantin, kütüphane, revir, teneffüs gibi 6 okul senaryosunda sesli konuşma pratiği yaptırır, yıldız verir. API anahtarı girilirse Claude ile seviyeye uygun serbest sohbet eder ve hataları kibarca düzeltir. | ASR, TTS, büyük dil modeli (Claude) |
| 🗣️ **Telaffuz Atölyesi** | Cümleyi dinletir, öğrenci söyler. Sistem kelime kelime renkli puan verir ve öğrencinin ana diline özel ipuçları sunar (ör. Arapça konuşanlar için p/b ayrımı). | ASR + Levenshtein hizalama |
| 🃏 **Kelime ve Kavram Kartları** | 100'den fazla okul kelimesi ve ders terimi, 5 dilde, resimli ve sesli. Hafıza oyunu ve "⭐ ortak kelime" rozeti (ör. *kitap = كتاب*). Öğretmen yeni terim ekleyebilir, görseli yapay zekâ üretebilir. | Makine çevirisi, YZ görsel üretimi |
| 📷 **Kamera ile Nesne Tanıma** | Teachable Machine ile eğitilen model, kameraya gösterilen eşyanın Türkçesini ve çevirisini gösterip seslendirir. İnternetsiz de çalışır. | Evrişimli sinir ağı (MobileNet, transfer öğrenme) |
| ✂️ **Metin Sadeleştirici** | Ders metninin zorluğunu **Ateşman okunabilirlik formülü** ile ölçer. Resmî kelimeleri ve "-mektedir" kipini sadeleştirir, uzun cümleleri böler, zor kelimeleri çevirir. YZ ile A1/A2/B1 seviyesine indirger. | Kural tabanlı doğal dil işleme + Claude |
| 🎯 **Seviye Tespiti** | 15 soruluk sınav: resim, dinleme, dil bilgisi ve okuma. Sonunda CEFR seviyesi (A1/A2/B1) ve kişisel öneriler verilir. | TTS |
| 📝 **Kelime Testi (Ön/Son)** | Projenin etkisini ölçmek için aynı kelime setiyle ön test ve son test yapılır. | |
| 📊 **Gelişim Raporu** | Ön/son test grafiği, öğrenci bazında tablo, Excel'e (CSV) aktarma ve yazdırma. | |
| 🤝 **Kültür ve Dil Elçisi** | Türk öğrenciler Arapça, Farsça, Peştuca, Rusça ve Ukraynaca selamlaşmayı ve kültürel bilgileri öğrenir, mini sınav çözer. Böylece iki yönlü bir iletişim köprüsü kurulur. | TTS |

## 🌐 İnternet olmadan ne çalışır?

| Özellik | İnternetsiz | İnternetle |
|---|---|---|
| Kelime kartları, hafıza oyunu, kültür modülü, testler, rapor | ✅ | ✅ |
| Kamera ile nesne tanıma (indirilen model dosyalarıyla) | ✅ | ✅ |
| Canlı çeviri | Yalnızca sözlükteki ifadeler ve anahtar kelimeler | Tam cümle çevirisi |
| Ses tanıma (mikrofon) | ❌ (Edge/Chrome bulut tabanlı tanıma kullanır) | ✅ |
| Serbest YZ sohbeti, YZ sadeleştirme | ❌ | ✅ (API anahtarı ile) |

## 🛠️ Kaynaktan derleme

Gereken: [Go 1.24+](https://go.dev/dl/)

```bash
go test ./...
# Windows exe (Linux/Mac'ten de derlenebilir)
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o dist/Sinifca.exe .
```

Windows'ta `derle.bat` dosyasını çalıştırmanız yeterli. GitHub'a `v*` etiketiyle gönderilen her sürümü `.github/workflows/derle.yml` otomatik derler. Bu derlemede exe'ye simge (`winres/`) de eklenir.

Pardus/Debian paketi: `./paketle-pardus.sh` komutu `dist/` içine amd64 ve arm64 `.deb` dosyalarını üretir.

Komut satırı seçenekleri:
- `-port 8765`
- `-tarayici-acma`
- `-veri <klasör>`
- `-overlay=false`: köşe altyazısını kapatır.
- `-https-kapali`: öğretmen telefonu bağlantısını kapatır.

## 📁 Proje yapısı

```
main.go, server.go      Yerel web sunucusu, API, güvenlik (öğrenci cihazları yalnızca altyazı görebilir)
translate.go            Çeviri zinciri: önbellek → yerleşik sözlük → çevrimiçi çeviri → Claude → anahtar kelime
live.go                 Canlı ders yayını (Server-Sent Events)
ai.go                   Claude entegrasyonu (sohbet koçu, sadeleştirme, yedek çeviri)
store.go                JSON dosya tabanlı veri saklama
overlay.go, overlay/    Pardus tahta köşe altyazısı (Python + GTK, programa gömülü)
mikrofon.go             Ses Hakemi: çoklu mikrofondan en iyi sesi seçme ve doğrulama
tls.go                  Öğretmen telefonu için HTTPS sertifikası ve öğretmen anahtarı
web/mikrofon.html       Öğretmen telefonu: mikrofon ve altyazı kumandası
web/js/mikrofon.js      Ortak mikrofon modülü (ses seviyesi ölçümü, gürültü tabanı, konuşma tanıma)
web/                    Arayüz (exe'nin içine gömülür)
  data/sozluk.json      5 dilde 109 kelime/ifade
  js/veri.js            Senaryolar, telaffuz cümleleri, kültür içerikleri, seviye testi
  js/moduller/*.js      Her modülün arayüzü
docs/                   Proje raporu, kullanım kılavuzu, test planı ve anketler
```

## 📚 Belgeler

- [Proje Raporu (yarışma başvurusu için)](docs/PROJE_RAPORU.md)
- [Kullanım Kılavuzu](docs/KULLANIM_KILAVUZU.md)
- [Pardus Akıllı Tahta Kurulumu](docs/PARDUS_KURULUM.md)
- [Teachable Machine ile Model Eğitme Rehberi](docs/TEACHABLE_MACHINE_REHBERI.md)
- [Okul İçi Test Planı ve Anketler](docs/TEST_PLANI_VE_ANKETLER.md)

## 📄 Lisans

[MIT](LICENSE). Okullar ücretsiz kullanabilir, değiştirebilir ve paylaşabilir.
