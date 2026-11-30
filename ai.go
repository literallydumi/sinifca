package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/anthropics/anthropic-sdk-go"
	"github.com/anthropics/anthropic-sdk-go/option"
)

// YZ, isteğe bağlı Claude entegrasyonudur. Öğretmen Ayarlar sayfasından API
// anahtarı girerse serbest sohbet koçu, YZ ile metin sadeleştirme ve yedek
// çeviri açılır. Anahtar yoksa uygulamanın geri kalanı çevrimdışı çalışır.
type YZ struct {
	depo *Depo
}

func YeniYZ(d *Depo) *YZ { return &YZ{depo: d} }

func (y *YZ) Hazir() bool { return strings.TrimSpace(y.depo.Ayarlar().APIAnahtari) != "" }

var dilAdlari = map[string]string{
	"tr": "Turkish", "en": "English", "ar": "Arabic", "fa": "Persian (Dari/Farsi)",
	"ru": "Russian", "uk": "Ukrainian", "ps": "Pashto", "ur": "Urdu", "az": "Azerbaijani",
	"uz": "Uzbek", "tk": "Turkmen", "ky": "Kyrgyz", "ku": "Kurdish (Kurmanji)",
	"so": "Somali", "fr": "French", "de": "German",
}

func dilAdi(kod string) string {
	if a, ok := dilAdlari[kod]; ok {
		return a
	}
	return kod
}

// iste tek bir Claude çağrısı yapar ve metin yanıtını döndürür. schema boş
// değilse yanıt bu JSON şemasına uyar (yapılandırılmış çıktı).
func (y *YZ) iste(ctx context.Context, sistem string, mesajlar []anthropic.BetaMessageParam, schema map[string]any, maxTokens int64) (string, error) {
	ayar := y.depo.Ayarlar()
	if strings.TrimSpace(ayar.APIAnahtari) == "" {
		return "", errors.New("yapay zekâ anahtarı girilmemiş")
	}
	istemci := anthropic.NewClient(option.WithAPIKey(ayar.APIAnahtari), option.WithMaxRetries(1))
	ctx, iptal := context.WithTimeout(ctx, 90*time.Second)
	defer iptal()

	params := anthropic.BetaMessageNewParams{
		Model:     anthropic.Model(ayar.Model),
		MaxTokens: maxTokens,
		System:    []anthropic.BetaTextBlockParam{{Text: sistem}},
		Messages:  mesajlar,
		// Öğrenci sohbeti hızlı yanıt ister; düşük efor yeterlidir.
		OutputConfig: anthropic.BetaOutputConfigParam{Effort: anthropic.BetaOutputConfigEffortLow},
	}
	if ayar.Model == "claude-opus-5-5" || ayar.Model == "claude-fable-5-2" || ayar.Model == "claude-sonnet-5-5" {
		// Bir güvenlik sınıflandırıcısı isteği geri çevirirse sunucu tarafında
		// uygun bir modele otomatik geçilir.
		params.Betas = []anthropic.AnthropicBeta{anthropic.AnthropicBetaServerSideFallback2026_07_01}
		params.Fallbacks = anthropic.BetaFallbacksParamOfDefault()
	}
	if schema != nil {
		params.OutputConfig.Format = anthropic.BetaJSONOutputFormatParam{Schema: schema}
	}
	yanit, err := istemci.Beta.Messages.New(ctx, params)
	if err != nil {
		var apiHata *anthropic.Error
		if errors.As(err, &apiHata) {
			switch apiHata.StatusCode {
			case 401:
				return "", errors.New("API anahtarı geçersiz")
			case 429:
				return "", errors.New("çok fazla istek; biraz bekleyin")
			}
		}
		return "", fmt.Errorf("yapay zekâya ulaşılamadı: %w", err)
	}
	if yanit.StopReason == anthropic.BetaStopReasonRefusal {
		return "", errors.New("bu istek yanıtlanamadı")
	}
	var sb strings.Builder
	for _, blok := range yanit.Content {
		if t, ok := blok.AsAny().(anthropic.BetaTextBlock); ok {
			sb.WriteString(t.Text)
		}
	}
	return strings.TrimSpace(sb.String()), nil
}

// Cevir yedek çeviri yoludur (çevrimiçi çeviri servisleri yanıt vermezse).
func (y *YZ) Cevir(ctx context.Context, metin, kaynak, hedef string) (string, error) {
	sistem := fmt.Sprintf("You translate classroom speech from %s to %s for middle-school students. "+
		"Return only the translation, with no notes or quotes.", dilAdi(kaynak), dilAdi(hedef))
	return y.iste(ctx, sistem, []anthropic.BetaMessageParam{
		anthropic.NewBetaUserMessage(anthropic.NewBetaTextBlock(metin)),
	}, nil, 1024)
}

// SohbetMesaji arayüzden gelen sohbet geçmişidir.
type SohbetMesaji struct {
	Rol   string `json:"rol"` // ogrenci | koc
	Metin string `json:"metin"`
}

type SohbetYaniti struct {
	Yanit    string `json:"yanit"`
	Duzeltme string `json:"duzeltme"`
	Ceviri   string `json:"ceviri"`
	Ipucu    string `json:"ipucu"`
	Yildiz   int    `json:"yildiz"`
}

