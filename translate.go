package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
)

// ---------------------------------------------------------------------------
// Yerleşik sözlük (internet yokken de çalışan çeviri tabanı)
// ---------------------------------------------------------------------------

type SozlukKelime struct {
	TR    string `json:"tr"`
	Kat   string `json:"kat"`
	Emoji string `json:"emoji"`
	EN    string `json:"en"`
	AR    string `json:"ar"`
	FA    string `json:"fa"`
	RU    string `json:"ru"`
	UK    string `json:"uk"`
	Ortak string `json:"ortak"`
}

func (k SozlukKelime) Dilde(dil string) string {
	switch dil {
	case "en":
		return k.EN
	case "ar":
		return k.AR
	case "fa":
		return k.FA
	case "ru":
		return k.RU
	case "uk":
		return k.UK
	case "tr":
		return k.TR
	}
	return ""
}

type Sozluk struct {
	Kelimeler []SozlukKelime `json:"kelimeler"`
	// normalize edilmiş Türkçe -> kelime
	dizin map[string]SozlukKelime
	// uzun ifadeler önce gelecek şekilde sıralı anahtarlar
	sirali []string
}

func SozlukYukle(f fs.FS) (*Sozluk, error) {
	b, err := fs.ReadFile(f, "web/data/sozluk.json")
	if err != nil {
		return nil, err
	}
	var s Sozluk
	if err := json.Unmarshal(b, &s); err != nil {
		return nil, err
	}
	s.dizin = map[string]SozlukKelime{}
	for _, k := range s.Kelimeler {
		n := Normalize(k.TR)
		s.dizin[n] = k
		s.sirali = append(s.sirali, n)
	}
	sort.Slice(s.sirali, func(i, j int) bool { return len(s.sirali[i]) > len(s.sirali[j]) })
	return &s, nil
}

var noktalamaRe = regexp.MustCompile(`[^\p{L}\p{N}\s']+`)
var boslukRe = regexp.MustCompile(`\s+`)

// Normalize Türkçe kurallarıyla küçük harfe çevirir, noktalamayı atar.
func Normalize(s string) string {
	s = strings.ToLowerSpecial(unicode.TurkishCase, s)
	s = strings.ReplaceAll(s, "â", "a")
	s = strings.ReplaceAll(s, "î", "i")
	s = strings.ReplaceAll(s, "û", "u")
	s = noktalamaRe.ReplaceAllString(s, " ")
	return strings.TrimSpace(boslukRe.ReplaceAllString(s, " "))
}

// Cevir yerleşik sözlükle çeviri dener. Tam ifade eşleşmesi varsa onu, yoksa
// cümle içinde geçen bilinen kelimeleri "anahtar kelime" olarak döndürür.
func (s *Sozluk) Cevir(metin, hedef string) (tam string, anahtarlar []SozlukKelime) {
	n := Normalize(metin)
	if k, ok := s.dizin[n]; ok && k.Dilde(hedef) != "" {
		return k.Dilde(hedef), []SozlukKelime{k}
	}
	return "", s.AnahtarKelimeler(metin)
}

// AnahtarKelimeler metinde geçen sözlük kelimelerini bulur (Türkçe eklerle
// birlikte: "kitaplarınızı" -> "kitap").
func (s *Sozluk) AnahtarKelimeler(metin string) []SozlukKelime {
	n := " " + Normalize(metin) + " "
	var out []SozlukKelime
	gorulen := map[string]bool{}
	for _, anahtar := range s.sirali {
		if len([]rune(anahtar)) < 3 {
			continue // "su", "aç" gibi çok kısa kelimeler yanlış eşleşme üretir
		}
		if strings.Contains(n, " "+anahtar) && !gorulen[anahtar] {
			gorulen[anahtar] = true
			out = append(out, s.dizin[anahtar])
			n = strings.ReplaceAll(n, " "+anahtar, " ")
		}
	}
	return out
}

// ---------------------------------------------------------------------------
// Çevirmen: önbellek + çevrimiçi servisler + yerleşik sözlük
// ---------------------------------------------------------------------------

type CeviriSonucu struct {
	Metin      string         `json:"metin"`
	Kaynak     string         `json:"kaynak"` // google, mymemory, yz, sozluk, yok
	Anahtarlar []SozlukKelime `json:"anahtarlar,omitempty"`
}

type Cevirmen struct {
	sozluk   *Sozluk
	depo     *Depo
	istemci  *http.Client
	mu       sync.Mutex
	onbellek map[string]CeviriSonucu
	// Test ve özelleştirme için değiştirilebilir servis listesi.
	servisler []ceviriServisi
	yz        *YZ
}

type ceviriServisi struct {
	ad    string
	cevir func(ctx context.Context, metin, kaynak, hedef string) (string, error)
}

