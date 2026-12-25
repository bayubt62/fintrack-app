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
   * 14. WALLETS, PORTFOLIO, FOREX & DIVIDENDS
   * -------------------------------------------------------------------------- */
  window.submitAddWallet = async function () {
    const name = (document.getElementById('form-wallet-name').value || '').trim();
    const initialBal = extractNumber(document.getElementById('form-wallet-bal').value) || 0;
    if (!name) return;

    setBtnState('btn-save-wallet', true);
    if (await apiPost({ action: 'addWallet', nama: name, saldo: initialBal })) {
      closeModal('modal-add-wallet');
      document.getElementById('form-wallet-name').value = '';
      document.getElementById('form-wallet-bal').value = '';
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Dompet investasi dibuat' : 'Wallet created', 'success');
    }
    setBtnState('btn-save-wallet', false);
  };

  window.openWalletDetailModal = function (name, balance) {
    activeWalletNameForDetail = name;
    document.getElementById('det-wallet-name').innerText = name;
    const balEl = document.getElementById('det-wallet-bal');
    if (balEl) {
      balEl.setAttribute('data-value', balance);
      balEl.innerText = isPrivate ? '••••••••' : toRp(balance);
    }
    openModal('modal-wallet-detail');
  };

  window.deleteWalletAction = async function () {
    if (!activeWalletNameForDetail) return;
    const walletData = (appData.M_Akun || []).find(a => getProp(a, 'Nama_Akun', 'Nama Akun') === activeWalletNameForDetail && getProp(a, 'Tipe_Akun', 'Tipe Akun') === 'Wallet Investasi');
    if (walletData) {
      let valReal = getProp(walletData, 'Saldo_Realtime', 'Saldo Realtime');
      let valAwal = getProp(walletData, 'Saldo_Awal', 'Saldo Awal');
      let balance = extractNumber((valReal !== undefined && valReal !== null && valReal !== '') ? valReal : valAwal);
      if (balance > 0) {
        showToast(currentLang === 'id' ? 'Kosongkan saldo dompet terlebih dahulu.' : 'Empty wallet balance first.', 'warning');
        return;
      }
    }
    if (!confirm(t('msg-del-wallet'))) return;
    setBtnState('btn-del-wallet-submit', true);
    if (await apiPost({ action: 'deleteWallet', nama: activeWalletNameForDetail })) {
      closeModal('modal-wallet-detail');
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Dompet dihapus' : 'Wallet deleted', 'info');
    }
    setBtnState('btn-del-wallet-submit', false);
  };

  window.handleBuyAssetAccountChange = function () {
    const acc = document.getElementById('form-asset-account')?.value || '';
    const priceLabel = document.getElementById('lbl-buy-price');
    const priceInput = document.getElementById('form-asset-harga');
    if (!priceInput) return;

    if (acc.startsWith('VALAS_')) {
      let curr = acc.replace('VALAS_', '');
      if (priceLabel) priceLabel.innerText = currentLang === 'id' ? `Harga Satuan (${curr})` : `Price per Unit (${curr})`;
      priceInput.oninput = function () { formatDecimalInput(this); };
      priceInput.placeholder = '0.00';
    } else {
      if (priceLabel) priceLabel.innerText = currentLang === 'id' ? 'Harga Satuan (Rp)' : 'Price per Unit (Rp)';
      priceInput.oninput = function () { formatRupiahInput(this); };
      priceInput.placeholder = '0';
    }
  };

  window.submitBuyAsset = async function () {
    const jenis = document.getElementById('form-asset-jenis').value;
    const simbol = (document.getElementById('form-asset-simbol').value || '').toUpperCase().trim();
    const jumlah = parseFloat((document.getElementById('form-asset-jumlah').value || '0').replace(/,/g, '.')) || 0;
    const akun = document.getElementById('form-asset-account').value;
    const admin = extractNumber(document.getElementById('form-buy-asset-admin').value) || 0;

    let harga = 0;
    let mataUangBeli = 'IDR';
    let kursValas = 1;

    if (akun && akun.startsWith('VALAS_')) {
      mataUangBeli = akun.replace('VALAS_', '');
      harga = parseFloat((document.getElementById('form-asset-harga').value || '0').replace(/,/g, '.')) || 0;
      const totalForeign = harga * jumlah;

      let valasAgg = 0;
      (appData.M_Portofolio || []).forEach(a => {
        if (getProp(a, 'Jenis_Aset', 'Jenis Aset', 'Jenis') === 'Valuta Asing' && getProp(a, 'Simbol', 'Nama Aset') === mataUangBeli) {
          valasAgg += parseFloat((getProp(a, 'Jumlah', 'Unit') || '0').toString().replace(',', '.')) || 0;
          const r = extractNumber(getProp(a, 'Harga_Realtime', 'Harga_Saat_Ini', 'Harga_Beli'));
          if (r > 0) kursValas = r;
        }
      });

      if (valasAgg + 1e-8 < totalForeign) {
        showToast(currentLang === 'id' ? `Saldo ${mataUangBeli} tidak mencukupi.` : `Insufficient ${mataUangBeli} balance.`, 'warning');
        return;
      }
    } else {
      harga = extractNumber(document.getElementById('form-asset-harga').value);
      const totalHarga = harga * jumlah;
      const accData = (appData.M_Akun || []).find(a => getProp(a, 'Nama_Akun', 'Nama Akun') === akun);
      if (accData && extractNumber(getProp(accData, 'Saldo_Realtime', 'Saldo Realtime', 'Saldo_Awal')) < (totalHarga + admin)) {
        showToast(currentLang === 'id' ? 'Saldo tidak mencukupi.' : 'Insufficient balance.', 'warning');
        return;
      }
    }

    if (!simbol || jumlah <= 0 || harga <= 0 || !akun) return;

    setBtnState('btn-buy-asset-submit', true);
    if (await apiPost({
      action: 'buyAsset',
      jenis: jenis,
      simbol: simbol,
      jumlah: jumlah,
      harga: harga,
      kurs: kursValas,
      akun: akun,
      mataUang: mataUangBeli,
      admin: admin
    })) {
      closeModal('modal-buy-asset');
      document.getElementById('form-asset-simbol').value = '';
      document.getElementById('form-asset-jumlah').value = '';
      document.getElementById('form-asset-harga').value = '';
      document.getElementById('form-buy-asset-admin').value = '';
      await fetchAllData();
      showToast(currentLang === 'id' ? `Aset ${simbol} dibeli!` : `${simbol} purchased!`, 'success');
    }
    setBtnState('btn-buy-asset-submit', false);
  };

  window.submitSellAsset = async function () {
    const idAset = document.getElementById('form-sell-asset-id').value;
    const simbol = document.getElementById('form-sell-asset-simbol').value;
    const unitDijual = parseFloat((document.getElementById('form-sell-asset-jumlah').value || '0').replace(/,/g, '.')) || 0;
    const assetCurr = (window.lastAssetData && window.lastAssetData.mataUang) ? window.lastAssetData.mataUang : 'IDR';
    const hargaJualRaw = document.getElementById('form-sell-asset-harga').value;
    const hargaJual = assetCurr !== 'IDR'
      ? (parseFloat((hargaJualRaw || '0').replace(/,/g, '.')) || 0)
      : extractNumber(hargaJualRaw);
    const akunTujuan = document.getElementById('form-sell-asset-account').value;
    const maxUnit = parseFloat(document.getElementById('sell-asset-max-display').getAttribute('data-raw')) || 0;
    const admin = extractNumber(document.getElementById('form-sell-asset-admin').value) || 0;

    if (unitDijual <= 0 || hargaJual <= 0 || !akunTujuan || unitDijual > maxUnit + 1e-8) {
      showToast(currentLang === 'id' ? 'Unit jual atau harga tidak valid.' : 'Invalid sell units or price.', 'warning');
      return;
    }

    setBtnState('btn-sell-asset-submit', true);
    if (await apiPost({
      action: 'sellAsset',
      idAset: idAset,
      simbol: simbol,
      jumlahJual: unitDijual,
      hargaJual: hargaJual,
      totalDapat: unitDijual * hargaJual,
      akunTujuan: akunTujuan,
      admin: admin
    })) {
      closeModal('modal-sell-asset');
      document.getElementById('form-sell-asset-jumlah').value = '';
      document.getElementById('form-sell-asset-harga').value = '';
      document.getElementById('form-sell-asset-admin').value = '';
      const pnlVal = window._lastApiResult && typeof window._lastApiResult.realizedPnl === 'number'
        ? window._lastApiResult.realizedPnl : null;
      await fetchAllData();
      if (pnlVal !== null) {
        const pnlSign = pnlVal >= 0 ? '+' : '';
        showToast(`${currentLang === 'id' ? 'Terjual! P&L:' : 'Sold! P&L:'} ${pnlSign}${toRp(pnlVal)}`, pnlVal >= 0 ? 'success' : 'warning');
      } else {
        showToast(currentLang === 'id' ? `Aset ${simbol} terjual` : `${simbol} sold`, 'success');
      }
    }
    setBtnState('btn-sell-asset-submit', false);
  };

  window.prepareReceiveDividend = function (simbol) {
    document.getElementById('dividend-asset-simbol-display').innerText = simbol;
    const selAccount = document.getElementById('form-dividend-account');
    if (selAccount) {
      for (let i = 0; i < selAccount.options.length; i++) {
        if (selAccount.options[i].value.toUpperCase().includes('RDN')) {
          selAccount.selectedIndex = i;
          break;
        }
      }
    }
    document.getElementById('form-dividend-amount').value = '';
    openModal('modal-dividend');
  };

  window.submitReceiveDividend = async function () {
    const amount = extractNumber(document.getElementById('form-dividend-amount').value);
    const account = document.getElementById('form-dividend-account').value;
    const simbol = document.getElementById('dividend-asset-simbol-display').innerText;
    if (amount <= 0 || !account) return;

    setBtnState('btn-dividend-submit', true);
    const desc = currentLang === 'en' ? `Receiving dividend for stock ${simbol}` : `Menerima dividen saham ${simbol}`;
    const now = new Date();
    const combinedDateTime = `${getLocalDateStr(now)} ${getLocalTimeStr(now)}`;

    if (await apiPost({
      action: 'addTransaction',
      tipe: 'INFLOW',
      akun: account,
      jumlah: amount,
      kategori: 'Dividen',
      keterangan: desc,
      tanggal: combinedDateTime,
      refId: 'DIV-' + new Date().getTime()
    })) {
      closeModal('modal-dividend');
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Dividen dicatat' : 'Dividend recorded', 'success');
    }
    setBtnState('btn-dividend-submit', false);
  };

  /* --------------------------------------------------------------------------
   * 15. RENDERERS: DASHBOARD, GOALS, RECURRING, PORTFOLIO, CALENDAR, HISTORY
   * -------------------------------------------------------------------------- */
  function renderAllHTMLData() {
    try {
      renderDashboard();
      renderAccounts();
      renderGoals();
      renderRecurring();
      renderPortfolioScreen(false);
      renderHistoryScreen(false);
      renderCalendar();
    } catch (e) {
      console.error('Data Render Engine Error:', e);
    }
    applyPrivacyMasks();
    checkAndUpdateLevel();
  }

  function applyCascade(el, delayMs) {
    if (!el || !shouldCascadeReveal) return;
    el.classList.remove('stagger-cascade');
    void el.offsetWidth;
    el.style.animationDelay = `${delayMs}ms`;
    el.classList.add('stagger-cascade');
  }

  window.setFamilyViewFilter = function (email) {
    familyMemberFilter = email || 'ALL';
    activeDeckIndex = 0;
    renderDashboard();
    renderAccounts();
    renderRecurring();
    renderGoals();
    applyPrivacyMasks();
  };

  function renderAdminMemberFilterBar() {
    const bar = document.getElementById('admin-member-filter-bar');
    const sel = document.getElementById('dash-member-filter');
    if (!bar || !sel) return;
    const members = (familyInfo && Array.isArray(familyInfo.members)) ? familyInfo.members : [];
    if (!isAdminUser() || members.length <= 1) {
      bar.classList.add('hidden');
      familyMemberFilter = 'ALL';
      return;
    }
    bar.classList.remove('hidden');
    const allLabel = currentLang === 'id' ? 'Semua Keluarga' : 'All Family';
    sel.innerHTML = `<option value="ALL">${allLabel}</option>` +
      members.map(m => `<option value="${escapeHtml(m.email)}">${escapeHtml(m.name)}${m.role === 'ADMIN' ? ' (Admin)' : ''}</option>`).join('');
    sel.value = members.some(m => m.email === familyMemberFilter) ? familyMemberFilter : 'ALL';
    familyMemberFilter = sel.value;
  }

  function renderDashboard() {
    const balEl = document.getElementById('main-balance');
    if (!balEl) return;
    renderAdminMemberFilterBar();

    const sumIncEl = document.getElementById('summary-income');
    const sumExpEl = document.getElementById('summary-expense');
    const netBadge = document.getElementById('dash-net-badge');
    const debtInEl = document.getElementById('debt-in');
    const debtOutEl = document.getElementById('debt-out');
    const debtListContainer = document.getElementById('debt-list');

    if (isDataLoading && !hasLoadedOnce) {
      balEl.innerHTML = '<span class="inline-block h-9 w-48 skeleton-line align-middle"></span>';
      if (sumIncEl) sumIncEl.innerHTML = '<span class="inline-block h-4 w-20 skeleton-line-light align-middle"></span>';
      if (sumExpEl) sumExpEl.innerHTML = '<span class="inline-block h-4 w-20 skeleton-line align-middle"></span>';
      if (netBadge) netBadge.classList.add('hidden');
      if (debtInEl) debtInEl.innerHTML = '<span class="inline-block h-4 w-16 skeleton-line align-middle"></span>';
      if (debtOutEl) debtOutEl.innerHTML = '<span class="inline-block h-4 w-16 skeleton-line align-middle"></span>';
      if (debtListContainer) {
        debtListContainer.innerHTML = `
          <div class="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex justify-between items-center">
            <div class="h-4 w-32 skeleton-line"></div>
            <div class="h-4 w-20 skeleton-line"></div>
          </div>`;
      }
      return;
    }

    let totalBalance = 0;
    (appData.M_Akun || []).filter(acc => matchesFamilyFilter(acc, familyMemberFilter)).forEach(acc => {
      let tipeAkun = getProp(acc, 'Tipe_Akun', 'Tipe Akun');
      let namaAkun = getProp(acc, 'Nama_Akun', 'Nama Akun');
      if (tipeAkun === 'Wallet Investasi' || (namaAkun && namaAkun.toUpperCase().includes('RDN'))) return;
      let valReal = getProp(acc, 'Saldo_Realtime', 'Saldo Realtime');
      let valAwal = getProp(acc, 'Saldo_Awal', 'Saldo Awal');
      totalBalance += extractNumber((valReal !== undefined && valReal !== null && valReal !== '') ? valReal : valAwal);
    });
    animateRollingNumber(balEl, totalBalance);
    applyCascade(balEl, 0);

    let inc = 0, exp = 0;
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    (appData.T_Transaksi || []).filter(tx => matchesFamilyFilter(tx, familyMemberFilter)).forEach(tx => {
      const tglRaw = getProp(tx, 'Tanggal');
      if (!tglRaw) return;
      const tgl = parseSafeDate(tglRaw);
      if (tgl.getMonth() === currentMonth && tgl.getFullYear() === currentYear) {
        const val = extractNumber(getProp(tx, 'Jumlah'));
        const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
        const kategori = (getProp(tx, 'Kategori') || '').toString().trim();
        if (tipe === 'INFLOW' && kategori !== 'Transfer Masuk' && kategori !== 'Transfer Keluarga') inc += val;
        if (tipe === 'OUTFLOW' && kategori !== 'Transfer Keluar' && kategori !== 'Transfer Keluarga' && tipe !== 'NEUTRAL') exp += val;
      }
    });

    if (sumIncEl) {
      animateRollingNumber(sumIncEl, inc);
      applyCascade(sumIncEl, 60);
    }
    if (sumExpEl) {
      animateRollingNumber(sumExpEl, exp);
      applyCascade(sumExpEl, 90);
    }

    if (netBadge) {
      const net = inc - exp;
      netBadge.classList.remove('hidden');
      netBadge.classList.add('privacy-mask');
      netBadge.setAttribute('data-value', net);
      netBadge.setAttribute('data-show-plus', 'true');
      netBadge.innerText = isPrivate ? '••••••••' : `${net >= 0 ? '+' : ''}${toRp(net)}`;
    }

    renderDueAlerts();

    let dIn = 0, dOut = 0;
    let debtHtml = '';
    const debtItems = [];
    (appData.M_Debt || []).filter(d => matchesFamilyFilter(d, familyMemberFilter)).forEach(d => {
      const idDebt = getProp(d, 'ID_Debt', 'ID Debt', 'ID') || '';
      const sisa = extractNumber(getProp(d, 'Sisa', 'Sisa Saldo', 'Jumlah'));
      const tipe = (getProp(d, 'Tipe') || '').toString().trim().toUpperCase();
      const nama = getProp(d, 'Kontak', 'Nama') || 'Unknown';
      const status = (getProp(d, 'Status') || 'ACTIVE').toString().trim().toUpperCase();
      if (status === 'ACTIVE' && sisa > 0) {
        if (tipe === 'PIUTANG') dIn += sisa;
        if (tipe === 'UTANG') dOut += sisa;
        const isUtang = tipe === 'UTANG';
        const typeLabel = isUtang ? t('txt-mydebt') : t('txt-receivable');
        const colorClass = isUtang ? 'text-red-400' : 'text-emerald-400';
        const isOwn = isOwnRecord(d);
        const ownerTag = !isOwn && d._ownerName ? `<span class="text-[9px] text-amber-300 font-bold">• ${escapeHtml(d._ownerName)}</span>` : '';
        const idx = debtItems.length;
        debtItems.push({ nama, tipe, sisa, idDebt });

        debtHtml += `
          <div class="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex justify-between items-center gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${isUtang ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300'}">${typeLabel}</span>
                <p class="text-xs font-extrabold text-white truncate">${escapeHtml(nama)}</p>
                ${ownerTag}
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <p class="text-xs font-extrabold ${colorClass} privacy-mask" data-value="${sisa}">${isPrivate ? '••••••••' : toRp(sisa)}</p>
              ${isOwn ? `<button type="button" data-debt-edit-idx="${idx}" class="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center transition" title="Edit"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button><button type="button" data-debt-idx="${idx}" class="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/10 hover:bg-emerald-500 hover:text-[#070908] text-white transition">${t('btn-pay-now')}</button>` : ''}
            </div>
          </div>`;
      }
    });

    if (debtInEl) {
      debtInEl.setAttribute('data-value', dIn);
      debtInEl.innerText = isPrivate ? '••••••••' : toRp(dIn);
    }
    if (debtOutEl) {
      debtOutEl.setAttribute('data-value', dOut);
      debtOutEl.innerText = isPrivate ? '••••••••' : toRp(dOut);
    }
    if (debtListContainer) {
      debtListContainer._debtItems = debtItems;
      if (debtListContainer.dataset.clickBound !== 'true') {
        debtListContainer.dataset.clickBound = 'true';
        debtListContainer.addEventListener('click', function (e) {
          const editBtn = e.target.closest('[data-debt-edit-idx]');
          if (editBtn) {
            const item = (debtListContainer._debtItems || [])[Number(editBtn.getAttribute('data-debt-edit-idx'))];
            if (item && item.idDebt) openEditDebtModal(item.idDebt);
            return;
          }
          const btn = e.target.closest('[data-debt-idx]');
          if (!btn) return;
          const item = (debtListContainer._debtItems || [])[Number(btn.getAttribute('data-debt-idx'))];
          if (item) preparePayDebt(item.nama, item.tipe, item.sisa, item.idDebt);
        });
      }
      debtListContainer.innerHTML = debtHtml === '' ? `<p class="text-center text-xs text-stone-400 py-3 bg-white/5 rounded-2xl border border-white/5">${t('no-data-period')}</p>` : debtHtml;
      applyStaggerChildren(debtListContainer, ':scope > div', 45, 180);
    }
  }

  function renderGoals() {
    const containers = [document.getElementById('goals-list'), document.getElementById('porto-goals-list')].filter(Boolean);
    if (containers.length === 0) return;

    if (isDataLoading && !hasLoadedOnce) {
      containers.forEach(c => {
        c.innerHTML = `<div class="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5"><div class="h-4 w-36 skeleton-line"></div><div class="h-2 w-full skeleton-line"></div></div>`;
      });
      return;
    }

    const goals = (appData.M_Goals || []).filter(g => (getProp(g, 'Status') || 'ACTIVE').toString().toUpperCase() !== 'COMPLETED' && matchesFamilyFilter(g, familyMemberFilter));
    containers.forEach(container => {
      if (goals.length === 0) {
        container.innerHTML = `<div class="p-5 rounded-2xl bg-white/5 border border-white/10 text-center"><p class="text-xs text-stone-400 italic">${t('no-goal')}</p></div>`;
        return;
      }
      const goalItems = [];
      let html = '';
      goals.forEach(g => {
        const idGoal = getProp(g, 'ID_Goal', 'ID Goal', 'ID') || '';
        const nama = getProp(g, 'Nama_Goal', 'Nama Goal') || 'Target';
        const terkumpul = extractNumber(getProp(g, 'Terkumpul'));
        const target = Math.max(1, extractNumber(getProp(g, 'Target_Nominal', 'Target Nominal', 'Target')));
        const percent = Math.min(100, Math.round((terkumpul / target) * 100));
        const idx = goalItems.length;
        goalItems.push({ nama, idGoal });

        const isOwn = isOwnRecord(g);
        const ownerTag = !isOwn && g._ownerName ? `<span class="text-[9px] text-amber-300 font-bold ml-1">• ${escapeHtml(g._ownerName)}</span>` : '';

        html += `
          <div class="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
            <div class="flex justify-between items-center gap-2">
              <div class="min-w-0">
                <p class="text-xs font-extrabold text-white truncate">${escapeHtml(nama)}${ownerTag}</p>
                <p class="text-[10px] text-stone-400 mt-0.5">
                  <span class="privacy-mask" data-value="${terkumpul}">${isPrivate ? '••••••••' : toRp(terkumpul)}</span> /
                  <span class="privacy-mask" data-value="${target}">${isPrivate ? '••••••••' : toRp(target)}</span>
                </p>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-xs font-black text-emerald-400 mr-1">${percent}%</span>
                ${isOwn ? `<button type="button" data-goal-edit-idx="${idx}" class="w-7 h-7 flex items-center justify-center bg-white/10 text-white/80 rounded-lg hover:bg-white/20 transition" title="Edit"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button><button type="button" data-goal-action="add" data-goal-idx="${idx}" class="w-7 h-7 flex items-center justify-center bg-emerald-500/20 text-emerald-300 rounded-lg font-bold text-sm hover:bg-emerald-500/35 transition">+</button>
                <button type="button" data-goal-action="withdraw" data-goal-idx="${idx}" class="w-7 h-7 flex items-center justify-center bg-red-500/20 text-red-300 rounded-lg font-bold text-sm hover:bg-red-500/35 transition">-</button>` : ''}
              </div>
            </div>
            <div class="w-full bg-white/10 rounded-full h-2 overflow-hidden">
              <div class="bg-gradient-to-r from-[#0F5132] to-emerald-400 h-2 transition-all duration-700" style="width: ${percent}%"></div>
            </div>
          </div>`;
      });
      container._goalItems = goalItems;
      if (container.dataset.clickBound !== 'true') {
        container.dataset.clickBound = 'true';
        container.addEventListener('click', function (e) {
          const editBtn = e.target.closest('[data-goal-edit-idx]');
          if (editBtn) {
            const item = (container._goalItems || [])[Number(editBtn.getAttribute('data-goal-edit-idx'))];
            if (item && item.idGoal) openEditGoalModal(item.idGoal);
            return;
          }
          const btn = e.target.closest('[data-goal-action]');
          if (!btn) return;
          const item = (container._goalItems || [])[Number(btn.getAttribute('data-goal-action') ? btn.getAttribute('data-goal-idx') : 0)];
          if (item) prepareGoalAction(btn.getAttribute('data-goal-action'), item.nama, item.idGoal);
        });
      }
      container.innerHTML = html;
      applyStaggerChildren(container, ':scope > div', 45, 220);
    });
  }

  function renderRecurring() {
    const container = document.getElementById('recurring-list');
    if (!container) return;
    if (isDataLoading && !hasLoadedOnce) {
      container.innerHTML = `
        <div class="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex justify-between items-center">
          <div class="space-y-1.5"><div class="h-3.5 w-28 skeleton-line"></div><div class="h-2.5 w-20 skeleton-line"></div></div>
          <div class="h-4 w-16 skeleton-line"></div>
        </div>`;
      return;
    }
    const recs = (appData.M_Recurring || []).filter(r => matchesFamilyFilter(r, familyMemberFilter));
    if (recs.length === 0) {
      container.innerHTML = `<div class="p-5 rounded-2xl bg-white/5 border border-white/10 text-center"><p class="text-xs text-stone-400 italic">${t('no-rec')}</p></div>`;
      return;
    }

    const recItems = [];
    let html = '';
    recs.forEach(r => {
      const idRec = getProp(r, 'ID_Recurring', 'ID', 'Id') || '';
      const nama = getProp(r, 'Nama') || '-';
      const nominal = extractNumber(getProp(r, 'Nominal'));
      const frekuensi = getProp(r, 'Frekuensi') || 'Bulanan';
      const akun = getProp(r, 'Akun_Sumber', 'Akun') || '';
      const tglTagihan = getProp(r, 'Tgl_Tagihan') || 1;
      const idx = recItems.length;
      recItems.push({ idRec, nama, nominal, frekuensi, tglTagihan, akun });

      const isOwn = isOwnRecord(r);
      const ownerTag = !isOwn && r._ownerName ? ` • ${escapeHtml(r._ownerName)}` : '';
      const isPaid = isRecurringPaidThisCycle(r);
      const btnHtml = !isOwn
        ? `<span class="px-2 py-0.5 bg-white/10 text-stone-300 rounded-full text-[9px] font-bold">Read-Only</span>`
        : isPaid
          ? `<button type="button" disabled class="px-2.5 py-1 bg-white/10 text-stone-400 rounded-full text-[10px] font-bold cursor-not-allowed flex items-center gap-1">${t('txt-paid')}</button>`
          : `<button type="button" data-rec-action="pay" data-rec-idx="${idx}" class="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 border border-emerald-400/25 rounded-full text-[10px] font-bold transition">${t('btn-pay-now')}</button>`;

      html += `
        <div data-rec-action="detail" data-rec-idx="${idx}" class="cursor-pointer p-3.5 rounded-2xl bg-white/5 hover:bg-white/8 border border-white/10 flex items-center justify-between gap-3 transition">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
              <p class="text-xs font-extrabold text-white truncate">${escapeHtml(nama)}</p>
            </div>
            <p class="text-[10px] text-stone-400 mt-1">Tgl ${escapeHtml(tglTagihan)} • ${escapeHtml(akun)}${ownerTag}</p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-xs font-extrabold text-emerald-300 privacy-mask" data-value="${nominal}">${isPrivate ? '••••••••' : toRp(nominal)}</span>
            ${btnHtml}
          </div>
        </div>`;
    });
    container._recItems = recItems;
    if (container.dataset.clickBound !== 'true') {
      container.dataset.clickBound = 'true';
      container.addEventListener('click', function (e) {
        const payBtn = e.target.closest('[data-rec-action="pay"]');
        if (payBtn) {
          e.stopPropagation();
          const item = (container._recItems || [])[Number(payBtn.getAttribute('data-rec-idx'))];
          if (item) payRecurring(item.nama, item.nominal, item.akun, item.idRec);
          return;
        }
        const card = e.target.closest('[data-rec-action="detail"]');
        if (!card) return;
        const item = (container._recItems || [])[Number(card.getAttribute('data-rec-idx'))];
        if (item) openRecurringDetailModal(item.idRec, item.nama, item.nominal, item.frekuensi, item.tglTagihan, item.akun);
      });
    }
    container.innerHTML = html;
    applyStaggerChildren(container, ':scope > div', 45, 120);
  }

  window.setPortfolioTypeFilter = function (type) {
    portfolioTypeFilter = type || 'ALL';
    document.querySelectorAll('.atype-filter-btn').forEach(btn => {
      const active = btn.getAttribute('data-atype') === portfolioTypeFilter;
      if (active) {
        btn.className = 'atype-filter-btn px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap bg-[#0F5132] dark:bg-emerald-500 text-white dark:text-[#070908] transition';
      } else {
        btn.className = 'atype-filter-btn px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap bg-white dark:bg-[#111613] border border-stone-200/70 dark:border-stone-800 text-stone-600 dark:text-stone-300 transition';
      }
    });
    renderPortfolioScreen(false);
  };

  function renderPortfolioScreen(drawChart = true) {
    const assetContainer = document.getElementById('asset-list');
    const walletContainer = document.getElementById('wallet-list');
    if (!assetContainer || !walletContainer) return;

    const porto = appData.M_Portofolio || [];
    const accounts = appData.M_Akun || [];
    const wallets = accounts.filter(a => getProp(a, 'Tipe_Akun', 'Tipe Akun') === 'Wallet Investasi' || (getProp(a, 'Nama_Akun', 'Nama Akun') || '').toUpperCase().includes('RDN'));

    let walletHtml = '', rdnBalance = 0;
    const walletItems = [];
    wallets.forEach(w => {
      let nama = getProp(w, 'Nama_Akun', 'Nama Akun') || 'Wallet';
      let tipe = getProp(w, 'Tipe_Akun', 'Tipe Akun') || 'Wallet';
      let valReal = getProp(w, 'Saldo_Realtime', 'Saldo Realtime');
      let valAwal = getProp(w, 'Saldo_Awal', 'Saldo Awal');
      let bal = extractNumber((valReal !== undefined && valReal !== null && valReal !== '') ? valReal : valAwal);
      rdnBalance += bal;
      const wIdx = walletItems.length;
      walletItems.push({ kind: 'wallet', nama, bal });

      walletHtml += `
        <div data-wallet-idx="${wIdx}" class="cursor-pointer flex items-center justify-between p-3.5 bg-[#FAF8F5] dark:bg-[#161D19] border border-stone-200/70 dark:border-stone-800/80 rounded-2xl hover:border-[#0F5132]/40 transition">
          <div class="flex items-center gap-3">
            ${renderAccountBadgeHtml(nama, 'w-10 h-10')}
            <div>
              <p class="text-xs font-extrabold text-stone-900 dark:text-white">${escapeHtml(nama)}</p>
              <p class="text-[10px] font-semibold text-stone-400">${escapeHtml(tipe)}</p>
            </div>
          </div>
          <p class="text-xs font-extrabold privacy-mask text-[#0F5132] dark:text-emerald-300" data-value="${bal}">${isPrivate ? '••••••••' : toRp(bal)}</p>
        </div>`;
    });

    const aggregatedAssets = {};
    let assetHtml = '';

    porto.forEach(a => {
      const idAset = getProp(a, 'ID_Aset', 'ID Aset') || '';
      const simbol = getProp(a, 'Simbol', 'Nama Aset') || 'Aset';
      const jenisAset = getProp(a, 'Jenis_Aset', 'Jenis Aset', 'Jenis') || '';
      const mataUang = (getProp(a, 'Mata_Uang', 'Mata Uang') || 'IDR').toString().trim().toUpperCase();
      const jumlah = parseFloat((getProp(a, 'Jumlah', 'Unit') || '0').toString().replace(',', '.')) || 0;
      const hargaBeliRaw = extractNumber(getProp(a, 'Harga_Beli', 'Harga Beli'));
      const hargaLiveRaw = getProp(a, 'Harga_Realtime', 'Harga Saat Ini');
      let hargaSekarangRaw = (hargaLiveRaw !== undefined && hargaLiveRaw !== null && hargaLiveRaw !== '') ? extractNumber(hargaLiveRaw) : hargaBeliRaw;
      if (isNaN(hargaSekarangRaw) || hargaSekarangRaw <= 0) hargaSekarangRaw = hargaBeliRaw;

      const fxToIDR = (mataUang !== 'IDR' && jenisAset !== 'Valuta Asing') ? getFxRateToIDR(mataUang) : 1;
      const hargaBeli = hargaBeliRaw * fxToIDR;
      const hargaSekarang = hargaSekarangRaw * fxToIDR;

      const totalValBeli = jumlah * hargaBeli;
      if (!aggregatedAssets[simbol]) {
        aggregatedAssets[simbol] = {
          idAset,
          simbol,
          jenisAset,
          mataUang,
          totalJumlah: 0,
          totalInvestasi: 0,
          hargaSekarang
        };
      }
      aggregatedAssets[simbol].totalJumlah += jumlah;
      aggregatedAssets[simbol].totalInvestasi += totalValBeli;
      if (hargaSekarang > 0) aggregatedAssets[simbol].hargaSekarang = hargaSekarang;
    });

    const assetItems = [];
    Object.values(aggregatedAssets).forEach(a => {
      const avgHargaBeli = a.totalJumlah > 0 ? (a.totalInvestasi / a.totalJumlah) : 0;
      const totalValSekarang = a.totalJumlah * a.hargaSekarang;
      const nominalReturn = totalValSekarang - a.totalInvestasi;
      const pnl = a.totalInvestasi > 0 ? (nominalReturn / a.totalInvestasi) * 100 : 0;
      const pnlColor = nominalReturn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400';
      const pnlSign = nominalReturn > 0 ? '+' : '';

      const assetPayload = {
        kind: 'asset',
        idAset: a.idAset,
        simbol: a.simbol,
        jenisAset: a.jenisAset,
        mataUang: a.mataUang,
        totalJumlah: a.totalJumlah,
        avgHargaBeli,
        totalInvestasi: a.totalInvestasi,
        hargaSekarang: a.hargaSekarang,
        totalValSekarang,
        nominalReturn,
        pnl
      };

      if (a.jenisAset === 'Valuta Asing') {
        const wIdx = walletItems.length;
        walletItems.push(assetPayload);
        walletHtml += `
          <div data-wallet-idx="${wIdx}" class="cursor-pointer flex items-center justify-between p-3.5 bg-[#FAF8F5] dark:bg-[#161D19] border border-stone-200/70 dark:border-stone-800/80 rounded-2xl hover:border-[#0F5132]/40 transition">
            <div class="flex items-center gap-3">
              ${getAssetLogoHtml(a.simbol)}
              <div>
                <p class="text-xs font-extrabold text-stone-900 dark:text-white">${escapeHtml(a.simbol)} Wallet</p>
                <p class="text-[10px] text-stone-400">${a.totalJumlah.toLocaleString('en-US', { maximumFractionDigits: 4 })} Unit • Live: <span class="privacy-mask" data-value="${a.hargaSekarang}">${isPrivate ? '••••••••' : toRp(a.hargaSekarang)}</span></p>
              </div>
            </div>
            <div class="text-right">
              <p class="text-xs font-extrabold privacy-mask text-[#0F5132] dark:text-emerald-300" data-value="${totalValSekarang}">${isPrivate ? '••••••••' : toRp(totalValSekarang)}</p>
              <p class="text-[10px] font-bold ${pnlColor} mt-0.5">${pnlSign}${pnl.toFixed(2)}%</p>
            </div>
          </div>`;
      } else {
        if (portfolioTypeFilter !== 'ALL') {
          const jenisLower = (a.jenisAset || '').toLowerCase();
          if (portfolioTypeFilter === 'Saham') {
            if (!jenisLower.includes('saham')) return;
          } else if (a.jenisAset !== portfolioTypeFilter) {
            return;
          }
        }
        const aIdx = assetItems.length;
        assetItems.push(assetPayload);
        assetHtml += `
          <div data-asset-idx="${aIdx}" class="cursor-pointer p-4 rounded-[22px] bg-white dark:bg-[#111613] border border-stone-200/70 dark:border-stone-800/80 shadow-sm flex items-center justify-between gap-3 hover:border-[#0F5132]/40 transition">
            <div class="flex items-center gap-3 min-w-0">
              ${getAssetLogoHtml(a.simbol)}
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <p class="text-xs font-extrabold text-stone-900 dark:text-white truncate">${escapeHtml(a.simbol)}</p>
                  <span class="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#EDF5F0] dark:bg-emerald-500/15 text-[#0F5132] dark:text-emerald-300">${escapeHtml(a.jenisAset || 'Asset')}</span>
                </div>
                <p class="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">${a.totalJumlah.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${t('unit')} • ${t('live')}: <span class="privacy-mask" data-value="${a.hargaSekarang}">${isPrivate ? '••••••••' : toRp(a.hargaSekarang)}</span></p>
              </div>
            </div>
            <div class="text-right shrink-0">
              <p class="text-xs font-extrabold privacy-mask text-stone-900 dark:text-white" data-value="${totalValSekarang}">${isPrivate ? '••••••••' : toRp(totalValSekarang)}</p>
              <p class="text-[10px] font-bold ${pnlColor} mt-0.5">${pnlSign}${pnl.toFixed(2)}%</p>
            </div>
          </div>`;
      }
    });

    walletContainer._walletItems = walletItems;
    if (walletContainer.dataset.clickBound !== 'true') {
      walletContainer.dataset.clickBound = 'true';
      walletContainer.addEventListener('click', function (e) {
        const el = e.target.closest('[data-wallet-idx]');
        if (!el) return;
        const item = (walletContainer._walletItems || [])[Number(el.getAttribute('data-wallet-idx'))];
        if (!item) return;
        if (item.kind === 'wallet') {
          openWalletDetailModal(item.nama, item.bal);
        } else {
          openAssetDetailModal(item.idAset, item.simbol, item.jenisAset, item.totalJumlah, item.avgHargaBeli, item.totalInvestasi, item.hargaSekarang, item.totalValSekarang, item.nominalReturn, item.pnl, item.mataUang);
        }
      });
    }

    assetContainer._assetItems = assetItems;
    if (assetContainer.dataset.clickBound !== 'true') {
      assetContainer.dataset.clickBound = 'true';
      assetContainer.addEventListener('click', function (e) {
        const el = e.target.closest('[data-asset-idx]');
        if (!el) return;
        const item = (assetContainer._assetItems || [])[Number(el.getAttribute('data-asset-idx'))];
        if (item) {
          openAssetDetailModal(item.idAset, item.simbol, item.jenisAset, item.totalJumlah, item.avgHargaBeli, item.totalInvestasi, item.hargaSekarang, item.totalValSekarang, item.nominalReturn, item.pnl, item.mataUang);
        }
      });
    }

    walletContainer.innerHTML = walletHtml || `<p class="text-center text-xs text-stone-400 italic py-2">${currentLang === 'id' ? 'Belum ada dompet investasi.' : 'No investment wallets yet.'}</p>`;
    assetContainer.innerHTML = assetHtml || `<p class="text-center text-xs text-stone-400 italic py-4 bg-white dark:bg-[#111613] rounded-2xl border border-stone-200/70 dark:border-stone-800">${t('no-asset')}</p>`;
    applyStaggerChildren(walletContainer, ':scope > div', 40, 0);
    applyStaggerChildren(assetContainer, ':scope > div', 40, 80);

    renderGoals();

    let labels = [], dataValues = [];
    const goals = (appData.M_Goals || []).filter(g => (getProp(g, 'Status') || 'ACTIVE').toString().toUpperCase() !== 'COMPLETED');
    let totalGoalSavings = goals.reduce((s, g) => s + extractNumber(getProp(g, 'Terkumpul')), 0);
    if (totalGoalSavings > 0) {
      labels.push(currentLang === 'id' ? 'Tabungan Target' : 'Savings Goals');
      dataValues.push(totalGoalSavings);
    }
    if (rdnBalance > 0) {
      labels.push('Wallets');
      dataValues.push(rdnBalance);
    }
    Object.values(aggregatedAssets).forEach(p => {
      const valIDR = Math.max(0, p.totalJumlah * p.hargaSekarang);
      if (valIDR > 0) {
        labels.push(p.simbol);
        dataValues.push(valIDR);
      }
    });

    const totalNetAsset = dataValues.reduce((a, b) => a + (isNaN(b) ? 0 : b), 0);
    lastPortfolioNetAsset = totalNetAsset;
    const portoCenter = document.getElementById('porto-center-val');
    if (portoCenter) {
      animateRollingNumber(portoCenter, totalNetAsset);
    }

    if (drawChart && document.getElementById('portfolioChart') && typeof Chart !== 'undefined') {
      const isDark = document.documentElement.classList.contains('dark');
      const ctx = document.getElementById('portfolioChart').getContext('2d');
      if (portoChartInstance) portoChartInstance.destroy();
      portoChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: labels.length > 0 ? labels : [currentLang === 'id' ? 'Kosong' : 'Empty'],
          datasets: [{
            data: dataValues.length > 0 ? dataValues : [1],
            backgroundColor: dataValues.length > 0 ? CHART_PALETTE : [isDark ? '#1E2722' : '#E7E5E4'],
            borderColor: isDark ? '#111613' : '#FFFFFF',
            borderWidth: 3,
            hoverOffset: 5
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '74%',
          plugins: { legend: { display: false } }
        }
      });
    }
  }

  window.openAssetDetailModal = function (idAset, simbol, jenisAset, lot, avgHarga, investasi, liveHarga, totalVal, nominalReturn, pnlPercent, mataUang = 'IDR') {
    window.lastAssetData = { idAset, simbol, jenisAset, lot, avgHarga, investasi, liveHarga, totalVal, nominalReturn, pnlPercent, mataUang };
    const simbolEl = document.getElementById('det-aset-simbol');
    if (simbolEl) simbolEl.innerText = simbol;
    const logoEl = document.getElementById('det-aset-logo');
    if (logoEl) logoEl.innerHTML = getAssetLogoHtml(simbol).replace('w-10 h-10', 'w-7 h-7 object-contain rounded-full');

    const btnBeli = document.getElementById('btn-det-beli');
    if (btnBeli) {
      btnBeli.onclick = () => {
        closeModal('modal-asset-detail');
        openModal('modal-buy-asset');
        const formSimbol = document.getElementById('form-asset-simbol');
        if (formSimbol) formSimbol.value = simbol;
      };
    }

    const btnJual = document.getElementById('btn-det-jual');
    if (btnJual) {
      btnJual.onclick = () => {
        closeModal('modal-asset-detail');
        const displaySimbol = document.getElementById('sell-asset-simbol-display');
        if (displaySimbol) displaySimbol.innerText = simbol;
        const displayMax = document.getElementById('sell-asset-max-display');
        if (displayMax) {
          displayMax.innerText = lot.toLocaleString('en-US', { maximumFractionDigits: 6 });
          displayMax.setAttribute('data-raw', lot);
        }
        const inputId = document.getElementById('form-sell-asset-id');
        if (inputId) inputId.value = idAset;
        const inputSimbol = document.getElementById('form-sell-asset-simbol');
        if (inputSimbol) inputSimbol.value = simbol;
        const sellPriceInput = document.getElementById('form-sell-asset-harga');
        const sellPriceLbl = document.getElementById('lbl-sell-price');
        if (sellPriceInput) {
          if (mataUang && mataUang !== 'IDR') {
            if (sellPriceLbl) sellPriceLbl.innerText = currentLang === 'id' ? `Harga Jual per Unit (${mataUang})` : `Selling Price per Unit (${mataUang})`;
            sellPriceInput.oninput = function () { formatDecimalInput(this); };
            sellPriceInput.inputMode = 'decimal';
            sellPriceInput.placeholder = '0.00';
          } else {
            if (sellPriceLbl) sellPriceLbl.innerText = t('lbl-sell-price');
            sellPriceInput.oninput = function () { formatRupiahInput(this); };
            sellPriceInput.inputMode = 'numeric';
            sellPriceInput.placeholder = '0';
          }
        }
        openModal('modal-sell-asset');
      };
    }

    const btnDividen = document.getElementById('btn-det-dividen');
    if (btnDividen) {
      if (jenisAset && jenisAset.toUpperCase().includes('SAHAM')) {
        btnDividen.classList.remove('hidden');
        btnDividen.onclick = () => {
          closeModal('modal-asset-detail');
          window.prepareReceiveDividend(simbol);
        };
      } else {
        btnDividen.classList.add('hidden');
      }
    }

    window.updateAssetDetailCurrencyView();
    openModal('modal-asset-detail');
  };

  window.updateAssetDetailCurrencyView = function () {
    if (!window.lastAssetData) return;
    const { simbol, lot, avgHarga, investasi, liveHarga, totalVal, nominalReturn, pnlPercent } = window.lastAssetData;
    const curr = window.currentActiveCurrency;
    const rate = window.usdExchangeRate || 16250;

    const fmt = num => curr === 'IDR'
      ? toExactIDR(num)
      : '$' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num / rate);

    document.getElementById('det-aset-live').innerText = isPrivate ? '••••••••' : fmt(liveHarga);
    document.getElementById('det-aset-lot').innerText = lot.toLocaleString('en-US', { maximumFractionDigits: 6 }) + ' ' + t('unit');
    document.getElementById('det-aset-avg').innerText = isPrivate ? '••••••••' : fmt(avgHarga);
    document.getElementById('det-aset-invest').innerText = isPrivate ? '••••••••' : fmt(investasi);
    document.getElementById('det-aset-total').innerText = isPrivate ? '••••••••' : fmt(totalVal);

    let pnlSign = nominalReturn > 0 ? '+' : '';
    let pnlColor = nominalReturn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400';
    let fullReturnString = isPrivate ? '••••••••' : `${pnlSign}${fmt(Math.abs(nominalReturn))} (${pnlSign}${pnlPercent.toFixed(2)}%)`;

    document.getElementById('det-aset-return').innerText = fullReturnString;
    document.getElementById('det-aset-return').className = `text-xs font-bold text-right ${pnlColor}`;
    document.getElementById('det-aset-live-change').innerText = fullReturnString;
    document.getElementById('det-aset-live-change').className = `text-xs font-bold mt-1 ${pnlColor}`;

    const allocEl = document.getElementById('det-aset-alloc');
    if (allocEl) {
      const allocPct = lastPortfolioNetAsset > 0 ? ((totalVal / lastPortfolioNetAsset) * 100) : 0;
      allocEl.innerText = `${allocPct.toFixed(1)}%`;
    }
    const typeEl = document.getElementById('det-aset-type');
    if (typeEl) {
      typeEl.innerText = (window.lastAssetData && window.lastAssetData.jenisAset) || '-';
    }

    const btnIdr = document.getElementById('currency-btn-idr');
    const btnUsd = document.getElementById('currency-btn-usd');
    if (btnIdr && btnUsd) {
      if (curr === 'IDR') {
        btnIdr.className = 'px-2.5 py-1 rounded-full bg-[#0F5132] dark:bg-emerald-500 text-white dark:text-[#070908] transition-all duration-200';
        btnUsd.className = 'px-2.5 py-1 rounded-full text-stone-400 dark:text-stone-500 transition-all duration-200';
      } else {
        btnUsd.className = 'px-2.5 py-1 rounded-full bg-[#0F5132] dark:bg-emerald-500 text-white dark:text-[#070908] transition-all duration-200';
        btnIdr.className = 'px-2.5 py-1 rounded-full text-stone-400 dark:text-stone-500 transition-all duration-200';
      }
    }
    renderMockPriceChart(simbol, liveHarga);
  };

  async function renderMockPriceChart(assetName, currentPrice) {
    const canvas = document.getElementById('portoChart');
    if (!canvas || typeof Chart === 'undefined') return;
    const ctx = canvas.getContext('2d');
    const badgeEl = document.getElementById('chart-source-badge');

    let points = 24, volatility = 0.02, endpoint = 'histohour', limit = 24;
    switch (window.currentActiveFilter) {
      case '1H': points = 12; volatility = 0.006; endpoint = 'histominute'; limit = 60; break;
      case '1D': points = 24; volatility = 0.018; endpoint = 'histohour'; limit = 24; break;
      case '1W': points = 14; volatility = 0.035; endpoint = 'histohour'; limit = 168; break;
      case '1M': points = 30; volatility = 0.07; endpoint = 'histoday'; limit = 30; break;
      case '1Y': points = 52; volatility = 0.18; endpoint = 'histoday'; limit = 365; break;
    }

    let chartData = null;
    const jenis = (window.lastAssetData && window.lastAssetData.jenisAset) || '';
    const isCrypto = jenis === 'Cryptocurrency';
    if (isCrypto && assetName) {
      try {
        const fsym = encodeURIComponent(assetName.replace(/USD|IDR/gi, '').trim().toUpperCase());
        const tsym = window.currentActiveCurrency === 'USD' ? 'USD' : 'USD';
        const res = await fetch(`https://min-api.cryptocompare.com/data/v2/${endpoint}?fsym=${fsym}&tsym=${tsym}&limit=${limit}`);
        const json = await res.json();
        if (json && json.Response === 'Success' && json.Data && Array.isArray(json.Data.Data) && json.Data.Data.length > 2) {
          const rate = window.currentActiveCurrency === 'IDR' ? (window.usdExchangeRate || 16250) : 1;
          chartData = json.Data.Data.map(d => Number(d.close) * rate).filter(v => isFinite(v) && v > 0);
          if (badgeEl) {
            badgeEl.innerText = currentLang === 'id' ? 'Grafik Pasar Live' : 'Live Market Chart';
            badgeEl.className = 'text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
          }
        }
      } catch (e) {}
    }

    if (!chartData || chartData.length < 2) {
      chartData = [];
      let tempPrice = currentPrice;
      for (let i = 0; i < points; i++) {
        const change = (Math.random() - 0.48) * volatility;
        tempPrice = tempPrice * (1 + change);
        chartData.unshift(tempPrice);
      }
      chartData[points - 1] = currentPrice;
      if (badgeEl) {
        badgeEl.innerText = currentLang === 'id' ? 'Grafik Simulasi' : 'Simulated Chart';
        badgeEl.className = 'text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400';
      }
    }

    if (window.portoChartInstance) window.portoChartInstance.destroy();
    const gradient = ctx.createLinearGradient(0, 0, 0, 160);
    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

    window.portoChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: chartData.map((_, i) => i.toString()),
        datasets: [{
          data: chartData,
          borderColor: '#10B981',
          borderWidth: 2,
          fill: true,
          backgroundColor: gradient,
          tension: 0.4,
          pointRadius: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false } }
      }
    });
  }

  window.setChartFilter = function (filter) {
    window.currentActiveFilter = filter;
    document.querySelectorAll('.time-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-filter') === filter);
    });
    if (window.lastAssetData) renderMockPriceChart(window.lastAssetData.simbol, window.lastAssetData.liveHarga);
  };

  window.setCurrencyFilter = function (curr) {
    window.currentActiveCurrency = curr;
    window.updateAssetDetailCurrencyView();
  };

