#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Akıllı Sınıf — Tahta Altyazı Katmanı (overlay)

Akıllı tahtada (Pardus / ETAP) ekranın köşesinde, her zaman üstte duran,
yarı saydam bir altyazı penceresi açar. Öğretmen ders anlatırken (sunum, EBA,
PDF açıkken bile) konuşması seçilen dile (ör. Arapça) çevrilmiş olarak burada
görünür.

- Renk modu "otomatik" ise pencerenin hemen çevresindeki ekran rengini ölçer;
  açık zeminde koyu kutu, koyu zeminde açık kutu kullanır.
- Sürükleyerek taşınır; sağ tık (veya uzun dokunma) ayar menüsünü açar;
  çift tıklama Türkçe satırını gizler/gösterir.
- Ayarlar öğretmenin telefonundan ve tahtadaki uygulamadan da değiştirilebilir.

Gerekenler (Pardus'ta hazır gelir): python3, python3-gi, gir1.2-gtk-3.0
"""
import argparse
import cairo
import json
import sys
import threading
import time
import urllib.request

try:
    import gi
    gi.require_version("Gtk", "3.0")
    gi.require_version("Gdk", "3.0")
    from gi.repository import Gdk, GLib, Gtk, Pango  # noqa: F401
except Exception as hata:  # pragma: no cover
    sys.stderr.write("GTK bulunamadı: %s\nKurulum: sudo apt install python3-gi gir1.2-gtk-3.0\n" % hata)
    sys.exit(3)

RTL_DILLER = {"ar", "fa", "ps", "ur", "ku_arab", "he"}
DIL_ADLARI = {
    "ar": "العربية", "fa": "فارسی", "ps": "پښتو", "ur": "اردو", "ru": "Русский", "uk": "Українська",
    "en": "English", "az": "Azərbaycan", "uz": "Oʻzbek", "tk": "Türkmen", "ky": "Кыргызча",
    "ku": "Kurmancî", "so": "Soomaali", "fr": "Français", "de": "Deutsch",
}

# Renk şemaları: (arka plan RGBA, yazı rengi, ikincil yazı rengi)
SEMALAR = {
    "koyu": ((0.07, 0.09, 0.16, 1.0), "#ffffff", "#b8c2e0"),
    "acik": ((0.98, 0.98, 0.96, 1.0), "#111827", "#475569"),
    "kontrast": ((0.0, 0.0, 0.0, 1.0), "#ffe066", "#ffffff"),
    "mavi": ((0.15, 0.27, 0.75, 1.0), "#ffffff", "#dbe4ff"),
    "yesil": ((0.03, 0.40, 0.29, 1.0), "#ffffff", "#c3fae8"),
}

VARSAYILAN = {
    "konum": "sag-alt", "renk": "otomatik", "opaklik": 0.85, "yaziBoyutu": 30,
    "genislik": 38, "turkceGoster": True, "gizli": False, "sureSn": 12,
    "arkaRenk": "#111827", "yaziRenk": "#ffffff",
}


def hex_rgba(h, a=1.0):
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    try:
        return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)
    except Exception:
        return (0.07, 0.09, 0.16, a)


def esc(s):
    return GLib.markup_escape_text(s or "")


class Katman(Gtk.Window):
    def __init__(self, sunucu):
        super().__init__(type=Gtk.WindowType.TOPLEVEL)
        self.sunucu = sunucu.rstrip("/")
        self.acici = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # okul proxy'sini atla
        self.ayar = dict(VARSAYILAN)
        self.diller = ["ar"]
        self.son = None          # son parça
        self.ara = ""            # konuşma sürerken gelen Türkçe
        self.son_zaman = 0.0
        self.elle_konum = None   # sürüklenince (x, y)
        self.otomatik_sema = "koyu"
        self.bildirim = ""
        self.bildirim_bitis = 0.0
        self.bagli = False

        self.set_title("Akıllı Sınıf Altyazı")
        self.set_decorated(False)
        self.set_keep_above(True)
        self.set_skip_taskbar_hint(True)
        self.set_skip_pager_hint(True)
        self.set_accept_focus(False)
        self.set_focus_on_map(False)
        self.set_type_hint(Gdk.WindowTypeHint.UTILITY)
        self.stick()
        self.set_app_paintable(True)
        ekran = self.get_screen()
        gorsel = ekran.get_rgba_visual()
        self.saydam = bool(gorsel and ekran.is_composited())
        if self.saydam:
            self.set_visual(gorsel)

        self.css = Gtk.CssProvider()
        Gtk.StyleContext.add_provider_for_screen(ekran, self.css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)

        kutu = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=4)
        kutu.set_margin_top(12)
        kutu.set_margin_bottom(12)
        kutu.set_margin_start(18)
        kutu.set_margin_end(18)
        self.lbl_bilgi = self._etiket("ov-bilgi")
        self.lbl_ceviri = self._etiket("ov-ceviri")
        self.lbl_tr = self._etiket("ov-tr")
        self.lbl_ara = self._etiket("ov-ara")
        for e in (self.lbl_bilgi, self.lbl_ceviri, self.lbl_tr, self.lbl_ara):
            kutu.pack_start(e, False, False, 0)
        self.add(kutu)

        # Dokunmatik tahtada parmakla dokunuş fare tıklaması olarak gelir
        # (TOUCH_MASK bilerek seçilmez): sürükle = taşı, basılı tut = menü.
        self.add_events(Gdk.EventMask.BUTTON_PRESS_MASK | Gdk.EventMask.BUTTON_RELEASE_MASK
                        | Gdk.EventMask.BUTTON1_MOTION_MASK)
        self.connect("draw", self._ciz)
        self.connect("button-press-event", self._tik)
        self.connect("button-release-event", self._birak)
        self.connect("motion-notify-event", self._hareket)
        self._basili = None   # (x_root, y_root, olay zamanı)
        self._suruklen = False
        self._son_konum = None
        self._uzun_bas = 0
        self.connect("configure-event", self._yapilandir)
        self.connect("size-allocate", lambda *a: self._konumla())
        self.connect("destroy", Gtk.main_quit)
        self._basili_zaman = 0.0

        self._stil_uygula()
        GLib.timeout_add(1000, self._saniyelik)
        GLib.timeout_add(2000, self._renk_olc)
        threading.Thread(target=self._dinle, daemon=True).start()
        threading.Thread(target=self._ilk_yukle, daemon=True).start()

    # ------------------------------------------------------------------ arayüz
    def _etiket(self, sinif):
        e = Gtk.Label()
        e.set_line_wrap(True)
        e.set_line_wrap_mode(Pango.WrapMode.WORD_CHAR)
        e.set_xalign(0.0)
        e.get_style_context().add_class(sinif)
        e.set_no_show_all(True)
        return e

    def _sema(self):
        mod = self.ayar.get("renk", "otomatik")
        if mod == "ozel":
            return (hex_rgba(self.ayar.get("arkaRenk", "#111827")), self.ayar.get("yaziRenk", "#ffffff"), self.ayar.get("yaziRenk", "#ffffff"))
        if mod == "seffaf":
            # Arka plan yok; yazı rengi zemine göre seçilir, kenar gölgesi okunurluğu artırır
            if self.otomatik_sema == "acik":
                return ((0, 0, 0, 0), "#0b1020", "#1f2937")
            return ((0, 0, 0, 0), "#ffffff", "#f1f5f9")
        if mod == "otomatik":
            return SEMALAR[self.otomatik_sema]
        return SEMALAR.get(mod, SEMALAR["koyu"])

    def _stil_uygula(self):
        _, yazi, ikincil = self._sema()
        boyut = int(self.ayar.get("yaziBoyutu", 30))
        golge = ""
        if self.ayar.get("renk") == "seffaf":
            g = "rgba(0,0,0,0.95)" if yazi == "#ffffff" else "rgba(255,255,255,0.95)"
            golge = "text-shadow: 0 0 3px %s, 1px 1px 2px %s, -1px -1px 2px %s;" % (g, g, g)
        css = """
        .ov-ceviri { color: %s; font-size: %dpx; font-weight: bold; %s }
        .ov-tr { color: %s; font-size: %dpx; %s }
        .ov-ara { color: %s; font-size: %dpx; font-style: italic; %s }
        .ov-bilgi { color: #ffa94d; font-size: %dpx; font-weight: bold; %s }
        """ % (yazi, boyut, golge, ikincil, max(14, int(boyut * 0.58)), golge,
               ikincil, max(13, int(boyut * 0.5)), golge, max(13, int(boyut * 0.5)), golge)
        self.css.load_from_data(css.encode("utf-8"))
        self.queue_draw()

    def _ciz(self, widget, cr):
        arka, _, _ = self._sema()
        r, g, b, a = arka
        a = a * float(self.ayar.get("opaklik", 0.85))
        w, h = self.get_allocated_width(), self.get_allocated_height()
        cr.set_operator(cairo.OPERATOR_CLEAR)
        cr.paint()
        cr.set_operator(cairo.OPERATOR_OVER)
        if a > 0:
            if not self.saydam:
                a = 1.0
            yar = 18 if self.saydam else 0
            cr.new_sub_path()
            cr.arc(w - yar, yar, yar, -1.5708, 0)
            cr.arc(w - yar, h - yar, yar, 0, 1.5708)
            cr.arc(yar, h - yar, yar, 1.5708, 3.1416)
            cr.arc(yar, yar, yar, 3.1416, 4.7124)
            cr.close_path()
            cr.set_source_rgba(r, g, b, a)
            cr.fill()
        return False

    def _calisma_alani(self):
        ekran = Gdk.Display.get_default()
        mon = ekran.get_primary_monitor() or ekran.get_monitor(0)
        return mon.get_workarea()

    def _konumla(self):
        alan = self._calisma_alani()
        genislik = int(alan.width * max(15, min(95, int(self.ayar.get("genislik", 38)))) / 100)
        if self.get_size_request()[0] != genislik:
            self.set_size_request(genislik, -1)
            for e in (self.lbl_ceviri, self.lbl_tr, self.lbl_ara, self.lbl_bilgi):
                e.set_max_width_chars(1)  # genişliği pencere belirlesin
        w, h = self.get_size()
        if self._suruklen:
            return
        if self.elle_konum:
            x, y = self.elle_konum
            # Yazı uzayınca pencere ekrandan taşmasın
            x = max(alan.x, min(x, alan.x + alan.width - w))
            y = max(alan.y, min(y, alan.y + alan.height - h))
        else:
            kenar = 24
            k = self.ayar.get("konum", "sag-alt")
            x = alan.x + kenar if k.startswith("sol") else alan.x + alan.width - w - kenar
            if k == "alt-orta" or k == "ust-orta":
                x = alan.x + (alan.width - w) // 2
            y = alan.y + kenar if k.startswith("ust") or k.endswith("ust") else alan.y + alan.height - h - kenar
        cx, cy = self.get_position()
        if (cx, cy) != (x, y):
            self.move(x, y)

    def _yapilandir(self, *a):
        return False

    # ---------------------------------------------------------------- içerik
    def icerik_guncelle(self):
        gizli = bool(self.ayar.get("gizli"))
        sure = float(self.ayar.get("sureSn", 12) or 0)
        bos = self.son is None and not self.ara
        eski = sure > 0 and self.son_zaman and (time.time() - self.son_zaman > sure) and not self.ara
        bildirim_var = self.bildirim and time.time() < self.bildirim_bitis
        if gizli or ((bos or eski) and not bildirim_var):
            self.hide()
            return
        satirlar = []
        rtl = False
        if self.son and not eski:
            cev = self.son.get("ceviriler") or {}
            for d in self.diller:
                c = cev.get(d) or {}
                metin = c.get("metin") or ""
                if not metin and c.get("anahtarlar"):
                    metin = "  ·  ".join("%s = %s" % (k.get("tr", ""), k.get(d, "")) for k in c["anahtarlar"] if k.get(d))
                if metin:
                    if len(self.diller) > 1:
                        metin = "%s  %s" % (metin, "‹%s›" % DIL_ADLARI.get(d, d)) if d not in RTL_DILLER else "‹%s›  %s" % (DIL_ADLARI.get(d, d), metin)
                    satirlar.append(metin)
                    rtl = rtl or d in RTL_DILLER
        self._yaz(self.lbl_ceviri, "\n".join(satirlar), rtl)
        tr = self.son.get("tr", "") if (self.son and not eski and self.ayar.get("turkceGoster", True)) else ""
        self._yaz(self.lbl_tr, ("🇹🇷 " + tr) if tr else "", False)
        self._yaz(self.lbl_ara, ("… " + self.ara) if (self.ara and self.ayar.get("turkceGoster", True)) else "", False)
        self._yaz(self.lbl_bilgi, self.bildirim if bildirim_var else "", False)
        if not self.get_visible():
            self.show_all()
            self.set_keep_above(True)
        self.resize(1, 1)  # yüksekliği içeriğe göre küçült
        self._konumla()

    def _yaz(self, etiket, metin, rtl):
        if metin:
            etiket.set_markup(esc(metin))
            etiket.set_xalign(1.0 if rtl else 0.0)
            etiket.set_justify(Gtk.Justification.RIGHT if rtl else Gtk.Justification.LEFT)
            etiket.show()
        else:
            etiket.set_text("")
            etiket.hide()

    # ----------------------------------------------------------- etkileşim
    def _tik(self, w, olay):
        if olay.type == Gdk.EventType._2BUTTON_PRESS and olay.button == 1:
            self.ayar_gonder({"turkceGoster": not self.ayar.get("turkceGoster", True)})
            return True
        if olay.button == 3:
            self._menu(olay)
            return True
        if olay.button == 1 and olay.type == Gdk.EventType.BUTTON_PRESS:
            self._basili = (olay.x_root, olay.y_root, olay.time)
            self._uzun_bas_iptal()
            olay_kopya = olay.copy()
            self._uzun_bas = GLib.timeout_add(700, self._uzun_basildi, olay_kopya)
            return True
        return False

    def _uzun_bas_iptal(self):
        if self._uzun_bas:
            GLib.source_remove(self._uzun_bas)
            self._uzun_bas = 0

    def _uzun_basildi(self, olay):
        self._uzun_bas = 0
        if self._basili:
            self._basili = None
            self._menu(olay)
        return False

    def _hareket(self, w, olay):
        if not self._basili:
            return False
        x0, y0, zaman = self._basili
        if abs(olay.x_root - x0) > 12 or abs(olay.y_root - y0) > 12:
            self._uzun_bas_iptal()
            self._basili = None
            self._suruklen = True
            self._son_konum = None
            self.begin_move_drag(1, int(x0), int(y0), olay.time)
            GLib.timeout_add(400, self._surukleme_bitti)
        return True

    def _birak(self, w, olay):
        self._uzun_bas_iptal()
        self._basili = None
        return False

    def _surukleme_bitti(self):
        # Taşıma sırasında pencere yöneticisi fareyi tutar; konum iki ölçümde
        # değişmediyse taşıma bitmiş sayılır.
        konum = self.get_position()
        if konum != self._son_konum:
            self._son_konum = konum
            return True
        self._suruklen = False
        hedef = self._hesapla_varsayilan()
        x, y = konum
        if hedef and (abs(hedef[0] - x) > 8 or abs(hedef[1] - y) > 8):
            self.elle_konum = (x, y)
        return False

    def _hesapla_varsayilan(self):
        onceki = self.elle_konum
        self.elle_konum = None
        alan = self._calisma_alani()
        w, h = self.get_size()
        k = self.ayar.get("konum", "sag-alt")
        x = alan.x + 24 if k.startswith("sol") else alan.x + alan.width - w - 24
        if k in ("alt-orta", "ust-orta"):
            x = alan.x + (alan.width - w) // 2
        y = alan.y + 24 if k.startswith("ust") or k.endswith("ust") else alan.y + alan.height - h - 24
        self.elle_konum = onceki
        return (x, y)

    def _menu(self, olay):
        m = Gtk.Menu()

        def alt_menu(baslik, anahtar, secenekler):
            oge = Gtk.MenuItem(label=baslik)
            alt = Gtk.Menu()
            for deger, ad in secenekler:
                o = Gtk.CheckMenuItem(label=ad)
                o.set_draw_as_radio(True)
                o.set_active(self.ayar.get(anahtar) == deger)
                o.connect("activate", lambda _o, d=deger: self.ayar_gonder({anahtar: d}))
                alt.append(o)
            oge.set_submenu(alt)
            m.append(oge)

        alt_menu("Konum", "konum", [("sag-alt", "Sağ alt"), ("sol-alt", "Sol alt"), ("sag-ust", "Sağ üst"),
                                    ("sol-ust", "Sol üst"), ("alt-orta", "Alt orta (film altyazısı)")])
        alt_menu("Renk", "renk", [("otomatik", "Otomatik (zemine göre)"), ("koyu", "Koyu"), ("acik", "Açık"),
                                  ("kontrast", "Yüksek kontrast (sarı-siyah)"), ("mavi", "Mavi"), ("yesil", "Yeşil"),
                                  ("seffaf", "Saydam (yalnız yazı)")])
        alt_menu("Genişlik", "genislik", [(25, "Dar (%25)"), (38, "Orta (%38)"), (50, "Geniş (%50)"), (80, "Çok geniş (%80)")])
        for etiket, fark in (("Yazıyı büyüt  A+", 4), ("Yazıyı küçült  A−", -4)):
            o = Gtk.MenuItem(label=etiket)
            o.connect("activate", lambda _o, f=fark: self.ayar_gonder({"yaziBoyutu": max(16, min(80, int(self.ayar.get("yaziBoyutu", 30)) + f))}))
            m.append(o)
        tr = Gtk.CheckMenuItem(label="Türkçe satırını göster")
        tr.set_active(bool(self.ayar.get("turkceGoster", True)))
        tr.connect("activate", lambda o: self.ayar_gonder({"turkceGoster": o.get_active()}))
        m.append(tr)
        sifirla = Gtk.MenuItem(label="Konumu sıfırla")
        sifirla.connect("activate", lambda _o: self._konum_sifirla())
        m.append(sifirla)
        m.append(Gtk.SeparatorMenuItem())
        gizle = Gtk.MenuItem(label="Gizle (telefondan tekrar açılır)")
        gizle.connect("activate", lambda _o: self.ayar_gonder({"gizli": True}))
        m.append(gizle)
        kapat = Gtk.MenuItem(label="Altyazı penceresini kapat")
        kapat.connect("activate", lambda _o: Gtk.main_quit())
        m.append(kapat)
        m.show_all()
        m.popup_at_pointer(olay)

    def _konum_sifirla(self):
        self.elle_konum = None
        self._konumla()

    def ayar_gonder(self, degisen):
        if "konum" in degisen:
            self.elle_konum = None
        self.ayar.update(degisen)
        self._stil_uygula()
        self.icerik_guncelle()

        def gonder():
            try:
                istek = urllib.request.Request(self.sunucu + "/api/overlay", data=json.dumps(self.ayar).encode("utf-8"),
                                               headers={"Content-Type": "application/json"}, method="POST")
                self.acici.open(istek, timeout=5).read()
            except Exception as h:
                sys.stderr.write("ayar gönderilemedi: %s\n" % h)
        threading.Thread(target=gonder, daemon=True).start()

    # ------------------------------------------------------- zamanlayıcılar
    def _saniyelik(self):
        self.icerik_guncelle()
        return True

    def _renk_olc(self):
        """Pencerenin hemen çevresindeki ekran parlaklığını ölçüp şema seçer."""
        if self.ayar.get("renk") not in ("otomatik", "seffaf") or not self.get_visible():
            return True
        try:
            kok = Gdk.get_default_root_window()
            x, y = self.get_position()
            w, h = self.get_size()
            ekran_w, ekran_h = kok.get_width(), kok.get_height()
            bantlar = []
            if self.ayar.get("renk") == "seffaf":
                bantlar.append((x, y, w, h))  # saydam modda yazının arkasındaki zemin
            else:
                if y - 14 >= 0:
                    bantlar.append((x, y - 14, w, 10))
                if y + h + 14 <= ekran_h:
                    bantlar.append((x, y + h + 4, w, 10))
                if x - 14 >= 0:
                    bantlar.append((x - 14, y, 10, h))
                if x + w + 14 <= ekran_w:
                    bantlar.append((x + w + 4, y, 10, h))
            toplam, adet = 0.0, 0
            for (bx, by, bw, bh) in bantlar:
                bw, bh = max(1, min(bw, ekran_w - bx)), max(1, min(bh, ekran_h - by))
                pb = Gdk.pixbuf_get_from_window(kok, bx, by, bw, bh)
                if pb is None:
                    continue
                piksel = pb.get_pixels()
                adim, n = pb.get_rowstride(), pb.get_n_channels()
                for yy in range(0, pb.get_height(), 3):
                    for xx in range(0, pb.get_width(), 6):
                        i = yy * adim + xx * n
                        r, g, b = piksel[i], piksel[i + 1], piksel[i + 2]
                        toplam += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
                        adet += 1
            if adet:
                parlaklik = toplam / adet
                yeni = "koyu" if parlaklik > 0.5 else "acik"
                if self.ayar.get("renk") == "seffaf":
                    yeni = "acik" if parlaklik > 0.5 else "koyu"
                if yeni != self.otomatik_sema:
                    self.otomatik_sema = yeni
                    self._stil_uygula()
        except Exception as h:  # Wayland vb. ekranda ölçüm yapılamaz: koyu şema kalır
            sys.stderr.write("renk ölçülemedi: %s\n" % h)
        return True

    # ------------------------------------------------------------- ağ
    def _getir(self, yol):
        with self.acici.open(self.sunucu + yol, timeout=8) as r:
            return json.loads(r.read().decode("utf-8"))

    def _ilk_yukle(self):
        for _ in range(30):
            try:
                ayar = self._getir("/api/overlay")
                g = self._getir("/api/canli/gecmis")
                GLib.idle_add(self._ayar_geldi, ayar)
                d = (g.get("durum") or {}).get("tahtaDilleri")
                if d:
                    self.diller = d
                return
            except Exception:
                time.sleep(1)

    def _ayar_geldi(self, ayar):
        konum_degisti = ayar.get("konum") != self.ayar.get("konum")
        self.ayar.update(ayar or {})
        if konum_degisti:
            self.elle_konum = None
        self._stil_uygula()
        self.icerik_guncelle()
        return False

    def _olay(self, o):
        tur, veri = o.get("tur"), o.get("veri") or {}
        if tur == "parca":
            self.son, self.ara, self.son_zaman = veri, "", time.time()
        elif tur == "ara":
            self.ara, self.son_zaman = veri.get("tr", ""), time.time()
        elif tur == "temizle":
            self.son, self.ara = None, ""
        elif tur == "durum":
            if veri.get("tahtaDilleri") is not None:
                self.diller = veri.get("tahtaDilleri") or ["ar"]
        elif tur == "overlay":
            return self._ayar_geldi(veri)
        elif tur == "anlamadim":
            self.bildirim = "🙋 %s tekrar istiyor" % (veri.get("ad") or "Bir öğrenci")
            self.bildirim_bitis = time.time() + 6
        self.icerik_guncelle()
        return False

    def _dinle(self):
        while True:
            try:
                istek = urllib.request.Request(self.sunucu + "/api/canli/akis?rol=tahta", headers={"Accept": "text/event-stream"})
                with self.acici.open(istek, timeout=60) as yanit:
                    self.bagli = True
                    veri = []
                    for ham in yanit:
                        satir = ham.decode("utf-8", "replace").rstrip("\r\n")
                        if satir.startswith("data:"):
                            veri.append(satir[5:].lstrip())
                        elif satir == "" and veri:
                            try:
                                o = json.loads("\n".join(veri))
                                GLib.idle_add(self._olay, o)
                            except ValueError:
                                pass
                            veri = []
            except Exception:
                self.bagli = False
                time.sleep(2)


def main():
    p = argparse.ArgumentParser(description="Akıllı Sınıf tahta altyazı katmanı")
    p.add_argument("--sunucu", default="http://127.0.0.1:8765")
    p.add_argument("--deneme", help="sunucu olmadan örnek metin göster (test için)")
    a = p.parse_args()
    k = Katman(a.sunucu)
    if a.deneme:
        k.diller = ["ar"]
        k.son = {"tr": "Bugün kesirler konusunu öğreneceğiz.", "ceviriler": {"ar": {"metin": a.deneme}}}
        k.son_zaman = time.time() + 3600
        k.icerik_guncelle()
    Gtk.main()


if __name__ == "__main__":
    main()
