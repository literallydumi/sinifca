# Proje Raporu — Akıllı Sınıf ve Dil Asistanı

**Kategori / Tema:** Eğitim ve Öğrenmenin Geleceği
**Düzey:** Ortaokul
**Ürün:** Windows için tek dosyalık uygulama (`AkilliSinifAsistani.exe`) ve öğrenci telefonları için web arayüzü

---

## 1. Problem

Okulumuzdaki yabancı uyruklu öğrenciler Türkçe dil yetersizliği yüzünden:

- **Dersleri anlayamıyor.** Öğretmenin anlattığı konuyu ve ders kitabındaki terimleri (kesir, hücre, fotosentez vb.) takip edemiyor.
- **Derse katılamıyor.** Anlamadığını söylemekten çekiniyor, soru soramıyor.
- **Sosyal uyum sorunu yaşıyor.** Teneffüste, kantinde ve kütüphanede iletişim kuramıyor, yalnız kalıyor.
- **Okul dışında pratik yapamıyor.** Evde Türkçe konuşulmadığı için öğrendiklerini tekrar edemiyor.

Türkiye'de üniversite öncesi eğitim gören yabancı uyruklu öğrenci sayısı 2023-2024 eğitim öğretim yılında yaklaşık **1 milyon** (998.567) olarak açıklanmıştır. Bu öğrencilerin büyük bölümü Suriye ve Afganistan uyrukludur [1]. Bu nedenle sorun yalnızca okulumuzun değil, ülke genelinde pek çok okulun sorunudur.

> **Okulumuzdaki durum (formu doldururken kendi verilerinizi yazın):** Okulumuzda ___ yabancı uyruklu öğrenci bulunmaktadır. Ana dilleri: Arapça (___), Farsça/Dari (___), Rusça/Ukraynaca (___), diğer (___). Öğretmenlerle yaptığımız görüşmelerde ___ öğretmenden ___'i bu öğrencilerin dersi anlamakta zorlandığını belirtmiştir.

## 2. Amaç

1. Dil bariyerini ortadan kaldırarak **eğitimde fırsat eşitliği** sağlamak.
2. Yabancı uyruklu öğrencilerin **derse katılımını ve akademik başarısını** artırmak.
3. Öğrencilere okul dışında **kendi hızlarında Türkçe pratik** imkânı sunmak.
4. Türk öğrencileri de sürece katarak **akran dayanışması ve sosyal uyum** sağlamak.

## 3. Çözüm: Yapay zekâ bu problemi nasıl çözüyor?

| İhtiyaç | Modül | Yapay zekâ yöntemi |
|---|---|---|
| Dersi anlamak | **Canlı Ders Çevirisi**: öğretmenin konuşması anlık olarak yazıya dökülür, öğrencinin diline çevrilir ve akıllı tahtaya ile öğrenci telefonlarına yansıtılır | Otomatik konuşma tanıma (ASR), nöral makine çevirisi (NMT) |
| Anlamadığını söyleyebilmek | Öğrenci ekranındaki **"Anlamadım"** düğmesi öğretmene isimli bildirim gönderir | — |
| Ders terimleri | **Kelime ve Kavram Kartları** ve **Metin Sadeleştirici** | Makine çevirisi, okunabilirlik analizi, büyük dil modeli (LLM) |
| Konuşma pratiği | **Dil Koçu**: okul senaryolarında sesli sohbet | ASR, metinden sese (TTS), LLM |
| Doğru telaffuz | **Telaffuz Atölyesi**: kelime düzeyinde puanlama | ASR + dizi hizalama (Levenshtein) |
| Somut nesneleri öğrenmek | **Kamera ile Nesne Tanıma** | Evrişimli sinir ağı, transfer öğrenme (Teachable Machine / MobileNet) |
| Kişiselleştirme | **Seviye Tespiti** (A1-A2-B1) ve seviyeye göre öneriler | Kural tabanlı uyarlamalı öneri |
| Sosyal uyum | **Kültür ve Dil Elçisi**: Türk öğrenciler arkadaşlarının dilini öğrenir | TTS |

## 4. Özgünlük (projeyi farklı kılan yönler)

