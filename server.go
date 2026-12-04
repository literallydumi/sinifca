package main

import (
	"context"
	"crypto/subtle"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type Sunucu struct {
	depo     *Depo
	cevirmen *Cevirmen
	yz       *YZ
	canli    *CanliDers
	sozluk   *Sozluk
	statik   http.FileSystem
	port     int

	// Öğretmen telefonu ve tahta altyazı penceresi
	anahtarDeg atomic.Value // string: öğretmen anahtarı (QR ile telefona aktarılır)
	httpsPort  int          // telefon mikrofonu için güvenli bağlantı portu (0 = kapalı)
	overlayYon *OverlayYonetici
	hakem      *SesHakemi
}

func YeniSunucu(d *Depo, c *Cevirmen, y *YZ, cd *CanliDers, s *Sozluk, statik http.FileSystem) *Sunucu {
	c.yz = y
	return &Sunucu{depo: d, cevirmen: c, yz: y, canli: cd, sozluk: s, statik: statik, hakem: YeniSesHakemi(cd)}
}

func (s *Sunucu) Router() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/bilgi", s.bilgi)
	mux.HandleFunc("GET /api/ceviri", s.ceviriGet)
	mux.HandleFunc("POST /api/ceviri", s.ceviriPost)

	mux.HandleFunc("GET /api/canli/akis", s.canliAkis)
	mux.HandleFunc("POST /api/canli/metin", s.canliMetin)
	mux.HandleFunc("POST /api/canli/anlamadim", s.canliAnlamadim)
	mux.HandleFunc("POST /api/canli/temizle", s.canliTemizle)
	mux.HandleFunc("POST /api/canli/tahta", s.canliTahta)
	mux.HandleFunc("GET /api/canli/gecmis", s.canliGecmis)
	mux.HandleFunc("GET /api/canli/dokum.txt", s.canliDokum)

	mux.HandleFunc("POST /api/yz/sohbet", s.yzSohbet)
	mux.HandleFunc("POST /api/yz/sadelestir", s.yzSadelestir)

	mux.HandleFunc("GET /api/ayarlar", s.ayarlarGet)
	mux.HandleFunc("POST /api/ayarlar", s.ayarlarPost)

	mux.HandleFunc("GET /api/ogrenciler", s.ogrencilerGet)
	mux.HandleFunc("POST /api/ogrenciler", s.ogrenciPost)
	mux.HandleFunc("DELETE /api/ogrenciler/{id}", s.ogrenciSil)
	mux.HandleFunc("GET /api/sonuclar", s.sonuclarGet)
	mux.HandleFunc("POST /api/sonuclar", s.sonucPost)
	mux.HandleFunc("DELETE /api/sonuclar/{id}", s.sonucSil)
	mux.HandleFunc("GET /api/rapor.csv", s.raporCSV)

	mux.HandleFunc("GET /api/kelimeler", s.kelimelerGet)
	mux.HandleFunc("POST /api/kelimeler", s.kelimePost)
	mux.HandleFunc("DELETE /api/kelimeler", s.kelimeSil)

	mux.HandleFunc("POST /api/mik/durum", s.mikDurum)
	mux.HandleFunc("GET /api/mik", s.mikListe)
	mux.HandleFunc("POST /api/mik/ayar", s.mikAyar)

	mux.HandleFunc("GET /api/overlay", s.overlayGet)
	mux.HandleFunc("POST /api/overlay", s.overlayPost)
	mux.HandleFunc("POST /api/overlay/baslat", s.overlayBaslat)
	mux.HandleFunc("POST /api/ogretmen-anahtari/yenile", s.anahtarYenile)

	mux.Handle("/", http.FileServer(s.statik))
	return s.guvenlik(mux)
}

