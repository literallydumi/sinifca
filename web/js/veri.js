// Eğitim içerikleri: senaryolar, telaffuz cümleleri, kültür kartları, seviye testi.
"use strict";

// ---------------------------------------------------------------------------
// Dil Koçu senaryoları (çevrimdışı çalışan kural tabanlı diyalog motoru)
// Her adım: koç cümlesi, beklenen anahtar kelimeler (herhangi biri yeterli),
// örnek cevap ve doğru cevaptan sonra koçun tepkisi. {x} yer tutucuları,
// öğrencinin söylediği kelimeyle doldurulur.
// ---------------------------------------------------------------------------
const SENARYOLAR = [
  {
    id: "tanisma", ad: "Sınıfta Tanışma", ikon: "👋", seviye: "A1",
    aciklama: "Yeni sınıf arkadaşınla tanış: adını, nereli olduğunu ve yaşını söyle.",
    adimlar: [
      { koc: "Merhaba! Ben Elif. Senin adın ne?", bekle: ["adım", "ben", "ismim"], ornek: "Merhaba, benim adım Ahmet.", tepki: "Memnun oldum!" },
      { koc: "Nerelisin?", bekle: ["suriye", "afganistan", "iran", "irak", "ukrayna", "rusya", "türkmenistan", "özbekistan", "azerbaycan", "pakistan", "somali", "liyim", "lıyım", "luyum", "lüyüm", "den geldim", "dan geldim", "geldim"], ornek: "Ben Suriyeliyim.", tepki: "Ne güzel! Senin ülkeni merak ediyorum." },
      { koc: "Kaç yaşındasın?", bekle: ["yaş", "on", "dokuz", "sekiz", "11", "12", "13", "14", "10", "9"], ornek: "On iki yaşındayım.", tepki: "Ben de aynı yaştayım!" },
      { koc: "En sevdiğin ders hangisi?", bekle: ["matematik", "türkçe", "fen", "resim", "müzik", "beden", "spor", "ingilizce", "sosyal", "bilişim"], ornek: "En sevdiğim ders matematik.", tepki: "{x} çok güzel bir ders!" },
      { koc: "Teneffüste benimle oynar mısın?", bekle: ["evet", "olur", "tabii", "tamam", "oynarım", "hayır"], ornek: "Evet, oynarım!", tepki: "Harika! Arkadaş olduk. 🎉", son: true }
    ]
  },
  {
    id: "kantin", ad: "Kantinde Alışveriş", ikon: "🥪", seviye: "A1",
    aciklama: "Kantinden yiyecek iste, fiyatını sor ve teşekkür et.",
    adimlar: [
      { koc: "Merhaba, hoş geldin! Ne istersin?", bekle: ["simit", "tost", "su", "süt", "elma", "meyve suyu", "ayran", "kek", "sandviç", "çay", "poğaça", "börek", "bisküvi", "kraker", "gofret", "çikolata", "muz", "portakal"], ornek: "Bir simit istiyorum, lütfen.", tepki: "Tabii, bir {x} hemen geliyor." },
      { koc: "Başka bir şey ister misin?", bekle: ["hayır", "evet", "su", "süt", "ayran", "meyve suyu", "teşekkür", "yok", "istiyorum"], ornek: "Hayır, teşekkür ederim.", tepki: "Peki." },
      { koc: "Sorman gereken bir şey var mı? Fiyatı sorabilirsin.", bekle: ["kaç lira", "ne kadar", "fiyat", "kaç para"], ornek: "Kaç lira?", tepki: "Toplam on beş lira." },
      { koc: "Buyurun, para üstünüz beş lira.", bekle: ["teşekkür", "sağ ol", "sağol", "eyvallah", "teşekkürler"], ornek: "Teşekkür ederim, iyi günler!", tepki: "Rica ederim, afiyet olsun! 😊", son: true }
    ]
  },
  {
    id: "kutuphane", ad: "Kütüphanede", ikon: "📚", seviye: "A2",
    aciklama: "Kütüphaneciden kitap iste ve ne zaman geri getireceğini öğren.",
    adimlar: [
      { koc: "Merhaba, kütüphaneye hoş geldin. Sana nasıl yardım edebilirim?", bekle: ["kitap", "istiyorum", "almak", "arıyorum", "okumak"], ornek: "Bir kitap almak istiyorum.", tepki: "Tabii, hangi konuda kitap istersin?" },
      { koc: "Hangi konuda kitap istersin? Masal, hayvanlar, uzay, bilim...?", bekle: ["masal", "hayvan", "uzay", "bilim", "hikaye", "hikâye", "macera", "spor", "tarih", "resimli", "roman"], ornek: "Hayvanlar hakkında bir kitap istiyorum.", tepki: "{x} kitaplarımız şu rafta." },
      { koc: "Bu kitabı seç. Kütüphane kartın var mı?", bekle: ["evet", "hayır", "var", "yok"], ornek: "Evet, kartım var. Buyurun.", tepki: "Tamam, kitabı kaydettim." },
      { koc: "Kitabı ne zaman geri getirmen gerekiyor, biliyor musun?", bekle: ["ne zaman", "bilmiyorum", "hayır", "hafta", "gün", "kaç gün"], ornek: "Hayır, ne zaman getirmeliyim?", tepki: "İki hafta sonra, pazartesi günü getirmelisin." },
      { koc: "Kitapları dikkatli kullanmalıyız. Sence neden?", bekle: ["çünkü", "başka", "arkadaş", "herkes", "yırtıl", "kirlen", "okusun", "okuyacak"], ornek: "Çünkü başka öğrenciler de okuyacak.", tepki: "Çok doğru! İyi okumalar! 📖", son: true }
    ]
  },
  {
    id: "revir", ad: "Revirde", ikon: "🩺", seviye: "A2",
    aciklama: "Kendini iyi hissetmediğinde neren ağrıdığını anlat.",
    adimlar: [
      { koc: "Merhaba, hoş geldin. Neyin var, nasıl hissediyorsun?", bekle: ["ağrı", "hasta", "kötü", "iyi değil", "midem", "başım", "karnım", "dişim", "ateş", "yorgun", "bulantı"], ornek: "Başım ağrıyor.", tepki: "Geçmiş olsun." },
      { koc: "Ne zamandan beri ağrıyor?", bekle: ["sabah", "dün", "ders", "saat", "beri", "teneffüs", "az önce", "şimdi"], ornek: "Sabahtan beri ağrıyor.", tepki: "Anladım." },
      { koc: "Bugün kahvaltı yaptın mı?", bekle: ["evet", "hayır", "yaptım", "yapmadım", "yedim", "yemedim"], ornek: "Hayır, kahvaltı yapmadım.", tepki: "Kahvaltı çok önemli, her sabah yapmalısın." },
      { koc: "Biraz dinlen ve su iç. Aileni arayalım mı?", bekle: ["evet", "hayır", "olur", "tamam", "lütfen", "gerek yok", "teşekkür"], ornek: "Evet, lütfen annemi arayın.", tepki: "Tamam, hemen arıyorum. Çabuk iyileş! 💙", son: true }
    ]
  },
  {
    id: "teneffus", ad: "Teneffüste Oyun", ikon: "⚽", seviye: "A1",
    aciklama: "Arkadaşlarınla oyun oyna: oyun öner, kuralları sor.",
    adimlar: [
      { koc: "Teneffüs başladı! Ne oynayalım?", bekle: ["futbol", "saklambaç", "basketbol", "voleybol", "yakan top", "ip", "seksek", "kovalamaca", "satranç", "top"], ornek: "Futbol oynayalım!", tepki: "Süper, {x} oynayalım!" },
      { koc: "Hangi takımda olmak istersin, mavi mi kırmızı mı?", bekle: ["mavi", "kırmızı", "fark etmez", "farketmez"], ornek: "Mavi takımda olmak istiyorum.", tepki: "Tamam, {x} takımdasın." },
      { koc: "Oyun kurallarını biliyor musun?", bekle: ["evet", "hayır", "biliyorum", "bilmiyorum", "anlat"], ornek: "Hayır, bilmiyorum. Anlatır mısın?", tepki: "Kolay: topu elle tutmak yok, kaleye gol atmaya çalışıyoruz." },
      { koc: "Zil çaldı! Teneffüs bitti. Oyun nasıldı?", bekle: ["güzel", "eğlenceli", "süper", "harika", "iyi", "çok", "sevdim"], ornek: "Çok eğlenceliydi!", tepki: "Yarın yine oynayalım! 🏆", son: true }
    ]
  },
  {
    id: "yol", ad: "Okulda Yol Sorma", ikon: "🧭", seviye: "A2",
    aciklama: "Okulun içinde bir yeri bulamıyorsun; yol sor.",
    adimlar: [
      { koc: "Merhaba, kaybolmuş gibisin. Nereyi arıyorsun?", bekle: ["kütüphane", "kantin", "revir", "tuvalet", "spor salonu", "müdür", "sınıf", "laboratuvar", "öğretmenler odası"], ornek: "Kütüphane nerede?", tepki: "{x} ikinci katta." },
      { koc: "Merdivenden yukarı çık, sonra sağa dön. Anladın mı?", bekle: ["evet", "anladım", "hayır", "anlamadım", "tekrar"], ornek: "Evet, anladım. Teşekkürler!", tepki: "Güzel!" },
      { koc: "Hangi sınıftasın?", bekle: ["sınıf", "5", "6", "7", "8", "beş", "altı", "yedi", "sekiz", "a", "b", "c"], ornek: "Ben 6-B sınıfındayım.", tepki: "Benim sınıfım da yakın!" },
      { koc: "Bir şeye ihtiyacın olursa bana sorabilirsin. Benim adım Can.", bekle: ["teşekkür", "sağ ol", "sağol", "tamam", "memnun", "adım"], ornek: "Teşekkür ederim Can, benim adım Ali.", tepki: "Görüşürüz! 👋", son: true }
    ]
  }
];

