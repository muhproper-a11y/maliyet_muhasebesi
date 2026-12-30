# -*- coding: utf-8 -*-
"""kaynak/ altındaki ortak CSS/JS ve uygulama modüllerini tek dosyalık HTML'e derler."""
import pathlib

SRC = pathlib.Path(__file__).resolve().parent
OUT = SRC.parent

FAVICON_SVG = (
    "data:image/svg+xml,"
    "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E"
    "%3Crect width='32' height='32' rx='7' fill='%231D4ED8'/%3E"
    "%3Ctext x='16' y='22' text-anchor='middle' font-family='Arial,sans-serif' "
    "font-size='16' font-weight='700' fill='%23FFFFFF'%3E%E2%82%BA%3C/text%3E"
    "%3C/svg%3E"
)

def build_html(title, subtitle, calc_label, hl_pink, tabs, tab1_label, tab2_label, live_note, css, core_js, app_js, ref_pane_html=None):
    tabs_html = "\n        ".join(
        f'<button type="button" class="app-tab{" active" if i == 0 else ""}" '
        f'id="appTab{i+1}" role="tab" aria-selected="{"true" if i == 0 else "false"}" '
        f'data-action="switch-app" data-app="{app_id}">{label}</button>'
        for i, (app_id, label) in enumerate(tabs)
    )
    if ref_pane_html is None:
        ref_pane_html = """<div class="table-wrap">
          <table class="acc-table" id="refTable"></table>
        </div>
        <div class="rule-note" id="ruleNote"></div>"""

    return f"""<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
<title>{title}</title>
<link rel="icon" type="image/svg+xml" href="{FAVICON_SVG}">
<style>
{css}
</style>
</head>
<body>

<div id="toast" class="toast" role="status" aria-live="polite"></div>

<!-- STICKY TOP BAR -->
<header class="top-bar" id="topBar">
  <div class="top-bar-inner">
    <div class="brand-wrap">
      <span class="brand-title">{title}</span>
      <span class="brand-sub">{subtitle}</span>
    </div>

    <div class="toolbar">
      <div class="tool-group" aria-label="Hücre işaretleme aracı">
        <button type="button" id="btnHlToggle" class="t-btn ghost" data-action="hl-toggle">İşaretle</button>
        <button type="button" class="swatch active" data-action="hl-color" data-hl="hl-yellow" style="background:#FEF08A;" title="Sarı" aria-label="Sarı işaretleme"></button>
        <button type="button" class="swatch" data-action="hl-color" data-hl="hl-pink" style="background:{hl_pink};" title="Pembe" aria-label="Pembe işaretleme"></button>
        <button type="button" class="swatch" data-action="hl-color" data-hl="hl-green" style="background:#BBF7D0;" title="Yeşil" aria-label="Yeşil işaretleme"></button>
        <button type="button" id="btnHlClear" class="t-btn ghost" data-action="hl-clear" title="Tüm işaretleri temizle" aria-label="Tüm işaretleri temizle">✕</button>
      </div>

      <button type="button" id="btnCalcToggle" class="t-btn active" data-action="calc-toggle" title="Satır-içi hesaplama butonlarını göster/gizle">{calc_label}</button>

      <div class="tool-group">
        <button type="button" id="btnFontDec" class="t-btn ghost" data-action="font-dec" title="Yazıyı küçült" aria-label="Yazıyı küçült">A-</button>
        <button type="button" id="btnFontInc" class="t-btn ghost" data-action="font-inc" title="Yazıyı büyüt" aria-label="Yazıyı büyüt">A+</button>
      </div>

      <span id="scorePill" class="score-pill" aria-live="polite"></span>
      <button type="button" id="btnCheckAll" class="t-btn primary" data-action="check-all">Kontrol Et</button>
      <button type="button" id="btnReport" class="t-btn" data-action="open-report">PDF Rapor</button>
      <button type="button" id="btnResetAll" class="t-btn" data-action="reset-all">Sıfırla</button>
    </div>
  </div>

  <!-- UYGULAMA SEÇİCİ, RASTGELE SORU & ÖĞRENCİ BİLGİSİ -->
  <div class="app-switcher-bar">
    <div class="app-switcher-inner">
      <div class="app-tabs" role="tablist" aria-label="Örnek uygulamalar">
        {tabs_html}
      </div>
      <div class="question-strip">
        <span id="questionBadge" class="q-badge">Varsayılan Soru</span>
        <button type="button" id="btnNewQuestion" class="t-btn" data-action="new-question" title="Tam sayı sonuçlu yeni rastgele soru üret">Yeni Soru</button>
        <button type="button" id="btnRestorePreset" class="t-btn ghost" data-action="restore-preset" style="display:none;">Varsayılan</button>
      </div>
      <div class="student-strip">
        <input type="text" id="studentName" class="student-input" placeholder="Adı Soyadı (Rapor için)" aria-label="Öğrenci adı soyadı">
        <input type="text" id="studentClass" class="student-input small" placeholder="Sınıf / No" aria-label="Sınıf veya numara">
      </div>
    </div>
  </div>
</header>

<!-- YAPIŞKAN 2 SEKMELİ VERİ ÇEKMECESİ -->
<div class="drawer-sticky" id="drawerSticky">
  <div class="drawer-card" id="drawerCard">
    <div class="drawer-bar">
      <div class="drawer-tabs" role="tablist" aria-label="Referans veri sekmeleri">
        <button type="button" id="tabBtn1" class="tab-btn active" role="tab" aria-selected="true" data-action="switch-tab" data-tab="1">{tab1_label}</button>
        <button type="button" id="tabBtn2" class="tab-btn" role="tab" aria-selected="false" data-action="switch-tab" data-tab="2">{tab2_label}</button>
      </div>
      <button type="button" id="btnDrawerToggle" class="t-btn" data-action="drawer-toggle" aria-expanded="true">Verileri Gizle</button>
    </div>

    <div class="drawer-body">
      <div id="tabPane1" class="tab-pane active">
        {ref_pane_html}
      </div>

      <div id="tabPane2" class="tab-pane">
        <div class="table-wrap">
          <table class="acc-table" id="liveSummaryTable"></table>
        </div>
        <div class="rule-note">
          <span>{live_note}</span>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ANA ÇALIŞMA KÂĞIDI -->
<main class="main-wrap" id="worksheetMain"></main>

<!-- ÖĞRENCİ ÇÖZÜM RAPORU MODAL -->
<div class="modal-backdrop" id="reportModal" role="dialog" aria-modal="true" aria-labelledby="reportModalTitle">
  <div class="modal-box">
    <div class="modal-head">
      <h3 class="modal-title" id="reportModalTitle">Öğrenci Çözüm Raporu</h3>
      <button type="button" class="t-btn" data-action="close-report">Kapat ✕</button>
    </div>
    <div class="modal-body" id="reportContent"></div>
    <div class="modal-foot">
      <button type="button" class="t-btn" data-action="close-report">Kapat</button>
      <button type="button" class="t-btn" data-action="print-landscape">Yazdır / PDF (Yatay A4)</button>
      <button type="button" class="t-btn primary" data-action="print-portrait">Yazdır / PDF (Dikey A4)</button>
    </div>
  </div>
</div>

<script>
{core_js}
</script>
<script>
{app_js}
</script>
</body>
</html>
"""

