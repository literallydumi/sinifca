package main

import (
	"context"
	"encoding/json"
	"sync"
	"time"
)

// Canlı ders: öğretmenin konuşması parça parça gelir, her parça bağlı
// öğrencilerin dillerine çevrilir ve Server-Sent Events ile ekranlara iletilir.

type Parca struct {
	ID         int64                   `json:"id"`
	TR         string                  `json:"tr"`
	Ceviriler  map[string]CeviriSonucu `json:"ceviriler"`
	Anahtarlar []SozlukKelime          `json:"anahtarlar,omitempty"`
	Zaman      string                  `json:"zaman"`
	Kaynak     *KaynakBilgi            `json:"kaynak,omitempty"`
}

// KaynakBilgi cümlenin hangi mikrofondan alındığını ve doğrulama durumunu anlatır.
type KaynakBilgi struct {
	Ad         string   `json:"ad"`
	Tur        string   `json:"tur"`
	Puan       int      `json:"puan"`                // 0-100 ses kalitesi puanı
	Adaylar    int      `json:"adaylar"`             // aynı cümleyi duyan mikrofon sayısı
	Dogrulama  string   `json:"dogrulama,omitempty"` // metin, ses, yok
	Dogrulayan []string `json:"dogrulayan,omitempty"`
}

type Olay struct {
	Tur  string `json:"tur"` // parca, ara, anlamadim, temizle, durum
	Veri any    `json:"veri"`
}

type abone struct {
	kanal chan []byte
	dil   string
	ad    string
	rol   string // ogretmen, ogrenci, tahta
}

type CanliDers struct {
	mu           sync.Mutex
	cevirmen     *Cevirmen
	aboneler     map[*abone]bool
	parcalar     []Parca
	sonID        int64
	tahtaDilleri []string
	anlamadim    []map[string]any
}

func YeniCanliDers(c *Cevirmen) *CanliDers {
	return &CanliDers{cevirmen: c, aboneler: map[*abone]bool{}, tahtaDilleri: []string{"ar", "fa"}}
}

func (cd *CanliDers) Abone(dil, ad, rol string) *abone {
	cd.mu.Lock()
	defer cd.mu.Unlock()
	a := &abone{kanal: make(chan []byte, 64), dil: dil, ad: ad, rol: rol}
	cd.aboneler[a] = true
	go cd.durumYayinla()
	return a
}

func (cd *CanliDers) AbonelikBitir(a *abone) {
	cd.mu.Lock()
	delete(cd.aboneler, a)
	cd.mu.Unlock()
	cd.durumYayinla()
}

func (cd *CanliDers) yayinla(o Olay) { cd.yayinlaSecerek(o, nil) }

// yayinlaOgretmene olayı öğrenci olmayan ekranlara (tahta, öğretmen) iletir.
func (cd *CanliDers) yayinlaOgretmene(o Olay) {
	cd.yayinlaSecerek(o, func(a *abone) bool { return a.rol != "ogrenci" })
}

func (cd *CanliDers) yayinlaSecerek(o Olay, uygun func(*abone) bool) {
	b, _ := json.Marshal(o)
	cd.mu.Lock()
	defer cd.mu.Unlock()
	for a := range cd.aboneler {
		if uygun != nil && !uygun(a) {
			continue
		}
		select {
		case a.kanal <- b:
		default: // yavaş istemci: olayı atla, sunucuyu kilitleme
		}
	}
}

// Durum bağlı öğrencilerin listesini döndürür.
func (cd *CanliDers) Durum() map[string]any {
	cd.mu.Lock()
	defer cd.mu.Unlock()
	var ogrenciler []map[string]string
	for a := range cd.aboneler {
		if a.rol == "ogrenci" {
			ogrenciler = append(ogrenciler, map[string]string{"ad": a.ad, "dil": a.dil})
		}
	}
	return map[string]any{
		"ogrenciler":   ogrenciler,
		"tahtaDilleri": cd.tahtaDilleri,
		"parcaSayisi":  len(cd.parcalar),
	}
}

func (cd *CanliDers) durumYayinla() { cd.yayinla(Olay{Tur: "durum", Veri: cd.Durum()}) }

func (cd *CanliDers) TahtaDilleriAyarla(diller []string) {
	cd.mu.Lock()
	cd.tahtaDilleri = diller
	cd.mu.Unlock()
	cd.durumYayinla()
}

