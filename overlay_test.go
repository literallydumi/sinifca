package main

import (
	"crypto/tls"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestOgretmenTelefonuAnahtarla(t *testing.T) {
	srv, d := testOrtami(t)
	k, err := ogretmenAnahtariYukle(d.klasor)
	if err != nil || len(k) < 16 {
		t.Fatalf("anahtar üretilemedi: %q %v", k, err)
	}
	if k2, _ := ogretmenAnahtariYukle(d.klasor); k2 != k {
		t.Fatal("anahtar kalıcı olmalı")
	}
	srv.anahtarDeg.Store(k)
	h := srv.Router()
	istek := func(method, yol, ip, govde string, baslik map[string]string) int {
		r := httptest.NewRequest(method, yol, strings.NewReader(govde))
		r.RemoteAddr = ip + ":5555"
		for a, v := range baslik {
			r.Header.Set(a, v)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	tel := "192.168.1.50"
	if c := istek("POST", "/api/canli/metin", tel, `{"metin":"merhaba","son":false}`, map[string]string{"X-Ogretmen-Anahtar": k}); c != 200 {
		t.Fatalf("anahtarlı telefon metin gönderebilmeli: %d", c)
	}
	if c := istek("POST", "/api/canli/metin", tel, `{"metin":"merhaba","son":false}`, map[string]string{"X-Ogretmen-Anahtar": k + "x"}); c != 403 {
		t.Fatalf("yanlış anahtar reddedilmeli: %d", c)
	}
	if c := istek("POST", "/api/overlay", tel, `{"konum":"sol-ust"}`, nil); c != 403 {
		t.Fatalf("anahtarsız cihaz altyazı ayarını değiştirememeli: %d", c)
	}
	if c := istek("POST", "/api/overlay?k="+k, tel, `{"konum":"sol-ust"}`, nil); c != 200 {
		t.Fatalf("anahtar sorgu parametresiyle de kabul edilmeli: %d", c)
	}
	if c := istek("POST", "/api/ogretmen-anahtari/yenile", tel, ``, map[string]string{"X-Ogretmen-Anahtar": k}); c != 403 {
		t.Fatalf("anahtar yalnızca tahtadan yenilenebilmeli: %d", c)
	}
	// Anahtar bilgisi ağdaki cihaza sızmamalı
	r := httptest.NewRequest("GET", "/api/bilgi", nil)
	r.RemoteAddr = tel + ":1"
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if strings.Contains(w.Body.String(), k) {
		t.Fatal("öğretmen anahtarı öğrenciye gösterilmemeli")
	}
}

func TestOverlayAyarlari(t *testing.T) {
	srv, d := testOrtami(t)
	h := srv.Router()
	tahta := srv.canli.Abone("", "", "tahta")
	defer srv.canli.AbonelikBitir(tahta)

	r := httptest.NewRequest("POST", "/api/overlay", strings.NewReader(`{"renk":"kontrast","yaziBoyutu":44,"opaklik":7,"arkaRenk":"kirmizi"}`))
	r.RemoteAddr = "127.0.0.1:1"
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	var o OverlayAyar
	_ = json.Unmarshal(w.Body.Bytes(), &o)
	if o.Renk != "kontrast" || o.YaziBoyutu != 44 {
		t.Fatalf("ayar kaydedilmedi: %+v", o)
	}
	if o.Opaklik != 0.85 || o.ArkaRenk != "#111827" || o.Konum != "sag-alt" {
		t.Fatalf("geçersiz değerler düzeltilmeli, gönderilmeyenler korunmalı: %+v", o)
	}
	// Kalıcılık
	d2, _ := YeniDepo(d.klasor)
	if d2.Overlay().Renk != "kontrast" {
		t.Fatal("altyazı ayarları kalıcı olmalı")
	}
	// Tahtaya yayın
	zaman := time.After(time.Second)
	for {
		select {
		case b := <-tahta.kanal:
			if strings.Contains(string(b), `"tur":"overlay"`) {
				return
			}
		case <-zaman:
			t.Fatal("altyazı ayarı tahtaya yayınlanmadı")
		}
	}
}

func TestSertifika(t *testing.T) {
	dir := t.TempDir()
	ip := net.ParseIP("192.168.7.9").To4()
	c, err := sertifikaHazirla(dir, []net.IP{ip})
	if err != nil {
		t.Fatal(err)
	}
	if !sertifikaUygun(c, []net.IP{ip}) {
		t.Fatal("sertifika IP'yi içermeli")
	}
	if sertifikaUygun(c, []net.IP{net.ParseIP("10.0.0.3").To4()}) {
		t.Fatal("IP değişince sertifika yenilenmeli")
	}
	c2, _ := sertifikaHazirla(dir, []net.IP{ip})
	if string(c2.Certificate[0]) != string(c.Certificate[0]) {
		t.Fatal("uygun sertifika yeniden kullanılmalı")
	}
	// Gerçek bir TLS sunucusu olarak çalıştığını doğrula
	srv := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) }))
	srv.TLS = &tls.Config{Certificates: []tls.Certificate{c}}
	srv.StartTLS()
	defer srv.Close()
	cl := &http.Client{Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}}}
	res, err := cl.Get(srv.URL)
	if err != nil || res.StatusCode != 200 {
		t.Fatalf("HTTPS çalışmadı: %v", err)
	}
}

func TestOverlayBetigiGomulu(t *testing.T) {
	if !strings.Contains(string(overlayBetigi), "Gtk.Window") {
		t.Fatal("altyazı betiği gömülmemiş")
	}
}