// Senaryo dışı serbest pratikte (YZ anahtarı yokken) kullanılan basit sohbet kuralları
const SERBEST_KURALLAR = [
  { bekle: ["merhaba", "selam", "günaydın"], yanit: "Merhaba! Bugün nasılsın?" },
  { bekle: ["iyiyim", "iyi", "güzel", "harika"], yanit: "Buna çok sevindim! Bugün okulda ne yaptın?" },
  { bekle: ["kötü", "üzgün", "yorgun", "hasta"], yanit: "Üzüldüm. Öğretmenine veya bir arkadaşına söyleyebilirsin. Seni ne mutlu eder?" },
  { bekle: ["adın ne", "ismin ne", "sen kimsin"], yanit: "Ben Dil Koçu'yum. Seninle Türkçe konuşmayı çok seviyorum. Senin adın ne?" },
  { bekle: ["adım", "ismim"], yanit: "Memnun oldum! Kaç yaşındasın?" },
  { bekle: ["yaşındayım", "yaşında"], yanit: "Güzel bir yaş! En sevdiğin ders hangisi?" },
  { bekle: ["matematik", "türkçe", "fen", "resim", "müzik", "beden", "ingilizce"], yanit: "Bu dersi ben de seviyorum! Okulda en iyi arkadaşın kim?" },
  { bekle: ["arkadaş"], yanit: "Arkadaşlar çok önemli. Teneffüste neler oynuyorsunuz?" },
  { bekle: ["futbol", "oyun", "oynuyoruz", "basketbol", "saklambaç"], yanit: "Çok eğlenceli! Hafta sonu ne yapmayı seversin?" },
  { bekle: ["teşekkür"], yanit: "Rica ederim! Başka ne konuşalım?" },
  { bekle: ["görüşürüz", "hoşça kal", "güle güle"], yanit: "Görüşürüz! Yarın yine pratik yapalım. 👋" }
];

