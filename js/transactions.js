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
   * 10. ACCOUNT DECK (3D STACKED SLIDING CARDS) & ACCOUNT CRUD
   * -------------------------------------------------------------------------- */
  function getRegularAccounts(onlyOwn = false) {
    const accounts = appData.M_Akun || [];
    return accounts
      .filter(acc => (!onlyOwn || isOwnRecord(acc)) && matchesFamilyFilter(acc, familyMemberFilter))
      .map(acc => {
        const idAkun = getProp(acc, 'ID_Akun', 'ID Akun', 'ID') || '';
        const namaAkun = getProp(acc, 'Nama_Akun', 'Nama Akun') || 'Akun';
        const tipeAkun = getProp(acc, 'Tipe_Akun', 'Tipe Akun') || 'Bank';
        const valReal = getProp(acc, 'Saldo_Realtime', 'Saldo Realtime');
        const valAwal = getProp(acc, 'Saldo_Awal', 'Saldo Awal');
        const nominal = extractNumber((valReal !== undefined && valReal !== null && valReal !== '') ? valReal : valAwal);
        const atasNama = getProp(acc, 'Atas_Nama', 'Atas Nama') || '';
        const noRek = getProp(acc, 'Nomor_Rekening', 'Nomor Rekening', 'No_Rekening', 'Rekening') || '';
        const isOwn = isOwnRecord(acc);
        const ownerName = acc._ownerName || '';
        return { acc, idAkun, namaAkun, tipeAkun, nominal, atasNama, noRek, isOwn, ownerName };
      })
      .filter(item => !(item.tipeAkun === 'Wallet Investasi' || item.namaAkun.toUpperCase().includes('RDN')))
      .sort((a, b) => b.nominal - a.nominal);
  }

  function resolveCardTheme(namaAkun, tipeAkun, idx) {
    const lower = (namaAkun || '').toLowerCase();
    const tipeLower = (tipeAkun || '').toLowerCase();
    if (lower.includes('bca')) return CARD_THEMES.bca;
    if (lower.includes('mandiri')) return CARD_THEMES.mandiri;
    if (lower.includes('bni')) return CARD_THEMES.bni;
    if (tipeLower.includes('wallet') || lower.includes('gopay') || lower.includes('ovo') || lower.includes('dana') || lower.includes('shopee') || lower.includes('link')) return CARD_THEMES.ewallet;
    if (tipeLower.includes('tunai') || lower.includes('cash')) return CARD_THEMES.gold;
    return idx % 2 === 0 ? CARD_THEMES.emerald : CARD_THEMES.obsidian;
  }

  function renderAccounts() {
    const stage = document.getElementById('accounts-list');
    const dotsEl = document.getElementById('accounts-deck-dots');
    const counterEl = document.getElementById('accounts-deck-counter');

    const selectTrx = document.getElementById('form-trx-account');
    const selectTfFrom = document.getElementById('form-tf-from');
    const selectTfTo = document.getElementById('form-tf-to');
    const selAst = document.getElementById('form-asset-account');
    const selSellAst = document.getElementById('form-sell-asset-account');
    const selWdGoal = document.getElementById('form-withdraw-account');
    const selAddGoal = document.getElementById('form-add-savings-account');
    const selRec = document.getElementById('form-rec-account');
    const selExport = document.getElementById('export-pdf-account');
    const selDiv = document.getElementById('form-dividend-account');

    const allAccounts = (appData.M_Akun || [])
      .filter(acc => isOwnRecord(acc))
      .map(acc => {
        const namaAkun = getProp(acc, 'Nama_Akun', 'Nama Akun') || 'Akun';
        const tipeAkun = getProp(acc, 'Tipe_Akun', 'Tipe Akun') || '';
        const valReal = getProp(acc, 'Saldo_Realtime', 'Saldo Realtime');
        const valAwal = getProp(acc, 'Saldo_Awal', 'Saldo Awal');
        const nominal = extractNumber((valReal !== undefined && valReal !== null && valReal !== '') ? valReal : valAwal);
        return { namaAkun, tipeAkun, nominal };
      }).sort((a, b) => b.nominal - a.nominal);

    let optsAll = '';
    let optsRegular = '';
    let optsExport = `<option value="ALL">${t('opt-all-accounts')}</option>`;

    allAccounts.forEach(item => {
      const isWallet = item.tipeAkun === 'Wallet Investasi' || item.namaAkun.toUpperCase().includes('RDN');
      optsAll += `<option value="${escapeHtml(item.namaAkun)}">${escapeHtml(item.namaAkun)}</option>`;
      optsExport += `<option value="${escapeHtml(item.namaAkun)}">${escapeHtml(item.namaAkun)}</option>`;
      if (!isWallet) {
        optsRegular += `<option value="${escapeHtml(item.namaAkun)}">${escapeHtml(item.namaAkun)}</option>`;
      }
    });

    // Foreign currency wallets from M_Portofolio
    const porto = appData.M_Portofolio || [];
    let valasAgg = {};
    porto.forEach(a => {
      if (isOwnRecord(a) && getProp(a, 'Jenis_Aset', 'Jenis Aset', 'Jenis') === 'Valuta Asing') {
        const sim = getProp(a, 'Simbol', 'Nama Aset');
        const qty = parseFloat((getProp(a, 'Jumlah', 'Unit') || '0').toString().replace(',', '.')) || 0;
        valasAgg[sim] = (valasAgg[sim] || 0) + qty;
      }
    });
    for (let sim in valasAgg) {
      if (valasAgg[sim] > 0) {
        const valasOpt = `<option value="VALAS_${escapeHtml(sim)}">${escapeHtml(sim)} Wallet</option>`;
        optsAll += valasOpt;
        optsRegular += valasOpt;
        optsExport += valasOpt;
      }
    }

    if (selectTrx) selectTrx.innerHTML = optsRegular;
    if (selWdGoal) selWdGoal.innerHTML = optsRegular;
    if (selAddGoal) selAddGoal.innerHTML = optsRegular;
    if (selRec) selRec.innerHTML = optsRegular;
    if (selectTfFrom) selectTfFrom.innerHTML = optsAll;
    if (selectTfTo) selectTfTo.innerHTML = optsAll;
    if (selAst) {
      selAst.innerHTML = optsAll;
      selAst.onchange = window.handleBuyAssetAccountChange;
    }
    if (selSellAst) selSellAst.innerHTML = optsAll;
    if (selDiv) selDiv.innerHTML = optsAll;
    if (selExport) selExport.innerHTML = optsExport;

    // Render 3D Stacked Account Deck
    if (!stage) return;
    if (isDataLoading && !hasLoadedOnce) {
      stage.style.height = '182px';
      stage.innerHTML = `
        <div class="w-full h-[162px] rounded-[24px] p-5 bg-white/5 border border-white/10 flex flex-col justify-between">
          <div class="flex justify-between items-start">
            <div class="space-y-2">
              <div class="h-4 w-24 skeleton-line"></div>
              <div class="h-5 w-36 skeleton-line"></div>
            </div>
            <div class="w-7 h-7 rounded-full skeleton-line"></div>
          </div>
          <div class="space-y-2">
            <div class="h-3 w-20 skeleton-line"></div>
            <div class="h-6 w-40 skeleton-line"></div>
          </div>
        </div>`;
      if (dotsEl) dotsEl.innerHTML = '';
      if (counterEl) counterEl.textContent = '•••';
      return;
    }

    const regularAccounts = getRegularAccounts();
    if (regularAccounts.length === 0) {
      stage.style.height = '130px';
      stage.innerHTML = `
        <div class="w-full h-full rounded-[24px] border border-dashed border-white/20 flex flex-col items-center justify-center text-center p-4">
          <p class="text-xs font-bold text-stone-300 mb-2">${t('no-acc')}</p>
          <button type="button" onclick="openAccountModal()" class="text-[11px] font-bold px-3.5 py-1.5 rounded-full bg-emerald-500 text-[#070908]">${t('btn-add-acc')}</button>
        </div>`;
      if (dotsEl) dotsEl.innerHTML = '';
      if (counterEl) counterEl.textContent = '0/0';
      return;
    }

    if (activeDeckIndex >= regularAccounts.length) activeDeckIndex = 0;
    if (activeDeckIndex < 0) activeDeckIndex = regularAccounts.length - 1;

    const visibleStack = Math.min(regularAccounts.length, 3);
    stage.style.position = 'relative';
    stage.style.perspective = '1100px';
    stage.style.height = `${168 + (visibleStack - 1) * 16}px`;
    stage.style.touchAction = 'pan-y';

    stage.innerHTML = regularAccounts.map((acc, idx) => {
      const rel = (idx - activeDeckIndex + regularAccounts.length) % regularAccounts.length;
      const theme = resolveCardTheme(acc.namaAkun, acc.tipeAkun, idx);
      const isFront = rel === 0;
      const isHidden = rel >= 3;

      const translateY = rel * 14;
      const scale = Math.max(0.86, 1 - rel * 0.055);
      const zIndex = 30 - rel;
      const opacity = isHidden ? 0 : Math.max(0.55, 1 - rel * 0.22);
      const brightness = isFront ? 'brightness(1)' : `brightness(${1 - rel * 0.14})`;

      return `
        <div
          data-deck-index="${idx}"
          data-acc-action="${isFront ? 'detail' : 'select'}"
          style="
            position: absolute;
            left: 0;
            right: 0;
            top: 0;
            height: 162px;
            background: ${theme.bg};
            transform: translate3d(0, ${translateY}px, 0) scale(${scale});
            z-index: ${zIndex};
            opacity: ${opacity};
            filter: ${brightness};
            transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease, filter 0.35s ease;
            pointer-events: ${isHidden ? 'none' : 'auto'};
          "
          class="rounded-[24px] p-5 text-white border border-white/15 shadow-[0_18px_36px_rgba(0,0,0,0.45)] flex flex-col justify-between select-none overflow-hidden cursor-pointer"
        >
          <div class="absolute -right-10 -top-10 w-36 h-36 rounded-full opacity-20 pointer-events-none" style="background: radial-gradient(circle, ${theme.accent}, transparent 70%);"></div>

          <div class="flex items-start justify-between gap-2 relative z-10">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-[9px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full bg-white/12 text-white/90 border border-white/10">${escapeHtml(acc.tipeAkun || theme.badge)}</span>
                ${!acc.isOwn && acc.ownerName ? `<span class="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/25">${escapeHtml(acc.ownerName)}</span>` : ''}
                <span class="text-[11px] font-mono text-white/65 tracking-wider">${escapeHtml(acc.noRek || '•••• ••••')}</span>
              </div>
              <h4 class="text-base font-extrabold tracking-tight text-white mt-1.5">${escapeHtml(acc.namaAkun)}</h4>
            </div>

            <div class="flex items-center gap-1.5">
              ${acc.isOwn ? `<button type="button" data-acc-action="edit" data-deck-index="${idx}" class="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition" title="Edit Akun">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
              </button>` : `<span class="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-white/70">Read-Only</span>`}
            </div>
          </div>

          <div class="flex items-end justify-between relative z-10">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-wider text-white/60">${currentLang === 'id' ? 'Saldo Tersedia' : 'Available Balance'}</p>
              <p class="text-xl font-black tracking-tight text-white privacy-mask mt-0.5" data-value="${acc.nominal}">${isPrivate ? '••••••••' : toRp(acc.nominal)}</p>
            </div>
            <div class="w-9 h-6 rounded-md bg-gradient-to-br from-amber-200/80 to-amber-400/60 border border-amber-100/40 flex items-center justify-center opacity-85">
              <div class="w-5 h-3.5 border border-amber-900/30 rounded-xs"></div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (counterEl) counterEl.textContent = `${activeDeckIndex + 1}/${regularAccounts.length}`;
    if (shouldCascadeReveal) {
      stage.classList.remove('stagger-cascade');
      void stage.offsetWidth;
      stage.style.animationDelay = '140ms';
      stage.classList.add('stagger-cascade');
    }
    if (dotsEl) {
      dotsEl.innerHTML = regularAccounts.map((_, idx) => {
        const active = idx === activeDeckIndex;
        return `<button type="button" onclick="selectAccountCard(${idx})" aria-label="Card ${idx + 1}" class="h-1.5 rounded-full transition-all duration-300 ${active ? 'w-5 bg-emerald-400' : 'w-1.5 bg-white/25 hover:bg-white/45'}"></button>`;
      }).join('');
    }

    stage._deckAccounts = regularAccounts;
    if (stage.dataset.clickBound !== 'true') {
      stage.dataset.clickBound = 'true';
      stage.addEventListener('click', function (e) {
        const editBtn = e.target.closest('[data-acc-action="edit"]');
        if (editBtn) {
          e.stopPropagation();
          const idx = Number(editBtn.getAttribute('data-deck-index'));
          const acc = (stage._deckAccounts || [])[idx];
          if (acc) openAccountModal(acc.idAkun, acc.namaAkun);
          return;
        }
        const card = e.target.closest('[data-acc-action]');
        if (!card) return;
        const idx = Number(card.getAttribute('data-deck-index'));
        if (stage._wasDragged) return;
        const action = card.getAttribute('data-acc-action');
        if (action === 'select') {
          selectAccountCard(idx);
        } else if (action === 'detail') {
          const acc = (stage._deckAccounts || [])[idx];
          if (acc) openAccountDetailModal(acc.idAkun, acc.namaAkun, acc.atasNama, acc.noRek, acc.nominal, acc.tipeAkun);
        }
      });
    }

    bindAccountDeckSwipe(stage);
  }

  function bindAccountDeckSwipe(stage) {
    if (!stage || stage.dataset.swipeBound === 'true') return;
    stage.dataset.swipeBound = 'true';
    let startX = 0, deltaX = 0, isDragging = false;

    stage.addEventListener('touchstart', e => {
      if (!e.touches || !e.touches[0]) return;
      startX = e.touches[0].clientX;
      deltaX = 0;
      isDragging = true;
      stage._wasDragged = false;
    }, { passive: true });

    stage.addEventListener('touchmove', e => {
      if (!isDragging || !e.touches || !e.touches[0]) return;
      deltaX = e.touches[0].clientX - startX;
      if (Math.abs(deltaX) > 12) stage._wasDragged = true;
    }, { passive: true });

    stage.addEventListener('touchend', () => {
      if (!isDragging) return;
      isDragging = false;
      if (Math.abs(deltaX) > 42) {
        slideAccountDeck(deltaX < 0 ? 1 : -1);
      }
      deltaX = 0;
      setTimeout(() => { stage._wasDragged = false; }, 50);
    });

    stage.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      startX = e.clientX;
      deltaX = 0;
      isDragging = true;
      stage._wasDragged = false;
    });

    window.addEventListener('mousemove', e => {
      if (!isDragging) return;
      deltaX = e.clientX - startX;
      if (Math.abs(deltaX) > 12) stage._wasDragged = true;
    });

    window.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      if (Math.abs(deltaX) > 42) {
        slideAccountDeck(deltaX < 0 ? 1 : -1);
      }
      deltaX = 0;
      setTimeout(() => { stage._wasDragged = false; }, 50);
    });
  }

  window.slideAccountDeck = function (step) {
    const accounts = getRegularAccounts();
    if (accounts.length <= 1) return;
    activeDeckIndex = (activeDeckIndex + step + accounts.length) % accounts.length;
    renderAccounts();
  };

  window.selectAccountCard = function (index) {
    const accounts = getRegularAccounts();
    if (index < 0 || index >= accounts.length) return;
    activeDeckIndex = index;
    renderAccounts();
  };

  window.openAccountDetailModal = function (idAkun, name, holder, number, balance, tipeAkun) {
    activeAccountDetail = { idAkun, name, holder, number, balance, tipeAkun };
    const idEl = document.getElementById('det-acc-id');
    if (idEl) idEl.value = idAkun || '';
    const iconContainer = document.getElementById('det-acc-icon-container');
    if (iconContainer) iconContainer.innerHTML = renderAccountBadgeHtml(name, 'w-16 h-16 p-2 border-2 shadow-sm');

    document.getElementById('det-acc-name').innerText = name || '-';
    document.getElementById('det-acc-holder').innerText = holder || '-';
    document.getElementById('det-acc-number').innerText = number || '-';

    const balEl = document.getElementById('det-acc-balance');
    if (balEl) {
      balEl.setAttribute('data-value', balance);
      balEl.innerText = isPrivate ? '••••••••' : toRp(balance);
    }

    const copyBtn = document.getElementById('btn-copy-acc');
    if (copyBtn) {
      const nameLower = (name || '').toLowerCase();
      if (nameLower.includes('tunai') || nameLower.includes('cash') || nameLower.includes('dompet')) {
        copyBtn.classList.add('hidden');
      } else {
        copyBtn.classList.remove('hidden');
      }
    }
    openModal('modal-account-detail');
  };

  window.openEditAccountFromDetail = function () {
    closeModal('modal-account-detail');
    if (activeAccountDetail) {
      openAccountModal(activeAccountDetail.idAkun, activeAccountDetail.name);
    }
  };

  window.openAccountModal = function (idAkun, namaAkun) {
    const existing = getRegularAccounts(true).find(a => (idAkun && a.idAkun === idAkun) || (namaAkun && a.namaAkun === namaAkun));
    const titleEl = document.getElementById('mod-manage-acc-title');
    const modeEl = document.getElementById('form-acc-mode');
    const idEl = document.getElementById('form-acc-id');
    const oldNameEl = document.getElementById('form-acc-old-name');
    const oldBalEl = document.getElementById('form-acc-old-bal');
    const typeEl = document.getElementById('form-acc-type');
    const nameEl = document.getElementById('form-acc-name');
    const holderEl = document.getElementById('form-acc-holder');
    const numEl = document.getElementById('form-acc-number');
    const balEl = document.getElementById('form-acc-balance');
    const lblBal = document.getElementById('lbl-acc-balance-input');
    const recSec = document.getElementById('acc-reconcile-section');
    const delBtn = document.getElementById('btn-delete-account');
    const recCheck = document.getElementById('form-acc-record-adj');
    const recNote = document.getElementById('form-acc-adj-note');
    if (recCheck) recCheck.checked = false;
    if (recNote) recNote.value = '';

    if (existing) {
      if (titleEl) titleEl.innerText = currentLang === 'id' ? 'Edit Rekening' : 'Edit Account';
      if (modeEl) modeEl.value = 'edit';
      if (idEl) idEl.value = existing.idAkun;
      if (oldNameEl) oldNameEl.value = existing.namaAkun;
      if (oldBalEl) oldBalEl.value = existing.nominal;
      if (typeEl) typeEl.value = existing.tipeAkun || 'Bank';
      if (nameEl) nameEl.value = existing.namaAkun;
      if (holderEl) holderEl.value = existing.atasNama || '';
      if (numEl) numEl.value = existing.noRek || '';
      if (balEl) balEl.value = new Intl.NumberFormat('id-ID').format(existing.nominal || 0);
      if (lblBal) lblBal.innerText = currentLang === 'id' ? 'Saldo Aktual (Rp)' : 'Current Balance (Rp)';
      if (recSec) recSec.classList.remove('hidden');
      if (delBtn) delBtn.classList.remove('hidden');
    } else {
      if (titleEl) titleEl.innerText = currentLang === 'id' ? 'Tambah Rekening' : 'Add Account';
      if (modeEl) modeEl.value = 'add';
      if (idEl) idEl.value = '';
      if (oldNameEl) oldNameEl.value = '';
      if (oldBalEl) oldBalEl.value = '0';
      if (typeEl) typeEl.value = 'Bank';
      if (nameEl) nameEl.value = '';
      if (holderEl) holderEl.value = sessionName || '';
      if (numEl) numEl.value = '';
      if (balEl) balEl.value = '';
      if (lblBal) lblBal.innerText = currentLang === 'id' ? 'Saldo Awal (Rp)' : 'Initial Balance (Rp)';
      if (recSec) recSec.classList.add('hidden');
      if (delBtn) delBtn.classList.add('hidden');
    }

    openModal('modal-manage-account');
  };

  window.submitAccountForm = async function () {
    const mode = document.getElementById('form-acc-mode')?.value || 'add';
    const idAkun = document.getElementById('form-acc-id')?.value || '';
    const oldNama = document.getElementById('form-acc-old-name')?.value || '';
    const tipe = document.getElementById('form-acc-type')?.value || 'Bank';
    const nama = (document.getElementById('form-acc-name')?.value || '').trim();
    const atasNama = (document.getElementById('form-acc-holder')?.value || '').trim();
    const noRek = (document.getElementById('form-acc-number')?.value || '').trim();
    const saldo = extractNumber(document.getElementById('form-acc-balance')?.value);
    const recordAdjustment = document.getElementById('form-acc-record-adj')?.checked || false;
    const adjNote = (document.getElementById('form-acc-adj-note')?.value || '').trim();

    if (!nama) {
      showToast(currentLang === 'id' ? 'Nama rekening wajib diisi.' : 'Account name is required.', 'warning');
      return;
    }

    setBtnState('btn-save-account', true);
    let ok = false;
    if (mode === 'edit') {
      ok = await apiPost({
        action: 'updateAccount',
        idAkun,
        oldNama,
        nama,
        tipe,
        atasNama,
        noRek,
        saldo,
        recordAdjustment,
        adjNote
      });
    } else {
      ok = await apiPost({
        action: 'addAccount',
        nama,
        tipe,
        atasNama,
        noRek,
        saldo
      });
    }

    if (ok) {
      closeModal('modal-manage-account');
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Rekening berhasil disimpan' : 'Account saved', 'success');
    }
    setBtnState('btn-save-account', false);
  };

  window.deleteAccountAction = async function () {
    const idAkun = document.getElementById('form-acc-id')?.value || '';
    const nama = document.getElementById('form-acc-old-name')?.value || document.getElementById('form-acc-name')?.value || '';
    if (!nama && !idAkun) return;
    if (!confirm(currentLang === 'id' ? `Hapus rekening "${nama}"?` : `Delete account "${nama}"?`)) return;

    setBtnState('btn-delete-account', true);
    if (await apiPost({ action: 'deleteAccount', idAkun, nama })) {
      closeModal('modal-manage-account');
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Rekening dihapus' : 'Account deleted', 'info');
    }
    setBtnState('btn-delete-account', false);
  };

  window.copyAccountInfo = function () {
    const bank = document.getElementById('det-acc-name').innerText;
    const nama = document.getElementById('det-acc-holder').innerText;
    const norek = document.getElementById('det-acc-number').innerText;
    if (nama === '-' && norek === '-') {
      showToast(currentLang === 'en' ? 'Account details not yet added.' : 'Detail rekening belum ditambahkan.', 'warning');
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`*${bank}*\n_${nama}_\n${norek}`).then(() => {
        showToast(currentLang === 'en' ? 'Copied!' : 'Berhasil disalin!', 'success');
      });
    }
  };

  /* --------------------------------------------------------------------------
   * 11. TRANSACTIONS, TRANSFERS & AI RECEIPT SCANNER
   * -------------------------------------------------------------------------- */
  window.toggleAdvanceMode = function () {
    window.isAdvanceMode = !window.isAdvanceMode;
    const btn = document.getElementById('btn-advance-mode');
    const catSelect = document.getElementById('form-trx-category');
    if (btn) {
      if (window.isAdvanceMode) {
        btn.classList.add('bg-[#0F5132]', 'text-white');
        btn.classList.remove('text-[#0F5132]');
        if (catSelect && catSelect.parentElement) catSelect.parentElement.classList.add('hidden');
      } else {
        btn.classList.remove('bg-[#0F5132]', 'text-white');
        btn.classList.add('text-[#0F5132]');
        if (catSelect && catSelect.parentElement) catSelect.parentElement.classList.remove('hidden');
      }
    }
    window.renderScannedItems();
  };

  window.updateScannedItem = function (index, field, value) {
    if (!currentScannedItems[index]) return;
    if (field === 'price' || field === 'qty') {
      currentScannedItems[index][field] = parseFloat(value) || 0;
    } else {
      currentScannedItems[index][field] = value;
    }
    if (field === 'price') {
      let totalBelanja = currentScannedItems.reduce((sum, item) => sum + (item.price || 0), 0);
      const amountInput = document.getElementById('form-trx-amount');
      if (amountInput) {
        amountInput.value = totalBelanja;
        formatRupiahInput(amountInput);
      }
    }
  };

  window.removeScannedItem = function (index) {
    const container = document.getElementById('itemsContainer');
    const row = container && container.children[index];
    const finishRemove = () => {
      currentScannedItems.splice(index, 1);
      window.renderScannedItems();
      let totalBelanja = currentScannedItems.reduce((sum, item) => sum + (item.price || 0), 0);
      const amountInput = document.getElementById('form-trx-amount');
      if (amountInput) {
        amountInput.value = totalBelanja;
        formatRupiahInput(amountInput);
      }
    };
    if (row) {
      row.classList.add('item-exiting');
      setTimeout(finishRemove, 200);
    } else {
      finishRemove();
    }
  };

  window.renderScannedItems = function () {
    const section = document.getElementById('itemListSection');
    const container = document.getElementById('itemsContainer');
    if (!container || !section) return;
    container.innerHTML = '';

    if (!currentScannedItems || currentScannedItems.length === 0) {
      section.classList.add('hidden');
      window.isAdvanceMode = false;
      const btnAdv = document.getElementById('btn-advance-mode');
      if (btnAdv) {
        btnAdv.classList.remove('bg-[#0F5132]', 'text-white');
        btnAdv.classList.add('text-[#0F5132]');
      }
      const catSelect = document.getElementById('form-trx-category');
      if (catSelect && catSelect.parentElement) catSelect.parentElement.classList.remove('hidden');
      return;
    }
    section.classList.remove('hidden');
    section.classList.add('layout-expand');

    const typeEl = document.getElementById('form-trx-tipe');
    const type = typeEl ? typeEl.value : 'OUTFLOW';
    const catOptionsList = getCategoriesForType(type === 'INFLOW' ? 'INFLOW' : 'OUTFLOW');
    const mainCatEl = document.getElementById('form-trx-category');
    const mainCat = (mainCatEl ? mainCatEl.value : null) || catOptionsList[0];

    let totalBelanja = 0;

    currentScannedItems.forEach((item, index) => {
      const qty = item.qty || 1;
      const price = item.price || 0;
      totalBelanja += price;
      const hargaSatuan = qty > 0 ? price / qty : 0;
      const itemCat = item.category || mainCat;

      if (window.isAdvanceMode) {
        let catSelectHtml = `<select onchange="window.updateScannedItem(${index}, 'category', this.value)" class="w-full mt-1.5 bg-white dark:bg-[#111613] border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 text-[10px] font-bold outline-none text-stone-700 dark:text-stone-300">`;
        catOptionsList.forEach(opt => {
          catSelectHtml += `<option value="${opt}" ${itemCat === opt ? 'selected' : ''}>${opt}</option>`;
        });
        catSelectHtml += `</select>`;

        container.innerHTML += `
          <div class="flex flex-col gap-1 py-2 border-b border-stone-200 dark:border-stone-800 last:border-0 relative">
            <div class="flex justify-between items-start gap-2">
              <div class="flex-1">
                <input type="text" onchange="window.updateScannedItem(${index}, 'name', this.value)" value="${escapeHtml(item.name)}" class="w-full bg-white dark:bg-[#111613] border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 text-xs font-bold uppercase text-stone-800 dark:text-stone-200 outline-none focus:border-[#0F5132] transition">
                ${catSelectHtml}
              </div>
              <div class="w-14">
                <input type="number" onchange="window.updateScannedItem(${index}, 'qty', this.value)" value="${qty}" class="w-full bg-white dark:bg-[#111613] border border-stone-200 dark:border-stone-700 rounded-lg px-1 py-1.5 text-[10px] text-center text-stone-800 dark:text-stone-200 outline-none focus:border-[#0F5132] transition">
              </div>
              <div class="w-24">
                <input type="number" onchange="window.updateScannedItem(${index}, 'price', this.value)" value="${price}" class="w-full bg-white dark:bg-[#111613] border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 text-xs font-bold text-right text-stone-800 dark:text-stone-200 outline-none focus:border-[#0F5132] transition">
              </div>
              <button type="button" onclick="window.removeScannedItem(${index})" class="text-red-500 bg-red-50 dark:bg-red-900/30 p-2 rounded-lg hover:bg-red-100 transition active:scale-95">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
              </button>
            </div>
          </div>`;
      } else {
        const catLabel = item.category && item.category !== mainCat ? `<span class="text-[9px] text-[#0F5132] dark:text-emerald-400 font-bold mt-0.5">Kat: ${escapeHtml(item.category)}</span>` : '';
        container.innerHTML += `
          <div class="flex justify-between items-center text-xs py-1.5 border-b border-stone-200/70 dark:border-stone-800 last:border-0">
            <div class="flex flex-col w-2/3 pr-2">
              <span class="text-stone-700 dark:text-stone-200 font-bold uppercase truncate">${escapeHtml(item.name)}</span>
              <span class="text-[10px] text-stone-500 font-medium">${qty}x @ ${toRp(hargaSatuan)}</span>
              ${catLabel}
            </div>
            <span class="text-stone-800 dark:text-stone-100 font-bold whitespace-nowrap text-right text-sm">${toRp(price)}</span>
          </div>`;
      }
    });

    if (window.isAdvanceMode) {
      const amountInput = document.getElementById('form-trx-amount');
      if (amountInput) {
        amountInput.value = totalBelanja;
        formatRupiahInput(amountInput);
      }
    }
  };

  window.submitTransaction = async function () {
    const btn = document.getElementById('form-trx-submit-btn');
    if (btn && btn.disabled) return;

    const editId = (document.getElementById('form-trx-id')?.value || '').trim();
    const amount = extractNumber(document.getElementById('form-trx-amount').value);
    const account = document.getElementById('form-trx-account').value;
    const type = document.getElementById('form-trx-tipe').value;
    const category = document.getElementById('form-trx-category').value;
    const admin = extractNumber(document.getElementById('form-trx-admin').value) || 0;
    const desc = document.getElementById('form-trx-desc').value;
    const combinedDateTime = `${document.getElementById('form-trx-date').value} ${document.getElementById('form-trx-time').value}`;

    if (amount <= 0 || !account || !category) return;

    if (editId) {
      setBtnState('form-trx-submit-btn', true);
      try {
        if (await apiPost({
          action: 'updateTransaction',
          idTrx: editId,
          tipe: type,
          akun: account,
          jumlah: amount,
          kategori: category,
          keterangan: desc,
          tanggal: combinedDateTime
        })) {
          await fetchAllData();
          closeModal('modal-trx', true);
          showToast(currentLang === 'id' ? 'Transaksi diperbarui' : 'Transaction updated', 'success');
        }
      } finally {
        setBtnState('form-trx-submit-btn', false);
        validateTrxForm();
      }
      return;
    }

    if (type === 'OUTFLOW' && !account.startsWith('VALAS_')) {
      const accData = (appData.M_Akun || []).find(a => getProp(a, 'Nama_Akun', 'Nama Akun') === account);
      if (accData) {
        const valReal = getProp(accData, 'Saldo_Realtime', 'Saldo Realtime', 'Saldo_Awal', 'Saldo Awal');
        if (extractNumber(valReal) < (amount + admin)) {
          showToast(currentLang === 'id' ? 'Saldo rekening tidak mencukupi.' : 'Insufficient account balance.', 'warning');
          return;
        }
      }
    }

    setBtnState('form-trx-submit-btn', true);
    try {

    let receiptRefId = 'REF-' + new Date().getTime();
    let itemsByCategory = {};
    let hasCustomCategory = false;

    const itemsToSend = JSON.parse(JSON.stringify(currentScannedItems));
    const isAdvMode = window.isAdvanceMode;

    let totalRawPrice = itemsToSend.reduce((s, item) => s + (item.price || 0), 0);
    let discountRatio = (totalRawPrice > 0 && amount > 0) ? (amount / totalRawPrice) : 1;

    if (itemsToSend.length > 0) {
      itemsToSend.forEach(item => {
        let cat = item.category || category;
        if (cat !== category) hasCustomCategory = true;
        if (!itemsByCategory[cat]) itemsByCategory[cat] = { total: 0, items: [] };
        item.price = Math.round((item.price || 0) * discountRatio);
        itemsByCategory[cat].items.push(item);
        itemsByCategory[cat].total += item.price;
      });
    }

    let sumAfterDiscount = Object.values(itemsByCategory).reduce((s, g) => s + g.total, 0);
    let selisihPembulatan = amount - sumAfterDiscount;

    if (hasCustomCategory && selisihPembulatan !== 0) {
      let catKeys = Object.keys(itemsByCategory);
      if (catKeys.length > 0) {
        let lastCat = catKeys[catKeys.length - 1];
        itemsByCategory[lastCat].total += selisihPembulatan;
        let lastGroupItems = itemsByCategory[lastCat].items;
        if (lastGroupItems.length > 0) lastGroupItems[lastGroupItems.length - 1].price += selisihPembulatan;
      }
    }

    if (isAdvMode && hasCustomCategory) {
      const batchList = [];
      for (const cat in itemsByCategory) {
        const group = itemsByCategory[cat];
        batchList.push({
          tipe: type,
          akun: account,
          jumlah: group.total,
          kategori: cat,
          keterangan: desc,
          tanggal: combinedDateTime,
          itemsDetail: JSON.stringify(group.items),
          refId: receiptRefId
        });
      }
      if (admin > 0) {
        batchList.push({
          tipe: 'OUTFLOW',
          akun: account,
          jumlah: admin,
          kategori: 'Biaya Admin',
          keterangan: 'Admin trx split',
          tanggal: combinedDateTime,
          refId: receiptRefId
        });
      }

      if (await apiPost({ action: 'addBatchTransactions', transactions: batchList })) {
        await fetchAllData();
        closeModal('modal-trx', true);
        showToast(currentLang === 'id' ? 'Transaksi tersimpan' : 'Transaction saved', 'success');
      }
      return;
    }

    if (selisihPembulatan !== 0 && !hasCustomCategory && itemsToSend.length > 0) {
      itemsToSend[itemsToSend.length - 1].price += selisihPembulatan;
    }

    if (await apiPost({
      action: 'addTransaction',
      tipe: type,
      akun: account,
      jumlah: amount,
      admin: admin,
      kategori: category,
      keterangan: desc,
      tanggal: combinedDateTime,
      itemsDetail: JSON.stringify(itemsToSend),
      refId: receiptRefId
    })) {
      await fetchAllData();
      closeModal('modal-trx', true);
      showToast(currentLang === 'id' ? 'Transaksi tersimpan' : 'Transaction saved', 'success');
    }
    } finally {
      setBtnState('form-trx-submit-btn', false);
      validateTrxForm();
    }
  };

  window.deleteTransactionFromDetail = async function () {
    if (!activeDetailTrxId) return;
    if (!confirm(currentLang === 'id' ? 'Hapus transaksi ini dan pulihkan saldo?' : 'Delete this transaction and restore balance?')) return;
    setBtnState('btn-dtl-delete', true);
    if (await apiPost({ action: 'deleteTransaction', idTrx: activeDetailTrxId })) {
      closeModal('modal-transaction-detail');
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Transaksi dihapus' : 'Transaction deleted', 'info');
    }
    setBtnState('btn-dtl-delete', false);
  };

  window.submitTransfer = async function () {
    const fromAcc = document.getElementById('form-tf-from').value;
    const toAcc = document.getElementById('form-tf-to').value;
    const amount = extractNumber(document.getElementById('form-tf-amount').value);
    const admin = extractNumber(document.getElementById('form-tf-admin').value) || 0;
    const descRaw = document.getElementById('form-tf-desc').value;

    if (amount <= 0 || !fromAcc || !toAcc || fromAcc === toAcc) {
      showToast(currentLang === 'id' ? 'Pilih akun asal & tujuan berbeda dengan nominal > 0.' : 'Select distinct accounts and amount > 0.', 'warning');
      return;
    }

    const accFromData = (appData.M_Akun || []).find(a => getProp(a, 'Nama_Akun', 'Nama Akun') === fromAcc);
    if (accFromData) {
      const valReal = getProp(accFromData, 'Saldo_Realtime', 'Saldo Realtime', 'Saldo_Awal', 'Saldo Awal');
      if (extractNumber(valReal) < (amount + admin)) {
        showToast(currentLang === 'id' ? 'Saldo rekening asal tidak mencukupi.' : 'Insufficient balance in source account.', 'warning');
        return;
      }
    }

    setBtnState('btn-tf-submit', true);
    if (await apiPost({
      action: 'transfer',
      fromAcc: fromAcc,
      toAcc: toAcc,
      amount: amount,
      admin: admin,
      desc: descRaw
    })) {
      closeModal('modal-transfer');
      document.getElementById('form-tf-amount').value = '';
      document.getElementById('form-tf-admin').value = '';
      document.getElementById('form-tf-desc').value = '';
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Transfer berhasil' : 'Transfer completed', 'success');
    }
    setBtnState('btn-tf-submit', false);
  };

  /* --------------------------------------------------------------------------
   * 12. RECEIPT SCANNER (GEMINI AI)
   * -------------------------------------------------------------------------- */
  window.processReceiptImage = async function (e) {
    const file = e.target.files[0];
    if (!file) return;
    const loadingTextEl = document.getElementById('loading-text');
    if (loadingTextEl) loadingTextEl.innerText = t('txt-analyze');
    showLoading(true);
    try {
      const compressedBase64 = await compressImage(file, 800, 0.65);
      if (loadingTextEl) loadingTextEl.innerText = t('txt-extract');
      const response = await fetch(getApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'scanReceipt', email: sessionEmail, token: sessionToken, imageB64: compressedBase64 })
      });
      const result = await response.json();
      if (result.status === 'unauthorized') {
        clearSessionAndRedirect(result.message);
        return;
      }
      if (result.status === 'success' && result.data) {
        let merchant = result.data.merchant;
        if (merchant === 'TOKO TIDAK TERBACA') merchant = t('txt-unknown-merchant');
        const total = result.data.total || 0;

        openModal('modal-trx', 'OUTFLOW');
        document.getElementById('form-trx-desc').value = merchant || '';
        const amountInput = document.getElementById('form-trx-amount');
        amountInput.value = total;
        formatRupiahInput(amountInput);

        const now = new Date();
        document.getElementById('form-trx-date').value = result.data.date || getLocalDateStr(now);
        document.getElementById('form-trx-time').value = result.data.time || getLocalTimeStr(now);

        currentScannedItems = result.data.items || [];
        window.isAdvanceMode = false;
        window.renderScannedItems();
        showToast(currentLang === 'id' ? 'Nota berhasil dipindai!' : 'Receipt scanned!', 'success');
      } else {
        showToast(t('err-scan-fail') + (result.message || ''), 'error');
      }
    } catch (err) {
      console.error(err);
      showToast(t('err-scan-sys'), 'error');
    } finally {
      if (loadingTextEl) loadingTextEl.innerText = t('sync');
      showLoading(false);
      e.target.value = '';
    }
  };

  function compressImage(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = event => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width, height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = error => reject(error);
      };
      reader.onerror = error => reject(error);
    });
  }

  /* --------------------------------------------------------------------------
   * 13. RECURRING BILLS, DEBTS & SAVINGS GOALS
   * -------------------------------------------------------------------------- */
  window.submitRecurring = async function () {
    const idRec = (document.getElementById('form-rec-id')?.value || '').trim();
    const name = (document.getElementById('form-rec-name').value || '').trim();
    const amount = extractNumber(document.getElementById('form-rec-amount').value);
    const type = document.getElementById('form-rec-tipe').value;
    const date = parseInt(document.getElementById('form-rec-date').value, 10);
    const account = document.getElementById('form-rec-account').value;

    if (!name || amount <= 0 || isNaN(date) || date < 1 || date > 31 || !account) {
      showToast(currentLang === 'id' ? 'Lengkapi layanan, nominal > 0, tanggal 1-31 & rekening.' : 'Fill service, amount > 0, date 1-31 & account.', 'warning');
      return;
    }

    setBtnState('btn-rec-submit', true);
    const payload = idRec
      ? { action: 'updateRecurring', idRec: idRec, nama: name, nominal: amount, frekuensi: type, tgl_tagihan: date, akun: account }
      : { action: 'addRecurring', nama: name, nominal: amount, frekuensi: type, tgl_tagihan: date, akun: account };
    if (await apiPost(payload)) {
      closeModal('modal-recurring');
      document.getElementById('form-rec-id').value = '';
      document.getElementById('form-rec-name').value = '';
      document.getElementById('form-rec-amount').value = '';
      document.getElementById('form-rec-date').value = '';
      await fetchAllData();
      showToast(currentLang === 'id' ? (idRec ? 'Langganan diperbarui' : 'Langganan disimpan') : (idRec ? 'Subscription updated' : 'Subscription saved'), 'success');
    }
    setBtnState('btn-rec-submit', false);
  };

  window.openEditRecurringFromDetail = function () {
    const idRec = document.getElementById('det-rec-id')?.value || '';
    const rec = (appData.M_Recurring || []).find(r => (getProp(r, 'ID_Recurring', 'ID', 'Id') || '').toString().trim() === idRec);
    if (!rec || !isOwnRecord(rec)) return;
    closeModal('modal-rec-detail');
    window._editingRecurring = true;
    openModal('modal-recurring');
    document.getElementById('form-rec-id').value = idRec;
    document.getElementById('form-rec-name').value = getProp(rec, 'Nama') || '';
    const amtEl = document.getElementById('form-rec-amount');
    amtEl.value = String(Math.round(extractNumber(getProp(rec, 'Nominal'))));
    formatRupiahInput(amtEl);
    document.getElementById('form-rec-tipe').value = getProp(rec, 'Frekuensi') || 'Bulanan';
    document.getElementById('form-rec-date').value = getProp(rec, 'Tgl_Tagihan') || 1;
    document.getElementById('form-rec-account').value = getProp(rec, 'Akun_Sumber', 'Akun') || '';
  };

  function isRecurringPaidThisCycle(recObj) {
    const idRec = (getProp(recObj, 'ID_Recurring', 'ID') || '').toString().trim();
    const nama = (getProp(recObj, 'Nama') || '').toString().trim();
    const frekuensi = (getProp(recObj, 'Frekuensi') || 'Bulanan').toString().toLowerCase();
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return (appData.T_Transaksi || []).some(tobj => {
      const tglRaw = getProp(tobj, 'Tanggal');
      if (!tglRaw) return false;
      const tgl = parseSafeDate(tglRaw);
      const tipe = (getProp(tobj, 'Tipe') || '').toString().trim().toUpperCase();
      const ket = (getProp(tobj, 'Keterangan') || '').toString().trim();
      const refId = (getProp(tobj, 'Ref_ID', 'Ref ID') || '').toString().trim();

      if (tipe !== 'OUTFLOW') return false;
      const matched = (idRec && refId === idRec) || ket === `Tagihan Berulang: ${nama}`;
      if (!matched) return false;

      if (frekuensi.includes('tahun') || frekuensi.includes('year')) {
        return tgl.getFullYear() === currentYear;
      }
      return tgl.getMonth() === currentMonth && tgl.getFullYear() === currentYear;
    });
  }

  window.payRecurring = async function (nama, nominal, akun, idRec = '') {
    const confirmText = currentLang === 'id'
      ? `Yakin bayar tagihan ${nama} sebesar ${toRp(nominal)} dari ${akun}?`
      : `Pay ${nama} bill of ${toRp(nominal)} from ${akun}?`;
    if (!confirm(confirmText)) return;

    const accData = (appData.M_Akun || []).find(a => getProp(a, 'Nama_Akun', 'Nama Akun') === akun);
    if (accData && extractNumber(getProp(accData, 'Saldo_Realtime', 'Saldo Realtime', 'Saldo_Awal')) < nominal) {
      showToast(currentLang === 'id' ? 'Saldo tidak mencukupi.' : 'Insufficient balance.', 'warning');
      return;
    }

    const now = new Date();
    const combinedDateTime = `${getLocalDateStr(now)} ${getLocalTimeStr(now)}`;
    if (await apiPost({
      action: 'addTransaction',
      tipe: 'OUTFLOW',
      akun: akun,
      jumlah: nominal,
      kategori: 'Tagihan',
      keterangan: `Tagihan Berulang: ${nama}`,
      tanggal: combinedDateTime,
      refId: idRec || ''
    })) {
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Tagihan dibayar!' : 'Bill paid!', 'success');
    }
  };

  window.payRecurringNowAction = async function () {
    const idRec = document.getElementById('det-rec-id')?.value || '';
    const nama = document.getElementById('det-rec-name')?.innerText || '';
    const nominal = extractNumber(document.getElementById('det-rec-amount')?.getAttribute('data-value') || 0);
    const akun = document.getElementById('det-rec-account')?.innerText || '';
    closeModal('modal-rec-detail');
    await window.payRecurring(nama, nominal, akun, idRec);
  };

  window.deleteRecurringAction = async function () {
    const id = document.getElementById('det-rec-id')?.value;
    if (!id) return;
    if (!confirm(currentLang === 'id' ? 'Yakin ingin menghapus langganan ini?' : 'Delete this subscription?')) return;
    setBtnState('btn-del-rec-submit', true);
    if (await apiPost({ action: 'deleteRecurring', idRec: id })) {
      closeModal('modal-rec-detail');
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Langganan dihapus' : 'Subscription deleted', 'info');
    }
    setBtnState('btn-del-rec-submit', false);
  };

  window.openRecurringDetailModal = function (id, name, amount, freq, date, account) {
    const elName = document.getElementById('det-rec-name');
    if (elName) elName.innerText = name;
    const elAmount = document.getElementById('det-rec-amount');
    if (elAmount) {
      elAmount.setAttribute('data-value', amount);
      elAmount.innerText = isPrivate ? '••••••••' : toRp(amount);
    }
    const elFreq = document.getElementById('det-rec-freq');
    if (elFreq) {
      const isEng = currentLang === 'en';
      if (freq.toLowerCase().includes('bulan') || freq.toLowerCase().includes('month')) elFreq.innerText = isEng ? 'Monthly' : 'Bulanan';
      else if (freq.toLowerCase().includes('tahun') || freq.toLowerCase().includes('year')) elFreq.innerText = isEng ? 'Yearly' : 'Tahunan';
      else elFreq.innerText = freq;
    }
    const elDate = document.getElementById('det-rec-date');
    if (elDate) elDate.innerText = date;
    const elAccount = document.getElementById('det-rec-account');
    if (elAccount) elAccount.innerText = account;
    const elId = document.getElementById('det-rec-id');
    if (elId) elId.value = id;
    const rec = (appData.M_Recurring || []).find(r => (getProp(r, 'ID_Recurring', 'ID', 'Id') || '').toString().trim() === id);
    const isOwn = rec ? isOwnRecord(rec) : true;
    const payBtn = document.getElementById('btn-rec-pay-now');
    const editBtn = document.getElementById('btn-rec-edit');
    const delBtn = document.getElementById('btn-del-rec-submit');
    if (payBtn) payBtn.classList.toggle('hidden', !isOwn);
    if (editBtn) editBtn.classList.toggle('hidden', !isOwn);
    if (delBtn) delBtn.classList.toggle('hidden', !isOwn);
    openModal('modal-rec-detail');
  };

  function renderDueAlerts() {
    const banner = document.getElementById('due-alert-banner');
    const itemsBox = document.getElementById('due-alert-items');
    if (!banner || !itemsBox) return;

    if (dueBannerDismissed) {
      banner.classList.add('hidden');
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentDay = today.getDate();
    const alerts = [];

    (appData.M_Recurring || []).forEach(r => {
      if (isRecurringPaidThisCycle(r)) return;
      const idRec = getProp(r, 'ID_Recurring', 'ID', 'Id') || '';
      const nama = getProp(r, 'Nama') || '-';
      const nominal = extractNumber(getProp(r, 'Nominal'));
      const akun = getProp(r, 'Akun_Sumber', 'Akun') || '';
      const dueDay = parseInt(getProp(r, 'Tgl_Tagihan'), 10) || 1;
      const diffDays = dueDay - currentDay;
      if (diffDays >= -3 && diffDays <= 5) {
        alerts.push({
          idRec: idRec,
          nama: nama,
          nominal: nominal,
          akun: akun,
          days: diffDays
        });
      }
    });

    if (alerts.length === 0) {
      banner.classList.add('hidden');
      return;
    }

    banner.classList.remove('hidden');
    itemsBox._dueAlerts = alerts;
    if (itemsBox.dataset.clickBound !== 'true') {
      itemsBox.dataset.clickBound = 'true';
      itemsBox.addEventListener('click', function (e) {
        const payBtn = e.target.closest('[data-due-pay-idx]');
        if (!payBtn) return;
        const item = (itemsBox._dueAlerts || [])[Number(payBtn.getAttribute('data-due-pay-idx'))];
        if (item) window.payRecurring(item.nama, item.nominal, item.akun, item.idRec);
      });
    }
    const payLabel = currentLang === 'id' ? 'Bayar' : 'Pay';
    itemsBox.innerHTML = alerts.map((a, idx) => {
      const tag = a.days < 0
        ? `<span class="text-red-600 dark:text-red-400 font-extrabold">${currentLang === 'id' ? `Terlambat ${Math.abs(a.days)}h` : `Late ${Math.abs(a.days)}d`}</span>`
        : a.days === 0
          ? `<span class="text-amber-700 dark:text-amber-300 font-extrabold">${currentLang === 'id' ? 'Hari Ini' : 'Today'}</span>`
          : `<span class="text-amber-700 dark:text-amber-300 font-bold">H-${a.days}</span>`;
      return `<div class="flex items-center justify-between gap-2 text-[11px] text-amber-900 dark:text-amber-200">
        <span class="truncate font-medium">• ${escapeHtml(a.nama)} (<span class="privacy-mask" data-value="${a.nominal}">${isPrivate ? '••••••••' : toRp(a.nominal)}</span>)</span>
        <div class="flex items-center gap-1.5 shrink-0">
          <span>${tag}</span>
          <button type="button" data-due-pay-idx="${idx}" class="px-2 py-0.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold transition">${payLabel}</button>
        </div>
      </div>`;
    }).join('');
  }

  window.dismissDueBanner = function () {
    dueBannerDismissed = true;
    const banner = document.getElementById('due-alert-banner');
    if (banner) {
      banner.classList.add('item-exiting');
      setTimeout(() => {
        banner.classList.add('hidden');
        banner.classList.remove('item-exiting');
      }, 220);
    }
  };

  window.prepareGoalAction = function (actionType, goalName, goalId = '') {
    activeGoalName = goalName;
    activeGoalId = goalId;
    if (actionType === 'add') {
      const titleEl = document.getElementById('add-savings-goal-name');
      if (titleEl) titleEl.innerText = goalName;
      openModal('modal-add-savings');
    } else if (actionType === 'withdraw') {
      const titleEl = document.getElementById('withdraw-goal-name-display');
      if (titleEl) titleEl.innerText = goalName;
      openModal('modal-withdraw-goal');
    }
  };

  window.submitGoal = async function () {
    const idGoal = (document.getElementById('form-goal-id')?.value || '').trim();
    const name = (document.getElementById('form-goal-name').value || '').trim();
    const amount = extractNumber(document.getElementById('form-goal-amount').value);
    if (!name || amount <= 0) {
      showToast(currentLang === 'id' ? 'Nama target dan nominal > 0 wajib diisi.' : 'Target name and amount > 0 required.', 'warning');
      return;
    }
    setBtnState('btn-goal-submit', true);
    const payload = idGoal
      ? { action: 'updateGoal', idGoal: idGoal, nama: name, target: amount }
      : { action: 'addGoal', nama: name, target: amount };
    if (await apiPost(payload)) {
      closeModal('modal-goal');
      document.getElementById('form-goal-id').value = '';
      document.getElementById('form-goal-name').value = '';
      document.getElementById('form-goal-amount').value = '';
      await fetchAllData();
      showToast(currentLang === 'id' ? (idGoal ? 'Target diperbarui' : 'Target tabungan dibuat') : (idGoal ? 'Target updated' : 'Savings target created'), 'success');
    }
    setBtnState('btn-goal-submit', false);
  };

  window.openEditGoalModal = function (idGoal) {
    const g = (appData.M_Goals || []).find(item => (getProp(item, 'ID_Goal', 'ID Goal', 'ID') || '') === idGoal);
    if (!g || !isOwnRecord(g)) return;
    window._editingGoal = true;
    openModal('modal-goal');
    document.getElementById('form-goal-id').value = idGoal;
    document.getElementById('form-goal-name').value = getProp(g, 'Nama_Goal', 'Nama Goal') || '';
    const amtEl = document.getElementById('form-goal-amount');
    amtEl.value = String(Math.round(extractNumber(getProp(g, 'Target_Nominal', 'Target Nominal', 'Target'))));
    formatRupiahInput(amtEl);
  };

  window.processGoalAction = async function (actionType, isAchieved) {
    const amount = extractNumber(document.getElementById(actionType === 'withdraw' ? 'form-withdraw-amount' : 'form-add-savings-amount').value);
    const account = document.getElementById(actionType === 'withdraw' ? 'form-withdraw-account' : 'form-add-savings-account').value;
    if (amount <= 0 || !account) return;

    if (actionType === 'add' && !account.startsWith('VALAS_')) {
      const accData = (appData.M_Akun || []).find(a => getProp(a, 'Nama_Akun', 'Nama Akun') === account);
      if (accData && extractNumber(getProp(accData, 'Saldo_Realtime', 'Saldo Realtime', 'Saldo_Awal', 'Saldo Awal')) < amount) {
        showToast(currentLang === 'id' ? 'Saldo tidak mencukupi.' : 'Insufficient balance.', 'warning');
        return;
      }
    }

    if (actionType === 'withdraw') {
      const goalObj = (appData.M_Goals || []).find(g => (activeGoalId && getProp(g, 'ID_Goal', 'ID') === activeGoalId) || getProp(g, 'Nama_Goal', 'Nama Goal') === activeGoalName);
      if (goalObj) {
        const terkumpul = extractNumber(getProp(goalObj, 'Terkumpul'));
        if (amount > terkumpul) {
          showToast(currentLang === 'id' ? 'Nominal tarik melebihi dana terkumpul.' : 'Withdrawal exceeds saved balance.', 'warning');
          return;
        }
      }
    }

    if (actionType === 'add') setBtnState('btn-add-savings-submit', true);
    else { setBtnState('btn-wd-temp', true); setBtnState('btn-wd-done', true); }

    if (await apiPost({
      action: 'manageGoalFunds',
      idGoal: activeGoalId,
      namaGoal: activeGoalName,
      tipeAksi: actionType,
      nominal: amount,
      isAchieved: isAchieved,
      akun: account
    })) {
      closeModal('modal-withdraw-goal');
      closeModal('modal-add-savings');
      document.getElementById('form-withdraw-amount').value = '';
      document.getElementById('form-add-savings-amount').value = '';
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Dana target diperbarui' : 'Target funds updated', 'success');
    }

    if (actionType === 'add') setBtnState('btn-add-savings-submit', false);
    else { setBtnState('btn-wd-temp', false); setBtnState('btn-wd-done', false); }
  };

  window.submitDebt = async function () {
    const idDebt = (document.getElementById('form-debt-id')?.value || '').trim();
    const name = (document.getElementById('form-debt-name').value || '').trim();
    const amount = extractNumber(document.getElementById('form-debt-amount').value);
    if (!name || (idDebt ? amount < 0 : amount <= 0)) {
      showToast(currentLang === 'id' ? 'Nama dan nominal yang valid wajib diisi.' : 'Valid name and amount required.', 'warning');
      return;
    }
    setBtnState('btn-debt-submit', true);
    const payload = idDebt
      ? { action: 'updateDebt', idDebt: idDebt, kontak: name, sisa: amount }
      : { action: 'addDebt', tipe: document.getElementById('form-debt-tipe').value, kontak: name, jumlah: amount };
    if (await apiPost(payload)) {
      closeModal('modal-debt');
      document.getElementById('form-debt-id').value = '';
      document.getElementById('form-debt-name').value = '';
      document.getElementById('form-debt-amount').value = '';
      document.getElementById('form-debt-tipe').disabled = false;
      await fetchAllData();
      showToast(currentLang === 'id' ? (idDebt ? 'Catatan diperbarui' : 'Catatan tersimpan') : (idDebt ? 'Record updated' : 'Record saved'), 'success');
    }
    setBtnState('btn-debt-submit', false);
  };

  window.openEditDebtModal = function (idDebt) {
    const d = (appData.M_Debt || []).find(item => (getProp(item, 'ID_Debt', 'ID Debt', 'ID') || '') === idDebt);
    if (!d || !isOwnRecord(d)) return;
    window._editingDebt = true;
    openModal('modal-debt');
    document.getElementById('form-debt-id').value = idDebt;
    const typeEl = document.getElementById('form-debt-tipe');
    if (typeEl) {
      typeEl.value = (getProp(d, 'Tipe') || 'UTANG').toString().trim().toUpperCase();
      typeEl.disabled = true;
    }
    document.getElementById('form-debt-name').value = getProp(d, 'Kontak', 'Nama') || '';
    const amtEl = document.getElementById('form-debt-amount');
    amtEl.value = String(Math.round(extractNumber(getProp(d, 'Sisa', 'Sisa Saldo', 'Jumlah'))));
    formatRupiahInput(amtEl);
  };

  window.preparePayDebt = function (nama, tipe, sisa, idDebtParam = '') {
    let idDebt = idDebtParam;
    if (!idDebt) {
      const debtItem = (appData.M_Debt || []).find(d => getProp(d, 'Kontak', 'Nama') === nama && getProp(d, 'Tipe') === tipe && extractNumber(getProp(d, 'Sisa', 'Sisa Saldo', 'Jumlah')) === sisa);
      idDebt = debtItem ? getProp(debtItem, 'ID_Debt', 'ID Debt') : '';
    }
    document.getElementById('form-pay-debt-id').value = idDebt;
    document.getElementById('form-pay-debt-name').value = nama;
    document.getElementById('form-pay-debt-tipe').value = tipe;
    document.getElementById('form-pay-debt-max').value = sisa;
    document.getElementById('pay-debt-name-display').innerText = nama;
    document.getElementById('pay-debt-sisa-display').innerText = toRp(sisa);

    const isUtang = tipe === 'UTANG';
    document.getElementById('mod-pay-debt-title').innerText = isUtang ? t('title-pay-debt') : t('title-recv-debt');
    document.getElementById('txt-pay-debt-desc').innerText = isUtang ? t('desc-pay-debt') : t('desc-recv-debt');
    document.getElementById('btn-pay-debt-submit').innerText = isUtang ? t('btn-pay-debt') : t('btn-recv-debt');

    const trxAcc = document.getElementById('form-trx-account');
    const debtAcc = document.getElementById('form-pay-debt-account');
    if (trxAcc && debtAcc) debtAcc.innerHTML = trxAcc.innerHTML;
    openModal('modal-pay-debt');
  };

  window.submitPayDebt = async function () {
    const idDebt = document.getElementById('form-pay-debt-id').value;
    const tipe = document.getElementById('form-pay-debt-tipe').value;
    const maxSisa = parseFloat(document.getElementById('form-pay-debt-max').value) || 0;
    const amount = extractNumber(document.getElementById('form-pay-debt-amount').value);
    const akun = document.getElementById('form-pay-debt-account').value;

    if (amount <= 0 || !akun || amount > maxSisa || !idDebt) {
      showToast(currentLang === 'id' ? 'Nominal tidak valid atau melebihi sisa.' : 'Invalid amount or exceeds remaining balance.', 'warning');
      return;
    }

    if (tipe === 'UTANG' && !akun.startsWith('VALAS_')) {
      const accData = (appData.M_Akun || []).find(a => getProp(a, 'Nama_Akun', 'Nama Akun') === akun);
      if (accData && extractNumber(getProp(accData, 'Saldo_Realtime', 'Saldo Realtime', 'Saldo_Awal')) < amount) {
        showToast(currentLang === 'id' ? 'Saldo tidak mencukupi.' : 'Insufficient balance.', 'warning');
        return;
      }
    }

    setBtnState('btn-pay-debt-submit', true);
    if (await apiPost({ action: 'payDebt', idDebt: idDebt, nominal: amount, akun: akun })) {
      closeModal('modal-pay-debt');
      document.getElementById('form-pay-debt-amount').value = '';
      await fetchAllData();
      showToast(currentLang === 'id' ? 'Pembayaran tercatat' : 'Payment recorded', 'success');
    }
    setBtnState('btn-pay-debt-submit', false);
  };

  window.toggleDebtHistoryTab = function (tab) {
    debtHistoryTab = tab;
    const btnActive = document.getElementById('tab-debt-active');
    const btnInactive = document.getElementById('tab-debt-inactive');
    if (btnActive && btnInactive) {
      if (tab === 'ACTIVE') {
        btnActive.classList.add('toggle-active');
        btnInactive.classList.remove('toggle-active');
      } else {
        btnInactive.classList.add('toggle-active');
        btnActive.classList.remove('toggle-active');
      }
    }
    renderDebtHistory();
  };

  window.renderDebtHistory = function () {
    const container = document.getElementById('debt-history-list-container');
    if (!container) return;

    const allDebts = appData.M_Debt || [];
    const filteredDebts = allDebts.filter(d => {
      const sisa = extractNumber(getProp(d, 'Sisa', 'Sisa Saldo', 'Jumlah'));
      const status = (getProp(d, 'Status') || 'ACTIVE').toString().trim().toUpperCase();
      if (debtHistoryTab === 'ACTIVE') return status !== 'COMPLETED' && sisa > 0;
      return status === 'COMPLETED' || sisa <= 0;
    });

    if (filteredDebts.length === 0) {
      container.innerHTML = `<p class="text-center text-xs text-stone-400 py-6">${t('no-data-period')}</p>`;
      return;
    }

    let html = '';
    filteredDebts.forEach(d => {
      const idDebt = getProp(d, 'ID_Debt', 'ID Debt', 'ID') || '';
      const nama = getProp(d, 'Kontak', 'Nama') || 'Unknown';
      const tipe = (getProp(d, 'Tipe') || '').toString().trim().toUpperCase();
      const isUtang = tipe === 'UTANG';
      const sisa = extractNumber(getProp(d, 'Sisa', 'Sisa Saldo'));
      const totalAwal = extractNumber(getProp(d, 'Nominal_Awal', 'Jumlah_Awal', 'Total', 'Jumlah'));

      const allHistoryTrxs = (appData.T_Transaksi || []).filter(tx => {
        const txRefId = getProp(tx, 'Ref_ID', 'Ref ID');
        return txRefId && String(txRefId) === String(idDebt);
      });

      const additionTrxs = allHistoryTrxs.filter(tx => (getProp(tx, 'Tipe') || '') === 'NEUTRAL');
      const paymentTrxs = allHistoryTrxs.filter(tx => (getProp(tx, 'Tipe') || '') !== 'NEUTRAL');
      const totalDibayar = paymentTrxs.reduce((sum, tx) => sum + extractNumber(getProp(tx, 'Jumlah')), 0);
      const actualTotal = totalAwal > 0 ? totalAwal : (sisa + totalDibayar);

      const typeLabel = isUtang ? t('txt-mydebt') : t('txt-receivable');
      const colorClass = isUtang ? 'text-red-500 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400';
      const bgClass = isUtang ? 'bg-red-50 dark:bg-red-900/20' : 'bg-emerald-50 dark:bg-emerald-900/20';

      const lblTotal = 'Total';
      const lblPaid = currentLang === 'en' ? 'Paid' : 'Dibayar';
      const mergedHistory = [...paymentTrxs, ...additionTrxs].sort((a, b) => parseSafeDate(getProp(b, 'Tanggal') || 0).getTime() - parseSafeDate(getProp(a, 'Tanggal') || 0).getTime());

      let trxsHtml = '';
      if (mergedHistory.length > 0) {
        trxsHtml += `<div class="mt-3 pt-3 border-t border-stone-200/60 dark:border-stone-800 space-y-2">`;
        mergedHistory.forEach(tx => {
          const txDateRaw = getProp(tx, 'Tanggal');
          const txDateObj = txDateRaw ? parseSafeDate(txDateRaw) : null;
          const txDate = txDateObj ? `${txDateObj.getDate().toString().padStart(2, '0')} ${i18n[currentLang]['month-names'][txDateObj.getMonth()].substring(0, 3)} ${txDateObj.getFullYear()}` : '-';
          const txNominal = extractNumber(getProp(tx, 'Jumlah'));
          const isAddition = (getProp(tx, 'Tipe') || '') === 'NEUTRAL';
          const sign = isAddition ? '+' : '-';
          const signColor = isAddition ? (isUtang ? 'text-red-500' : 'text-emerald-500') : 'text-emerald-600 dark:text-emerald-400';
          const badgeLabel = isAddition ? (isUtang ? t('txt-debt-added') : t('txt-recv-added')) : t('txt-deducted');

          trxsHtml += `
            <div class="flex justify-between items-center">
              <div>
                <span class="text-[10px] text-stone-500 dark:text-stone-400 block">${txDate}</span>
                <span class="text-[9px] font-bold text-stone-400 uppercase tracking-wider">${badgeLabel}</span>
              </div>
              <span class="text-[10px] font-bold ${signColor} privacy-mask" data-value="${txNominal}">${sign}${isPrivate ? '••••••••' : toRp(txNominal)}</span>
            </div>`;
        });
        trxsHtml += `</div>`;
      }

      html += `
        <div class="bg-[#FAF8F5] dark:bg-[#161D19] p-4 rounded-2xl border border-stone-200/70 dark:border-stone-800">
          <div class="flex justify-between items-start mb-2">
            <div>
              <p class="text-sm font-bold dark:text-stone-200">${escapeHtml(nama)}</p>
              <p class="text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block mt-1 ${bgClass} ${colorClass}">${typeLabel}</p>
            </div>
            <div class="text-right">
              <p class="text-[10px] text-stone-400 uppercase tracking-wider mb-0.5">${t('txt-sisa')}</p>
              <p class="text-sm font-black ${colorClass} privacy-mask" data-value="${sisa}">${isPrivate ? '••••••••' : toRp(sisa)}</p>
            </div>
          </div>
          <div class="flex justify-between items-center text-[10px] text-stone-500 dark:text-stone-400 bg-white dark:bg-[#111613] p-2 rounded-xl mt-2">
            <span>${lblTotal}: <strong class="privacy-mask dark:text-stone-200" data-value="${actualTotal}">${isPrivate ? '••••••••' : toRp(actualTotal)}</strong></span>
            <span>${lblPaid}: <strong class="privacy-mask dark:text-stone-200" data-value="${totalDibayar}">${isPrivate ? '••••••••' : toRp(totalDibayar)}</strong></span>
          </div>
          ${trxsHtml}
        </div>`;
    });

    container.innerHTML = html;
  };

