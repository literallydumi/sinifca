package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

// Ayarlar öğretmenin değiştirebildiği program ayarlarıdır.
type Ayarlar struct {
	APIAnahtari     string `json:"apiAnahtari"`
	Model           string `json:"model"`
	CevrimiciCeviri bool   `json:"cevrimiciCeviri"`
	OkulAdi         string `json:"okulAdi"`
}

// Ogrenci bir öğrenci profilidir. Gizlilik için yalnızca ad (veya takma ad),
// sınıf ve ana dil tutulur.
type Ogrenci struct {
	ID      string `json:"id"`
	Ad      string `json:"ad"`
	Sinif   string `json:"sinif"`
	AnaDil  string `json:"anaDil"`
	Olustur string `json:"olusturma"`
}

// Sonuc bir test, telaffuz veya etkinlik sonucudur.
type Sonuc struct {
	ID        string         `json:"id"`
	OgrenciID string         `json:"ogrenciId"`
	Tur       string         `json:"tur"` // on-test, son-test, telaffuz, seviye, sohbet, kamera
	Baslik    string         `json:"baslik"`
	Puan      float64        `json:"puan"`
	Toplam    float64        `json:"toplam"`
	Detay     map[string]any `json:"detay,omitempty"`
	Tarih     string         `json:"tarih"`
}

// OzelKelime öğretmenin eklediği kelimedir.
type OzelKelime struct {
	TR     string            `json:"tr"`
	Kat    string            `json:"kat"`
	Emoji  string            `json:"emoji"`
	Ceviri map[string]string `json:"ceviri"`
	Gorsel string            `json:"gorsel,omitempty"`
}

type veriDosyasi struct {
	Ogrenciler    []Ogrenci    `json:"ogrenciler"`
	Sonuclar      []Sonuc      `json:"sonuclar"`
	OzelKelimeler []OzelKelime `json:"ozelKelimeler"`
}

// Depo tüm verileri exe'nin yanındaki klasörde JSON olarak saklar.
// Veritabanı kurulumu gerekmez; klasör kopyalanarak yedeklenebilir.
type Depo struct {
	mu      sync.Mutex
	klasor  string
	ayarlar Ayarlar
	veri    veriDosyasi
	sayac   int64
	overlay *OverlayAyar
}

func YeniDepo(klasor string) (*Depo, error) {
	if err := os.MkdirAll(klasor, 0o755); err != nil {
		return nil, err
	}
	d := &Depo{klasor: klasor, ayarlar: Ayarlar{Model: "claude-opus-5-5", CevrimiciCeviri: true}}
	if err := oku(filepath.Join(klasor, "ayarlar.json"), &d.ayarlar); err != nil {
		return nil, err
	}
	if err := oku(filepath.Join(klasor, "veriler.json"), &d.veri); err != nil {
		return nil, err
	}
	if d.ayarlar.Model == "" {
		d.ayarlar.Model = "claude-opus-5-5"
	}
	return d, nil
}

func oku(yol string, hedef any) error {
	b, err := os.ReadFile(yol)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if len(strings.TrimSpace(string(b))) == 0 {
		return nil
	}
	if err := json.Unmarshal(b, hedef); err != nil {
		// Bozuk dosyayı yedekleyip boş başla; veri kaybını önlemek için silme.
		_ = os.Rename(yol, yol+".bozuk-"+time.Now().Format("20060102-150405"))
		return nil
	}
	return nil
}

func yaz(yol string, kaynak any) error {
	b, err := json.MarshalIndent(kaynak, "", "  ")
	if err != nil {
		return err
	}
	gecici := yol + ".tmp"
	if err := os.WriteFile(gecici, b, 0o644); err != nil {
		return err
	}
	return os.Rename(gecici, yol)
}

func (d *Depo) kaydet() error { return yaz(filepath.Join(d.klasor, "veriler.json"), d.veri) }

func (d *Depo) yeniID(onek string) string {
	d.sayac++
	return fmt.Sprintf("%s%d%03d", onek, time.Now().UnixMilli(), d.sayac%1000)
}

func (d *Depo) Ayarlar() Ayarlar {
	d.mu.Lock()
	defer d.mu.Unlock()
	a := d.ayarlar
	if a.APIAnahtari == "" {
		a.APIAnahtari = os.Getenv("ANTHROPIC_API_KEY")
	}
	return a
}