def main():
    css = (SRC / "core.css").read_text(encoding="utf-8")
    core_js = (SRC / "core.js").read_text(encoding="utf-8")
    app1_js = (SRC / "app_1_dagitim.js").read_text(encoding="utf-8")
    app2_js = (SRC / "app_2_dagitim.js").read_text(encoding="utf-8")
    app3_js = (SRC / "app_3_dagitim.js").read_text(encoding="utf-8")

    html1 = build_html(
        title="Giderlerin 1. Dağıtımı — Örnek Uygulama Seti",
        subtitle="Kolay, Orta, Zor · Ortak & Doğrudan Giderlerin Dağıtımı · İnteraktif Çalışma Kâğıdı",
        calc_label="÷ × +",
        hl_pink="#FBCFE8",
        tabs=[
            ("kolay", "1. Marmara Tekstil (Kolay)"),
            ("orta", "2. Metal İşleme (Orta)"),
            ("zor", "3. Yıldız Tekstil (Zor)")
        ],
        tab1_label="1. Verilenler (Giderler ve Ölçüler)",
        tab2_label="2. Tablo Verileri (Canlı Özet)",
        live_note="1. Adım dağıtım oranları ve 2. Adım gider yeri toplamları yazdıkça bu özette anlık olarak güncellenir.",
        css=css,
        core_js=core_js,
        app_js=app1_js,
        ref_pane_html='<div id="refContainer"></div>\n        <div class="rule-note" id="ruleNote"></div>'
    )

    html2 = build_html(
        title="Giderlerin 2. Dağıtımı — Örnek Uygulamalar",
        subtitle="Basit Dağıtım Yöntemi · İnteraktif Çalışma Kâğıdı",
        calc_label="÷ × +",
        hl_pink="#FBCFE8",
        tabs=[
            ("tekstil", "1. Marmara Tekstil (Temel)"),
            ("gida", "2. Ege Gıda (YGY Anahtarlı)")
        ],
        tab1_label="1. Verilenler (1. Dağıtım ve Ölçüler)",
        tab2_label="2. Tablo Verileri (Önceki Çözümlerim)",
        live_note="1. Adım ve 2. Adım'da hesapladığınız paylar bu özet tabloda anlık olarak güncellenir.",
        css=css,
        core_js=core_js,
        app_js=app2_js
    )

    html3 = build_html(
        title="Giderlerin 3. Dağıtımı — Örnek Uygulamalar",
        subtitle="GÜG Dağıtımı, Toplam & Birim Üretim Maliyeti · İnteraktif Çalışma Kâğıdı",
        calc_label="÷ × + %",
        hl_pink="#FECDD3",
        tabs=[
            ("mobilya", "1. Kuzey Mobilya (DİG)"),
            ("konfeksiyon", "2. Anadolu Konfeksiyon (DİMMG)"),
            ("tekstil", "3. Marmara Tekstil (EÜGY Bazlı)")
        ],
        tab1_label="1. Verilenler (EÜGY Tablosu)",
        tab2_label="2. Tablo & Çözüm Verileri (DİMMG, DİG, GÜG)",
        live_note="DİMMG, DİG ve Üretim Miktarı verilenlerden alınır; 1. Adım GÜG payları ve 2. Adım Toplam Üretim Maliyetleri yazdıkça anlık güncellenir.",
        css=css,
        core_js=core_js,
        app_js=app3_js
    )

    out1 = OUT / "maliyet_1_dagitim.html"
    out2 = OUT / "maliyet_2_dagitim.html"
    out3 = OUT / "maliyet_3_dagitim.html"
    out1.write_text(html1, encoding="utf-8")
    out2.write_text(html2, encoding="utf-8")
    out3.write_text(html3, encoding="utf-8")
    print(f"Derlendi: {out1.name} ({out1.stat().st_size} bayt)")
    print(f"Derlendi: {out2.name} ({out2.stat().st_size} bayt)")
    print(f"Derlendi: {out3.name} ({out3.stat().st_size} bayt)")

if __name__ == "__main__":
    main()