// guvenlik yönetim uçlarını (ayarlar, öğrenci verisi silme vb.) yalnızca
// öğretmene açar: öğretmen bilgisayarı (localhost) ya da öğretmen anahtarını
// taşıyan cihaz (QR ile eşleşen öğretmen telefonu). Öğrenci cihazları ağ
// üzerinden sadece canlı ders ve çeviri uçlarını kullanabilir.
func (s *Sunucu) guvenlik(next http.Handler) http.Handler {
	ogrenciyeAcik := []string{"/api/canli/akis", "/api/canli/anlamadim", "/api/canli/gecmis", "/api/ceviri", "/api/bilgi"}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if strings.HasPrefix(r.URL.Path, "/api/") && !s.ogretmenMi(r) {
			izin := false
			for _, p := range ogrenciyeAcik {
				if r.URL.Path == p {
					izin = true
				}
			}
			if !izin {
				jsonHata(w, http.StatusForbidden, "Bu işlem yalnızca öğretmen bilgisayarından ya da eşleştirilmiş öğretmen telefonundan yapılabilir.")
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// ogretmenMi isteğin öğretmen bilgisayarından ya da doğru öğretmen anahtarını
// taşıyan bir cihazdan geldiğini kontrol eder.
func (s *Sunucu) ogretmenMi(r *http.Request) bool {
	if yerelMi(r) {
		return true
	}
	anahtar := s.anahtar()
	if anahtar == "" {
		return false
	}
	k := r.Header.Get("X-Ogretmen-Anahtar")
	if k == "" {
		k = r.URL.Query().Get("k")
	}
	return k != "" && subtle.ConstantTimeCompare([]byte(k), []byte(anahtar)) == 1
}

func yerelMi(r *http.Request) bool {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return false
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func jsonYaz(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_ = json.NewEncoder(w).Encode(v)
}

func jsonHata(w http.ResponseWriter, kod int, mesaj string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(kod)
	_ = json.NewEncoder(w).Encode(map[string]string{"hata": mesaj})
}

func govdeOku(r *http.Request, v any) error {
	return json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20)).Decode(v)
}

// agAdresleri öğrencilerin bağlanabileceği yerel ağ adresleridir.
func (s *Sunucu) agAdresleri() []string {
	var out []string
	arayuzler, _ := net.Interfaces()
	for _, a := range arayuzler {
		if a.Flags&net.FlagUp == 0 || a.Flags&net.FlagLoopback != 0 {
			continue
		}
		adresler, _ := a.Addrs()
		for _, ad := range adresler {
			if ipn, ok := ad.(*net.IPNet); ok {
				ip4 := ipn.IP.To4()
				if ip4 != nil && ip4.IsPrivate() {
					out = append(out, fmt.Sprintf("http://%s:%d", ip4.String(), s.port))
				}
			}
		}
	}
	return out
}

func (s *Sunucu) bilgi(w http.ResponseWriter, r *http.Request) {
	a := s.depo.Ayarlar()
	cevap := map[string]any{
		"surum":       surum,
		"agAdresleri": s.agAdresleri(),
		"yzHazir":     s.yz.Hazir(),
		"okulAdi":     a.OkulAdi,
		"ogretmen":    s.ogretmenMi(r),
	}
	if yerelMi(r) {
		// Öğretmen telefonu bağlantısı yalnızca tahta/öğretmen bilgisayarına gösterilir.
		cevap["telefonAdresleri"] = s.telefonAdresleri()
		acik, durum := false, "kullanılamıyor"
		if s.overlayYon != nil {
			acik, durum = s.overlayYon.Durum()
		}
		cevap["overlay"] = map[string]any{"acik": acik, "durum": durum, "destek": runtime.GOOS != "windows"}
	}
	jsonYaz(w, cevap)
}

func (s *Sunucu) ceviriGet(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	kaynak := q.Get("kaynak")
	if kaynak == "" {
		kaynak = "tr"
	}
	jsonYaz(w, s.cevirmen.Cevir(r.Context(), q.Get("metin"), kaynak, q.Get("hedef")))
}

func (s *Sunucu) ceviriPost(w http.ResponseWriter, r *http.Request) {
	var g struct {
		Metinler []string `json:"metinler"`
		Kaynak   string   `json:"kaynak"`
		Hedefler []string `json:"hedefler"`
	}
	if err := govdeOku(r, &g); err != nil {
		jsonHata(w, 400, "geçersiz istek")
		return
	}
	if g.Kaynak == "" {
		g.Kaynak = "tr"
	}
	if len(g.Metinler)*len(g.Hedefler) > 200 {
		jsonHata(w, 400, "tek seferde en fazla 200 çeviri")
		return
	}
	// sonuc[hedef][i]
	sonuc := map[string][]CeviriSonucu{}
	var mu sync.Mutex
	var wg sync.WaitGroup
	sinir := make(chan struct{}, 6)
	for _, h := range g.Hedefler {
		sonuc[h] = make([]CeviriSonucu, len(g.Metinler))
		for i, m := range g.Metinler {
			wg.Add(1)
			go func(h string, i int, m string) {
				defer wg.Done()
				sinir <- struct{}{}
				defer func() { <-sinir }()
				c := s.cevirmen.Cevir(r.Context(), m, g.Kaynak, h)
				mu.Lock()
				sonuc[h][i] = c
				mu.Unlock()
			}(h, i, m)
		}
	}
	wg.Wait()
	jsonYaz(w, sonuc)
}

// ---- Canlı ders --------------------------------------------------------------

func (s *Sunucu) canliAkis(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "akış desteklenmiyor", 500)
		return
	}
	q := r.URL.Query()
	rol := q.Get("rol")
	if rol == "" {
		rol = "ogrenci"
	}
	if rol != "ogrenci" && !s.ogretmenMi(r) {
		rol = "ogrenci"
	}
	ad := strings.TrimSpace(q.Get("ad"))
	if len([]rune(ad)) > 40 {
		ad = string([]rune(ad)[:40])
	}
	a := s.canli.Abone(q.Get("dil"), ad, rol)
	defer s.canli.AbonelikBitir(a)

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	fmt.Fprint(w, "retry: 2000\n\n")
	fl.Flush()

	nabiz := time.NewTicker(15 * time.Second)
	defer nabiz.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case b := <-a.kanal:
			fmt.Fprintf(w, "data: %s\n\n", b)
			fl.Flush()
		case <-nabiz.C:
			fmt.Fprint(w, ": nabiz\n\n")
			fl.Flush()
		}
	}
}

