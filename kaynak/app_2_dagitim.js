/* ============================================================================
   Giderlerin 2. Dağıtımı — Basit Dağıtım Yöntemi Uygulama Modülü (v2)
   ============================================================================ */
(function(global) {
  'use strict';

  const { escapeHtml, formatAcc, parseAcc, createEngine } = global.MaliyetCore;

  /* ===== VARSAYILAN HAM VERİLER (Cevap anahtarı buradan otomatik hesaplanır) ===== */
  const PRESETS = {
    tekstil: {
      id: 'tekstil',
      name: 'Marmara Tekstil İşletmesi',
      sector: 'Tekstil Sektörü — Temel Uygulama',
      hasYgyKeys: false,
      continuityFrom: 'maliyet_1_dagitim.html#kolay',
      continuityTo: 'maliyet_3_dagitim.html#tekstil',
      eugy: [
        { code: '10.01', name: 'Kesim', d1: 60000, k1: 50, k2: 20 },
        { code: '10.02', name: 'Dikim', d1: 50000, k1: 30, k2: 20 },
        { code: '10.03', name: 'Ütü-Paket', d1: 40000, k1: 20, k2: 10 }
      ],
      ygy: [
        { code: '20.01', name: 'Bakım-Onarım', d1: 30000, k1: null, k2: null, keyLabel: 'Makine Saati', keyUnit: 'Saat', rateUnit: 'TL / Saat' },
        { code: '20.02', name: 'Yemekhane', d1: 20000, k1: null, k2: null, keyLabel: 'Personel Sayısı', keyUnit: 'Kişi', rateUnit: 'TL / Kişi' }
      ]
    },
    gida: {
      id: 'gida',
      name: 'Ege Gıda Üretim İşletmesi',
      sector: 'Gıda Sektörü — İleri Uygulama (YGY Anahtarlı)',
      hasYgyKeys: true,
      eugy: [
        { code: '10.01', name: 'Hamur Hazırlama', d1: 90000, k1: 3000, k2: 15 },
        { code: '10.02', name: 'Pişirme', d1: 110000, k1: 5000, k2: 25 },
        { code: '10.03', name: 'Paketleme', d1: 70000, k1: 2000, k2: 20 }
      ],
      ygy: [
        { code: '20.01', name: 'Enerji Santrali', d1: 50000, k1: 1000, k2: 8, keyLabel: 'Elektrik Tüketimi', keyUnit: 'kWh', rateUnit: 'TL / kWh' },
        { code: '20.02', name: 'Yemekhane', d1: 36000, k1: 1000, k2: 12, keyLabel: 'Personel Sayısı', keyUnit: 'Kişi', rateUnit: 'TL / Kişi' }
      ]
    }
  };

  /* ===== HAM VERİDEN CEVAP ANAHTARI HESAPLAMA (B1) ===== */
  function computeApp2(raw) {
    const eugy = raw.eugy;
    const ygy = raw.ygy;
    const [y0, y1] = ygy;

    const eugyD1 = eugy.reduce((a, e) => a + e.d1, 0);
    const totalD1 = eugyD1 + y0.d1 + y1.d1;

    const eugyK1 = eugy.reduce((a, e) => a + e.k1, 0);
    const eugyK2 = eugy.reduce((a, e) => a + e.k2, 0);

    const refK1 = eugyK1 + ygy.reduce((a, y) => a + (y.k1 || 0), 0);
    const refK2 = eugyK2 + ygy.reduce((a, y) => a + (y.k2 || 0), 0);

    const s1Rate = y0.d1 / eugyK1;
    const s1Pays = eugy.map(e => (y0.d1 * e.k1) / eugyK1);

    const s2Rate = y1.d1 / eugyK2;
    const s2Pays = eugy.map(e => (y1.d1 * e.k2) / eugyK2);

    const d2Tot = eugy.map((_, i) => s1Pays[i] + s2Pays[i]);
    const gTot = eugy.map((e, i) => e.d1 + d2Tot[i]);

    const s1PaySum = s1Pays.reduce((a, b) => a + b, 0);
    const s2PaySum = s2Pays.reduce((a, b) => a + b, 0);
    const d2Check = d2Tot.reduce((a, b) => a + b, 0) - y0.d1 - y1.d1;
    const gTotSum = gTot.reduce((a, b) => a + b, 0);

    console.assert(Math.abs(s1PaySum - y0.d1) < 1e-6, '2. Dağıtım 1. adım pay toplamı hatalı');
    console.assert(Math.abs(s2PaySum - y1.d1) < 1e-6, '2. Dağıtım 2. adım pay toplamı hatalı');
    console.assert(Math.abs(d2Check) < 1e-6, '2. Dağıtım toplamı 0 olmalı');
    console.assert(Math.abs(gTotSum - totalD1) < 1e-6, 'Genel toplam korunmadı');

    return {
      id: raw.id,
      name: raw.name,
      sector: raw.sector,
      hasYgyKeys: Boolean(raw.hasYgyKeys),
      continuityFrom: raw.continuityFrom || null,
      continuityTo: raw.continuityTo || null,
      eugy,
      ygy,
      refTotals: { d1: totalD1, k1: refK1, k2: refK2 },
      step1: { num: y0.d1, den: eugyK1, rate: s1Rate, pays: s1Pays },
      step2: { num: y1.d1, den: eugyK2, rate: s2Rate, pays: s2Pays },
      d2Tot,
      gTot,
      ruleText: `${escapeHtml(y0.name)} → <em>${escapeHtml(y0.keyLabel)} (${escapeHtml(y0.keyUnit)})</em>, ${escapeHtml(y1.name)} → <em>${escapeHtml(y1.keyLabel)} (${escapeHtml(y1.keyUnit)})</em> ölçüsüne göre dağıtılır.`
    };
  }

  // Açılışta tüm preset'leri kendi kendine doğrula
  Object.keys(PRESETS).forEach(k => computeApp2(PRESETS[k]));

  /* ===== RASTGELE SORU ÜRETİCİ (A6 — Tam Sayı Sonuçlu) ===== */
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function generateRandom2(baseId, baseRaw) {
    const k1Sets = baseId === 'gida'
      ? [[2000, 5000, 3000], [3000, 4000, 3000], [2500, 4500, 3000], [4000, 6000, 2000]]
      : [[40, 35, 25], [50, 30, 20], [45, 35, 20], [60, 25, 15], [30, 40, 30]];
    const k2Sets = baseId === 'gida'
      ? [[20, 25, 15], [15, 30, 15], [10, 30, 20], [20, 20, 10], [25, 25, 10]]
      : [[20, 20, 10], [15, 25, 10], [10, 25, 15], [20, 15, 15], [16, 24, 10]];

    const k1s = pick(k1Sets);
    const k2s = pick(k2Sets);
    const den1 = k1s.reduce((a, b) => a + b, 0);
    const den2 = k2s.reduce((a, b) => a + b, 0);

    const rate1 = baseId === 'gida' ? randInt(4, 12) : pick([200, 250, 300, 350, 400, 450, 500]);
    const rate2 = baseId === 'gida' ? pick([400, 500, 600, 700, 800]) : pick([300, 350, 400, 450, 500, 600]);

    const y0d1 = den1 * rate1;
    const y1d1 = den2 * rate2;

    baseRaw.eugy.forEach((e, i) => {
      e.d1 = randInt(4, 14) * 10000;
      e.k1 = k1s[i];
      e.k2 = k2s[i];
    });

    baseRaw.ygy[0].d1 = y0d1;
    baseRaw.ygy[1].d1 = y1d1;

    if (baseRaw.hasYgyKeys) {
      baseRaw.ygy[0].k1 = pick([500, 1000, 1500]);
      baseRaw.ygy[1].k1 = pick([500, 1000, 1500]);
      baseRaw.ygy[0].k2 = pick([5, 8, 10]);
      baseRaw.ygy[1].k2 = pick([6, 10, 12]);
    } else {
      baseRaw.ygy[0].k1 = null;
      baseRaw.ygy[1].k1 = null;
      baseRaw.ygy[0].k2 = null;
      baseRaw.ygy[1].k2 = null;
    }

    baseRaw.continuityFrom = null;
    baseRaw.continuityTo = null;
    return baseRaw;
  }

  /* ===== REFERANS TABLOSU (TAB 1) ===== */
  function renderRefTable(app) {
    const [y0, y1] = app.ygy;
    document.getElementById('refTable').innerHTML = `
      <thead>
        <tr>
          <th class="left">Gider yerleri</th>
          <th>1. dağıtım toplamı (TL)</th>
          <th data-col="k1">${escapeHtml(y0.keyLabel)} (${escapeHtml(y0.keyUnit)})</th>
          <th data-col="k2">${escapeHtml(y1.keyLabel)} (${escapeHtml(y1.keyUnit)})</th>
        </tr>
      </thead>
      <tbody>
        ${app.eugy.map(e => `
          <tr>
            <td class="left">${escapeHtml(e.code)} ${escapeHtml(e.name)} (EÜGY)</td>
            <td class="num-cell">${formatAcc(e.d1)}</td>
            <td class="num-cell" data-col="k1">${formatAcc(e.k1)}</td>
            <td class="num-cell" data-col="k2">${formatAcc(e.k2)}</td>
          </tr>
        `).join('')}
        <tr>
          <td class="left">${escapeHtml(y0.code)} ${escapeHtml(y0.name)} (YGY)</td>
          <td class="num-cell" id="refY0">${formatAcc(y0.d1)}</td>
          <td class="${y0.k1 === null ? 'center' : 'num-cell'}" data-col="k1_ygy">${y0.k1 === null ? '—' : formatAcc(y0.k1)}</td>
          <td class="${y0.k2 === null ? 'center' : 'num-cell'}" data-col="k2_ygy">${y0.k2 === null ? '—' : formatAcc(y0.k2)}</td>
        </tr>
        <tr>
          <td class="left">${escapeHtml(y1.code)} ${escapeHtml(y1.name)} (YGY)</td>
          <td class="num-cell" id="refY1">${formatAcc(y1.d1)}</td>
          <td class="${y1.k1 === null ? 'center' : 'num-cell'}" data-col="k1_ygy">${y1.k1 === null ? '—' : formatAcc(y1.k1)}</td>
          <td class="${y1.k2 === null ? 'center' : 'num-cell'}" data-col="k2_ygy">${y1.k2 === null ? '—' : formatAcc(y1.k2)}</td>
        </tr>
        <tr class="total-row">
          <td class="left">Toplam</td>
          <td class="num-cell">${formatAcc(app.refTotals.d1)}</td>
          <td class="num-cell" data-col="k1_tot">${formatAcc(app.refTotals.k1)}</td>
          <td class="num-cell" data-col="k2_tot">${formatAcc(app.refTotals.k2)}</td>
        </tr>
      </tbody>
    `;

    const backLink = (app.continuityFrom && !document.getElementById('questionBadge')?.classList.contains('random'))
      ? `<a href="${escapeHtml(app.continuityFrom)}" class="info-chip" style="text-decoration:none;">← 1. Dağıtım Kaynağını Gör</a>`
      : '';
    document.getElementById('ruleNote').innerHTML = `
      <strong>Dağıtım Kuralı:</strong> <span>${app.ruleText}</span>
      ${backLink}
      ${app.hasYgyKeys ? `<span class="pedagogy-badge">Dikkat: Basit Dağıtım Yönteminde yardımcı gider yerlerinin kendi arasındaki hizmetleri dikkate alınmaz; yalnızca EÜGY ölçüleri kullanılır.</span>` : ''}
    `;
  }

  /* ===== CANLI ÖZET TABLOSU (TAB 2) ===== */
  function renderLiveSummary(app) {
    const [e0, e1, e2] = app.eugy;
    const [y0, y1] = app.ygy;
    document.getElementById('liveSummaryTable').innerHTML = `
      <thead>
        <tr>
          <th class="left">Gider / Dağıtım satırı</th>
          <th>Toplam (TL)</th>
          <th>${escapeHtml(e0.code)} ${escapeHtml(e0.name)}</th>
          <th>${escapeHtml(e1.code)} ${escapeHtml(e1.name)}</th>
          <th>${escapeHtml(e2.code)} ${escapeHtml(e2.name)}</th>
          <th>${escapeHtml(y0.code)} ${escapeHtml(y0.name)}</th>
          <th>${escapeHtml(y1.code)} ${escapeHtml(y1.name)}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="left">1. Dağıtım Toplamı</td>
          <td class="num-cell">${formatAcc(app.refTotals.d1)}</td>
          <td class="num-cell">${formatAcc(e0.d1)}</td>
          <td class="num-cell">${formatAcc(e1.d1)}</td>
          <td class="num-cell">${formatAcc(e2.d1)}</td>
          <td class="num-cell">${formatAcc(y0.d1)}</td>
          <td class="num-cell">${formatAcc(y1.d1)}</td>
        </tr>
        <tr>
          <td class="left">1. Adım — ${escapeHtml(y0.name)} Payları</td>
          <td class="center">—</td>
          <td class="num-cell" id="sync_s1_0" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" id="sync_s1_1" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" id="sync_s1_2" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" style="color:var(--err-text); font-weight:600;">${formatAcc(-y0.d1)}</td>
          <td class="center">—</td>
        </tr>
        <tr>
          <td class="left">2. Adım — ${escapeHtml(y1.name)} Payları</td>
          <td class="center">—</td>
          <td class="num-cell" id="sync_s2_0" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" id="sync_s2_1" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" id="sync_s2_2" style="color:var(--accent); font-weight:600;">—</td>
          <td class="center">—</td>
          <td class="num-cell" style="color:var(--err-text); font-weight:600;">${formatAcc(-y1.d1)}</td>
        </tr>
      </tbody>
    `;
  }

  /* ===== ÇALIŞMA KÂĞIDI RENDER ===== */
  function negCellHtml(id, expected, label, placeholder, extraClass) {
    return `
      <div class="cell-box">
        <button type="button" class="sign-btn" data-action="negate" data-target="${id}" title="İşareti değiştir (+/−)">±</button>
        <input type="text" inputmode="decimal" class="ans-input neg-cell ${extraClass || ''}" id="${id}" data-expected="${expected}" data-label="${escapeHtml(label)}" placeholder="${escapeHtml(placeholder)}">
      </div>
    `;
  }

  function renderWorksheet(app, state) {
    const [e0, e1, e2] = app.eugy;
    const [y0, y1] = app.ygy;
    const s1 = app.step1;
    const s2 = app.step2;
    const d2Tot = app.d2Tot;
    const gTot = app.gTot;

    const showContinuity = app.continuityTo && !state.customRaw;

    document.getElementById('worksheetMain').innerHTML = `
      <!-- 1. ADIM -->
      <section class="card" data-sec="s1">
        <div class="card-head">
          <div>
            <h2 class="q-heading">1. Adım: ${escapeHtml(y0.name)} Gider Yerinin Dağıtılması</h2>
            <p class="q-desc">${escapeHtml(app.name)} · Ölçü: ${escapeHtml(y0.keyLabel)} (${escapeHtml(y0.keyUnit)}). Önce dağıtım oranını, ardından esas üretim gider yerlerine düşen payları hesaplayınız.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s1"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s1" data-action="hint" data-sec="s1">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s1" data-action="toggle-solution" data-sec="s1">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s1" hidden></div>

        <div class="formula-bar">
          <strong>Dağıtım Oranı =</strong>
          <input type="text" inputmode="decimal" class="ans-input" id="s1_num" data-expected="${s1.num}" data-label="1. Adım Dağıtılacak Gider" placeholder="Gider">
          <span>÷</span>
          <input type="text" inputmode="decimal" class="ans-input" id="s1_den" data-expected="${s1.den}" data-label="1. Adım EÜGY Ölçü Toplamı" placeholder="EÜGY Ölçü">
          <button type="button" class="op-btn" data-action="divide" data-a="s1_num" data-b="s1_den" data-res="s1_rate" data-rate="1" title="Böl ve hesapla">= ÷</button>
          <input type="text" inputmode="decimal" class="ans-input" id="s1_rate" data-expected="${s1.rate}" data-rate="1" data-label="1. Adım Dağıtım Oranı" placeholder="Oran">
          <span>${escapeHtml(y0.rateUnit)}</span>
        </div>

        <div class="table-wrap">
          <table class="acc-table">
            <thead>
              <tr>
                <th class="left">Esas üretim gider yerleri</th>
                <th>Dağıtım anahtarı (${escapeHtml(y0.keyUnit)})</th>
                <th>Dağıtım oranı</th>
                <th>Düşen ${escapeHtml(y0.name)} payı (TL)</th>
              </tr>
            </thead>
            <tbody>
              ${app.eugy.map((e, i) => `
                <tr>
                  <td class="left">${escapeHtml(e.code)} ${escapeHtml(e.name)} (EÜGY)</td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s1_k_${i}" data-expected="${e.k1}" data-label="1. Adım ${escapeHtml(e.name)} Anahtarı"></td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s1_r_${i}" data-expected="${s1.rate}" data-rate="1" data-label="1. Adım ${escapeHtml(e.name)} Oranı"></td>
                  <td>
                    <div class="cell-box">
                      <button type="button" class="op-btn" data-action="multiply" data-a="s1_k_${i}" data-b="s1_r_${i}" data-res="s1_p_${i}" title="Anahtar × Oran">×</button>
                      <input type="text" inputmode="decimal" class="ans-input sync-s1" data-sync="1" id="s1_p_${i}" data-expected="${s1.pays[i]}" data-label="1. Adım ${escapeHtml(e.name)} Payı">
                    </div>
                  </td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td class="left">Toplam</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s1_k_0,s1_k_1,s1_k_2" data-res="s1_tot_k" title="Anahtarları topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="s1_tot_k" data-expected="${s1.den}" data-label="1. Adım Anahtar Toplamı">
                  </div>
                </td>
                <td class="center">—</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s1_p_0,s1_p_1,s1_p_2" data-res="s1_tot_p" title="Payları topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="s1_tot_p" data-expected="${s1.num}" data-label="1. Adım Pay Toplamı">
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="diag-box" id="diagBox_s1" hidden></div>
      </section>

      <!-- 2. ADIM -->
      <section class="card" data-sec="s2">
        <div class="card-head">
          <div>
            <h2 class="q-heading">2. Adım: ${escapeHtml(y1.name)} Gider Yerinin Dağıtılması</h2>
            <p class="q-desc">${escapeHtml(app.name)} · Ölçü: ${escapeHtml(y1.keyLabel)} (${escapeHtml(y1.keyUnit)}). Dağıtım oranını ve esas üretim gider yerlerine düşen payları hesaplayınız.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s2"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s2" data-action="hint" data-sec="s2">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s2" data-action="toggle-solution" data-sec="s2">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s2" hidden></div>

        <div class="formula-bar">
          <strong>Dağıtım Oranı =</strong>
          <input type="text" inputmode="decimal" class="ans-input" id="s2_num" data-expected="${s2.num}" data-label="2. Adım Dağıtılacak Gider" placeholder="Gider">
          <span>÷</span>
          <input type="text" inputmode="decimal" class="ans-input" id="s2_den" data-expected="${s2.den}" data-label="2. Adım EÜGY Ölçü Toplamı" placeholder="EÜGY Ölçü">
          <button type="button" class="op-btn" data-action="divide" data-a="s2_num" data-b="s2_den" data-res="s2_rate" data-rate="1" title="Böl ve hesapla">= ÷</button>
          <input type="text" inputmode="decimal" class="ans-input" id="s2_rate" data-expected="${s2.rate}" data-rate="1" data-label="2. Adım Dağıtım Oranı" placeholder="Oran">
          <span>${escapeHtml(y1.rateUnit)}</span>
        </div>

        <div class="table-wrap">
          <table class="acc-table">
            <thead>
              <tr>
                <th class="left">Esas üretim gider yerleri</th>
                <th>Dağıtım anahtarı (${escapeHtml(y1.keyUnit)})</th>
                <th>Dağıtım oranı</th>
                <th>Düşen ${escapeHtml(y1.name)} payı (TL)</th>
              </tr>
            </thead>
            <tbody>
              ${app.eugy.map((e, i) => `
                <tr>
                  <td class="left">${escapeHtml(e.code)} ${escapeHtml(e.name)} (EÜGY)</td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s2_k_${i}" data-expected="${e.k2}" data-label="2. Adım ${escapeHtml(e.name)} Anahtarı"></td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s2_r_${i}" data-expected="${s2.rate}" data-rate="1" data-label="2. Adım ${escapeHtml(e.name)} Oranı"></td>
                  <td>
                    <div class="cell-box">
                      <button type="button" class="op-btn" data-action="multiply" data-a="s2_k_${i}" data-b="s2_r_${i}" data-res="s2_p_${i}" title="Anahtar × Oran">×</button>
                      <input type="text" inputmode="decimal" class="ans-input sync-s2" data-sync="1" id="s2_p_${i}" data-expected="${s2.pays[i]}" data-label="2. Adım ${escapeHtml(e.name)} Payı">
                    </div>
                  </td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td class="left">Toplam</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s2_k_0,s2_k_1,s2_k_2" data-res="s2_tot_k" title="Anahtarları topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="s2_tot_k" data-expected="${s2.den}" data-label="2. Adım Anahtar Toplamı">
                  </div>
                </td>
                <td class="center">—</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s2_p_0,s2_p_1,s2_p_2" data-res="s2_tot_p" title="Payları topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="s2_tot_p" data-expected="${s2.num}" data-label="2. Adım Pay Toplamı">
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="diag-box" id="diagBox_s2" hidden></div>
      </section>

      <!-- 3. ADIM: 2. DAĞITIM TABLOSU -->
      <section class="card" data-sec="s3">
        <div class="card-head">
          <div>
            <h2 class="q-heading">3. Adım: 2. Dağıtım Tablosunun Düzenlenmesi</h2>
            <p class="q-desc">Dağıtılan yardımcı gider yerlerini negatif (<strong>-${formatAcc(y0.d1)}</strong> gibi; yanındaki <strong>±</strong> butonuyla kolayca çevirebilirsiniz) giriniz. Doğru çözüldüğünde 2. Dağıtım Toplamı ve YGY Genel Toplamları <strong>0</strong> olmalıdır.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s3"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s3" data-action="hint" data-sec="s3">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s3" data-action="toggle-solution" data-sec="s3">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s3" hidden></div>

        <div class="mobile-scroll-hint">↔ Tabloyu yatay kaydırabilirsiniz. Satır adları solda sabit kalır.</div>

        <div class="table-wrap">
          <table class="acc-table dist2-table">
            <thead>
              <tr>
                <th class="sticky-col">Gider / Dağıtım satırı</th>
                <th>Toplam (TL)</th>
                <th>${escapeHtml(e0.code)} ${escapeHtml(e0.name)}</th>
                <th>${escapeHtml(e1.code)} ${escapeHtml(e1.name)}</th>
                <th>${escapeHtml(e2.code)} ${escapeHtml(e2.name)}</th>
                <th>${escapeHtml(y0.code)} ${escapeHtml(y0.name)}</th>
                <th>${escapeHtml(y1.code)} ${escapeHtml(y1.name)}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="sticky-col">1. Dağıtım Toplamı</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r1_0,d_r1_1,d_r1_2,d_r1_y0,d_r1_y1" data-res="d_r1_tot" title="Satırı topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r1_tot" data-expected="${app.refTotals.d1}" data-label="Tablo 1. Dağıtım Genel Toplam">
                  </div>
                </td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r1_0" data-expected="${e0.d1}" data-label="Tablo 1. Dağıtım ${escapeHtml(e0.name)}"></td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r1_1" data-expected="${e1.d1}" data-label="Tablo 1. Dağıtım ${escapeHtml(e1.name)}"></td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r1_2" data-expected="${e2.d1}" data-label="Tablo 1. Dağıtım ${escapeHtml(e2.name)}"></td>
                <td><input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="d_r1_y0" data-expected="${y0.d1}" data-label="Tablo 1. Dağıtım ${escapeHtml(y0.name)}"></td>
                <td><input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="d_r1_y1" data-expected="${y1.d1}" data-label="Tablo 1. Dağıtım ${escapeHtml(y1.name)}"></td>
              </tr>

              <tr>
                <td class="sticky-col">2. Dağıtım – ${escapeHtml(y0.name)}</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r2_0,d_r2_1,d_r2_2,d_r2_y0" data-res="d_r2_tot" title="Satırı topla (0 olmalı)">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r2_tot" data-expected="0" data-label="Tablo ${escapeHtml(y0.name)} Satır Toplamı" placeholder="0">
                  </div>
                </td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r2_0" data-expected="${s1.pays[0]}" data-label="Tablo ${escapeHtml(y0.name)} → ${escapeHtml(e0.name)}"></td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r2_1" data-expected="${s1.pays[1]}" data-label="Tablo ${escapeHtml(y0.name)} → ${escapeHtml(e1.name)}"></td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r2_2" data-expected="${s1.pays[2]}" data-label="Tablo ${escapeHtml(y0.name)} → ${escapeHtml(e2.name)}"></td>
                <td>${negCellHtml('d_r2_y0', -y0.d1, `Tablo ${y0.name} Çıkış (-)`, `-${formatAcc(y0.d1)}`, 'bal-watch')}</td>
                <td class="center">—</td>
              </tr>

              <tr>
                <td class="sticky-col">2. Dağıtım – ${escapeHtml(y1.name)}</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r3_0,d_r3_1,d_r3_2,d_r3_y1" data-res="d_r3_tot" title="Satırı topla (0 olmalı)">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r3_tot" data-expected="0" data-label="Tablo ${escapeHtml(y1.name)} Satır Toplamı" placeholder="0">
                  </div>
                </td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r3_0" data-expected="${s2.pays[0]}" data-label="Tablo ${escapeHtml(y1.name)} → ${escapeHtml(e0.name)}"></td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r3_1" data-expected="${s2.pays[1]}" data-label="Tablo ${escapeHtml(y1.name)} → ${escapeHtml(e1.name)}"></td>
                <td><input type="text" inputmode="decimal" class="ans-input" id="d_r3_2" data-expected="${s2.pays[2]}" data-label="Tablo ${escapeHtml(y1.name)} → ${escapeHtml(e2.name)}"></td>
                <td class="center">—</td>
                <td>${negCellHtml('d_r3_y1', -y1.d1, `Tablo ${y1.name} Çıkış (-)`, `-${formatAcc(y1.d1)}`, 'bal-watch')}</td>
              </tr>

              <tr class="subtotal-row">
                <td class="sticky-col">2. Dağıtım Toplamı</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r4_0,d_r4_1,d_r4_2,d_r4_y0,d_r4_y1" data-res="d_r4_tot" title="Satırı topla (0 olmalı)">+</button>
                    <input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="d_r4_tot" data-expected="0" data-label="Tablo 2. Dağıtım Genel Toplam" placeholder="0">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r2_0,d_r3_0" data-res="d_r4_0" title="2. dağıtım sütununu topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r4_0" data-expected="${d2Tot[0]}" data-label="Tablo 2. Dağıtım Toplamı ${escapeHtml(e0.name)}">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r2_1,d_r3_1" data-res="d_r4_1" title="2. dağıtım sütununu topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r4_1" data-expected="${d2Tot[1]}" data-label="Tablo 2. Dağıtım Toplamı ${escapeHtml(e1.name)}">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r2_2,d_r3_2" data-res="d_r4_2" title="2. dağıtım sütununu topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r4_2" data-expected="${d2Tot[2]}" data-label="Tablo 2. Dağıtım Toplamı ${escapeHtml(e2.name)}">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r2_y0" data-res="d_r4_y0" title="2. dağıtım sütununu topla">+</button>
                    <button type="button" class="sign-btn" data-action="negate" data-target="d_r4_y0" title="İşareti değiştir (+/−)">±</button>
                    <input type="text" inputmode="decimal" class="ans-input neg-cell bal-watch" data-bal="1" id="d_r4_y0" data-expected="${-y0.d1}" data-label="Tablo 2. Dağıtım Toplamı ${escapeHtml(y0.name)}" placeholder="-${formatAcc(y0.d1)}">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r3_y1" data-res="d_r4_y1" title="2. dağıtım sütununu topla">+</button>
                    <button type="button" class="sign-btn" data-action="negate" data-target="d_r4_y1" title="İşareti değiştir (+/−)">±</button>
                    <input type="text" inputmode="decimal" class="ans-input neg-cell bal-watch" data-bal="1" id="d_r4_y1" data-expected="${-y1.d1}" data-label="Tablo 2. Dağıtım Toplamı ${escapeHtml(y1.name)}" placeholder="-${formatAcc(y1.d1)}">
                  </div>
                </td>
              </tr>

              <tr class="total-row">
                <td class="sticky-col">1. ve 2. Dağıtım Genel Toplamı</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r5_0,d_r5_1,d_r5_2,d_r5_y0,d_r5_y1" data-res="d_r5_tot" title="Genel toplam satırını topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r5_tot" data-expected="${app.refTotals.d1}" data-label="Genel Toplam">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r1_0,d_r4_0" data-res="d_r5_0" title="1. Dağıtım + 2. Dağıtım">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r5_0" data-expected="${gTot[0]}" data-label="Genel Toplam ${escapeHtml(e0.name)}">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r1_1,d_r4_1" data-res="d_r5_1" title="1. Dağıtım + 2. Dağıtım">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r5_1" data-expected="${gTot[1]}" data-label="Genel Toplam ${escapeHtml(e1.name)}">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r1_2,d_r4_2" data-res="d_r5_2" title="1. Dağıtım + 2. Dağıtım">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="d_r5_2" data-expected="${gTot[2]}" data-label="Genel Toplam ${escapeHtml(e2.name)}">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r1_y0,d_r4_y0" data-res="d_r5_y0" title="1. Dağıtım + 2. Dağıtım (0 olmalı)">+</button>
                    <input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="d_r5_y0" data-expected="0" data-label="Genel Toplam ${escapeHtml(y0.name)} (0 olmalı)" placeholder="0">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="d_r1_y1,d_r4_y1" data-res="d_r5_y1" title="1. Dağıtım + 2. Dağıtım (0 olmalı)">+</button>
                    <input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="d_r5_y1" data-expected="0" data-label="Genel Toplam ${escapeHtml(y1.name)} (0 olmalı)" placeholder="0">
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="cell-hint-label">Sayı girişinde Türkçe biçim kullanın (ör. 15.000,50). Kırmızı sol kenarlı hücrelere negatif değer (−) yazılır.</div>

        <div class="balance-strip" id="balanceStrip">
          <span class="balance-title">Denge / Sapma Kontrolü:</span>
          <span class="dev-badge" id="dev_d2">2. Dağıtım Toplamı: —</span>
          <span class="dev-badge" id="dev_y0">${escapeHtml(y0.name)} Genel Toplam: —</span>
          <span class="dev-badge" id="dev_y1">${escapeHtml(y1.name)} Genel Toplam: —</span>
        </div>

        <div class="diag-box" id="diagBox_s3" hidden></div>

        ${showContinuity ? `
          <div class="continuity-bar">
            <span><strong>Sonraki Aşama (Süreklilik):</strong> Bu işletmenin 2. dağıtım toplamları (Kesim ${formatAcc(gTot[0])} TL, Dikim ${formatAcc(gTot[1])} TL, Ütü-Paket ${formatAcc(gTot[2])} TL) 3. Dağıtım uygulamasında <strong>GÜG</strong> olarak devam eder.</span>
            <a href="${escapeHtml(app.continuityTo)}">3. Dağıtım'da Devam Et →</a>
          </div>
        ` : ''}
      </section>
    `;
  }

  /* ===== CANLI ÖZET & DENGE & SPOTLIGHT ===== */
  function syncLiveSummary() {
    for (let i = 0; i < 3; i++) {
      const s1Inp = document.getElementById(`s1_p_${i}`);
      const s2Inp = document.getElementById(`s2_p_${i}`);
      const dst1 = document.getElementById(`sync_s1_${i}`);
      const dst2 = document.getElementById(`sync_s2_${i}`);
      if (s1Inp && dst1) {
        const p1 = parseAcc(s1Inp.value);
        dst1.textContent = p1.type === 'number' ? formatAcc(p1.val) : '—';
      }
      if (s2Inp && dst2) {
        const p2 = parseAcc(s2Inp.value);
        dst2.textContent = p2.type === 'number' ? formatAcc(p2.val) : '—';
      }
    }
  }

  function updateBalanceStrip(app) {
    const [y0, y1] = app.ygy;
    const checks = [
      { id: 'd_r4_tot', badge: 'dev_d2', label: '2. Dağıtım Toplamı' },
      { id: 'd_r5_y0',  badge: 'dev_y0', label: `${y0.name} Genel Toplam` },
      { id: 'd_r5_y1',  badge: 'dev_y1', label: `${y1.name} Genel Toplam` }
    ];
    checks.forEach(c => {
      const inp = document.getElementById(c.id);
      const badge = document.getElementById(c.badge);
      if (!inp || !badge) return;
      const p = parseAcc(inp.value);
      badge.classList.remove('ok', 'warn', 'err');
      if (p.type !== 'number') {
        badge.textContent = `${c.label}: Bekleniyor`;
      } else if (Math.abs(p.val) < 1e-9) {
        badge.textContent = `${c.label}: Dengeli (0 TL ✓)`;
        badge.classList.add('ok');
      } else {
        const sign = p.val > 0 ? '+' : '';
        badge.textContent = `${c.label}: Sapma ${sign}${formatAcc(p.val)} TL (0 olmalı)`;
        badge.classList.add('warn');
      }
    });
  }

  function updateSpotlight(app, sec) {
    document.querySelectorAll('#refTable .spotlight-cell').forEach(el => el.classList.remove('spotlight-cell'));
    if (sec === 's1') {
      document.getElementById('refY0')?.classList.add('spotlight-cell');
      document.querySelectorAll('#refTable [data-col="k1"]').forEach(el => el.classList.add('spotlight-cell'));
    } else if (sec === 's2') {
      document.getElementById('refY1')?.classList.add('spotlight-cell');
      document.querySelectorAll('#refTable [data-col="k2"]').forEach(el => el.classList.add('spotlight-cell'));
    }
  }

  /* ===== 3 KADEMELİ İPUÇLARI (A4) ===== */
  function getHints(app, sec) {
    const [y0, y1] = app.ygy;
    if (sec === 's1') {
      return {
        tab: 1,
        l1: `Dağıtım Oranı = ${escapeHtml(y0.name)} 1. Dağıtım Gideri ÷ <strong>yalnızca EÜGY</strong> ${escapeHtml(y0.keyLabel)} toplamı. Her EÜGY payı = Anahtar × Oran.`,
        l2: `Üst panelde 1. sekmede mavi vurgulanan ${escapeHtml(y0.name)} tutarını (${formatAcc(y0.d1)} TL) ve 3 EÜGY'nin ${escapeHtml(y0.keyLabel)} değerlerini toplayıp kullanın${app.hasYgyKeys ? ' (YGY satırlarını paydaya dahil etmeyin!)' : ''}.`
      };
    }
    if (sec === 's2') {
      return {
        tab: 1,
        l1: `Dağıtım Oranı = ${escapeHtml(y1.name)} 1. Dağıtım Gideri ÷ <strong>yalnızca EÜGY</strong> ${escapeHtml(y1.keyLabel)} toplamı. Her EÜGY payı = Anahtar × Oran.`,
        l2: `Üst panelde 1. sekmede mavi vurgulanan ${escapeHtml(y1.name)} tutarını (${formatAcc(y1.d1)} TL) ve 3 EÜGY'nin ${escapeHtml(y1.keyLabel)} değerlerini toplayıp kullanın${app.hasYgyKeys ? ' (YGY satırlarını paydaya dahil etmeyin!)' : ''}.`
      };
    }
    return {
      tab: 2,
      l1: `2. Dağıtım satırlarında EÜGY payları (+), dağıtılan YGY tutarı ise (−) olarak yazılır. Böylece her dağıtım satırı toplamı 0 olur.`,
      l2: `Üst panelde 2. sekmede 1. ve 2. adımda bulduğunuz paylar hazır. YGY genel toplamları (1. Dağıtım + 2. Dağıtım) sıfırlanmalıdır.`
    };
  }

  /* ===== HATA TEŞHİSİ (A5) ===== */
  function diagnose(app, state, evalMap) {
    const out = [];
    const [y0, y1] = app.ygy;

    // 1. Adım teşhisleri
    const s1Den = evalMap.s1_den;
    if (s1Den && s1Den.status === 'err' && s1Den.parsed.type === 'number') {
      if (app.hasYgyKeys && Math.abs(s1Den.parsed.val - app.refTotals.k1) < 0.01) {
        out.push({
          sec: 's1', targetId: 's1_den',
          msg: `Paydaya ${formatAcc(app.refTotals.k1)} yazdınız (YGY ölçüleri dahil). Basit dağıtımda yalnızca EÜGY ölçüleri toplanır.`
        });
      } else if (Math.abs(s1Den.parsed.val - app.step2.den) < 0.01 && Math.abs(app.step1.den - app.step2.den) > 0.01) {
        out.push({
          sec: 's1', targetId: 's1_den',
          msg: `1. adımda ${y1.keyLabel} toplamını kullandınız; ${y0.name} için ${y0.keyLabel} kullanılmalıdır.`
        });
      }
    }
    const s1Rate = evalMap.s1_rate;
    if (s1Rate && s1Rate.status === 'err' && s1Rate.parsed.type === 'number') {
      const inv = app.step1.den / app.step1.num;
      if (Math.abs(s1Rate.parsed.val - inv) < 0.01 && Math.abs(inv - app.step1.rate) > 0.01) {
        out.push({
          sec: 's1', targetId: 's1_rate',
          msg: `Pay ve paydayı ters böldünüz. Doğrusu: Gider (${formatAcc(app.step1.num)}) ÷ EÜGY Ölçü (${formatAcc(app.step1.den)}).`
        });
      }
    }

    // 2. Adım teşhisleri
    const s2Den = evalMap.s2_den;
    if (s2Den && s2Den.status === 'err' && s2Den.parsed.type === 'number') {
      if (app.hasYgyKeys && Math.abs(s2Den.parsed.val - app.refTotals.k2) < 0.01) {
        out.push({
          sec: 's2', targetId: 's2_den',
          msg: `Paydaya ${formatAcc(app.refTotals.k2)} yazdınız (YGY ölçüleri dahil). Basit dağıtımda yalnızca EÜGY ölçüleri toplanır.`
        });
      } else if (Math.abs(s2Den.parsed.val - app.step1.den) < 0.01 && Math.abs(app.step1.den - app.step2.den) > 0.01) {
        out.push({
          sec: 's2', targetId: 's2_den',
          msg: `2. adımda ${y0.keyLabel} toplamını kullandınız; ${y1.name} için ${y1.keyLabel} kullanılmalıdır.`
        });
      }
    }
    const s2Rate = evalMap.s2_rate;
    if (s2Rate && s2Rate.status === 'err' && s2Rate.parsed.type === 'number') {
      const inv = app.step2.den / app.step2.num;
      if (Math.abs(s2Rate.parsed.val - inv) < 0.01 && Math.abs(inv - app.step2.rate) > 0.01) {
        out.push({
          sec: 's2', targetId: 's2_rate',
          msg: `Pay ve paydayı ters böldünüz. Doğrusu: Gider (${formatAcc(app.step2.num)}) ÷ EÜGY Ölçü (${formatAcc(app.step2.den)}).`
        });
      }
    }

    // 3. Adım teşhisleri: negatif çıkış unutulması
    const negChecks = [
      { id: 'd_r2_y0', pos: y0.d1, name: y0.name },
      { id: 'd_r3_y1', pos: y1.d1, name: y1.name },
      { id: 'd_r4_y0', pos: y0.d1, name: `${y0.name} (2. Dağ. Top.)` },
      { id: 'd_r4_y1', pos: y1.d1, name: `${y1.name} (2. Dağ. Top.)` }
    ];
    negChecks.forEach(c => {
      const ev = evalMap[c.id];
      if (ev && ev.status === 'err' && ev.parsed.type === 'number' && Math.abs(ev.parsed.val - c.pos) < 0.01) {
        out.push({
          sec: 's3', targetId: c.id,
          msg: `${c.name} tutarını pozitif girdiniz. Dağıtılan yardımcı gider yerinden çıkış eksi (−${formatAcc(c.pos)}) yazılmalıdır.`
        });
      }
    });

    const d4Tot = evalMap.d_r4_tot;
    if (d4Tot && d4Tot.status === 'err' && d4Tot.parsed.type === 'number' && Math.abs(d4Tot.parsed.val - (y0.d1 + y1.d1)) < 0.01) {
      out.push({
        sec: 's3', targetId: 'd_r4_tot',
        msg: `2. dağıtım toplamı yalnızca bir gider transferidir; dağıtılan tutarlar (+) ve (−) olarak birbirini götürmeli, toplam 0 olmalıdır.`
      });
    }

    return out;
  }

  function getReportBalanceBadge() {
    const devY0 = parseAcc(document.getElementById('d_r5_y0')?.value);
    const devY1 = parseAcc(document.getElementById('d_r5_y1')?.value);
    const isBalanced = (devY0.type === 'number' && Math.abs(devY0.val) < 1e-9) &&
                       (devY1.type === 'number' && Math.abs(devY1.val) < 1e-9);
    return `
      <div class="stat-box">
        <div class="stat-val" style="font-size:0.9rem; color:${isBalanced ? 'var(--ok-text)' : 'var(--warn-text)'};">
          ${isBalanced ? 'Dengeli (0 TL ✓)' : 'Sapma Var'}
        </div>
        <div class="stat-lbl">YGY Kapanış Durumu</div>
      </div>
    `;
  }

  function getSectionTitle(app, sec) {
    const [y0, y1] = app.ygy;
    if (sec === 's1') return `1. Adım (${y0.name})`;
    if (sec === 's2') return `2. Adım (${y1.name})`;
    return '3. Adım (2. Dağıtım Tablosu)';
  }

  /* ===== MOTORU BAŞLAT ===== */
  createEngine({
    storageKey: 'maliyet_2_dagitim_v2',
    reportTitle: 'Giderlerin 2. Dağıtımı — Öğrenci Çözüm Raporu',
    presets: PRESETS,
    defaultAppId: 'tekstil',
    compute: computeApp2,
    generateRandom: generateRandom2,
    renderRefTable,
    renderLiveSummary,
    renderWorksheet,
    syncLiveSummary,
    updateBalanceStrip,
    updateSpotlight,
    diagnose,
    getHints,
    getReportBalanceBadge,
    getSectionTitle,
    getSectionOrder: () => ['s1', 's2', 's3']
  });
})(window);
