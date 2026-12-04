@echo off
REM Sinifca - Akilli Sinif ve Dil Asistani - Windows derleme betigi (Go 1.24+ gerekir)
go test ./... || exit /b 1
set CGO_ENABLED=0
go build -trimpath -ldflags "-s -w" -o dist\Sinifca.exe .
echo Derleme tamamlandi: dist\Sinifca.exe
pause