func YeniCevirmen(s *Sozluk, d *Depo) *Cevirmen {
	c := &Cevirmen{
		sozluk:   s,
		depo:     d,
		istemci:  &http.Client{Timeout: 6 * time.Second},
		onbellek: map[string]CeviriSonucu{},
	}
	c.servisler = []ceviriServisi{
		{"google", c.google},
		{"mymemory", c.myMemory},
	}
	return c
}

// Cevir metni kaynak dilden hedef dile çevirir. Sıra:
// 1) önbellek, 2) yerleşik sözlükte tam eşleşme, 3) çevrimiçi çeviri servisleri,
// 4) (varsa) Claude yapay zekâsı, 5) sözlükten anahtar kelime desteği.
func (c *Cevirmen) Cevir(ctx context.Context, metin, kaynak, hedef string) CeviriSonucu {
	metin = strings.TrimSpace(metin)
	if metin == "" || kaynak == hedef {
		return CeviriSonucu{Metin: metin, Kaynak: "ayni"}
	}
	anahtar := kaynak + "|" + hedef + "|" + metin
	c.mu.Lock()
	if v, ok := c.onbellek[anahtar]; ok {
		c.mu.Unlock()
		return v
	}
	c.mu.Unlock()

	var anahtarlar []SozlukKelime
	if kaynak == "tr" {
		var tam string
		tam, anahtarlar = c.sozluk.Cevir(metin, hedef)
		if tam != "" {
			return c.sakla(anahtar, CeviriSonucu{Metin: tam, Kaynak: "sozluk", Anahtarlar: anahtarlar})
		}
	}

	if c.depo == nil || c.depo.Ayarlar().CevrimiciCeviri {
		for _, s := range c.servisler {
			sonuc, err := s.cevir(ctx, metin, kaynak, hedef)
			if err == nil && strings.TrimSpace(sonuc) != "" {
				return c.sakla(anahtar, CeviriSonucu{Metin: sonuc, Kaynak: s.ad, Anahtarlar: anahtarlar})
			}
		}
		if c.yz != nil && c.yz.Hazir() {
			if sonuc, err := c.yz.Cevir(ctx, metin, kaynak, hedef); err == nil && sonuc != "" {
				return c.sakla(anahtar, CeviriSonucu{Metin: sonuc, Kaynak: "yz", Anahtarlar: anahtarlar})
			}
		}
	}
	// Çevrimdışı: tam çeviri yok, yalnızca anahtar kelimeler (önbelleğe alma,
	// internet gelince tekrar denensin).
	return CeviriSonucu{Metin: "", Kaynak: "yok", Anahtarlar: anahtarlar}
}

func (c *Cevirmen) sakla(anahtar string, s CeviriSonucu) CeviriSonucu {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.onbellek) > 5000 {
		c.onbellek = map[string]CeviriSonucu{}
	}
	c.onbellek[anahtar] = s
	return s
}

func (c *Cevirmen) google(ctx context.Context, metin, kaynak, hedef string) (string, error) {
	q := url.Values{}
	q.Set("client", "gtx")
	q.Set("sl", kaynak)
	q.Set("tl", hedef)
	q.Set("dt", "t")
	q.Set("q", metin)
	req, _ := http.NewRequestWithContext(ctx, "GET", "https://translate.googleapis.com/translate_a/single?"+q.Encode(), nil)
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := c.istemci.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return "", errors.New(resp.Status)
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return "", err
	}
	return googleCozumle(b)
}

// googleCozumle [[["çeviri","kaynak",...],...],...] biçimindeki yanıtı çözer.
func googleCozumle(b []byte) (string, error) {
	var ham []any
	if err := json.Unmarshal(b, &ham); err != nil {
		return "", err
	}
	if len(ham) == 0 {
		return "", errors.New("boş yanıt")
	}
	parcalar, ok := ham[0].([]any)
	if !ok {
		return "", errors.New("beklenmeyen yanıt")
	}
	var sb strings.Builder
	for _, p := range parcalar {
		if dizi, ok := p.([]any); ok && len(dizi) > 0 {
			if s, ok := dizi[0].(string); ok {
				sb.WriteString(s)
			}
		}
	}
	return strings.TrimSpace(sb.String()), nil
}

func (c *Cevirmen) myMemory(ctx context.Context, metin, kaynak, hedef string) (string, error) {
	q := url.Values{}
	q.Set("q", metin)
	q.Set("langpair", kaynak+"|"+hedef)
	req, _ := http.NewRequestWithContext(ctx, "GET", "https://api.mymemory.translated.net/get?"+q.Encode(), nil)
	resp, err := c.istemci.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	var v struct {
		ResponseData struct {
			TranslatedText string `json:"translatedText"`
		} `json:"responseData"`
		ResponseStatus any `json:"responseStatus"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&v); err != nil {
		return "", err
	}
	t := v.ResponseData.TranslatedText
	if strings.Contains(strings.ToUpper(t), "MYMEMORY WARNING") || strings.Contains(strings.ToUpper(t), "INVALID") {
		return "", errors.New("mymemory sınırı")
	}
	return t, nil
}
