package main

import (
	"context"
	"math"
	"sort"
	"strings"
	"sync"
	"time"
)

// Ses Hakemi: Birden fazla mikrofon (tahtanın kendi mikrofonu, öğretmen
// telefonları) aynı anda dinler. Aynı cümle birden çok mikrofondan gelirse
// hakem kısa bir süre bekleyip adayları karşılaştırır ve en kaliteli olanı
// (tanıma güveni + sinyal/gürültü oranı + cümle bütünlüğü) yayınlar.
// İkinci bir mikrofon da aynı anda konuşma duyduysa cümle "doğrulanmış" sayılır.

const (
	hakemPenceresi   = 1300 * time.Millisecond // aynı cümlenin diğer mikrofonlardan gelmesini bekleme süresi
	kaynakZamanAsimi = 8 * time.Second         // bu süre haber vermeyen mikrofon listeden düşer
	liderSuresi      = 1500 * time.Millisecond
)

type seviyeOrnek struct {
	zaman     time.Time
	konusuyor bool
	snr       float64
}

// MikKaynak bağlı bir mikrofondur.
type MikKaynak struct {
	ID        string  `json:"id"`
	Ad        string  `json:"ad"`
	Tur       string  `json:"tur"`    // tahta, telefon
	Tanima    bool    `json:"tanima"` // konuşmayı yazıya dökebiliyor mu (yoksa yalnızca ses doğrular)
	Seviye    float64 `json:"seviye"` // 0-1 anlık sinyal/gürültü
	Konusuyor bool    `json:"konusuyor"`
	Guven     float64 `json:"guven"` // son cümlenin tanıma güveni
	Puan      int     `json:"puan"`  // son cümlenin kalite puanı
	Gonderim  int     `json:"gonderim"`
	Kazanma   int     `json:"kazanma"`
	Lider     bool    `json:"lider"`
	son       time.Time
	gecmis    []seviyeOrnek
}

type aday struct {
	kaynakID string
	metin    string
	guven    float64
	snr      float64
	puan     float64
	zaman    time.Time
}

type SesHakemi struct {
	mu            sync.Mutex
	canli         *CanliDers
	kaynaklar     map[string]*MikKaynak
	bekleyen      []aday
	zamanlayici   *time.Timer
	lider         string
	liderZaman    time.Time
	sonYayin      time.Time
	sikiDogrulama bool
	simdi         func() time.Time
	pencere       time.Duration
}

func YeniSesHakemi(c *CanliDers) *SesHakemi {
	return &SesHakemi{canli: c, kaynaklar: map[string]*MikKaynak{}, simdi: time.Now, pencere: hakemPenceresi}
}

// SikiDogrulama açıkken, başka mikrofon bağlıysa ve hiçbiri konuşma duymadıysa
// cümle yayınlanmaz (sınıf dışından gönderilen metinleri engeller).
func (h *SesHakemi) SikiDogrulamaAyarla(acik bool) {
	h.mu.Lock()
	h.sikiDogrulama = acik
	h.mu.Unlock()
	h.listeYayinla(true)
}

func kirp(s string, n int) string {
	s = strings.TrimSpace(s)
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

func sinirla(x, a, b float64) float64 {
	if math.IsNaN(x) {
		return a
	}
	return math.Max(a, math.Min(b, x))
}

// Durum mikrofonun düzenli "nabız" bildirimidir (yaklaşık 3 kez/sn).
func (h *SesHakemi) Durum(id, ad, tur string, tanima bool, seviye float64, konusuyor bool) {
	id = kirp(id, 40)
	if id == "" {
		return
	}
	h.mu.Lock()
	k := h.kaynaklar[id]
	yeni := k == nil
	if yeni {
		k = &MikKaynak{ID: id}
		h.kaynaklar[id] = k
	}
	if tur != "tahta" {
		tur = "telefon"
	}
	k.Ad, k.Tur, k.Tanima = kirp(ad, 30), tur, tanima
	if k.Ad == "" {
		k.Ad = map[string]string{"tahta": "Tahta", "telefon": "Telefon"}[tur]
	}
	k.Seviye, k.Konusuyor = sinirla(seviye, 0, 1), konusuyor
	simdi := h.simdi()
	k.son = simdi
	k.gecmis = append(k.gecmis, seviyeOrnek{simdi, konusuyor, k.Seviye})
	if len(k.gecmis) > 300 { // ~90 sn
		k.gecmis = k.gecmis[len(k.gecmis)-300:]
	}
	h.mu.Unlock()
	h.listeYayinla(yeni)
}

// Kaynaklar bağlı mikrofonların listesidir.
func (h *SesHakemi) Kaynaklar() []MikKaynak {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.listeKilitli()
}

func (h *SesHakemi) listeKilitli() []MikKaynak {
	simdi := h.simdi()
	out := []MikKaynak{}
	for id, k := range h.kaynaklar {
		if simdi.Sub(k.son) > kaynakZamanAsimi {
			delete(h.kaynaklar, id)
			continue
		}
		c := *k
		c.gecmis = nil
		c.Lider = id == h.lider
		out = append(out, c)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Tur != out[j].Tur {
			return out[i].Tur == "tahta"
		}
		return out[i].Ad < out[j].Ad
	})
	return out
}

