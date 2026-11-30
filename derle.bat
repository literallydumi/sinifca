@echo off
REM Akilli Sinif ve Dil Asistani - Windows derleme betigi (Go 1.24+ gerekir)
go test ./... || exit /b 1
set CGO_ENABLED=0
go build -trimpath -ldflags "-s -w" -o dist\AkilliSinifAsistani.exe .
echo Derleme tamamlandi: dist\AkilliSinifAsistani.exe
pause