// ---------------------------------------------------------------------------
// Telaffuz cümleleri — seviyeye ve zor seslere göre
// ---------------------------------------------------------------------------
const TELAFFUZ = [
  { seviye: "A1", grup: "Selamlaşma", cumleler: ["Merhaba, benim adım Ali.", "Günaydın öğretmenim.", "Teşekkür ederim.", "Nasılsın?", "Ben iyiyim.", "Görüşürüz."] },
  { seviye: "A1", grup: "Sınıfta", cumleler: ["Kalemimi unuttum.", "Tuvalete gidebilir miyim?", "Anlamadım, tekrar eder misiniz?", "Defterimi açtım.", "Bu benim kitabım."] },
  { seviye: "A2", grup: "Zor sesler: ı ve i", cumleler: ["Kırmızı kalemi sıraya koydum.", "Işık çok açık.", "Kız kardeşim ilkokula gidiyor.", "Sınıfımız çok büyük."] },
  { seviye: "A2", grup: "Zor sesler: ö ve ü", cumleler: ["Öğretmenim çok güzel bir ödev verdi.", "Bugün üç tane kuş gördüm.", "Gözlüğümü düşürdüm.", "Ördek gölde yüzüyor."] },
  { seviye: "A2", grup: "Zor sesler: ğ, ş, ç", cumleler: ["Ağaçta çok güzel bir kuş var.", "Çocuklar bahçede koşuyor.", "Değirmen dağın eteğinde.", "Şemsiyemi çantama koydum."] },
  { seviye: "B1", grup: "Ders cümleleri", cumleler: ["Bitkiler güneş ışığıyla besin üretir.", "Üçgenin iç açılarının toplamı yüz seksen derecedir.", "Su yüz derecede kaynar.", "Cümlenin sonuna nokta koyarız."] },
  { seviye: "B1", grup: "Tekerlemeler", cumleler: ["Şu köşe yaz köşesi, şu köşe kış köşesi.", "Bir berber bir berbere gel beraber bir berber dükkânı açalım demiş.", "Kartal kalkar dal sarkar, dal sarkar kartal kalkar."] }
];