1. **Çift yönlü iletişim köprüsü.** Uygulama yalnızca yabancı öğrenciye Türkçe öğretmez. Türk öğrenciler de "Kültür ve Dil Elçisi" modülünde arkadaşlarının dilinde selamlaşmayı öğrenir ve elçi puanı kazanır.
2. **"Ortak kelimeler" köprüsü.** *Kitap, kalem, saat, dünya, pencere, çay* gibi kelimeler Arapça ve Farsçada da benzer söylenir. Kartlarda ⭐ rozetiyle gösterilen bu ortak kelimeler öğrencinin "Türkçede zaten bildiğim kelimeler var!" demesini sağlar ve öğrenme kaygısını azaltır.
3. **"Anlamadım" düğmesi.** Çekingen öğrenci, sınıfın önünde el kaldırmadan öğretmene geri bildirim verebilir.
4. **Ana dile özel telaffuz ipuçları.** Karşılaştırmalı ses bilgisine dayanır. Örneğin Arapçada "p" sesi olmadığı için "pencere" kelimesi "bencere" diye söylenebilir. Rusça konuşanlar ise "ы" sesi sayesinde Türkçe "ı"yı kolay söyler.
5. **İnternetsiz çalışma.** Yerleşik sözlük, kartlar, testler ve kamera ile tanıma interneti olmayan sınıflarda da çalışır.
6. **Tek tıkla kurulum.** Tek bir .exe dosyasıdır; kurulum, hesap veya veritabanı gerekmez. Öğrenci telefonları uygulama yüklemeden QR kodla bağlanır.
7. **Bilimsel ölçüm.** Ateşman (1997) Türkçe okunabilirlik formülü kullanılır. Ön test / son test düzeni ve grafikli rapor bulunur.

## 5. Yöntem ve kullanılan teknolojiler

- **Doğal Dil İşleme (NLP):** Türkçe metin normalleştirme (Türkçe büyük/küçük harf kuralları), ekli kelimeleri sözlükle eşleştirme (*kitaplarınızı → kitap*), cümle bölme, resmî kipin sadeleştirilmesi (*üretmektedir → üretiyor*, büyük ünlü uyumuna göre).
- **Makine çevirisi:** Çevrimiçi nöral çeviri servisleri ve yedek olarak Claude kullanılır. İnternet yoksa 5 dilde 109 ifadelik yerleşik sözlük devreye girer.
- **Konuşma tanıma (ASR):** Tarayıcının Web Speech API'si (tr-TR) kullanılır; alternatif sonuçlar ve güven puanları da alınır.
- **Metinden sese (TTS):** Microsoft Edge'in doğal (nöral) sesleri kullanılır.
- **Görüntü işleme:** Teachable Machine ile eğitilen MobileNet tabanlı sınıflandırıcı TensorFlow.js ile tarayıcıda çalışır. Görüntü bilgisayardan dışarı çıkmaz.
- **Büyük dil modeli:** Anthropic Claude (isteğe bağlı) kullanılır. Yanıtlar yapılandırılmış JSON olarak alınır: yanıt, düzeltme, çeviri, ipucu ve yıldız.
- **Okunabilirlik:** Ateşman formülü: `198,825 − 40,175 × (hece/kelime) − 2,610 × (kelime/cümle)`.
- **Telaffuz puanı:** Hedef cümle ile tanınan cümle, dinamik programlama ile kelime kelime hizalanır. Puanın %85'i kelime benzerliğinden, %15'i tanıma güveninden gelir.
- **Yazılım:** Go (sunucu, tek exe), HTML/CSS/JavaScript (arayüz) ve Server-Sent Events (canlı yayın) kullanılır.

### Sistem mimarisi

```
 Öğretmen mikrofonu ──► Ses tanıma (tr-TR) ──► Türkçe metin
                                                  │
                                                  ▼
                         ┌──────── Akıllı Sınıf sunucusu (exe) ────────┐
                         │  Sözlük → Çeviri servisi → Claude (yedek)   │
                         └───────┬─────────────────────────┬───────────┘
                                 ▼                         ▼
                      Akıllı tahta (tam ekran)    Öğrenci telefonları (QR)
                      Türkçe + 2-3 dil altyazı    Kendi dilinde altyazı + 🙋 Anlamadım
```

## 6. Çalışan prototip (MVP) ve okul içi test planı

