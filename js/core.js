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
   * 1. GLOBAL CONFIGURATION & STORAGE KEYS
   * -------------------------------------------------------------------------- */
  const DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbz9a9kYr2cwtxxHZBewNNMdvE-43HPX1Vx6H7uoct8yFaluTj-vKzaQp1ehD21fTehNlg/exec';
  const GAS_URL_KEY = 'fintrack_gas_url';
  const THEME_KEY = 'fintrack_theme';
  const LANG_KEY = 'fintrack_lang';
  const CURRENCY_KEY = 'fintrack_currency';
  const PRIVACY_KEY = 'fintrack_privacy';
  const SESSION_EMAIL_KEY = 'fintrack_session_email';
  const SESSION_NAME_KEY = 'fintrack_session_name';
  const SESSION_TOKEN_KEY = 'fintrack_session_token';
  const CACHE_KEY = 'fintrack_cache';

  const KATEGORI_INFLOW = ['Gaji & Pemasukan', 'Hasil Usaha', 'Pemberian', 'Dividen', 'Transfer Keluarga', 'Lainnya'];
  const KATEGORI_OUTFLOW = ['Makanan', 'Hiburan', 'Tagihan', 'Tabungan & Investasi', 'Kewajiban & Sosial', 'Transportasi', 'Transfer Keluarga', 'Lainnya'];
  const OFFLINE_QUEUE_KEY = 'fintrack_offline_queue';

  function getCategoriesForType(type) {
    const base = type === 'INFLOW' ? [...KATEGORI_INFLOW] : [...KATEGORI_OUTFLOW];
    (appData.M_Kategori || []).forEach(c => {
      if (!isOwnRecord(c)) return;
      const cType = (getProp(c, 'Tipe') || 'OUTFLOW').toString().trim().toUpperCase();
      const cName = (getProp(c, 'Nama_Kategori', 'Nama') || '').toString().trim();
      if (cType === type && cName && base.indexOf(cName) === -1) {
        base.push(cName);
      }
    });
    return base;
  }

  const CHART_PALETTE = [
    '#0F5132', '#10B981', '#059669', '#D97706', '#0284C7',
    '#14B8A6', '#047857', '#84CC16', '#E11D48', '#0D9488'
  ];

  const CURRENCY_CONFIG = {
    IDR: { symbol: 'Rp', locale: 'id-ID', rate: 1, decimals: 0 },
    USD: { symbol: '$', locale: 'en-US', rate: 1 / 16250, decimals: 2 },
    SGD: { symbol: 'S$', locale: 'en-SG', rate: 1 / 12050, decimals: 2 },
    EUR: { symbol: '€', locale: 'de-DE', rate: 1 / 17500, decimals: 2 },
    JPY: { symbol: '¥', locale: 'ja-JP', rate: 1 / 106, decimals: 0 },
    MYR: { symbol: 'RM', locale: 'ms-MY', rate: 1 / 3650, decimals: 2 },
    AUD: { symbol: 'A$', locale: 'en-AU', rate: 1 / 10550, decimals: 2 }
  };

  const CARD_THEMES = {
    emerald: { bg: 'linear-gradient(135deg, #0F5132 0%, #0A3A24 55%, #062416 100%)', accent: '#34D399', badge: 'PRIMARY' },
    obsidian: { bg: 'linear-gradient(135deg, #1E2421 0%, #111613 55%, #070908 100%)', accent: '#10B981', badge: 'BLACK' },
    bca: { bg: 'linear-gradient(135deg, #0A3D62 0%, #072A44 55%, #041929 100%)', accent: '#38BDF8', badge: 'BANK' },
    mandiri: { bg: 'linear-gradient(135deg, #163A5F 0%, #0E253D 55%, #091726 100%)', accent: '#FBBF24', badge: 'BANK' },
    bni: { bg: 'linear-gradient(135deg, #0F4C5C 0%, #0A323D 55%, #061E24 100%)', accent: '#FB923C', badge: 'BANK' },
    ewallet: { bg: 'linear-gradient(135deg, #134E4A 0%, #0D3532 55%, #071F1D 100%)', accent: '#2DD4BF', badge: 'E-WALLET' },
    gold: { bg: 'linear-gradient(135deg, #423315 0%, #291F0C 55%, #171106 100%)', accent: '#F59E0B', badge: 'VAULT' }
  };

  /* --------------------------------------------------------------------------
   * 2. BILINGUAL DICTIONARY (ID / EN)
   * -------------------------------------------------------------------------- */
  const i18n = {
    en: {
      'app-desc': 'Enterprise Wealth Management', 'login-title': 'Log in to Account',
      'lbl-email': 'Email Address', 'ph-email': 'example@gmail.com',
      'lbl-pass': 'Password', 'ph-pass': '••••••••',
      'btn-login': 'Confirm Identity', 'txt-hello': 'Hello,', 'btn-logout': 'Logout',
      'dash-bal': 'Current Balance', 'dash-sum': 'Monthly Summary',
      'dash-inc': 'Income', 'dash-exp': 'Expenditure', 'dash-qm': 'Quick Menu',
      'qm-topup': 'Top up', 'qm-pay': 'Pay', 'qm-tf': 'Transfer', 'qm-rec': 'Recurring',
      'dash-sub': 'Active Subscriptions', 'btn-add-sub': '+ Add Bill',
      'dash-debt': 'Debts & Receivables', 'btn-add-debt': '+ Add Debt',
      'txt-mydebt': 'My Debt', 'txt-receivable': 'Receivables',
      'dash-acc': 'Your Accounts', 'btn-add-acc': '+ Add Account',
      'alert-due-title': 'Due Date Reminders',
      'cal-title': 'Transaction Calendar', 'cal-month': 'Month',
      'day-sun': 'Sun', 'day-mon': 'Mon', 'day-tue': 'Tue', 'day-wed': 'Wed', 'day-thu': 'Thu', 'day-fri': 'Fri', 'day-sat': 'Sat',
      'cal-today': "Today's Transactions", 'port-title': 'Assets & Portfolio',
      'btn-buy-asset': '+ Buy Asset', 'port-dist': 'Wealth Distribution', 'port-net': 'Total Net Asset',
      'port-list': 'Asset Ownership List', 'port-prog': 'Target Savings Progress',
      'btn-add-goal': '+ Create Target', 'hist-title': 'Financial Recap',
      'btn-month': 'This Month', 'btn-7days': 'Last 7 Days', 'btn-custom': 'Custom Date',
      'lbl-from': 'From', 'lbl-to': 'To', 'txt-diff': 'Difference', 'hist-cat': 'Category Details',
      'txt-total': 'Total', 'hist-list': 'Transaction List',
      'btn-reset-filter': 'Reset Filter', 'ph-hist-search': 'Search note, category, or amount...',
      'opt-all-acc': 'All Accounts', 'opt-all-cat': 'All Categories',
      'nav-home': 'Home', 'nav-cal': 'Calendar', 'nav-port': 'Assets', 'nav-hist': 'History',
      'mod-trx-in': 'New Income', 'mod-trx-out': 'New Expenditure',
      'lbl-amount': 'Amount', 'ph-desc': 'What is this for?', 'btn-save-trx': 'Save',
      'mod-tf-title': 'Transfer Funds', 'lbl-tf-amount': 'Transfer Amount',
      'lbl-from-acc': 'From Account', 'lbl-to-acc': 'To Account', 'lbl-admin': 'Admin Fee',
      'ph-tf-desc': 'Additional Notes (Optional)', 'btn-send': 'Send Funds',
      'mod-rec-title': 'New Subscription', 'lbl-rec-amount': 'Bill Amount',
      'ph-rec-name': 'Service Name (e.g., Netflix)', 'lbl-freq': 'Frequency',
      'lbl-date': 'Date', 'lbl-cut': 'Deduct From', 'btn-save-rec': 'Save Subscription',
      'mod-buy-title': 'Buy New Asset', 'lbl-unit': 'Purchase Units', 'lbl-price': 'Price per Unit (Rp)',
      'btn-confirm-buy': 'Confirm Purchase', 'mod-sell-title': 'Sell Asset',
      'lbl-sell-unit': 'Units to Sell', 'lbl-sell-price': 'Selling Price per Unit (Rp)',
      'lbl-cair': 'Liquidate To', 'btn-sell': 'Sell Now', 'mod-wd-title': 'Withdraw Funds',
      'txt-wd-reason': 'Choose reason for withdrawing from target', 'ph-wd-amount': 'Withdrawal Amount',
      'btn-wd-temp': 'Temporary Use Only', 'btn-wd-done': 'Target Achieved! (Finish)',
      'btn-cancel': 'Cancel', 'mod-add-title': 'Add Savings', 'txt-add-desc': 'Saving for target',
      'ph-add-amount': 'Savings Amount', 'btn-add-save': 'Save Savings',
      'mod-goal-title': 'New Savings Target', 'ph-goal-name': 'Target Name',
      'ph-goal-amount': 'Target Amount (Rp)', 'btn-create-goal': 'Create Target',
      'mod-debt-title': 'Debt / Receivable', 'opt-utang': 'I Owe (Debt)', 'opt-piutang': 'They Owe (Receivable)',
      'ph-debt-name': 'Person/Entity Name', 'ph-debt-amount': 'Amount (Rp)', 'btn-save-debt': 'Save Record',
      'no-acc': 'No account data yet.', 'no-goal': 'No active savings targets yet.',
      'no-rec': 'No active subscriptions yet.', 'no-asset': 'No investment assets yet.',
      'no-trx': 'No transactions found.', 'no-trx-today': 'No transactions today.',
      'no-data-period': 'No data for this period.', 'max': 'Max', 'unit': 'Unit',
      'live': 'Live', 'avg': 'Avg', 'from-trx': 'From', 'transactions': 'transactions',
      'sync': 'SYNCHRONIZING...', 'tot-inc': 'Total Income', 'tot-exp': 'Total Expenditure', 'tot-tf': 'Total Transfer',
      'month-names': ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      'freq-mo': 'Monthly', 'freq-yr': 'Yearly', 'dtl-title': 'Transaction Detail',
      'dtl-date': 'Date and Time', 'dtl-type': 'Transaction Type', 'dtl-cat': 'Category',
      'dtl-acc': 'Source of Funds', 'dtl-items': 'Purchased Items', 'type-inc': 'Income', 'type-exp': 'Expenditure',
      'txt-analyze': 'ANALYZING RECEIPT...', 'txt-extract': 'EXTRACTING DATA...',
      'err-scan-fail': 'Failed to read receipt: ', 'err-scan-sys': 'System error occurred during scan.',
      'txt-unknown-merchant': 'UNKNOWN MERCHANT', 'confirm-close-trx': 'Are you sure you want to close? Unsaved data will be lost.',
      'mod-export-title': 'Account statement', 'txt-export-desc': 'View and download your available account statements.',
      'lbl-export-acc': 'Account', 'lbl-export-period': 'Select period',
      'opt-all-accounts': 'ALL ACCOUNTS', 'pdf-title': 'Account Statement', 'pdf-period': 'Period',
      'pdf-all-acc': 'ALL ACCOUNTS - COMBINED', 'pdf-system': 'Fintrack System', 'pdf-curr': 'Currency',
      'pdf-bal-start': 'Starting Balance', 'pdf-tot-in': 'Total Income', 'pdf-tot-out': 'Total Expense',
      'pdf-bal-end': 'Ending Balance', 'pdf-col-date': 'Date & Time', 'pdf-col-desc': 'Transaction Details',
      'pdf-col-nom': 'Nominal', 'pdf-col-bal': 'Balance',
      'pdf-footer': 'This document is printed automatically by the Fintrack Enterprise system and is a valid proof of transaction even without a physical signature.',
      'pdf-page': 'Page', 'pdf-of': 'of', 'mod-level-info-title': 'Fintrack Status',
      'txt-level-desc': 'Keep increasing your net worth to achieve financial freedom.',
      'lvl-1-name': 'Liability Elimination Phase', 'lvl-1-desc': 'Main focus is paying off consumptive debt to restore cash flow.',
      'lvl-2-name': 'Liquidity Protection Phase', 'lvl-2-desc': 'Debts are paid. Building an emergency fund buffer of at least 6x average monthly expenses.',
      'lvl-3-name': 'Capital Accumulation Phase', 'lvl-3-desc': 'Emergency fund secured. Start aggressive asset investment targeting around Rp50 Million.',
      'lvl-4-name': 'Specific Portfolio Allocation', 'lvl-4-desc': 'Total assets > Rp50 Million. Splitting portfolio based on risk management and long-term goals.',
      'lvl-5-name': 'Equity Maximization Phase', 'lvl-5-desc': 'Total assets > Rp250 Million. Focus on maximizing net worth and reducing productive debts (mortgage).',
      'lvl-6-name': 'Financial Independence', 'lvl-6-desc': 'Total Assets > 25x Yearly Expenses. Portfolio yield is able to automatically fund your lifestyle.',
      'msg-level-up': 'You have successfully advanced to a new financial phase.',
      'msg-level-down': 'Your financial phase has decreased. Time to re-evaluate your cash flow.',
      'txt-congrats': 'Congratulations!', 'txt-warning': 'Warning!', 'btn-continue': 'Continue',
      'title-pay-debt': 'Pay Debt', 'title-recv-debt': 'Receive Funds',
      'desc-pay-debt': 'Paying debt to', 'desc-recv-debt': 'Receiving funds from',
      'btn-pay-debt': 'Pay Now', 'btn-recv-debt': 'Receive Funds', 'txt-paid': 'Paid',
      'btn-pay-now': 'Pay Now', 'lbl-lot-owned': 'Lot / Unit Owned',
      'lbl-avg-price': 'Average Price', 'lbl-invested': 'Invested Amount', 'lbl-total-val': 'Total Value',
      'lbl-return': 'Return', 'btn-buy-asset-2': 'Buy', 'btn-hist-debt': 'History',
      'mod-debt-hist-title': 'Debt & Receivable History', 'tab-active': 'Active',
      'tab-lunas': 'Settled', 'txt-sisa': 'Remaining:',
      'lbl-asset-type': 'Asset Type', 'lbl-asset-symbol': 'Symbol Code', 'ph-asset-symbol': 'e.g., BTC, BBCA',
      'port-wallet-title': 'Investment Wallets', 'btn-add-wallet': '+ Add Wallet',
      'mod-add-wallet-title': 'New Wallet', 'lbl-wallet-name': 'Wallet Name',
      'ph-wallet-name': 'e.g., RDN Ajaib, Binance', 'lbl-wallet-bal': 'Initial Balance',
      'btn-save-wallet': 'Save Wallet', 'mod-wallet-detail-title': 'Wallet Detail',
      'btn-del-wallet': 'Delete Wallet', 'txt-added': 'Added', 'txt-deducted': 'Paid',
      'msg-del-wallet': 'Are you sure you want to delete this wallet?',
      'txt-debt-added': 'Debt Added', 'txt-recv-added': 'Receivable Added',
      'mod-trx-title': 'New Transaction'
    },
    id: {
      'app-desc': 'Manajemen Kekayaan Enterprise', 'login-title': 'Masuk ke Akun',
      'lbl-email': 'Alamat Email', 'ph-email': 'contoh@gmail.com',
      'lbl-pass': 'Kata Sandi', 'ph-pass': '••••••••',
      'btn-login': 'Konfirmasi Identitas', 'txt-hello': 'Halo,', 'btn-logout': 'Keluar',
      'dash-bal': 'Saldo Saat Ini', 'dash-sum': 'Ringkasan Bulanan',
      'dash-inc': 'Pemasukan', 'dash-exp': 'Pengeluaran', 'dash-qm': 'Menu Cepat',
      'qm-topup': 'Isi Saldo', 'qm-pay': 'Bayar', 'qm-tf': 'Transfer', 'qm-rec': 'Rutin',
      'dash-sub': 'Langganan Aktif', 'btn-add-sub': '+ Tagihan',
      'dash-debt': 'Utang & Piutang', 'btn-add-debt': '+ Tambah Utang',
      'txt-mydebt': 'Utang Saya', 'txt-receivable': 'Piutang',
      'dash-acc': 'Akun Kamu', 'btn-add-acc': '+ Tambah Akun',
      'alert-due-title': 'Pengingat Jatuh Tempo',
      'cal-title': 'Kalender Transaksi', 'cal-month': 'Bulan',
      'day-sun': 'Min', 'day-mon': 'Sen', 'day-tue': 'Sel', 'day-wed': 'Rab', 'day-thu': 'Kam', 'day-fri': 'Jum', 'day-sat': 'Sab',
      'cal-today': 'Transaksi Hari Ini', 'port-title': 'Aset & Portofolio',
      'btn-buy-asset': '+ Beli Aset', 'port-dist': 'Distribusi Kekayaan',
      'port-net': 'Total Aset Bersih', 'port-list': 'Daftar Kepemilikan Aset',
      'port-prog': 'Progres Target Tabungan', 'btn-add-goal': '+ Buat Target',
      'hist-title': 'Rekap Keuangan', 'btn-month': 'Bulan Ini',
      'btn-7days': '7 Hari Terakhir', 'btn-custom': 'Tanggal Kustom',
      'lbl-from': 'Dari', 'lbl-to': 'Sampai', 'txt-diff': 'Selisih Bersih',
      'hist-cat': 'Detail Kategori', 'txt-total': 'Total', 'hist-list': 'Daftar Transaksi',
      'btn-reset-filter': 'Reset Filter', 'ph-hist-search': 'Cari keterangan, kategori, atau nominal...',
      'opt-all-acc': 'Semua Akun', 'opt-all-cat': 'Semua Kategori',
      'nav-home': 'Beranda', 'nav-cal': 'Kalender', 'nav-port': 'Aset', 'nav-hist': 'Mutasi',
      'mod-trx-in': 'Pemasukan Baru', 'mod-trx-out': 'Pengeluaran Baru',
      'lbl-amount': 'Nominal', 'ph-desc': 'Untuk apa ini?', 'btn-save-trx': 'Simpan Transaksi',
      'mod-tf-title': 'Transfer Dana', 'lbl-tf-amount': 'Nominal Transfer',
      'lbl-from-acc': 'Dari Akun', 'lbl-to-acc': 'Ke Akun', 'lbl-admin': 'Biaya Admin',
      'ph-tf-desc': 'Catatan Tambahan (Opsional)', 'btn-send': 'Kirim Dana',
      'mod-rec-title': 'Langganan Baru', 'lbl-rec-amount': 'Nominal Tagihan',
      'ph-rec-name': 'Nama Layanan (mis: Netflix)', 'lbl-freq': 'Frekuensi',
      'lbl-date': 'Tanggal', 'lbl-cut': 'Potong dari Akun', 'btn-save-rec': 'Simpan Langganan',
      'mod-buy-title': 'Beli Aset Baru', 'lbl-unit': 'Unit Pembelian',
      'lbl-price': 'Harga Satuan (Rp)', 'btn-confirm-buy': 'Konfirmasi Pembelian',
      'mod-sell-title': 'Jual Aset', 'lbl-sell-unit': 'Unit Dijual',
      'lbl-sell-price': 'Harga Jual per Unit (Rp)', 'lbl-cair': 'Cairkan Ke',
      'btn-sell': 'Jual Sekarang', 'mod-wd-title': 'Pencairan Dana',
      'txt-wd-reason': 'Pilih alasan pencairan dana untuk target', 'ph-wd-amount': 'Nominal Tarik',
      'btn-wd-temp': 'Hanya Pemakaian Sementara', 'btn-wd-done': 'Target Tercapai! (Selesai)',
      'btn-cancel': 'Batal', 'mod-add-title': 'Tambah Tabungan',
      'txt-add-desc': 'Menabung untuk target', 'ph-add-amount': 'Nominal Tabung',
      'btn-add-save': 'Simpan Tabungan', 'mod-goal-title': 'Target Tabungan Baru',
      'ph-goal-name': 'Nama Target', 'ph-goal-amount': 'Nominal Target (Rp)',
      'btn-create-goal': 'Buat Target', 'mod-debt-title': 'Utang / Piutang',
      'opt-utang': 'Saya Berutang (Utang)', 'opt-piutang': 'Orang Berutang (Piutang)',
      'ph-debt-name': 'Nama Instansi/Orang', 'ph-debt-amount': 'Nominal (Rp)',
      'btn-save-debt': 'Simpan Catatan', 'no-acc': 'Belum ada data akun.',
      'no-goal': 'Belum ada target tabungan aktif.', 'no-rec': 'Belum ada langganan aktif.',
      'no-asset': 'Belum memiliki aset investasi.', 'no-trx': 'Belum ada mutasi.',
      'no-trx-today': 'Tidak ada transaksi pada hari ini.', 'no-data-period': 'Tidak ada data pada periode ini.',
      'max': 'Maks', 'unit': 'Unit', 'live': 'Live', 'avg': 'Rata-rata',
      'from-trx': 'Dari', 'transactions': 'transaksi', 'sync': 'SINKRONISASI...',
      'tot-inc': 'Total Pemasukan', 'tot-exp': 'Total Pengeluaran', 'tot-tf': 'Total Transfer',
      'month-names': ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
      'freq-mo': 'Bulanan', 'freq-yr': 'Tahunan', 'dtl-title': 'Detail Transaksi',
      'dtl-date': 'Tanggal dan waktu', 'dtl-type': 'Tipe transaksi', 'dtl-cat': 'Kategori',
      'dtl-acc': 'Sumber dana', 'dtl-items': 'Rincian Barang', 'type-inc': 'Pemasukan',
      'type-exp': 'Pengeluaran', 'txt-analyze': 'MENGANALISA NOTA...', 'txt-extract': 'MENGEKSTRAK DATA...',
      'err-scan-fail': 'Gagal membaca nota: ', 'err-scan-sys': 'Terjadi kesalahan sistem saat scan.',
      'txt-unknown-merchant': 'TOKO TIDAK TERBACA', 'confirm-close-trx': 'Apakah Anda yakin ingin menutup? Data yang belum disimpan akan hilang.',
      'mod-export-title': 'Laporan mutasi rekening', 'txt-export-desc': 'Lihat dan download mutasi rekening kamu yang tersedia.',
      'lbl-export-acc': 'Rekening', 'lbl-export-period': 'Pilih periode',
      'opt-all-accounts': 'SEMUA REKENING', 'pdf-title': 'Laporan Mutasi Rekening',
      'pdf-period': 'Periode', 'pdf-all-acc': 'SEMUA REKENING - GABUNGAN',
      'pdf-system': 'Sistem Fintrack', 'pdf-curr': 'Mata Uang',
      'pdf-bal-start': 'Saldo Awal', 'pdf-tot-in': 'Total Pemasukan',
      'pdf-tot-out': 'Total Pengeluaran', 'pdf-bal-end': 'Saldo Akhir',
      'pdf-col-date': 'Tanggal & Waktu', 'pdf-col-desc': 'Rincian Transaksi',
      'pdf-col-nom': 'Nominal', 'pdf-col-bal': 'Saldo',
      'pdf-footer': 'Dokumen ini dicetak secara otomatis oleh sistem Fintrack Enterprise dan merupakan bukti transaksi yang sah meskipun tanpa tanda tangan fisik.',
      'pdf-page': 'Halaman', 'pdf-of': 'dari', 'mod-level-info-title': 'Status Fintrack',
      'txt-level-desc': 'Tingkatkan terus kekayaan bersih Anda untuk mencapai kebebasan finansial.',
      'lvl-1-name': 'Fase Eliminasi Liabilitas', 'lvl-1-desc': 'Fokus utama melunasi hutang konsumtif untuk memulihkan arus kas (cash flow).',
      'lvl-2-name': 'Fase Proteksi Likuiditas', 'lvl-2-desc': 'Hutang telah lunas. Membangun bantalan kas darurat minimal 6x rata-rata pengeluaran bulanan.',
      'lvl-3-name': 'Fase Akumulasi Kapital', 'lvl-3-desc': 'Dana darurat terpenuhi. Mulai investasi aset agresif dengan target aset mendekati Rp50 Juta.',
      'lvl-4-name': 'Alokasi Portofolio Spesifik', 'lvl-4-desc': 'Total aset > Rp50 Juta. Memecah portofolio berdasarkan manajemen risiko dan tujuan spesifik jangka panjang.',
      'lvl-5-name': 'Fase Maksimalisasi Ekuitas', 'lvl-5-desc': 'Total aset > Rp250 Juta. Fokus memaksimalkan kekayaan bersih dan mengurangi hutang produktif (KPR dll).',
      'lvl-6-name': 'Kemerdekaan Finansial', 'lvl-6-desc': 'Total Aset > 25x Pengeluaran Tahunan. Imbal hasil portofolio mampu membiayai gaya hidup secara otomatis.',
      'msg-level-up': 'Anda berhasil naik ke fase finansial baru.', 'msg-level-down': 'Fase finansial Anda turun. Waktunya mengevaluasi kembali arus kas Anda.',
      'txt-congrats': 'Selamat!', 'txt-warning': 'Perhatian!', 'btn-continue': 'Lanjutkan',
      'title-pay-debt': 'Bayar Hutang', 'title-recv-debt': 'Terima Piutang',
      'desc-pay-debt': 'Membayar hutang kepada', 'desc-recv-debt': 'Menerima piutang dari',
      'btn-pay-debt': 'Bayar Sekarang', 'btn-recv-debt': 'Terima Dana', 'txt-paid': 'Lunas',
      'btn-pay-now': 'Bayar Tagihan', 'lbl-lot-owned': 'Lot Dimiliki',
      'lbl-avg-price': 'Harga Rata-rata', 'lbl-invested': 'Diinvestasikan',
      'lbl-total-val': 'Total Nilai', 'lbl-return': 'Return', 'btn-buy-asset-2': 'Beli',
      'btn-hist-debt': 'Riwayat', 'mod-debt-hist-title': 'Riwayat Hutang & Piutang',
      'tab-active': 'Berjalan', 'tab-lunas': 'Lunas', 'txt-sisa': 'Sisa:',
      'lbl-asset-type': 'Jenis Aset', 'lbl-asset-symbol': 'Simbol Kode', 'ph-asset-symbol': 'misal: BTC, BBCA',
      'port-wallet-title': 'Dompet Investasi', 'btn-add-wallet': '+ Tambah Dompet',
      'mod-add-wallet-title': 'Dompet Baru', 'lbl-wallet-name': 'Nama Dompet',
      'ph-wallet-name': 'mis. RDN Ajaib, Binance', 'lbl-wallet-bal': 'Saldo Awal',
      'btn-save-wallet': 'Simpan Dompet', 'mod-wallet-detail-title': 'Detail Dompet',
      'btn-del-wallet': 'Hapus Dompet', 'txt-added': 'Penambahan', 'txt-deducted': 'Pembayaran',
      'msg-del-wallet': 'Yakin ingin menghapus dompet ini?',
      'txt-debt-added': 'Hutang Bertambah', 'txt-recv-added': 'Piutang Bertambah',
      'mod-trx-title': 'Transaksi Baru'
    }
  };

  /* --------------------------------------------------------------------------
   * 3. RUNTIME STATE
   * -------------------------------------------------------------------------- */
  function detectDeviceLanguage() {
    const langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    const primary = (langs[0] || 'en').toString().toLowerCase();
    return primary.startsWith('id') ? 'id' : 'en';
  }

  let currentLang = detectDeviceLanguage();
  let currentCurrency = localStorage.getItem(CURRENCY_KEY) || 'IDR';
  let isPrivate = localStorage.getItem(PRIVACY_KEY) === 'true';
  let isDataLoading = false;
  let hasLoadedOnce = false;
  let shouldCascadeReveal = false;

  let sessionEmail = null;
  let sessionName = null;
  let sessionToken = null;
  let appData = {};
  let familyInfo = { role: 'MEMBER', familyId: '', inviteCode: '', members: [] };
  let familyMemberFilter = 'ALL';
  let dataYearFilter = 'ALL';
  let availableDataYears = [];
  let portfolioTypeFilter = 'ALL';
  let lastPortfolioNetAsset = 0;

  let activePage = 'dashboard';
  let activeDeckIndex = 0;
  let dueBannerDismissed = false;

  let histFilterTime = 'month';
  let histToggleType = 'OUTFLOW';
  let historySearchQuery = '';
  let historyAccountFilter = 'ALL';
  let historyCategoryFilter = 'ALL';
  let historyMemberFilter = 'ALL';

  let myChartInstance = null;
  let portoChartInstance = null;

  let activeGoalName = null;
  let activeGoalId = null;
  let activeAccountDetail = null;
  let activeWalletNameForDetail = null;
  let activeDetailTrxId = null;
  let activeDetailTrxObj = null;

  let currentCalMonth = new Date().getMonth();
  let currentCalYear = new Date().getFullYear();
  let activeCalDay = new Date().getDate();

  let currentScannedItems = [];
  let debtHistoryTab = 'ACTIVE';
  let exportSelectedYear = new Date().getFullYear();

  window.isAdvanceMode = false;
  window.currentActiveFilter = '1H';
  window.currentActiveCurrency = 'IDR';
  window.usdExchangeRate = 16250;
  window.lastAssetData = null;

  if (typeof window.hasInitiatedForexFetch === 'undefined') {
    window.hasInitiatedForexFetch = true;
    fetch('https://open.er-api.com/v6/latest/IDR')
      .then(res => res.json())
      .then(data => {
        if (data && data.rates) {
          ['USD', 'SGD', 'EUR', 'JPY', 'MYR', 'AUD'].forEach(code => {
            if (data.rates[code] && data.rates[code] > 0 && CURRENCY_CONFIG[code]) {
              CURRENCY_CONFIG[code].rate = data.rates[code];
            }
          });
          if (data.rates.USD && data.rates.USD > 0) {
            window.usdExchangeRate = 1 / data.rates.USD;
          }
        }
      })
      .catch(() => console.warn('Forex API fallback active.'));
  }

  function getFxRateToIDR(currencyCode) {
    const curr = (currencyCode || 'IDR').toString().trim().toUpperCase();
    if (curr === 'IDR') return 1;
    const valasEntry = (appData.M_Portofolio || []).find(a =>
      getProp(a, 'Jenis_Aset', 'Jenis Aset', 'Jenis') === 'Valuta Asing' &&
      (getProp(a, 'Simbol', 'Nama Aset') || '').toString().trim().toUpperCase() === curr
    );
    if (valasEntry) {
      const liveVal = extractNumber(getProp(valasEntry, 'Harga_Realtime', 'Harga Saat Ini', 'Harga_Beli'));
      if (liveVal > 0) return liveVal;
    }
    if (CURRENCY_CONFIG[curr] && CURRENCY_CONFIG[curr].rate > 0) {
      return 1 / CURRENCY_CONFIG[curr].rate;
    }
    return curr === 'USD' ? (window.usdExchangeRate || 16250) : 1;
  }

  /* --------------------------------------------------------------------------
   * 4. CORE HELPERS (CURRENCY, PRIVACY, THEME, I18N, TOAST)
   * -------------------------------------------------------------------------- */
  function isValidGasUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === 'https:' &&
        parsed.hostname === 'script.google.com' &&
        parsed.pathname.startsWith('/macros/s/');
    } catch (e) {
      return false;
    }
  }

  function getApiUrl() {
    const saved = localStorage.getItem(GAS_URL_KEY);
    return isValidGasUrl(saved) ? saved.trim() : DEFAULT_API_URL;
  }

  function t(key) {
    return (i18n[currentLang] && i18n[currentLang][key]) || (i18n.en && i18n.en[key]) || key;
  }

  function escapeHtml(text) {
    if (text === undefined || text === null) return '';
    return text.toString()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function isOwnRecord(obj) {
    if (!obj) return true;
    if (obj._isOwn === false) return false;
    if (obj._ownerEmail && sessionEmail) {
      return obj._ownerEmail.toLowerCase() === sessionEmail.toLowerCase();
    }
    return true;
  }

  function isAdminUser() {
    return familyInfo && familyInfo.role === 'ADMIN';
  }

  function matchesFamilyFilter(obj, filterEmail) {
    if (!filterEmail || filterEmail === 'ALL') return true;
    const owner = (obj && obj._ownerEmail) ? obj._ownerEmail.toLowerCase() : '';
    return owner === filterEmail.toLowerCase();
  }

  function getProp(obj, ...possibleKeys) {
    if (!obj) return undefined;
    const keys = Object.keys(obj);
    for (let pk of possibleKeys) {
      const target = pk.toString().replace(/[_ ]/g, '').toLowerCase();
      const match = keys.find(k => k.toString().replace(/[_ ]/g, '').toLowerCase() === target);
      if (match && obj[match] !== undefined && obj[match] !== '') return obj[match];
    }
    return undefined;
  }

  function extractNumber(val) {
    if (val === undefined || val === null || val === '') return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    let str = val.toString().replace(/Rp/gi, '').trim();
    if (str.indexOf(',') > -1 && str.indexOf('.') !== -1 && str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else if (str.indexOf(',') > -1 && str.indexOf('.') === -1) {
      str = str.replace(',', '.');
    } else if (str.indexOf(',') > -1) {
      str = str.replace(/,/g, '');
    } else if (str.indexOf('.') > -1 && str.split('.').length > 2) {
      str = str.replace(/\./g, '');
    } else if (str.indexOf('.') > -1 && str.split('.')[1] && str.split('.')[1].length === 3) {
      str = str.replace(/\./g, '');
    }
    const finalNum = parseFloat(str);
    return isNaN(finalNum) ? 0 : finalNum;
  }

  function parseSafeDate(val) {
    if (!val) return new Date(NaN);
    if (val instanceof Date) return val;
    if (typeof val === 'number') return new Date(val);
    const s = val.toString().trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      const p = s.split('-').map(Number);
      return new Date(p[0], p[1] - 1, p[2], 0, 0, 0, 0);
    }
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s)) {
      return new Date(s.replace(' ', 'T'));
    }
    return new Date(s);
  }

  function getLocalDateStr(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getLocalTimeStr(dateObj = new Date()) {
    return `${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
  }

  function formatMoney(numIDR, overrideCurrency) {
    const code = overrideCurrency || currentCurrency || 'IDR';
    const cfg = CURRENCY_CONFIG[code] || CURRENCY_CONFIG.IDR;
    const numeric = isNaN(numIDR) ? 0 : Number(numIDR);
    const converted = numeric * cfg.rate;
    const formatted = new Intl.NumberFormat(cfg.locale, {
      minimumFractionDigits: cfg.decimals,
      maximumFractionDigits: cfg.decimals
    }).format(Math.abs(converted));
    const sign = numeric < 0 ? '-' : '';
    return `${sign}${cfg.symbol} ${formatted}`;
  }

  function toRp(num) {
    return formatMoney(num, currentCurrency);
  }

  function animateRollingNumber(el, targetVal, prefix = '') {
    if (!el) return;
    const target = Number(targetVal) || 0;
    el.setAttribute('data-value', target);
    if (isPrivate) {
      el.innerText = '••••••••';
      el._rolledVal = target;
      return;
    }
    const prev = (typeof el._rolledVal === 'number') ? el._rolledVal : 0;
    if (el._rolledVal === target && el.innerText.trim() !== '') {
      el.innerText = `${prefix}${toRp(target)}`;
      return;
    }
    el._rolledVal = target;
    if (el._rollRaf) cancelAnimationFrame(el._rollRaf);
    const duration = 520;
    const startTime = performance.now();
    const step = now => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = prev + ((target - prev) * eased);
      el.innerText = `${prefix}${toRp(progress < 1 ? Math.round(current) : target)}`;
      if (progress < 1) {
        el._rollRaf = requestAnimationFrame(step);
      } else {
        el._rollRaf = null;
      }
    };
    el._rollRaf = requestAnimationFrame(step);
  }

  function applyStaggerChildren(container, selector = ':scope > *', stepMs = 40, baseDelayMs = 0) {
    if (!container) return;
    const items = container.querySelectorAll(selector);
    items.forEach((item, idx) => {
      if (idx > 14) return;
      item.classList.remove('stagger-cascade');
      void item.offsetWidth;
      item.style.animationDelay = `${baseDelayMs + (idx * stepMs)}ms`;
      item.classList.add('stagger-cascade');
    });
  }

  function toExactIDR(num) {
    if (isNaN(num)) num = 0;
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);
  }

  function getTimezoneLabel() {
    const offsetMin = -new Date().getTimezoneOffset();
    if (offsetMin === 420) return 'WIB';
    if (offsetMin === 480) return 'WITA';
    if (offsetMin === 540) return 'WIT';
    const hours = Math.floor(Math.abs(offsetMin) / 60);
    const mins = Math.abs(offsetMin) % 60;
    const sign = offsetMin >= 0 ? '+' : '-';
    return `UTC${sign}${hours}${mins ? ':' + mins.toString().padStart(2, '0') : ''}`;
  }

  function showToast(message, type = 'info') {
    const toast = document.getElementById('fintrack-toast');
    const textEl = document.getElementById('fintrack-toast-text');
    const iconEl = document.getElementById('fintrack-toast-icon');
    if (!toast || !textEl) return;

    textEl.innerText = message;
    if (iconEl) {
      iconEl.className = 'w-2 h-2 rounded-full shrink-0 ' + (
        type === 'error' ? 'bg-red-400' :
        type === 'warning' ? 'bg-amber-400' : 'bg-emerald-400'
      );
    }

    toast.classList.remove('opacity-0', '-translate-y-4');
    toast.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
      toast.classList.remove('opacity-100', 'translate-y-0');
      toast.classList.add('opacity-0', '-translate-y-4');
    }, 3000);
  }

  function showLoading(show) {
    const el = document.getElementById('loading-overlay');
    if (!el) return;
    clearTimeout(window._loadingHideTimer);
    if (show) {
      el.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
      void el.offsetWidth;
      el.classList.add('opacity-100');
    } else {
      el.classList.remove('opacity-100');
      el.classList.add('opacity-0', 'pointer-events-none');
      window._loadingHideTimer = setTimeout(() => el.classList.add('hidden'), 300);
    }
  }

  window.setBtnState = function (id, isProcessing) {
    const btn = document.getElementById(id);
    if (!btn) return;
    if (isProcessing) {
      if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
      const label = currentLang === 'id' ? 'Menyimpan...' : 'Saving...';
      btn.innerHTML = `<span class="inline-flex items-center justify-center gap-2"><svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path></svg><span>${label}</span></span>`;
      btn.disabled = true;
      btn.classList.add('opacity-70', 'cursor-not-allowed', 'pointer-events-none');
    } else {
      if (btn.dataset.origHtml) {
        btn.innerHTML = btn.dataset.origHtml;
        delete btn.dataset.origHtml;
      }
      btn.disabled = false;
      btn.classList.remove('opacity-70', 'opacity-50', 'cursor-not-allowed', 'pointer-events-none');
    }
  };

  function formatRupiahInput(inputElement) {
    if (!inputElement) return;
    let numericValue = inputElement.value.replace(/[^0-9]/g, '');
    inputElement.value = numericValue ? new Intl.NumberFormat('id-ID').format(numericValue) : '';
    if (inputElement.id === 'form-trx-amount') validateTrxForm();
  }

  window.formatDecimalInput = function (el) {
    if (!el) return;
    let val = el.value.replace(/[^0-9.]/g, '');
    if ((val.match(/\./g) || []).length > 1) {
      val = val.substring(0, val.lastIndexOf('.'));
    }
    el.value = val;
  };

  function quickAddAmount(val) {
    const el = document.getElementById('form-trx-amount');
    if (!el) return;
    const current = extractNumber(el.value);
    el.value = new Intl.NumberFormat('id-ID').format(current + val);
    validateTrxForm();
  }

  function validateTrxForm() {
    const amountInput = document.getElementById('form-trx-amount');
    const btn = document.getElementById('form-trx-submit-btn');
    if (!amountInput || !btn) return;
    if (extractNumber(amountInput.value) > 0) {
      btn.disabled = false;
      btn.classList.remove('bg-stone-300', 'dark:bg-stone-800', 'text-stone-400', 'dark:text-stone-500', 'cursor-not-allowed', 'shadow-none');
      btn.classList.add('bg-[#0F5132]', 'hover:bg-[#0B3F27]', 'dark:bg-emerald-500', 'dark:hover:bg-emerald-400', 'text-white', 'dark:text-[#070908]', 'shadow-lg', 'shadow-emerald-950/20');
    } else {
      btn.disabled = true;
      btn.classList.add('bg-stone-300', 'dark:bg-stone-800', 'text-stone-400', 'dark:text-stone-500', 'cursor-not-allowed', 'shadow-none');
      btn.classList.remove('bg-[#0F5132]', 'hover:bg-[#0B3F27]', 'dark:bg-emerald-500', 'dark:hover:bg-emerald-400', 'text-white', 'dark:text-[#070908]', 'shadow-lg', 'shadow-emerald-950/20');
    }
  }

  /* --------------------------------------------------------------------------
   * 5. THEME, LANGUAGE, CURRENCY & PRIVACY
   * -------------------------------------------------------------------------- */
  function applyDeviceOrDesktopTheme() {
    const isDesktop = window.matchMedia && window.matchMedia('(min-width: 1024px)').matches;
    const saved = isDesktop ? localStorage.getItem(THEME_KEY) : null;
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = saved ? saved === 'dark' : prefersDark;
    document.documentElement.classList.toggle('dark', isDark);
    updateThemeIcon(isDark);
  }

  function initTheme() {
    applyDeviceOrDesktopTheme();
    if (window.matchMedia) {
      const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
      const desktopMq = window.matchMedia('(min-width: 1024px)');
      const onChange = () => {
        applyDeviceOrDesktopTheme();
        if (activePage === 'portfolio') renderPortfolioScreen(true);
        if (activePage === 'history') renderHistoryScreen(true);
      };
      if (darkMq.addEventListener) darkMq.addEventListener('change', onChange);
      if (desktopMq.addEventListener) desktopMq.addEventListener('change', onChange);
    }
  }

  function toggleTheme() {
    const isDesktop = window.matchMedia && window.matchMedia('(min-width: 1024px)').matches;
    if (!isDesktop) return;
    const isDark = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    updateThemeIcon(isDark);
    if (activePage === 'portfolio') renderPortfolioScreen(true);
    if (activePage === 'history') renderHistoryScreen(true);
  }

  function updateThemeIcon(isDark) {
    const icon = document.getElementById('theme-icon');
    if (!icon) return;
    icon.innerHTML = isDark
      ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path>'
      : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path>';
  }

  function setCurrency(code) {
    if (!CURRENCY_CONFIG[code]) return;
    currentCurrency = code;
    localStorage.setItem(CURRENCY_KEY, code);
    const sel = document.getElementById('header-currency-select');
    if (sel) sel.value = code;
    renderAllHTMLData();
    showToast(`${currentLang === 'id' ? 'Mata uang' : 'Currency'}: ${code}`, 'success');
  }

  window.toggleLanguage = function () {
    currentLang = currentLang === 'en' ? 'id' : 'en';
    localStorage.setItem(LANG_KEY, currentLang);
    applyLanguage();
    updateLanguageSwitchUI();
    if (sessionEmail) {
      renderAllHTMLData();
      const modExport = document.getElementById('modal-export-pdf');
      if (modExport && !modExport.classList.contains('hidden')) renderExportModal();
      const modDebtHist = document.getElementById('modal-debt-history');
      if (modDebtHist && !modDebtHist.classList.contains('hidden')) renderDebtHistory();
    }
  };

  window.updateLanguageSwitchUI = function () {
    const btnId = document.getElementById('lang-btn-id');
    const btnEn = document.getElementById('lang-btn-en');
    if (!btnId || !btnEn) return;
    if (currentLang === 'en') {
      btnEn.className = 'px-2 py-1 rounded-full bg-[#0F5132] dark:bg-emerald-500 text-white dark:text-[#070908] shadow-sm transition-all duration-200 leading-none';
      btnId.className = 'px-2 py-1 rounded-full text-stone-400 dark:text-stone-500 transition-all duration-200 leading-none';
    } else {
      btnId.className = 'px-2 py-1 rounded-full bg-[#0F5132] dark:bg-emerald-500 text-white dark:text-[#070908] shadow-sm transition-all duration-200 leading-none';
      btnEn.className = 'px-2 py-1 rounded-full text-stone-400 dark:text-stone-500 transition-all duration-200 leading-none';
    }
  };

  window.applyLanguage = function () {
    const dict = i18n[currentLang] || i18n.id;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.placeholder = dict[key];
        else if (el.tagName === 'OPTION') el.innerText = dict[key];
        else if (el.innerHTML.includes('<b>')) el.innerHTML = dict[key];
        else el.innerText = dict[key];
      }
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      const key = el.getAttribute('data-i18n-ph');
      if (dict[key]) el.setAttribute('placeholder', dict[key]);
    });
    document.querySelectorAll('.lang-custom').forEach(el => {
      const textToSet = currentLang === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-id');
      if (textToSet) {
        if (el.tagName === 'INPUT' && el.hasAttribute('placeholder')) el.placeholder = textToSet;
        else el.innerText = textToSet;
      }
    });
  };

  window.togglePrivacy = function () {
    isPrivate = !isPrivate;
    localStorage.setItem(PRIVACY_KEY, String(isPrivate));
    applyPrivacyMasks();
    const icon = document.getElementById('privacy-icon');
    if (icon) {
      icon.innerHTML = isPrivate
        ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path>'
        : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>';
    }
  };

  window.applyPrivacyMasks = function () {
    document.querySelectorAll('.privacy-mask').forEach(el => {
      const val = extractNumber(el.getAttribute('data-value') || 0);
      if (isPrivate) {
        el.innerText = '••••••••';
      } else {
        const showPlus = el.getAttribute('data-show-plus') === 'true' && val >= 0;
        el.innerText = `${showPlus ? '+' : ''}${toRp(val)}`;
      }
    });
    if (window.lastAssetData && document.getElementById('modal-asset-detail') && !document.getElementById('modal-asset-detail').classList.contains('hidden')) {
      window.updateAssetDetailCurrencyView();
    }
  };

  /* --------------------------------------------------------------------------
   * 6. ASSET & LOGO RESOLVERS (ZERO-404 FALLBACKS)
   * -------------------------------------------------------------------------- */
  function getAccountLogo(accountName) {
    if (!accountName) return null;
    const name = accountName.toLowerCase();
    if (name.startsWith('valas_')) return null;
    if (name.includes('bni')) return 'Logo_Bank/BNI_Logo.png';
    if (name.includes('bri')) return 'Logo_Bank/BRI_Logo.png';
    if (name.includes('mandiri')) return 'Logo_Bank/MANDIRI_Logo.png';
    if (name.includes('shopee') || name.includes('spay')) return 'Logo_Bank/ShopeePay_Logo.png';
    if (name.includes('gopay')) return 'Logo_Bank/Gopay_Logo.png';
    if (name.includes('ovo')) return 'Logo_Bank/OVO_Logo.png';
    if (name.includes('dana')) return 'Logo_Bank/Dana_Logo.png';
    if (name.includes('link')) return 'Logo_Bank/Linkaja_Logo.png';
    if (name.includes('tunai') || name.includes('cash') || name.includes('dompet')) return 'Logo_Bank/Cash_Logo.png';
    return null;
  }

  function renderAccountBadgeHtml(accountName, sizeClass = 'w-10 h-10') {
    const logoSrc = getAccountLogo(accountName);
    const initial = escapeHtml((accountName || 'AK').substring(0, 2).toUpperCase());
    if (logoSrc) {
      return `<img src="${logoSrc}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" class="${sizeClass} object-contain rounded-full bg-white dark:bg-[#161D19] border border-stone-200/70 dark:border-stone-800 p-1 shrink-0"><div style="display:none" class="${sizeClass} rounded-full bg-[#EDF5F0] dark:bg-emerald-500/15 items-center justify-center text-[#0F5132] dark:text-emerald-300 font-extrabold text-xs shrink-0">${initial}</div>`;
    }
    return `<div class="${sizeClass} rounded-full bg-[#EDF5F0] dark:bg-emerald-500/15 flex items-center justify-center text-[#0F5132] dark:text-emerald-300 font-extrabold text-xs shrink-0">${initial}</div>`;
  }

  function getCategoryIcon(cat) {
    const map = {
      'Makanan': '🍽️', 'Hiburan': '🎬', 'Tagihan': '🧾',
      'Tabungan & Investasi': '📈', 'Kewajiban & Sosial': '🤝',
      'Transportasi': '🚗', 'Gaji & Pemasukan': '💼',
      'Hasil Usaha': '🏪', 'Pemberian': '🎁', 'Biaya Admin': '🏦', 'Dividen': '💰'
    };
    return map[cat] || '🏷️';
  }

  function getAssetLogoHtml(simbol) {
    if (!simbol) return '';
    let s = simbol.toUpperCase().trim();
    let cryptoBase = s.replace('USD', '').replace('IDR', '').toLowerCase().replace(/[^a-z0-9]/g, '');
    let fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(s.substring(0, 2))}&background=0F5132&color=fff&rounded=true&bold=true`;
    let imgUrl = cryptoBase ? `https://assets.coincap.io/assets/icons/${cryptoBase}@2x.png` : fallbackUrl;
    if (s.length === 4 && !s.includes('USD') && !s.includes('IDR')) {
      imgUrl = fallbackUrl;
    }
    return `<img src="${imgUrl}" onerror="this.onerror=null; this.src='${fallbackUrl}';" class="w-10 h-10 object-contain rounded-full bg-white dark:bg-[#161D19] border border-stone-200/70 dark:border-stone-800 p-1 shrink-0">`;
  }