func (s *Sunucu) canliMetin(w http.ResponseWriter, r *http.Request) {
	var g struct {
		Metin  string  `json:"metin"`
		Son    bool    `json:"son"`
		Kaynak string  `json:"kaynak"` // mikrofon kimliği (boşsa doğrudan yayınlanır)
		Guven  float64 `json:"guven"`
		Snr    float64 `json:"snr"`
	}
	if err := govdeOku(r, &g); err != nil || strings.TrimSpace(g.Metin) == "" {
		jsonHata(w, 400, "metin gerekli")
		return
	}
	if g.Kaynak != "" {
		// Mikrofondan gelen metin Ses Hakemi'ne gider: en iyi kaynak seçilir.
		if g.Son {
			s.hakem.Son(g.Kaynak, g.Metin, g.Guven, g.Snr)
		} else {
			s.hakem.Ara(g.Kaynak, g.Metin)
		}
		jsonYaz(w, map[string]bool{"tamam": true})
		return
	}
	if !g.Son {
		s.canli.AraMetin(g.Metin)
		jsonYaz(w, map[string]bool{"tamam": true})
		return
	}
	jsonYaz(w, s.canli.ParcaEkle(context.WithoutCancel(r.Context()), strings.TrimSpace(g.Metin)))
}

func (s *Sunucu) canliAnlamadim(w http.ResponseWriter, r *http.Request) {
	var g struct {
		Ad      string `json:"ad"`
		Dil     string `json:"dil"`
		ParcaID int64  `json:"parcaId"`
	}
	_ = govdeOku(r, &g)
	ad := strings.TrimSpace(g.Ad)
	if len([]rune(ad)) > 40 {
		ad = string([]rune(ad)[:40])
	}
	s.canli.Anlamadim(ad, g.Dil, g.ParcaID)
	jsonYaz(w, map[string]bool{"tamam": true})
}

