# 🐧 Pardus Akıllı Tahtada Kurulum ve Kullanım

Bu rehber, Pardus yüklü etkileşimli tahtalar (MEB ETAP / Pardus 21–23) içindir. Kurulumdan sonra düzen şöyle işler:

- Öğretmen dersi **kendi telefonunun mikrofonuyla** anlatır.
- Söylenenler **tahtanın köşesinde**, öğrencinin dilinde (ör. Arapça) altyazı olarak görünür.
- Tahtadaki ders içeriği (PDF, EBA, sunum) kapanmaz. Altyazı her zaman üstte, küçük bir pencerede durur.

```
 Öğretmen telefonu  ──(okul Wi-Fi, HTTPS)──▶  Pardus tahta  ──▶  köşe altyazısı (Arapça / Farsça …)
   🎙️ Türkçe konuşma                           çeviri sunucusu       ↘ öğrenci telefonları (isteğe bağlı)
```

## 1. Kurulum (bir kez)

1. `akilli-sinif_1.2.0_amd64.deb` dosyasını USB bellekle tahtaya kopyalayın.
2. Dosyaya çift tıklayın ve **Yükle** deyin. Bu işlem için yönetici şifresi gerekir. Terminalden kurmak isterseniz:
   ```bash
   sudo apt install ./akilli-sinif_1.2.0_amd64.deb
   ```
   Gerekli paketler (`python3`, `python3-gi`, `gir1.2-gtk-3.0`) Pardus'ta zaten yüklüdür. Eksik olan varsa apt kendiliğinden kurar.
3. Uygulamalar menüsünde **Eğitim → Akıllı Sınıf ve Dil Asistanı** görünür.

> ARM işlemcili tahtalar için `arm64` paketini kullanın.
> Paket kurmadan denemek için `.deb` içindeki `akilli-sinif` dosyası da tek başına çalışır: `./akilli-sinif`

## 2. Derste kullanım

1. Tahtada **Akıllı Sınıf ve Dil Asistanı**'nı açın.
   - Tarayıcıda yönetim ekranı açılır.
   - Sağ alt köşede altyazı penceresi belirir. Konuşma yokken kendini gizler.
2. **Canlı Ders Çevirisi** sayfasındaki **📱 Öğretmen telefonu ile anlat** kartında bir QR kod görünür.
3. Telefonu okul Wi-Fi'ına bağlayın ve QR kodu kamerayla okutun.
   - Android'de **Chrome**, iPhone'da **Safari** kullanın.
   - İlk seferde "Bağlantınız gizli değil" uyarısı çıkar. **Gelişmiş → 192.168.x.x adresine ilerle** deyin. Bağlantı okul ağı içindedir ve uyarı yalnızca bir kez gelir.
4. Telefonda büyük **🎙️** düğmesine basın ve mikrofon iznini verin. Dersi normal hızda anlatın.
5. Çeviri birkaç saniye içinde tahtanın köşesinde görünür.

Telefon sayfası açıkken ekran kapanmaz. Telefonu göğüs cebinize koyabilirsiniz.

### 🎚️ Birden çok mikrofon ve Ses Hakemi

QR kodla istediğiniz kadar mikrofon ekleyebilirsiniz: öğretmen telefonu, yardımcı öğretmenin telefonu, sınıfın arkasındaki bir telefon. Tahtanın kendi mikrofonunu da Canlı Ders sayfasındaki 🎙️ düğmesiyle açın.

Her cümlede **Ses Hakemi** şunları yapar:

1. Aynı cümleyi duyan bütün mikrofonları yaklaşık 1,3 saniye bekler.
2. Her mikrofonu puanlar:
   - **tanıma güveni** (%50),
   - **sinyal/gürültü oranı** (%35): her mikrofon kendi ortam gürültüsünü sürekli öğrenir,
   - **cümlenin bütünlüğü** (%15).
