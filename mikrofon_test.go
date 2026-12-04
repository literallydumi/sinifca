package main

import (
	"encoding/json"
	"testing"
	"time"
)

// parcaBekle tahta aboneliğinden bir sonraki parçayı okur.
func parcaBekle(t *testing.T, a *abone, sure time.Duration) (Parca, bool) {
	t.Helper()
	zaman := time.After(sure)
	for {
		select {
		case b := <-a.kanal:
			var o struct {
				Tur  string `json:"tur"`
				Veri Parca  `json:"veri"`
			}
			_ = json.Unmarshal(b, &o)
			if o.Tur == "parca" {
				return o.Veri, true
			}
		case <-zaman:
			return Parca{}, false
		}
	}
}

func hakemOrtami(t *testing.T) (*SesHakemi, *abone) {
	srv, _ := testOrtami(t)
	h := srv.hakem
	h.pencere = 150 * time.Millisecond
	a := srv.canli.Abone("", "", "tahta")
	t.Cleanup(func() { srv.canli.AbonelikBitir(a) })
	return h, a
}

func TestHakemEnIyiMikrofonuSecer(t *testing.T) {
	h, a := hakemOrtami(t)
	h.Durum("tahta1", "Tahta", "tahta", true, 0.2, true)
	h.Durum("tel1", "Telefon", "telefon", true, 0.8, true)

	// Tahta uzaktan duyduğu için cümleyi eksik ve düşük güvenle tanıdı.
	h.Son("tahta1", "kesirleri toplarken paydalar", 0.55, 0.15)
	h.Son("tel1", "Kesirleri toplarken paydalar eşit olmalı", 0.93, 0.8)

	p, ok := parcaBekle(t, a, 2*time.Second)
	if !ok {
		t.Fatal("cümle yayınlanmadı")
	}
	if p.TR != "Kesirleri toplarken paydalar eşit olmalı" || p.Kaynak == nil || p.Kaynak.Ad != "Telefon" {
		t.Fatalf("en iyi kaynak seçilmedi: %q %+v", p.TR, p.Kaynak)
	}
	if p.Kaynak.Dogrulama != "metin" || p.Kaynak.Adaylar != 2 {
		t.Fatalf("iki mikrofon aynı cümleyi duyduysa doğrulanmalı: %+v", p.Kaynak)
	}
	if _, fazla := parcaBekle(t, a, 300*time.Millisecond); fazla {
		t.Fatal("aynı cümle iki kez yayınlanmamalı")
	}
}

func TestHakemFarkliCumleleriAyiriyor(t *testing.T) {
	h, a := hakemOrtami(t)
	h.Durum("t", "Tahta", "tahta", true, 0.5, true)
	h.Durum("p", "Telefon", "telefon", true, 0.5, true)
	h.Son("p", "Defterlerinizi açın", 0.9, 0.7)
	h.Son("p", "Bugün kesirleri öğreneceğiz", 0.9, 0.7)
	sayi := 0
	for {
		if _, ok := parcaBekle(t, a, 600*time.Millisecond); !ok {
			break
		}
		sayi++
	}
	if sayi != 2 {
		t.Fatalf("aynı mikrofondan gelen iki ayrı cümle ayrı yayınlanmalı, gelen: %d", sayi)
	}
}

func TestHakemSesDogrulamasi(t *testing.T) {
	h, a := hakemOrtami(t)
	// Tahta tarayıcısı yazıya dökemiyor (ör. Firefox) ama sesi ölçüyor.
	h.Durum("tahta1", "Tahta", "tahta", false, 0.6, true)
	h.Durum("tel1", "Telefon", "telefon", true, 0.7, true)
	h.Son("tel1", "Haritayı açalım", 0.9, 0.7)
	p, ok := parcaBekle(t, a, time.Second)
	if !ok || p.Kaynak.Dogrulama != "ses" || len(p.Kaynak.Dogrulayan) != 1 {
		t.Fatalf("tahta mikrofonu konuşmayı duyduysa ses doğrulaması olmalı: %+v", p.Kaynak)
	}
}

func TestHakemSikiDogrulama(t *testing.T) {
	h, a := hakemOrtami(t)
	h.SikiDogrulamaAyarla(true)
	h.Durum("tahta1", "Tahta", "tahta", false, 0.01, false) // sınıf sessiz
	h.Durum("tel1", "Telefon", "telefon", true, 0.7, true)
	h.Son("tel1", "Sınıf dışından gelen metin", 0.9, 0.7)
	if p, ok := parcaBekle(t, a, 400*time.Millisecond); ok {
		t.Fatalf("sıkı doğrulamada tahta duymadıysa yayınlanmamalı: %+v", p)
	}
	h.SikiDogrulamaAyarla(false)
	h.Son("tel1", "Şimdi yayınlanmalı", 0.9, 0.7)
	if p, ok := parcaBekle(t, a, time.Second); !ok || p.Kaynak.Dogrulama != "yok" {
		t.Fatalf("sıkı doğrulama kapalıyken yayınlanmalı (doğrulanmamış olarak): %+v", p.Kaynak)
	}
}

func TestHakemTekMikrofonBeklemez(t *testing.T) {
	h, a := hakemOrtami(t)
	h.pencere = 5 * time.Second
	h.Durum("tel1", "Telefon", "telefon", true, 0.7, true)
	bas := time.Now()
	h.Son("tel1", "Merhaba çocuklar", 0.9, 0.7)
	p, ok := parcaBekle(t, a, time.Second)
	if !ok || time.Since(bas) > time.Second {
		t.Fatal("tek mikrofon varken hakem beklememeli")
	}
	if p.Kaynak.Dogrulama != "" {
		t.Fatalf("tek mikrofonda doğrulama durumu boş olmalı: %q", p.Kaynak.Dogrulama)
	}
}

func TestHakemAraMetinLideri(t *testing.T) {
	h, a := hakemOrtami(t)
	h.Ara("tel1", "kesir")
	h.Ara("tahta1", "kes") // lider konuşurken diğerinin ara metni gösterilmez
	gelen := []string{}
	zaman := time.After(300 * time.Millisecond)
	for bitti := false; !bitti; {
		select {
		case b := <-a.kanal:
			var o struct {
				Tur  string         `json:"tur"`
				Veri map[string]any `json:"veri"`
			}
			_ = json.Unmarshal(b, &o)
			if o.Tur == "ara" {
				gelen = append(gelen, o.Veri["tr"].(string))
			}
		case <-zaman:
			bitti = true
		}
	}
	if len(gelen) != 1 || gelen[0] != "kesir" {
		t.Fatalf("yalnızca lider mikrofonun ara metni gösterilmeli: %v", gelen)
	}
}

func TestMetinBenzerligi(t *testing.T) {
	if b := metinBenzerligi("Kesirleri toplarken paydalar", "kesirleri toplarken paydalar eşit olmalı"); b < 0.6 {
		t.Fatalf("benzer cümleler: %f", b)
	}
	if b := metinBenzerligi("Defterlerinizi açın", "Bugün kesirleri öğreneceğiz"); b > 0.1 {
		t.Fatalf("farklı cümleler: %f", b)
	}
}