// Ana dile göre Türkçe telaffuz ipuçları (karşılaştırmalı ses bilgisi)
const TELAFFUZ_IPUCLARI = {
  ar: [
    "Arapçada 'p' sesi yoktur; 'pencere' kelimesini 'bencere' demeyin. Dudaklarınızı kapatıp hava patlatın: p!",
    "Arapçada 'v' yerine 'f' kullanılabilir. 'Ev' derken alt dudağınızı dişlerinize hafifçe dokundurun ve titreştirin.",
    "Türkçede 'e' ile 'i', 'o' ile 'u' farklı seslerdir: 'el' (yed) ve 'il' (şehir) farklı kelimelerdir.",
    "'ö' ve 'ü' Arapçada yoktur. 'ü' için 'i' derken dudaklarınızı yuvarlayın; 'ö' için 'e' derken dudaklarınızı yuvarlayın.",
    "'ı' sesi için 'i' der gibi yapın ama dudaklarınızı gülümser gibi gerip dilinizi geriye çekin."
  ],
  fa: [
    "Farsçada 'ı' sesi yoktur. 'Kız' kelimesini 'kiz' gibi söylememeye dikkat edin; dilinizi geriye çekin.",
    "'ö' ve 'ü' Farsçada yoktur: 'üç' derken 'i' sesi yapıp dudaklarınızı öne doğru yuvarlayın.",
    "Türkçede ünlü uyumu vardır: 'kitap-lar', 'defter-ler'. Son ünlü kalın ise ek de kalın olur.",
    "Türkçede vurgu genellikle kelimenin son hecesindedir: okul-DA, kitap-LAR.",
    "'ğ' harfi okunmaz; önündeki ünlüyü uzatır: 'dağ' = 'daa'."
  ],
  ru: [
    "Rusçadaki 'ы' sesi Türkçedeki 'ı' sesine çok benzer — bu sizin avantajınız!",
    "Rusçada vurgusuz 'o' 'a' gibi okunur; Türkçede ise her ünlü açık ve net okunur: 'okul' (akul değil).",
    "'ö' ve 'ü' sesleri Rusçada yoktur: 'ё' ve 'ю' seslerinin başındaki 'y' olmadan, dudakları yuvarlayarak söyleyin.",
    "Türkçede 'h' sesi Rusçadaki 'х' kadar sert değildir; daha yumuşak, nefes gibi söyleyin.",
    "'ğ' harfi okunmaz; önündeki ünlüyü uzatır: 'öğretmen' = 'öö-retmen'."
  ],
  uk: [
    "Ukraynacadaki 'и' sesi Türkçedeki 'ı' sesine yakındır — bunu kullanın!",
    "Ukraynacada 'г' sesi 'h' gibidir; Türkçede 'g' ile 'h' farklıdır: 'göz' ve 'hoş'.",
    "'ö' ve 'ü' sesleri Ukraynacada yoktur: 'e' ve 'i' derken dudaklarınızı yuvarlayın.",
    "Türkçede ünsüzler yumuşatılmaz: 'kitap' derken 't' sesini 'ть' gibi okumayın.",
    "'ğ' harfi okunmaz; önündeki ünlüyü uzatır: 'yağmur' = 'yaamur'."
  ],
  en: [
    "Türkçede her harf her zaman aynı okunur: yazıldığı gibi okuyun!",
    "'ı' sesi İngilizcedeki 'the' kelimesindeki zayıf 'ə' sesine benzer.",
    "'ö' sesi 'bird' kelimesindeki ünlüye, 'ü' sesi Fransızca 'tu' kelimesine benzer.",
    "'r' harfi dilin ucuyla hafifçe dokunularak söylenir, İngilizcedeki gibi yuvarlanmaz.",
    "'c' harfi 'j' (jam), 'ç' harfi 'ch' (chair), 'ş' harfi 'sh' (ship) gibi okunur."
  ]
};
TELAFFUZ_IPUCLARI.ps = TELAFFUZ_IPUCLARI.fa;
TELAFFUZ_IPUCLARI.ur = TELAFFUZ_IPUCLARI.fa;