| Adım | Yapılacak iş | Süre |
|---|---|---|
| 1 | Teachable Machine ile 10 sınıf eşyası (kalem, defter, silgi, kitap, cetvel, makas, çanta, sıra, tahta, kalemtıraş) tanıtılır ve model indirilir | 1 gün |
| 2 | Model, uygulamanın "Kamera ile Nesne Tanıma" modülüne yüklenir; kamera eşyayı tanıyınca Türkçesini ve çevirisini yazıp seslendirir | 1 saat |
| 3 | 3-5 yabancı uyruklu gönüllü öğrenciye **Seviye Tespiti** ve **Kelime Testi (ön test)** yaptırılır | 1 gün |
| 4 | Öğrenciler 1 hafta boyunca her gün 15 dakika kartlar, kamera, Dil Koçu ve Telaffuz modüllerini kullanır | 1 hafta |
| 5 | Aynı kelime setiyle **son test** yapılır; Rapor sayfasından grafik alınır | 1 gün |
| 6 | Öğrenci ve öğretmen memnuniyet anketleri uygulanır (bkz. `TEST_PLANI_VE_ANKETLER.md`) | 1 gün |

**Beklenen çıktı (örnek ifade):** "Uygulamayı kullanmadan önce öğrenciler 10 kelimeden ortalama 2'sini biliyordu; 1 haftalık kullanım sonunda 8'ini öğrendiler." Bu cümle Rapor sayfasında gerçek verilerle otomatik oluşturulur.

## 7. Beklenen etki

- Yabancı uyruklu öğrencilerin derse katılımında ve anlama düzeyinde artış.
- Öğretmenin, hangi öğrencinin hangi cümlede zorlandığını anlık görebilmesi.
- Türk ve yabancı uyruklu öğrenciler arasında arkadaşlık ve empati.
- Düşük maliyet: okuldaki mevcut bilgisayar, akıllı tahta ve öğrenci telefonları yeterlidir.

## 8. Etik, gizlilik ve güvenlik

- Öğrenci verileri yalnızca okul bilgisayarında saklanır; takma ad kullanılabilir. Veli izni alınarak test yapılır.
- Kamera görüntüsü cihaz dışına gönderilmez.
- Ağdaki öğrenci cihazları yalnızca altyazıları görebilir. Ayarlara, öğrenci listesine veya sonuçlara erişemez (sunucu tarafında engellenmiştir ve test edilmiştir).
- Yapay zekâ koçu çocuklara uygun, nazik bir dille çalışacak şekilde yönlendirilmiştir. Öğrenci kendini güvende hissetmediğini söylerse rehber öğretmene yönlendirilir.
- Makine çevirisi hata yapabilir. Bu yüzden altyazının altında her zaman Türkçe asıl metin de gösterilir.

## 9. Riskler ve önlemler

| Risk | Önlem |
|---|---|
| İnternet kesintisi | Yerleşik sözlük, anahtar kelime gösterimi ve internetsiz modüller devreye girer |
| Sınıf gürültüsü yüzünden yanlış tanıma | Yaka mikrofonu kullanılır; öğretmen cümleyi elle de yazabilir |
| Yanlış çeviri | Türkçe asıl metin her zaman gösterilir; öğrenci "Anlamadım" ile bildirebilir |
| Öğrencinin telefonu yok | Akıllı tahtada aynı anda 2-3 dil gösterilir |

## 10. Kaynaklar

1. BirGün, "Bakan Tekin, Türkiye'de eğitim alan yabancı uyruklu öğrenci sayısını açıkladı": https://www.birgun.net/haber/bakan-tekin-turkiye-de-egitim-alan-yabanci-uyruklu-ogrenci-sayisini-acikladi-486129
2. Ateşman, E. (1997). Türkçede okunabilirliğin ölçülmesi. *Dil Dergisi*, 58, 71-74.
3. Avrupa Konseyi, Diller İçin Avrupa Ortak Başvuru Metni (CEFR).
4. Google Teachable Machine: https://teachablemachine.withgoogle.com
5. MEB, Örgün Eğitim İstatistikleri: https://www.meb.gov.tr/2024-2025-orgun-egitim-istatistikleri-aciklandi/haber/38473/tr