3. **En yüksek puanlı** cümleyi tahtaya ve öğrencilere gönderir. Aynı cümle iki kez gösterilmez.
4. Cümleyi **doğrular**:
   - `✅ 2 mikrofon aynı cümleyi duydu`: başka bir mikrofon da aynı cümleyi yazıya döktü.
   - `✅ Tahta sesi doğruladı`: tahtanın tarayıcısı yazıya dökemese bile (Pardus'taki Firefox) tahta mikrofonu o anda konuşma duydu.
   - `⚠️ diğer mikrofonlar duymadı`: cümle başka hiçbir mikrofonda duyulmadı.

Mikrofonların canlı seviye çubukları, kazanma sayıları ve "şu an seçili" mikrofon hem tahtada hem telefonda görünür.

**Sıkı doğrulama** kutusu işaretlenirse tahta mikrofonu konuşma duymadığında telefondan gelen cümle yayınlanmaz. Böylece sınıf dışından (ör. QR kodun fotoğrafını çeken biri) metin gönderilemez.

> Tahtada Google Chrome kuruluysa tahta mikrofonu da yazıya döker ve hakeme tam aday olarak katılır. Firefox ya da Chromium'da yalnızca sesi ölçer ve doğrulama yapar.

### Telefondan yapılabilenler

| Ayar | Açıklama |
|---|---|
| 🌍 Dil(ler) | Tahtada gösterilecek dil. İki dil seçilirse ikisi alt alta görünür (ör. Arapça + Farsça). |
| Konum | 6 köşe/kenar seçeneği. Ders içeriğinin boş kalan köşesini seçin. |
| Renk | **Otomatik**: altyazının arkasındaki tahta içeriği açıksa koyu kutu, koyuysa açık kutu seçilir (2 saniyede bir ölçülür).<br>Diğer seçenekler: Koyu, Açık, **Sarı-siyah yüksek kontrast**, Mavi, Yeşil, **Saydam** (yalnızca gölgeli yazı). |
| Yazı boyutu / genişlik / saydamlık | Arka sıradaki öğrencinin okuyabileceği boyutu ayarlayın. |
| Türkçe satır | Türkçe cümlenin de küçük harfle altta görünmesi. Türkçe öğrenmeye yardımcı olur. |
| Gizle / Temizle | Sınav sırasında altyazıyı gizlemek ya da ekranı temizlemek için. |

### Tahtada parmakla

- **Sürükleyin:** altyazı penceresini istediğiniz yere taşır.
- **Basılı tutun** (ya da sağ tıklayın): ayar menüsü açılır.
- **Çift dokunun:** Türkçe satırı açar ya da kapatır.

Bir öğrenci kendi telefonunda **🙋 Anlamadım** düğmesine basarsa altyazıda "Ahmet tekrar istiyor" yazar ve öğretmenin telefonu titrer.

## 3. Sorun giderme

| Sorun | Çözüm |
|---|---|
| QR kart "Tahta bir ağa bağlı görünmüyor" diyor | Tahtayı okul Wi-Fi'ına ya da kablolu ağa bağlayın ve programı yeniden açın. |
| Telefon sayfası açılmıyor | Telefon ve tahta **aynı ağda** olmalı. Misafir Wi-Fi'ı cihazları birbirinden ayırıyor olabilir. |
| "Mikrofon izni verilmedi" | Adres çubuğundaki kilit / ⚠️ simgesi → İzinler → Mikrofon → İzin ver. |
| "Ses tanıma için internet gerekli" | Telefonun ses tanıması Google/Apple sunucularını kullanır. Mobil veri ya da internetli Wi-Fi gerekir. |
| Altyazı penceresi çıkmadı | Canlı Ders sayfasında **📺 Köşe altyazısını aç** düğmesine basın. Hata mesajı ne yapılacağını söyler. Gerekirse `sudo apt install python3-gi gir1.2-gtk-3.0` komutunu çalıştırın. |
| Güvenlik duvarı açıksa | `sudo ufw allow 8765:8766/tcp` |
| Telefonu değiştirdim / anahtar başkasına geçti | Veri klasöründeki `ogretmen-anahtari.txt` dosyasını silin ve programı yeniden açın. QR kod yenilenir ve eski telefonun bağlantısı kesilir. |

Veriler `~/.local/share/AkilliSinif` klasöründe saklanır.

## 4. Teknik notlar

- Program iki port kullanır:
  - `8765` (HTTP): tahta ve öğrenci telefonları;
  - `8766` (HTTPS): öğretmen telefonu. Telefon tarayıcıları mikrofonu yalnızca güvenli bağlantıda açtığı için bu port gerekir.
- HTTPS sertifikası ilk açılışta tahtada üretilir (ECDSA P-256, kendinden imzalı). Okulda IP adresi değişirse sertifika kendiliğinden yenilenir.
- Öğretmen telefonu, QR kodun içindeki rastgele **öğretmen anahtarıyla** tanınır. Anahtarı olmayan cihazlar yalnızca altyazıyı okuyabilir ve "Anlamadım" gönderebilir.
- Altyazı penceresi Python 3 + GTK 3 ile çizilir. Betik programın içine gömülüdür ve açılışta veri klasörüne yazılır.
  - Pencere: `keep-above`, kenarlıksız, görev çubuğunda görünmez.
  - Wayland oturumunda XWayland (`GDK_BACKEND=x11`) ile açılır.
- Altyazı penceresini kapatmak için: `akilli-sinif -overlay=false`