// Türkçeye özgü harfler (sonuç ekranında vurgulanır)
const OZEL_HARFLER = /[ıİğĞşŞçÇöÖüÜ]/;

// ---------------------------------------------------------------------------
// Kültür ve Dil Elçisi: Türk öğrencilerin arkadaşlarının dilinden öğrenecekleri
// ---------------------------------------------------------------------------
const KULTUR = [
  {
    dil: "ar", ulke: "Suriye / Irak", bayrak: "🇸🇾",
    bilgi: [
      "Şam (Dımaşk), dünyada kesintisiz yerleşim görmüş en eski şehirlerden biridir.",
      "Arapça sağdan sola yazılır ve 28 harften oluşur.",
      "Türkçede 'kitap, kalem, saat, dünya, hediye' gibi pek çok kelime Arapçadan gelir!"
    ],
    ifadeler: [
      ["Merhaba", "مرحباً", "Marhaban"], ["Selam / Esenlikler", "السلام عليكم", "Es-selâmu aleyküm"],
      ["Nasılsın?", "كيف حالك؟", "Keyfe hâlük?"], ["Teşekkürler", "شكراً", "Şükran"],
      ["Arkadaş", "صديق", "Sadîk"], ["Hoş geldin", "أهلاً وسهلاً", "Ehlen ve sehlen"],
      ["Günaydın", "صباح الخير", "Sabâhu'l-hayr"], ["Görüşürüz", "مع السلامة", "Mea's-selâme"]
    ]
  },
  {
    dil: "fa", ulke: "Afganistan / İran", bayrak: "🇦🇫",
    bilgi: [
      "Nevruz (21 Mart), Afganistan ve İran'da yeni yılın başlangıcı olarak kutlanır; Türkiye'de de bilinir.",
      "Farsça (Dari), Arap alfabesinin 4 ek harfle (پ چ ژ گ) genişletilmiş hâliyle yazılır.",
      "Türkçedeki 'pencere, renk, şehir, hafta, dost' kelimeleri Farsçadan gelir!"
    ],
    ifadeler: [
      ["Merhaba", "سلام", "Selâm"], ["Nasılsın?", "حالت چطور است؟", "Hâlet çetor ast?"],
      ["Teşekkürler", "تشکر / ممنون", "Taşakkor / Mamnun"], ["Arkadaş", "دوست", "Dust"],
      ["Hoş geldin", "خوش آمدی", "Hoş âmedî"], ["Günaydın", "صبح بخیر", "Sobh bekheyr"],
      ["Evet / Hayır", "بله / نه", "Bale / Na"], ["Hoşça kal", "خداحافظ", "Hodâhâfez"]
    ]
  },
  {
    dil: "ps", ulke: "Afganistan (Peştuca)", bayrak: "🇦🇫",
    bilgi: [
      "Peştuca, Afganistan'ın iki resmî dilinden biridir.",
      "Afganistan'da 'Buzkaşi' adlı atlı bir geleneksel spor oynanır.",
      "Misafirperverlik (Peştunvali) Afgan kültüründe çok önemlidir."
    ],
    ifadeler: [
      ["Merhaba", "سلام", "Salâm"], ["Nasılsın?", "ته څنګه یې؟", "Te tsenga ye?"],
      ["Teşekkürler", "مننه", "Manana"], ["Arkadaş", "ملګری", "Malgaray"],
      ["Hoş geldin", "ښه راغلاست", "Kha râğlâst"], ["Hoşça kal", "د خدای په امان", "Da huday pa aman"]
    ]
  },
  {
    dil: "ru", ulke: "Rusya / Orta Asya", bayrak: "🇷🇺",
    bilgi: [
      "Rusya, yüz ölçümü bakımından dünyanın en büyük ülkesidir; 11 saat dilimi vardır.",
      "Rusça Kiril alfabesiyle yazılır; alfabede 33 harf vardır.",
      "'Çay' kelimesi hem Türkçede hem Rusçada (чай) aynıdır!"
    ],
    ifadeler: [
      ["Merhaba", "Привет", "Privyet"], ["Nasılsın?", "Как дела?", "Kak dela?"],
      ["Teşekkürler", "Спасибо", "Spasiba"], ["Arkadaş", "Друг", "Druk"],
      ["Hoş geldin", "Добро пожаловать", "Dobro pajalovat"], ["Günaydın", "Доброе утро", "Dobroye utro"],
      ["Evet / Hayır", "Да / Нет", "Da / Nyet"], ["Hoşça kal", "Пока", "Paka"]
    ]
  },
  {
    dil: "uk", ulke: "Ukrayna", bayrak: "🇺🇦",
    bilgi: [
      "Ukrayna bayrağındaki mavi gökyüzünü, sarı buğday tarlalarını temsil eder.",
      "Paskalyada süslü 'pisanka' yumurtaları boyamak eski bir Ukrayna geleneğidir.",
      "Ukraynaca da Kiril alfabesiyle yazılır ama Rusçadan farklı harfleri vardır (ї, є, ґ)."
    ],
    ifadeler: [
      ["Merhaba", "Привіт", "Privit"], ["Nasılsın?", "Як справи?", "Yak spravı?"],
      ["Teşekkürler", "Дякую", "Dyakuyu"], ["Arkadaş", "Друг", "Druh"],
      ["Hoş geldin", "Ласкаво просимо", "Laskavo prosımo"], ["Günaydın", "Доброго ранку", "Dobroho ranku"],
      ["Evet / Hayır", "Так / Ні", "Tak / Ni"], ["Hoşça kal", "Бувай", "Buvay"]
    ]
  }
];

