package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base32"
	"encoding/pem"
	"errors"
	"math/big"
	"net"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Telefon tarayıcıları mikrofonu yalnızca güvenli (HTTPS) sayfalarda açar.
// Bu yüzden öğretmenin telefonu için yerel ağda kendinden imzalı bir sertifika
// üretilir. İlk bağlantıda tarayıcı uyarı gösterir; "Gelişmiş → Devam et" denir.

func sertifikaHazirla(klasor string, ipler []net.IP) (tls.Certificate, error) {
	sertYol := filepath.Join(klasor, "sertifika.pem")
	anahYol := filepath.Join(klasor, "sertifika-anahtar.pem")
	if c, err := tls.LoadX509KeyPair(sertYol, anahYol); err == nil && sertifikaUygun(c, ipler) {
		return c, nil
	}
	anahtar, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return tls.Certificate{}, err
	}
	seri, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 62))
	sablon := x509.Certificate{
		SerialNumber: seri,
		Subject:      pkix.Name{CommonName: "Akilli Sinif Asistani", Organization: []string{"Akilli Sinif"}},
		NotBefore:    time.Now().Add(-24 * time.Hour),
		NotAfter:     time.Now().AddDate(3, 0, 0),
		KeyUsage:     x509.KeyUsageDigitalSignature,
		ExtKeyUsage:  []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
		DNSNames:     []string{"localhost"},
		IPAddresses:  append([]net.IP{net.IPv4(127, 0, 0, 1)}, ipler...),
	}
	der, err := x509.CreateCertificate(rand.Reader, &sablon, &sablon, &anahtar.PublicKey, anahtar)
	if err != nil {
		return tls.Certificate{}, err
	}
	anahDER, err := x509.MarshalECPrivateKey(anahtar)
	if err != nil {
		return tls.Certificate{}, err
	}
	sertPEM := pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der})
	anahPEM := pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: anahDER})
	_ = os.WriteFile(sertYol, sertPEM, 0o644)
	_ = os.WriteFile(anahYol, anahPEM, 0o600)
	return tls.X509KeyPair(sertPEM, anahPEM)
}

// sertifikaUygun sertifika süresi dolmamışsa ve bugünkü tüm ağ adreslerini
// içeriyorsa true döner (okul ağında IP değişirse yenisi üretilir).
func sertifikaUygun(c tls.Certificate, ipler []net.IP) bool {
	if len(c.Certificate) == 0 {
		return false
	}
	x, err := x509.ParseCertificate(c.Certificate[0])
	if err != nil || time.Now().After(x.NotAfter.Add(-30*24*time.Hour)) {
		return false
	}
	for _, ip := range ipler {
		var var_ bool
		for _, s := range x.IPAddresses {
			if s.Equal(ip) {
				var_ = true
			}
		}
		if !var_ {
			return false
		}
	}
	return true
}

// ---------------------------------------------------------------------------
// Öğretmen anahtarı: telefonun yönetim işlemleri (mikrofon metni gönderme,
// altyazı ayarları) için kullanılır. QR kodun içinde telefona aktarılır.
// ---------------------------------------------------------------------------

func ogretmenAnahtariYukle(klasor string) (string, error) {
	yol := filepath.Join(klasor, "ogretmen-anahtari.txt")
	if b, err := os.ReadFile(yol); err == nil {
		if k := strings.TrimSpace(string(b)); len(k) >= 16 {
			return k, nil
		}
	}
	return ogretmenAnahtariYenile(klasor)
}

func ogretmenAnahtariYenile(klasor string) (string, error) {
	ham := make([]byte, 15)
	if _, err := rand.Read(ham); err != nil {
		return "", err
	}
	k := strings.ToLower(base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(ham))
	if len(k) < 16 {
		return "", errors.New("anahtar üretilemedi")
	}
	return k, os.WriteFile(filepath.Join(klasor, "ogretmen-anahtari.txt"), []byte(k), 0o600)
}

// yerelIPler okul ağındaki (özel) IPv4 adresleridir.
func yerelIPler() []net.IP {
	var out []net.IP
	arayuzler, _ := net.Interfaces()
	for _, a := range arayuzler {
		if a.Flags&net.FlagUp == 0 || a.Flags&net.FlagLoopback != 0 {
			continue
		}
		adresler, _ := a.Addrs()
		for _, ad := range adresler {
			if ipn, ok := ad.(*net.IPNet); ok {
				if ip4 := ipn.IP.To4(); ip4 != nil && ip4.IsPrivate() {
					out = append(out, ip4)
				}
			}
		}
	}
	return out
}
