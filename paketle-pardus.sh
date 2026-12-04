#!/usr/bin/env bash
# Pardus / Debian / Ubuntu için .deb paketi üretir.
# Kullanım: ./paketle-pardus.sh            (amd64 ve arm64)
# Çıktı   : dist/akilli-sinif_<sürüm>_<mimari>.deb
set -euo pipefail
cd "$(dirname "$0")"

SURUM=$(grep -oP 'const surum = "\K[^"]+' main.go)
mkdir -p dist

for MIMARI in amd64 arm64; do
  KOK=$(mktemp -d)
  chmod 755 "$KOK"
  echo ">> $MIMARI derleniyor (sürüm $SURUM)"
  GOOS=linux GOARCH=$MIMARI CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" \
    -o "$KOK/opt/akilli-sinif/akilli-sinif" .

  # Başlatıcı: veriler kullanıcının ev klasöründe tutulur (/opt yazılamaz).
  mkdir -p "$KOK/usr/bin"
  cat > "$KOK/usr/bin/akilli-sinif" <<'BETIK'
#!/bin/sh
VERI="${XDG_DATA_HOME:-$HOME/.local/share}/AkilliSinif"
mkdir -p "$VERI"
exec /opt/akilli-sinif/akilli-sinif -veri "$VERI" "$@"
BETIK
  chmod 755 "$KOK/usr/bin/akilli-sinif"

  mkdir -p "$KOK/usr/share/applications" "$KOK/usr/share/icons/hicolor/256x256/apps"
  cp winres/icon.png "$KOK/usr/share/icons/hicolor/256x256/apps/akilli-sinif.png"
  cat > "$KOK/usr/share/applications/akilli-sinif.desktop" <<'MASAUSTU'
[Desktop Entry]
Type=Application
Name=Akıllı Sınıf ve Dil Asistanı
Comment=Yabancı uyruklu öğrenciler için canlı ders çevirisi ve dil asistanı
Exec=akilli-sinif
Icon=akilli-sinif
Terminal=false
Categories=Education;
Keywords=çeviri;altyazı;türkçe;arapça;okul;
MASAUSTU

  mkdir -p "$KOK/DEBIAN"
  BOYUT=$(du -sk "$KOK" | cut -f1)
  cat > "$KOK/DEBIAN/control" <<KONTROL
Package: akilli-sinif
Version: $SURUM
Section: education
Priority: optional
Architecture: $MIMARI
Installed-Size: $BOYUT
Depends: python3, python3-gi, gir1.2-gtk-3.0
Recommends: chromium | google-chrome-stable | firefox-esr
Maintainer: Akilli Sinif Proje Ekibi <akilli-sinif@localhost>
Description: Akıllı Sınıf ve Dil Asistanı
 Öğretmenin telefon mikrofonundan alınan Türkçe anlatımı akıllı tahtanın
 köşesinde öğrencinin dilinde (Arapça, Farsça, Rusça...) altyazı olarak
 gösterir. Kelime kartları, telaffuz atölyesi, sohbet koçu, seviye testi
 ve ön/son test raporları içerir.
KONTROL
  dpkg-deb --root-owner-group --build "$KOK" "dist/akilli-sinif_${SURUM}_${MIMARI}.deb" >/dev/null
  rm -rf "$KOK"
  echo "   dist/akilli-sinif_${SURUM}_${MIMARI}.deb"
done