// ---------------------------------------------------------------------------
// Seviye tespit sınavı (A1 / A2 / B1) — 15 soru
// tur: resim (emojiye uygun kelime), bosluk (dil bilgisi), okuma, dinleme
// ---------------------------------------------------------------------------
const SEVIYE_SORULARI = [
  { tur: "resim", soru: "Bu nedir?", emoji: "📘", secenekler: ["kitap", "kalem", "masa", "kapı"], dogru: 0, seviye: "A1" },
  { tur: "resim", soru: "Bu nedir?", emoji: "✂️", secenekler: ["silgi", "makas", "cetvel", "çanta"], dogru: 1, seviye: "A1" },
  { tur: "resim", soru: "Bu çocuk nasıl hissediyor?", emoji: "😢", secenekler: ["mutlu", "aç", "üzgün", "heyecanlı"], dogru: 2, seviye: "A1" },
  { tur: "dinleme", soru: "Dinle ve doğru resmi seç.", ses: "Elma kırmızıdır.", secenekler: ["🍎", "🍞", "🥛", "🧃"], dogru: 0, seviye: "A1" },
  { tur: "bosluk", soru: "Ben her sabah okul___ gidiyorum.", secenekler: ["-da", "-a", "-dan", "-ı"], dogru: 1, seviye: "A1" },
  { tur: "bosluk", soru: "Dün akşam çok güzel bir film ___.", secenekler: ["izliyorum", "izleyeceğim", "izledim", "izle"], dogru: 2, seviye: "A2" },
  { tur: "bosluk", soru: "Kitaplar masa___ üstünde.", secenekler: ["-nın", "-ya", "-yı", "-da"], dogru: 0, seviye: "A2" },
  { tur: "dinleme", soru: "Dinle: Öğretmen ne istiyor?", ses: "Lütfen kitaplarınızı açın ve yirminci sayfaya bakın.", secenekler: ["Defterleri kapatmamızı", "Kitabı açıp sayfa 20'ye bakmamızı", "Tahtaya yazmamızı", "Dışarı çıkmamızı"], dogru: 1, seviye: "A2" },
  { tur: "okuma", metin: "Zeynep her gün okula otobüsle gider. Bugün otobüs gelmedi. Zeynep okula yürüdü ve derse geç kaldı.", soru: "Zeynep neden derse geç kaldı?", secenekler: ["Hastaydı", "Otobüs gelmedi", "Uyuyakaldı", "Okul kapalıydı"], dogru: 1, seviye: "A2" },
  { tur: "bosluk", soru: "Yarın hava güzel ___ pikniğe gideceğiz.", secenekler: ["olsa", "olursa", "oldu", "olmuş"], dogru: 1, seviye: "B1" },
  { tur: "bosluk", soru: "Ödevini bitir___ dışarı çıkabilirsin.", secenekler: ["-ince", "-erek", "-meden", "-ken"], dogru: 0, seviye: "B1" },
  { tur: "okuma", metin: "Bitkiler, yapraklarındaki klorofil sayesinde güneş ışığını kullanarak besin üretir. Bu olaya fotosentez denir. Fotosentez sırasında havaya oksijen verilir.", soru: "Metne göre fotosentez sırasında ne olur?", secenekler: ["Bitkiler su içer", "Havaya oksijen verilir", "Yapraklar düşer", "Güneş batar"], dogru: 1, seviye: "B1" },
  { tur: "okuma", metin: "Ali kütüphaneden iki kitap aldı. Birini üç günde bitirdi, diğerini ise henüz okumaya başlamadı.", soru: "Hangisi doğrudur?", secenekler: ["Ali iki kitabı da bitirdi", "Ali bir kitabı bitirdi", "Ali hiç kitap almadı", "Ali kitapları geri verdi"], dogru: 1, seviye: "B1" },
  { tur: "dinleme", soru: "Dinle: Konuşan kişi ne yapacak?", ses: "Teneffüs bitince kütüphaneye gidip araştırma ödevim için kaynak bulacağım.", secenekler: ["Kantine gidecek", "Eve gidecek", "Kütüphanede kaynak arayacak", "Futbol oynayacak"], dogru: 2, seviye: "B1" },
  { tur: "bosluk", soru: "Öğretmen, sınavın çok kolay ___ söyledi.", secenekler: ["olacak", "olacağını", "olduğu için", "olan"], dogru: 1, seviye: "B1" }
];

