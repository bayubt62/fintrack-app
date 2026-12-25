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
   * 18. FINANCIAL LEVEL ENGINE & EMERALD PDF STATEMENT EXPORT
   * -------------------------------------------------------------------------- */
  function checkAndUpdateLevel() {
    let totalDebt = 0;
    (appData.M_Debt || []).forEach(d => {
      if ((getProp(d, 'Tipe') || '').toString().trim().toUpperCase() === 'UTANG' && (getProp(d, 'Status') || 'ACTIVE') === 'ACTIVE') {
        totalDebt += extractNumber(getProp(d, 'Sisa', 'Sisa Saldo'));
      }
    });

    let currentBalance = 0;
    let totalAsset = 0;
    (appData.M_Akun || []).forEach(acc => {
      let namaAkun = getProp(acc, 'Nama_Akun', 'Nama Akun') || '';
      let tipeAkun = getProp(acc, 'Tipe_Akun', 'Tipe Akun') || '';
      let valReal = getProp(acc, 'Saldo_Realtime', 'Saldo Realtime');
      let valAwal = getProp(acc, 'Saldo_Awal', 'Saldo Awal');
      let bal = extractNumber((valReal !== undefined && valReal !== null && valReal !== '') ? valReal : valAwal);
      if (tipeAkun === 'Wallet Investasi' || namaAkun.toUpperCase().includes('RDN')) totalAsset += bal;
      else currentBalance += bal;
    });

    (appData.M_Portofolio || []).forEach(a => {
      const jumlah = parseFloat((getProp(a, 'Jumlah', 'Unit') || '0').toString().replace(',', '.')) || 0;
      const jenisAset = getProp(a, 'Jenis_Aset', 'Jenis Aset', 'Jenis') || '';
      const mataUang = (getProp(a, 'Mata_Uang', 'Mata Uang') || 'IDR').toString().trim().toUpperCase();
      const hargaLiveRaw = getProp(a, 'Harga_Realtime', 'Harga Saat Ini');
      const hargaSekarangRaw = (hargaLiveRaw !== undefined && hargaLiveRaw !== null && hargaLiveRaw !== '') ? extractNumber(hargaLiveRaw) : extractNumber(getProp(a, 'Harga_Beli', 'Harga Beli'));
      const fxToIDR = (mataUang !== 'IDR' && jenisAset !== 'Valuta Asing') ? getFxRateToIDR(mataUang) : 1;
      totalAsset += (jumlah * hargaSekarangRaw * fxToIDR);
    });

    let totalOutflowHistorical = 0, uniqueMonths = new Set();
    (appData.T_Transaksi || []).filter(tx => getProp(tx, 'Tipe') !== 'NEUTRAL').forEach(tx => {
      const tglRaw = getProp(tx, 'Tanggal');
      if (!tglRaw) return;
      const tgl = parseSafeDate(tglRaw);
      const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
      const kategori = (getProp(tx, 'Kategori') || '').toString().trim();
      if (tipe === 'OUTFLOW' && kategori !== 'Transfer Keluar') {
        totalOutflowHistorical += extractNumber(getProp(tx, 'Jumlah'));
        uniqueMonths.add(`${tgl.getFullYear()}-${tgl.getMonth()}`);
      }
    });

    let avgExpenditure = uniqueMonths.size > 0 ? (totalOutflowHistorical / uniqueMonths.size) : 0;
    let newLevelNum = 1;
    let totalGabunganDana = currentBalance + totalAsset;
    let targetDanaDarurat = 6 * avgExpenditure;

    if (totalDebt > 0) newLevelNum = 1;
    else if (totalGabunganDana < targetDanaDarurat || avgExpenditure === 0) newLevelNum = 2;
    else if (totalAsset < 50000000) newLevelNum = 3;
    else if (totalAsset < 250000000) newLevelNum = 4;
    else if (totalAsset < (25 * avgExpenditure * 12)) newLevelNum = 5;
    else newLevelNum = 6;

    const levelConfig = {
      1: { title: 'Level 1: ' + t('lvl-1-name'), icon: '🔥', color: 'from-amber-700 to-orange-900' },
      2: { title: 'Level 2: ' + t('lvl-2-name'), icon: '🛡️', color: 'from-stone-500 to-stone-700' },
      3: { title: 'Level 3: ' + t('lvl-3-name'), icon: '🪙', color: 'from-yellow-500 to-amber-600' },
      4: { title: 'Level 4: ' + t('lvl-4-name'), icon: '📈', color: 'from-emerald-700 to-emerald-950' },
      5: { title: 'Level 5: ' + t('lvl-5-name'), icon: '💎', color: 'from-teal-500 to-emerald-700' },
      6: { title: 'Level 6: ' + t('lvl-6-name'), icon: '👑', color: 'from-[#0F5132] to-emerald-500' }
    };

    const conf = levelConfig[newLevelNum];
    const badgeEl = document.getElementById('user-level-badge');
    if (badgeEl && conf) {
      badgeEl.className = `mt-1 px-2.5 py-0.5 rounded-full text-[9px] font-bold text-white shadow-sm transition-all duration-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:scale-105 active:scale-95 bg-gradient-to-r ${conf.color}`;
      document.getElementById('badge-icon').innerText = conf.icon;
      document.getElementById('badge-text').innerText = `Level ${newLevelNum}`;
    }

    for (let i = 1; i <= 6; i++) {
      const listEl = document.getElementById('list-level-' + i);
      if (listEl) {
        if (i === newLevelNum) {
          listEl.classList.remove('opacity-50');
          listEl.classList.add('ring-2', 'ring-[#0F5132]', 'dark:ring-emerald-400', 'scale-[1.02]', 'shadow-lg');
        } else {
          listEl.classList.add('opacity-50');
          listEl.classList.remove('ring-2', 'ring-[#0F5132]', 'dark:ring-emerald-400', 'scale-[1.02]', 'shadow-lg');
        }
      }
    }

    const savedLevel = localStorage.getItem('fintrack_user_level');
    if (savedLevel && parseInt(savedLevel, 10) !== newLevelNum) {
      const isLevelUp = newLevelNum > parseInt(savedLevel, 10);
      const modalNotify = document.getElementById('modal-level-notify');
      if (modalNotify && conf) {
        document.getElementById('notify-level-title').innerText = isLevelUp ? t('txt-congrats') : t('txt-warning');
        document.getElementById('notify-level-desc').innerText = isLevelUp ? t('msg-level-up') : t('msg-level-down');
        document.getElementById('notify-level-name').innerText = conf.title;
        document.getElementById('notify-level-icon').innerText = conf.icon;
        modalNotify.classList.remove('hidden', 'hidden-page');
      }
    }
    localStorage.setItem('fintrack_user_level', String(newLevelNum));
  }

  function populateExportDropdowns() {
    const memBox = document.getElementById('export-pdf-member-box');
    const memSel = document.getElementById('export-pdf-member');
    const accSel = document.getElementById('export-pdf-account');
    const members = (familyInfo && Array.isArray(familyInfo.members)) ? familyInfo.members : [];
    let selectedMem = 'ALL';

    if (memBox && memSel) {
      if (isAdminUser() && members.length > 1) {
        memBox.classList.remove('hidden');
        const cur = memSel.value || 'ALL';
        const allMemLabel = currentLang === 'id' ? 'Semua Anggota Keluarga' : 'All Family Members';
        memSel.innerHTML = `<option value="ALL">${allMemLabel}</option>` +
          members.map(m => `<option value="${escapeHtml(m.email)}">${escapeHtml(m.name)}${m.role === 'ADMIN' ? ' (Admin)' : ''}</option>`).join('');
        memSel.value = members.some(m => m.email === cur) ? cur : 'ALL';
        selectedMem = memSel.value;
      } else {
        memBox.classList.add('hidden');
        selectedMem = sessionEmail || 'ALL';
      }
    }

    if (accSel) {
      let opts = `<option value="ALL">${t('opt-all-accounts')}</option>`;
      (appData.M_Akun || []).filter(a => selectedMem === 'ALL' ? true : matchesFamilyFilter(a, selectedMem)).forEach(a => {
        const nama = getProp(a, 'Nama_Akun', 'Nama Akun') || 'Akun';
        const ownerSuffix = (isAdminUser() && selectedMem === 'ALL' && !isOwnRecord(a) && a._ownerName) ? ` (${a._ownerName})` : '';
        opts += `<option value="${escapeHtml(nama)}">${escapeHtml(nama + ownerSuffix)}</option>`;
      });
      accSel.innerHTML = opts;
    }
  }

  window.onExportMemberChange = function () {
    populateExportDropdowns();
    renderExportModal();
  };

  function renderExportModal() {
    populateExportDropdowns();
    const selectedMem = document.getElementById('export-pdf-member')?.value || 'ALL';
    const trxs = (appData.T_Transaksi || []).filter(tx => !isAdminUser() || selectedMem === 'ALL' || matchesFamilyFilter(tx, selectedMem));
    let years = new Set();
    trxs.forEach(tx => {
      const tgl = getProp(tx, 'Tanggal');
      if (tgl) years.add(parseSafeDate(tgl).getFullYear());
    });
    if (years.size === 0) years.add(new Date().getFullYear());

    const sortedYears = Array.from(years).sort((a, b) => b - a);
    if (!sortedYears.includes(exportSelectedYear)) exportSelectedYear = sortedYears[0];
    const yearContainer = document.getElementById('export-year-container');
    if (!yearContainer) return;

    yearContainer.innerHTML = sortedYears.map(year => {
      const isActive = year === exportSelectedYear;
      const btnClass = isActive
        ? 'bg-[#0F5132] dark:bg-emerald-500 text-white dark:text-[#070908] shadow-md border-transparent'
        : 'bg-white dark:bg-[#161D19] text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-800';
      return `<button type="button" onclick="setExportYear(${year})" class="px-5 py-2 text-xs font-bold rounded-full whitespace-nowrap border transition-all ${btnClass}">${year}</button>`;
    }).join('');

    renderExportMonths();
  }

  window.setExportYear = function (year) {
    exportSelectedYear = year;
    renderExportModal();
  };

  function renderExportMonths() {
    const monthContainer = document.getElementById('export-month-container');
    if (!monthContainer) return;
    const selectedMem = document.getElementById('export-pdf-member')?.value || 'ALL';
    const tx = (appData.T_Transaksi || []).filter(item => !isAdminUser() || selectedMem === 'ALL' || matchesFamilyFilter(item, selectedMem));
    let vm = new Set();
    tx.forEach(item => {
      const tgl = getProp(item, 'Tanggal');
      if (tgl && parseSafeDate(tgl).getFullYear() === exportSelectedYear) vm.add(parseSafeDate(tgl).getMonth());
    });
    const monthNames = i18n[currentLang]['month-names'];
    let html = '';
    for (let i = 11; i >= 0; i--) {
      if (vm.has(i)) {
        html += `<button type="button" onclick="generatePDF(${i}, ${exportSelectedYear})" class="w-full bg-[#FAF8F5] dark:bg-[#161D19] p-4 rounded-xl border border-stone-200/70 dark:border-stone-800 shadow-sm flex justify-between items-center hover:bg-[#EDF5F0] dark:hover:bg-[#1E2722] transition-all"><span class="font-bold text-xs text-stone-800 dark:text-stone-200">${monthNames[i]} ${exportSelectedYear}</span><svg class="w-4 h-4 text-[#0F5132] dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg></button>`;
      }
    }
    monthContainer.innerHTML = html || `<p class="text-center text-xs text-stone-400 py-4">${t('no-data-period')}</p>`;
  }

  async function getBase64ImageFromUrl(imageUrl) {
    return new Promise((resolve, reject) => {
      let img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => {
        let canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        let ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = error => reject(error);
      img.src = imageUrl;
    });
  }

  window.generatePDF = async function (monthIdx, year) {
    showLoading(true);
    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF('p', 'mm', 'a4');
      const totalPagesExp = '{total_pages_count_string}';
      const selectedAccount = document.getElementById('export-pdf-account').value;
      const selectedMem = document.getElementById('export-pdf-member')?.value || 'ALL';
      const isAllAccounts = selectedAccount === 'ALL';
      const memObj = (familyInfo && Array.isArray(familyInfo.members)) ? familyInfo.members.find(m => m.email === selectedMem) : null;
      const userName = isAdminUser() && selectedMem === 'ALL' && familyInfo.members.length > 1
        ? (currentLang === 'id' ? 'KELUARGA FINTRACK' : 'FINTRACK FAMILY')
        : (memObj ? memObj.name.toUpperCase() : (sessionName ? sessionName.toUpperCase() : 'PENGGUNA FINTRACK'));
      const userEmail = memObj ? memObj.email : (sessionEmail ? sessionEmail.toLowerCase() : 'fintrack user');
      const accLabel = isAllAccounts ? t('pdf-all-acc') : selectedAccount.toUpperCase();

      let trxs = (appData.T_Transaksi || []).filter(tx => getProp(tx, 'Tipe') !== 'NEUTRAL' && (!isAdminUser() || selectedMem === 'ALL' || matchesFamilyFilter(tx, selectedMem)));
      let currentRealtimeBalance = 0;

      if (isAllAccounts) {
        (appData.M_Akun || []).filter(acc => !isAdminUser() || selectedMem === 'ALL' || matchesFamilyFilter(acc, selectedMem)).forEach(acc => {
          let tipeAkun = getProp(acc, 'Tipe_Akun', 'Tipe Akun') || '';
          let namaAkun = getProp(acc, 'Nama_Akun', 'Nama Akun') || '';
          if (tipeAkun === 'Wallet Investasi' || namaAkun.toUpperCase().includes('RDN')) return;
          let valReal = getProp(acc, 'Saldo_Realtime', 'Saldo Realtime');
          let valAwal = getProp(acc, 'Saldo_Awal', 'Saldo Awal');
          currentRealtimeBalance += extractNumber((valReal !== undefined && valReal !== null && valReal !== '') ? valReal : valAwal);
        });
      } else if (selectedAccount.startsWith('VALAS_')) {
        const valasSym = selectedAccount.replace('VALAS_', '').trim().toUpperCase();
        const valasRate = getFxRateToIDR(valasSym);
        let totalUnits = 0;
        (appData.M_Portofolio || []).forEach(a => {
          if (
            getProp(a, 'Jenis_Aset', 'Jenis Aset', 'Jenis') === 'Valuta Asing' &&
            (getProp(a, 'Simbol', 'Nama Aset') || '').toString().trim().toUpperCase() === valasSym
          ) {
            totalUnits += parseFloat((getProp(a, 'Jumlah', 'Unit') || '0').toString().replace(',', '.')) || 0;
          }
        });
        currentRealtimeBalance = Math.round(totalUnits * valasRate);
      } else {
        const accData = (appData.M_Akun || []).find(a => getProp(a, 'Nama_Akun', 'Nama Akun') === selectedAccount);
        if (accData) {
          let valReal = getProp(accData, 'Saldo_Realtime', 'Saldo Realtime');
          let valAwal = getProp(accData, 'Saldo_Awal', 'Saldo Awal');
          currentRealtimeBalance = extractNumber((valReal !== undefined && valReal !== null && valReal !== '') ? valReal : valAwal);
        }
      }

      let relevantTrxs = trxs.filter(tx => {
        const tglRaw = getProp(tx, 'Tanggal');
        if (!tglRaw) return false;
        if (isAllAccounts) return true;
        return getProp(tx, 'Nama_Akun', 'Akun') === selectedAccount;
      });
      relevantTrxs.sort((a, b) => parseSafeDate(getProp(a, 'Tanggal')).getTime() - parseSafeDate(getProp(b, 'Tanggal')).getTime());

      const endOfTargetMonth = new Date(year, monthIdx + 1, 0, 23, 59, 59, 999).getTime();
      let mutasiSetelahTarget = 0;
      relevantTrxs.forEach(tx => {
        const tgl = parseSafeDate(getProp(tx, 'Tanggal')).getTime();
        if (tgl > endOfTargetMonth) {
          const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
          const val = extractNumber(getProp(tx, 'Jumlah'));
          if (tipe === 'INFLOW') mutasiSetelahTarget += val;
          else if (tipe === 'OUTFLOW') mutasiSetelahTarget -= val;
        }
      });

      let saldoAkhirBulan = currentRealtimeBalance - mutasiSetelahTarget;
      let monthTrxs = relevantTrxs.filter(tx => {
        const d = parseSafeDate(getProp(tx, 'Tanggal'));
        return d.getMonth() === monthIdx && d.getFullYear() === year;
      });

      let mutasiBulanIni = 0, summaryTotalIn = 0, summaryTotalOut = 0;
      monthTrxs.forEach(tx => {
        const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
        const kategori = getProp(tx, 'Kategori') || '';
        const val = extractNumber(getProp(tx, 'Jumlah'));
        if (tipe === 'INFLOW') {
          mutasiBulanIni += val;
          if (!(isAllAccounts && kategori === 'Transfer Masuk')) summaryTotalIn += val;
        } else if (tipe === 'OUTFLOW') {
          mutasiBulanIni -= val;
          if (!(isAllAccounts && kategori === 'Transfer Keluar')) summaryTotalOut += val;
        }
      });

      let saldoAwalBulan = saldoAkhirBulan - mutasiBulanIni;
      let runningBalance = saldoAwalBulan;
      let tableRows = [];
      tableRows.push(['', { content: t('pdf-bal-start'), styles: { fontStyle: 'bold' } }, '', { content: new Intl.NumberFormat('id-ID').format(saldoAwalBulan), styles: { fontStyle: 'bold' } }]);

      monthTrxs.forEach(tx => {
        const d = parseSafeDate(getProp(tx, 'Tanggal'));
        const dateStr = `${d.getDate().toString().padStart(2, '0')} ${i18n[currentLang]['month-names'][d.getMonth()].substring(0, 3)} ${d.getFullYear()}`;
        const timeStr = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')} ${getTimezoneLabel()}`;
        const tipe = (getProp(tx, 'Tipe') || '').toString().trim().toUpperCase();
        const kategori = getProp(tx, 'Kategori') || '';
        let keterangan = getProp(tx, 'Keterangan') || '';
        if (isAllAccounts) keterangan += ` (${getProp(tx, 'Nama_Akun', 'Akun')})`;
        if (isAdminUser() && selectedMem === 'ALL' && tx._ownerName) keterangan += ` [${tx._ownerName}]`;

        const val = extractNumber(getProp(tx, 'Jumlah'));
        let nomStr = '', nomStyle = {};
        if (tipe === 'INFLOW') {
          runningBalance += val;
          if (isAllAccounts && kategori === 'Transfer Masuk') {
            nomStr = new Intl.NumberFormat('id-ID').format(val);
            nomStyle = { textColor: [100, 100, 100] };
          } else {
            nomStr = '+' + new Intl.NumberFormat('id-ID').format(val);
            nomStyle = { textColor: [15, 81, 50] };
          }
        } else if (tipe === 'OUTFLOW') {
          runningBalance -= val;
          if (isAllAccounts && kategori === 'Transfer Keluar') {
            nomStr = new Intl.NumberFormat('id-ID').format(val);
            nomStyle = { textColor: [100, 100, 100] };
          } else {
            nomStr = '-' + new Intl.NumberFormat('id-ID').format(val);
            nomStyle = { textColor: [220, 38, 38] };
          }
        }
        tableRows.push([`${dateStr}\n${timeStr}`, { content: `${kategori}\n${keterangan.toUpperCase()}` }, { content: nomStr, styles: nomStyle }, new Intl.NumberFormat('id-ID').format(runningBalance)]);
      });

      let logoBase64 = null, logoHeight = 12, logoWidth = 36;
      try {
        try {
          logoBase64 = await getBase64ImageFromUrl('fintrack-logo.svg');
        } catch (svgErr) {
          logoBase64 = await getBase64ImageFromUrl('Logo_Fintrack.png');
        }
        const imgProps = doc.getImageProperties(logoBase64);
        logoWidth = 45;
        logoHeight = (imgProps.height * logoWidth) / imgProps.width;
      } catch (e) {}

      // Deep Forest Emerald & Warm Cream Palette for PDF Statement
      const periodLastDay = new Date(year, monthIdx + 1, 0).getDate();
      const periodStr = `1 - ${periodLastDay} ${i18n[currentLang]['month-names'][monthIdx]} ${year}`;
      const primaryColor = [15, 81, 50];
      const softColor = [237, 245, 240];

      const drawHeader = data => {
        if (logoBase64) doc.addImage(logoBase64, 'PNG', 15, 8, logoWidth, logoHeight);
        else {
          doc.setFont('helvetica', 'bolditalic');
          doc.setFontSize(22);
          doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
          doc.text('Fintrack', 15, 20);
        }
        doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
        doc.setLineWidth(1);
        doc.line(110, 12, 195, 12);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.setTextColor(20, 26, 23);
        doc.text(t('pdf-title'), 195, 20, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(100, 100, 100);
        doc.text(`${t('pdf-period')}: ${periodStr}`, 195, 25, { align: 'right' });
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(20, 26, 23);
        doc.text(userName, 15, 36);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(80, 80, 80);
        doc.text(doc.splitTextToSize(userEmail, 90), 15, 41);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(20, 26, 23);
        doc.text(accLabel, 195, 36, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(80, 80, 80);
        doc.text(`${t('pdf-system')} • ${t('pdf-curr')}: IDR`, 195, 41, { align: 'right' });

        if (data.pageNumber === 1) {
          const boxY = 52, boxH = 18;
          doc.setFillColor(softColor[0], softColor[1], softColor[2]);
          doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
          doc.setLineWidth(0.5);
          doc.roundedRect(15, boxY, 180, boxH, 3, 3, 'FD');
          doc.line(60, boxY + 3, 60, boxY + boxH - 3);
          doc.line(105, boxY + 3, 105, boxY + boxH - 3);
          doc.line(150, boxY + 3, 150, boxY + boxH - 3);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(80, 90, 85);
          doc.text(t('pdf-bal-start'), 37.5, boxY + 7, { align: 'center' });
          doc.text(t('pdf-tot-in'), 82.5, boxY + 7, { align: 'center' });
          doc.text(t('pdf-tot-out'), 127.5, boxY + 7, { align: 'center' });
          doc.text(t('pdf-bal-end'), 172.5, boxY + 7, { align: 'center' });
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(20, 26, 23);
          doc.text(new Intl.NumberFormat('id-ID').format(saldoAwalBulan), 37.5, boxY + 13, { align: 'center' });
          doc.setTextColor(15, 81, 50);
          doc.text('+' + new Intl.NumberFormat('id-ID').format(summaryTotalIn), 82.5, boxY + 13, { align: 'center' });
          doc.setTextColor(220, 38, 38);
          doc.text('-' + new Intl.NumberFormat('id-ID').format(summaryTotalOut), 127.5, boxY + 13, { align: 'center' });
          doc.setTextColor(20, 26, 23);
          doc.text(new Intl.NumberFormat('id-ID').format(saldoAkhirBulan), 172.5, boxY + 13, { align: 'center' });
        }
      };

      const drawFooter = data => {
        const footerY = doc.internal.pageSize.height - 15;
        doc.setDrawColor(220, 220, 220);
        doc.setLineWidth(0.5);
        doc.line(15, footerY - 5, 195, footerY - 5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(120, 120, 120);
        doc.text(doc.splitTextToSize(t('pdf-footer'), 145), 15, footerY);
        doc.setFontSize(8);
        doc.text(`${t('pdf-page')} ${data.pageNumber} ${t('pdf-of')} ${totalPagesExp}`, 195, footerY + 3, { align: 'right' });
      };

      doc.autoTable({
        startY: 75,
        head: [[t('pdf-col-date'), t('pdf-col-desc'), t('pdf-col-nom'), t('pdf-col-bal')]],
        body: tableRows,
        theme: 'plain',
        headStyles: { fillColor: primaryColor, textColor: 255, fontStyle: 'bold', fontSize: 9, halign: 'left', cellPadding: 4 },
        bodyStyles: { fontSize: 8, textColor: 40, cellPadding: 4, valign: 'top' },
        columnStyles: { 0: { cellWidth: 35 }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 35, halign: 'right' }, 3: { cellWidth: 35, halign: 'right' } },
        didParseCell: data => {
          if (data.section === 'head' && (data.column.index === 2 || data.column.index === 3)) data.cell.styles.halign = 'right';
        },
        willDrawCell: data => {
          if (data.section === 'body' && data.row.index % 2 === 1) {
            doc.setFillColor(250, 248, 245);
            doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
          }
        },
        margin: { top: 55, left: 15, right: 15, bottom: 25 },
        didDrawPage: data => { drawHeader(data); drawFooter(data); }
      });

      if (typeof doc.putTotalPages === 'function') doc.putTotalPages(totalPagesExp);
      const fileName = `Mutasi_${selectedAccount}_${i18n[currentLang]['month-names'][monthIdx]}_${year}.pdf`;
      doc.save(fileName);
      closeModal('modal-export-pdf');
      showToast(currentLang === 'id' ? 'PDF mutasi diunduh' : 'Statement PDF downloaded', 'success');
    } catch (e) {
      console.error('Gagal export PDF:', e);
      showToast(currentLang === 'id' ? 'Gagal membuat file PDF.' : 'Failed to generate PDF.', 'error');
    } finally {
      showLoading(false);
    }
  };

  /* --------------------------------------------------------------------------
   * 19. SETTINGS, CLOUD URL & JSON BACKUP
   * -------------------------------------------------------------------------- */
  window.saveGasUrl = async function () {
    const val = (document.getElementById('gas-url-input')?.value || '').trim();
    if (val) {
      if (!isValidGasUrl(val)) {
        showToast(currentLang === 'id' ? 'URL harus berupa HTTPS Google Apps Script (script.google.com/macros/s/...).' : 'URL must be a valid HTTPS Google Apps Script endpoint.', 'error');
        return;
      }
      localStorage.setItem(GAS_URL_KEY, val);
    } else {
      localStorage.removeItem(GAS_URL_KEY);
    }
    closeModal('modal-settings');
    showToast(currentLang === 'id' ? 'URL diperbarui & menyinkronkan...' : 'URL saved & syncing...', 'success');
    await fetchAllData();
  };

  window.exportBackupJSON = function () {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fintrack-v3-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    showToast(currentLang === 'id' ? 'Backup JSON diunduh' : 'Backup JSON downloaded', 'success');
  };

  window.exportTransactionsCSV = function () {
    const trxs = appData.T_Transaksi || [];
    if (trxs.length === 0) {
      showToast(currentLang === 'id' ? 'Belum ada data transaksi.' : 'No transaction data.', 'warning');
      return;
    }
    const headers = ['ID_Transaksi', 'Tanggal', 'Tipe', 'Akun', 'Kategori', 'Jumlah', 'Keterangan', 'Ref_ID'];
    const escCsv = v => `"${(v === undefined || v === null ? '' : String(v)).replace(/"/g, '""')}"`;
    const rows = [headers.join(',')];
    trxs.forEach(tx => {
      rows.push([
        escCsv(getProp(tx, 'ID_Transaksi', 'ID')),
        escCsv(getProp(tx, 'Tanggal')),
        escCsv(getProp(tx, 'Tipe')),
        escCsv(getProp(tx, 'Akun', 'Nama_Akun')),
        escCsv(getProp(tx, 'Kategori')),
        escCsv(extractNumber(getProp(tx, 'Jumlah'))),
        escCsv(getProp(tx, 'Keterangan')),
        escCsv(getProp(tx, 'Ref_ID', 'Ref ID'))
      ].join(','));
    });
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fintrack-transactions-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    showToast(currentLang === 'id' ? 'CSV transaksi diunduh' : 'Transactions CSV downloaded', 'success');
  };

  function renderFamilySettings() {
    const sec = document.getElementById('family-settings-section');
    const codeEl = document.getElementById('settings-invite-code');
    const listEl = document.getElementById('settings-family-members-list');
    if (!sec) return;
    if (!isAdminUser()) {
      sec.classList.add('hidden');
      return;
    }
    sec.classList.remove('hidden');
    if (codeEl) codeEl.innerText = familyInfo.inviteCode || '-';
    if (listEl) {
      const members = Array.isArray(familyInfo.members) ? familyInfo.members : [];
      const selfLabel = currentLang === 'id' ? 'Anda' : 'You';
      const enableLabel = currentLang === 'id' ? 'Aktifkan' : 'Enable';
      const disableLabel = currentLang === 'id' ? 'Nonaktifkan' : 'Disable';
      const resetPwLabel = currentLang === 'id' ? 'Reset PW' : 'Reset PW';
      listEl.innerHTML = members.map((m, idx) => {
        const isSelf = m.email && sessionEmail && m.email.toLowerCase() === sessionEmail.toLowerCase();
        const isDis = m.status === 'DISABLED';
        return `
          <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F5] dark:bg-[#161D19] border border-stone-200/70 dark:border-stone-800">
            <div class="min-w-0">
              <p class="text-xs font-bold text-stone-800 dark:text-stone-200 truncate">${escapeHtml(m.name)} ${m.role === 'ADMIN' ? '<span class="text-[9px] text-emerald-600 dark:text-emerald-400">(Admin)</span>' : ''}</p>
              <p class="text-[10px] text-stone-400 truncate">${escapeHtml(m.email)}</p>
            </div>
            ${isSelf ? `<span class="text-[9px] font-bold text-stone-400">${selfLabel}</span>` : `
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="resetMemberPasswordAction('${escapeHtml(m.email)}', '${escapeHtml(m.name)}')" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 transition">${resetPwLabel}</button>
                <button type="button" onclick="toggleMemberStatusAction('${escapeHtml(m.email)}')" class="px-2 py-1 rounded-lg text-[10px] font-bold transition ${isDis ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400'}">
                  ${isDis ? enableLabel : disableLabel}
                </button>
              </div>`}
          </div>`;
      }).join('');
    }
  }

  window.copyInviteCode = function (asLink) {
    const code = familyInfo && familyInfo.inviteCode;
    if (!code) return;
    const text = asLink ? `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(code)}` : code;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        showToast(asLink ? (currentLang === 'id' ? 'Link undangan disalin!' : 'Invite link copied!') : (currentLang === 'id' ? 'Kode undangan disalin!' : 'Invite code copied!'), 'success');
      });
    }
  };

  window.regenerateInviteCodeAction = async function () {
    if (!confirm(currentLang === 'id' ? 'Buat kode undangan baru? Kode lama tidak akan berlaku lagi.' : 'Generate a new invite code? The old code will stop working.')) return;
    if (await apiPost({ action: 'regenerateInviteCode' })) {
      if (window._lastApiResult && window._lastApiResult.inviteCode) {
        familyInfo.inviteCode = window._lastApiResult.inviteCode;
      }
      renderFamilySettings();
      showToast(currentLang === 'id' ? 'Kode undangan diperbarui' : 'Invite code updated', 'success');
    }
  };

  window.toggleMemberStatusAction = async function (memberEmail) {
    if (await apiPost({ action: 'toggleMemberStatus', memberEmail: memberEmail })) {
      await fetchAllData();
      renderFamilySettings();
      showToast(currentLang === 'id' ? 'Status anggota diperbarui' : 'Member status updated', 'info');
    }
  };

  window.resetMemberPasswordAction = async function (memberEmail, memberName) {
    const msg = currentLang === 'id'
      ? `Buat password sementara baru untuk ${memberName || memberEmail}?`
      : `Generate a new temporary password for ${memberName || memberEmail}?`;
    if (!confirm(msg)) return;
    if (await apiPost({ action: 'resetMemberPassword', memberEmail: memberEmail })) {
      const tempPw = window._lastApiResult && window._lastApiResult.tempPassword;
      if (tempPw) {
        if (navigator.clipboard) navigator.clipboard.writeText(tempPw).catch(() => {});
        alert((currentLang === 'id' ? 'Password sementara (sudah disalin):\n' : 'Temporary password (copied):\n') + tempPw);
      }
      showToast(currentLang === 'id' ? 'Password anggota direset' : 'Member password reset', 'success');
    }
  };

  function renderCustomCategories() {
    const listEl = document.getElementById('settings-custom-categories-list');
    if (!listEl) return;
    const cats = (appData.M_Kategori || []).filter(c => isOwnRecord(c));
    if (cats.length === 0) {
      listEl.innerHTML = `<span class="text-[10px] text-stone-400 italic">${currentLang === 'id' ? 'Belum ada kategori kustom.' : 'No custom categories yet.'}</span>`;
      return;
    }
    listEl.innerHTML = cats.map(c => {
      const idKat = getProp(c, 'ID_Kategori', 'ID') || '';
      const nama = getProp(c, 'Nama_Kategori', 'Nama') || '';
      const tipe = (getProp(c, 'Tipe') || 'OUTFLOW').toString().trim().toUpperCase();
      const cls = tipe === 'INFLOW'
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
        : 'bg-stone-100 dark:bg-[#161D19] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800';
      return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${cls}">
        ${escapeHtml(nama)}
        <button type="button" onclick="deleteCategoryAction('${escapeHtml(idKat)}')" class="hover:text-red-500 font-black">&times;</button>
      </span>`;
    }).join('');
  }

  window.addCategoryAction = async function () {
    const tipe = document.getElementById('form-cat-type')?.value || 'OUTFLOW';
    const nama = (document.getElementById('form-cat-name')?.value || '').trim();
    if (!nama) return;
    setBtnState('btn-add-cat', true);
    if (await apiPost({ action: 'addCategory', tipe: tipe, nama: nama })) {
      document.getElementById('form-cat-name').value = '';
      await fetchAllData({ silentOverlay: true });
      renderCustomCategories();
      showToast(currentLang === 'id' ? 'Kategori ditambahkan' : 'Category added', 'success');
    }
    setBtnState('btn-add-cat', false);
  };

  window.deleteCategoryAction = async function (idKategori) {
    if (!idKategori) return;
    if (await apiPost({ action: 'deleteCategory', idKategori: idKategori })) {
      await fetchAllData({ silentOverlay: true });
      renderCustomCategories();
      showToast(currentLang === 'id' ? 'Kategori dihapus' : 'Category deleted', 'info');
    }
  };

  window.importBackupJSON = function (event) {
    const file = event.target && event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (e) {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
        const confirmMsg = currentLang === 'id'
          ? 'Restore data dari file backup ini? Data duplikat akan dilewati.'
          : 'Restore data from this backup file? Duplicate entries will be skipped.';
        if (!confirm(confirmMsg)) return;
        if (await apiPost({ action: 'restoreBackup', backup: parsed })) {
          const count = (window._lastApiResult && window._lastApiResult.restoredRows) || 0;
          await fetchAllData();
          closeModal('modal-settings');
          showToast(currentLang === 'id' ? `${count} baris berhasil dipulihkan!` : `${count} rows restored!`, 'success');
        }
      } catch (err) {
        showToast(currentLang === 'id' ? 'File backup JSON tidak valid.' : 'Invalid JSON backup file.', 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  window.changePasswordAction = async function () {
    const oldPassword = (document.getElementById('form-old-pass')?.value || '').trim();
    const newPassword = (document.getElementById('form-new-pass')?.value || '').trim();
    if (!oldPassword || newPassword.length < 6) {
      showToast(currentLang === 'id' ? 'Isi password lama & baru (min. 6 karakter).' : 'Enter current & new password (min 6 chars).', 'warning');
      return;
    }
    setBtnState('btn-change-pass', true);
    if (await apiPost({ action: 'changePassword', oldPassword: oldPassword, newPassword: newPassword })) {
      document.getElementById('form-old-pass').value = '';
      document.getElementById('form-new-pass').value = '';
      showToast(currentLang === 'id' ? 'Password diperbarui!' : 'Password updated!', 'success');
    }
    setBtnState('btn-change-pass', false);
  };

  /* --------------------------------------------------------------------------
   * 20. PULL-TO-REFRESH & INITIALIZATION
   * -------------------------------------------------------------------------- */
  let ptrStartY = 0, ptrCurrentY = 0, isPtrPulling = false, isPtrRefreshing = false;
  function initPTR() {
    const ptrEl = document.getElementById('ptr-indicator');
    if (!ptrEl) return;
    const coin = ptrEl.querySelector('.coin-spinner');

    document.addEventListener('touchstart', e => {
      const hasOpenModal = document.querySelector('.modal-overlay:not(.hidden), [id^="modal-"]:not(.hidden):not(.hidden-page)');
      if (window.scrollY <= 0 && !isPtrRefreshing && !hasOpenModal) {
        ptrStartY = e.touches[0].clientY;
        isPtrPulling = true;
        ptrEl.style.transition = 'none';
      }
    }, { passive: true });

    document.addEventListener('touchmove', e => {
      if (!isPtrPulling || isPtrRefreshing) return;
      ptrCurrentY = e.touches[0].clientY;
      const pullDist = ptrCurrentY - ptrStartY;
      if (pullDist > 0 && window.scrollY <= 0) {
        const moveY = Math.min(pullDist * 0.4, 120);
        ptrEl.style.transform = `translateY(${moveY - 80}px)`;
        if (coin) { coin.style.animation = 'none'; coin.style.transform = `rotateY(${pullDist * 3}deg)`; }
      } else if (pullDist < 0) {
        isPtrPulling = false;
      }
    }, { passive: true });

    document.addEventListener('touchend', async () => {
      if (!isPtrPulling || isPtrRefreshing) return;
      isPtrPulling = false;
      const pullDist = ptrCurrentY - ptrStartY;
      ptrEl.style.transition = 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)';
      if (pullDist > 100 && window.scrollY <= 0 && sessionEmail && sessionToken) {
        isPtrRefreshing = true;
        ptrEl.style.transform = 'translateY(30px)';
        if (coin) { coin.style.transform = ''; coin.style.animation = 'flipCoin 1s infinite linear'; }
        await fetchAllData();
        ptrEl.style.transform = 'translateY(-80px)';
        setTimeout(() => { isPtrRefreshing = false; }, 300);
      } else {
        ptrEl.style.transform = 'translateY(-80px)';
      }
      ptrStartY = 0;
      ptrCurrentY = 0;
    });
  }

  let isAppInitialized = false;
  async function initApp() {
    if (isAppInitialized) return;
    isAppInitialized = true;

    initTheme();
    document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
    document.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    }, { passive: false });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) {
        e.preventDefault();
      }
    });
    currentLang = detectDeviceLanguage();
    applyLanguage();
    window.addEventListener('languagechange', () => {
      const nextLang = detectDeviceLanguage();
      if (nextLang !== currentLang) {
        currentLang = nextLang;
        applyLanguage();
        if (sessionEmail) renderAllHTMLData();
      }
    });

    const currSel = document.getElementById('header-currency-select');
    if (currSel) currSel.value = currentCurrency;

    sessionEmail = localStorage.getItem(SESSION_EMAIL_KEY);
    sessionName = localStorage.getItem(SESSION_NAME_KEY);
    sessionToken = sessionStorage.getItem(SESSION_TOKEN_KEY) || localStorage.getItem(SESSION_TOKEN_KEY);
    if (sessionToken && !sessionStorage.getItem(SESSION_TOKEN_KEY)) {
      sessionStorage.setItem(SESSION_TOKEN_KEY, sessionToken);
      localStorage.removeItem(SESSION_TOKEN_KEY);
    }

    initPTR();
    window.addEventListener('online', syncOfflineQueue);

    if (sessionEmail && sessionToken) {
      updateUserHeaderDisplay();
      document.getElementById('login-page').classList.add('hidden-page');
      document.getElementById('app-wrapper').classList.remove('hidden-page');
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        try {
          const parsedCache = JSON.parse(cached);
          appData = parsedCache.data || parsedCache;
          if (parsedCache.family) familyInfo = parsedCache.family;
          hasLoadedOnce = true;
        } catch (e) {}
      }
      if (!hasLoadedOnce) {
        isDataLoading = true;
      }
      showLoading(false);
      await showPage('dashboard');
      await fetchAllData({ silentOverlay: true });
      await syncOfflineQueue();
    } else {
      clearSessionAndRedirect();
      showLoading(false);
      try {
        const params = new URLSearchParams(window.location.search);
        const inviteParam = (params.get('invite') || '').trim().toUpperCase();
        if (inviteParam) {
          switchAuthTab('register');
          setRegisterRole('MEMBER');
          const invInput = document.getElementById('reg-invite-code');
          if (invInput) invInput.value = inviteParam;
        }
      } catch (e) {}
    }
  }

  // Expose all global handlers for inline HTML attributes
  window.initApp = initApp;
  window.handleLogin = handleLogin;
  window.handleRegister = handleRegister;
  window.handleLogout = handleLogout;
  window.toggleTheme = toggleTheme;
  window.setCurrency = setCurrency;
  window.formatRupiahInput = formatRupiahInput;
  window.quickAddAmount = quickAddAmount;
  window.validateTrxForm = validateTrxForm;

  document.addEventListener('DOMContentLoaded', initApp);