// listeYayinla mikrofon listesini öğretmen ekranlarına en fazla 3 kez/sn gönderir.
func (h *SesHakemi) listeYayinla(hemen bool) {
	h.mu.Lock()
	simdi := h.simdi()
	if !hemen && simdi.Sub(h.sonYayin) < 330*time.Millisecond {
		h.mu.Unlock()
		return
	}
	h.sonYayin = simdi
	liste := h.listeKilitli()
	siki := h.sikiDogrulama
	h.mu.Unlock()
	h.canli.yayinlaOgretmene(Olay{Tur: "mikrofonlar", Veri: map[string]any{"liste": liste, "sikiDogrulama": siki}})
}

// Ara konuşma sürerken gelen geçici metindir. Titremeyi önlemek için yalnızca
// "lider" mikrofonun ara metni gösterilir; lider susarsa diğerine geçilir.
func (h *SesHakemi) Ara(id, metin string) {
	h.mu.Lock()
	simdi := h.simdi()
	if h.lider != id && h.lider != "" && simdi.Sub(h.liderZaman) < liderSuresi {
		h.mu.Unlock()
		return
	}
	degisti := h.lider != id
	h.lider, h.liderZaman = id, simdi
	h.mu.Unlock()
	h.canli.AraMetin(metin)
	if degisti {
		h.listeYayinla(true)
	}
}

// puanla 0-1 arası kalite puanı üretir.
func puanla(metin string, guven, snr float64) float64 {
	if guven <= 0 || guven > 1 { // Android Chrome çoğu zaman 0 döndürür: bilinmiyor
		guven = 0.75
	}
	if snr < 0 || snr > 1 {
		snr = 0.5 // ses ölçülemedi
	}
	kelime := float64(len(strings.Fields(metin)))
	return 0.5*guven + 0.35*snr + 0.15*math.Min(kelime/10, 1)
}

// metinBenzerligi iki tanıma sonucunun kelime örtüşmesidir (Dice katsayısı, 0-1).
func metinBenzerligi(a, b string) float64 {
	ka, kb := strings.Fields(Normalize(a)), strings.Fields(Normalize(b))
	if len(ka) == 0 || len(kb) == 0 {
		return 0
	}
	say := map[string]int{}
	for _, k := range ka {
		say[k]++
	}
	ortak := 0
	for _, k := range kb {
		if say[k] > 0 {
			say[k]--
			ortak++
		}
	}
	return 2 * float64(ortak) / float64(len(ka)+len(kb))
}

// Son tamamlanmış bir cümleyi hakeme verir.
func (h *SesHakemi) Son(id, metin string, guven, snr float64) {
	id = kirp(id, 40)
	metin = kirp(metin, 500)
	if metin == "" {
		return
	}
	h.mu.Lock()
	simdi := h.simdi()
	if k := h.kaynaklar[id]; k != nil {
		k.Gonderim++
		k.Guven = guven
		k.son = simdi
	}
	a := aday{kaynakID: id, metin: metin, guven: guven, snr: snr, puan: puanla(metin, guven, snr), zaman: simdi}
	h.bekleyen = append(h.bekleyen, a)
	// Yazıya döken başka mikrofon yoksa beklemeye gerek yok.
	tanimaSayisi := 0
	for _, k := range h.kaynaklar {
		if k.Tanima && simdi.Sub(k.son) < kaynakZamanAsimi {
			tanimaSayisi++
		}
	}
	if tanimaSayisi <= 1 {
		if h.zamanlayici != nil {
			h.zamanlayici.Stop()
			h.zamanlayici = nil
		}
		h.mu.Unlock()
		h.karar()
		return
	}
	if h.zamanlayici == nil {
		h.zamanlayici = time.AfterFunc(h.pencere, h.karar)
	}
	h.mu.Unlock()
}

