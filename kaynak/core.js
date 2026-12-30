/* ============================================================================
   MaliyetCore — 2. ve 3. Dağıtım Simülatörleri için Ortak Çekirdek (v2)
   ============================================================================ */
(function(global) {
  'use strict';

  /* ===== GÜVENLİK: HTML KAÇIŞ ===== */
  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ===== AKILLI TR / EN SAYI AYRIŞTIRMA & BİÇİMLEME ===== */
  function parseAcc(raw) {
    if (raw === null || raw === undefined) return { type: 'empty', val: null };
    let s = String(raw).trim();
    if (s === '') return { type: 'empty', val: null };
    if (s === '-' || s === '—' || s === '−') return { type: 'dash', val: null };

    // % ve boşlukları temizle
    s = s.replace(/%/g, '').replace(/\s+/g, '');

    let isNeg = false;
    if (s.startsWith('(') && s.endsWith(')')) {
      isNeg = true;
      s = s.slice(1, -1);
    } else if (s.startsWith('-') || s.startsWith('−')) {
      isNeg = true;
      s = s.slice(1);
    }

    if (s === '') return { type: 'dash', val: null };

    const hasComma = s.includes(',');
    const hasDot = s.includes('.');

    if (hasComma && hasDot) {
      // Son görünen ayırıcı ondalık ayırıcıdır (TR: 15.000,50 | EN: 1,200.50)
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (hasComma) {
      // Yalnız virgül: TR ondalık (0,8 | 272,73 | 100,000)
      const commaParts = s.split(',');
      if (commaParts.length > 2) return { type: 'invalid', val: null };
      s = s.replace(',', '.');
    } else if (hasDot) {
      // Yalnız nokta: ondalık mı binlik mi ayır
      const parts = s.split('.');
      if (parts.length === 2 && (parts[0] === '0' || parts[1].length !== 3)) {
        // Ondalık nokta: 0.80, 2.5, 272.73
      } else {
        // Binlik ayırıcı: 15.000, 1.200.000
        s = s.replace(/\./g, '');
      }
    }

    const num = Number(s);
    if (!Number.isFinite(num)) return { type: 'invalid', val: null };
    const result = isNeg ? -Math.abs(num) : num;
    return { type: 'number', val: Object.is(result, -0) ? 0 : result };
  }

  function formatAcc(num, opts) {
    if (num === null || num === undefined || !Number.isFinite(num)) return '';
    if (Object.is(num, -0) || Math.abs(num) < 1e-9) {
      return (opts && opts.isPct) ? '%0' : '0';
    }
    const isRate = opts === true || Boolean(opts && opts.isRate);
    const isPct = Boolean(opts && opts.isPct);
    const isNeg = num < 0;

    let fmtOpts;
    if (isRate) {
      const needsMin = !Number.isInteger(Number(num.toFixed(4))) || Math.abs(num) < 10;
      fmtOpts = needsMin
        ? { minimumFractionDigits: 2, maximumFractionDigits: 4 }
        : { maximumFractionDigits: 4 };
    } else {
      fmtOpts = { maximumFractionDigits: 2 };
    }

    const formatted = Math.abs(num).toLocaleString('tr-TR', fmtOpts);
    const signed = isNeg ? '-' + formatted : formatted;
    return isPct ? '%' + signed : signed;
  }

  function formatInputValue(inp, num) {
    return formatAcc(num, {
      isRate: inp.dataset.rate === '1',
      isPct: inp.dataset.percent === '1'
    });
  }

  function getTolerance(inp) {
    if (inp.dataset.rate === '1') return 0.001;
    if (inp.dataset.percent === '1') return 0.05;
    return 0.01;
  }

  function isValueCorrect(val, expected, inp) {
    return Math.abs(val - expected) <= getTolerance(inp);
  }

  function isSelectInput(inp) {
    return Boolean(inp && (inp.tagName === 'SELECT' || inp.dataset.type === 'select'));
  }

  function getSelectLabel(inp, value) {
    if (!inp) return value || '—';
    const v = String(value === null || value === undefined ? '' : value);
    if (v === '') return '—';
    const opt = Array.from(inp.options || []).find(o => o.value === v);
    return opt ? opt.textContent : v;
  }

  function createEmptyAppState() {
    return {
      values: {},
      backup: {},
      shown: {},
      revealedSections: {},
      revealedCells: {},
      hintLevels: {},
      hintCount: 0,
      customRaw: null,
      questionNo: 1
    };
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /* ===== ORTAK MOTOR ===== */
  function createEngine(config) {
    const STORAGE_KEY = config.storageKey;
    const params = new URLSearchParams(global.location.search);
    const isExamMode = params.get('sinav') === '1';

    const appIds = Object.keys(config.presets);
    let currentAppId = config.defaultAppId || appIds[0];

    // URL hash üzerinden uygulama seçimi (#tekstil, #gida, #mobilya, #konfeksiyon)
    const hashId = (global.location.hash || '').replace(/^#/, '').trim();
    if (hashId && config.presets[hashId]) {
      currentAppId = hashId;
    }

    const store = {
      apps: {},
      studentName: '',
      studentClass: '',
      currentAppId
    };

    function ensureAppState(appId) {
      if (!store.apps[appId]) store.apps[appId] = createEmptyAppState();
      const s = store.apps[appId];
      if (!s.values || typeof s.values !== 'object') s.values = {};
      if (!s.backup || typeof s.backup !== 'object') s.backup = {};
      if (!s.shown || typeof s.shown !== 'object') s.shown = {};
      if (!s.revealedSections || typeof s.revealedSections !== 'object') s.revealedSections = {};
      if (!s.revealedCells || typeof s.revealedCells !== 'object') s.revealedCells = {};
      if (!s.hintLevels || typeof s.hintLevels !== 'object') s.hintLevels = {};
      if (typeof s.hintCount !== 'number') s.hintCount = 0;
      if (typeof s.questionNo !== 'number') s.questionNo = 1;
      return s;
    }

    appIds.forEach(ensureAppState);

    function loadStorage() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.apps && typeof parsed.apps === 'object') {
            appIds.forEach(id => {
              if (parsed.apps[id]) {
                store.apps[id] = Object.assign(createEmptyAppState(), parsed.apps[id]);
                ensureAppState(id);
              }
            });
          }
          if (typeof parsed.studentName === 'string') store.studentName = parsed.studentName;
          if (typeof parsed.studentClass === 'string') store.studentClass = parsed.studentClass;
          if (!hashId && parsed.currentAppId && config.presets[parsed.currentAppId]) {
            currentAppId = parsed.currentAppId;
          }
        }
      } catch (e) {
        /* localStorage kullanılamıyor */
      }
    }

    function saveStorage() {
      try {
        store.currentAppId = currentAppId;
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      } catch (e) {
        /* localStorage kullanılamıyor */
      }
    }

    function getActiveState() {
      return ensureAppState(currentAppId);
    }

    function getActiveApp() {
      const s = getActiveState();
      const raw = s.customRaw ? s.customRaw : config.presets[currentAppId];
      return config.compute(raw);
    }

    /* ===== TOAST ===== */
    let toastTimer = null;
    function showToast(msg) {
      const el = document.getElementById('toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
    }

    /* ===== LAYOUT / DİNAMİK YAPIŞKAN ÖLÇÜMÜ (H7) ===== */
    let drawerPinned = false;
    let drawerAutoCollapsed = false;
    let lastAutoToggleAt = 0;
    let isProgrammaticFocus = false;

    function measureLayout() {
      const root = document.documentElement;
      const topBar = document.getElementById('topBar');
      const drawerCard = document.getElementById('drawerCard');
      const isMobile = global.innerWidth <= 768;

      if (topBar) {
        const h = Math.ceil(topBar.getBoundingClientRect().height);
        root.style.setProperty('--topbar-h', (isMobile ? 0 : h) + 'px');
      }
      if (drawerCard) {
        const dh = Math.ceil(drawerCard.getBoundingClientRect().height);
        if (isMobile) {
          root.style.setProperty('--sheet-h', dh + 'px');
          root.style.setProperty('--drawer-h', '0px');
        } else {
          root.style.setProperty('--drawer-h', dh + 'px');
          root.style.setProperty('--sheet-h', '0px');
        }
      }
    }

    function setDrawerCollapsed(collapsed, opts) {
      const drawerCard = document.getElementById('drawerCard');
      const btn = document.getElementById('btnDrawerToggle');
      if (!drawerCard || !btn) return;
      drawerCard.classList.toggle('collapsed', collapsed);
      btn.textContent = collapsed ? 'Verileri Göster' : 'Verileri Gizle';
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      if (opts && opts.manual) {
        drawerPinned = !collapsed;
        drawerAutoCollapsed = false;
      }
      global.requestAnimationFrame(measureLayout);
    }

    function initLayoutObservers() {
      const topBar = document.getElementById('topBar');
      const drawerCard = document.getElementById('drawerCard');
      let wasMobile = global.innerWidth <= 768;
      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => measureLayout());
        if (topBar) ro.observe(topBar);
        if (drawerCard) ro.observe(drawerCard);
      }
      global.addEventListener('resize', () => {
        const nowMobile = global.innerWidth <= 768;
        if (!wasMobile && nowMobile) {
          setDrawerCollapsed(true);
        }
        wasMobile = nowMobile;
        measureLayout();
      });
      global.addEventListener('scroll', () => {
        if (global.innerWidth <= 768) return;
        const card = document.getElementById('drawerCard');
        if (!card) return;
        const now = Date.now();
        if (now - lastAutoToggleAt < 400) return;

        const maxScroll = Math.max(0, document.documentElement.scrollHeight - global.innerHeight);
        if (global.scrollY > 280 && maxScroll > 420) {
          if (!card.classList.contains('collapsed') && !drawerPinned) {
            lastAutoToggleAt = now;
            setDrawerCollapsed(true);
            drawerAutoCollapsed = true;
          }
        } else if (global.scrollY <= 10 && drawerAutoCollapsed) {
          lastAutoToggleAt = now;
          setDrawerCollapsed(false);
          drawerAutoCollapsed = false;
        }
      }, { passive: true });

      // Mobilde ilk açılışta alt çekmece kapalı başlasın
      if (global.innerWidth <= 768) {
        setDrawerCollapsed(true);
      }
      measureLayout();
    }

    /* ===== SEKMELER & VERİ ÇEKMECESİ ===== */
    function switchTab(no) {
      const b1 = document.getElementById('tabBtn1');
      const b2 = document.getElementById('tabBtn2');
      const p1 = document.getElementById('tabPane1');
      const p2 = document.getElementById('tabPane2');
      if (!b1 || !b2 || !p1 || !p2) return;
      b1.classList.toggle('active', no === 1);
      b2.classList.toggle('active', no === 2);
      b1.setAttribute('aria-selected', no === 1 ? 'true' : 'false');
      b2.setAttribute('aria-selected', no === 2 ? 'true' : 'false');
      p1.classList.toggle('active', no === 1);
      p2.classList.toggle('active', no === 2);
      global.requestAnimationFrame(measureLayout);
    }

    function updateAppTabsUI() {
      document.querySelectorAll('.app-tab').forEach(btn => {
        const isActive = btn.dataset.app === currentAppId;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      const s = getActiveState();
      const qBadge = document.getElementById('questionBadge');
      const btnRestore = document.getElementById('btnRestorePreset');
      if (qBadge) {
        if (s.customRaw) {
          qBadge.textContent = `Rastgele Soru #${s.questionNo}`;
          qBadge.classList.add('random');
        } else {
          qBadge.textContent = 'Varsayılan Soru';
          qBadge.classList.remove('random');
        }
      }
      if (btnRestore) {
        btnRestore.style.display = s.customRaw ? 'inline-flex' : 'none';
      }
    }

    /* ===== DEĞER KAYDET / YÜKLE ===== */
    function saveCurrentInputs() {
      const s = getActiveState();
      document.querySelectorAll('#worksheetMain .ans-input').forEach(inp => {
        s.values[inp.id] = inp.value;
      });
      saveStorage();
    }

    function restoreCurrentInputs() {
      const s = getActiveState();
      document.querySelectorAll('#worksheetMain .ans-input').forEach(inp => {
        if (s.values[inp.id] !== undefined) {
          inp.value = s.values[inp.id];
        }
        const secEl = inp.closest('[data-sec]');
        const sec = secEl ? secEl.dataset.sec : '';
        if (s.shown[sec] || s.revealedCells[inp.id]) {
          inp.classList.add('is-revealed');
        }
      });
    }

    /* ===== ERİŞİLEBİLİRLİK (H9) ===== */
    function enhanceAccessibility() {
      document.querySelectorAll('#worksheetMain .ans-input').forEach(inp => {
        if (!inp.getAttribute('aria-label') && inp.dataset.label) {
          inp.setAttribute('aria-label', inp.dataset.label);
        }
        if (!isSelectInput(inp)) {
          inp.setAttribute('inputmode', 'decimal');
        }
      });
    }

    /* ===== İPUCU & ÇÖZÜM BUTONLARINI SENKRONLA ===== */
    function renderHintBox(sec) {
      const app = getActiveApp();
      const s = getActiveState();
      const level = s.hintLevels[sec] || 0;
      const box = document.getElementById('hintBox_' + sec);
      if (!box) return;
      if (isExamMode || level <= 0) {
        box.hidden = true;
        box.innerHTML = '';
        return;
      }
      const hints = config.getHints(app, sec) || {};
      const lines = [];
      if (level >= 1 && hints.l1) {
        lines.push(`<p><span class="hint-tag">İpucu 1 (Formül):</span>${hints.l1}</p>`);
      }
      if (level >= 2 && hints.l2) {
        lines.push(`<p><span class="hint-tag">İpucu 2 (Veri):</span>${hints.l2}</p>`);
      }
      if (level >= 3) {
        lines.push(`<p><span class="hint-tag">İpucu 3 (Adım):</span>Sıradaki boş veya yanlış hücre mor kesik çerçeveyle dolduruldu. Tekrar tıklayarak bir hücre daha açabilirsiniz.</p>`);
      }
      box.innerHTML = lines.join('');
      box.hidden = lines.length === 0;
    }

    function syncSectionButtons() {
      const app = getActiveApp();
      const s = getActiveState();
      config.getSectionOrder(app).forEach(sec => {
        const btnSolve = document.getElementById('btnSolve_' + sec);
        if (btnSolve) {
          const isShown = Boolean(s.shown[sec]);
          btnSolve.textContent = isShown ? 'Çözümü Gizle' : 'Çözümü Göster';
          btnSolve.classList.toggle('shown', isShown);
        }
        const btnHint = document.getElementById('btnHint_' + sec);
        if (btnHint) {
          const lvl = s.hintLevels[sec] || 0;
          btnHint.classList.remove('lvl-1', 'lvl-2', 'lvl-3');
          if (lvl > 0) btnHint.classList.add('lvl-' + Math.min(lvl, 3));
          btnHint.textContent = lvl === 0 ? 'İpucu' : (lvl >= 3 ? 'İpucu (3/3) +' : `İpucu (${lvl}/3)`);
        }
        renderHintBox(sec);
      });
    }

    /* ===== ÇÖZÜMÜ GÖSTER / GİZLE (H2, H3, H5) ===== */
    function toggleSolution(sec) {
      if (isExamMode) {
        showToast('Sınav modunda çözüm gösterilemez.');
        return;
      }
      const s = getActiveState();
      const secEl = document.querySelector(`[data-sec="${sec}"]`);
      if (!secEl) return;
      const inputs = Array.from(secEl.querySelectorAll('.ans-input'));

      if (!s.shown[sec]) {
        // Önce mevcut öğrenci cevaplarını yedekle
        const snap = {};
        inputs.forEach(inp => { snap[inp.id] = inp.value; });
        s.backup[sec] = snap;
        s.shown[sec] = true;
        s.revealedSections[sec] = true;

        inputs.forEach(inp => {
          if (isSelectInput(inp)) {
            inp.value = inp.dataset.expected || '';
          } else {
            inp.value = formatInputValue(inp, Number(inp.dataset.expected));
          }
          inp.classList.remove('is-correct', 'is-wrong', 'is-empty');
          inp.classList.add('is-revealed');
        });
        showToast('Çözüm gösterildi. Bu adım raporda "Çözüm görüntülendi" olarak işaretlenir.');
      } else {
        // Öğrencinin önceki cevaplarını geri yükle
        s.shown[sec] = false;
        const snap = s.backup[sec] || {};
        inputs.forEach(inp => {
          inp.value = snap[inp.id] !== undefined ? snap[inp.id] : '';
          inp.classList.remove('is-correct', 'is-wrong', 'is-empty');
          inp.classList.toggle('is-revealed', Boolean(s.revealedCells[inp.id]));
        });
        delete s.backup[sec];
        showToast('Çözüm gizlendi; önceki cevaplarınız geri yüklendi.');
      }

      saveCurrentInputs();
      syncSectionButtons();
      const app = getActiveApp();
      config.syncLiveSummary(app);
      config.updateBalanceStrip(app);
      updateScorePillFromState();
    }

    /* ===== 3 KADEMELİ İPUCU (A4) ===== */
    function triggerHint(sec) {
      if (isExamMode) {
        showToast('Sınav modunda ipucu kullanılamaz.');
        return;
      }
      const app = getActiveApp();
      const s = getActiveState();
      const prev = s.hintLevels[sec] || 0;
      const next = Math.min(prev + 1, 3);
      s.hintLevels[sec] = next;
      s.hintCount = (s.hintCount || 0) + 1;

      if (next === 2) {
        const hints = config.getHints(app, sec) || {};
        if (hints.tab) switchTab(hints.tab);
        const drawerCard = document.getElementById('drawerCard');
        if (drawerCard && drawerCard.classList.contains('collapsed')) {
          setDrawerCollapsed(false);
        }
        if (config.updateSpotlight) config.updateSpotlight(app, sec);
        showToast('İlgili veriler üst panelde vurgulandı.');
      } else if (next === 3) {
        const secEl = document.querySelector(`[data-sec="${sec}"]`);
        if (secEl) {
          const inputs = Array.from(secEl.querySelectorAll('.ans-input'));
          const target = inputs.find(inp => {
            if (isSelectInput(inp)) return inp.value !== (inp.dataset.expected || '');
            const p = parseAcc(inp.value);
            if (p.type !== 'number') return true;
            return !isValueCorrect(p.val, Number(inp.dataset.expected), inp);
          });
          if (target) {
            if (isSelectInput(target)) {
              target.value = target.dataset.expected || '';
            } else {
              target.value = formatInputValue(target, Number(target.dataset.expected));
            }
            s.revealedCells[target.id] = true;
            target.classList.remove('is-correct', 'is-wrong', 'is-empty');
            target.classList.add('is-revealed');
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target.focus({ preventScroll: true });
            showToast(`"${target.dataset.label || target.id}" hücresi dolduruldu (yardımlı).`);
          } else {
            showToast('Bu adımdaki tüm hücreler zaten doğru.');
          }
        }
      } else {
        showToast('Formül ipucu açıldı.');
      }

      saveCurrentInputs();
      syncSectionButtons();
      config.syncLiveSummary(app);
      config.updateBalanceStrip(app);
    }

    /* ===== DEĞERLENDİRME & HATA TEŞHİSİ (H3, H4, H9, A5, C2) ===== */
    function updateScorePillFromState() {
      const pill = document.getElementById('scorePill');
      if (!pill || !pill.classList.contains('show')) return;
      // Mevcut sonuçları yenile
      evaluateAll(false);
    }

    function evaluateAll(scrollToFirst) {
      const app = getActiveApp();
      const s = getActiveState();
      const inputs = Array.from(document.querySelectorAll('#worksheetMain .ans-input'));

      let correct = 0;
      let wrong = 0;
      let empty = 0;
      let revealed = 0;
      const rows = [];
      const evalMap = {};
      const secStats = {};

      config.getSectionOrder(app).forEach(sec => {
        secStats[sec] = { total: 0, ok: 0, err: 0, empty: 0, revealed: 0 };
      });

      inputs.forEach(inp => {
        const secEl = inp.closest('[data-sec]');
        const sec = secEl ? secEl.dataset.sec : '';
        const isSel = isSelectInput(inp);
        const expectedRaw = inp.dataset.expected;
        const expected = isSel ? expectedRaw : Number(expectedRaw);
        const p = isSel ? { type: inp.value ? 'select' : 'empty', val: inp.value } : parseAcc(inp.value);
        const isRev = Boolean(s.revealedSections[sec] || s.revealedCells[inp.id]);

        inp.classList.remove('is-correct', 'is-wrong', 'is-empty', 'is-revealed');

        let status;
        if (isRev) {
          status = 'revealed';
          revealed++;
          inp.classList.add('is-revealed');
        } else if (isSel) {
          if (!inp.value) {
            status = 'empty';
            empty++;
            inp.classList.add('is-empty');
          } else if (inp.value === expectedRaw) {
            status = 'ok';
            correct++;
            inp.classList.add('is-correct');
          } else {
            status = 'err';
            wrong++;
            inp.classList.add('is-wrong');
          }
        } else if (p.type === 'empty') {
          status = 'empty';
          empty++;
          inp.classList.add('is-empty');
        } else if (p.type === 'number' && isValueCorrect(p.val, expected, inp)) {
          status = 'ok';
          correct++;
          inp.classList.add('is-correct');
        } else {
          status = 'err';
          wrong++;
          inp.classList.add('is-wrong');
        }

        if (secStats[sec]) {
          secStats[sec].total++;
          secStats[sec][status]++;
        }

        evalMap[inp.id] = { id: inp.id, sec, status, parsed: p, expected, raw: inp.value, inp, isSelect: isSel };

        const expText = isSel ? getSelectLabel(inp, expectedRaw) : formatInputValue(inp, expected);
        const userText = isSel
          ? getSelectLabel(inp, inp.value)
          : (p.type === 'number' ? formatInputValue(inp, p.val) : (inp.value.trim() || '—'));

        rows.push({
          id: inp.id,
          sec,
          label: inp.dataset.label || inp.id,
          userText,
          expectedText: expText,
          status,
          diagNote: ''
        });
      });

      // Bölüm ilerleme rozetleri (C2)
      Object.keys(secStats).forEach(sec => {
        const st = secStats[sec];
        const badge = document.getElementById('prog_' + sec);
        if (!badge) return;
        badge.classList.add('show');
        badge.classList.remove('perfect', 'partial');
        if (st.ok === st.total && st.total > 0) {
          badge.textContent = `${st.ok}/${st.total} doğru ✓`;
          badge.classList.add('perfect');
        } else if (st.revealed > 0 && st.ok + st.revealed === st.total) {
          badge.textContent = `${st.ok}/${st.total} bağımsız · ${st.revealed} yardımlı`;
          badge.classList.add('partial');
        } else {
          badge.textContent = `${st.ok}/${st.total} doğru`;
          if (st.ok > 0) badge.classList.add('partial');
        }
      });

      // Hata teşhisleri (A5)
      const diags = config.diagnose ? (config.diagnose(app, s, evalMap) || []) : [];
      const diagBySec = {};
      const diagById = {};
      diags.forEach(d => {
        if (!diagBySec[d.sec]) diagBySec[d.sec] = [];
        diagBySec[d.sec].push(d);
        if (d.targetId) diagById[d.targetId] = d.plain || d.msg;
      });

      rows.forEach(r => {
        if (diagById[r.id]) r.diagNote = diagById[r.id];
      });

      config.getSectionOrder(app).forEach(sec => {
        const box = document.getElementById('diagBox_' + sec);
        if (!box) return;
        const list = diagBySec[sec] || [];
        if (list.length === 0) {
          box.hidden = true;
          box.innerHTML = '';
        } else {
          box.hidden = false;
          box.innerHTML = `<strong>Hata Teşhisi:</strong><ul>${list.map(d => {
            const link = d.targetId
              ? ` <button type="button" class="diag-link" data-action="focus-cell" data-target="${escapeHtml(d.targetId)}">Hücreye git →</button>`
              : '';
            return `<li>${escapeHtml(d.msg)}${link}</li>`;
          }).join('')}</ul>`;
        }
      });

      // Üst puan rozeti
      const total = inputs.length;
      const pill = document.getElementById('scorePill');
      if (pill) {
        pill.classList.add('show');
        pill.classList.toggle('perfect', correct === total && total > 0);
        pill.textContent = revealed > 0
          ? `${correct}/${total} Doğru · ${revealed} Yardımlı`
          : `${correct}/${total} Doğru`;
      }

      config.updateBalanceStrip(app);

      // İlk yanlış veya boş hücreye kaydır (C2) — renk/durum sınıfını silmeden odakla
      if (scrollToFirst) {
        const firstWrong = document.querySelector('#worksheetMain .ans-input.is-wrong');
        const firstEmpty = document.querySelector('#worksheetMain .ans-input.is-empty');
        const focusEl = firstWrong || firstEmpty;
        if (focusEl) {
          focusEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          isProgrammaticFocus = true;
          focusEl.focus({ preventScroll: true });
          isProgrammaticFocus = false;
        } else if (correct === total && revealed === 0) {
          showToast('Tebrikler! Tüm alanlar doğru.');
        }
      }

      return { correct, wrong, empty, revealed, total, rows, diags, secStats };
    }

    /* ===== RAPOR MODAL & YAZDIRMA (H3, H8, H9, C4) ===== */
    let lastFocusedBeforeModal = null;

    function buildSnapshotHtml(evalMap) {
      const main = document.getElementById('worksheetMain');
      if (!main) return '';
      const clone = main.cloneNode(true);

      // Gereksiz etkileşim öğelerini temizle
      clone.querySelectorAll('.op-btn, .sign-btn, .card-actions, .hint-box, .diag-box, .mobile-scroll-hint, .continuity-bar').forEach(el => el.remove());

      // Input ve select öğelerini statik span'a çevir
      clone.querySelectorAll('.ans-input').forEach(inp => {
        const ev = evalMap[inp.id];
        const span = document.createElement('span');
        span.className = 'snap-val';
        if (ev) {
          span.classList.add(ev.status);
          if (ev.isSelect) {
            span.textContent = getSelectLabel(inp, ev.raw);
          } else {
            span.textContent = ev.parsed.type === 'number'
              ? formatInputValue(inp, ev.parsed.val)
              : (ev.raw.trim() || '—');
          }
        } else {
          span.textContent = isSelectInput(inp) ? getSelectLabel(inp, inp.value) : (inp.value || '—');
        }
        inp.replaceWith(span);
      });

      return `<div class="snapshot">${clone.innerHTML}</div>`;
    }

    function openReport() {
      const app = getActiveApp();
      const s = getActiveState();
      const res = evaluateAll(false);
      const evalMap = {};
      document.querySelectorAll('#worksheetMain .ans-input').forEach(inp => {
        const secEl = inp.closest('[data-sec]');
        const sec = secEl ? secEl.dataset.sec : '';
        const isSel = isSelectInput(inp);
        const isRev = Boolean(s.revealedSections[sec] || s.revealedCells[inp.id]);
        if (isSel) {
          const status = isRev ? 'revealed' : (!inp.value ? 'empty' : (inp.value === (inp.dataset.expected || '') ? 'ok' : 'err'));
          evalMap[inp.id] = { status, parsed: { type: inp.value ? 'select' : 'empty', val: inp.value }, raw: inp.value, isSelect: true };
        } else {
          const expected = Number(inp.dataset.expected);
          const p = parseAcc(inp.value);
          const status = isRev ? 'revealed' : (p.type === 'empty' ? 'empty' : (p.type === 'number' && isValueCorrect(p.val, expected, inp) ? 'ok' : 'err'));
          evalMap[inp.id] = { status, parsed: p, raw: inp.value, isSelect: false };
        }
      });

      const sNameRaw = (document.getElementById('studentName')?.value || '').trim();
      const sClassRaw = (document.getElementById('studentClass')?.value || '').trim();
      const sName = escapeHtml(sNameRaw || 'Belirtilmedi');
      const sClass = escapeHtml(sClassRaw || 'Belirtilmedi');
      const pct = res.total > 0 ? Math.round((res.correct / res.total) * 100) : 0;
      const nowStr = new Date().toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });

      const revealedSecs = config.getSectionOrder(app).filter(sec => s.revealedSections[sec]);
      const revCellCount = Object.keys(s.revealedCells).filter(k => s.revealedCells[k]).length;
      const hasAid = revealedSecs.length > 0 || revCellCount > 0 || s.hintCount > 0;

      const aidNotes = [];
      if (revealedSecs.length > 0) {
        const names = revealedSecs.map(sec => config.getSectionTitle ? config.getSectionTitle(app, sec) : sec).join(', ');
        aidNotes.push(`Çözüm görüntülendi (${escapeHtml(names)}) — bu alanlar bağımsız başarı puanına dahil edilmedi.`);
      }
      if (revCellCount > 0) {
        aidNotes.push(`İpucu ile açılan hücre: ${revCellCount}.`);
      }
      if (s.hintCount > 0) {
        aidNotes.push(`Kullanılan ipucu: ${s.hintCount}.`);
      }

      const balExtra = config.getReportBalanceBadge ? config.getReportBalanceBadge(app) : '';
      const qText = s.customRaw ? `Rastgele Soru #${s.questionNo}` : 'Varsayılan Soru';

      const reportEl = document.getElementById('reportContent');
      reportEl.innerHTML = `
        <div class="report-header">
          <div>
            <div style="font-size:1.05rem; font-weight:700; color:var(--ink-primary);">${escapeHtml(config.reportTitle)}</div>
            <div style="font-size:0.84rem; color:var(--ink-secondary);">${escapeHtml(app.name)} (${escapeHtml(app.sector)}) · ${escapeHtml(qText)}${isExamMode ? ' · Sınav Modu' : ''}</div>
          </div>
          <div class="report-meta" style="text-align:right;">
            <div><strong>Adı Soyadı:</strong> ${sName}</div>
            <div><strong>Sınıf / No:</strong> ${sClass} · <strong>Tarih:</strong> ${escapeHtml(nowStr)}</div>
          </div>
        </div>

        <div class="report-stats">
          <div class="stat-box">
            <div class="stat-val" style="color:var(--ok-text);">${res.correct}</div>
            <div class="stat-lbl">Bağımsız Doğru</div>
          </div>
          <div class="stat-box">
            <div class="stat-val" style="color:var(--err-text);">${res.wrong}</div>
            <div class="stat-lbl">Yanlış</div>
          </div>
          <div class="stat-box">
            <div class="stat-val" style="color:var(--ink-muted);">${res.empty}</div>
            <div class="stat-lbl">Boş</div>
          </div>
          ${res.revealed > 0 ? `
          <div class="stat-box">
            <div class="stat-val" style="color:#6D28D9;">${res.revealed}</div>
            <div class="stat-lbl">Yardımlı / Çözüm</div>
          </div>` : ''}
          <div class="stat-box">
            <div class="stat-val" style="color:var(--accent);">%${pct}</div>
            <div class="stat-lbl">Bağımsız Başarı</div>
          </div>
          ${balExtra}
        </div>

        ${hasAid ? `<div class="report-help warn"><strong>Yardım / Çözüm Kaydı:</strong> ${aidNotes.join(' ')}</div>` : ''}

        <h4 class="report-section-title">Çalışma Kâğıdı ve Tablolar</h4>
        ${buildSnapshotHtml(evalMap)}

        <h4 class="report-section-title">Alan Bazlı Değerlendirme Dökümü</h4>
        <div class="table-wrap">
          <table class="acc-table">
            <thead>
              <tr>
                <th class="left">İşlem / Tablo Alanı</th>
                <th>Öğrenci Cevabı</th>
                <th>Doğru Cevap</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              ${res.rows.map(r => `
                <tr>
                  <td class="left">${escapeHtml(r.label)}${r.diagNote ? `<span class="diag-note">${escapeHtml(r.diagNote)}</span>` : ''}</td>
                  <td class="num-cell">${escapeHtml(r.userText)}</td>
                  <td class="num-cell">${escapeHtml(r.expectedText)}</td>
                  <td class="center">
                    ${r.status === 'ok'
                      ? '<span class="status-tag ok">✓ Doğru</span>'
                      : r.status === 'revealed'
                        ? '<span class="status-tag revealed">◉ Çözüm görüntülendi</span>'
                        : r.status === 'err'
                          ? '<span class="status-tag err">✗ Yanlış</span>'
                          : '<span class="status-tag empty">○ Boş</span>'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      lastFocusedBeforeModal = document.activeElement;
      document.body.classList.add('report-open');
      const modal = document.getElementById('reportModal');
      modal.classList.add('open');
      const closeBtn = modal.querySelector('[data-action="close-report"]');
      if (closeBtn) closeBtn.focus();
    }

    function closeReport() {
      const modal = document.getElementById('reportModal');
      if (!modal || !modal.classList.contains('open')) return;
      modal.classList.remove('open');
      document.body.classList.remove('report-open');
      if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
        lastFocusedBeforeModal.focus();
      }
      lastFocusedBeforeModal = null;
    }

    function printReport(orientation) {
      let styleEl = document.getElementById('printPageStyle');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'printPageStyle';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = orientation === 'landscape'
        ? '@page { size: A4 landscape; margin: 10mm; }'
        : '@page { size: A4 portrait; margin: 12mm; }';
      global.print();
    }

    /* ===== SATIR-İÇİ HESAPLAMA ARAÇLARI ===== */
    function setCalculatedValue(resId, value, isRate) {
      const target = document.getElementById(resId);
      if (!target) return;
      const opts = { isRate: Boolean(isRate) || target.dataset.rate === '1', isPct: target.dataset.percent === '1' };
      target.value = formatAcc(value, opts);
      target.classList.remove('is-correct', 'is-wrong', 'is-empty');
      saveCurrentInputs();
      const app = getActiveApp();
      config.syncLiveSummary(app);
      config.updateBalanceStrip(app);
    }

    function doDivide(aId, bId, resId, isRate) {
      const a = parseAcc(document.getElementById(aId)?.value);
      const b = parseAcc(document.getElementById(bId)?.value);
      if (a.type !== 'number' || b.type !== 'number') {
        showToast('Önce bölünecek sayıları yazın.');
        return;
      }
      if (b.val === 0) {
        showToast('Sıfıra bölünemez.');
        return;
      }
      setCalculatedValue(resId, Number((a.val / b.val).toFixed(4)), isRate);
    }

    function doMultiply(aId, bId, resId) {
      const a = parseAcc(document.getElementById(aId)?.value);
      const b = parseAcc(document.getElementById(bId)?.value);
      if (a.type !== 'number' || b.type !== 'number') {
        showToast('Önce dağıtım anahtarı ve oranı yazın.');
        return;
      }
      setCalculatedValue(resId, Number((a.val * b.val).toFixed(2)), false);
    }

    function doMulConst(constVal, bId, resId) {
      const k = Number(constVal);
      const b = parseAcc(document.getElementById(bId)?.value);
      if (!Number.isFinite(k)) return;
      if (b.type !== 'number') {
        showToast('Önce 1. Adımda ilgili dağıtım oranını hesaplayın.');
        return;
      }
      setCalculatedValue(resId, Number((k * b.val).toFixed(2)), false);
    }

    function doSum(ids, resId, baseRaw) {
      const baseNum = (baseRaw !== undefined && baseRaw !== '') ? Number(baseRaw) : 0;
      const hasBase = Number.isFinite(baseNum) && baseNum !== 0;
      let sum = hasBase ? baseNum : 0;
      let hasNum = false;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const p = parseAcc(el.value);
        if (p.type === 'number') {
          sum += p.val;
          hasNum = true;
        }
      }
      if (!hasNum && !(ids.length === 0 && hasBase)) {
        showToast('Önce toplanacak hücrelere sayı yazın.');
        return;
      }
      setCalculatedValue(resId, Number(sum.toFixed(2)), false);
    }

    function doPercent(partId, totalId, resId) {
      const a = parseAcc(document.getElementById(partId)?.value);
      const b = parseAcc(document.getElementById(totalId)?.value);
      if (a.type !== 'number' || b.type !== 'number') {
        showToast('Önce pay ve toplam tutarı yazın.');
        return;
      }
      if (b.val === 0) {
        showToast('Toplam tutar sıfır olamaz.');
        return;
      }
      const pct = Number(((a.val / b.val) * 100).toFixed(2));
      setCalculatedValue(resId, pct, false);
    }

    function doNegate(targetId) {
      const inp = document.getElementById(targetId);
      if (!inp) return;
      const p = parseAcc(inp.value);
      if (p.type === 'number') {
        inp.value = formatInputValue(inp, -p.val);
        inp.classList.remove('is-correct', 'is-wrong', 'is-empty');
        saveCurrentInputs();
        const app = getActiveApp();
        config.syncLiveSummary(app);
        config.updateBalanceStrip(app);
      } else if (inp.value.trim() === '-') {
        inp.value = '';
        inp.focus();
      } else {
        inp.value = '-';
        inp.focus();
      }
    }

    /* ===== UYGULAMA RENDER & DEĞİŞİM ===== */
    function renderCurrentApp() {
      const app = getActiveApp();
      const s = getActiveState();
      config.renderRefTable(app);
      config.renderLiveSummary(app);
      config.renderWorksheet(app, s, { isExamMode, escapeHtml, formatAcc });
      restoreCurrentInputs();
      enhanceAccessibility();
      bindInputEvents();
      syncSectionButtons();
      config.syncLiveSummary(app);
      config.updateBalanceStrip(app);
      updateAppTabsUI();
      const pill = document.getElementById('scorePill');
      if (pill) pill.classList.remove('show', 'perfect');
      global.requestAnimationFrame(measureLayout);
    }

    function switchApp(appId) {
      if (!config.presets[appId] || appId === currentAppId) return;
      saveCurrentInputs();
      currentAppId = appId;
      saveStorage();
      switchTab(1);
      renderCurrentApp();
      showToast(`${getActiveApp().name} yüklendi.`);
    }

    function resetCurrentApp(keepCustom) {
      const s = getActiveState();
      const prevCustom = keepCustom ? s.customRaw : null;
      const prevNo = keepCustom ? s.questionNo : 1;
      store.apps[currentAppId] = createEmptyAppState();
      if (keepCustom && prevCustom) {
        store.apps[currentAppId].customRaw = prevCustom;
        store.apps[currentAppId].questionNo = prevNo;
      }
      saveStorage();
      if (config.updateSpotlight) config.updateSpotlight(getActiveApp(), null);
      renderCurrentApp();
    }

    function newRandomQuestion() {
      if (!config.generateRandom) return;
      const s = getActiveState();
      const baseRaw = config.presets[currentAppId];
      const nextNo = (s.customRaw ? s.questionNo : 1) + 1;
      const raw = config.generateRandom(currentAppId, cloneData(baseRaw));
      store.apps[currentAppId] = createEmptyAppState();
      store.apps[currentAppId].customRaw = raw;
      store.apps[currentAppId].questionNo = nextNo;
      saveStorage();
      switchTab(1);
      renderCurrentApp();
      showToast(`Yeni rastgele soru (#${nextNo}) oluşturuldu.`);
    }

    /* ===== GİRİŞ OLAYLARI ===== */
    function bindInputEvents() {
      const inputs = Array.from(document.querySelectorAll('#worksheetMain .ans-input'));
      inputs.forEach((inp, idx) => {
        const isSel = isSelectInput(inp);

        inp.addEventListener('focus', () => {
          if (!isProgrammaticFocus) {
            inp.classList.remove('is-correct', 'is-wrong', 'is-empty');
          }
          if (!isSel) {
            const p = parseAcc(inp.value);
            if (p.type === 'number') {
              // H1: Her zaman Türkçe virgüllü ondalık yaz
              inp.value = String(p.val).replace('.', ',');
            }
          }
          const secEl = inp.closest('[data-sec]');
          if (secEl) {
            const sec = secEl.dataset.sec;
            const app = getActiveApp();
            const hints = config.getHints ? (config.getHints(app, sec) || {}) : {};
            if (hints.tab) switchTab(hints.tab);
            if (config.updateSpotlight) config.updateSpotlight(app, sec);
          }
        });

        if (isSel) {
          inp.addEventListener('change', () => {
            const s = getActiveState();
            const secEl = inp.closest('[data-sec]');
            const sec = secEl ? secEl.dataset.sec : '';
            inp.classList.remove('is-correct', 'is-wrong', 'is-empty');
            if (!s.shown[sec] && inp.classList.contains('is-revealed')) {
              inp.classList.remove('is-revealed');
            }
            saveCurrentInputs();
            const app = getActiveApp();
            config.syncLiveSummary(app);
            config.updateBalanceStrip(app);
          });
        } else {
          inp.addEventListener('input', () => {
            const s = getActiveState();
            const secEl = inp.closest('[data-sec]');
            const sec = secEl ? secEl.dataset.sec : '';
            if (!s.shown[sec] && inp.classList.contains('is-revealed')) {
              inp.classList.remove('is-revealed');
            }
            const app = getActiveApp();
            if (inp.dataset.sync === '1' || inp.classList.contains('sync-watch')) {
              config.syncLiveSummary(app);
            }
            if (inp.dataset.bal === '1' || inp.classList.contains('bal-watch')) {
              config.updateBalanceStrip(app);
            }
          });

          inp.addEventListener('blur', () => {
            const p = parseAcc(inp.value);
            if (p.type === 'number') {
              inp.value = formatInputValue(inp, p.val);
            }
            saveCurrentInputs();
            const app = getActiveApp();
            config.syncLiveSummary(app);
            config.updateBalanceStrip(app);
          });
        }

        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !isSel) {
            e.preventDefault();
            const next = inputs[idx + 1];
            if (next) next.focus();
          }
        });
      });
    }

    /* ===== İŞARETLEME ARACI (HIGHLIGHTER) ===== */
    let hlActive = false;
    let activeHl = 'hl-yellow';

    /* ===== TEK DELEGATED CLICK DİNLEYİCİSİ (B4) ===== */
    document.addEventListener('click', (e) => {
      // Modal arka plan tıklaması
      if (e.target.id === 'reportModal') {
        closeReport();
        return;
      }

      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const act = actionEl.dataset.action;
        if (act === 'divide') {
          doDivide(actionEl.dataset.a, actionEl.dataset.b, actionEl.dataset.res, actionEl.dataset.rate === '1');
        } else if (act === 'multiply') {
          doMultiply(actionEl.dataset.a, actionEl.dataset.b, actionEl.dataset.res);
        } else if (act === 'mul-const') {
          doMulConst(actionEl.dataset.const, actionEl.dataset.b, actionEl.dataset.res);
        } else if (act === 'sum') {
          doSum((actionEl.dataset.ids || '').split(',').filter(Boolean), actionEl.dataset.res, actionEl.dataset.base);
        } else if (act === 'percent') {
          doPercent(actionEl.dataset.a, actionEl.dataset.b, actionEl.dataset.res);
        } else if (act === 'negate') {
          doNegate(actionEl.dataset.target);
        } else if (act === 'toggle-solution') {
          toggleSolution(actionEl.dataset.sec);
        } else if (act === 'hint') {
          triggerHint(actionEl.dataset.sec);
        } else if (act === 'switch-app') {
          switchApp(actionEl.dataset.app);
        } else if (act === 'switch-tab') {
          switchTab(Number(actionEl.dataset.tab));
        } else if (act === 'new-question') {
          newRandomQuestion();
        } else if (act === 'restore-preset') {
          resetCurrentApp(false);
          showToast('Varsayılan soruya dönüldü.');
        } else if (act === 'drawer-toggle') {
          const card = document.getElementById('drawerCard');
          if (card) setDrawerCollapsed(!card.classList.contains('collapsed'), { manual: true });
        } else if (act === 'check-all') {
          evaluateAll(true);
        } else if (act === 'open-report') {
          openReport();
        } else if (act === 'close-report') {
          closeReport();
        } else if (act === 'print-portrait') {
          printReport('portrait');
        } else if (act === 'print-landscape') {
          printReport('landscape');
        } else if (act === 'reset-all') {
          resetCurrentApp(true);
          showToast('Uygulama sıfırlandı.');
        } else if (act === 'focus-cell') {
          const target = document.getElementById(actionEl.dataset.target);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target.focus({ preventScroll: true });
          }
        } else if (act === 'hl-toggle') {
          hlActive = !hlActive;
          document.body.classList.toggle('hl-mode', hlActive);
          actionEl.classList.toggle('active', hlActive);
        } else if (act === 'hl-color') {
          document.querySelectorAll('.swatch').forEach(sw => sw.classList.remove('active'));
          actionEl.classList.add('active');
          activeHl = actionEl.dataset.hl;
          if (!hlActive) {
            hlActive = true;
            document.body.classList.add('hl-mode');
            document.getElementById('btnHlToggle')?.classList.add('active');
          }
        } else if (act === 'hl-clear') {
          document.querySelectorAll('.hl-yellow, .hl-pink, .hl-green').forEach(el => {
            el.classList.remove('hl-yellow', 'hl-pink', 'hl-green');
          });
        } else if (act === 'calc-toggle') {
          const hidden = document.body.classList.toggle('hide-calc');
          actionEl.classList.toggle('active', !hidden);
        } else if (act === 'font-inc' || act === 'font-dec') {
          const cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--root-size')) || 15;
          const next = act === 'font-inc' ? Math.min(20, cur + 1) : Math.max(13, cur - 1);
          document.documentElement.style.setProperty('--root-size', next + 'px');
          global.requestAnimationFrame(measureLayout);
        }
        return;
      }

      // Hücre işaretleme (Highlighter)
      if (!hlActive) return;
      const cell = e.target.closest('table.acc-table th, table.acc-table td');
      if (!cell) return;
      e.preventDefault();
      const same = cell.classList.contains(activeHl);
      cell.classList.remove('hl-yellow', 'hl-pink', 'hl-green');
      if (!same) cell.classList.add(activeHl);
    });

    /* ===== KLAVYE: ESC İLE MODAL KAPAT & TAB TUZAĞI (H9) ===== */
    document.addEventListener('keydown', (e) => {
      const modal = document.getElementById('reportModal');
      if (!modal || !modal.classList.contains('open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeReport();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = Array.from(modal.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    /* ===== BAŞLATMA ===== */
    function init() {
      loadStorage();

      if (isExamMode) {
        document.body.classList.add('exam-mode');
        const strip = document.querySelector('.question-strip');
        if (strip) {
          const badge = document.createElement('span');
          badge.className = 'exam-badge';
          badge.textContent = 'Sınav Modu';
          strip.prepend(badge);
        }
      }

      const sNameInp = document.getElementById('studentName');
      const sClassInp = document.getElementById('studentClass');
      if (sNameInp) {
        sNameInp.value = store.studentName;
        sNameInp.addEventListener('input', () => {
          store.studentName = sNameInp.value;
          saveStorage();
        });
      }
      if (sClassInp) {
        sClassInp.value = store.studentClass;
        sClassInp.addEventListener('input', () => {
          store.studentClass = sClassInp.value;
          saveStorage();
        });
      }

      renderCurrentApp();
      initLayoutObservers();

      global.addEventListener('hashchange', () => {
        const h = (global.location.hash || '').replace(/^#/, '').trim();
        if (h && config.presets[h] && h !== currentAppId) {
          switchApp(h);
        }
      });
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }

    return {
      getActiveApp,
      switchApp,
      switchTab,
      evaluateAll,
      openReport,
      closeReport,
      measureLayout
    };
  }

  global.MaliyetCore = {
    escapeHtml,
    parseAcc,
    formatAcc,
    isValueCorrect,
    createEngine
  };
})(window);
