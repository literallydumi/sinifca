# Teachable Machine ile Sınıf Eşyalarını Tanıyan Model Eğitme

Bu rehberle 10 sınıf eşyasını tanıyan bir yapay zekâ modeli eğitip **Kamera ile Nesne Tanıma** modülüne yükleyeceksiniz. Toplam süre yaklaşık 30-45 dakikadır.

## 1. Model eğitme

1. Bilgisayarda Edge veya Chrome ile **https://teachablemachine.withgoogle.com** adresini açın → **Get Started** → **Image Project** → **Standard image model**.
2. Her eşya için bir sınıf (Class) oluşturun. **Sınıf adlarını Türkçe ve küçük harfle yazın.** Uygulama bu adlarla çeviriyi sözlükten bulur:

   `kalem`, `kurşun kalem`, `defter`, `silgi`, `kitap`, `cetvel`, `makas`, `çanta`, `kalemtıraş`, `yapıştırıcı`

3. Bir sınıf daha ekleyip adını **`arka plan`** koyun. Kameraya hiçbir eşya göstermeden boş masanın ve sınıfın fotoğraflarını çekin. Bu sınıf tanındığında uygulama hiçbir şey söylemez.
4. Her sınıf için **Webcam → Hold to Record** ile **en az 150-200 fotoğraf** çekin:
   - Eşyayı farklı açılardan, uzaklıklardan ve ışıklarda gösterin.
   - Farklı renkte kalemler, farklı defterler kullanın.
   - Eşyayı farklı kişilerin elinde gösterin.
5. **Train Model** düğmesine basın ve eğitimin bitmesini bekleyin (1-3 dakika).
6. Sağdaki **Preview** bölümünde test edin. Karışan eşyalar varsa onlara daha fazla fotoğraf ekleyip tekrar eğitin.

## 2. Modeli dışa aktarma

**Export Model** düğmesine basın. İki seçenek vardır:

- **A) İnternetli kullanım:** **Upload (shareable link)** → **Upload my model** ile modeli yükleyin. Çıkan bağlantıyı (`https://teachablemachine.withgoogle.com/models/.../`) kopyalayın.
- **B) İnternetsiz kullanım (önerilir):** **Download my model** ile ZIP dosyasını indirip açın. İçinden 3 dosya çıkar: `model.json`, `metadata.json`, `weights.bin`.

## 3. Uygulamaya yükleme

1. Akıllı Sınıf Asistanı'nda **📷 Kamera ile Nesne Tanıma** sayfasını açın.
2. Bağlantıyı yapıştırın **veya** "indirilen dosyalar" kutusundan 3 dosyayı birlikte seçin (Ctrl ile).
3. **📥 Modeli yükle** düğmesine basın. Kamera açılır.
4. Bir eşyayı kameraya 1 saniye gösterin. Ekranda Türkçesi, öğrencinin dilindeki karşılığı ve emojisi görünür; önce Türkçesi, sonra çevirisi sesli okunur.
5. "Tanıma eşiği" kaydırıcısı ile ne kadar emin olunca tanıyacağını ayarlayabilirsiniz (varsayılan %85).

## Neden işe yarıyor? (Jüriye anlatmak için)

Teachable Machine, milyonlarca görselle önceden eğitilmiş **MobileNet** adlı bir evrişimli sinir ağının son katmanını bizim fotoğraflarımızla yeniden eğitir. Buna **transfer öğrenme** denir. Bu sayede birkaç yüz fotoğrafla, birkaç dakikada doğru çalışan bir model elde edilir. Model tarayıcıda (TensorFlow.js) çalışır; kamera görüntüsü hiçbir yere gönderilmez.
