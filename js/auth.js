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
   * 7. AUTHENTICATION & HARDENED API CLIENT
   * -------------------------------------------------------------------------- */
  function clearSessionAndRedirect(msg) {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(SESSION_EMAIL_KEY);
    localStorage.removeItem(SESSION_NAME_KEY);
    localStorage.removeItem(SESSION_TOKEN_KEY);
    localStorage.removeItem(CACHE_KEY);
    sessionEmail = null;
    sessionName = null;
    sessionToken = null;
    familyInfo = { role: 'MEMBER', familyId: '', inviteCode: '', members: [] };
    familyMemberFilter = 'ALL';
    historyMemberFilter = 'ALL';
    appData = { M_Akun: [], T_Transaksi: [], T_Transaksi_Detail: [], M_Goals: [], M_Debt: [], M_Recurring: [], M_Portofolio: [], M_Budget: [] };
    const appWrap = document.getElementById('app-wrapper');
    if (appWrap) appWrap.classList.add('hidden-page');
    const loginPage = document.getElementById('login-page');
    if (loginPage) loginPage.classList.remove('hidden-page');
    if (msg) showToast(msg, 'warning');
  }

  window.switchAuthTab = function (tab) {
    const loginBox = document.getElementById('login-form-box');
    const regBox = document.getElementById('register-form-box');
    const tabLogin = document.getElementById('auth-tab-login');
    const tabReg = document.getElementById('auth-tab-register');
    if (!loginBox || !regBox) return;
    if (tab === 'register') {
      loginBox.classList.add('hidden');
      regBox.classList.remove('hidden');
      if (tabReg) tabReg.classList.add('toggle-active');
      if (tabLogin) tabLogin.classList.remove('toggle-active');
    } else {
      regBox.classList.add('hidden');
      loginBox.classList.remove('hidden');
      if (tabLogin) tabLogin.classList.add('toggle-active');
      if (tabReg) tabReg.classList.remove('toggle-active');
    }
  };

  window.setRegisterRole = function (role) {
    const valEl = document.getElementById('reg-role-val');
    const btnMem = document.getElementById('reg-role-member');
    const btnAdm = document.getElementById('reg-role-admin');
    const invBox = document.getElementById('reg-invite-box');
    const pinBox = document.getElementById('reg-pin-box');
    if (valEl) valEl.value = role;
    const activeCls = ['bg-[#0F5132]', 'text-white', 'dark:bg-emerald-500', 'dark:text-[#070908]'];
    const inactiveCls = ['text-stone-500', 'dark:text-stone-400'];
    if (role === 'ADMIN') {
      if (btnAdm) { btnAdm.classList.add(...activeCls); btnAdm.classList.remove(...inactiveCls); }
      if (btnMem) { btnMem.classList.remove(...activeCls); btnMem.classList.add(...inactiveCls); }
      if (invBox) invBox.classList.add('hidden');
      if (pinBox) pinBox.classList.remove('hidden');
    } else {
      if (btnMem) { btnMem.classList.add(...activeCls); btnMem.classList.remove(...inactiveCls); }
      if (btnAdm) { btnAdm.classList.remove(...activeCls); btnAdm.classList.add(...inactiveCls); }
      if (pinBox) pinBox.classList.add('hidden');
      if (invBox) invBox.classList.remove('hidden');
    }
  };

  async function handleRegister() {
    const role = document.getElementById('reg-role-val')?.value || 'MEMBER';
    const nama = (document.getElementById('reg-name')?.value || '').trim();
    const email = (document.getElementById('reg-email')?.value || '').trim();
    const password = (document.getElementById('reg-password')?.value || '').trim();
    const confirmPass = (document.getElementById('reg-password-confirm')?.value || '').trim();
    const inviteCode = (document.getElementById('reg-invite-code')?.value || '').trim();
    const pin = (document.getElementById('reg-admin-pin')?.value || '').trim();
    const initialWalletName = (document.getElementById('reg-wallet-name')?.value || '').trim();
    const initialWalletBalance = extractNumber(document.getElementById('reg-wallet-bal')?.value) || 0;

    if (!nama || !email || password.length < 6) {
      showToast(currentLang === 'id' ? 'Nama, email, dan password (min. 6) wajib diisi.' : 'Name, email, and password (min 6) required.', 'warning');
      return;
    }
    if (password !== confirmPass) {
      showToast(currentLang === 'id' ? 'Konfirmasi password tidak cocok.' : 'Password confirmation mismatch.', 'warning');
      return;
    }
    if (role === 'MEMBER' && !inviteCode) {
      showToast(currentLang === 'id' ? 'Kode undangan keluarga wajib diisi.' : 'Family invite code is required.', 'warning');
      return;
    }
    if (role === 'ADMIN' && !pin) {
      showToast(currentLang === 'id' ? 'PIN Pendaftaran Admin wajib diisi.' : 'Admin registration PIN is required.', 'warning');
      return;
    }

    setBtnState('btn-register', true);
    try {
      const response = await fetch(getApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'register',
          accountType: role,
          nama: nama,
          email: email,
          password: password,
          inviteCode: inviteCode,
          pin: pin,
          initialWalletName: initialWalletName,
          initialWalletBalance: initialWalletBalance
        })
      });
      const result = await response.json();
      if (result.status === 'success' && result.token) {
        sessionEmail = result.email || email;
        sessionName = result.name || nama;
        sessionToken = result.token;
        familyInfo = { role: result.role || role, familyId: result.familyId || '', inviteCode: result.inviteCode || '', members: [] };

        localStorage.setItem(SESSION_EMAIL_KEY, sessionEmail);
        localStorage.setItem(SESSION_NAME_KEY, sessionName);
        sessionStorage.setItem(SESSION_TOKEN_KEY, sessionToken);

        updateUserHeaderDisplay();
        document.getElementById('login-page').classList.add('hidden-page');
        document.getElementById('app-wrapper').classList.remove('hidden-page');
        isDataLoading = true;
        hasLoadedOnce = false;
        showLoading(false);
        await showPage('dashboard');
        await fetchAllData({ silentOverlay: true });
        showToast(currentLang === 'id' ? 'Akun berhasil dibuat!' : 'Account created!', 'success');
      } else {
        showToast(result.message || (currentLang === 'id' ? 'Pendaftaran gagal.' : 'Registration failed.'), 'error');
      }
    } catch (e) {
      showToast(currentLang === 'id' ? 'Kesalahan koneksi server.' : 'Server connection error.', 'error');
    } finally {
      setBtnState('btn-register', false);
    }
  }

  window.toggleForgotPasswordBox = function (show) {
    const box = document.getElementById('forgot-password-box');
    if (!box) return;
    box.classList.toggle('hidden', !show);
    if (show) {
      const loginEmail = (document.getElementById('login-email')?.value || '').trim();
      const fpEmail = document.getElementById('forgot-email');
      if (fpEmail && loginEmail && !fpEmail.value) fpEmail.value = loginEmail;
    }
  };

  window.handleForgotPassword = async function () {
    const email = (document.getElementById('forgot-email')?.value || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast(currentLang === 'id' ? 'Masukkan email yang valid.' : 'Enter a valid email.', 'warning');
      return;
    }
    setBtnState('btn-forgot-submit', true);
    try {
      const response = await fetch(getApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'forgotPassword', email: email })
      });
      const res = await response.json();
      if (res.status === 'success') {
        showToast(res.message || (currentLang === 'id' ? 'Password sementara dikirim ke email.' : 'Temporary password sent to email.'), 'success');
        toggleForgotPasswordBox(false);
      } else {
        showToast(res.message || (currentLang === 'id' ? 'Gagal reset password.' : 'Failed to reset password.'), 'error');
      }
    } catch (e) {
      showToast(currentLang === 'id' ? 'Kesalahan koneksi server.' : 'Server connection error.', 'error');
    } finally {
      setBtnState('btn-forgot-submit', false);
    }
  };

  async function handleLogin() {
    const email = (document.getElementById('login-email')?.value || '').trim();
    const password = (document.getElementById('login-password')?.value || '').trim();
    if (!email || !password) {
      showToast(currentLang === 'id' ? 'Email & password wajib diisi.' : 'Email & password required.', 'warning');
      return;
    }

    setBtnState('btn-login', true);
    showLoading(true);
    try {
      const response = await fetch(getApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'login', email: email, password: password })
      });
      const result = await response.json();
      if (result.status === 'success' && result.token) {
        sessionEmail = result.email || email;
        sessionName = result.name || email.split('@')[0];
        sessionToken = result.token;

        localStorage.setItem(SESSION_EMAIL_KEY, sessionEmail);
        localStorage.setItem(SESSION_NAME_KEY, sessionName);
        sessionStorage.setItem(SESSION_TOKEN_KEY, sessionToken);

        updateUserHeaderDisplay();
        document.getElementById('login-page').classList.add('hidden-page');
        document.getElementById('app-wrapper').classList.remove('hidden-page');
        isDataLoading = true;
        hasLoadedOnce = false;
        showLoading(false);
        await showPage('dashboard');
        await fetchAllData({ silentOverlay: true });
      } else {
        showToast(result.message || (currentLang === 'id' ? 'Login gagal.' : 'Login failed.'), 'error');
      }
    } catch (e) {
      showToast(currentLang === 'id' ? 'Kesalahan koneksi server.' : 'Server connection error.', 'error');
    } finally {
      setBtnState('btn-login', false);
      showLoading(false);
    }
  }

  async function handleLogout() {
    const tok = sessionToken;
    try {
      if (tok) {
        fetch(getApiUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'logout', email: sessionEmail, token: tok })
        }).catch(() => {});
      }
    } catch (e) {}
    clearSessionAndRedirect(currentLang === 'id' ? 'Berhasil keluar' : 'Logged out');
  }

  async function apiPost(payload) {
    if (!sessionEmail || !sessionToken) {
      clearSessionAndRedirect(currentLang === 'id' ? 'Sesi berakhir. Silakan login.' : 'Session expired. Please log in.');
      return false;
    }
    showLoading(true);
    try {
      const response = await fetch(getApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...payload, email: sessionEmail, token: sessionToken })
      });
      const result = await response.json();
      if (result.status === 'unauthorized') {
        clearSessionAndRedirect(result.message || (currentLang === 'id' ? 'Sesi tidak valid.' : 'Invalid session.'));
        return false;
      }
      if (result.status === 'success') {
        window._lastApiResult = result;
        return true;
      } else {
        showToast(result.message || (currentLang === 'id' ? 'Operasi gagal.' : 'Operation failed.'), 'error');
        return false;
      }
    } catch (e) {
      console.error('apiPost network/parse error:', e);
      if (payload && payload.action === 'addTransaction' && !payload._fromQueue) {
        try {
          const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
          queue.push({ ...payload, _queuedAt: Date.now() });
          localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
          showToast(currentLang === 'id' ? 'Offline: Transaksi disimpan ke antrean & akan disinkronkan otomatis.' : 'Offline: Transaction queued for auto-sync.', 'info');
          return true;
        } catch (qe) {}
      }
      showToast(currentLang === 'id' ? 'Gagal terhubung ke server.' : 'Network error.', 'error');
      return false;
    } finally {
      showLoading(false);
    }
  }

  async function syncOfflineQueue() {
    if (!navigator.onLine || !sessionEmail || !sessionToken) return;
    let queue = [];
    try {
      queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
    } catch (e) { return; }
    if (!Array.isArray(queue) || queue.length === 0) return;

    const remaining = [];
    let syncedCount = 0;
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        const res = await fetch(getApiUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ ...item, email: sessionEmail, token: sessionToken, _fromQueue: true })
        });
        const json = await res.json();
        if (json.status === 'success') syncedCount++;
        else remaining.push(item);
      } catch (e) {
        remaining.push(item);
      }
    }
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    if (syncedCount > 0) {
      showToast(currentLang === 'id' ? `${syncedCount} transaksi offline berhasil disinkronkan!` : `${syncedCount} offline transactions synced!`, 'success');
      await fetchAllData({ silentOverlay: true });
    }
  }

  async function fetchAllData(opts = {}) {
    if (!sessionEmail || !sessionToken) return;
    const silentOverlay = Boolean(opts && opts.silentOverlay);
    isDataLoading = true;
    if (!silentOverlay) showLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 16000);

    try {
      const reqYear = (opts && opts.year !== undefined) ? opts.year : dataYearFilter;
      const response = await fetch(getApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'getData', email: sessionEmail, token: sessionToken, year: reqYear }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const result = await response.json();
      if (result.status === 'unauthorized') {
        clearSessionAndRedirect(result.message || 'Sesi tidak valid.');
        return;
      }
      if (result.status === 'success' && result.data) {
        appData = result.data;
        if (result.family) familyInfo = result.family;
        if (Array.isArray(result.availableYears)) availableDataYears = result.availableYears;
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ data: appData, family: familyInfo, availableYears: availableDataYears }));
        if (!hasLoadedOnce) shouldCascadeReveal = true;
        hasLoadedOnce = true;
        isDataLoading = false;
        renderAllHTMLData();
        shouldCascadeReveal = false;
        preloadPages();
      }
    } catch (e) {
      clearTimeout(timeoutId);
      console.warn('Offline fallback active:', e);
      const offlineRaw = sessionStorage.getItem(CACHE_KEY);
      if (offlineRaw) {
        const parsedCache = JSON.parse(offlineRaw);
        appData = parsedCache.data || parsedCache;
        if (parsedCache.family) familyInfo = parsedCache.family;
        hasLoadedOnce = true;
        isDataLoading = false;
        showToast(currentLang === 'id' ? 'Mode Offline: Data sinkronisasi terakhir' : 'Offline Mode: Cached data', 'info');
        renderAllHTMLData();
      } else {
        isDataLoading = false;
      }
    } finally {
      isDataLoading = false;
      if (!silentOverlay) showLoading(false);
    }
  }

  function updateUserHeaderDisplay() {
    const nameStr = sessionName || (sessionEmail ? sessionEmail.split('@')[0] : 'User');
    const dispEl = document.getElementById('user-display');
    if (dispEl) dispEl.innerText = nameStr;
    const initEl = document.getElementById('user-avatar-initial');
    if (initEl) initEl.innerText = nameStr.charAt(0).toUpperCase();
  }

