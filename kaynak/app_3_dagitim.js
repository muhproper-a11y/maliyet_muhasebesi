/* ============================================================================
   Giderlerin 3. Dağıtımı — GÜG Dağıtımı & Birim Maliyet Uygulama Modülü (v2)
   ============================================================================ */
(function(global) {
  'use strict';

  const { escapeHtml, formatAcc, parseAcc, createEngine } = global.MaliyetCore;

  /* ===== VARSAYILAN HAM VERİLER (Cevap anahtarı buradan otomatik hesaplanır) ===== */
  const PRESETS = {
    mobilya: {
      id: 'mobilya',
      mode: 'single',
      name: 'Kuzey Mobilya İşletmesi',
      sector: 'Mobilya Sektörü — DİG Anahtarlı Uygulama',
      eugy: ['10.01 Kesim', '10.02 Montaj', '10.03 Boyama'],
      products: [
        { name: 'Masa', qty: 500, dimmg: [50000, 27000, 15000], dig: [25000, 20000, 15000] },
        { name: 'Sandalye', qty: 1000, dimmg: [15000, 8000, 5000], dig: [15000, 15000, 10000] }
      ],
      gug: [40000, 25000, 15000],
      keyType: 'dig',
      keyShort: 'DİG',
      keyFull: 'Direkt İşçilik Giderleri (DİG)',
      rateUnit: 'TL / DİG',
      pedagogyNote: ''
    },
    konfeksiyon: {
      id: 'konfeksiyon',
      mode: 'single',
      name: 'Anadolu Konfeksiyon İşletmesi',
      sector: 'Konfeksiyon Sektörü — DİMMG Anahtarlı Uygulama',
      eugy: ['10.01 Kesim', '10.02 Dikim', '10.03 Ütü-Paket'],
      products: [
        { name: 'Gömlek', qty: 2000, dimmg: [80000, 30000, 10000], dig: [30000, 40000, 20000] },
        { name: 'Pantolon', qty: 1000, dimmg: [50000, 20000, 10000], dig: [20000, 25000, 15000] }
      ],
      gug: [60000, 55000, 35000],
      keyType: 'dimmg',
      keyShort: 'DİMMG',
      keyFull: 'Direkt İlk Madde ve Malzeme Giderleri (DİMMG)',
      rateUnit: 'TL / DİMMG',
      pedagogyNote: 'Dikkat: Bu işletmede GÜG dağıtım anahtarı DİG değil, DİMMG (Direkt İlk Madde ve Malzeme Giderleri) olarak belirlenmiştir.'
    },
    tekstil: {
      id: 'tekstil',
      mode: 'dept',
      name: 'Marmara Tekstil İşletmesi',
      sector: '2. Dağıtım Devamı — EÜGY Bazlı Ayrı Oranlar',
      continuityFrom: 'maliyet_2_dagitim.html#tekstil',
      eugy: ['10.01 Kesim', '10.02 Dikim', '10.03 Ütü-Paket'],
      products: [
        { name: 'Ceket', qty: 1000, dimmg: [220000, 70000, 30000], dig: [40000, 60000, 20000] },
        { name: 'Tişört', qty: 1500, dimmg: [90000, 25000, 15000], dig: [25000, 40000, 15000] }
      ],
      // 2. Dağıtım (Marmara Tekstil) EÜGY son toplamlarından birebir alındı:
      gug: [83000, 67000, 50000],
      deptKeys: [
        { deptIndex: 0, name: '10.01 Kesim', keyLabel: 'Makine Saati', keyShort: 'Saat', unit: 'Saat', rateUnit: 'TL / Saat', values: [30, 20] },
        { deptIndex: 1, name: '10.02 Dikim', keyLabel: 'Dikim DİG', keyShort: 'DİG', unit: 'TL', rateUnit: 'TL / DİG', values: [60000, 40000] },
        { deptIndex: 2, name: '10.03 Ütü-Paket', keyLabel: 'Üretim Miktarı', keyShort: 'Adet', unit: 'Adet', rateUnit: 'TL / Adet', values: [1000, 1500] }
      ],
      pedagogyNote: 'Bu işletmenin GÜG tutarları (83.000 / 67.000 / 50.000 TL) 2. Dağıtım sonucudur. Her EÜGY için farklı dağıtım anahtarı ve ayrı oran kullanılır.'
    }
  };

  /* ===== HAM VERİDEN CEVAP ANAHTARI HESAPLAMA (B1 + B3) ===== */
  function computeApp3(raw) {
    const products = raw.products.map(p => ({
      name: p.name,
      qty: p.qty,
      dimmg: p.dimmg.slice(),
      dig: p.dig.slice(),
      dimmgTot: p.dimmg.reduce((a, b) => a + b, 0),
      digTot: p.dig.reduce((a, b) => a + b, 0)
    }));

    const gug = raw.gug.slice();
    const gugTot = gug.reduce((a, b) => a + b, 0);
    const dimmgAll = products[0].dimmgTot + products[1].dimmgTot;
    const digAll = products[0].digTot + products[1].digTot;

    let expected;
    let deptCalc = null;

    if (raw.mode === 'dept') {
      deptCalc = raw.deptKeys.map(dk => {
        const num = gug[dk.deptIndex];
        const den = dk.values[0] + dk.values[1];
        const rate = num / den;
        // B3: Paylar tam kesirle hesaplanır (ara yuvarlama sapması yok)
        const pays = dk.values.map(v => (num * v) / den);
        return {
          deptIndex: dk.deptIndex,
          name: dk.name,
          keyLabel: dk.keyLabel,
          keyShort: dk.keyShort,
          unit: dk.unit,
          rateUnit: dk.rateUnit,
          values: dk.values.slice(),
          num,
          den,
          rate,
          pays
        };
      });

      const p0Gug = deptCalc.reduce((a, d) => a + d.pays[0], 0);
      const p1Gug = deptCalc.reduce((a, d) => a + d.pays[1], 0);
      const tot0 = products[0].dimmgTot + products[0].digTot + p0Gug;
      const tot1 = products[1].dimmgTot + products[1].digTot + p1Gug;
      const totAll = tot0 + tot1;

      expected = {
        s1_p: [p0Gug, p1Gug],
        s1_num: gugTot,
        s2_dimmg: [dimmgAll, products[0].dimmgTot, products[1].dimmgTot],
        s2_dig: [digAll, products[0].digTot, products[1].digTot],
        s2_gug: [gugTot, p0Gug, p1Gug],
        s2_tot: [totAll, tot0, tot1],
        s3_unit: [tot0 / products[0].qty, tot1 / products[1].qty],
        s4_pct: [(p0Gug / tot0) * 100, (p1Gug / tot1) * 100]
      };
    } else {
      const s1k = raw.keyType === 'dimmg'
        ? [products[0].dimmgTot, products[1].dimmgTot]
        : [products[0].digTot, products[1].digTot];
      const den = s1k[0] + s1k[1];
      const rate = gugTot / den;
      const s1p = s1k.map(k => (gugTot * k) / den);
      const tot0 = products[0].dimmgTot + products[0].digTot + s1p[0];
      const tot1 = products[1].dimmgTot + products[1].digTot + s1p[1];
      const totAll = tot0 + tot1;

      expected = {
        s1_num: gugTot,
        s1_den: den,
        s1_rate: rate,
        s1_k: s1k,
        s1_p: s1p,
        s2_dimmg: [dimmgAll, products[0].dimmgTot, products[1].dimmgTot],
        s2_dig: [digAll, products[0].digTot, products[1].digTot],
        s2_gug: [gugTot, s1p[0], s1p[1]],
        s2_tot: [totAll, tot0, tot1],
        s3_unit: [tot0 / products[0].qty, tot1 / products[1].qty],
        s4_pct: [(s1p[0] / tot0) * 100, (s1p[1] / tot1) * 100]
      };
    }

    // Öz-doğrulama
    console.assert(Math.abs((expected.s1_p[0] + expected.s1_p[1]) - gugTot) < 1e-6, '3. Dağıtım GÜG payları toplamı hatalı');
    console.assert(Math.abs((expected.s2_tot[1] + expected.s2_tot[2]) - expected.s2_tot[0]) < 1e-6, '3. Dağıtım toplam maliyet korunmadı');

    return {
      id: raw.id,
      mode: raw.mode,
      name: raw.name,
      sector: raw.sector,
      continuityFrom: raw.continuityFrom || null,
      eugy: raw.eugy.slice(),
      products,
      gug,
      gugTot,
      dimmgAll,
      digAll,
      keyType: raw.keyType || null,
      keyShort: raw.keyShort || null,
      keyFull: raw.keyFull || null,
      rateUnit: raw.rateUnit || null,
      deptCalc,
      expected,
      pedagogyNote: raw.pedagogyNote || ''
    };
  }

  // Açılışta tüm preset'leri doğrula
  Object.keys(PRESETS).forEach(k => computeApp3(PRESETS[k]));

  /* ===== RASTGELE SORU ÜRETİCİ (A6 — Tam ve Temiz Sonuçlu) ===== */
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function split3(total, unit) {
    const units = Math.round(total / unit);
    const a = randInt(Math.max(1, Math.floor(units * 0.35)), Math.max(1, Math.floor(units * 0.55)));
    const rem = units - a;
    const b = randInt(Math.max(1, Math.floor(rem * 0.45)), Math.max(1, Math.floor(rem * 0.7)));
    const c = units - a - b;
    return [a * unit, b * unit, c * unit];
  }

  function generateRandom3(baseId, baseRaw) {
    baseRaw.continuityFrom = null;

    if (baseRaw.mode === 'dept') {
      const qPair = pick([[1000, 1500], [500, 1000], [1000, 2000]]);
      const mPair = pick([[30, 20], [25, 25], [35, 15]]);
      const dPair = pick([[60000, 40000], [50000, 50000], [70000, 30000]]);

      const den0 = mPair[0] + mPair[1];
      const den1 = dPair[0] + dPair[1];
      const den2 = qPair[0] + qPair[1];

      const r0 = pick([1200, 1400, 1600, 1800, 2000]);
      const r1 = pick([0.5, 0.6, 0.7, 0.8]);
      const r2 = pick([15, 20, 25, 30]);

      const g0 = den0 * r0;
      const g1 = Math.round(den1 * r1);
      const g2 = den2 * r2;

      const dimmg0Tot = randInt(20, 35) * 10000;
      const dimmg1Tot = randInt(10, 20) * 10000;

      const p0Dig = [randInt(2, 5) * 10000, dPair[0], randInt(1, 3) * 10000];
      const p1Dig = [randInt(2, 4) * 10000, dPair[1], randInt(1, 2) * 10000];

      baseRaw.products[0].qty = qPair[0];
      baseRaw.products[1].qty = qPair[1];
      baseRaw.products[0].dimmg = split3(dimmg0Tot, 5000);
      baseRaw.products[1].dimmg = split3(dimmg1Tot, 5000);
      baseRaw.products[0].dig = p0Dig;
      baseRaw.products[1].dig = p1Dig;
      baseRaw.gug = [g0, g1, g2];
      baseRaw.deptKeys[0].values = mPair;
      baseRaw.deptKeys[1].values = dPair;
      baseRaw.deptKeys[2].values = qPair;
      return baseRaw;
    }

    // Tek oranlı (single) mod
    const qPair = pick([[500, 1000], [1000, 2000], [400, 800], [500, 2000]]);
    const baseSets = [[60000, 40000], [80000, 40000], [120000, 80000], [90000, 60000], [100000, 60000]];
    const keyPair = pick(baseSets);
    const otherPair = pick([[40000, 20000], [80000, 40000], [100000, 60000], [90000, 30000]]);
    const rate = pick([0.4, 0.5, 0.6, 0.75, 0.8, 0.9, 1.2]);
    const gugTot = Math.round((keyPair[0] + keyPair[1]) * rate);

    baseRaw.products[0].qty = qPair[0];
    baseRaw.products[1].qty = qPair[1];

    if (baseRaw.keyType === 'dimmg') {
      baseRaw.products[0].dimmg = split3(keyPair[0], 5000);
      baseRaw.products[1].dimmg = split3(keyPair[1], 5000);
      baseRaw.products[0].dig = split3(otherPair[0], 5000);
      baseRaw.products[1].dig = split3(otherPair[1], 5000);
    } else {
      baseRaw.products[0].dig = split3(keyPair[0], 5000);
      baseRaw.products[1].dig = split3(keyPair[1], 5000);
      baseRaw.products[0].dimmg = split3(otherPair[0], 5000);
      baseRaw.products[1].dimmg = split3(otherPair[1], 5000);
    }
    baseRaw.gug = split3(gugTot, 5000);
    return baseRaw;
  }

  /* ===== REFERANS TABLOSU (TAB 1) ===== */
  function renderRefTable(app) {
    const [p0, p1] = app.products;
    const extraRows = app.mode === 'dept'
      ? `
        <tr data-row="dept_m">
          <td class="left">Makine Saati – ${escapeHtml(p0.name)} (Kesim)</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(app.deptCalc[0].values[0])} saat</td>
          <td class="center">—</td>
          <td class="center">—</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(app.deptCalc[0].values[0])} saat</td>
        </tr>
        <tr data-row="dept_m">
          <td class="left">Makine Saati – ${escapeHtml(p1.name)} (Kesim)</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(app.deptCalc[0].values[1])} saat</td>
          <td class="center">—</td>
          <td class="center">—</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(app.deptCalc[0].values[1])} saat</td>
        </tr>
      `
      : '';

    document.getElementById('refTable').innerHTML = `
      <thead>
        <tr>
          <th class="left">Gider çeşitleri</th>
          <th>${escapeHtml(app.eugy[0])} (TL)</th>
          <th>${escapeHtml(app.eugy[1])} (TL)</th>
          <th>${escapeHtml(app.eugy[2])} (TL)</th>
          <th>Toplam (TL)</th>
        </tr>
      </thead>
      <tbody>
        <tr data-row="dimmg">
          <td class="left">DİMMG – ${escapeHtml(p0.name)}</td>
          <td class="num-cell">${formatAcc(p0.dimmg[0])}</td>
          <td class="num-cell">${formatAcc(p0.dimmg[1])}</td>
          <td class="num-cell">${formatAcc(p0.dimmg[2])}</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(p0.dimmgTot)}</td>
        </tr>
        <tr data-row="dimmg">
          <td class="left">DİMMG – ${escapeHtml(p1.name)}</td>
          <td class="num-cell">${formatAcc(p1.dimmg[0])}</td>
          <td class="num-cell">${formatAcc(p1.dimmg[1])}</td>
          <td class="num-cell">${formatAcc(p1.dimmg[2])}</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(p1.dimmgTot)}</td>
        </tr>
        <tr data-row="dig">
          <td class="left">DİG – ${escapeHtml(p0.name)}</td>
          <td class="num-cell">${formatAcc(p0.dig[0])}</td>
          <td class="num-cell">${formatAcc(p0.dig[1])}</td>
          <td class="num-cell">${formatAcc(p0.dig[2])}</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(p0.digTot)}</td>
        </tr>
        <tr data-row="dig">
          <td class="left">DİG – ${escapeHtml(p1.name)}</td>
          <td class="num-cell">${formatAcc(p1.dig[0])}</td>
          <td class="num-cell">${formatAcc(p1.dig[1])}</td>
          <td class="num-cell">${formatAcc(p1.dig[2])}</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(p1.digTot)}</td>
        </tr>
        <tr class="total-row" data-row="gug">
          <td class="left">Genel Üretim Giderleri (GÜG)</td>
          <td class="num-cell">${formatAcc(app.gug[0])}</td>
          <td class="num-cell">${formatAcc(app.gug[1])}</td>
          <td class="num-cell">${formatAcc(app.gug[2])}</td>
          <td class="num-cell" style="font-weight:700;">${formatAcc(app.gugTot)}</td>
        </tr>
        ${extraRows}
      </tbody>
    `;

    const keyDesc = app.mode === 'dept'
      ? 'Kesim → <em>Makine Saati</em>, Dikim → <em>Dikim DİG</em>, Ütü-Paket → <em>Üretim Miktarı</em>'
      : escapeHtml(app.keyFull);

    const backLink = app.continuityFrom
      ? `<a href="${escapeHtml(app.continuityFrom)}" class="info-chip" style="text-decoration:none;">← 2. Dağıtım Kaynağını Gör</a>`
      : '';

    document.getElementById('ruleNote').innerHTML = `
      <strong>Üretim Miktarları:</strong>
      <span class="info-chip">${escapeHtml(p0.name)}: ${formatAcc(p0.qty)} adet</span>
      <span class="info-chip">${escapeHtml(p1.name)}: ${formatAcc(p1.qty)} adet</span>
      <span><strong>Dağıtım Anahtarı:</strong> ${keyDesc}</span>
      ${backLink}
      ${app.pedagogyNote ? `<span class="pedagogy-badge">${escapeHtml(app.pedagogyNote)}</span>` : ''}
    `;
  }

  /* ===== CANLI ÖZET TABLOSU (TAB 2) ===== */
  function renderLiveSummary(app) {
    const [p0, p1] = app.products;
    document.getElementById('liveSummaryTable').innerHTML = `
      <thead>
        <tr>
          <th class="left">Maliyet / Veri Unsuru</th>
          <th>${escapeHtml(p0.name)}</th>
          <th>${escapeHtml(p1.name)}</th>
          <th>Toplam</th>
        </tr>
      </thead>
      <tbody>
        <tr data-sum-row="dimmg">
          <td class="left">DİMMG (Verilen)</td>
          <td class="num-cell">${formatAcc(p0.dimmgTot)}</td>
          <td class="num-cell">${formatAcc(p1.dimmgTot)}</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(app.dimmgAll)}</td>
        </tr>
        <tr data-sum-row="dig">
          <td class="left">DİG (Verilen)</td>
          <td class="num-cell">${formatAcc(p0.digTot)}</td>
          <td class="num-cell">${formatAcc(p1.digTot)}</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(app.digAll)}</td>
        </tr>
        <tr data-sum-row="gug">
          <td class="left">GÜG Payı (1. Adımdan canlı)</td>
          <td class="num-cell" id="sync_gug_0" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" id="sync_gug_1" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" id="sync_gug_tot" style="color:var(--accent); font-weight:600;">—</td>
        </tr>
        <tr data-sum-row="tot">
          <td class="left">Toplam Üretim Maliyeti (2. Adımdan canlı)</td>
          <td class="num-cell" id="sync_tot_0" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" id="sync_tot_1" style="color:var(--accent); font-weight:600;">—</td>
          <td class="num-cell" id="sync_tot_all" style="color:var(--ink-primary); font-weight:700;">—</td>
        </tr>
        <tr data-sum-row="qty">
          <td class="left">Üretim Miktarı (Verilen)</td>
          <td class="num-cell">${formatAcc(p0.qty)} adet</td>
          <td class="num-cell">${formatAcc(p1.qty)} adet</td>
          <td class="num-cell" style="font-weight:600;">${formatAcc(p0.qty + p1.qty)} adet</td>
        </tr>
      </tbody>
    `;
  }

  /* ===== 1. ADIM RENDER: TEK ORAN vs EÜGY BAZLI ===== */
  function renderStep1(app) {
    const exp = app.expected;

    if (app.mode === 'dept') {
      const [p0, p1] = app.products;
      const dcs = app.deptCalc;
      return `
        <section class="card" data-sec="s1">
          <div class="card-head">
            <div>
              <h2 class="q-heading">1. Adım: EÜGY Bazında GÜG Oranları ve Mamul Payları</h2>
              <p class="q-desc">${escapeHtml(app.name)} · Her esas üretim gider yerinin (EÜGY) kendi dağıtım anahtarıyla ayrı oran ve pay hesaplayınız, ardından mamul toplamlarını bulunuz.</p>
            </div>
            <div class="card-actions">
              <span class="progress-badge" id="prog_s1"></span>
              <button type="button" class="quiet-btn hint-btn" id="btnHint_s1" data-action="hint" data-sec="s1">İpucu</button>
              <button type="button" class="quiet-btn btn-solve" id="btnSolve_s1" data-action="toggle-solution" data-sec="s1">Çözümü Göster</button>
            </div>
          </div>
          <div class="hint-box" id="hintBox_s1" hidden></div>

          <h3 class="dept-subhead">1A. EÜGY Bazında GÜG Dağıtım Oranları</h3>
          <div class="table-wrap">
            <table class="acc-table">
              <thead>
                <tr>
                  <th class="left">Gider Yeri (EÜGY)</th>
                  <th>Dağıtım Anahtarı</th>
                  <th>GÜG Tutarı (TL)</th>
                  <th>Toplam Ölçü</th>
                  <th>Dağıtım Oranı</th>
                </tr>
              </thead>
              <tbody>
                ${dcs.map((d, di) => `
                  <tr>
                    <td class="left">${escapeHtml(d.name)}</td>
                    <td class="left" style="color:var(--ink-secondary);">${escapeHtml(d.keyLabel)}</td>
                    <td><input type="text" inputmode="decimal" class="ans-input" id="s1_d${di}_num" data-expected="${d.num}" data-label="1A ${escapeHtml(d.name)} GÜG"></td>
                    <td><input type="text" inputmode="decimal" class="ans-input" id="s1_d${di}_den" data-expected="${d.den}" data-label="1A ${escapeHtml(d.name)} Toplam ${escapeHtml(d.keyLabel)}"></td>
                    <td>
                      <div class="cell-box">
                        <button type="button" class="op-btn" data-action="divide" data-a="s1_d${di}_num" data-b="s1_d${di}_den" data-res="s1_d${di}_rate" data-rate="1" title="GÜG ÷ Toplam Ölçü">= ÷</button>
                        <input type="text" inputmode="decimal" class="ans-input" id="s1_d${di}_rate" data-expected="${d.rate}" data-rate="1" data-label="1A ${escapeHtml(d.name)} Oranı (${escapeHtml(d.rateUnit)})" placeholder="${escapeHtml(d.rateUnit)}">
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <h3 class="dept-subhead">1B. EÜGY Bazında Mamullere Düşen GÜG Payları</h3>
          <div class="table-wrap">
            <table class="acc-table">
              <thead>
                <tr>
                  <th class="left">Gider Yeri</th>
                  <th class="left">Mamul</th>
                  <th>Ölçü Miktarı</th>
                  <th>Bölüm Oranı</th>
                  <th>Düşen GÜG Payı (TL)</th>
                </tr>
              </thead>
              <tbody>
                ${dcs.map((d, di) => [p0, p1].map((p, mi) => `
                  <tr>
                    ${mi === 0 ? `<td class="left" rowspan="2" style="font-weight:600; vertical-align:middle;">${escapeHtml(d.name)}<div style="font-size:0.75rem; color:var(--ink-muted); font-weight:400;">${escapeHtml(d.keyLabel)}</div></td>` : ''}
                    <td class="left">${escapeHtml(p.name)}</td>
                    <td><input type="text" inputmode="decimal" class="ans-input" id="s1_d${di}_k_${mi}" data-expected="${d.values[mi]}" data-label="1B ${escapeHtml(d.name)} ${escapeHtml(p.name)} Ölçüsü"></td>
                    <td><input type="text" inputmode="decimal" class="ans-input" id="s1_d${di}_r_${mi}" data-expected="${d.rate}" data-rate="1" data-label="1B ${escapeHtml(d.name)} ${escapeHtml(p.name)} Oranı"></td>
                    <td>
                      <div class="cell-box">
                        <button type="button" class="op-btn" data-action="multiply" data-a="s1_d${di}_k_${mi}" data-b="s1_d${di}_r_${mi}" data-res="s1_d${di}_p_${mi}" title="Ölçü × Bölüm Oranı">×</button>
                        <input type="text" inputmode="decimal" class="ans-input sync-watch" data-sync="1" id="s1_d${di}_p_${mi}" data-expected="${d.pays[mi]}" data-label="1B ${escapeHtml(d.name)} ${escapeHtml(p.name)} GÜG Payı">
                      </div>
                    </td>
                  </tr>
                `).join('')).join('')}
                <tr class="subtotal-row">
                  <td class="left" colspan="4">${escapeHtml(p0.name)} — Toplam GÜG Payı (3 bölüm toplamı)</td>
                  <td>
                    <div class="cell-box">
                      <button type="button" class="op-btn" data-action="sum" data-ids="s1_d0_p_0,s1_d1_p_0,s1_d2_p_0" data-res="s1_p_0" title="${escapeHtml(p0.name)} GÜG paylarını topla">+</button>
                      <input type="text" inputmode="decimal" class="ans-input sync-watch" data-sync="1" id="s1_p_0" data-expected="${exp.s1_p[0]}" data-label="1. Adım ${escapeHtml(p0.name)} Toplam GÜG Payı">
                    </div>
                  </td>
                </tr>
                <tr class="subtotal-row">
                  <td class="left" colspan="4">${escapeHtml(p1.name)} — Toplam GÜG Payı (3 bölüm toplamı)</td>
                  <td>
                    <div class="cell-box">
                      <button type="button" class="op-btn" data-action="sum" data-ids="s1_d0_p_1,s1_d1_p_1,s1_d2_p_1" data-res="s1_p_1" title="${escapeHtml(p1.name)} GÜG paylarını topla">+</button>
                      <input type="text" inputmode="decimal" class="ans-input sync-watch" data-sync="1" id="s1_p_1" data-expected="${exp.s1_p[1]}" data-label="1. Adım ${escapeHtml(p1.name)} Toplam GÜG Payı">
                    </div>
                  </td>
                </tr>
                <tr class="total-row">
                  <td class="left" colspan="4">Genel Dağıtılan GÜG Toplamı</td>
                  <td>
                    <div class="cell-box">
                      <button type="button" class="op-btn" data-action="sum" data-ids="s1_p_0,s1_p_1" data-res="s1_tot_p" title="GÜG paylarını topla">+</button>
                      <input type="text" inputmode="decimal" class="ans-input sync-watch" data-sync="1" id="s1_tot_p" data-expected="${exp.s1_num}" data-label="1. Adım Genel GÜG Payı Toplamı">
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="diag-box" id="diagBox_s1" hidden></div>
        </section>
      `;
    }

    // Tek oranlı mod (mobilya / konfeksiyon)
    return `
      <section class="card" data-sec="s1">
        <div class="card-head">
          <div>
            <h2 class="q-heading">1. Adım: Genel Üretim Giderlerinin (GÜG) Mamullere Dağıtılması</h2>
            <p class="q-desc">${escapeHtml(app.name)} · Dağıtım Anahtarı: <strong>${escapeHtml(app.keyFull)}</strong>. Önce dağıtım oranını, ardından mamullere düşen GÜG paylarını hesaplayınız.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s1"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s1" data-action="hint" data-sec="s1">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s1" data-action="toggle-solution" data-sec="s1">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s1" hidden></div>

        <div class="formula-bar">
          <strong>GÜG Dağıtım Oranı =</strong>
          <input type="text" inputmode="decimal" class="ans-input" id="s1_num" data-expected="${exp.s1_num}" data-label="1. Adım Toplam GÜG" placeholder="Toplam GÜG">
          <span>÷</span>
          <input type="text" inputmode="decimal" class="ans-input" id="s1_den" data-expected="${exp.s1_den}" data-label="1. Adım Toplam ${escapeHtml(app.keyShort)}" placeholder="Toplam ${escapeHtml(app.keyShort)}">
          <button type="button" class="op-btn" data-action="divide" data-a="s1_num" data-b="s1_den" data-res="s1_rate" data-rate="1" title="Böl ve oranı hesapla">= ÷</button>
          <input type="text" inputmode="decimal" class="ans-input sync-watch" data-sync="1" id="s1_rate" data-expected="${exp.s1_rate}" data-rate="1" data-label="1. Adım GÜG Dağıtım Oranı" placeholder="Oran">
          <span>${escapeHtml(app.rateUnit)}</span>
        </div>

        <div class="table-wrap">
          <table class="acc-table">
            <thead>
              <tr>
                <th class="left">Mamul</th>
                <th>Dağıtım anahtarı (${escapeHtml(app.keyShort)} – TL)</th>
                <th>Dağıtım oranı</th>
                <th>Mamule düşen GÜG payı (TL)</th>
              </tr>
            </thead>
            <tbody>
              ${app.products.map((p, i) => `
                <tr>
                  <td class="left">${escapeHtml(p.name)}</td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s1_k_${i}" data-expected="${exp.s1_k[i]}" data-label="1. Adım ${escapeHtml(p.name)} Anahtarı (${escapeHtml(app.keyShort)})"></td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s1_r_${i}" data-expected="${exp.s1_rate}" data-rate="1" data-label="1. Adım ${escapeHtml(p.name)} Oranı"></td>
                  <td>
                    <div class="cell-box">
                      <button type="button" class="op-btn" data-action="multiply" data-a="s1_k_${i}" data-b="s1_r_${i}" data-res="s1_p_${i}" title="Anahtar × Oran">×</button>
                      <input type="text" inputmode="decimal" class="ans-input sync-watch" data-sync="1" id="s1_p_${i}" data-expected="${exp.s1_p[i]}" data-label="1. Adım ${escapeHtml(p.name)} GÜG Payı">
                    </div>
                  </td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td class="left">Toplam</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s1_k_0,s1_k_1" data-res="s1_tot_k" title="Anahtarları topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input" id="s1_tot_k" data-expected="${exp.s1_den}" data-label="1. Adım Anahtar Toplamı">
                  </div>
                </td>
                <td class="center">—</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s1_p_0,s1_p_1" data-res="s1_tot_p" title="GÜG paylarını topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input sync-watch" data-sync="1" id="s1_tot_p" data-expected="${exp.s1_num}" data-label="1. Adım GÜG Payı Toplamı">
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="diag-box" id="diagBox_s1" hidden></div>
      </section>
    `;
  }

  /* ===== ÇALIŞMA KÂĞIDI RENDER ===== */
  function renderWorksheet(app) {
    const [p0, p1] = app.products;
    const exp = app.expected;

    document.getElementById('worksheetMain').innerHTML = `
      ${renderStep1(app)}

      <!-- 2. ADIM: 3. DAĞITIM TABLOSU -->
      <section class="card" data-sec="s2">
        <div class="card-head">
          <div>
            <h2 class="q-heading">2. Adım: 3. Dağıtım Tablosu (Toplam Üretim Maliyeti)</h2>
            <p class="q-desc">Her iki mamulün DİMMG, DİG ve 1. Adım'da hesapladığınız GÜG paylarını tabloya yerleştirip Toplam Üretim Maliyetini bulunuz.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s2"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s2" data-action="hint" data-sec="s2">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s2" data-action="toggle-solution" data-sec="s2">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s2" hidden></div>

        <div class="table-wrap">
          <table class="acc-table">
            <thead>
              <tr>
                <th class="left">Üretim maliyeti unsurları</th>
                <th>Toplam (TL)</th>
                <th>${escapeHtml(p0.name)} (TL)</th>
                <th>${escapeHtml(p1.name)} (TL)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="left">Direkt İlk Madde ve Malzeme Giderleri (DİMMG)</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s2_dimmg_0,s2_dimmg_1" data-res="s2_dimmg_tot" title="Satırı yatay topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_dimmg_tot" data-expected="${exp.s2_dimmg[0]}" data-label="2. Adım Toplam DİMMG">
                  </div>
                </td>
                <td><input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_dimmg_0" data-expected="${exp.s2_dimmg[1]}" data-label="2. Adım ${escapeHtml(p0.name)} DİMMG"></td>
                <td><input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_dimmg_1" data-expected="${exp.s2_dimmg[2]}" data-label="2. Adım ${escapeHtml(p1.name)} DİMMG"></td>
              </tr>
              <tr>
                <td class="left">Direkt İşçilik Giderleri (DİG)</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s2_dig_0,s2_dig_1" data-res="s2_dig_tot" title="Satırı yatay topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_dig_tot" data-expected="${exp.s2_dig[0]}" data-label="2. Adım Toplam DİG">
                  </div>
                </td>
                <td><input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_dig_0" data-expected="${exp.s2_dig[1]}" data-label="2. Adım ${escapeHtml(p0.name)} DİG"></td>
                <td><input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_dig_1" data-expected="${exp.s2_dig[2]}" data-label="2. Adım ${escapeHtml(p1.name)} DİG"></td>
              </tr>
              <tr>
                <td class="left">Genel Üretim Giderleri (GÜG)</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s2_gug_0,s2_gug_1" data-res="s2_gug_tot" title="Satırı yatay topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_gug_tot" data-expected="${exp.s2_gug[0]}" data-label="2. Adım Toplam GÜG">
                  </div>
                </td>
                <td><input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_gug_0" data-expected="${exp.s2_gug[1]}" data-label="2. Adım ${escapeHtml(p0.name)} GÜG"></td>
                <td><input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_gug_1" data-expected="${exp.s2_gug[2]}" data-label="2. Adım ${escapeHtml(p1.name)} GÜG"></td>
              </tr>
              <tr class="total-row">
                <td class="left">TOPLAM ÜRETİM MALİYETİ</td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s2_dimmg_tot,s2_dig_tot,s2_gug_tot" data-res="s2_tot_all" title="Sütunu dikey topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input sync-watch bal-watch" data-sync="1" data-bal="1" id="s2_tot_all" data-expected="${exp.s2_tot[0]}" data-label="2. Adım Genel Toplam Üretim Maliyeti">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s2_dimmg_0,s2_dig_0,s2_gug_0" data-res="s2_tot_0" title="Sütunu dikey topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input sync-watch bal-watch" data-sync="1" data-bal="1" id="s2_tot_0" data-expected="${exp.s2_tot[1]}" data-label="2. Adım ${escapeHtml(p0.name)} Toplam Maliyeti">
                  </div>
                </td>
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="s2_dimmg_1,s2_dig_1,s2_gug_1" data-res="s2_tot_1" title="Sütunu dikey topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input sync-watch bal-watch" data-sync="1" data-bal="1" id="s2_tot_1" data-expected="${exp.s2_tot[2]}" data-label="2. Adım ${escapeHtml(p1.name)} Toplam Maliyeti">
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="balance-strip">
          <span class="balance-title">Denge / Sapma Kontrolü:</span>
          <span class="dev-badge" id="dev_tot">Mamul Toplamları ↔ Genel Toplam: Bekleniyor</span>
          <span class="dev-badge" id="dev_gug">Dağıtılan GÜG Sapması: Bekleniyor</span>
        </div>
        <div class="diag-box" id="diagBox_s2" hidden></div>
      </section>

      <!-- 3. ADIM: BİRİM ÜRETİM MALİYETİ -->
      <section class="card" data-sec="s3">
        <div class="card-head">
          <div>
            <h2 class="q-heading">3. Adım: Birim Üretim Maliyetinin Hesaplanması</h2>
            <p class="q-desc">Birim Üretim Maliyeti = Toplam Üretim Maliyeti ÷ Üretim Miktarı formülüyle her iki mamulün 1 adet maliyetini hesaplayınız.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s3"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s3" data-action="hint" data-sec="s3">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s3" data-action="toggle-solution" data-sec="s3">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s3" hidden></div>

        <div class="table-wrap">
          <table class="acc-table">
            <thead>
              <tr>
                <th class="left">Mamul</th>
                <th>Toplam üretim maliyeti (TL)</th>
                <th>Üretim miktarı (Adet)</th>
                <th>Birim üretim maliyeti (TL / Adet)</th>
              </tr>
            </thead>
            <tbody>
              ${app.products.map((p, i) => `
                <tr>
                  <td class="left">${escapeHtml(p.name)}</td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s3_tot_${i}" data-expected="${exp.s2_tot[i + 1]}" data-label="3. Adım ${escapeHtml(p.name)} Toplam Maliyeti"></td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s3_qty_${i}" data-expected="${p.qty}" data-label="3. Adım ${escapeHtml(p.name)} Üretim Miktarı"></td>
                  <td>
                    <div class="cell-box">
                      <button type="button" class="op-btn" data-action="divide" data-a="s3_tot_${i}" data-b="s3_qty_${i}" data-res="s3_unit_${i}" data-rate="0" title="Toplam Maliyet ÷ Miktar">÷</button>
                      <input type="text" inputmode="decimal" class="ans-input" id="s3_unit_${i}" data-expected="${exp.s3_unit[i]}" data-label="3. Adım ${escapeHtml(p.name)} Birim Maliyeti">
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="diag-box" id="diagBox_s3" hidden></div>
      </section>

      <!-- 4. ADIM: GÜG PAYI (%) -->
      <section class="card" data-sec="s4">
        <div class="card-head">
          <div>
            <h2 class="q-heading">4. Adım: Genel Üretim Giderlerinin Toplam Maliyet İçindeki Payı (%)</h2>
            <p class="q-desc">Her mamul için <strong>(Mamulün GÜG Payı ÷ Toplam Üretim Maliyeti) × 100</strong> oranını hesaplayınız.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s4"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s4" data-action="hint" data-sec="s4">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s4" data-action="toggle-solution" data-sec="s4">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s4" hidden></div>

        <div class="table-wrap">
          <table class="acc-table">
            <thead>
              <tr>
                <th class="left">Mamul</th>
                <th>Mamulün GÜG payı (TL)</th>
                <th>Toplam üretim maliyeti (TL)</th>
                <th>GÜG oranı (%)</th>
              </tr>
            </thead>
            <tbody>
              ${app.products.map((p, i) => `
                <tr>
                  <td class="left">${escapeHtml(p.name)}</td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s4_gug_${i}" data-expected="${exp.s1_p[i]}" data-label="4. Adım ${escapeHtml(p.name)} GÜG Payı"></td>
                  <td><input type="text" inputmode="decimal" class="ans-input" id="s4_tot_${i}" data-expected="${exp.s2_tot[i + 1]}" data-label="4. Adım ${escapeHtml(p.name)} Toplam Maliyeti"></td>
                  <td>
                    <div class="cell-box">
                      <button type="button" class="op-btn" data-action="percent" data-a="s4_gug_${i}" data-b="s4_tot_${i}" data-res="s4_pct_${i}" title="(GÜG ÷ Toplam Maliyet) × 100">%</button>
                      <input type="text" inputmode="decimal" class="ans-input" id="s4_pct_${i}" data-expected="${exp.s4_pct[i]}" data-percent="1" data-label="4. Adım ${escapeHtml(p.name)} GÜG Oranı (%)" placeholder="%">
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="diag-box" id="diagBox_s4" hidden></div>
      </section>
    `;
  }

  /* ===== CANLI ÖZET & DENGE & SPOTLIGHT ===== */
  function syncLiveSummary() {
    const g0 = parseAcc(document.getElementById('s1_p_0')?.value);
    const g1 = parseAcc(document.getElementById('s1_p_1')?.value);
    const gt = parseAcc(document.getElementById('s1_tot_p')?.value);
    const t0 = parseAcc(document.getElementById('s2_tot_0')?.value);
    const t1 = parseAcc(document.getElementById('s2_tot_1')?.value);
    const ta = parseAcc(document.getElementById('s2_tot_all')?.value);

    const setTxt = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setTxt('sync_gug_0', g0.type === 'number' ? formatAcc(g0.val) : '—');
    setTxt('sync_gug_1', g1.type === 'number' ? formatAcc(g1.val) : '—');
    setTxt('sync_gug_tot', gt.type === 'number'
      ? formatAcc(gt.val)
      : (g0.type === 'number' && g1.type === 'number' ? formatAcc(g0.val + g1.val) : '—'));
    setTxt('sync_tot_0', t0.type === 'number' ? formatAcc(t0.val) : '—');
    setTxt('sync_tot_1', t1.type === 'number' ? formatAcc(t1.val) : '—');
    setTxt('sync_tot_all', ta.type === 'number' ? formatAcc(ta.val) : '—');
  }

  function updateBalanceStrip(app) {
    const pTotAll = parseAcc(document.getElementById('s2_tot_all')?.value);
    const pTot0   = parseAcc(document.getElementById('s2_tot_0')?.value);
    const pTot1   = parseAcc(document.getElementById('s2_tot_1')?.value);
    const bTot = document.getElementById('dev_tot');
    if (bTot) {
      bTot.classList.remove('ok', 'warn');
      if (pTotAll.type === 'number' && pTot0.type === 'number' && pTot1.type === 'number') {
        const diff = Number((pTotAll.val - (pTot0.val + pTot1.val)).toFixed(2));
        if (Math.abs(diff) < 1e-9) {
          bTot.textContent = 'Mamul Toplamları ↔ Genel Toplam: Dengeli (0 TL ✓)';
          bTot.classList.add('ok');
        } else {
          bTot.textContent = `Mamul Toplamları ↔ Genel Toplam: Sapma ${diff > 0 ? '+' : ''}${formatAcc(diff)} TL`;
          bTot.classList.add('warn');
        }
      } else {
        bTot.textContent = 'Mamul Toplamları ↔ Genel Toplam: Bekleniyor';
      }
    }

    const pGug0 = parseAcc(document.getElementById('s2_gug_0')?.value);
    const pGug1 = parseAcc(document.getElementById('s2_gug_1')?.value);
    const bGug = document.getElementById('dev_gug');
    if (bGug) {
      bGug.classList.remove('ok', 'warn');
      if (pGug0.type === 'number' && pGug1.type === 'number') {
        const diffGug = Number(((pGug0.val + pGug1.val) - app.gugTot).toFixed(2));
        if (Math.abs(diffGug) < 1e-9) {
          bGug.textContent = 'Dağıtılan GÜG Sapması: Dengeli (0 TL ✓)';
          bGug.classList.add('ok');
        } else {
          bGug.textContent = `Dağıtılan GÜG Sapması: ${diffGug > 0 ? '+' : ''}${formatAcc(diffGug)} TL`;
          bGug.classList.add('warn');
        }
      } else {
        bGug.textContent = 'Dağıtılan GÜG Sapması: Bekleniyor';
      }
    }
  }

  function updateSpotlight(app, sec) {
    document.querySelectorAll('#refTable .spotlight-cell, #liveSummaryTable .spotlight-cell')
      .forEach(el => el.classList.remove('spotlight-cell'));

    if (sec === 's1') {
      if (app.mode === 'dept') {
        document.querySelectorAll('#refTable tr[data-row="gug"] td, #refTable tr[data-row="dept_m"] td')
          .forEach(el => el.classList.add('spotlight-cell'));
      } else {
        document.querySelectorAll(`#refTable tr[data-row="${app.keyType}"] td:last-child, #refTable tr[data-row="gug"] td:last-child`)
          .forEach(el => el.classList.add('spotlight-cell'));
      }
    } else if (sec === 's2') {
      document.querySelectorAll('#liveSummaryTable tr[data-sum-row="dimmg"] td, #liveSummaryTable tr[data-sum-row="dig"] td, #liveSummaryTable tr[data-sum-row="gug"] td')
        .forEach(el => el.classList.add('spotlight-cell'));
    } else if (sec === 's3') {
      document.querySelectorAll('#liveSummaryTable tr[data-sum-row="tot"] td, #liveSummaryTable tr[data-sum-row="qty"] td')
        .forEach(el => el.classList.add('spotlight-cell'));
    } else if (sec === 's4') {
      document.querySelectorAll('#liveSummaryTable tr[data-sum-row="gug"] td, #liveSummaryTable tr[data-sum-row="tot"] td')
        .forEach(el => el.classList.add('spotlight-cell'));
    }
  }

  /* ===== 3 KADEMELİ İPUÇLARI (A4) ===== */
  function getHints(app, sec) {
    if (sec === 's1') {
      if (app.mode === 'dept') {
        return {
          tab: 1,
          l1: 'Her EÜGY için ayrı oran hesaplayın: <strong>Bölüm Oranı = Bölüm GÜG ÷ Bölümün Dağıtım Ölçüsü Toplamı</strong>. Sonra her mamulün 3 bölümden aldığı payları toplayın.',
          l2: 'Üst panelde 1. sekmede vurgulanan GÜG satırını (bölüm bazında) ve Makine Saati satırlarını kullanın. Dikim DİG değerleri DİG satırının 10.02 sütunundadır.'
        };
      }
      return {
        tab: 1,
        l1: `GÜG Dağıtım Oranı = Toplam GÜG ÷ Toplam ${escapeHtml(app.keyShort)}. Her mamule düşen pay = Mamulün ${escapeHtml(app.keyShort)} Tutarı × Oran.`,
        l2: `Üst panelde 1. sekmede mavi vurgulanan ${escapeHtml(app.keyShort)} toplamlarını ve GÜG genel toplamını (${formatAcc(app.gugTot)} TL) kullanın.`
      };
    }
    if (sec === 's2') {
      return {
        tab: 2,
        l1: 'Toplam Üretim Maliyeti = DİMMG + DİG + GÜG Payı.',
        l2: 'Üst panelde 2. sekmede DİMMG, DİG ve 1. adımdan gelen GÜG payları listelenmiştir.'
      };
    }
    if (sec === 's3') {
      return {
        tab: 2,
        l1: 'Birim Üretim Maliyeti = Toplam Üretim Maliyeti ÷ Üretim Miktarı (Adet).',
        l2: 'Üst panelde 2. sekmedeki Toplam Üretim Maliyeti ve Üretim Miktarı satırlarını kullanın.'
      };
    }
    return {
      tab: 2,
      l1: 'GÜG Payı (%) = (Mamulün GÜG Payı ÷ Toplam Üretim Maliyeti) × 100.',
      l2: 'Sonucu ondalık (ör. 0,24) değil yüzde (ör. %24 veya 24) olarak yazın.'
    };
  }

  /* ===== HATA TEŞHİSİ (A5) ===== */
  function diagnose(app, state, evalMap) {
    const out = [];
    const exp = app.expected;

    if (app.mode === 'single') {
      // Yanlış dağıtım anahtarı (DİG ↔ DİMMG)
      const s1Den = evalMap.s1_den;
      const otherAll = app.keyType === 'dimmg' ? app.digAll : app.dimmgAll;
      const otherShort = app.keyType === 'dimmg' ? 'DİG' : 'DİMMG';
      if (s1Den && s1Den.status === 'err' && s1Den.parsed.type === 'number' && Math.abs(s1Den.parsed.val - otherAll) < 0.01) {
        out.push({
          sec: 's1', targetId: 's1_den',
          msg: `Bu işletmede dağıtım anahtarı ${otherShort} değil ${app.keyShort} olarak verilmiştir (${formatAcc(exp.s1_den)} TL kullanılmalıdır).`
        });
      }
      const s1Rate = evalMap.s1_rate;
      if (s1Rate && s1Rate.status === 'err' && s1Rate.parsed.type === 'number') {
        const inv = exp.s1_den / exp.s1_num;
        if (Math.abs(s1Rate.parsed.val - inv) < 0.01 && Math.abs(inv - exp.s1_rate) > 0.01) {
          out.push({
            sec: 's1', targetId: 's1_rate',
            msg: `Pay ve paydayı ters böldünüz. Doğrusu: Toplam GÜG ÷ Toplam ${app.keyShort}.`
          });
        }
      }
    } else {
      // dept modda tek toplam GÜG (200.000) yazma hatası
      app.deptCalc.forEach((d, di) => {
        const ev = evalMap[`s1_d${di}_num`];
        if (ev && ev.status === 'err' && ev.parsed.type === 'number' && Math.abs(ev.parsed.val - app.gugTot) < 0.01) {
          out.push({
            sec: 's1', targetId: `s1_d${di}_num`,
            msg: `${d.name} için genel GÜG toplamını (${formatAcc(app.gugTot)} TL) değil, yalnızca bu bölümün GÜG tutarını (${formatAcc(d.num)} TL) kullanmalısınız.`
          });
        }
      });
    }

    // 2. Adım: DİMMG veya DİG unutulması
    app.products.forEach((p, i) => {
      const ev = evalMap[`s2_tot_${i}`];
      if (ev && ev.status === 'err' && ev.parsed.type === 'number') {
        const missDimmg = p.digTot + exp.s1_p[i];
        const missDig = p.dimmgTot + exp.s1_p[i];
        const missGug = p.dimmgTot + p.digTot;
        if (Math.abs(ev.parsed.val - missDimmg) < 0.01) {
          out.push({ sec: 's2', targetId: `s2_tot_${i}`, msg: `${p.name} toplam maliyetinde DİMMG eklenmemiş görünüyor.` });
        } else if (Math.abs(ev.parsed.val - missDig) < 0.01) {
          out.push({ sec: 's2', targetId: `s2_tot_${i}`, msg: `${p.name} toplam maliyetinde DİG eklenmemiş görünüyor.` });
        } else if (Math.abs(ev.parsed.val - missGug) < 0.01) {
          out.push({ sec: 's2', targetId: `s2_tot_${i}`, msg: `${p.name} toplam maliyetinde GÜG payı eklenmemiş görünüyor.` });
        }
      }
    });

    // 3. Adım: Miktar ÷ Toplam Maliyet ters bölünmesi
    app.products.forEach((p, i) => {
      const ev = evalMap[`s3_unit_${i}`];
      if (ev && ev.status === 'err' && ev.parsed.type === 'number') {
        const inv = p.qty / exp.s2_tot[i + 1];
        if (Math.abs(ev.parsed.val - inv) < 0.02 && Math.abs(inv - exp.s3_unit[i]) > 0.1) {
          out.push({
            sec: 's3', targetId: `s3_unit_${i}`,
            msg: `${p.name} için miktarı maliyete böldünüz. Doğrusu: Toplam Üretim Maliyeti ÷ Üretim Miktarı.`
          });
        }
      }
    });

    // 4. Adım: ×100 unutulup ondalık yazılması (ör. 0,24)
    app.products.forEach((p, i) => {
      const ev = evalMap[`s4_pct_${i}`];
      if (ev && ev.status === 'err' && ev.parsed.type === 'number') {
        const dec = exp.s4_pct[i] / 100;
        if (Math.abs(ev.parsed.val - dec) < 0.005) {
          out.push({
            sec: 's4', targetId: `s4_pct_${i}`,
            msg: `${p.name} için sonucu 100 ile çarpmayı unuttunuz (${formatAcc(dec)} değil %${formatAcc(exp.s4_pct[i])} olmalı).`
          });
        }
      }
    });

    return out;
  }

  function getSectionTitle(app, sec) {
    if (sec === 's1') return '1. Adım (GÜG Dağıtımı)';
    if (sec === 's2') return '2. Adım (3. Dağıtım Tablosu)';
    if (sec === 's3') return '3. Adım (Birim Maliyet)';
    return '4. Adım (GÜG Payı %)';
  }

  /* ===== MOTORU BAŞLAT ===== */
  createEngine({
    storageKey: 'maliyet_3_dagitim_v2',
    reportTitle: 'Giderlerin 3. Dağıtımı — Öğrenci Çözüm Raporu',
    presets: PRESETS,
    defaultAppId: 'mobilya',
    compute: computeApp3,
    generateRandom: generateRandom3,
    renderRefTable,
    renderLiveSummary,
    renderWorksheet,
    syncLiveSummary,
    updateBalanceStrip,
    updateSpotlight,
    diagnose,
    getHints,
    getSectionTitle,
    getSectionOrder: () => ['s1', 's2', 's3', 's4']
  });
})(window);