// gerekliDiller tahta ve bağlı öğrencilerin dillerinin birleşimidir.
func (cd *CanliDers) gerekliDiller() []string {
	cd.mu.Lock()
	defer cd.mu.Unlock()
	set := map[string]bool{}
	for _, d := range cd.tahtaDilleri {
		set[d] = true
	}
	for a := range cd.aboneler {
		if a.dil != "" && a.dil != "tr" {
			set[a.dil] = true
		}
	}
	var out []string
	for d := range set {
		out = append(out, d)
	}
	return out
}

// AraMetin henüz tamamlanmamış (konuşma sürerken) Türkçe metni iletir.
func (cd *CanliDers) AraMetin(metin string) {
	cd.yayinla(Olay{Tur: "ara", Veri: map[string]string{"tr": metin}})
}

// ParcaEkle tamamlanmış bir cümleyi tüm gerekli dillere paralel çevirip yayınlar.
func (cd *CanliDers) ParcaEkle(ctx context.Context, metin string) Parca {
	return cd.ParcaEkleKaynakli(ctx, metin, nil)
}

// ParcaEkleKaynakli ParcaEkle ile aynıdır; ek olarak mikrofon bilgisini taşır.
func (cd *CanliDers) ParcaEkleKaynakli(ctx context.Context, metin string, kaynak *KaynakBilgi) Parca {
	diller := cd.gerekliDiller()
	sonuclar := make(map[string]CeviriSonucu, len(diller))
	var smu sync.Mutex
	var wg sync.WaitGroup
	cctx, iptal := context.WithTimeout(ctx, 10*time.Second)
	defer iptal()
	for _, d := range diller {
		wg.Add(1)
		go func(d string) {
			defer wg.Done()
			s := cd.cevirmen.Cevir(cctx, metin, "tr", d)
			smu.Lock()
			sonuclar[d] = s
			smu.Unlock()
		}(d)
	}
	wg.Wait()

	cd.mu.Lock()
	cd.sonID++
	p := Parca{
		ID:         cd.sonID,
		TR:         metin,
		Ceviriler:  sonuclar,
		Anahtarlar: cd.cevirmen.sozluk.AnahtarKelimeler(metin),
		Zaman:      time.Now().Format("15:04:05"),
		Kaynak:     kaynak,
	}
	cd.parcalar = append(cd.parcalar, p)
	if len(cd.parcalar) > 300 {
		cd.parcalar = cd.parcalar[len(cd.parcalar)-300:]
	}
	cd.mu.Unlock()
	cd.yayinla(Olay{Tur: "parca", Veri: p})
	return p
}

// Gecmis yeni bağlanan bir öğrencinin kaçırdığı son parçaları, onun diline
// çevrilmiş olarak döndürür.
func (cd *CanliDers) Gecmis(ctx context.Context, dil string, adet int) []Parca {
	cd.mu.Lock()
	bas := 0
	if len(cd.parcalar) > adet {
		bas = len(cd.parcalar) - adet
	}
	kopya := append([]Parca(nil), cd.parcalar[bas:]...)
	cd.mu.Unlock()
	for i := range kopya {
		if dil == "" || dil == "tr" {
			continue
		}
		if _, ok := kopya[i].Ceviriler[dil]; !ok {
			yeni := make(map[string]CeviriSonucu, len(kopya[i].Ceviriler)+1)
			for k, v := range kopya[i].Ceviriler {
				yeni[k] = v
			}
			yeni[dil] = cd.cevirmen.Cevir(ctx, kopya[i].TR, "tr", dil)
			kopya[i].Ceviriler = yeni
		}
	}
	return kopya
}

func (cd *CanliDers) Anlamadim(ad, dil string, parcaID int64) {
	kayit := map[string]any{"ad": ad, "dil": dil, "parcaId": parcaID, "zaman": time.Now().Format("15:04:05")}
	cd.mu.Lock()
	cd.anlamadim = append(cd.anlamadim, kayit)
	cd.mu.Unlock()
	cd.yayinla(Olay{Tur: "anlamadim", Veri: kayit})
}

func (cd *CanliDers) Temizle() {
	cd.mu.Lock()
	cd.parcalar = nil
	cd.anlamadim = nil
	cd.mu.Unlock()
	cd.yayinla(Olay{Tur: "temizle"})
}

// Metin dersin tüm Türkçe dökümünü döndürür (ders notu olarak kaydetmek için).
func (cd *CanliDers) Parcalar() []Parca {
	cd.mu.Lock()
	defer cd.mu.Unlock()
	return append([]Parca(nil), cd.parcalar...)
}
