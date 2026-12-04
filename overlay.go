package main

import (
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

// Tahta altyazı katmanı (overlay): akıllı tahtada ekranın köşesinde her zaman
// üstte duran, yarı saydam altyazı penceresi. Pencerenin kendisi Pardus'ta hazır
// gelen Python + GTK ile çizilir (overlay/sinifca_altyazi.py, exe'ye gömülüdür).

//go:embed overlay/sinifca_altyazi.py
var overlayBetigi []byte

// OverlayAyar altyazı penceresinin görünüm ayarlarıdır.
type OverlayAyar struct {
	Konum        string  `json:"konum"`      // sag-alt, sol-alt, sag-ust, sol-ust, alt-orta
	Renk         string  `json:"renk"`       // otomatik, koyu, acik, kontrast, mavi, yesil, seffaf, ozel
	Opaklik      float64 `json:"opaklik"`    // 0.3 - 1
	YaziBoyutu   int     `json:"yaziBoyutu"` // piksel
	Genislik     int     `json:"genislik"`   // ekran genişliğinin yüzdesi
	TurkceGoster bool    `json:"turkceGoster"`
	Gizli        bool    `json:"gizli"`
	SureSn       int     `json:"sureSn"` // sessizlikten kaç sn sonra gizlensin (0 = hiç)
	ArkaRenk     string  `json:"arkaRenk"`
	YaziRenk     string  `json:"yaziRenk"`
}

func varsayilanOverlay() OverlayAyar {
	return OverlayAyar{Konum: "sag-alt", Renk: "otomatik", Opaklik: 0.85, YaziBoyutu: 30, Genislik: 38,
		TurkceGoster: true, SureSn: 12, ArkaRenk: "#111827", YaziRenk: "#ffffff"}
}

var gecerliKonum = map[string]bool{"sag-alt": true, "sol-alt": true, "sag-ust": true, "sol-ust": true, "alt-orta": true, "ust-orta": true}
var gecerliRenk = map[string]bool{"otomatik": true, "koyu": true, "acik": true, "kontrast": true, "mavi": true, "yesil": true, "seffaf": true, "ozel": true}

func hexRenkMi(s string) bool {
	if len(s) != 7 || s[0] != '#' {
		return false
	}
	for _, c := range strings.ToLower(s[1:]) {
		if !strings.ContainsRune("0123456789abcdef", c) {
			return false
		}
	}
	return true
}

// Duzelt geçersiz değerleri varsayılana çeker, sayıları sınırlar.
func (o OverlayAyar) Duzelt() OverlayAyar {
	v := varsayilanOverlay()
	if !gecerliKonum[o.Konum] {
		o.Konum = v.Konum
	}
	if !gecerliRenk[o.Renk] {
		o.Renk = v.Renk
	}
	if o.Opaklik < 0.3 || o.Opaklik > 1 {
		o.Opaklik = v.Opaklik
	}
	if o.YaziBoyutu < 14 || o.YaziBoyutu > 96 {
		o.YaziBoyutu = v.YaziBoyutu
	}
	if o.Genislik < 15 || o.Genislik > 95 {
		o.Genislik = v.Genislik
	}
	if o.SureSn < 0 || o.SureSn > 600 {
		o.SureSn = v.SureSn
	}
	if !hexRenkMi(o.ArkaRenk) {
		o.ArkaRenk = v.ArkaRenk
	}
	if !hexRenkMi(o.YaziRenk) {
		o.YaziRenk = v.YaziRenk
	}
	return o
}

func (d *Depo) Overlay() OverlayAyar {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.overlay == nil {
		o := varsayilanOverlay()
		b, err := os.ReadFile(filepath.Join(d.klasor, "overlay.json"))
		if err == nil {
			_ = json.Unmarshal(b, &o)
		}
		o = o.Duzelt()
		d.overlay = &o
	}
	return *d.overlay
}

func (d *Depo) OverlayKaydet(o OverlayAyar) (OverlayAyar, error) {
	o = o.Duzelt()
	d.mu.Lock()
	defer d.mu.Unlock()
	d.overlay = &o
	return o, yaz(filepath.Join(d.klasor, "overlay.json"), o)
}

// ---------------------------------------------------------------------------
// Altyazı penceresini başlatan yardımcı
// ---------------------------------------------------------------------------

type OverlayYonetici struct {
	mu      sync.Mutex
	klasor  string
	sunucu  string
	komut   *exec.Cmd
	durum   string
	calisan bool
}

func YeniOverlayYonetici(klasor string) *OverlayYonetici {
	return &OverlayYonetici{klasor: klasor, durum: "başlatılmadı"}
}

func (y *OverlayYonetici) Durum() (bool, string) {
	y.mu.Lock()
	defer y.mu.Unlock()
	return y.calisan, y.durum
}

// Baslat altyazı penceresini açar. Zaten açıksa bir şey yapmaz.
func (y *OverlayYonetici) Baslat(sunucuAdresi string) error {
	y.mu.Lock()
	defer y.mu.Unlock()
	if y.calisan {
		return nil
	}
	if runtime.GOOS == "windows" {
		y.durum = "Köşe altyazı penceresi Pardus/Linux tahtalar içindir. Windows'ta 'Akıllı tahtada tam ekran' modunu kullanın."
		return errors.New(y.durum)
	}
	if os.Getenv("DISPLAY") == "" && os.Getenv("WAYLAND_DISPLAY") == "" {
		y.durum = "Grafik ekran bulunamadı (DISPLAY yok)."
		return errors.New(y.durum)
	}
	python, err := exec.LookPath("python3")
	if err != nil {
		y.durum = "python3 bulunamadı. Kurulum: sudo apt install python3 python3-gi gir1.2-gtk-3.0"
		return errors.New(y.durum)
	}
	betik := filepath.Join(y.klasor, "sinifca_altyazi.py")
	if err := os.WriteFile(betik, overlayBetigi, 0o755); err != nil {
		y.durum = "Altyazı betiği yazılamadı: " + err.Error()
		return errors.New(y.durum)
	}
	cmd := exec.Command(python, betik, "--sunucu", sunucuAdresi)
	cmd.Env = os.Environ()
	if os.Getenv("DISPLAY") != "" {
		// Wayland oturumunda da pencerenin konumlanabilmesi ve ekran renginin
		// ölçülebilmesi için X11 (XWayland) kullan.
		cmd.Env = append(cmd.Env, "GDK_BACKEND=x11")
	}
	cmd.Env = append(cmd.Env, "NO_AT_BRIDGE=1")
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		y.durum = "Altyazı penceresi açılamadı: " + err.Error()
		return errors.New(y.durum)
	}
	y.komut, y.calisan, y.durum, y.sunucu = cmd, true, "açık", sunucuAdresi
	go func() {
		bas := time.Now()
		err := cmd.Wait()
		y.mu.Lock()
		defer y.mu.Unlock()
		y.calisan = false
		kod := cmd.ProcessState.ExitCode()
		switch {
		case kod == 3:
			y.durum = "GTK bulunamadı. Kurulum: sudo apt install python3-gi gir1.2-gtk-3.0"
		case err != nil && time.Since(bas) < 3*time.Second:
			y.durum = fmt.Sprintf("Altyazı penceresi açılamadı (çıkış kodu %d).", kod)
		default:
			y.durum = "kapatıldı"
		}
		fmt.Println("  Köşe altyazı penceresi: " + y.durum)
	}()
	return nil
}

func (y *OverlayYonetici) Durdur() {
	y.mu.Lock()
	defer y.mu.Unlock()
	if y.komut != nil && y.calisan && y.komut.Process != nil {
		_ = y.komut.Process.Kill()
	}
}