func (d *Depo) AyarlariKaydet(a Ayarlar) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if a.Model == "" {
		a.Model = "claude-opus-5-5"
	}
	d.ayarlar = a
	return yaz(filepath.Join(d.klasor, "ayarlar.json"), a)
}

func (d *Depo) Ogrenciler() []Ogrenci {
	d.mu.Lock()
	defer d.mu.Unlock()
	out := append([]Ogrenci(nil), d.veri.Ogrenciler...)
	sort.Slice(out, func(i, j int) bool { return strings.ToLower(out[i].Ad) < strings.ToLower(out[j].Ad) })
	return out
}

func (d *Depo) OgrenciEkle(o Ogrenci) (Ogrenci, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	o.Ad = strings.TrimSpace(o.Ad)
	if o.Ad == "" {
		return o, errors.New("öğrenci adı boş olamaz")
	}
	if o.ID == "" {
		o.ID = d.yeniID("o")
		o.Olustur = time.Now().Format(time.RFC3339)
		d.veri.Ogrenciler = append(d.veri.Ogrenciler, o)
	} else {
		bulundu := false
		for i := range d.veri.Ogrenciler {
			if d.veri.Ogrenciler[i].ID == o.ID {
				o.Olustur = d.veri.Ogrenciler[i].Olustur
				d.veri.Ogrenciler[i] = o
				bulundu = true
			}
		}
		if !bulundu {
			return o, errors.New("öğrenci bulunamadı")
		}
	}
	return o, d.kaydet()
}

func (d *Depo) OgrenciSil(id string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	var kalan []Ogrenci
	for _, o := range d.veri.Ogrenciler {
		if o.ID != id {
			kalan = append(kalan, o)
		}
	}
	d.veri.Ogrenciler = kalan
	var kalanS []Sonuc
	for _, s := range d.veri.Sonuclar {
		if s.OgrenciID != id {
			kalanS = append(kalanS, s)
		}
	}
	d.veri.Sonuclar = kalanS
	return d.kaydet()
}

func (d *Depo) SonucEkle(s Sonuc) (Sonuc, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if s.Tur == "" {
		return s, errors.New("sonuç türü gerekli")
	}
	s.ID = d.yeniID("s")
	if s.Tarih == "" {
		s.Tarih = time.Now().Format(time.RFC3339)
	}
	d.veri.Sonuclar = append(d.veri.Sonuclar, s)
	return s, d.kaydet()
}

func (d *Depo) Sonuclar(ogrenciID string) []Sonuc {
	d.mu.Lock()
	defer d.mu.Unlock()
	var out []Sonuc
	for _, s := range d.veri.Sonuclar {
		if ogrenciID == "" || s.OgrenciID == ogrenciID {
			out = append(out, s)
		}
	}
	return out
}

func (d *Depo) SonucSil(id string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	var kalan []Sonuc
	for _, s := range d.veri.Sonuclar {
		if s.ID != id {
			kalan = append(kalan, s)
		}
	}
	d.veri.Sonuclar = kalan
	return d.kaydet()
}

func (d *Depo) OzelKelimeler() []OzelKelime {
	d.mu.Lock()
	defer d.mu.Unlock()
	return append([]OzelKelime(nil), d.veri.OzelKelimeler...)
}

func (d *Depo) OzelKelimeEkle(k OzelKelime) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	k.TR = strings.TrimSpace(k.TR)
	if k.TR == "" {
		return errors.New("kelime boş olamaz")
	}
	for i, v := range d.veri.OzelKelimeler {
		if strings.EqualFold(v.TR, k.TR) {
			d.veri.OzelKelimeler[i] = k
			return d.kaydet()
		}
	}
	d.veri.OzelKelimeler = append(d.veri.OzelKelimeler, k)
	return d.kaydet()
}

func (d *Depo) OzelKelimeSil(tr string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	var kalan []OzelKelime
	for _, v := range d.veri.OzelKelimeler {
		if !strings.EqualFold(v.TR, tr) {
			kalan = append(kalan, v)
		}
	}
	d.veri.OzelKelimeler = kalan
	return d.kaydet()
}
