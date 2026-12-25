/**
 * ============================================================================
 * FINTRACK ENTERPRISE V3.0 — UNIFIED CORE APPLICATION ENGINE (js/app.js)
 * Design System: Warm Cream (#FAF8F5) / Deep Forest Emerald (#0F5132) / Pitch Obsidian (#070908)
 * Security & Integrity:
 * - Token-Based Session Auth (fintrack_session_token) + Auto Logout on Unauthorized
 * - 3D Stacked Sliding Account Cards Deck + Account CRUD & Balance Reconciliation
 * - Smart Due-Date Alerts, Recurring Bills, Debts/Receivables & Savings Goals
 * - Multi-Currency Formatter + Accurate IDR/FX Portfolio & Multi-Lot FIFO Sell
 * - Gemini AI Receipt Scanner + Advance Mode Per-Item Category Splitting
 * - Advanced History Search/Filter + Emerald-Branded jsPDF Statement Export
 * ============================================================================
 */

'use strict';

  /* --------------------------------------------------------------------------
   * 16. CALENDAR & TRANSACTION DETAIL
   * -------------------------------------------------------------------------- */
  window.changeCalMonth = function (step) {
    currentCalMonth += step;
    if (currentCalMonth > 11) { currentCalMonth = 0; currentCalYear++; }
    else if (currentCalMonth < 0) { currentCalMonth = 11; currentCalYear--; }
    renderCalendar();
    showDailyDetail(1, true);
  };

  window.selectCalDay = function (day) {
    showDailyDetail(day);
  };

  function renderCalendar() {
    const calGrid = document.getElementById('calendar-grid');
    if (!calGrid) return;
    document.getElementById('calendar-month-year').innerText = `${i18n[currentLang]['month-names'][currentCalMonth]} ${currentCalYear}`;

    const firstDay = new Date(currentCalYear, currentCalMonth, 1).getDay();
    const daysInMonth = new Date(currentCalYear, currentCalMonth + 1, 0).getDate();
    const dailyData = {};

    (appData.T_Transaksi || []).filter(tx => getProp(tx, 'Tipe') !== 'NEUTRAL').forEach(tx => {
      const tglRaw = getProp(tx, 'Tanggal');
      if (!tglRaw) return;
      const tgl = parseSafeDate(tglRaw);
      if (tgl.getMonth() === currentCalMonth && tgl.getFullYear() === currentCalYear) {
        const dateNum = tgl.getDate();
        if (!dailyData[dateNum]) dailyData[dateNum] = { in: 0, out: 0 };
        const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
        const kategori = (getProp(tx, 'Kategori') || '').toString().trim();
        const val = extractNumber(getProp(tx, 'Jumlah'));
        if (tipe === 'INFLOW' && kategori !== 'Transfer Masuk') dailyData[dateNum].in += val;
        if (tipe === 'OUTFLOW' && kategori !== 'Transfer Keluar') dailyData[dateNum].out += val;
      }
    });

    let html = '';
    for (let i = 0; i < firstDay; i++) html += `<div class="h-12 rounded-2xl"></div>`;

    const today = new Date();
    const isCurrentMonthReal = today.getMonth() === currentCalMonth && today.getFullYear() === currentCalYear;
    const currentDayReal = today.getDate();

    for (let i = 1; i <= daysInMonth; i++) {
      let isToday = isCurrentMonthReal && i === currentDayReal;
      let isActive = i === activeCalDay;
      let cellClass = isActive
        ? 'bg-[#0F5132] dark:bg-emerald-500 text-white dark:text-[#070908] border-transparent shadow-md font-extrabold'
        : isToday
          ? 'bg-[#EDF5F0] dark:bg-emerald-500/15 text-[#0F5132] dark:text-emerald-300 border-[#0F5132]/30 dark:border-emerald-500/30 font-extrabold'
          : 'bg-[#FAF8F5] dark:bg-[#161D19] text-stone-700 dark:text-stone-200 border-transparent hover:border-stone-300 dark:hover:border-stone-700 font-bold';

      let dotsHtml = '';
      if (dailyData[i]) {
        if (dailyData[i].in > 0) dotsHtml += `<span class="w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white dark:bg-[#070908]' : 'bg-emerald-500'}"></span>`;
        if (dailyData[i].out > 0) dotsHtml += `<span class="w-1.5 h-1.5 rounded-full ${isActive ? 'bg-amber-300 dark:bg-red-700' : 'bg-red-500'}"></span>`;
      }

      html += `
        <button type="button" onclick="selectCalDay(${i})" class="h-12 rounded-2xl flex flex-col items-center justify-center relative transition border ${cellClass}">
          <span class="text-xs leading-none">${i}</span>
          <div class="flex items-center gap-1 mt-1 h-1.5">${dotsHtml}</div>
        </button>`;
    }

    calGrid.innerHTML = html;
    showDailyDetail(activeCalDay, false);
  }

  function showDailyDetail(day, refreshCalendarUI = true) {
    activeCalDay = day;
    if (refreshCalendarUI) renderCalendar();
    const titleEl = document.getElementById('daily-detail-title');
    if (!titleEl) return;
    titleEl.innerText = `${day} ${i18n[currentLang]['month-names'][currentCalMonth]} ${currentCalYear}`;

    const dailyTrxs = (appData.T_Transaksi || []).filter(tx => {
      const tglRaw = getProp(tx, 'Tanggal');
      if (!tglRaw || getProp(tx, 'Tipe') === 'NEUTRAL') return false;
      const tgl = parseSafeDate(tglRaw);
      return tgl.getDate() === day && tgl.getMonth() === currentCalMonth && tgl.getFullYear() === currentCalYear;
    });

    const listContainer = document.getElementById('daily-transaction-list');
    if (!listContainer) return;
    if (dailyTrxs.length === 0) {
      listContainer.innerHTML = `<p class="text-center text-xs text-stone-400 py-6 bg-white/5 rounded-2xl border border-white/5">${t('no-trx-today')}</p>`;
      return;
    }

    let html = '';
    [...dailyTrxs].sort((a, b) => parseSafeDate(getProp(b, 'Tanggal') || 0).getTime() - parseSafeDate(getProp(a, 'Tanggal') || 0).getTime()).forEach(tobj => {
      const isOut = (getProp(tobj, 'Tipe') || '').toString().trim().toUpperCase() === 'OUTFLOW';
      const sign = isOut ? '-' : '+';
      const kategori = getProp(tobj, 'Kategori') || '';
      const akun = getProp(tobj, 'Akun', 'Nama_Akun') || '';
      const color = isOut ? 'text-red-400' : 'text-emerald-400';
      const val = extractNumber(getProp(tobj, 'Jumlah'));
      const tobjJSON = encodeURIComponent(JSON.stringify(tobj)).replace(/'/g, '%27');

      html += `
        <div onclick="openTransactionDetail('${tobjJSON}')" class="cursor-pointer p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-between gap-3 transition">
          <div class="flex items-center gap-3 min-w-0">
            ${renderAccountBadgeHtml(akun, 'w-9 h-9')}
            <div class="min-w-0">
              <p class="text-xs font-extrabold text-white truncate">${escapeHtml(getProp(tobj, 'Keterangan') || kategori)}</p>
              <p class="text-[10px] text-stone-400 mt-0.5 truncate">${escapeHtml(kategori)} • ${escapeHtml(akun)}</p>
            </div>
          </div>
          <p class="text-xs font-extrabold ${color} whitespace-nowrap shrink-0">${sign}<span class="privacy-mask" data-value="${val}">${isPrivate ? '••••••••' : toRp(val)}</span></p>
        </div>`;
    });
    listContainer.innerHTML = html;
    applyStaggerChildren(listContainer, ':scope > div', 35, 0);
    applyPrivacyMasks();
  }

  window.openTransactionDetail = function (jsonStr) {
    try {
      const tobj = JSON.parse(decodeURIComponent(jsonStr));
      const modal = document.getElementById('modal-transaction-detail');
      if (!modal) return;

      const isOut = (getProp(tobj, 'Tipe', 'Type') || '').toString().trim().toUpperCase() === 'OUTFLOW';
      const val = extractNumber(getProp(tobj, 'Jumlah', 'Amount', 'Nominal'));
      const kategori = getProp(tobj, 'Kategori', 'Category') || '-';
      const akun = getProp(tobj, 'Nama_Akun', 'Akun', 'Account') || '-';
      const tglRaw = getProp(tobj, 'Tanggal', 'Date');
      const trxId = getProp(tobj, 'ID_Transaksi', 'ID_Trx', 'ID') || '';
      const refId = (getProp(tobj, 'Ref_ID', 'Ref ID') || '').toString().trim();
      const tipeUpper = (getProp(tobj, 'Tipe', 'Type') || '').toString().trim().toUpperCase();
      activeDetailTrxId = trxId;
      activeDetailTrxObj = tobj;

      const editBtn = document.getElementById('btn-dtl-edit');
      const actionBtnsWrap = document.getElementById('dtl-action-buttons');
      const roBadge = document.getElementById('dtl-readonly-badge');
      const isOwn = isOwnRecord(tobj);
      if (actionBtnsWrap) actionBtnsWrap.classList.toggle('hidden', !isOwn);
      if (roBadge) {
        if (!isOwn) {
          const ownerLabel = tobj._ownerName || tobj._ownerEmail || 'Member';
          roBadge.innerText = currentLang === 'id'
            ? `Dicatat oleh ${ownerLabel} • Mode Lihat Saja (Read-Only)`
            : `Recorded by ${ownerLabel} • Read-Only`;
          roBadge.classList.remove('hidden');
        } else {
          roBadge.classList.add('hidden');
        }
      }
      if (editBtn) {
        const canEdit = isOwn && Boolean(trxId) && tipeUpper !== 'NEUTRAL' && !refId.startsWith('TF-');
        editBtn.classList.toggle('hidden', !canEdit);
      }

      let dateStr = '-';
      if (tglRaw) {
        const d = parseSafeDate(tglRaw);
        const mName = i18n[currentLang]['month-names'][d.getMonth()];
        dateStr = `${d.getDate().toString().padStart(2, '0')} ${mName} ${d.getFullYear()} • ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')} ${getTimezoneLabel()}`;
      }

      document.getElementById('dtl-type-label').innerText = isOut ? t('type-exp') : t('type-inc');
      const amtEl = document.getElementById('dtl-amount');
      amtEl.setAttribute('data-value', val);
      amtEl.innerText = isPrivate ? '••••••••' : toRp(val);
      amtEl.className = `text-3xl font-black tracking-tight privacy-mask ${isOut ? 'text-red-500 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`;

      document.getElementById('dtl-kategori').innerText = kategori;
      document.getElementById('dtl-tanggal').innerText = dateStr;
      document.getElementById('dtl-akun').innerText = akun;
      document.getElementById('dtl-keterangan').innerText = getProp(tobj, 'Keterangan', 'Description') || '-';

      const itemsSection = document.getElementById('dtl-items-section');
      const itemsContainer = document.getElementById('dtl-items-container');
      const dbDetail = appData.T_Transaksi_Detail || [];
      let items = trxId ? dbDetail.filter(d => String(getProp(d, 'ID_Transaksi', 'ID')) === String(trxId)) : [];

      if (itemsSection && itemsContainer) {
        if (items.length > 0) {
          itemsSection.classList.remove('hidden');
          itemsContainer.innerHTML = items.map(item => {
            const itemName = getProp(item, 'Nama_Item', 'Nama_Barang', 'name') || 'Item';
            const qty = extractNumber(getProp(item, 'Qty', 'Jumlah')) || 1;
            const priceTotal = extractNumber(getProp(item, 'Harga', 'Total_Harga', 'price')) || 0;
            const hargaSatuan = qty > 0 ? (priceTotal / qty) : priceTotal;
            return `
              <div class="flex justify-between items-center text-xs py-1.5 border-b border-stone-200/60 dark:border-stone-800 last:border-0">
                <div class="flex flex-col w-2/3 pr-2">
                  <span class="text-stone-700 dark:text-stone-200 font-bold uppercase truncate">${escapeHtml(itemName)}</span>
                  <span class="text-[10px] text-stone-500 font-medium">${qty}x @ ${toRp(hargaSatuan)}</span>
                </div>
                <span class="text-stone-800 dark:text-stone-100 font-bold text-right text-xs">${toRp(priceTotal)}</span>
              </div>`;
          }).join('');
        } else {
          itemsSection.classList.add('hidden');
          itemsContainer.innerHTML = '';
        }
      }

      openModal('modal-transaction-detail');
    } catch (e) {
      console.error(e);
    }
  };

  window.openEditTransactionFromDetail = function () {
    if (!activeDetailTrxObj) return;
    const tobj = activeDetailTrxObj;
    const trxId = getProp(tobj, 'ID_Transaksi', 'ID_Trx', 'ID') || '';
    const tipe = (getProp(tobj, 'Tipe', 'Type') || 'OUTFLOW').toString().trim().toUpperCase();
    const val = Math.round(extractNumber(getProp(tobj, 'Jumlah', 'Amount', 'Nominal')));
    const kategori = getProp(tobj, 'Kategori', 'Category') || '';
    const akun = getProp(tobj, 'Nama_Akun', 'Akun', 'Account') || '';
    const ket = getProp(tobj, 'Keterangan', 'Description') || '';
    const tglRaw = getProp(tobj, 'Tanggal', 'Date');

    closeModal('modal-transaction-detail');
    openModal('modal-trx', tipe);

    document.getElementById('modal-trx-title').innerText = currentLang === 'id' ? 'Edit Transaksi' : 'Edit Transaction';
    document.getElementById('form-trx-id').value = trxId;
    const adminRow = document.getElementById('form-trx-admin-row');
    if (adminRow) adminRow.classList.add('hidden');

    const amtEl = document.getElementById('form-trx-amount');
    amtEl.value = String(val);
    formatRupiahInput(amtEl);

    document.getElementById('form-trx-desc').value = ket;
    const catSel = document.getElementById('form-trx-category');
    if (catSel && kategori) {
      if (!Array.from(catSel.options).some(o => o.value === kategori)) {
        catSel.innerHTML += `<option value="${escapeHtml(kategori)}">${escapeHtml(kategori)}</option>`;
      }
      catSel.value = kategori;
    }
    const accSel = document.getElementById('form-trx-account');
    if (accSel && akun) accSel.value = akun;

    if (tglRaw) {
      const d = parseSafeDate(tglRaw);
      if (!isNaN(d.getTime())) {
        document.getElementById('form-trx-date').value = getLocalDateStr(d);
        document.getElementById('form-trx-time').value = getLocalTimeStr(d);
      }
    }
    validateTrxForm();
  };

  window.duplicateTransactionFromDetail = function () {
    if (!activeDetailTrxObj) return;
    const tobj = activeDetailTrxObj;
    const tipe = (getProp(tobj, 'Tipe', 'Type') || 'OUTFLOW').toString().trim().toUpperCase();
    const val = Math.round(extractNumber(getProp(tobj, 'Jumlah', 'Amount', 'Nominal')));
    const kategori = getProp(tobj, 'Kategori', 'Category') || '';
    const akun = getProp(tobj, 'Nama_Akun', 'Akun', 'Account') || '';
    const ket = getProp(tobj, 'Keterangan', 'Description') || '';

    closeModal('modal-transaction-detail');
    openModal('modal-trx', tipe);
    document.getElementById('form-trx-id').value = '';

    const amtEl = document.getElementById('form-trx-amount');
    amtEl.value = String(val);
    formatRupiahInput(amtEl);

    document.getElementById('form-trx-desc').value = ket;
    const catSel = document.getElementById('form-trx-category');
    if (catSel && kategori) {
      if (!Array.from(catSel.options).some(o => o.value === kategori)) {
        catSel.innerHTML += `<option value="${escapeHtml(kategori)}">${escapeHtml(kategori)}</option>`;
      }
      catSel.value = kategori;
    }
    const accSel = document.getElementById('form-trx-account');
    if (accSel && akun) accSel.value = akun;
    validateTrxForm();
  };

  /* --------------------------------------------------------------------------
   * 17. HISTORY ANALYTICS, SEARCH & FILTER
   * -------------------------------------------------------------------------- */
  window.setHistoryFilter = function (filterType) {
    histFilterTime = filterType;
    ['month', '7days', 'all', 'custom'].forEach(p => {
      const btn = document.getElementById('filter-' + p);
      if (!btn) return;
      const active = p === filterType;
      btn.className = active
        ? 'px-4 py-2 text-xs font-bold rounded-full whitespace-nowrap bg-[#0F5132] dark:bg-emerald-500 text-white dark:text-[#070908] shadow-md shadow-emerald-950/15 transition hover:opacity-95'
        : 'px-4 py-2 text-xs font-bold rounded-full whitespace-nowrap bg-white dark:bg-[#111613] border border-stone-200/70 dark:border-stone-800 text-stone-600 dark:text-stone-300 shadow-sm transition hover:bg-[#FAF8F5] dark:hover:bg-[#18201C]';
    });
    const customPanel = document.getElementById('custom-date-container');
    if (customPanel) {
      if (filterType === 'custom') {
        customPanel.classList.remove('hidden');
        customPanel.classList.add('grid', 'layout-expand');
      } else {
        customPanel.classList.add('hidden');
        customPanel.classList.remove('grid', 'layout-expand');
      }
    }
    renderHistoryScreen();
  };

  window.setHistoryType = function (type) {
    histToggleType = type;
    ['INFLOW', 'OUTFLOW', 'TRANSFER'].forEach(t => {
      const btn = document.getElementById('toggle-' + t.toLowerCase());
      if (btn) btn.classList.toggle('toggle-active', t === type);
    });
    renderHistoryScreen();
  };

  window.triggerHistoryRender = function () {
    if (histFilterTime === 'custom') renderHistoryScreen();
  };

  window.triggerHistoryFilterUpdate = function () {
    const searchEl = document.getElementById('hist-search-input');
    const accEl = document.getElementById('hist-filter-account');
    const catEl = document.getElementById('hist-filter-category');
    const memEl = document.getElementById('hist-filter-member');
    const clearBtn = document.getElementById('btn-clear-hist-search');
    const resetBtn = document.getElementById('btn-reset-hist-filter');

    historySearchQuery = searchEl ? searchEl.value.trim().toLowerCase() : '';
    historyAccountFilter = accEl ? accEl.value : 'ALL';
    historyCategoryFilter = catEl ? catEl.value : 'ALL';
    historyMemberFilter = memEl ? memEl.value : 'ALL';

    if (clearBtn) clearBtn.classList.toggle('hidden', !historySearchQuery);
    const hasFilter = Boolean(historySearchQuery) || historyAccountFilter !== 'ALL' || historyCategoryFilter !== 'ALL' || historyMemberFilter !== 'ALL';
    if (resetBtn) resetBtn.classList.toggle('hidden', !hasFilter);

    renderHistoryScreen(true);
  };

  window.clearHistorySearch = function () {
    const searchEl = document.getElementById('hist-search-input');
    if (searchEl) searchEl.value = '';
    triggerHistoryFilterUpdate();
  };

  window.resetHistoryFilters = function () {
    const searchEl = document.getElementById('hist-search-input');
    const accEl = document.getElementById('hist-filter-account');
    const catEl = document.getElementById('hist-filter-category');
    const memEl = document.getElementById('hist-filter-member');
    if (searchEl) searchEl.value = '';
    if (accEl) accEl.value = 'ALL';
    if (catEl) catEl.value = 'ALL';
    if (memEl) memEl.value = 'ALL';
    triggerHistoryFilterUpdate();
  };

  window.changeDataYearFilter = async function (yr) {
    dataYearFilter = yr || 'ALL';
    await fetchAllData({ year: dataYearFilter });
  };

  function populateHistoryFilterDropdowns() {
    const yearEl = document.getElementById('hist-year-select');
    if (yearEl) {
      const years = new Set(availableDataYears || []);
      (appData.T_Transaksi || []).forEach(tx => {
        const tgl = getProp(tx, 'Tanggal');
        if (tgl) {
          const y = parseSafeDate(tgl).getFullYear();
          if (!isNaN(y)) years.add(y);
        }
      });
      const allYearsLbl = currentLang === 'id' ? 'Semua Tahun' : 'All Years';
      const sortedYears = Array.from(years).sort((a, b) => b - a);
      yearEl.innerHTML = `<option value="ALL">${allYearsLbl}</option>` +
        sortedYears.map(y => `<option value="${y}">${y}</option>`).join('');
      yearEl.value = (dataYearFilter === 'ALL' || sortedYears.includes(Number(dataYearFilter))) ? String(dataYearFilter) : 'ALL';
    }
    const accEl = document.getElementById('hist-filter-account');
    const catEl = document.getElementById('hist-filter-category');
    const memEl = document.getElementById('hist-filter-member');
    if (memEl) {
      const members = (familyInfo && Array.isArray(familyInfo.members)) ? familyInfo.members : [];
      if (isAdminUser() && members.length > 1) {
        memEl.classList.remove('hidden');
        const curMem = memEl.value || 'ALL';
        const allMemLabel = currentLang === 'id' ? 'Semua Anggota Keluarga' : 'All Family Members';
        memEl.innerHTML = `<option value="ALL">${allMemLabel}</option>` +
          members.map(m => `<option value="${escapeHtml(m.email)}">${escapeHtml(m.name)}${m.role === 'ADMIN' ? ' (Admin)' : ''}</option>`).join('');
        memEl.value = members.some(m => m.email === curMem) ? curMem : 'ALL';
        historyMemberFilter = memEl.value;
      } else {
        memEl.classList.add('hidden');
        historyMemberFilter = 'ALL';
      }
    }
    if (accEl) {
      const cur = accEl.value || 'ALL';
      const accNames = new Set();
      (appData.M_Akun || []).forEach(a => {
        const n = getProp(a, 'Nama_Akun', 'Nama Akun');
        if (n) accNames.add(n);
      });
      accEl.innerHTML = `<option value="ALL">${t('opt-all-acc')}</option>` +
        Array.from(accNames).map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
      accEl.value = accNames.has(cur) ? cur : 'ALL';
      historyAccountFilter = accEl.value;
    }
    if (catEl) {
      const cur = catEl.value || 'ALL';
      const cats = new Set();
      (appData.T_Transaksi || []).forEach(tx => {
        const c = getProp(tx, 'Kategori');
        if (c) cats.add(c);
      });
      catEl.innerHTML = `<option value="ALL">${t('opt-all-cat')}</option>` +
        Array.from(cats).map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
      catEl.value = cats.has(cur) ? cur : 'ALL';
      historyCategoryFilter = catEl.value;
    }
  }

  function parseLocalDateInput(val, endOfDay = false) {
    if (!val || typeof val !== 'string') return null;
    const parts = val.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return endOfDay
      ? new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999)
      : new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  }

  function getFilteredTransactions() {
    let trxs = appData.T_Transaksi || [];
    const today = new Date();
    return trxs.filter(tx => {
      const tgl = getProp(tx, 'Tanggal');
      if (!tgl) return false;
      const txDate = parseSafeDate(tgl);
      if (histFilterTime === 'month') {
        return txDate.getMonth() === today.getMonth() && txDate.getFullYear() === today.getFullYear();
      } else if (histFilterTime === '7days') {
        const s = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7, 0, 0, 0, 0);
        const e = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);
        return txDate >= s && txDate <= e;
      } else if (histFilterTime === 'all') {
        return true;
      } else if (histFilterTime === 'custom') {
        const s = parseLocalDateInput(document.getElementById('date-start')?.value, false);
        const e = parseLocalDateInput(document.getElementById('date-end')?.value, true);
        if (!s || !e) return true;
        return txDate >= s && txDate <= e;
      }
      return true;
    });
  }

  function renderHistoryScreen(drawChart = true) {
    const historyListContainer = document.getElementById('history-list');
    if (!historyListContainer) return;

    populateHistoryFilterDropdowns();
    const periodData = getFilteredTransactions().filter(tx => getProp(tx, 'Tipe') !== 'NEUTRAL');
    const filteredData = periodData.filter(tx => matchesFamilyFilter(tx, historyMemberFilter));

    let sumIn = 0, sumOut = 0;
    filteredData.forEach(tx => {
      const val = extractNumber(getProp(tx, 'Jumlah'));
      const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
      const kategori = (getProp(tx, 'Kategori') || '').toString().trim();
      if (tipe === 'INFLOW' && kategori !== 'Transfer Masuk' && kategori !== 'Transfer Keluarga') sumIn += val;
      if (tipe === 'OUTFLOW' && kategori !== 'Transfer Keluar' && kategori !== 'Transfer Keluarga') sumOut += val;
    });

    const diff = sumIn - sumOut;
    animateRollingNumber(document.getElementById('hist-sum-in'), sumIn);
    animateRollingNumber(document.getElementById('hist-sum-out'), sumOut);
    animateRollingNumber(document.getElementById('hist-sum-diff'), diff, diff >= 0 ? '+' : '');

    let chartDataRaw = [], listDataRaw = [], centerLabel = '';
    if (histToggleType === 'INFLOW') {
      chartDataRaw = filteredData.filter(tx => (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase() === 'INFLOW' && getProp(tx, 'Kategori') !== 'Transfer Masuk' && getProp(tx, 'Kategori') !== 'Transfer Keluarga');
      listDataRaw = chartDataRaw;
      centerLabel = t('tot-inc');
    } else if (histToggleType === 'OUTFLOW') {
      chartDataRaw = filteredData.filter(tx => (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase() === 'OUTFLOW' && getProp(tx, 'Kategori') !== 'Transfer Keluar' && getProp(tx, 'Kategori') !== 'Transfer Keluarga');
      listDataRaw = chartDataRaw;
      centerLabel = t('tot-exp');
    } else {
      chartDataRaw = filteredData.filter(tx => getProp(tx, 'Kategori') === 'Transfer Masuk');
      listDataRaw = filteredData.filter(tx => ['Transfer Keluar', 'Transfer Masuk', 'Transfer Keluarga', 'Biaya Admin'].includes(getProp(tx, 'Kategori')));
      centerLabel = t('tot-tf');
    }

    const categorySums = {}, categoryCounts = {};
    let grandTotalChart = 0;
    chartDataRaw.forEach(tx => {
      let groupKey = histToggleType === 'TRANSFER' ? getProp(tx, 'Nama_Akun', 'Akun') : getProp(tx, 'Kategori');
      if (groupKey && groupKey.startsWith('VALAS_')) groupKey = groupKey.replace('VALAS_', '') + ' Wallet';
      const val = extractNumber(getProp(tx, 'Jumlah'));
      if (!categorySums[groupKey]) { categorySums[groupKey] = 0; categoryCounts[groupKey] = 0; }
      categorySums[groupKey] += val;
      categoryCounts[groupKey] += 1;
      grandTotalChart += val;
    });

    const sortedCategories = Object.keys(categorySums).map(cat => ({
      name: cat,
      total: categorySums[cat],
      count: categoryCounts[cat],
      percent: grandTotalChart > 0 ? ((categorySums[cat] / grandTotalChart) * 100).toFixed(1) : 0
    })).sort((a, b) => b.total - a.total);

    document.getElementById('chart-center-val').setAttribute('data-value', grandTotalChart);
    document.getElementById('chart-center-val').innerText = isPrivate ? '••••••••' : toRp(grandTotalChart);
    document.getElementById('chart-center-label').innerText = centerLabel;

    if (drawChart && document.getElementById('categoryChart') && typeof Chart !== 'undefined') {
      const isDark = document.documentElement.classList.contains('dark');
      if (myChartInstance) myChartInstance.destroy();
      myChartInstance = new Chart(document.getElementById('categoryChart').getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: sortedCategories.length > 0 ? sortedCategories.map(c => c.name) : [currentLang === 'id' ? 'Kosong' : 'Empty'],
          datasets: [{
            data: sortedCategories.length > 0 ? sortedCategories.map(c => c.total) : [1],
            backgroundColor: sortedCategories.length > 0 ? CHART_PALETTE : [isDark ? '#1E2722' : '#E7E5E4'],
            borderColor: isDark ? '#111613' : '#FFFFFF',
            borderWidth: 3
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, cutout: '74%', plugins: { legend: { display: false } } }
      });
    }

    const catListContainer = document.getElementById('history-category-list');
    if (catListContainer) {
      if (sortedCategories.length === 0) {
        catListContainer.innerHTML = `<p class="text-center text-xs text-stone-400 py-4">${t('no-data-period')}</p>`;
      } else {
        catListContainer.innerHTML = sortedCategories.map((cat, index) => {
          const color = CHART_PALETTE[index % CHART_PALETTE.length];
          const iconHtml = histToggleType === 'TRANSFER'
            ? renderAccountBadgeHtml(cat.name, 'w-9 h-9')
            : `<div class="w-9 h-9 rounded-xl flex items-center justify-center text-base" style="background-color: ${color}20; color: ${color};">${getCategoryIcon(cat.name)}</div>`;
          return `
            <div class="flex items-center justify-between py-2.5 px-3 rounded-xl bg-[#FAF8F5] dark:bg-[#161D19]">
              <div class="flex items-center gap-2.5 min-w-0">
                ${iconHtml}
                <div class="min-w-0">
                  <p class="text-xs font-extrabold text-stone-800 dark:text-stone-200 truncate">${escapeHtml(cat.name)}</p>
                  <p class="text-[10px] text-stone-400">${t('from-trx')} ${cat.count} ${t('transactions')}</p>
                </div>
              </div>
              <div class="text-right shrink-0">
                <p class="text-xs font-extrabold text-stone-900 dark:text-white privacy-mask" data-value="${cat.total}">${isPrivate ? '••••••••' : toRp(cat.total)}</p>
                <p class="text-[10px] font-bold text-stone-400">${cat.percent}%</p>
              </div>
            </div>`;
        }).join('');
      }
    }

    // Apply Search + Dropdown Filters
    const searchedList = listDataRaw.filter(tobj => {
      const akun = getProp(tobj, 'Nama_Akun', 'Akun') || '';
      const kat = getProp(tobj, 'Kategori') || '';
      const ket = getProp(tobj, 'Keterangan') || '';
      const amt = getProp(tobj, 'Jumlah') || '';
      if (historyAccountFilter !== 'ALL' && akun !== historyAccountFilter) return false;
      if (historyCategoryFilter !== 'ALL' && kat !== historyCategoryFilter) return false;
      if (historySearchQuery) {
        const hay = `${ket} ${kat} ${akun} ${amt}`.toLowerCase();
        if (!hay.includes(historySearchQuery)) return false;
      }
      return true;
    });

    const countBadge = document.getElementById('hist-count-badge');
    if (countBadge) countBadge.innerText = String(searchedList.length);

    if (searchedList.length === 0) {
      historyListContainer.innerHTML = `<div class="text-center p-6"><p class="text-xs text-stone-400">${t('no-trx')}</p></div>`;
      return;
    }

    let html = '';
    const sortedTransactions = [...searchedList].sort((a, b) => parseSafeDate(getProp(b, 'Tanggal') || 0).getTime() - parseSafeDate(getProp(a, 'Tanggal') || 0).getTime());
    let currentDateGroup = '';

    sortedTransactions.forEach(tobj => {
      const tglRaw = getProp(tobj, 'Tanggal');
      const tglObj = tglRaw ? parseSafeDate(tglRaw) : null;
      let dateString = tglObj ? `${tglObj.getDate().toString().padStart(2, '0')} ${i18n[currentLang]['month-names'][tglObj.getMonth()]} ${tglObj.getFullYear()}` : '-';
      if (dateString !== currentDateGroup) {
        html += `<div class="px-4 py-2 bg-[#FAF8F5] dark:bg-[#161D19] border-y border-stone-200/70 dark:border-stone-800"><span class="text-[10px] font-extrabold text-stone-500 dark:text-stone-400 uppercase tracking-wider">${dateString}</span></div>`;
        currentDateGroup = dateString;
      }

      const tipeTrx = (getProp(tobj, 'Tipe') || '').toString().trim().toUpperCase();
      const isOut = tipeTrx === 'OUTFLOW';
      const isNeutral = tipeTrx === 'NEUTRAL';
      const sign = isNeutral ? '' : (isOut ? '-' : '+');
      const kategori = getProp(tobj, 'Kategori') || '';
      const akun = getProp(tobj, 'Nama_Akun', 'Akun') || '';
      const color = isNeutral ? 'text-amber-600 dark:text-amber-400' : (isOut ? 'text-red-600 dark:text-red-400' : 'text-[#0F5132] dark:text-emerald-400');
      const val = extractNumber(getProp(tobj, 'Jumlah'));
      const tobjJSON = encodeURIComponent(JSON.stringify(tobj)).replace(/'/g, '%27');

      const ownerTag = !isOwnRecord(tobj) && tobj._ownerName ? ` • ${escapeHtml(tobj._ownerName)}` : '';

      html += `
        <div onclick="openTransactionDetail('${tobjJSON}')" class="cursor-pointer flex items-center justify-between p-4 border-b border-stone-100 dark:border-stone-800/70 last:border-0 hover:bg-[#FAF8F5] dark:hover:bg-[#161D19] transition">
          <div class="flex items-center gap-3 min-w-0">
            ${renderAccountBadgeHtml(akun, 'w-10 h-10')}
            <div class="min-w-0">
              <p class="text-xs font-extrabold truncate text-stone-900 dark:text-white">${escapeHtml(getProp(tobj, 'Keterangan') || kategori)}</p>
              <p class="text-[10px] text-stone-400 truncate uppercase tracking-wide mt-0.5">${escapeHtml(kategori)} • ${escapeHtml(akun)}${ownerTag}</p>
            </div>
          </div>
          <p class="text-xs font-extrabold ${color} whitespace-nowrap shrink-0">${sign}<span class="privacy-mask" data-value="${val}">${isPrivate ? '••••••••' : toRp(val)}</span></p>
        </div>`;
    });
    historyListContainer.innerHTML = html;
    applyStaggerChildren(historyListContainer, ':scope > div[onclick]', 30, 0);
    renderBudgets();
    renderFamilyEvaluation(periodData);
  }

  function renderFamilyEvaluation(periodData) {
    const card = document.getElementById('family-eval-card');
    const listEl = document.getElementById('family-eval-list');
    if (!card || !listEl) return;
    const members = (familyInfo && Array.isArray(familyInfo.members)) ? familyInfo.members : [];
    if (!isAdminUser() || members.length <= 1) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');

    const spendByMember = {};
    members.forEach(m => {
      spendByMember[m.email] = { name: m.name, role: m.role, total: 0, count: 0 };
    });

    let grandOut = 0;
    periodData.forEach(tx => {
      const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
      const kat = (getProp(tx, 'Kategori') || '').toString().trim();
      if (tipe === 'OUTFLOW' && kat !== 'Transfer Keluar' && kat !== 'Transfer Keluarga') {
        const val = extractNumber(getProp(tx, 'Jumlah'));
        const owner = (tx._ownerEmail || '').toLowerCase();
        if (!spendByMember[owner]) {
          spendByMember[owner] = { name: tx._ownerName || owner || 'Member', role: 'MEMBER', total: 0, count: 0 };
        }
        spendByMember[owner].total += val;
        spendByMember[owner].count += 1;
        grandOut += val;
      }
    });

    const sorted = Object.values(spendByMember).sort((a, b) => b.total - a.total);
    listEl.innerHTML = sorted.map((m, idx) => {
      const pct = grandOut > 0 ? Math.round((m.total / grandOut) * 100) : 0;
      const color = CHART_PALETTE[idx % CHART_PALETTE.length];
      return `
        <div class="p-3 rounded-2xl bg-[#FAF8F5] dark:bg-[#161D19] border border-stone-200/70 dark:border-stone-800 space-y-2">
          <div class="flex justify-between items-center gap-2">
            <div class="min-w-0">
              <p class="text-xs font-extrabold text-stone-800 dark:text-stone-200 truncate">${escapeHtml(m.name)}${m.role === 'ADMIN' ? ' (Admin)' : ''}</p>
              <p class="text-[10px] text-stone-400">${m.count} ${t('transactions')}</p>
            </div>
            <div class="text-right shrink-0">
              <p class="text-xs font-black text-stone-900 dark:text-white privacy-mask" data-value="${m.total}">${isPrivate ? '••••••••' : toRp(m.total)}</p>
              <p class="text-[10px] font-bold text-stone-400">${pct}%</p>
            </div>
          </div>
          <div class="w-full h-1.5 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
            <div class="h-1.5 rounded-full transition-all duration-500" style="width: ${pct}%; background-color: ${color};"></div>
          </div>
        </div>`;
    }).join('');
  }

  function renderBudgets() {
    const container = document.getElementById('budget-list-container');
    if (!container) return;
    const budgets = appData.M_Budget || [];
    if (budgets.length === 0) {
      container.innerHTML = `<p class="text-center text-xs text-stone-400 py-3">${currentLang === 'id' ? 'Belum ada batas anggaran bulanan.' : 'No monthly budgets set yet.'}</p>`;
      return;
    }
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const spentByCat = {};
    (appData.T_Transaksi || []).forEach(tx => {
      const tglRaw = getProp(tx, 'Tanggal');
      if (!tglRaw) return;
      const d = parseSafeDate(tglRaw);
      const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
      const kat = (getProp(tx, 'Kategori') || '').toString().trim();
      if (d.getMonth() === curMonth && d.getFullYear() === curYear && tipe === 'OUTFLOW' && kat !== 'Transfer Keluar') {
        spentByCat[kat] = (spentByCat[kat] || 0) + extractNumber(getProp(tx, 'Jumlah'));
      }
    });

    const budgetItems = [];
    container.innerHTML = budgets.map((b, idx) => {
      const idBudget = getProp(b, 'ID_Budget', 'ID') || '';
      const kat = getProp(b, 'Kategori') || '-';
      const batas = Math.max(1, extractNumber(getProp(b, 'Batas_Bulanan', 'Batas')));
      const spent = spentByCat[kat] || 0;
      const pct = Math.min(100, Math.round((spent / batas) * 100));
      const isOver = spent > batas;
      const isWarn = !isOver && pct >= 80;
      const barColor = isOver ? 'bg-red-500' : isWarn ? 'bg-amber-500' : 'bg-[#0F5132] dark:bg-emerald-500';
      const textColor = isOver ? 'text-red-500 dark:text-red-400' : isWarn ? 'text-amber-600 dark:text-amber-400' : 'text-[#0F5132] dark:text-emerald-400';
      budgetItems.push({ idBudget, kat });
      return `
        <div class="p-3 rounded-2xl bg-[#FAF8F5] dark:bg-[#161D19] border border-stone-200/70 dark:border-stone-800 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="text-xs font-extrabold text-stone-800 dark:text-stone-200 truncate">${escapeHtml(kat)}</p>
              <p class="text-[10px] text-stone-400 mt-0.5">
                <span class="privacy-mask" data-value="${spent}">${isPrivate ? '••••••••' : toRp(spent)}</span> /
                <span class="privacy-mask" data-value="${batas}">${isPrivate ? '••••••••' : toRp(batas)}</span>
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-xs font-black ${textColor}">${Math.round((spent / batas) * 100)}%</span>
              <button type="button" data-del-budget-idx="${idx}" class="text-stone-400 hover:text-red-500 transition p-1" aria-label="Delete Budget">&times;</button>
            </div>
          </div>
          <div class="w-full h-1.5 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
            <div class="${barColor} h-1.5 transition-all duration-500" style="width: ${pct}%"></div>
          </div>
        </div>`;
    }).join('');
    container._budgetItems = budgetItems;
    if (container.dataset.clickBound !== 'true') {
      container.dataset.clickBound = 'true';
      container.addEventListener('click', function (e) {
        const delBtn = e.target.closest('[data-del-budget-idx]');
        if (!delBtn) return;
        const item = (container._budgetItems || [])[Number(delBtn.getAttribute('data-del-budget-idx'))];
        if (item) deleteBudgetAction(item.idBudget, item.kat);
      });
    }
  }

  window.openBudgetModal = function () {
    const sel = document.getElementById('form-budget-category');
    if (sel) {
      sel.innerHTML = getCategoriesForType('OUTFLOW').map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }
    const amt = document.getElementById('form-budget-amount');
    if (amt) amt.value = '';
    openModal('modal-budget');
  };

  window.submitBudgetForm = async function () {
    const kat = document.getElementById('form-budget-category')?.value || '';
    const batas = extractNumber(document.getElementById('form-budget-amount')?.value);
    if (!kat || batas <= 0) {
      showToast(currentLang === 'id' ? 'Pilih kategori dan batas > 0.' : 'Select category and limit > 0.', 'warning');
      return;
    }
    setBtnState('btn-save-budget', true);
    if (await apiPost({ action: 'saveBudget', kategori: kat, batas: batas })) {
      closeModal('modal-budget');
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Anggaran disimpan' : 'Budget saved', 'success');
    }
    setBtnState('btn-save-budget', false);
  };

  async function deleteBudgetAction(idBudget, kategori) {
    if (!confirm(currentLang === 'id' ? `Hapus anggaran "${kategori}"?` : `Delete "${kategori}" budget?`)) return;
    if (await apiPost({ action: 'deleteBudget', idBudget: idBudget, kategori: kategori })) {
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Anggaran dihapus' : 'Budget deleted', 'info');
    }
  }

