package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

// tarayiciAc arayüzü açar. Windows'ta ses tanıma ve doğal (nöral) sesler için
// en iyi sonucu veren Microsoft Edge tercih edilir, sonra Chrome denenir; ikisi de
// bulunamazsa varsayılan tarayıcı açılır.
func tarayiciAc(url string) {
	switch runtime.GOOS {
	case "windows":
		var adaylar []string
		for _, kok := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LocalAppData")} {
			if kok == "" {
				continue
			}
			adaylar = append(adaylar,
				filepath.Join(kok, "Microsoft", "Edge", "Application", "msedge.exe"),
				filepath.Join(kok, "Google", "Chrome", "Application", "chrome.exe"),
			)
		}
		for _, yol := range adaylar {
			if _, err := os.Stat(yol); err == nil {
				if exec.Command(yol, "--app="+url, "--start-maximized").Start() == nil {
					return
				}
			}
		}
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		_ = exec.Command("open", url).Start()
	default:
		// Pardus/Linux: Google Chrome tercih edilir (ses tanıma ve doğal sesler),
		// yoksa Chromium; o da yoksa varsayılan tarayıcı (Pardus'ta Firefox).
		// Tahtadaki mikrofon yerine öğretmen telefonu kullanıldığında Firefox da yeterlidir.
		for _, ad := range []string{"google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"} {
			if yol, err := exec.LookPath(ad); err == nil {
				if exec.Command(yol, "--app="+url, "--start-maximized").Start() == nil {
					return
				}
			}
		}
		_ = exec.Command("xdg-open", url).Start()
	}
}
