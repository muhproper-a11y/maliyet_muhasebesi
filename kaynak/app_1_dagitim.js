/* ============================================================================
   Giderlerin 1. Dağıtımı — Kolay / Orta / Zor Uygulama Modülü (v2)
   ============================================================================ */
(function(global) {
  'use strict';

  const { escapeHtml, formatAcc, parseAcc, createEngine } = global.MaliyetCore;

  /* ===== VARSAYILAN HAM VERİLER (Cevap anahtarı buradan otomatik hesaplanır) ===== */
  const PRESETS = {
    kolay: {
      id: 'kolay',
      name: 'Marmara Tekstil İşletmesi',
      sector: 'Kolay — Ortak Giderlerin Dağıtımı (2. Dağıtım Kaynağı)',
      note: 'Her gider yerinin payı = İlgili Ölçü Değeri × Dağıtım Oranı. Bu işletmenin 1. dağıtım toplamları 2. Dağıtım uygulamasıyla birebir aynıdır.',
      continuityTo: 'maliyet_2_dagitim.html#tekstil',
      depts: [
        { code: '10.01', name: 'Kesim', group: 'esas' },
        { code: '10.02', name: 'Dikim', group: 'esas' },
        { code: '10.03', name: 'Ütü-Paket', group: 'esas' },
        { code: '20.01', name: 'Bakım-Onarım', group: 'yrd' },
        { code: '20.02', name: 'Yemekhane', group: 'yrd' }
      ],
      keys: [
        { id: 'm2', label: 'Alan (m²)', unit: 'm²', rateUnit: 'TL / m²', vals: [500, 300, 400, 300, 100] },
        { id: 'kwh', label: 'Elektrik (kWh)', unit: 'kWh', rateUnit: 'TL / kWh', vals: [1500, 1500, 1000, 1000, 1000] },
        { id: 'pers', label: 'Personel', unit: 'Kişi', rateUnit: 'TL / Kişi', vals: [20, 20, 10, 5, 5] }
      ],
      direct: [],
      common: [
        { id: 'kira', name: 'Kira Gideri', amount: 80000, keyId: 'm2' },
        { id: 'elek', name: 'Elektrik Gideri', amount: 60000, keyId: 'kwh' },
        { id: 'isci', name: 'Endirekt İşçilik', amount: 60000, keyId: 'pers' }
      ],
      questionSchema: [
        { id: 'q1', type: 'num', metric: 'esasSum', text: '1. Esas Üretim Gider Yerleri (10.01 + 10.02 + 10.03) toplamı kaç TL\'dir?' },
        { id: 'q2', type: 'num', metric: 'yrdSum', text: '2. Yardımcı Gider Yerleri (20.01 + 20.02) toplamı kaç TL\'dir?' },
        { id: 'q3', type: 'select_max_dept', metric: 'maxDept', text: '3. En yüksek gider payını alan gider yeri hangisidir?' },
        { id: 'q4', type: 'num', metric: 'prodSum', text: '4. Toplam Üretim Giderleri (10 + 20) kaç TL\'dir?' }
      ]
    },
    orta: {
      id: 'orta',
      name: 'Metal İşleme Fabrikası',
      sector: 'Orta — Doğrudan + Ortak & Dönem Giderleri',
      note: 'Makine saati olmayan (—) 60 ve 70 nolu dönem gider yerlerine makine amortismanı payı yazılmaz.',
      depts: [
        { code: '10.00', name: 'Pres', group: 'esas' },
        { code: '10.01', name: 'Boya', group: 'esas' },
        { code: '10.02', name: 'Montaj', group: 'esas' },
        { code: '30.00', name: 'Bakım-Onarım', group: 'yrd' },
        { code: '60', name: 'Pazarlama', group: 'donem' },
        { code: '70', name: 'Genel Yönetim', group: 'donem' }
      ],
      keys: [
        { id: 'm2', label: 'Alan (m²)', unit: 'm²', rateUnit: 'TL / m²', vals: [400, 300, 500, 200, 300, 300] },
        { id: 'mcs', label: 'Makine Saati', unit: 'Saat', rateUnit: 'TL / Saat', vals: [1500, 1000, 1200, 300, 0, 0] },
        { id: 'pers', label: 'Personel', unit: 'Kişi', rateUnit: 'TL / Kişi', vals: [12, 8, 15, 5, 6, 4] }
      ],
      direct: [
        { name: 'Direkt İlk Madde Malz. (DİMMG)', isDirectProd: true, vals: [120000, 80000, 50000, 0, 0, 0] },
        { name: 'Direkt İşçilik Giderleri (DİG)', isDirectProd: true, vals: [60000, 40000, 50000, 0, 0, 0] },
        { name: 'Endirekt Malzeme', isDirectProd: false, vals: [10000, 15000, 10000, 15000, 0, 0] }
      ],
      common: [
        { id: 'kira', name: 'Bina Kirası ve Isıtma', amount: 80000, keyId: 'm2' },
        { id: 'amo', name: 'Makine Amortismanı', amount: 100000, keyId: 'mcs' },
        { id: 'yem', name: 'Yemek ve Servis', amount: 60000, keyId: 'pers' }
      ],
      questionSchema: [
        { id: 'q1', type: 'num', metric: 'esasSum', text: '1. Esas Üretim Gider Yerleri (10.00–10.02) toplamı kaç TL\'dir?' },
        { id: 'q2', type: 'num', metric: 'prodSum', text: '2. Toplam Üretim Maliyeti (10 + 30) kaç TL\'dir?' },
        { id: 'q3', type: 'num', metric: 'donemSum', text: '3. Toplam Dönem Giderleri (60 + 70) kaç TL\'dir?' },
        { id: 'q4', type: 'num', metric: 'directProdSum', text: '4. Üretime Doğrudan (Direkt) Yüklenenler (DİMMG + DİG) kaç TL\'dir?' },
        { id: 'q5', type: 'num', metric: 'gugSum', text: '5. Genel Üretim Giderleri (GÜG = Üretim Maliyeti − Direkt) kaç TL\'dir?' }
      ]
    },
    zor: {
      id: 'zor',
      name: 'Yıldız Tekstil Üretim İşletmesi',
      sector: 'Zor — 8 Gider Yeri · Kapsamlı Monografi',
      note: 'Dağıtım anahtarı değeri olmayan (—) 80 Finansman gider yerine ortak giderlerden pay verilmez; yalnızca doğrudan kredi faizi giderini taşır.',
      depts: [
        { code: '10.00', name: 'Kesim-Dikim', group: 'esas' },
        { code: '10.01', name: 'Ütü', group: 'esas' },
        { code: '20.00', name: 'İplik Atölyesi', group: 'yrd' },
        { code: '30.00', name: 'Bakım Onarım', group: 'yrd' },
        { code: '30.01', name: 'Yemekhane', group: 'yrd' },
        { code: '60', name: 'Pazarlama', group: 'donem' },
        { code: '70', name: 'Genel Yönetim', group: 'donem' },
        { code: '80', name: 'Finansman', group: 'donem' }
      ],
      keys: [
        { id: 'm2', label: 'Alan (m²)', unit: 'm²', rateUnit: 'TL / m²', vals: [300, 100, 150, 50, 100, 100, 200, 0] },
        { id: 'pers', label: 'Personel', unit: 'Kişi', rateUnit: 'TL / Kişi', vals: [20, 8, 6, 2, 3, 5, 6, 0] },
        { id: 'kwh', label: 'Elektrik (kWh)', unit: 'kWh', rateUnit: 'TL / kWh', vals: [3000, 3500, 1500, 300, 500, 400, 800, 0] }
      ],
      direct: [
        { name: 'Direkt İlk Madde Malz. (DİMMG)', isDirectProd: true, vals: [900000, 100000, 0, 0, 0, 0, 0, 0] },
        { name: 'Endirekt İlk Madde ve Malzeme', isDirectProd: false, vals: [40000, 25000, 35000, 20000, 0, 0, 0, 0] },
        { name: 'Üretim Dışı Malzeme', isDirectProd: false, vals: [0, 0, 0, 0, 0, 30000, 0, 0] },
        { name: 'Direkt İşçilik Giderleri (DİG)', isDirectProd: true, vals: [720000, 280000, 0, 0, 0, 0, 0, 0] },
        { name: 'Endirekt İşçilik Giderleri', isDirectProd: false, vals: [180000, 70000, 240000, 90000, 120000, 0, 0, 0] },
        { name: 'Üretim Dışı İşçilik Giderleri', isDirectProd: false, vals: [0, 0, 0, 0, 0, 220000, 80000, 0] },
        { name: 'Memur Ücret ve Giderleri', isDirectProd: false, vals: [0, 0, 0, 0, 0, 0, 260000, 0] },
        { name: 'Vergi, Resim ve Harçlar (MTV)', isDirectProd: false, vals: [0, 0, 0, 0, 0, 0, 25000, 0] },
        { name: 'Amortisman ve Tükenme Payları', isDirectProd: false, vals: [60000, 40000, 30000, 10000, 15000, 45000, 50000, 0] },
        { name: 'Finansman Gideri (Kredi Faizi)', isDirectProd: false, vals: [0, 0, 0, 0, 0, 0, 0, 50000] }
      ],
      common: [
        { id: 'elek', name: 'Elektrik Gideri', amount: 60000, keyId: 'kwh' },
        { id: 'tel', name: 'Telefon / Haberleşme', amount: 15000, keyId: 'pers' },
        { id: 'gaz', name: 'Doğalgaz Gideri', amount: 40000, keyId: 'm2' },
        { id: 'kira', name: 'Kira Gideri', amount: 150000, keyId: 'm2' }
      ],
      questionSchema: [
        { id: 'q1', type: 'num', metric: 'prodSum', text: '1. Üretimin toplam maliyeti (10 + 20 + 30) kaç TL\'dir?' },
        { id: 'q2', type: 'num', metric: 'directProdSum', text: '2. Üretime doğrudan (direkt) yüklenen giderler (DİMMG + DİG) kaç TL\'dir?' },
        { id: 'q3', type: 'num', metric: 'gugSum', text: '3. Üretime dolaylı yüklenen giderler (GÜG) kaç TL\'dir?' },
        { id: 'q4', type: 'num', metric: 'esasSum', text: '4. Esas Üretim Gider Yerleri (10.00 + 10.01) toplamı kaç TL\'dir?' },
        { id: 'q5', type: 'num', metric: 'yrdSum', text: '5. Yardımcı Üretim ve Hizmet (20 + 30) toplamı kaç TL\'dir?' },
        { id: 'q6', type: 'num', metric: 'dept:60', text: '6. Pazarlama Satış Dağıtım (60) gideri kaç TL\'dir?' },
        { id: 'q7', type: 'num', metric: 'dept:70', text: '7. Genel Yönetim (70) gideri kaç TL\'dir?' },
        { id: 'q8', type: 'num', metric: 'dept:80', text: '8. Finansman (80) gideri kaç TL\'dir?' }
      ]
    }
  };

  /* ===== HAM VERİDEN CEVAP ANAHTARI HESAPLAMA (B1) ===== */
  function computeApp1(raw) {
    const depts = raw.depts;
    const n = depts.length;
    const keyMap = {};
    raw.keys.forEach(k => {
      keyMap[k.id] = {
        id: k.id,
        label: k.label,
        unit: k.unit,
        rateUnit: k.rateUnit,
        vals: k.vals.slice(),
        total: k.vals.reduce((a, b) => a + b, 0)
      };
    });

    const directPerDept = new Array(n).fill(0);
    let directProdSum = 0;
    const directRows = raw.direct.map(d => {
      const rowSum = d.vals.reduce((a, b) => a + b, 0);
      d.vals.forEach((v, i) => {
        directPerDept[i] += v;
      });
      if (d.isDirectProd) directProdSum += rowSum;
      return { name: d.name, isDirectProd: Boolean(d.isDirectProd), vals: d.vals.slice(), total: rowSum };
    });
    const directGrand = directPerDept.reduce((a, b) => a + b, 0);

    const common = raw.common.map(c => {
      const keyObj = keyMap[c.keyId];
      const rate = c.amount / keyObj.total;
      const shares = keyObj.vals.map(v => (c.amount * v) / keyObj.total);
      const shareSum = shares.reduce((a, b) => a + b, 0);
      console.assert(Math.abs(shareSum - c.amount) < 1e-6, `1. Dağıtım satır toplamı hatalı: ${c.name}`);
      return {
        id: c.id,
        name: c.name,
        amount: c.amount,
        keyId: c.keyId,
        keyObj,
        rate,
        shares
      };
    });
    const commonGrand = common.reduce((a, c) => a + c.amount, 0);

    const commonPerDept = new Array(n).fill(0);
    common.forEach(c => c.shares.forEach((v, i) => { commonPerDept[i] += v; }));

    const deptTotals = depts.map((_, i) => directPerDept[i] + commonPerDept[i]);
    const grandTotal = directGrand + commonGrand;
    const sumDeptTotals = deptTotals.reduce((a, b) => a + b, 0);
    console.assert(Math.abs(sumDeptTotals - grandTotal) < 1e-6, `1. Dağıtım genel toplamı korunmadı: ${raw.id}`);

    const esasSum = depts.reduce((a, d, i) => a + (d.group === 'esas' ? deptTotals[i] : 0), 0);
    const yrdSum = depts.reduce((a, d, i) => a + (d.group === 'yrd' ? deptTotals[i] : 0), 0);
    const prodSum = esasSum + yrdSum;
    const donemSum = depts.reduce((a, d, i) => a + (d.group === 'donem' ? deptTotals[i] : 0), 0);
    const gugSum = prodSum - directProdSum;

    let maxIdx = 0;
    deptTotals.forEach((v, i) => {
      if (v > deptTotals[maxIdx]) maxIdx = i;
    });

    const metrics = {
      esasSum,
      yrdSum,
      prodSum,
      donemSum,
      directProdSum,
      gugSum,
      grandTotal,
      maxDept: depts[maxIdx].code
    };
    depts.forEach((d, i) => {
      metrics['dept:' + d.code] = deptTotals[i];
    });

    const questions = raw.questionSchema.map(q => {
      if (q.type === 'select_max_dept') {
        return {
          id: q.id,
          type: 'select',
          metric: q.metric,
          text: q.text,
          options: depts.map(d => [d.code, `${d.code} ${d.name}`]),
          ans: metrics.maxDept
        };
      }
      return {
        id: q.id,
        type: 'num',
        metric: q.metric,
        text: q.text,
        ans: metrics[q.metric]
      };
    });

    return {
      id: raw.id,
      name: raw.name,
      sector: raw.sector,
      note: raw.note || '',
      continuityTo: raw.continuityTo || null,
      depts,
      keys: raw.keys,
      keyMap,
      directRows,
      directPerDept,
      directGrand,
      directProdSum,
      common,
      commonPerDept,
      commonGrand,
      deptTotals,
      grandTotal,
      metrics,
      questions
    };
  }

  // Açılışta tüm preset'leri doğrula
  Object.keys(PRESETS).forEach(k => computeApp1(PRESETS[k]));

  /* ===== RASTGELE SORU ÜRETİCİ (A6 — Tam Sayı Oran & Benzersiz En Yüksek) ===== */
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function generateRandom1(baseId, baseRaw) {
    baseRaw.continuityTo = null;

    const ratePools = {
      m2: [20, 30, 40, 50, 60, 80, 100, 120, 150],
      kwh: [5, 6, 8, 10, 12, 15],
      pers: [200, 300, 400, 500, 600, 800, 1000, 1200],
      mcs: [15, 20, 25, 30, 35, 40]
    };

    const keyTotals = {};
    baseRaw.keys.forEach(k => {
      keyTotals[k.id] = k.vals.reduce((a, b) => a + b, 0);
    });

    // Kolay örnekte argmax benzersiz olsun diye gerekirse yeniden dene
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = JSON.parse(JSON.stringify(baseRaw));

      // Doğrudan giderlerde sıfır maskesini koruyarak temiz 5.000 / 10.000 katları üret
      candidate.direct.forEach(d => {
        d.vals = d.vals.map(v => {
          if (v === 0) return 0;
          const mult = baseId === 'zor' ? (v >= 200000 ? 50000 : 10000) : 5000;
          const factor = Math.max(1, Math.round(v / mult));
          const spread = Math.max(1, Math.round(factor * 0.35));
          const chosen = Math.max(1, factor + randInt(-spread, spread));
          return chosen * mult;
        });
      });

      // Ortak giderlerde anahtar toplamının tam sayı katı seç -> tüm paylar tam sayı!
      candidate.common.forEach(c => {
        const tot = keyTotals[c.keyId];
        const pool = ratePools[c.keyId] || [10, 20, 30, 50];
        const rate = pick(pool);
        c.amount = tot * rate;
      });

      if (baseId !== 'kolay') return candidate;

      const comp = computeApp1(candidate);
      const maxVal = Math.max(...comp.deptTotals);
      const ties = comp.deptTotals.filter(v => Math.abs(v - maxVal) < 1e-6).length;
      if (ties === 1) return candidate;
    }

    // Yedek güvence: Kesim'e ekstra pay
    baseRaw.common[0].amount = keyTotals[baseRaw.common[0].keyId] * 60;
    return baseRaw;
  }

  /* ===== REFERANS TABLOSU (TAB 1 — 3 kompakt alt tablo) ===== */
  function renderRefTable(app) {
    const container = document.getElementById('refContainer');
    if (!container) return;

    let html = '<div class="ref-stack">';

    if (app.directRows.length > 0) {
      html += `
        <div>
          <div class="ref-subhead">
            <span>A) Doğrudan Yüklenecek Giderler (TL)</span>
            <span>Toplam: ${formatAcc(app.directGrand)} TL</span>
          </div>
          <div class="table-wrap">
            <table class="acc-table">
              <thead>
                <tr>
                  <th class="left">Gider Çeşidi</th>
                  ${app.depts.map(d => `<th>${escapeHtml(d.code)}</th>`).join('')}
                  <th>Toplam</th>
                </tr>
              </thead>
              <tbody>
                ${app.directRows.map(d => `
                  <tr>
                    <td class="left">${escapeHtml(d.name)}</td>
                    ${d.vals.map(v => `<td class="${v > 0 ? 'num-cell' : 'center'}">${v > 0 ? formatAcc(v) : '—'}</td>`).join('')}
                    <td class="num-cell" style="font-weight:600;">${formatAcc(d.total)}</td>
                  </tr>
                `).join('')}
                <tr class="total-row">
                  <td class="left">Doğrudan Toplam</td>
                  ${app.directPerDept.map(v => `<td class="${v > 0 ? 'num-cell' : 'center'}">${v > 0 ? formatAcc(v) : '—'}</td>`).join('')}
                  <td class="num-cell">${formatAcc(app.directGrand)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    html += `
      <div>
        <div class="ref-subhead">
          <span>${app.directRows.length > 0 ? 'B) ' : ''}Dağıtım Anahtarları</span>
          <span>${app.depts.length} Gider Yeri</span>
        </div>
        <div class="table-wrap">
          <table class="acc-table" id="refTable">
            <thead>
              <tr>
                <th class="left">Gider Yerleri</th>
                ${app.keys.map(k => `<th data-key-col="${escapeHtml(k.id)}">${escapeHtml(k.label)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${app.depts.map((d, di) => `
                <tr>
                  <td class="left">${escapeHtml(d.code)} ${escapeHtml(d.name)}</td>
                  ${app.keys.map(k => `<td class="${k.vals[di] > 0 ? 'num-cell' : 'center'}" data-key-col="${escapeHtml(k.id)}">${k.vals[di] > 0 ? formatAcc(k.vals[di]) : '—'}</td>`).join('')}
                </tr>
              `).join('')}
              <tr class="total-row">
                <td class="left">Toplam</td>
                ${app.keys.map(k => `<td class="num-cell" data-key-col="${escapeHtml(k.id)}">${formatAcc(app.keyMap[k.id].total)}</td>`).join('')}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div class="ref-subhead">
          <span>${app.directRows.length > 0 ? 'C) ' : ''}Dağıtılacak Ortak Giderler</span>
          <span>Toplam: ${formatAcc(app.commonGrand)} TL</span>
        </div>
        <div class="table-wrap">
          <table class="acc-table" id="refCommonTable">
            <thead>
              <tr>
                <th class="left">Gider Çeşidi</th>
                <th>Tutar (TL)</th>
                <th class="left">Dağıtım Anahtarı</th>
              </tr>
            </thead>
            <tbody>
              ${app.common.map(c => `
                <tr data-common-row="${escapeHtml(c.id)}">
                  <td class="left">${escapeHtml(c.name)}</td>
                  <td class="num-cell" style="font-weight:600;">${formatAcc(c.amount)}</td>
                  <td class="left">${escapeHtml(c.keyObj.label)}</td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td class="left">Toplam</td>
                <td class="num-cell">${formatAcc(app.commonGrand)}</td>
                <td class="center">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    html += '</div>';
    container.innerHTML = html;

    const ruleEl = document.getElementById('ruleNote');
    if (ruleEl) {
      ruleEl.innerHTML = `
        <strong>Özet:</strong>
        <span class="info-chip">${app.depts.length} Gider Yeri</span>
        <span class="info-chip">Genel Toplam: ${formatAcc(app.grandTotal)} TL</span>
        ${app.directRows.length > 0 ? `<span class="info-chip">Doğrudan: ${formatAcc(app.directGrand)} TL</span>` : ''}
        <span class="info-chip">Ortak: ${formatAcc(app.commonGrand)} TL</span>
        <span class="pedagogy-badge">${escapeHtml(app.note)}</span>
      `;
    }
  }

  /* ===== CANLI ÖZET TABLOSU (TAB 2) ===== */
  function renderLiveSummary(app) {
    const el = document.getElementById('liveSummaryTable');
    if (!el) return;
    el.innerHTML = `
      <thead>
        <tr>
          <th class="left">Ortak Gider / Dağıtım Oranı</th>
          <th>Anahtar</th>
          <th>Girdiğin Oran (1. Adım)</th>
        </tr>
      </thead>
      <tbody>
        ${app.common.map(c => `
          <tr>
            <td class="left">${escapeHtml(c.name)}</td>
            <td class="center">${escapeHtml(c.keyObj.label)}</td>
            <td class="num-cell" id="sync_rate_${escapeHtml(c.id)}" style="color:var(--accent); font-weight:600;">—</td>
          </tr>
        `).join('')}
      </tbody>
      <thead>
        <tr>
          <th class="left">Gider Yeri</th>
          <th>Grup</th>
          <th>1. Dağıtım Toplamı (2. Adım)</th>
        </tr>
      </thead>
      <tbody>
        ${app.depts.map((d, di) => {
          const grp = d.group === 'esas' ? 'Esas Ürt.' : (d.group === 'yrd' ? 'Yardımcı' : 'Dönem');
          return `
            <tr>
              <td class="left">${escapeHtml(d.code)} ${escapeHtml(d.name)}</td>
              <td class="center">${grp}</td>
              <td class="num-cell" id="sync_tot_${di}" style="color:var(--accent); font-weight:600;">—</td>
            </tr>
          `;
        }).join('')}
        <tr class="total-row">
          <td class="left" colspan="2">Genel Toplam (Canlı)</td>
          <td class="num-cell" id="sync_tot_all">—</td>
        </tr>
      </tbody>
    `;
  }

  /* ===== ÇALIŞMA KÂĞIDI RENDER ===== */
  function renderWorksheet(app, state) {
    const showContinuity = app.continuityTo && !state.customRaw;

    const rateRowsHtml = app.common.map((c, ci) => `
      <div class="formula-bar">
        <div class="rate-row-head">
          <strong>${ci + 1}. ${escapeHtml(c.name)}</strong>
          <span class="key-chip">Anahtar: ${escapeHtml(c.keyObj.label)}</span>
        </div>
        <div class="rate-row-calc">
          <input type="text" inputmode="decimal" class="ans-input" id="s1_num_${c.id}" data-expected="${c.amount}" data-label="1. Adım ${escapeHtml(c.name)} Tutarı" placeholder="Gider (TL)">
          <span>÷</span>
          <input type="text" inputmode="decimal" class="ans-input" id="s1_den_${c.id}" data-expected="${c.keyObj.total}" data-label="1. Adım ${escapeHtml(c.name)} Anahtar Toplamı" placeholder="${escapeHtml(c.keyObj.unit)}">
          <button type="button" class="op-btn" data-action="divide" data-a="s1_num_${c.id}" data-b="s1_den_${c.id}" data-res="s1_rate_${c.id}" data-rate="1" title="Gider ÷ Anahtar Toplamı">= ÷</button>
          <input type="text" inputmode="decimal" class="ans-input sync-watch" data-sync="1" id="s1_rate_${c.id}" data-expected="${c.rate}" data-rate="1" data-label="1. Adım ${escapeHtml(c.name)} Oranı (${escapeHtml(c.keyObj.rateUnit)})" placeholder="Oran">
          <span style="font-size:0.8rem; color:var(--ink-muted); font-weight:600;">${escapeHtml(c.keyObj.rateUnit)}</span>
        </div>
      </div>
    `).join('');

    const directSectionHtml = app.directRows.length > 0 ? `
      <tr class="section-divider-row">
        <td colspan="${app.depts.length + 2}">A) DOĞRUDAN YÜKLENEN GİDERLER (Verilerden Hazır)</td>
      </tr>
      ${app.directRows.map(d => `
        <tr class="direct-row">
          <td class="sticky-col">${escapeHtml(d.name)}</td>
          ${d.vals.map(v => `<td class="${v > 0 ? 'num-cell' : 'center'}">${v > 0 ? formatAcc(v) : '—'}</td>`).join('')}
          <td class="num-cell" style="font-weight:600;">${formatAcc(d.total)}</td>
        </tr>
      `).join('')}
      <tr class="subtotal-row">
        <td class="sticky-col">Doğrudan Toplam</td>
        ${app.directPerDept.map(v => `<td class="${v > 0 ? 'num-cell' : 'center'}">${v > 0 ? formatAcc(v) : '—'}</td>`).join('')}
        <td class="num-cell">${formatAcc(app.directGrand)}</td>
      </tr>
      <tr class="section-divider-row">
        <td colspan="${app.depts.length + 2}">B) DAĞITIM ANAHTARIYLA AKTARILAN ORTAK GİDERLER</td>
      </tr>
    ` : '';

    const commonRowsHtml = app.common.map(c => {
      const activeIds = [];
      const cells = app.depts.map((d, di) => {
        const kv = c.keyObj.vals[di];
        if (kv <= 0) {
          return `<td class="center" style="color:var(--ink-muted);">—</td>`;
        }
        const cid = `s2_${c.id}_${di}`;
        activeIds.push(cid);
        return `
          <td>
            <span class="cell-meta">${formatAcc(kv)} ${escapeHtml(c.keyObj.unit)}</span>
            <div class="cell-box">
              <button type="button" class="op-btn" data-action="mul-const" data-const="${kv}" data-b="s1_rate_${c.id}" data-res="${cid}" title="${formatAcc(kv)} × 1. Adım Oranı">×</button>
              <input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="${cid}" data-expected="${c.shares[di]}" data-label="2. Adım ${escapeHtml(c.name)} → ${escapeHtml(d.code)} ${escapeHtml(d.name)}">
            </div>
          </td>
        `;
      }).join('');

      return `
        <tr>
          <td class="sticky-col">
            ${escapeHtml(c.name)}
            <div style="font-size:0.72rem; font-weight:500; color:var(--ink-muted);">Hedef: ${formatAcc(c.amount)} TL</div>
          </td>
          ${cells}
          <td>
            <div class="cell-box">
              <button type="button" class="op-btn" data-action="sum" data-ids="${activeIds.join(',')}" data-res="s2_${c.id}_tot" title="Satırı topla">+</button>
              <input type="text" inputmode="decimal" class="ans-input bal-watch" data-bal="1" id="s2_${c.id}_tot" data-expected="${c.amount}" data-label="2. Adım ${escapeHtml(c.name)} Satır Toplamı">
            </div>
          </td>
        </tr>
      `;
    }).join('');

    const totalDeptCells = app.depts.map((d, di) => {
      const colIds = app.common
        .filter(c => c.keyObj.vals[di] > 0)
        .map(c => `s2_${c.id}_${di}`);
      const baseVal = app.directPerDept[di];
      const baseAttr = baseVal > 0 ? ` data-base="${baseVal}"` : '';
      const tip = baseVal > 0
        ? `Doğrudan (${formatAcc(baseVal)}) + ortak gider paylarını topla`
        : 'Sütunu dikey topla';
      return `
        <td>
          ${baseVal > 0 ? `<span class="cell-meta">Doğr: ${formatAcc(baseVal)}</span>` : ''}
          <div class="cell-box">
            <button type="button" class="op-btn" data-action="sum" data-ids="${colIds.join(',')}"${baseAttr} data-res="s2_tot_${di}" title="${escapeHtml(tip)}">+</button>
            <input type="text" inputmode="decimal" class="ans-input sync-watch bal-watch" data-sync="1" data-bal="1" id="s2_tot_${di}" data-expected="${app.deptTotals[di]}" data-label="2. Adım ${escapeHtml(d.code)} ${escapeHtml(d.name)} Toplamı">
          </div>
        </td>
      `;
    }).join('');

    const allTotIds = app.depts.map((_, di) => `s2_tot_${di}`).join(',');

    const questionsHtml = app.questions.map(q => {
      if (q.type === 'select') {
        const opts = q.options.map(([v, label]) => `<option value="${escapeHtml(v)}">${escapeHtml(label)}</option>`).join('');
        return `
          <div class="q-item">
            <label class="q-item-text" for="s3_${q.id}">${escapeHtml(q.text)}</label>
            <select class="ans-input ans-select" data-type="select" id="s3_${q.id}" data-expected="${escapeHtml(q.ans)}" data-label="3. Adım ${escapeHtml(q.text)}">
              <option value="">-- Seçiniz --</option>
              ${opts}
            </select>
          </div>
        `;
      }
      return `
        <div class="q-item">
          <label class="q-item-text" for="s3_${q.id}">${escapeHtml(q.text)}</label>
          <input type="text" inputmode="decimal" class="ans-input" id="s3_${q.id}" data-expected="${q.ans}" data-label="3. Adım ${escapeHtml(q.text)}" placeholder="TL">
        </div>
      `;
    }).join('');

    document.getElementById('worksheetMain').innerHTML = `
      <!-- 1. ADIM: DAĞITIM ORANLARI -->
      <section class="card" data-sec="s1">
        <div class="card-head">
          <div>
            <h2 class="q-heading">1. Adım: Dağıtım Oranlarının (Katsayıların) Hesaplanması</h2>
            <p class="q-desc">${escapeHtml(app.name)} (${escapeHtml(app.sector)}). Referans verilerden ilgili ortak gider tutarını ve dağıtım anahtarı toplamını girip <strong>= ÷</strong> ile oranı bulunuz.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s1"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s1" data-action="hint" data-sec="s1">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s1" data-action="toggle-solution" data-sec="s1">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s1" hidden></div>

        <div class="rate-list">
          ${rateRowsHtml}
        </div>
        <div class="diag-box" id="diagBox_s1" hidden></div>
      </section>

      <!-- 2. ADIM: 1. DAĞITIM TABLOSU -->
      <section class="card" data-sec="s2">
        <div class="card-head">
          <div>
            <h2 class="q-heading">2. Adım: Giderlerin 1. Dağıtım Tablosu</h2>
            <p class="q-desc">Her ortak gider payını hesaplayın (<strong>×</strong> butonu ilgili ölçüyü 1. Adım oranıyla çarpar) ve sütun toplamlarına${app.directRows.length > 0 ? ' <strong>doğrudan yüklenen giderleri ekleyerek</strong>' : ''} 1. Dağıtım Toplamlarını bulunuz.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s2"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s2" data-action="hint" data-sec="s2">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s2" data-action="toggle-solution" data-sec="s2">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s2" hidden></div>

        <div class="mobile-scroll-hint">↔ Tabloyu yatay kaydırabilirsiniz. Gider adları solda sabit kalır.</div>

        <div class="table-wrap">
          <table class="acc-table dist1-table">
            <thead>
              <tr>
                <th class="sticky-col">Gider Çeşidi</th>
                ${app.depts.map(d => `<th>${escapeHtml(d.code)}<br>${escapeHtml(d.name)}</th>`).join('')}
                <th>Toplam (TL)</th>
              </tr>
            </thead>
            <tbody>
              ${directSectionHtml}
              ${commonRowsHtml}
              <tr class="total-row">
                <td class="sticky-col">1. Dağıtım Toplamı</td>
                ${totalDeptCells}
                <td>
                  <div class="cell-box">
                    <button type="button" class="op-btn" data-action="sum" data-ids="${allTotIds}" data-res="s2_tot_all" title="Tüm gider yeri toplamlarını topla">+</button>
                    <input type="text" inputmode="decimal" class="ans-input sync-watch bal-watch" data-sync="1" data-bal="1" id="s2_tot_all" data-expected="${app.grandTotal}" data-label="2. Adım 1. Dağıtım Genel Toplamı">
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="cell-hint-label">Sayı girişinde Türkçe biçim kullanın (ör. 15.000,50). Küçük etiketler ilgili hücrenin dağıtım ölçüsünü veya doğrudan giderini gösterir.</div>

        <div class="balance-strip">
          <span class="balance-title">Denge / Sapma Kontrolü:</span>
          <span class="dev-badge" id="dev_rows">Ortak Gider Satırları: Bekleniyor</span>
          <span class="dev-badge" id="dev_grand">Genel Toplam: Bekleniyor</span>
        </div>

        <div class="diag-box" id="diagBox_s2" hidden></div>

        ${showContinuity ? `
          <div class="continuity-bar">
            <span><strong>Sonraki Aşama (Süreklilik):</strong> Bu işletmenin 1. dağıtım toplamları (Kesim 60.000, Dikim 50.000, Ütü-Paket 40.000, Bakım-Onarım 30.000, Yemekhane 20.000 TL) 2. Dağıtım uygulamasıyla birebir devam eder.</span>
            <a href="${escapeHtml(app.continuityTo)}">2. Dağıtım'da Devam Et →</a>
          </div>
        ` : ''}
      </section>

      <!-- 3. ADIM: ANALİZ SORULARI -->
      <section class="card" data-sec="s3">
        <div class="card-head">
          <div>
            <h2 class="q-heading">3. Adım: İstenilenler (Analiz Soruları)</h2>
            <p class="q-desc">2. Adım'daki 1. Dağıtım Toplamlarından yararlanarak soruları yanıtlayınız. Canlı özet için üst panelde 2. sekmeye bakabilirsiniz.</p>
          </div>
          <div class="card-actions">
            <span class="progress-badge" id="prog_s3"></span>
            <button type="button" class="quiet-btn hint-btn" id="btnHint_s3" data-action="hint" data-sec="s3">İpucu</button>
            <button type="button" class="quiet-btn btn-solve" id="btnSolve_s3" data-action="toggle-solution" data-sec="s3">Çözümü Göster</button>
          </div>
        </div>
        <div class="hint-box" id="hintBox_s3" hidden></div>

        <div class="q-list">
          ${questionsHtml}
        </div>
        <div class="diag-box" id="diagBox_s3" hidden></div>
      </section>
    `;
  }

  /* ===== CANLI ÖZET & DENGE & SPOTLIGHT ===== */
  function syncLiveSummary(app) {
    app.common.forEach(c => {
      const inp = document.getElementById(`s1_rate_${c.id}`);
      const dst = document.getElementById(`sync_rate_${c.id}`);
      if (inp && dst) {
        const p = parseAcc(inp.value);
        dst.textContent = p.type === 'number'
          ? `${formatAcc(p.val, { isRate: true })} ${c.keyObj.rateUnit}`
          : '—';
      }
    });

    app.depts.forEach((_, di) => {
      const inp = document.getElementById(`s2_tot_${di}`);
      const dst = document.getElementById(`sync_tot_${di}`);
      if (inp && dst) {
        const p = parseAcc(inp.value);
        dst.textContent = p.type === 'number' ? formatAcc(p.val) : '—';
      }
    });

    const totInp = document.getElementById('s2_tot_all');
    const totDst = document.getElementById('sync_tot_all');
    if (totInp && totDst) {
      const p = parseAcc(totInp.value);
      totDst.textContent = p.type === 'number' ? formatAcc(p.val) : '—';
    }
  }

  function updateBalanceStrip(app) {
    const bRows = document.getElementById('dev_rows');
    if (bRows) {
      bRows.classList.remove('ok', 'warn');
      let entered = 0;
      let balanced = 0;
      let maxDiff = 0;
      app.common.forEach(c => {
        const p = parseAcc(document.getElementById(`s2_${c.id}_tot`)?.value);
        if (p.type === 'number') {
          entered++;
          const diff = p.val - c.amount;
          if (Math.abs(diff) <= 0.01) balanced++;
          if (Math.abs(diff) > Math.abs(maxDiff)) maxDiff = diff;
        }
      });
      if (entered === 0) {
        bRows.textContent = 'Ortak Gider Satırları: Bekleniyor';
      } else if (balanced === app.common.length) {
        bRows.textContent = `Ortak Gider Satırları: Dengeli (${balanced}/${app.common.length} ✓)`;
        bRows.classList.add('ok');
      } else {
        bRows.textContent = `Ortak Gider Satırları: ${balanced}/${app.common.length} dengeli (en büyük fark ${maxDiff > 0 ? '+' : ''}${formatAcc(maxDiff)} TL)`;
        bRows.classList.add('warn');
      }
    }

    const bGrand = document.getElementById('dev_grand');
    if (bGrand) {
      bGrand.classList.remove('ok', 'warn');
      const pg = parseAcc(document.getElementById('s2_tot_all')?.value);
      if (pg.type !== 'number') {
        bGrand.textContent = 'Genel Toplam: Bekleniyor';
      } else {
        const diff = pg.val - app.grandTotal;
        if (Math.abs(diff) <= 0.01) {
          bGrand.textContent = `Genel Toplam: Dengeli (${formatAcc(app.grandTotal)} TL ✓)`;
          bGrand.classList.add('ok');
        } else {
          bGrand.textContent = `Genel Toplam: Sapma ${diff > 0 ? '+' : ''}${formatAcc(diff)} TL`;
          bGrand.classList.add('warn');
        }
      }
    }
  }

  function updateSpotlight(app, sec) {
    document.querySelectorAll('#refTable .spotlight-cell, #refCommonTable .spotlight-cell')
      .forEach(el => el.classList.remove('spotlight-cell'));

    if (sec === 's1') {
      document.querySelectorAll('#refTable tr.total-row td[data-key-col], #refCommonTable td:nth-child(2)')
        .forEach(el => el.classList.add('spotlight-cell'));
    } else if (sec === 's2') {
      document.querySelectorAll('#refTable tbody tr:not(.total-row) td[data-key-col]')
        .forEach(el => el.classList.add('spotlight-cell'));
    }
  }

  /* ===== 3 KADEMELİ İPUÇLARI (A4) ===== */
  function getHints(app, sec) {
    if (sec === 's1') {
      return {
        tab: 1,
        l1: 'Dağıtım Oranı = <strong>Dağıtılacak Ortak Gider Tutarı ÷ İlgili Dağıtım Anahtarı Toplamı</strong>.',
        l2: 'Üst panelde 1. sekmede mavi vurgulanan ortak gider tutarlarını ve anahtar tablosunun <strong>Toplam</strong> satırını kullanın.'
      };
    }
    if (sec === 's2') {
      return {
        tab: 1,
        l1: app.directRows.length > 0
          ? 'Ortak Gider Payı = <strong>Ölçü Değeri × Dağıtım Oranı</strong>. Sütun toplamı = <strong>Doğrudan Yüklenen Giderler + Ortak Gider Payları</strong>.'
          : 'Her ortak gider payı = <strong>Ölçü Değeri × Dağıtım Oranı</strong>. Satır toplamı ilgili ortak gider tutarına eşit olmalıdır.',
        l2: 'Anahtar değeri olmayan (—) gider yerlerine pay yazılmaz. Hücre yanındaki <strong>×</strong> butonu 1. Adım oranını doğrudan çarpar.'
      };
    }
    return {
      tab: 2,
      l1: 'Üretim Maliyeti = Esas Üretim (10) + Yardımcı Üretim/Hizmet (20/30). Dönem Giderleri (60, 70, 80) üretim maliyetine <strong>dahil edilmez</strong>.',
      l2: 'Üst panelde 2. sekmede 2. Adım\'da girdiğiniz gider yeri toplamlarının canlı özeti yer alır. GÜG = Üretim Maliyeti − Direkt (DİMMG + DİG).'
    };
  }

  /* ===== HATA TEŞHİSİ (A5) ===== */
  function diagnose(app, state, evalMap) {
    const out = [];

    // 1. Adım teşhisleri
    app.common.forEach(c => {
      const denEv = evalMap[`s1_den_${c.id}`];
      if (denEv && denEv.status === 'err' && denEv.parsed.type === 'number') {
        const wrongKey = app.keys.find(k => k.id !== c.keyId && Math.abs(denEv.parsed.val - app.keyMap[k.id].total) < 0.01);
        if (wrongKey) {
          out.push({
            sec: 's1', targetId: `s1_den_${c.id}`,
            msg: `${c.name} için ${wrongKey.label} toplamını yazdınız; bu gider ${c.keyObj.label} (${formatAcc(c.keyObj.total)} ${c.keyObj.unit}) ölçüsüne göre dağıtılır.`
          });
        }
      }
      const rateEv = evalMap[`s1_rate_${c.id}`];
      if (rateEv && rateEv.status === 'err' && rateEv.parsed.type === 'number') {
        const inv = c.keyObj.total / c.amount;
        if (Math.abs(rateEv.parsed.val - inv) < 0.005 && Math.abs(inv - c.rate) > 0.01) {
          out.push({
            sec: 's1', targetId: `s1_rate_${c.id}`,
            msg: `${c.name} için pay ve paydayı ters böldünüz. Doğrusu: Gider (${formatAcc(c.amount)}) ÷ Anahtar Toplamı (${formatAcc(c.keyObj.total)}).`
          });
        }
      }
    });

    // 2. Adım teşhisleri: Doğrudan gideri sütun toplamına eklemeyi unutma
    if (app.directRows.length > 0) {
      app.depts.forEach((d, di) => {
        const ev = evalMap[`s2_tot_${di}`];
        if (ev && ev.status === 'err' && ev.parsed.type === 'number' && app.directPerDept[di] > 0) {
          if (Math.abs(ev.parsed.val - app.commonPerDept[di]) < 0.01 && app.commonPerDept[di] > 0) {
            out.push({
              sec: 's2', targetId: `s2_tot_${di}`,
              msg: `${d.code} ${d.name} toplamında yalnızca ortak gider paylarını yazdınız; doğrudan yüklenen ${formatAcc(app.directPerDept[di])} TL de eklenmelidir.`
            });
          }
        }
      });
    }

    // 2. Adım: Genel toplamda doğrudan gideri unutma
    const gtEv = evalMap.s2_tot_all;
    if (app.directGrand > 0 && gtEv && gtEv.status === 'err' && gtEv.parsed.type === 'number' && Math.abs(gtEv.parsed.val - app.commonGrand) < 0.01) {
      out.push({
        sec: 's2', targetId: 's2_tot_all',
        msg: `Genel toplamda yalnızca ortak giderleri (${formatAcc(app.commonGrand)} TL) topladınız; doğrudan yüklenen ${formatAcc(app.directGrand)} TL dahil edilmelidir.`
      });
    }

    // 3. Adım teşhisleri: Üretim maliyetine dönem gideri ekleme / GÜG karışıklığı
    app.questions.forEach(q => {
      const ev = evalMap[`s3_${q.id}`];
      if (!ev || ev.status !== 'err' || ev.parsed.type !== 'number') return;
      if (q.metric === 'prodSum' && app.metrics.donemSum > 0 && Math.abs(ev.parsed.val - app.grandTotal) < 0.01) {
        out.push({
          sec: 's3', targetId: `s3_${q.id}`,
          msg: `Üretim maliyetine dönem giderlerini (60/70/80) dahil ettiniz. Üretim maliyeti yalnızca 10, 20 ve 30 grubu toplamıdır (${formatAcc(app.metrics.prodSum)} TL).`
        });
      }
      if (q.metric === 'gugSum' && Math.abs(ev.parsed.val - app.metrics.prodSum) < 0.01) {
        out.push({
          sec: 's3', targetId: `s3_${q.id}`,
          msg: `GÜG yerine toplam üretim maliyetini yazdınız. Doğrusu: Üretim Maliyeti − Direkt (DİMMG + DİG).`
        });
      }
      if (q.metric === 'gugSum' && Math.abs(ev.parsed.val - app.metrics.directProdSum) < 0.01) {
        out.push({
          sec: 's3', targetId: `s3_${q.id}`,
          msg: `GÜG yerine direkt giderleri (DİMMG + DİG) yazdınız. GÜG = Üretim Maliyeti − Direkt.`
        });
      }
    });

    return out;
  }

  function getReportBalanceBadge(app) {
    const pg = parseAcc(document.getElementById('s2_tot_all')?.value);
    const isBalanced = pg.type === 'number' && Math.abs(pg.val - app.grandTotal) <= 0.01;
    return `
      <div class="stat-box">
        <div class="stat-val" style="font-size:0.9rem; color:${isBalanced ? 'var(--ok-text)' : 'var(--warn-text)'};">
          ${isBalanced ? 'Dengeli ✓' : 'Sapma Var'}
        </div>
        <div class="stat-lbl">1. Dağıtım Dengesi</div>
      </div>
    `;
  }

  function getSectionTitle(app, sec) {
    if (sec === 's1') return '1. Adım (Dağıtım Oranları)';
    if (sec === 's2') return '2. Adım (1. Dağıtım Tablosu)';
    return '3. Adım (Analiz Soruları)';
  }

  /* ===== MOTORU BAŞLAT ===== */
  createEngine({
    storageKey: 'maliyet_1_dagitim_v2',
    reportTitle: 'Giderlerin 1. Dağıtımı — Öğrenci Çözüm Raporu',
    presets: PRESETS,
    defaultAppId: 'kolay',
    compute: computeApp1,
    generateRandom: generateRandom1,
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