var sohbetSemasi = map[string]any{
	"type": "object",
	"properties": map[string]any{
		"yanit":    map[string]any{"type": "string", "description": "Coach's reply in simple Turkish"},
		"duzeltme": map[string]any{"type": "string", "description": "Corrected version of the student's last message in Turkish, or empty string if it was correct"},
		"ceviri":   map[string]any{"type": "string", "description": "Translation of 'yanit' into the student's native language"},
		"ipucu":    map[string]any{"type": "string", "description": "A short example answer the student could say next, in Turkish"},
		"yildiz":   map[string]any{"type": "integer", "description": "1-3 stars for the student's last message (effort, correctness, politeness)"},
	},
	"required":             []string{"yanit", "duzeltme", "ceviri", "ipucu", "yildiz"},
	"additionalProperties": false,
}

// Sohbet, öğrencinin seviyesine uygun Türkçe konuşma pratiği yaptırır.
func (y *YZ) Sohbet(ctx context.Context, gecmis []SohbetMesaji, seviye, anaDil, senaryo, ad string) (SohbetYaniti, error) {
	if seviye == "" {
		seviye = "A1"
	}
	if senaryo == "" {
		senaryo = "serbest sohbet: okul, arkadaşlar, hobiler"
	}
	sistem := fmt.Sprintf(`You are "Dil Koçu", a warm, patient Turkish-language practice partner inside a school app.
The learner is a middle-school student (age 10-14) who recently moved to Türkiye. Native language: %s. Turkish level: %s (CEFR). Student's first name: %s.
Scenario for this conversation: %s.

How to respond:
- Write "yanit" in Turkish suited to level %s: at A1 use 1-2 very short sentences with everyday words; at A2 up to 3 short sentences; at B1 natural but still simple sentences. End with one easy question so the conversation continues.
- If the student's last message has a mistake (grammar, word choice, suffix, vowel harmony, missing Turkish letters like ı/ğ/ş/ç/ö/ü), put the corrected sentence in "duzeltme"; otherwise "duzeltme" is an empty string. Never shame the student; the correction is shown kindly by the app.
- "ceviri" is the translation of "yanit" into %s so the student can check meaning.
- "ipucu" is one short sample answer in Turkish the student could give next.
- "yildiz": 3 = correct and complete, 2 = understandable with small errors, 1 = tried but hard to understand.
- Keep every topic school-appropriate and kind. If the student mentions being bullied, hurt, or unsafe, reply gently and encourage them to talk to their teacher or school counselor (rehber öğretmen).`,
		dilAdi(anaDil), seviye, ad, senaryo, seviye, dilAdi(anaDil))

	var mesajlar []anthropic.BetaMessageParam
	for _, m := range gecmis {
		if strings.TrimSpace(m.Metin) == "" {
			continue
		}
		blok := anthropic.NewBetaTextBlock(m.Metin)
		if m.Rol == "koc" {
			mesajlar = append(mesajlar, anthropic.BetaMessageParam{Role: anthropic.BetaMessageParamRoleAssistant, Content: []anthropic.BetaContentBlockParamUnion{blok}})
		} else {
			mesajlar = append(mesajlar, anthropic.NewBetaUserMessage(blok))
		}
	}
	// API ilk mesajın kullanıcıdan gelmesini bekler.
	for len(mesajlar) > 0 && mesajlar[0].Role == anthropic.BetaMessageParamRoleAssistant {
		mesajlar = mesajlar[1:]
	}
	if len(mesajlar) == 0 {
		mesajlar = append(mesajlar, anthropic.NewBetaUserMessage(anthropic.NewBetaTextBlock("Merhaba!")))
	}
	metin, err := y.iste(ctx, sistem, mesajlar, sohbetSemasi, 2048)
	if err != nil {
		return SohbetYaniti{}, err
	}
	var s SohbetYaniti
	if err := json.Unmarshal([]byte(metin), &s); err != nil {
		return SohbetYaniti{Yanit: metin}, nil
	}
	return s, nil
}

type SadelestirmeYaniti struct {
	Metin     string              `json:"metin"`
	Kelimeler []map[string]string `json:"kelimeler"`
}

var sadelestirmeSemasi = map[string]any{
	"type": "object",
	"properties": map[string]any{
		"metin": map[string]any{"type": "string"},
		"kelimeler": map[string]any{
			"type": "array",
			"items": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"kelime": map[string]any{"type": "string"},
					"anlam":  map[string]any{"type": "string"},
					"ceviri": map[string]any{"type": "string"},
				},
				"required":             []string{"kelime", "anlam", "ceviri"},
				"additionalProperties": false,
			},
		},
	},
	"required":             []string{"metin", "kelimeler"},
	"additionalProperties": false,
}

// Sadelestir ders metnini öğrencinin seviyesine indirger.
func (y *YZ) Sadelestir(ctx context.Context, metin, seviye, anaDil string) (SadelestirmeYaniti, error) {
	sistem := fmt.Sprintf(`You simplify Turkish school texts for foreign middle-school students learning Turkish.
Rewrite the text in Turkish at CEFR level %s: short sentences (A1: max 8 words, A2: max 12, B1: max 16), common everyday words, active voice, present or simple past tense where possible. Keep every fact and subject-specific term (e.g. fotosentez, kesir) but explain such terms simply inside the text.
Return "metin" (the simplified Turkish text) and "kelimeler": up to 8 key terms from the original, each with "anlam" (a very simple Turkish explanation) and "ceviri" (translation into %s).`, seviye, dilAdi(anaDil))
	cikti, err := y.iste(ctx, sistem, []anthropic.BetaMessageParam{
		anthropic.NewBetaUserMessage(anthropic.NewBetaTextBlock(metin)),
	}, sadelestirmeSemasi, 8000)
	if err != nil {
		return SadelestirmeYaniti{}, err
	}
	var s SadelestirmeYaniti
	if err := json.Unmarshal([]byte(cikti), &s); err != nil {
		return SadelestirmeYaniti{Metin: cikti}, nil
	}
	return s, nil
}