// ---------------------------------------------------------------------------
// Metin sadeleştirici: resmî / eski / zor kelimeler -> günlük karşılıkları
// ---------------------------------------------------------------------------
const SADE_SOZLUK = {
  "ancak": "ama", "fakat": "ama", "lakin": "ama", "zira": "çünkü", "nitekim": "zaten", "binaenaleyh": "bu yüzden",
  "dolayısıyla": "bu yüzden", "bu nedenle": "bu yüzden", "bundan dolayı": "bu yüzden", "ayrıca": "bir de",
  "mütemadiyen": "sürekli", "daima": "her zaman", "bilhassa": "özellikle", "ekseriyetle": "çoğunlukla",
  "genellikle": "çoğu zaman", "takriben": "yaklaşık", "yaklaşık olarak": "yaklaşık", "müteakiben": "sonra",
  "akabinde": "hemen sonra", "evvela": "önce", "nihayet": "sonunda", "nihayetinde": "sonunda", "neticede": "sonunda",
  "netice": "sonuç", "hususunda": "konusunda", "husus": "konu", "mevzu": "konu", "ihtiva eder": "içerir",
  "ihtiva etmektedir": "içerir", "teşkil eder": "oluşturur", "teşkil etmektedir": "oluşturur", "meydana gelir": "oluşur",
  "meydana gelmektedir": "oluşur", "vasıtasıyla": "ile", "aracılığıyla": "ile", "sayesinde": "ile", "itibaren": "başlayarak",
  "mevcut": "var olan", "muhtelif": "farklı", "çeşitli": "farklı", "mühim": "önemli", "ehemmiyet": "önem",
  "elzem": "çok gerekli", "zaruri": "gerekli", "lüzumlu": "gerekli", "müsait": "uygun", "malumat": "bilgi",
  "vasıf": "özellik", "nitelik": "özellik", "kifayet": "yeterlilik", "kâfi": "yeterli", "akıl almaz": "çok şaşırtıcı",
  "gerçekleştirilir": "yapılır", "gerçekleştirmektedir": "yapar", "gerçekleştirmek": "yapmak", "gerçekleşir": "olur",
  "bulunmaktadır": "vardır", "yer almaktadır": "vardır", "olmaktadır": "olur", "etmektedir": "eder", "yapmaktadır": "yapar",
  "kullanılmaktadır": "kullanılır", "görülmektedir": "görülür", "bilinmektedir": "bilinir", "denilmektedir": "denir",
  "tarafından": "ile", "hâlihazırda": "şu anda", "halihazırda": "şu anda", "esnasında": "sırasında", "zarfında": "içinde",
  "nazaran": "göre", "kıyasla": "göre", "itibarıyla": "olarak", "hasebiyle": "yüzünden", "sebebiyle": "yüzünden",
  "neticesinde": "sonunda", "sonucunda": "sonunda", "vesilesiyle": "için", "amacıyla": "için", "maksadıyla": "için",
  "teşekkül": "oluşum", "tekâmül": "gelişme", "inkişaf": "gelişme", "istikamet": "yön", "mesafe": "uzaklık",
  "muazzam": "çok büyük", "azami": "en çok", "asgari": "en az", "mütevazı": "alçak gönüllü", "münferit": "tek",
  "hususiyet": "özellik", "talep": "istek", "temin etmek": "sağlamak", "temin eder": "sağlar", "icra": "yapma",
  "addedilir": "sayılır", "kabul edilir": "sayılır", "tabir edilir": "denir", "adlandırılır": "denir"
};

// Okunabilirlik (Ateşman, 1997): 198.825 - 40.175*(hece/kelime) - 2.610*(kelime/cümle)
const ATESMAN_ARALIK = [
  { min: 90, ad: "Çok kolay", seviye: "4. sınıf ve altı", renk: "yesil" },
  { min: 70, ad: "Kolay", seviye: "5-6. sınıf", renk: "yesil" },
  { min: 50, ad: "Orta güçlükte", seviye: "7-8. sınıf", renk: "turuncu" },
  { min: 30, ad: "Zor", seviye: "Lise", renk: "kirmizi" },
  { min: -999, ad: "Çok zor", seviye: "Üniversite", renk: "kirmizi" }
];