func (s *Sunucu) canliTemizle(w http.ResponseWriter, r *http.Request) {
	s.canli.Temizle()
	jsonYaz(w, map[string]bool{"tamam": true})
}

func (s *Sunucu) canliTahta(w http.ResponseWriter, r *http.Request) {
	var g struct {
		Diller []string `json:"diller"`
	}
	if err := govdeOku(r, &g); err != nil {
		jsonHata(w, 400, "geçersiz istek")
		return
	}
	s.canli.TahtaDilleriAyarla(g.Diller)
	jsonYaz(w, s.canli.Durum())
}

func (s *Sunucu) canliGecmis(w http.ResponseWriter, r *http.Request) {
	jsonYaz(w, map[string]any{
		"parcalar": s.canli.Gecmis(r.Context(), r.URL.Query().Get("dil"), 30),
		"durum":    s.canli.Durum(),
	})
}

func (s *Sunucu) canliDokum(w http.ResponseWriter, r *http.Request) {
	dil := r.URL.Query().Get("dil")
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Content-Disposition", "attachment; filename=ders-dokumu-"+time.Now().Format("2006-01-02")+".txt")
	fmt.Fprintf(w, "Ders dökümü — %s\n\n", time.Now().Format("02.01.2006 15:04"))
	for _, p := range s.canli.Parcalar() {
		fmt.Fprintf(w, "[%s] %s\n", p.Zaman, p.TR)
		if c, ok := p.Ceviriler[dil]; ok && c.Metin != "" {
			fmt.Fprintf(w, "         %s\n", c.Metin)
		}
	}
}

// ---- Yapay zekâ --------------------------------------------------------------

func (s *Sunucu) yzSohbet(w http.ResponseWriter, r *http.Request) {
	var g struct {
		Gecmis  []SohbetMesaji `json:"gecmis"`
		Seviye  string         `json:"seviye"`
		AnaDil  string         `json:"anaDil"`
		Senaryo string         `json:"senaryo"`
		Ad      string         `json:"ad"`
	}
	if err := govdeOku(r, &g); err != nil {
		jsonHata(w, 400, "geçersiz istek")
		return
	}
	if len(g.Gecmis) > 40 {
		g.Gecmis = g.Gecmis[len(g.Gecmis)-40:]
	}
	y, err := s.yz.Sohbet(r.Context(), g.Gecmis, g.Seviye, g.AnaDil, g.Senaryo, g.Ad)
	if err != nil {
		jsonHata(w, 503, err.Error())
		return
	}
	jsonYaz(w, y)
}

func (s *Sunucu) yzSadelestir(w http.ResponseWriter, r *http.Request) {
	var g struct {
		Metin  string `json:"metin"`
		Seviye string `json:"seviye"`
		AnaDil string `json:"anaDil"`
	}
	if err := govdeOku(r, &g); err != nil || strings.TrimSpace(g.Metin) == "" {
		jsonHata(w, 400, "metin gerekli")
		return
	}
	y, err := s.yz.Sadelestir(r.Context(), g.Metin, g.Seviye, g.AnaDil)
	if err != nil {
		jsonHata(w, 503, err.Error())
		return
	}
	jsonYaz(w, y)
}

// ---- Ayarlar -------------------------------------------------------------------

func (s *Sunucu) ayarlarGet(w http.ResponseWriter, r *http.Request) {
	a := s.depo.Ayarlar()
	maske := ""
	if a.APIAnahtari != "" {
		k := a.APIAnahtari
		if len(k) > 8 {
			maske = k[:6] + "…" + k[len(k)-4:]
		} else {
			maske = "••••"
		}
	}
	jsonYaz(w, map[string]any{
		"apiAnahtariMaske": maske,
		"model":            a.Model,
		"cevrimiciCeviri":  a.CevrimiciCeviri,
		"okulAdi":          a.OkulAdi,
	})
}

