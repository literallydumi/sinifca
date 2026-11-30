package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func testOrtami(t *testing.T) (*Sunucu, *Depo) {
	t.Helper()
	d, err := YeniDepo(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	s, err := SozlukYukle(webFS)
	if err != nil {
		t.Fatal(err)
	}
	c := YeniCevirmen(s, d)
	// Testlerde internete çıkma: sahte çeviri servisi
	c.servisler = []ceviriServisi{{"sahte", func(ctx context.Context, metin, k, h string) (string, error) {
		if strings.Contains(metin, "HATA") {
			return "", errors.New("servis yok")
		}
		return "[" + h + "] " + metin, nil
	}}}
	web, _ := fs.Sub(webFS, "web")
	srv := YeniSunucu(d, c, YeniYZ(d), YeniCanliDers(c), s, http.FS(web))
	return srv, d
}

func TestNormalize(t *testing.T) {
	if got := Normalize("  KİTAPLARINIZI Açın!  "); got != "kitaplarınızı açın" {
		t.Fatalf("Normalize = %q", got)
	}
	if got := Normalize("IŞIK"); got != "ışık" {
		t.Fatalf("Türkçe I dönüşümü hatalı: %q", got)
	}
}

func TestSozlukTamEslesme(t *testing.T) {
	s, _ := SozlukYukle(webFS)
	tam, _ := s.Cevir("Kitaplarınızı açın.", "ar")
	if tam != "افتحوا كتبكم" {
		t.Fatalf("tam eşleşme bulunamadı: %q", tam)
	}
}

func TestAnahtarKelimelerEkliHal(t *testing.T) {
	s, _ := SozlukYukle(webFS)
	k := s.AnahtarKelimeler("Bugün üçgenlerin alanını ve kesirleri öğreneceğiz")
	var bulunan []string
	for _, x := range k {
		bulunan = append(bulunan, x.TR)
	}
	j := strings.Join(bulunan, ",")
	if !strings.Contains(j, "üçgen") || !strings.Contains(j, "kesir") {
		t.Fatalf("ekli kelimeler bulunamadı: %s", j)
	}
}

func TestSozlukTumKelimelerDolu(t *testing.T) {
	s, _ := SozlukYukle(webFS)
	for _, k := range s.Kelimeler {
		for _, d := range []string{"en", "ar", "fa", "ru", "uk"} {
			if strings.TrimSpace(k.Dilde(d)) == "" {
				t.Errorf("%q için %s çevirisi eksik", k.TR, d)
			}
		}
	}
	if len(s.Kelimeler) < 100 {
		t.Errorf("sözlükte en az 100 kelime bekleniyordu, %d var", len(s.Kelimeler))
	}
}

func TestCevirmenSirasi(t *testing.T) {
	srv, _ := testOrtami(t)
	c := srv.cevirmen
	// Sözlükte olan ifade servise gitmeden çevrilir
	if r := c.Cevir(context.Background(), "Soru var mı?", "tr", "ru"); r.Kaynak != "sozluk" || r.Metin != "Есть вопросы?" {
		t.Fatalf("sözlük çevirisi bekleniyordu: %+v", r)
	}
	// Sözlükte olmayan cümle servise gider
	if r := c.Cevir(context.Background(), "Bugün hava güzel", "tr", "fa"); r.Kaynak != "sahte" {
		t.Fatalf("servis çevirisi bekleniyordu: %+v", r)
	}
	// Servis çalışmazsa anahtar kelimelerle döner
	r := c.Cevir(context.Background(), "HATA kalem ve defter", "tr", "ar")
	if r.Kaynak != "yok" || len(r.Anahtarlar) != 2 {
		t.Fatalf("çevrimdışı yedek bekleniyordu: %+v", r)
	}
}

func TestGoogleCozumle(t *testing.T) {
	ham := []byte(`[[["مرحبا ","Merhaba ",null,null,10],["أصدقاء","arkadaşlar",null,null,10]],null,"tr"]`)
	got, err := googleCozumle(ham)
	if err != nil || got != "مرحبا أصدقاء" {
		t.Fatalf("googleCozumle = %q, %v", got, err)
	}
}

func TestDepoKalicilik(t *testing.T) {
	klasor := t.TempDir()
	d, _ := YeniDepo(klasor)
	o, err := d.OgrenciEkle(Ogrenci{Ad: "Zahra", AnaDil: "fa", Sinif: "6-A"})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := d.SonucEkle(Sonuc{OgrenciID: o.ID, Tur: "on-test", Puan: 2, Toplam: 10}); err != nil {
		t.Fatal(err)
	}
	if _, err := d.OgrenciEkle(Ogrenci{Ad: "  "}); err == nil {
		t.Fatal("boş ad kabul edilmemeli")
	}
	d2, _ := YeniDepo(klasor)
	if len(d2.Ogrenciler()) != 1 || len(d2.Sonuclar(o.ID)) != 1 {
		t.Fatal("veriler diske kaydedilmemiş")
	}
	_ = d2.OgrenciSil(o.ID)
	if len(d2.Sonuclar("")) != 0 {
		t.Fatal("öğrenci silinince sonuçları da silinmeli")
	}
}

func TestOgrenciCihaziYonetimeErisemez(t *testing.T) {
	srv, _ := testOrtami(t)
	h := srv.Router()

	istek := func(method, yol, ip string, govde string) int {
		r := httptest.NewRequest(method, yol, strings.NewReader(govde))
		r.RemoteAddr = ip + ":5555"
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	if k := istek("GET", "/api/ayarlar", "192.168.1.20", ""); k != http.StatusForbidden {
		t.Fatalf("ağdaki cihaz ayarları görebilmemeli: %d", k)
	}
	if k := istek("POST", "/api/ogrenciler", "192.168.1.20", `{"ad":"x"}`); k != http.StatusForbidden {
		t.Fatalf("ağdaki cihaz öğrenci ekleyememeli: %d", k)
	}
	if k := istek("POST", "/api/canli/metin", "192.168.1.20", `{"metin":"x","son":true}`); k != http.StatusForbidden {
		t.Fatalf("ağdaki cihaz canlı derse metin gönderememeli: %d", k)
	}
	if k := istek("POST", "/api/canli/anlamadim", "192.168.1.20", `{"ad":"Ali","dil":"ar"}`); k != http.StatusOK {
		t.Fatalf("öğrenci 'anlamadım' gönderebilmeli: %d", k)
	}
	if k := istek("GET", "/api/ayarlar", "127.0.0.1", ""); k != http.StatusOK {
		t.Fatalf("öğretmen bilgisayarı ayarlara erişebilmeli: %d", k)
	}
	if k := istek("GET", "/ogrenci.html", "192.168.1.20", ""); k != http.StatusOK {
		t.Fatalf("öğrenci sayfası açılmalı: %d", k)
	}
}

func TestCanliDersYayini(t *testing.T) {
	srv, _ := testOrtami(t)
	cd := srv.canli
	ogr := cd.Abone("ru", "Ivan", "ogrenci")
	defer cd.AbonelikBitir(ogr)

	cd.ParcaEkle(context.Background(), "Bugün yeni bir konuya başlıyoruz")
	zaman := time.After(2 * time.Second)
	for {
		select {
		case b := <-ogr.kanal:
			var o struct {
				Tur  string `json:"tur"`
				Veri Parca  `json:"veri"`
			}
			_ = json.Unmarshal(b, &o)
			if o.Tur != "parca" {
				continue
			}
			if c := o.Veri.Ceviriler["ru"]; c.Metin == "" {
				t.Fatalf("öğrencinin dili (ru) çevrilmemiş: %+v", o.Veri.Ceviriler)
			}
			if _, ok := o.Veri.Ceviriler["ar"]; !ok {
				t.Fatal("tahta dili (ar) çevrilmemiş")
			}
			return
		case <-zaman:
			t.Fatal("parça yayınlanmadı")
		}
	}
}

func TestCSVRapor(t *testing.T) {
	srv, d := testOrtami(t)
	o, _ := d.OgrenciEkle(Ogrenci{Ad: "Ahmet", AnaDil: "ar"})
	d.SonucEkle(Sonuc{OgrenciID: o.ID, Tur: "son-test", Baslik: "Sınıf Eşyaları", Puan: 8, Toplam: 10})
	r := httptest.NewRequest("GET", "/api/rapor.csv", nil)
	r.RemoteAddr = "127.0.0.1:1"
	w := httptest.NewRecorder()
	srv.Router().ServeHTTP(w, r)
	b := w.Body.Bytes()
	if !bytes.HasPrefix(b, []byte("\xEF\xBB\xBF")) || !strings.Contains(string(b), "Ahmet;;Arapça;Son test;Sınıf Eşyaları;8;10;80") {
		t.Fatalf("CSV beklenen içerikte değil:\n%s", b)
	}
}
