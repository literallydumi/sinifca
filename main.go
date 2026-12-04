// Sınıfça — Akıllı Sınıf ve Dil Asistanı
//
// Yabancı uyruklu öğrencilerin Türkçe dil bariyerini aşmalarına yardım eden,
// tek dosyalık (exe) bir okul uygulaması. Program yerel bir web sunucusu
// başlatır ve arayüzü Microsoft Edge / Google Chrome ile açar. Aynı Wi-Fi
// ağındaki öğrenci telefon ve tabletleri de canlı ders altyazılarına bağlanabilir.
package main

import (
	"crypto/tls"
	"embed"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"time"
)

const surum = "1.0.0"

//go:embed web
var webFS embed.FS

func main() {
	port := flag.Int("port", 8765, "sunucu portu")
	tarayiciYok := flag.Bool("tarayici-acma", false, "tarayıcıyı otomatik açma")
	veriKlasoru := flag.String("veri", "", "verilerin saklanacağı klasör (boşsa exe'nin yanında)")
	httpsKapali := flag.Bool("https-kapali", false, "öğretmen telefonu için HTTPS bağlantısını açma")
	overlayAc := flag.Bool("overlay", runtime.GOOS == "linux", "tahtada köşe altyazı penceresini aç (Pardus/Linux)")
	flag.Parse()

	if *veriKlasoru == "" {
		*veriKlasoru = varsayilanVeriKlasoru()
	}
	store, err := YeniDepo(*veriKlasoru)
	if err != nil {
		log.Fatalf("Veri klasörü açılamadı: %v", err)
	}

	sozluk, err := SozlukYukle(webFS)
	if err != nil {
		log.Fatalf("Sözlük yüklenemedi: %v", err)
	}

	ceviri := YeniCevirmen(sozluk, store)
	yz := YeniYZ(store)
	canli := YeniCanliDers(ceviri)

	webIcerik, _ := fs.Sub(webFS, "web")
	srv := YeniSunucu(store, ceviri, yz, canli, sozluk, http.FS(webIcerik))
	if k, err := ogretmenAnahtariYukle(*veriKlasoru); err == nil {
		srv.anahtarDeg.Store(k)
	} else {
		log.Printf("Öğretmen anahtarı oluşturulamadı: %v", err)
	}
	srv.overlayYon = YeniOverlayYonetici(*veriKlasoru)

	// Port doluysa sıradaki boş portu dene.
	var ln net.Listener
	for i := 0; i < 20; i++ {
		ln, err = net.Listen("tcp", ":"+strconv.Itoa(*port+i))
		if err == nil {
			*port += i
			break
		}
	}
	if ln == nil {
		log.Fatalf("Boş port bulunamadı: %v", err)
	}

	yerelAdres := fmt.Sprintf("http://localhost:%d", *port)
	srv.port = *port
	handler := srv.Router()

	// Öğretmen telefonunun mikrofonu için HTTPS (telefon tarayıcıları mikrofonu
	// yalnızca güvenli bağlantıda açar).
	if !*httpsKapali {
		if sert, err := sertifikaHazirla(*veriKlasoru, yerelIPler()); err != nil {
			log.Printf("HTTPS sertifikası üretilemedi: %v", err)
		} else {
			for i := 1; i < 20; i++ {
				tln, err := net.Listen("tcp", ":"+strconv.Itoa(*port+i))
				if err != nil {
					continue
				}
				srv.httpsPort = *port + i
				hs := &http.Server{Handler: handler, ReadHeaderTimeout: 10 * time.Second,
					TLSConfig: &tls.Config{Certificates: []tls.Certificate{sert}, MinVersion: tls.VersionTLS12},
					ErrorLog:  log.New(io.Discard, "", 0)} // kendinden imzalı sertifika uyarılarını yazma
				go func() { _ = hs.Serve(tls.NewListener(tln, hs.TLSConfig)) }()
				break
			}
		}
	}

	baslikYaz(yerelAdres, srv.agAdresleri(), srv.telefonAdresleri(), *veriKlasoru)

	if *overlayAc {
		go func() {
			time.Sleep(300 * time.Millisecond)
			if err := srv.overlayYon.Baslat(fmt.Sprintf("http://127.0.0.1:%d", *port)); err != nil {
				fmt.Println("  Köşe altyazı penceresi açılamadı: " + err.Error())
			}
		}()
	}

	if !*tarayiciYok {
		go func() {
			time.Sleep(600 * time.Millisecond)
			tarayiciAc(yerelAdres)
		}()
	}

	httpSrv := &http.Server{Handler: handler, ReadHeaderTimeout: 10 * time.Second}
	if err := httpSrv.Serve(ln); err != nil {
		log.Fatal(err)
	}
}

func varsayilanVeriKlasoru() string {
	exe, err := os.Executable()
	if err != nil {
		return "SinifcaVerileri"
	}
	klasor := filepath.Dir(exe)
	// Eski sürümlerin veri klasörü varsa onu kullanmaya devam et.
	if _, err := os.Stat(filepath.Join(klasor, "AkilliSinifVerileri")); err == nil {
		return filepath.Join(klasor, "AkilliSinifVerileri")
	}
	return filepath.Join(klasor, "SinifcaVerileri")
}

func baslikYaz(yerel string, ag, telefon []string, veri string) {
	fmt.Println("==============================================================")
	fmt.Println("   SINIFÇA — Akıllı Sınıf ve Dil Asistanı  — sürüm " + surum)
	fmt.Println("   Eğitim ve Öğrenmenin Geleceği")
	fmt.Println("==============================================================")
	fmt.Println()
	fmt.Println("  Öğretmen ekranı  : " + yerel)
	for _, a := range ag {
		fmt.Println("  Öğrenci bağlantısı (aynı Wi-Fi): " + a + "/ogrenci.html")
	}
	for _, t := range telefon {
		fmt.Println("  Öğretmen telefonu (mikrofon): " + t)
	}
	fmt.Println("  Veri klasörü     : " + veri)
	fmt.Println()
	fmt.Println("  • En iyi sonuç için Microsoft Edge veya Google Chrome kullanın.")
	fmt.Println("  • Programı kapatmak için bu pencereyi kapatın.")
	fmt.Println("==============================================================")
}