func (s *Sunucu) ayarlarPost(w http.ResponseWriter, r *http.Request) {
	var g struct {
		APIAnahtari     *string `json:"apiAnahtari"`
		Model           string  `json:"model"`
		CevrimiciCeviri bool    `json:"cevrimiciCeviri"`
		OkulAdi         string  `json:"okulAdi"`
	}
	if err := govdeOku(r, &g); err != nil {
		jsonHata(w, 400, "geçersiz istek")
		return
	}
	mevcut := s.depo.Ayarlar()
	yeni := Ayarlar{Model: g.Model, CevrimiciCeviri: g.CevrimiciCeviri, OkulAdi: strings.TrimSpace(g.OkulAdi)}
	if g.APIAnahtari != nil {
		yeni.APIAnahtari = strings.TrimSpace(*g.APIAnahtari)
	} else {
		yeni.APIAnahtari = mevcut.APIAnahtari
	}
	if err := s.depo.AyarlariKaydet(yeni); err != nil {
		jsonHata(w, 500, err.Error())
		return
	}
	s.ayarlarGet(w, r)
}

// ---- Öğrenciler ve sonuçlar ---------------------------------------------------

func (s *Sunucu) ogrencilerGet(w http.ResponseWriter, r *http.Request) {
	o := s.depo.Ogrenciler()
	if o == nil {
		o = []Ogrenci{}
	}
	jsonYaz(w, o)
}

func (s *Sunucu) ogrenciPost(w http.ResponseWriter, r *http.Request) {
	var o Ogrenci
	if err := govdeOku(r, &o); err != nil {
		jsonHata(w, 400, "geçersiz istek")
		return
	}
	o, err := s.depo.OgrenciEkle(o)
	if err != nil {
		jsonHata(w, 400, err.Error())
		return
	}
	jsonYaz(w, o)
}

func (s *Sunucu) ogrenciSil(w http.ResponseWriter, r *http.Request) {
	if err := s.depo.OgrenciSil(r.PathValue("id")); err != nil {
		jsonHata(w, 500, err.Error())
		return
	}
	jsonYaz(w, map[string]bool{"tamam": true})
}

func (s *Sunucu) sonuclarGet(w http.ResponseWriter, r *http.Request) {
	sn := s.depo.Sonuclar(r.URL.Query().Get("ogrenci"))
	if sn == nil {
		sn = []Sonuc{}
	}
	jsonYaz(w, sn)
}

func (s *Sunucu) sonucPost(w http.ResponseWriter, r *http.Request) {
	var sn Sonuc
	if err := govdeOku(r, &sn); err != nil {
		jsonHata(w, 400, "geçersiz istek")
		return
	}
	sn, err := s.depo.SonucEkle(sn)
	if err != nil {
		jsonHata(w, 400, err.Error())
		return
	}
	jsonYaz(w, sn)
}

func (s *Sunucu) sonucSil(w http.ResponseWriter, r *http.Request) {
	if err := s.depo.SonucSil(r.PathValue("id")); err != nil {
		jsonHata(w, 500, err.Error())
		return
	}
	jsonYaz(w, map[string]bool{"tamam": true})
}

var turAdlari = map[string]string{
	"on-test": "Ön test", "son-test": "Son test", "telaffuz": "Telaffuz",
	"seviye": "Seviye tespiti", "sohbet": "Sohbet senaryosu", "kamera": "Kamera ile kelime", "oyun": "Kelime oyunu",
}

var trDilAdlari = map[string]string{
	"en": "İngilizce", "ar": "Arapça", "fa": "Farsça", "ru": "Rusça", "uk": "Ukraynaca", "ps": "Peştuca",
	"ur": "Urduca", "az": "Azerbaycan Türkçesi", "uz": "Özbekçe", "tk": "Türkmence", "ky": "Kırgızca",
	"ku": "Kürtçe", "so": "Somalice", "fr": "Fransızca", "de": "Almanca",
}

func trDilAdi(kod string) string {
	if a, ok := trDilAdlari[kod]; ok {
		return a
	}
	return kod
}