// karar bekleyen adayları kümeler (aynı cümle) ve her kümenin en iyisini yayınlar.
func (h *SesHakemi) karar() {
	h.mu.Lock()
	adaylar := h.bekleyen
	h.bekleyen = nil
	h.zamanlayici = nil
	type kume struct{ uyeler []aday }
	var kumeler []*kume
	for _, a := range adaylar {
		var hedef *kume
		for _, k := range kumeler {
			ayniKaynak := false
			benzer := 0.0
			for _, u := range k.uyeler {
				if u.kaynakID == a.kaynakID {
					ayniKaynak = true
				}
				benzer = math.Max(benzer, metinBenzerligi(u.metin, a.metin))
			}
			if !ayniKaynak && benzer >= 0.35 {
				hedef = k
				break
			}
		}
		if hedef == nil {
			hedef = &kume{}
			kumeler = append(kumeler, hedef)
		}
		hedef.uyeler = append(hedef.uyeler, a)
	}

	type yayin struct {
		metin string
		bilgi *KaynakBilgi
	}
	var yayinlar []yayin
	for _, k := range kumeler {
		en := k.uyeler[0]
		for _, u := range k.uyeler[1:] {
			if u.puan > en.puan {
				en = u
			}
		}
		bilgi := &KaynakBilgi{Puan: int(math.Round(en.puan * 100)), Adaylar: len(k.uyeler), Dogrulama: "yok"}
		kaz := h.kaynaklar[en.kaynakID]
		if kaz != nil {
			kaz.Kazanma++
			kaz.Puan = bilgi.Puan
			bilgi.Ad, bilgi.Tur = kaz.Ad, kaz.Tur
		} else {
			bilgi.Ad, bilgi.Tur = "Mikrofon", "telefon"
		}
		for _, u := range k.uyeler {
			if u.kaynakID != en.kaynakID {
				if d := h.kaynaklar[u.kaynakID]; d != nil {
					bilgi.Dogrulayan = append(bilgi.Dogrulayan, d.Ad)
				}
			}
		}
		if len(bilgi.Dogrulayan) > 0 {
			bilgi.Dogrulama = "metin" // başka mikrofon aynı cümleyi yazıya döktü
		} else {
			// Yalnızca ses ölçen mikrofonlar cümle sırasında konuşma duydu mu?
			sure := time.Duration(len(strings.Fields(en.metin)))*400*time.Millisecond + 1500*time.Millisecond
			baska := 0
			for id, d := range h.kaynaklar {
				if id == en.kaynakID || en.zaman.Sub(d.son) > kaynakZamanAsimi {
					continue
				}
				baska++
				for _, o := range d.gecmis {
					if o.konusuyor && !o.zaman.Before(en.zaman.Add(-sure)) && !o.zaman.After(en.zaman.Add(700*time.Millisecond)) {
						bilgi.Dogrulayan = append(bilgi.Dogrulayan, d.Ad)
						bilgi.Dogrulama = "ses"
						break
					}
				}
			}
			if baska == 0 {
				bilgi.Dogrulama = "" // tek mikrofon: doğrulama yapılamaz
			}
		}
		if h.sikiDogrulama && bilgi.Dogrulama == "yok" {
			continue // başka mikrofonlar sessizdi: sınıf dışından gelmiş olabilir
		}
		yayinlar = append(yayinlar, yayin{en.metin, bilgi})
	}
	h.mu.Unlock()
	h.listeYayinla(true)
	for _, y := range yayinlar {
		h.canli.ParcaEkleKaynakli(context.Background(), y.metin, y.bilgi)
	}
}
