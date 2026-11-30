// Akıllı Sınıf ve Dil Asistanı
//
// Yabancı uyruklu öğrencilerin Türkçe dil bariyerini aşmalarına yardım eden,
// tek dosyalık (exe) bir okul uygulaması. Program yerel bir web sunucusu
// başlatır ve arayüzü Microsoft Edge / Google Chrome ile açar. Aynı Wi-Fi
// ağındaki öğrenci telefon ve tabletleri de canlı ders altyazılarına bağlanabilir.
package main

import (
	"embed"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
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
	baslikYaz(yerelAdres, srv.agAdresleri(), *veriKlasoru)

	if !*tarayiciYok {
		go func() {
			time.Sleep(600 * time.Millisecond)
			tarayiciAc(yerelAdres)
		}()
	}

	httpSrv := &http.Server{Handler: srv.Router(), ReadHeaderTimeout: 10 * time.Second}
	if err := httpSrv.Serve(ln); err != nil {
		log.Fatal(err)
	}
}

func varsayilanVeriKlasoru() string {
	exe, err := os.Executable()
	if err != nil {
		return "AkilliSinifVerileri"
	}
	return filepath.Join(filepath.Dir(exe), "AkilliSinifVerileri")
}

func baslikYaz(yerel string, ag []string, veri string) {
	fmt.Println("==============================================================")
	fmt.Println("   AKILLI SINIF VE DİL ASİSTANI  — sürüm " + surum)
	fmt.Println("   Eğitim ve Öğrenmenin Geleceği")
	fmt.Println("==============================================================")
	fmt.Println()
	fmt.Println("  Öğretmen ekranı  : " + yerel)
	for _, a := range ag {
		fmt.Println("  Öğrenci bağlantısı (aynı Wi-Fi): " + a + "/ogrenci.html")
	}
	fmt.Println("  Veri klasörü     : " + veri)
	fmt.Println()
	fmt.Println("  • En iyi sonuç için Microsoft Edge veya Google Chrome kullanın.")
	fmt.Println("  • Programı kapatmak için bu pencereyi kapatın.")
	fmt.Println("==============================================================")
}