func (s *Sunucu) raporCSV(w http.ResponseWriter, r *http.Request) {
	ogr := map[string]Ogrenci{}
	for _, o := range s.depo.Ogrenciler() {
		ogr[o.ID] = o
	}
	sonuclar := s.depo.Sonuclar("")
	sort.Slice(sonuclar, func(i, j int) bool { return sonuclar[i].Tarih < sonuclar[j].Tarih })
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", "attachment; filename=akilli-sinif-rapor-"+time.Now().Format("2006-01-02")+".csv")
	// Excel'in Türkçe karakterleri doğru göstermesi için UTF-8 BOM ve ; ayırıcı.
	w.Write([]byte("\xEF\xBB\xBF"))
	cw := csv.NewWriter(w)
	cw.Comma = ';'
	cw.Write([]string{"Tarih", "Öğrenci", "Sınıf", "Ana dil", "Etkinlik", "Başlık", "Puan", "Toplam", "Yüzde"})
	for _, sn := range sonuclar {
		o := ogr[sn.OgrenciID]
		yuzde := ""
		if sn.Toplam > 0 {
			yuzde = strconv.FormatFloat(sn.Puan/sn.Toplam*100, 'f', 0, 64)
		}
		tarih := sn.Tarih
		if t, err := time.Parse(time.RFC3339, sn.Tarih); err == nil {
			tarih = t.Format("02.01.2006 15:04")
		}
		tur := turAdlari[sn.Tur]
		if tur == "" {
			tur = sn.Tur
		}
		cw.Write([]string{tarih, o.Ad, o.Sinif, trDilAdi(o.AnaDil), tur, sn.Baslik,
			strconv.FormatFloat(sn.Puan, 'f', -1, 64), strconv.FormatFloat(sn.Toplam, 'f', -1, 64), yuzde})
	}
	cw.Flush()
}

// ---- Öğretmenin eklediği kelimeler -------------------------------------------

func (s *Sunucu) kelimelerGet(w http.ResponseWriter, r *http.Request) {
	k := s.depo.OzelKelimeler()
	if k == nil {
		k = []OzelKelime{}
	}
	jsonYaz(w, k)
}

func (s *Sunucu) kelimePost(w http.ResponseWriter, r *http.Request) {
	var k OzelKelime
	if err := govdeOku(r, &k); err != nil {
		jsonHata(w, 400, "geçersiz istek")
		return
	}
	if k.Ceviri == nil {
		k.Ceviri = map[string]string{}
	}
	// Eksik çevirileri otomatik doldur.
	for _, d := range []string{"en", "ar", "fa", "ru", "uk"} {
		if strings.TrimSpace(k.Ceviri[d]) == "" {
			c := s.cevirmen.Cevir(r.Context(), k.TR, "tr", d)
			k.Ceviri[d] = c.Metin
		}
	}
	if k.Kat == "" {
		k.Kat = "ozel"
	}
	if k.Emoji == "" {
		k.Emoji = "⭐"
	}
	if err := s.depo.OzelKelimeEkle(k); err != nil {
		jsonHata(w, 400, err.Error())
		return
	}
	jsonYaz(w, k)
}

func (s *Sunucu) kelimeSil(w http.ResponseWriter, r *http.Request) {
	if err := s.depo.OzelKelimeSil(r.URL.Query().Get("tr")); err != nil {
		jsonHata(w, 500, err.Error())
		return
	}
	jsonYaz(w, map[string]bool{"tamam": true})
}

// ---------------------------------------------------------------------------
// Öğretmen telefonu ve tahta köşe altyazısı
// ---------------------------------------------------------------------------

// telefonAdresleri öğretmen telefonunun açacağı mikrofon sayfasının adresleridir.
func (s *Sunucu) anahtar() string {
	k, _ := s.anahtarDeg.Load().(string)
	return k
}

func (s *Sunucu) telefonAdresleri() []string {
	anahtar := s.anahtar()
	if anahtar == "" {
		return nil
	}
	var out []string
	for _, ip := range yerelIPler() {
		if s.httpsPort > 0 {
			out = append(out, fmt.Sprintf("https://%s:%d/mikrofon.html?k=%s", ip, s.httpsPort, anahtar))
		} else {
			out = append(out, fmt.Sprintf("http://%s:%d/mikrofon.html?k=%s", ip, s.port, anahtar))
		}
	}
	return out
}