/* --------------------------------------------------------------------------
   * 8. SPA ROUTER & NAVIGATION
   * -------------------------------------------------------------------------- */
  function preloadPages() {
    if (!window.pageCache) window.pageCache = {};
    ['calendar', 'portfolio', 'history'].forEach(p => {
      if (window.pageCache[p]) return;
      fetch(`pages/${p}.html?v=3.2`)
        .then(res => (res.ok ? res.text() : null))
        .then(txt => {
          if (txt && !txt.includes('Cannot GET') && !txt.includes('404 Not Found')) {
            window.pageCache[p] = txt;
          }
        })
        .catch(() => {});
    });
  }

  let pageTransitionToken = 0;
  window.showPage = async function (pageId) {
    activePage = pageId;
    const myToken = ++pageTransitionToken;
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.remove('active-nav');
      btn.classList.add('text-stone-400');
    });
    const navTarget = document.getElementById('nav-' + pageId);
    if (navTarget) {
      navTarget.classList.add('active-nav');
      navTarget.classList.remove('text-stone-400');
    }

    document.querySelectorAll('.side-nav-btn').forEach(btn => {
      btn.classList.remove('bg-emerald-500/15', 'text-emerald-300', 'border-emerald-400/20');
      btn.classList.add('text-stone-400', 'border-transparent');
    });
    const sideNavTarget = document.getElementById('side-nav-' + pageId);
    if (sideNavTarget) {
      sideNavTarget.classList.remove('text-stone-400', 'border-transparent');
      sideNavTarget.classList.add('bg-emerald-500/15', 'text-emerald-300', 'border-emerald-400/20');
    }

    const mainContent = document.getElementById('main-content');
    if (!mainContent) return;
    if (!window.pageCache) window.pageCache = {};

    mainContent.classList.remove('active-page');
    mainContent.style.opacity = '0';
    mainContent.style.transform = 'translateY(15px) scale(0.98)';

    setTimeout(async () => {
      if (myToken !== pageTransitionToken) return;
      if (!window.pageCache[pageId]) {
        showLoading(true);
        try {
          let res = await fetch(`pages/${pageId}.html?v=3.1`);
          if (!res.ok) res = await fetch(`${pageId}.html?v=3.1`);
          if (res.ok) {
            const htmlText = await res.text();
            if (htmlText.includes('Cannot GET') || htmlText.includes('404 Not Found')) throw new Error('File missing');
            window.pageCache[pageId] = htmlText;
          } else {
            throw new Error('HTTP error ' + res.status);
          }
        } catch (e) {
          if (myToken !== pageTransitionToken) return;
          mainContent.innerHTML = `
            <div class="flex flex-col items-center justify-center pt-24 text-center">
              <h2 class="text-lg font-bold text-stone-800 dark:text-white">Gagal Memuat Halaman</h2>
              <p class="text-xs text-stone-500 mt-2 max-w-[250px]">File <b>pages/${pageId}.html</b> tidak ditemukan.</p>
            </div>`;
          mainContent.classList.add('active-page');
          mainContent.style.opacity = '1';
          mainContent.style.transform = 'translateY(0) scale(1)';
          showLoading(false);
          return;
        }
        showLoading(false);
      }
      if (myToken !== pageTransitionToken) return;

      mainContent.innerHTML = window.pageCache[pageId];
      applyLanguage();

      try {
        if (pageId === 'dashboard') {
          renderDashboard();
          renderAccounts();
          renderRecurring();
          renderGoals();
        } else if (pageId === 'calendar') {
          renderCalendar();
        } else if (pageId === 'portfolio') {
          renderPortfolioScreen(true);
        } else if (pageId === 'history') {
          renderHistoryScreen(true);
        }
      } catch (e) {
        console.error('Render Error:', e);
      }

      applyPrivacyMasks();
      mainContent.classList.add('active-page');
      mainContent.style.opacity = '1';
      mainContent.style.transform = 'translateY(0) scale(1)';
    }, 120);
  };

  /* --------------------------------------------------------------------------
   * 9. MODAL MANAGEMENT
   * -------------------------------------------------------------------------- */
  window.openModal = function (id, type = null) {
    const el = document.getElementById(id);
    if (!el) return;
    clearTimeout(el._exitTimer);
    el.classList.remove('hidden-page', 'hidden', 'modal-exiting');
    el.classList.add('modal-entering');
    el.style.display = '';

    if (id === 'modal-trx') {
      const catSelect = document.getElementById('form-trx-category');
      if (catSelect && catSelect.parentElement) catSelect.parentElement.classList.remove('hidden');
      const trxIdEl = document.getElementById('form-trx-id');
      if (trxIdEl) trxIdEl.value = '';
      const adminRow = document.getElementById('form-trx-admin-row');
      if (adminRow) adminRow.classList.remove('hidden');

      document.getElementById('modal-trx-title').innerText = type === 'INFLOW' ? t('mod-trx-in') : t('mod-trx-out');
      document.getElementById('form-trx-tipe').value = type || 'OUTFLOW';
      if (catSelect) {
        catSelect.innerHTML = '';
        getCategoriesForType(type === 'INFLOW' ? 'INFLOW' : 'OUTFLOW').forEach(opt => {
          catSelect.innerHTML += `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`;
        });
      }
      const now = new Date();
      document.getElementById('form-trx-date').value = getLocalDateStr(now);
      document.getElementById('form-trx-time').value = getLocalTimeStr(now);

      currentScannedItems = [];
      window.isAdvanceMode = false;
      const btnAdv = document.getElementById('btn-advance-mode');
      if (btnAdv) {
        btnAdv.classList.remove('bg-[#0F5132]', 'text-white');
        btnAdv.classList.add('text-[#0F5132]');
      }
      const itemListSec = document.getElementById('itemListSection');
      if (itemListSec) itemListSec.classList.add('hidden');
      validateTrxForm();
    } else if (id === 'modal-recurring') {
      const recIdEl = document.getElementById('form-rec-id');
      if (recIdEl && !window._editingRecurring) {
        recIdEl.value = '';
        document.getElementById('form-rec-name').value = '';
        document.getElementById('form-rec-amount').value = '';
        document.getElementById('form-rec-date').value = '';
      }
      window._editingRecurring = false;
    } else if (id === 'modal-goal') {
      const goalIdEl = document.getElementById('form-goal-id');
      if (goalIdEl && !window._editingGoal) {
        goalIdEl.value = '';
        document.getElementById('form-goal-name').value = '';
        document.getElementById('form-goal-amount').value = '';
      }
      window._editingGoal = false;
    } else if (id === 'modal-debt') {
      const debtIdEl = document.getElementById('form-debt-id');
      const debtTypeEl = document.getElementById('form-debt-tipe');
      if (debtIdEl && !window._editingDebt) {
        debtIdEl.value = '';
        document.getElementById('form-debt-name').value = '';
        document.getElementById('form-debt-amount').value = '';
        if (debtTypeEl) debtTypeEl.disabled = false;
      }
      window._editingDebt = false;
    } else if (id === 'modal-export-pdf') {
      renderExportModal();
    } else if (id === 'modal-debt-history') {
      renderDebtHistory();
    } else if (id === 'modal-settings') {
      const gasInput = document.getElementById('gas-url-input');
      if (gasInput) gasInput.value = getApiUrl();
      renderFamilySettings();
      renderCustomCategories();
    }
  };

  window.closeModal = function (id, forceClose = false) {
    if (id === 'modal-trx' && !forceClose) {
      const amt = extractNumber(document.getElementById('form-trx-amount')?.value);
      const desc = (document.getElementById('form-trx-desc')?.value || '').trim();
      if (amt > 0 || desc || currentScannedItems.length > 0) {
        const confirmMsg = t('confirm-close-trx');
        if (!confirm(confirmMsg)) return;
      }
    }

    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('modal-entering');
      el.classList.add('modal-exiting');
      clearTimeout(el._exitTimer);
      el._exitTimer = setTimeout(() => {
        el.classList.add('hidden-page', 'hidden');
        el.classList.remove('modal-exiting');
      }, 180);
    }

    if (id === 'modal-trx') {
      const trxIdEl = document.getElementById('form-trx-id');
      if (trxIdEl) trxIdEl.value = '';
      document.getElementById('form-trx-amount').value = '';
      document.getElementById('form-trx-desc').value = '';
      if (document.getElementById('form-trx-admin')) document.getElementById('form-trx-admin').value = '';
      currentScannedItems = [];
      window.isAdvanceMode = false;
      const itemListSec = document.getElementById('itemListSection');
      if (itemListSec) itemListSec.classList.add('hidden');
    }
  };

