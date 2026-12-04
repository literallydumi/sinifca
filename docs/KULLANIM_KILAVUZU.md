# Kullanım Kılavuzu

## Kurulum

1. `AkilliSinifAsistani.exe` dosyasını bir klasöre koyun, örneğin `Belgeler\AkilliSinif`.
2. Çift tıklayın. Siyah bir pencere açılır ve uygulama Microsoft Edge'de başlar.
3. **Güvenlik duvarı** sorarsa "Özel ağlar" kutusunu işaretleyip izin verin.
4. Mikrofon ve kamera izni istenirse **İzin ver** deyin.

> Program başlamazsa başka bir program 8765 portunu kullanıyor olabilir. Bu durumda program sıradaki boş portu kendisi seçer; siyah penceredeki adresi kullanın.

## İlk ayarlar (öğretmen)

1. **Öğrenciler** sayfasında her yabancı uyruklu öğrenciyi adıyla (veya takma adıyla), sınıfıyla ve ana diliyle ekleyin.
2. **Ayarlar** sayfasına okul adını yazın.
3. **(İsteğe bağlı) Yapay zekâ:** [console.anthropic.com](https://console.anthropic.com) adresinden alınan Claude API anahtarını Ayarlar'a girin. Bu, Dil Koçu'nda serbest sohbeti ve "YZ ile sadeleştir" düğmesini açar. Anahtar yoksa diğer her şey çalışmaya devam eder.
4. Ayarlar'daki "Bu bilgisayardaki sesler" bölümünde kırmızı görünen bir dil varsa Windows'a o dilin sesini ekleyin: **Ayarlar → Saat ve dil → Konuşma → Ses ekle**.

## Derste canlı çeviri

1. **Canlı Ders Çevirisi** sayfasını açın.
2. "Tahtada gösterilecek diller" bölümünden sınıftaki öğrencilerin dillerini seçin (en fazla 2-3 dil önerilir).
3. **🖥️ Akıllı tahtada tam ekran** düğmesine basın.
4. 🎙️ düğmesine basıp normal hızda, cümle cümle konuşun. Altyazılar birkaç saniye içinde görünür.
5. Öğrenciler telefonlarıyla ekrandaki **QR kodu** okutur, adlarını ve dillerini seçer. Altyazılar kendi dillerinde telefonlarına gelir.
6. Bir öğrenci **🙋 Anlamadım** düğmesine basarsa ekranda adıyla bildirim görünür. O cümleyi daha basit anlatabilirsiniz.
7. Ders sonunda **💾 Ders notunu indir** ile Türkçe ve çevirili dökümü kaydedip öğrenciye verebilirsiniz.

### Öğretmen telefonu + köşe altyazısı (Pardus tahtalar için önerilir)

1. Canlı Ders sayfasındaki **📱 Öğretmen telefonu ile anlat** QR kodunu telefonunuzla okutun.
2. İlk seferde çıkan güvenlik uyarısında **Gelişmiş → Devam et** deyin.
3. Telefonda büyük 🎙️ düğmesine basın ve dersi anlatın.
4. Çeviri, tahtanın köşesinde küçük bir altyazı penceresinde görünür. Ders içeriği kapanmaz.
5. Telefondan şunları değiştirebilirsiniz:
   - altyazının dili, konumu ve rengi;
   - yazı boyutu;
   - görünürlüğü (gizle / göster).

   **Otomatik renk** seçiliyse altyazı, arkasındaki içerik açıksa koyu, koyuysa açık kutu olur.

Tahtanın kendi mikrofonunu da açarsanız **Ses Hakemi** devreye girer. Her cümlede en net duyan mikrofon seçilir. Cümle ikinci mikrofonla doğrulanır; döküm satırında "✅ doğrulandı" etiketi görünür.

Ayrıntılar için: [Pardus Kurulum Rehberi](PARDUS_KURULUM.md). Windows tahtalarda köşe altyazısı yoktur; **🖥️ Akıllı tahtada tam ekran** modunu kullanın.

**İpuçları:**
- Kısa ve net cümleler kurun. Öğretmen telefonu yaka mikrofonu işini görür.
- Mikrofon kullanamıyorsanız cümleyi metin kutusuna yazıp Enter'a basın.
- Öğrenci telefonlarının **aynı Wi-Fi ağına** bağlı olması gerekir.

## Öğrenci pratiği (okulda veya evde)

Sağ üstteki "Öğrenci" listesinden öğrenciyi seçin. Sonuçlar o öğrenciye kaydedilir.

- **Dil Koçu:** Bir senaryo seçin. Koçun sorusunu dinleyin, 🎙️ ile cevap verin. Takılırsanız 💡 İpucu düğmesine basın.
- **Telaffuz Atölyesi:** 🔊 Dinle → 🎙️ Şimdi sen söyle. Yeşil kelimeler doğru, sarılar yakın, kırmızılar tekrar edilmeli.
- **Kelime Kartları:** Karta tıklayınca çevirisi görünür. "☐" işaretine basarak öğrendiğiniz kelimeleri işaretleyin. 🧠 Hafıza oyunu ile tekrar edin.
- **Seviye Tespiti:** Yılda birkaç kez yapılarak ilerleme izlenebilir.

> Evde kullanım: Exe dosyası öğrencinin ev bilgisayarına da kopyalanabilir. Veriler o bilgisayarda ayrı tutulur.

## Ölçme ve rapor

1. Öğrenci seçiliyken **Kelime Testi** sayfasında bir kelime seti seçin ve **Ön test** yapın.
2. Öğrenci bir hafta boyunca kartlar, kamera ve koç ile çalışsın.
3. Aynı sayfada aynı seti seçip **Son test** yapın. Program önceki ön testi hatırlar ve aynı seti otomatik önerir.
4. **Gelişim Raporu** sayfasında grafik oluşur. **Excel'e aktar** veya **Yazdır / PDF** ile sunuma ekleyebilirsiniz.

## Kültür ve Dil Elçisi (Türk öğrenciler için)

Türk öğrenciler bu modülde arkadaşlarının dilinde selamlaşmayı öğrenir, mini sınav çözüp elçi puanı kazanır. Etkinlik önerisi: "Bu hafta yabancı uyruklu arkadaşını kendi dilinde 'Günaydın' diyerek selamla."

## Sık sorulan sorular

**Ses tanıma çalışmıyor.** Edge veya Chrome kullanın (Firefox desteklemez). İnternet bağlantısını ve mikrofon iznini kontrol edin.

**Çeviri yerine 🔑 işaretli kelimeler görünüyor.** İnternet yok demektir. Sistem yalnızca sözlükteki anahtar kelimeleri çevirebiliyor.

**Öğrenci telefonu bağlanamıyor.** Telefon aynı Wi-Fi'da mı? Güvenlik duvarında "Özel ağ" izni verildi mi? Bazı okul ağları cihazların birbirini görmesini engeller ("istemci yalıtımı"). Bu durumda öğretmen telefonundan bir erişim noktası (hotspot) açılabilir.

**Verileri nasıl yedeklerim?** Exe'nin yanındaki `AkilliSinifVerileri` klasörünü kopyalayın.