func (s *Sunucu) overlayGet(w http.ResponseWriter, r *http.Request) {
	jsonYaz(w, s.depo.Overlay())
}

// overlayPost ayarları günceller. Gövdede yalnızca değişen alanların olması yeterlidir.
func (s *Sunucu) overlayPost(w http.ResponseWriter, r *http.Request) {
	o := s.depo.Overlay()
	if err := govdeOku(r, &o); err != nil {
		jsonHata(w, 400, "geçersiz ayar")
		return
	}
	o, err := s.depo.OverlayKaydet(o)
	if err != nil {
		jsonHata(w, 500, "ayar kaydedilemedi: "+err.Error())
		return
	}
	s.canli.yayinla(Olay{Tur: "overlay", Veri: o})
	jsonYaz(w, o)
}

func (s *Sunucu) overlayBaslat(w http.ResponseWriter, r *http.Request) {
	if s.overlayYon == nil {
		jsonHata(w, 400, "altyazı penceresi bu sürümde kullanılamıyor")
		return
	}
	// Pencere tahtaya bağlanırken her zaman yerel adresi kullanır.
	if err := s.overlayYon.Baslat(fmt.Sprintf("http://127.0.0.1:%d", s.port)); err != nil {
		jsonHata(w, 400, err.Error())
		return
	}
	// Gizli durumdaysa görünür yap.
	if o := s.depo.Overlay(); o.Gizli {
		o.Gizli = false
		if o, err := s.depo.OverlayKaydet(o); err == nil {
			s.canli.yayinla(Olay{Tur: "overlay", Veri: o})
		}
	}
	jsonYaz(w, map[string]any{"tamam": true})
}

func (s *Sunucu) anahtarYenile(w http.ResponseWriter, r *http.Request) {
	if !yerelMi(r) {
		jsonHata(w, 403, "Anahtar yalnızca öğretmen bilgisayarından yenilenebilir.")
		return
	}
	k, err := ogretmenAnahtariYenile(s.depo.klasor)
	if err != nil {
		jsonHata(w, 500, err.Error())
		return
	}
	s.anahtarDeg.Store(k)
	jsonYaz(w, map[string]any{"telefonAdresleri": s.telefonAdresleri()})
}

// ---------------------------------------------------------------------------
// Mikrofonlar ve Ses Hakemi
// ---------------------------------------------------------------------------

func (s *Sunucu) mikDurum(w http.ResponseWriter, r *http.Request) {
	var g struct {
		ID        string  `json:"id"`
		Ad        string  `json:"ad"`
		Tur       string  `json:"tur"`
		Tanima    bool    `json:"tanima"`
		Seviye    float64 `json:"seviye"`
		Konusuyor bool    `json:"konusuyor"`
	}
	if err := govdeOku(r, &g); err != nil || g.ID == "" {
		jsonHata(w, 400, "mikrofon kimliği gerekli")
		return
	}
	if g.Tur == "tahta" && !yerelMi(r) {
		g.Tur = "telefon"
	}
	s.hakem.Durum(g.ID, g.Ad, g.Tur, g.Tanima, g.Seviye, g.Konusuyor)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Sunucu) mikListe(w http.ResponseWriter, r *http.Request) {
	s.hakem.mu.Lock()
	siki := s.hakem.sikiDogrulama
	s.hakem.mu.Unlock()
	jsonYaz(w, map[string]any{"liste": s.hakem.Kaynaklar(), "sikiDogrulama": siki})
}

func (s *Sunucu) mikAyar(w http.ResponseWriter, r *http.Request) {
	var g struct {
		SikiDogrulama bool `json:"sikiDogrulama"`
	}
	if err := govdeOku(r, &g); err != nil {
		jsonHata(w, 400, "geçersiz ayar")
		return
	}
	s.hakem.SikiDogrulamaAyarla(g.SikiDogrulama)
	jsonYaz(w, map[string]bool{"sikiDogrulama": g.SikiDogrulama})
}
