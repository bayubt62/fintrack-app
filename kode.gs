/**
 * ============================================================================
 * FINTRACK ENTERPRISE V3.0 - BACKEND ENGINE (CORE GS)
 * Architecture: Google Apps Script Database Logic
 * Enhanced: Dynamic SS Resolver, FIFO Multi-Lot Asset Engine, Atomic Forex
 *           Transfers, Formula Error Shield, Session & Email Validation,
 *           Gemini 2.5 Flash Receipt Scanner
 * ============================================================================
 */

const FALLBACK_SPREADSHEET_ID = ""; // Wajib diatur melalui Script Properties: SPREADSHEET_ID

const DEFAULT_SCHEMAS = {
  'M_User': ['Email', 'Nama', 'Password', 'Role', 'Family_ID', 'Invite_Code', 'Status', 'Created_At'],
  'M_Akun': ['Email', 'ID_Akun', 'Nama_Akun', 'Tipe_Akun', 'Atas_Nama', 'Nomor_Rekening', 'Saldo_Awal', 'Saldo_Realtime'],
  'T_Transaksi': ['Email', 'ID_Transaksi', 'Tanggal', 'Tipe', 'Akun', 'Kategori', 'Jumlah', 'Keterangan', 'Ref_ID'],
  'T_Transaksi_Detail': ['Email', 'ID_Transaksi', 'Nama_Item', 'Qty', 'Harga'],
  'M_Recurring': ['Email', 'ID_Recurring', 'Nama', 'Nominal', 'Frekuensi', 'Tgl_Tagihan', 'Akun'],
  'M_Debt': ['Email', 'ID_Debt', 'Tipe', 'Kontak', 'Nominal_Awal', 'Sisa', 'Status'],
  'M_Goals': ['Email', 'ID_Goal', 'Nama_Goal', 'Target', 'Terkumpul', 'Tenggat_Waktu', 'Status'],
  'M_Portofolio': ['Email', 'ID_Aset', 'Simbol', 'Jumlah', 'Harga_Beli', 'Harga_Saat_Ini', 'Jenis_Aset', 'Mata_Uang'],
  'M_Budget': ['Email', 'ID_Budget', 'Kategori', 'Batas_Bulanan'],
  'M_Kategori': ['Email', 'ID_Kategori', 'Tipe', 'Nama_Kategori']
};

// ============================================================================
// 1. DATABASE RESOLVER & SELF-HEALING SHEET HELPER
// ============================================================================

function getSS() {
  const propId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (propId) {
    return SpreadsheetApp.openById(propId);
  }
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) {}

  if (FALLBACK_SPREADSHEET_ID) {
    return SpreadsheetApp.openById(FALLBACK_SPREADSHEET_ID);
  }
  throw new Error("SPREADSHEET_ID belum dikonfigurasi pada Script Properties.");
}

function getOrCreateSheet(sheetName) {
  const ss = getSS();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    const headers = DEFAULT_SCHEMAS[sheetName] || ['Email', 'ID', 'Nama', 'Keterangan'];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#E6F4EA');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// ============================================================================
// 2. HTTP HANDLERS (doGet & doPost)
// ============================================================================

function doGet(e) {
  return response({
    status: 'success',
    message: 'Fintrack Enterprise V3.0 Backend Engine Active',
    timestamp: new Date().toISOString()
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let lockAcquired = false;
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return response({ status: 'error', message: 'Payload request kosong.' });
    }

    const res = JSON.parse(e.postData.contents);
    const action = res.action;

    if (action === 'login') {
      return response(loginUser(res.email, res.password));
    }

    if (action === 'register') {
      lock.waitLock(15000);
      lockAcquired = true;
      return response(registerUser(res));
    }

    if (action === 'forgotPassword') {
      lock.waitLock(15000);
      lockAcquired = true;
      return response(forgotPassword(res));
    }

    const email = (res.email || '').toString().trim();
    const token = (res.token || '').toString().trim();

    if (action === 'logout') {
      return response(logoutUser(email, token));
    }

    if (!email || !token || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isRegisteredEmail(email) || !validateSession(email, token)) {
      return response({ status: 'unauthorized', message: 'Sesi tidak valid atau telah berakhir. Silakan login ulang.' });
    }
    res.email = email;

    if (action === 'scanReceipt') {
      return response(processReceiptWithGemini(res.imageB64, email));
    }

    lock.waitLock(15000);
    lockAcquired = true;

    switch (action) {
      case 'getData':
        return response(getUserData(email, res.year));
      case 'addTransaction':
        return response(addTransaction(res));
      case 'updateTransaction':
        return response(updateTransaction(res));
      case 'addBatchTransactions':
        return response(addBatchTransactions(res));
      case 'deleteTransaction':
        return response(deleteTransaction(res));
      case 'changePassword':
        return response(changePassword(res));
      case 'resetMemberPassword':
        return response(resetMemberPassword(res));
      case 'regenerateInviteCode':
        return response(regenerateInviteCode(email));
      case 'toggleMemberStatus':
        return response(toggleMemberStatus(res));
      case 'addCategory':
        return response(addCategory(res));
      case 'deleteCategory':
        return response(deleteCategory(res));
      case 'restoreBackup':
        return response(restoreBackup(res));
      case 'saveBudget':
        return response(saveBudget(res));
      case 'deleteBudget':
        return response(deleteBudget(res));
      case 'transfer':
        return response(transferFunds(res));
      case 'addRecurring':
        return response(addRecurring(res));
      case 'updateRecurring':
        return response(updateRecurring(res));
      case 'deleteRecurring':
        return response(deleteRecurring(res));
      case 'addGoal':
        return response(addGoal(res));
      case 'updateGoal':
        return response(updateGoal(res));
      case 'manageGoalFunds':
        return response(manageGoalFunds(res));
      case 'addDebt':
        return response(addDebt(res));
      case 'updateDebt':
        return response(updateDebt(res));
      case 'payDebt':
        return response(payDebt(res));
      case 'buyAsset':
        return response(buyAsset(res));
      case 'sellAsset':
        return response(sellAsset(res));
      case 'addAccount':
        return response(addAccount(res));
      case 'updateAccount':
        return response(updateAccount(res));
      case 'deleteAccount':
        return response(deleteAccount(res));
      case 'addWallet':
        return response(addWallet(res));
      case 'deleteWallet':
        return response(deleteWallet(res));
      default:
        return response({ status: 'error', message: 'Fungsi tidak dikenali.' });
    }
  } catch (err) {
    return response({ status: 'error', message: "System Error: " + err.toString() });
  } finally {
    if (lockAcquired) {
      try { lock.releaseLock(); } catch (e) {}
    }
  }
}

function response(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================================
// 3. SECURITY, AUTH & GENERAL UTILITIES
// ============================================================================

const SESSION_TTL_SECONDS = 21600; // 6 jam

function generateId(prefix) {
  return prefix + "-" + Utilities.getUuid().replace(/-/g, '').substring(0, 12).toUpperCase();
}

function sanitizeSheetText(val) {
  if (val === undefined || val === null) return "";
  const str = val.toString();
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function sanitizeDateOrText(val) {
  if (val instanceof Date) return val;
  if (val === undefined || val === null || val === '') return new Date();
  return sanitizeSheetText(val);
}

function sha256Hex(input) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input);
  return digest.map(function (byte) {
    return (byte < 0 ? byte + 256 : byte).toString(16).padStart(2, '0');
  }).join('');
}

function legacyHashPassword(pass) {
  return sha256Hex(pass + "_fintrack_salt");
}

function hashPasswordV2(pass, salt) {
  let current = salt + ":" + pass;
  for (let i = 0; i < 1000; i++) {
    current = sha256Hex(current + ":" + salt);
  }
  return "v2$" + salt + "$" + current;
}

function hashPasswordV3(pass, salt) {
  let current = salt + ":" + pass;
  for (let i = 0; i < 10000; i++) {
    current = sha256Hex(current + ":" + salt);
  }
  return "v3$" + salt + "$" + current;
}

function constantTimeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function verifyPassword(password, storedPass) {
  const passStr = password.toString();
  if (storedPass.indexOf('v3$') === 0) {
    const parts = storedPass.split('$');
    if (parts.length !== 3) return { valid: false, needsUpgrade: false };
    const candidate = hashPasswordV3(passStr, parts[1]);
    return { valid: constantTimeEquals(candidate, storedPass), needsUpgrade: false };
  }
  if (storedPass.indexOf('v2$') === 0) {
    const parts = storedPass.split('$');
    if (parts.length !== 3) return { valid: false, needsUpgrade: false };
    const candidate = hashPasswordV2(passStr, parts[1]);
    return { valid: constantTimeEquals(candidate, storedPass), needsUpgrade: true };
  }
  const legacyHash = legacyHashPassword(passStr);
  if (constantTimeEquals(legacyHash, storedPass)) {
    return { valid: true, needsUpgrade: true };
  }
  return { valid: false, needsUpgrade: false };
}

function createSession(email) {
  const token = "SES-" + Utilities.getUuid();
  const exp = Date.now() + (SESSION_TTL_SECONDS * 1000);
  const props = PropertiesService.getScriptProperties();
  // Bersihkan sesi kedaluwarsa secara berkala agar kuota PropertiesService tetap hemat
  try {
    const allProps = props.getProperties();
    const now = Date.now();
    for (const k in allProps) {
      if (k.indexOf('SES_') === 0) {
        try {
          const parsed = JSON.parse(allProps[k]);
          if (!parsed.exp || parsed.exp < now) props.deleteProperty(k);
        } catch (e) {
          props.deleteProperty(k);
        }
      }
    }
  } catch (e) {}
  props.setProperty("SES_" + token, JSON.stringify({ email: email.toLowerCase(), exp: exp }));
  return token;
}

function validateSession(email, token) {
  if (!email || !token) return false;
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty("SES_" + token);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email || !parsed.exp || Date.now() > parsed.exp) {
      props.deleteProperty("SES_" + token);
      return false;
    }
    if (parsed.email !== email.toLowerCase()) return false;
    // Refresh sliding TTL
    parsed.exp = Date.now() + (SESSION_TTL_SECONDS * 1000);
    props.setProperty("SES_" + token, JSON.stringify(parsed));
    return true;
  } catch (e) {
    return false;
  }
}

function logoutUser(email, token) {
  if (token && email) {
    try {
      const props = PropertiesService.getScriptProperties();
      const raw = props.getProperty("SES_" + token);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.email === email.toString().trim().toLowerCase()) {
          props.deleteProperty("SES_" + token);
        }
      }
    } catch (e) {}
  }
  return { status: 'success', message: 'Berhasil logout.' };
}

function changePassword(payload) {
  const oldPass = (payload.oldPassword || '').toString();
  const newPass = (payload.newPassword || '').toString();
  if (!oldPass || newPass.length < 6) {
    return { status: 'error', message: 'Password baru minimal 6 karakter.' };
  }
  const sheet = getSS().getSheetByName('M_User');
  if (!sheet) return { status: 'error', message: 'Tabel M_User tidak ditemukan.' };
  const data = sheet.getDataRange().getValues();
  const targetEmail = payload.email.toLowerCase();

  for (let i = 1; i < data.length; i++) {
    const sheetEmail = (data[i][0] || '').toString().trim().toLowerCase();
    if (sheetEmail === targetEmail) {
      const check = verifyPassword(oldPass, (data[i][2] || '').toString());
      if (!check.valid) {
        return { status: 'error', message: 'Password lama tidak sesuai.' };
      }
      const newSalt = Utilities.getUuid().replace(/-/g, '').substring(0, 16);
      sheet.getRange(i + 1, 3).setValue(hashPasswordV3(newPass, newSalt));
      return { status: 'success', message: 'Password berhasil diperbarui.' };
    }
  }
  return { status: 'error', message: 'Akun tidak ditemukan.' };
}

function ensureUserSchemaHeaders(sheet) {
  const expected = DEFAULT_SCHEMAS['M_User'];
  const lastCol = Math.max(1, sheet.getLastColumn());
  const current = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  if (current.length < expected.length) {
    for (let c = current.length; c < expected.length; c++) {
      sheet.getRange(1, c + 1).setValue(expected[c]).setFontWeight('bold').setBackground('#E6F4EA');
    }
  }
}

function generateInviteCode() {
  return "FIN-" + Utilities.getUuid().replace(/-/g, '').substring(0, 5).toUpperCase();
}

function isRegisteredEmail(email) {
  const sheet = getSS().getSheetByName('M_User');
  if (!sheet) return false;
  const data = sheet.getDataRange().getValues();
  const target = email.toLowerCase();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] && data[i][0].toString().trim().toLowerCase() === target) {
      return (data[i][6] || 'ACTIVE').toString().trim().toUpperCase() !== 'DISABLED';
    }
  }
  return false;
}

function registerUser(payload) {
  const nama = (payload.nama || '').toString().trim();
  const email = (payload.email || '').toString().trim();
  const password = (payload.password || '').toString();
  const accountType = (payload.accountType || 'MEMBER').toString().trim().toUpperCase();
  const pinInput = (payload.pin || '').toString().trim();
  const inviteInput = (payload.inviteCode || '').toString().trim().toUpperCase();

  if (!nama || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: 'error', message: 'Nama dan format email yang valid wajib diisi.' };
  }
  if (password.length < 6) {
    return { status: 'error', message: 'Password minimal 6 karakter.' };
  }
  if (accountType !== 'ADMIN' && accountType !== 'MEMBER') {
    return { status: 'error', message: 'Tipe akun tidak valid.' };
  }

  const inputEmailLower = email.toLowerCase();
  const cache = CacheService.getScriptCache();
  const regFailKey = "REG_FAIL_" + sha256Hex(inputEmailLower);
  let failState = { count: 0, lockedUntil: 0 };
  try {
    const rawFail = cache.get(regFailKey);
    if (rawFail) failState = JSON.parse(rawFail);
  } catch (e) {}
  const nowMs = Date.now();
  if (failState.lockedUntil && nowMs < failState.lockedUntil) {
    const waitSec = Math.ceil((failState.lockedUntil - nowMs) / 1000);
    return { status: 'error', message: 'Terlalu banyak percobaan gagal. Coba lagi dalam ' + waitSec + ' detik.' };
  }

  const recordRegFail = function () {
    const nextCount = (failState.count || 0) + 1;
    const cooldownSec = nextCount >= 5 ? Math.min(300, 30 * Math.pow(2, nextCount - 5)) : 0;
    cache.put(regFailKey, JSON.stringify({ count: nextCount, lockedUntil: nowMs + (cooldownSec * 1000) }), 900);
  };

  const sheet = getOrCreateSheet('M_User');
  ensureUserSchemaHeaders(sheet);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] && data[i][0].toString().trim().toLowerCase() === inputEmailLower) {
      return { status: 'error', message: 'Email sudah terdaftar. Silakan login.' };
    }
  }

  let familyId = '';
  let inviteCode = '';

  if (accountType === 'ADMIN') {
    const secretPin = (PropertiesService.getScriptProperties().getProperty('ADMIN_REGISTER_PIN') || '').toString().trim();
    if (!secretPin) {
      return { status: 'error', message: 'ADMIN_REGISTER_PIN belum dikonfigurasi pada Script Properties.' };
    }
    if (!pinInput || !constantTimeEquals(pinInput, secretPin)) {
      recordRegFail();
      return { status: 'error', message: 'PIN Pendaftaran Admin tidak valid.' };
    }
    familyId = generateId("FAM");
    inviteCode = generateInviteCode();
  } else {
    if (!inviteInput) {
      return { status: 'error', message: 'Kode undangan keluarga wajib diisi.' };
    }
    for (let i = 1; i < data.length; i++) {
      const rowRole = (data[i][3] || '').toString().trim().toUpperCase();
      const rowFam = (data[i][4] || '').toString().trim();
      const rowInv = (data[i][5] || '').toString().trim().toUpperCase();
      const rowStatus = (data[i][6] || 'ACTIVE').toString().trim().toUpperCase();
      if (rowRole === 'ADMIN' && rowStatus !== 'DISABLED' && rowInv && rowInv === inviteInput) {
        familyId = rowFam;
        break;
      }
    }
    if (!familyId) {
      recordRegFail();
      return { status: 'error', message: 'Kode undangan keluarga tidak ditemukan atau tidak aktif.' };
    }
  }

  cache.remove(regFailKey);
  const newSalt = Utilities.getUuid().replace(/-/g, '').substring(0, 16);
  const hashedPass = hashPasswordV3(password, newSalt);

  sheet.appendRow([
    email,
    sanitizeSheetText(nama),
    hashedPass,
    accountType,
    familyId,
    inviteCode,
    'ACTIVE',
    new Date()
  ]);

  const initWalletName = (payload.initialWalletName || '').toString().trim();
  const initWalletBal = Math.max(0, Math.round(Number(payload.initialWalletBalance) || 0));
  if (initWalletName) {
    addAccount({
      email: email,
      nama: initWalletName,
      tipe: 'Tunai',
      atasNama: nama,
      saldo: initWalletBal
    });
  }

  const sessionToken = createSession(email);
  return {
    status: 'success',
    name: nama,
    email: email,
    token: sessionToken,
    role: accountType,
    familyId: familyId,
    inviteCode: inviteCode
  };
}

function regenerateInviteCode(email) {
  const sheet = getSS().getSheetByName('M_User');
  if (!sheet) return { status: 'error', message: 'Tabel M_User tidak ditemukan.' };
  ensureUserSchemaHeaders(sheet);
  const data = sheet.getDataRange().getValues();
  const target = email.toLowerCase();

  for (let i = 1; i < data.length; i++) {
    const rowEmail = (data[i][0] || '').toString().trim().toLowerCase();
    const rowRole = (data[i][3] || '').toString().trim().toUpperCase();
    if (rowEmail === target && rowRole === 'ADMIN') {
      const newCode = generateInviteCode();
      sheet.getRange(i + 1, 6).setValue(newCode);
      return { status: 'success', inviteCode: newCode };
    }
  }
  return { status: 'error', message: 'Hanya Kepala Keluarga (Admin) yang dapat membuat kode baru.' };
}

function toggleMemberStatus(payload) {
  const adminEmail = payload.email.toLowerCase();
  const memberEmail = (payload.memberEmail || '').toString().trim().toLowerCase();
  if (!memberEmail || memberEmail === adminEmail) {
    return { status: 'error', message: 'Target anggota tidak valid.' };
  }
  const sheet = getSS().getSheetByName('M_User');
  if (!sheet) return { status: 'error', message: 'Tabel M_User tidak ditemukan.' };
  ensureUserSchemaHeaders(sheet);
  const data = sheet.getDataRange().getValues();

  let adminFam = '';
  for (let i = 1; i < data.length; i++) {
    if ((data[i][0] || '').toString().trim().toLowerCase() === adminEmail &&
        (data[i][3] || '').toString().trim().toUpperCase() === 'ADMIN') {
      adminFam = (data[i][4] || '').toString().trim();
      break;
    }
  }
  if (!adminFam) return { status: 'error', message: 'Akses ditolak.' };

  for (let i = 1; i < data.length; i++) {
    if ((data[i][0] || '').toString().trim().toLowerCase() === memberEmail &&
        (data[i][4] || '').toString().trim() === adminFam &&
        (data[i][3] || '').toString().trim().toUpperCase() !== 'ADMIN') {
      const curStatus = (data[i][6] || 'ACTIVE').toString().trim().toUpperCase();
      const nextStatus = curStatus === 'DISABLED' ? 'ACTIVE' : 'DISABLED';
      sheet.getRange(i + 1, 7).setValue(nextStatus);
      return { status: 'success', newStatus: nextStatus };
    }
  }
  return { status: 'error', message: 'Anggota tidak ditemukan.' };
}

function resetMemberPassword(payload) {
  const adminEmail = payload.email.toLowerCase();
  const memberEmail = (payload.memberEmail || '').toString().trim().toLowerCase();
  if (!memberEmail || memberEmail === adminEmail) {
    return { status: 'error', message: 'Target anggota tidak valid.' };
  }
  const sheet = getSS().getSheetByName('M_User');
  if (!sheet) return { status: 'error', message: 'Tabel M_User tidak ditemukan.' };
  ensureUserSchemaHeaders(sheet);
  const data = sheet.getDataRange().getValues();

  let adminFam = '';
  for (let i = 1; i < data.length; i++) {
    if ((data[i][0] || '').toString().trim().toLowerCase() === adminEmail &&
        (data[i][3] || '').toString().trim().toUpperCase() === 'ADMIN') {
      adminFam = (data[i][4] || '').toString().trim();
      break;
    }
  }
  if (!adminFam) return { status: 'error', message: 'Akses ditolak.' };

  for (let i = 1; i < data.length; i++) {
    if ((data[i][0] || '').toString().trim().toLowerCase() === memberEmail &&
        (data[i][4] || '').toString().trim() === adminFam &&
        (data[i][3] || '').toString().trim().toUpperCase() !== 'ADMIN') {
      const tempPass = 'FT-' + Utilities.getUuid().replace(/-/g, '').substring(0, 6).toUpperCase();
      const newSalt = Utilities.getUuid().replace(/-/g, '').substring(0, 16);
      sheet.getRange(i + 1, 3).setValue(hashPasswordV3(tempPass, newSalt));
      try {
        MailApp.sendEmail({
          to: data[i][0].toString().trim(),
          subject: 'Fintrack - Reset Password Sementara',
          body: 'Halo ' + (data[i][1] || '') + ',\n\nPassword sementara Anda adalah: ' + tempPass + '\nSilakan login dan segera ubah password di menu Pengaturan.'
        });
      } catch (e) {}
      return { status: 'success', tempPassword: tempPass };
    }
  }
  return { status: 'error', message: 'Anggota tidak ditemukan.' };
}

function forgotPassword(payload) {
  const inputEmail = (payload.email || '').toString().trim().toLowerCase();
  if (!inputEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inputEmail)) {
    return { status: 'error', message: 'Format email tidak valid.' };
  }

  const cache = CacheService.getScriptCache();
  const fpKey = 'FP_RATE_' + sha256Hex(inputEmail);
  const count = Number(cache.get(fpKey) || 0);
  if (count >= 3) {
    return { status: 'error', message: 'Terlalu banyak permintaan reset password. Coba lagi dalam 15 menit.' };
  }
  cache.put(fpKey, String(count + 1), 900);

  const sheet = getSS().getSheetByName('M_User');
  if (sheet) {
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      const sheetEmail = (data[i][0] || '').toString().trim().toLowerCase();
      if (sheetEmail === inputEmail) {
        const rowStatus = (data[i][6] || 'ACTIVE').toString().trim().toUpperCase();
        if (rowStatus === 'DISABLED') {
          return { status: 'error', message: 'Akun Anda dinonaktifkan oleh Kepala Keluarga.' };
        }
        const tempPass = 'FT-' + Utilities.getUuid().replace(/-/g, '').substring(0, 8).toUpperCase();
        const newSalt = Utilities.getUuid().replace(/-/g, '').substring(0, 16);
        sheet.getRange(i + 1, 3).setValue(hashPasswordV3(tempPass, newSalt));
        try {
          MailApp.sendEmail({
            to: data[i][0].toString().trim(),
            subject: 'Fintrack - Reset Password Akun',
            body: 'Halo ' + (data[i][1] || 'Pengguna') + ',\n\nPassword sementara baru Anda adalah: ' + tempPass + '\n\nSilakan login menggunakan password ini dan segera ubah melalui menu Pengaturan.'
          });
        } catch (e) {
          return { status: 'error', message: 'Gagal mengirim email reset password. Periksa izin MailApp.' };
        }
        break;
      }
    }
  }
  return { status: 'success', message: 'Jika email terdaftar, password sementara telah dikirim ke inbox Anda.' };
}

function loginUser(email, password) {
  const sheet = getSS().getSheetByName('M_User');
  if (!sheet) return { status: 'error', message: 'Tabel M_User tidak ditemukan.' };
  ensureUserSchemaHeaders(sheet);
  if (!email || !password) return { status: 'error', message: 'Email dan password wajib diisi.' };

  const inputEmail = email.toString().trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const failKey = "LOGIN_FAIL_" + sha256Hex(inputEmail);
  let failState = { count: 0, lockedUntil: 0 };
  try {
    const rawFail = cache.get(failKey);
    if (rawFail) failState = JSON.parse(rawFail);
  } catch (e) {}

  const nowMs = Date.now();
  if (failState.lockedUntil && nowMs < failState.lockedUntil) {
    const waitSec = Math.ceil((failState.lockedUntil - nowMs) / 1000);
    return { status: 'error', message: 'Terlalu banyak percobaan login gagal. Coba lagi dalam ' + waitSec + ' detik.' };
  }

  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    const sheetEmail = (data[i][0] || '').toString().trim().toLowerCase();
    const sheetPass = (data[i][2] || '').toString();
    if (sheetEmail === inputEmail) {
      const rowStatus = (data[i][6] || 'ACTIVE').toString().trim().toUpperCase();
      if (rowStatus === 'DISABLED') {
        return { status: 'error', message: 'Akun Anda dinonaktifkan oleh Kepala Keluarga.' };
      }
      const check = verifyPassword(password, sheetPass);
      if (check.valid) {
        cache.remove(failKey);
        const canonicalEmail = data[i][0].toString().trim();
        if (check.needsUpgrade) {
          const newSalt = Utilities.getUuid().replace(/-/g, '').substring(0, 16);
          sheet.getRange(i + 1, 3).setValue(hashPasswordV3(password.toString(), newSalt));
        }
        let role = (data[i][3] || '').toString().trim().toUpperCase();
        let familyId = (data[i][4] || '').toString().trim();
        let inviteCode = (data[i][5] || '').toString().trim();
        // Auto-upgrade akun legacy pertama menjadi ADMIN jika kolom Role/Family_ID belum terisi
        if (!role) {
          role = 'ADMIN';
          if (!familyId) familyId = generateId("FAM");
          if (!inviteCode) inviteCode = generateInviteCode();
          sheet.getRange(i + 1, 4).setValue(role);
          sheet.getRange(i + 1, 5).setValue(familyId);
          sheet.getRange(i + 1, 6).setValue(inviteCode);
          sheet.getRange(i + 1, 7).setValue('ACTIVE');
        }
        const sessionToken = createSession(canonicalEmail);
        return {
          status: 'success',
          name: data[i][1],
          email: canonicalEmail,
          token: sessionToken,
          role: role,
          familyId: familyId,
          inviteCode: role === 'ADMIN' ? inviteCode : ''
        };
      }
    }
  }
  const nextCount = (failState.count || 0) + 1;
  let cooldownSec = 0;
  if (nextCount >= 5) {
    cooldownSec = Math.min(300, 30 * Math.pow(2, nextCount - 5));
  }
  cache.put(failKey, JSON.stringify({ count: nextCount, lockedUntil: nowMs + (cooldownSec * 1000) }), 900);
  return { status: 'error', message: 'Email atau Password salah.' };
}

function getColumnIndex(headers, ...candidates) {
  for (let c = 0; c < candidates.length; c++) {
    const target = candidates[c].toLowerCase().replace(/[_ ]/g, '');
    const idx = headers.findIndex(function (h) {
      return h.toString().toLowerCase().replace(/[_ ]/g, '') === target;
    });
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseValidNumber(val) {
  if (val === undefined || val === null || val === '') return NaN;
  if (typeof val === 'number') return isFinite(val) ? val : NaN;
  let str = val.toString().trim();
  if (str.startsWith('#') || str.toLowerCase().includes('loading') || str.toLowerCase().includes('error')) {
    return NaN;
  }
  if (str.indexOf(',') > -1 && str.indexOf('.') > -1) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (str.indexOf(',') > -1) {
    const parts = str.split(',');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      str = str.replace(/,/g, '');
    } else {
      str = str.replace(',', '.');
    }
  }
  const num = Number(str);
  return isFinite(num) ? num : NaN;
}

// ============================================================================
// 4. FOREX & PORTFOLIO HELPERS
// ============================================================================

function getValasRate(email, currencyCode) {
  const curr = (currencyCode || 'IDR').toString().trim().toUpperCase();
  if (curr === 'IDR') return 1;

  const sheetPorto = getSS().getSheetByName('M_Portofolio');
  if (sheetPorto) {
    const dataPorto = sheetPorto.getDataRange().getValues();
    for (let i = 1; i < dataPorto.length; i++) {
      const rowEmail = (dataPorto[i][0] || '').toString().trim().toLowerCase();
      const rowSimbol = (dataPorto[i][2] || '').toString().trim().toUpperCase();
      const rowJenis = (dataPorto[i][6] || '').toString().trim();
      if (rowEmail === email.toLowerCase() && rowSimbol === curr && rowJenis === 'Valuta Asing') {
        const liveVal = parseValidNumber(dataPorto[i][5]);
        const buyVal = parseValidNumber(dataPorto[i][4]);
        if (!isNaN(liveVal) && liveVal > 0) return liveVal;
        if (!isNaN(buyVal) && buyVal > 0) return buyVal;
      }
    }
  }

  // Fallback live exchange rate API jika aset valas belum tercatat di M_Portofolio
  try {
    const res = UrlFetchApp.fetch("https://open.er-api.com/v6/latest/" + encodeURIComponent(curr), {
      muteHttpExceptions: true
    });
    const json = JSON.parse(res.getContentText());
    if (json && json.rates && json.rates.IDR) {
      return Number(json.rates.IDR);
    }
  } catch (e) {
    Logger.log("Fallback Forex API gagal: " + e.toString());
  }

  return curr === 'USD' ? 16250 : 1;
}

function updateValasUnits(email, valasSimbol, deltaUnits) {
  const sym = valasSimbol.toString().trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (!/^[A-Z]{3,5}$/.test(sym)) {
    throw new Error('Kode mata uang valas tidak valid.');
  }
  const sheetPorto = getOrCreateSheet('M_Portofolio');
  const dataPorto = sheetPorto.getDataRange().getValues();
  const targetEmail = email.toLowerCase();

  const matchingRows = [];
  for (let i = 1; i < dataPorto.length; i++) {
    const rowEmail = (dataPorto[i][0] || '').toString().trim().toLowerCase();
    const rowSimbol = (dataPorto[i][2] || '').toString().trim().toUpperCase();
    const rowJenis = (dataPorto[i][6] || '').toString().trim();
    if (rowEmail === targetEmail && rowSimbol === sym && rowJenis === 'Valuta Asing') {
      matchingRows.push({
        rowIndex: i + 1,
        units: Number(dataPorto[i][3]) || 0
      });
    }
  }

  if (deltaUnits >= 0) {
    if (matchingRows.length > 0) {
      const first = matchingRows[0];
      sheetPorto.getRange(first.rowIndex, 4).setValue(first.units + deltaUnits);
    } else {
      const rate = getValasRate(email, sym);
      const formula = '=IFERROR(GOOGLEFINANCE("CURRENCY:' + sym + 'IDR"), ' + rate + ')';
      sheetPorto.appendRow([
        email,
        generateId("AST"),
        sym,
        deltaUnits,
        rate,
        formula,
        'Valuta Asing',
        'IDR'
      ]);
    }
    return true;
  }

  // Pemotongan FIFO jika deltaUnits < 0
  let remainingToDeduct = Math.abs(deltaUnits);
  const rowsToDelete = [];
  for (let j = 0; j < matchingRows.length && remainingToDeduct > 0; j++) {
    const lot = matchingRows[j];
    if (lot.units <= remainingToDeduct + 0.0000001) {
      remainingToDeduct = Math.max(0, remainingToDeduct - lot.units);
      rowsToDelete.push(lot.rowIndex);
    } else {
      sheetPorto.getRange(lot.rowIndex, 4).setValue(lot.units - remainingToDeduct);
      remainingToDeduct = 0;
    }
  }
  if (remainingToDeduct > 0.000001) {
    throw new Error('Saldo valuta asing ' + sym + ' tidak mencukupi.');
  }
  rowsToDelete.sort(function (a, b) { return b - a; }).forEach(function (rowIdx) {
    sheetPorto.deleteRow(rowIdx);
  });
  return true;
}

// ============================================================================
// 5. DATA FETCHING (getUserData)
// ============================================================================

function getUserData(email, yearFilter) {
  const tables = ['M_Akun', 'T_Transaksi', 'T_Transaksi_Detail', 'M_Goals', 'M_Debt', 'M_Recurring', 'M_Portofolio', 'M_Budget', 'M_Kategori'];
  const targetYear = yearFilter && yearFilter !== 'ALL' ? parseInt(yearFilter, 10) : null;
  const targetEmail = email.toLowerCase();

  let userRole = 'MEMBER';
  let familyId = '';
  let inviteCode = '';
  const ownerNameMap = {};
  const familyMembers = [];
  const allowedEmails = [targetEmail];

  const userSheet = getSS().getSheetByName('M_User');
  if (userSheet) {
    const uRows = userSheet.getDataRange().getValues();
    for (let i = 1; i < uRows.length; i++) {
      const rEmail = (uRows[i][0] || '').toString().trim().toLowerCase();
      if (!rEmail) continue;
      if (rEmail === targetEmail) {
        userRole = (uRows[i][3] || 'ADMIN').toString().trim().toUpperCase();
        familyId = (uRows[i][4] || '').toString().trim();
        inviteCode = (uRows[i][5] || '').toString().trim();
        ownerNameMap[rEmail] = (uRows[i][1] || rEmail).toString().trim();
        break;
      }
    }
    if (userRole === 'ADMIN' && familyId) {
      for (let i = 1; i < uRows.length; i++) {
        const rEmail = (uRows[i][0] || '').toString().trim().toLowerCase();
        const rFam = (uRows[i][4] || '').toString().trim();
        if (rEmail && rFam === familyId) {
          const rName = (uRows[i][1] || rEmail).toString().trim();
          const rRole = (uRows[i][3] || 'MEMBER').toString().trim().toUpperCase();
          const rStatus = (uRows[i][6] || 'ACTIVE').toString().trim().toUpperCase();
          ownerNameMap[rEmail] = rName;
          if (allowedEmails.indexOf(rEmail) === -1) allowedEmails.push(rEmail);
          familyMembers.push({ email: rEmail, name: rName, role: rRole, status: rStatus });
        }
      }
    }
  }

  const result = {
    status: 'success',
    data: {},
    availableYears: [],
    family: {
      role: userRole,
      familyId: familyId,
      inviteCode: userRole === 'ADMIN' ? inviteCode : '',
      members: userRole === 'ADMIN' ? familyMembers : []
    }
  };

  const yearsSet = {};
  tables.forEach(function (tableName) {
    const sheet = getSS().getSheetByName(tableName);
    if (!sheet) {
      result.data[tableName] = [];
      return;
    }
    const rows = sheet.getDataRange().getValues();
    if (rows.length <= 1) {
      result.data[tableName] = [];
      return;
    }
    const headers = rows.shift();
    const userRows = rows.filter(function (row) {
      const rowEmail = row[0] ? row[0].toString().trim().toLowerCase() : '';
      if (!rowEmail || allowedEmails.indexOf(rowEmail) === -1) return false;
      if (tableName === 'T_Transaksi' && row[2]) {
        const d = new Date(row[2]);
        if (!isNaN(d.getTime())) {
          const yr = d.getFullYear();
          yearsSet[yr] = true;
          if (targetYear && yr !== targetYear) return false;
        }
      }
      return true;
    });

    result.data[tableName] = userRows.map(function (row) {
      const obj = {};
      headers.forEach(function (header, i) {
        obj[header] = row[i];
      });
      const rowEmail = (row[0] || '').toString().trim().toLowerCase();
      obj['_ownerEmail'] = rowEmail;
      obj['_ownerName'] = ownerNameMap[rowEmail] || rowEmail;
      obj['_isOwn'] = (rowEmail === targetEmail);

      // Shield harga live GOOGLEFINANCE dari #N/A atau Loading... agar portofolio tidak drop ke 0
      if (tableName === 'M_Portofolio') {
        const hargaBeli = parseValidNumber(obj['Harga_Beli'] !== undefined ? obj['Harga_Beli'] : obj['Harga Beli']) || 0;
        const rawLive = obj['Harga_Saat_Ini'] !== undefined ? obj['Harga_Saat_Ini'] : obj['Harga_Realtime'];
        const parsedLive = parseValidNumber(rawLive);
        const safeLive = (!isNaN(parsedLive) && parsedLive > 0) ? parsedLive : hargaBeli;
        obj['Harga_Saat_Ini'] = safeLive;
      }

      return obj;
    });
  });

  result.availableYears = Object.keys(yearsSet).map(Number).sort(function (a, b) { return b - a; });
  return result;
}

// ============================================================================
// 6. CORE TRANSACTION & TRANSFER ENGINE
// ============================================================================

function addTransaction(payload) {
  const idTrx = generateId("TRX");
  const tglFinal = sanitizeDateOrText(payload.tanggal);
  const sheetTrx = getOrCreateSheet('T_Transaksi');
  const refId = sanitizeSheetText(payload.refId || "");
  const jumlahFinal = Math.round(Number(payload.jumlah) || 0);
  const adminFinal = Math.max(0, Math.round(Number(payload.admin) || 0));
  const tipeFinal = (payload.tipe || '').toString().trim().toUpperCase();
  const akunStr = (payload.akun || '').toString().trim();

  if (['INFLOW', 'OUTFLOW', 'NEUTRAL'].indexOf(tipeFinal) === -1) {
    return { status: 'error', message: 'Tipe transaksi tidak valid.' };
  }
  if (jumlahFinal <= 0) {
    return { status: 'error', message: 'Nominal transaksi harus lebih dari 0.' };
  }

  // 1. Validasi & Update Saldo Akun terlebih dahulu agar tidak terjadi orphan transaction
  if (!payload._skipBalanceUpdate && (tipeFinal === 'INFLOW' || tipeFinal === 'OUTFLOW')) {
    const totalDebit = (tipeFinal === 'OUTFLOW') ? (jumlahFinal + adminFinal) : adminFinal;
    if (akunStr.startsWith("VALAS_")) {
      const valasSimbol = akunStr.replace("VALAS_", "").trim().toUpperCase();
      if (!/^[A-Z]{3,5}$/.test(valasSimbol)) {
        return { status: 'error', message: 'Kode valuta asing tidak valid.' };
      }
      const valasRate = getValasRate(payload.email, valasSimbol);
      const netIDR = (tipeFinal === 'INFLOW') ? (jumlahFinal - adminFinal) : -(jumlahFinal + adminFinal);
      if (netIDR < 0) {
        const sheetPorto = getOrCreateSheet('M_Portofolio');
        const dataPorto = sheetPorto.getDataRange().getValues();
        let totalUnits = 0;
        for (let i = 1; i < dataPorto.length; i++) {
          if (
            dataPorto[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
            dataPorto[i][2].toString().trim().toUpperCase() === valasSimbol &&
            dataPorto[i][6].toString().trim() === 'Valuta Asing'
          ) {
            totalUnits += Number(dataPorto[i][3]) || 0;
          }
        }
        if ((totalUnits * valasRate) + 1 < Math.abs(netIDR)) {
          return { status: 'error', message: 'Saldo ' + valasSimbol + ' tidak mencukupi.' };
        }
      }
      updateValasUnits(payload.email, valasSimbol, netIDR / valasRate);
    } else {
      const sheetAkun = getOrCreateSheet('M_Akun');
      const dataAkun = sheetAkun.getDataRange().getValues();
      const headers = dataAkun[0];

      const idxEmail = getColumnIndex(headers, 'Email');
      const idxAkun = getColumnIndex(headers, 'Nama_Akun', 'Nama Akun');
      const idxSaldoReal = getColumnIndex(headers, 'Saldo_Realtime', 'Saldo Realtime');

      if (idxEmail === -1 || idxAkun === -1 || idxSaldoReal === -1) {
        return { status: 'error', message: 'Struktur tabel M_Akun tidak valid.' };
      }
      let accRow = -1;
      let saldoLama = 0;
      for (let i = 1; i < dataAkun.length; i++) {
        if (
          dataAkun[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
          dataAkun[i][idxAkun].toString().trim() === akunStr
        ) {
          accRow = i + 1;
          saldoLama = Number(dataAkun[i][idxSaldoReal]) || 0;
          break;
        }
      }
      if (accRow === -1) {
        return { status: 'error', message: 'Rekening tidak ditemukan.' };
      }
      const newBalance = (tipeFinal === 'INFLOW')
        ? (saldoLama + jumlahFinal - adminFinal)
        : (saldoLama - jumlahFinal - adminFinal);
      if (newBalance < 0 && totalDebit > 0) {
        return { status: 'error', message: 'Saldo rekening tidak mencukupi.' };
      }
      sheetAkun.getRange(accRow, idxSaldoReal + 1).setValue(newBalance);
    }
  }

  // 2. Simpan Transaksi Utama
  sheetTrx.appendRow([
    payload.email,
    idTrx,
    tglFinal,
    tipeFinal,
    sanitizeSheetText(akunStr),
    sanitizeSheetText(payload.kategori),
    jumlahFinal,
    sanitizeSheetText(payload.keterangan),
    refId
  ]);

  if (adminFinal > 0 && tipeFinal !== 'NEUTRAL') {
    sheetTrx.appendRow([
      payload.email,
      generateId("TRX"),
      tglFinal,
      'OUTFLOW',
      sanitizeSheetText(akunStr),
      'Biaya Admin',
      adminFinal,
      sanitizeSheetText('Admin trx ' + (payload.kategori || '')),
      refId
    ]);
  }

  // 3. Simpan Detail Item (Jika Ada)
  if (payload.itemsDetail) {
    try {
      const sheetDetail = getOrCreateSheet("T_Transaksi_Detail");
      const items = typeof payload.itemsDetail === 'string'
        ? JSON.parse(payload.itemsDetail)
        : payload.itemsDetail;
      if (Array.isArray(items)) {
        items.forEach(function (item) {
          sheetDetail.appendRow([
            payload.email,
            idTrx,
            sanitizeSheetText(item.name || "Item"),
            Number(item.qty) || 1,
            Math.round(Number(item.price) || 0)
          ]);
        });
      }
    } catch (e) {
      Logger.log("Gagal memproses detail transaksi: " + e.toString());
    }
  }

  return { status: 'success', trxId: idTrx };
}

function addBatchTransactions(payload) {
  const items = Array.isArray(payload.transactions) ? payload.transactions : [];
  if (items.length === 0) {
    return { status: 'error', message: 'Daftar transaksi batch kosong.' };
  }

  const sheetAkun = getOrCreateSheet('M_Akun');
  const dataAkun = sheetAkun.getDataRange().getValues();
  const headers = dataAkun[0];
  const idxEmail = getColumnIndex(headers, 'Email');
  const idxAkun = getColumnIndex(headers, 'Nama_Akun', 'Nama Akun');
  const idxSaldoReal = getColumnIndex(headers, 'Saldo_Realtime', 'Saldo Realtime');

  const netDeltaByAcc = {};
  const netDeltaByValas = {};

  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    const tipeFinal = (it.tipe || '').toString().trim().toUpperCase();
    const jumlahFinal = Math.round(Number(it.jumlah) || 0);
    const akunStr = (it.akun || '').toString().trim();

    if (['INFLOW', 'OUTFLOW', 'NEUTRAL'].indexOf(tipeFinal) === -1 || jumlahFinal <= 0) {
      return { status: 'error', message: 'Parameter transaksi batch tidak valid.' };
    }
    if (tipeFinal === 'NEUTRAL') continue;

    if (akunStr.startsWith('VALAS_')) {
      const sym = akunStr.replace('VALAS_', '').trim().toUpperCase();
      if (!/^[A-Z]{3,5}$/.test(sym)) {
        return { status: 'error', message: 'Kode valuta asing tidak valid.' };
      }
      netDeltaByValas[sym] = (netDeltaByValas[sym] || 0) + (tipeFinal === 'INFLOW' ? jumlahFinal : -jumlahFinal);
    } else {
      netDeltaByAcc[akunStr] = (netDeltaByAcc[akunStr] || 0) + (tipeFinal === 'INFLOW' ? jumlahFinal : -jumlahFinal);
    }
  }

  // Validasi saldo semua akun sebelum menulis apa pun & simpan target update
  const accUpdates = [];
  for (const accName in netDeltaByAcc) {
    let foundRow = -1;
    let saldoLama = 0;
    for (let i = 1; i < dataAkun.length; i++) {
      if (
        dataAkun[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
        dataAkun[i][idxAkun].toString().trim() === accName
      ) {
        foundRow = i + 1;
        saldoLama = Number(dataAkun[i][idxSaldoReal]) || 0;
        break;
      }
    }
    if (foundRow === -1) {
      return { status: 'error', message: 'Rekening ' + accName + ' tidak ditemukan.' };
    }
    if (saldoLama + netDeltaByAcc[accName] < 0) {
      return { status: 'error', message: 'Saldo rekening ' + accName + ' tidak mencukupi.' };
    }
    accUpdates.push({ row: foundRow, oldBal: saldoLama, newBal: saldoLama + netDeltaByAcc[accName] });
  }

  const valasUpdates = [];
  for (const sym in netDeltaByValas) {
    const rate = getValasRate(payload.email, sym);
    if (netDeltaByValas[sym] < 0) {
      const sheetPorto = getOrCreateSheet('M_Portofolio');
      const dataPorto = sheetPorto.getDataRange().getValues();
      let totalUnits = 0;
      for (let i = 1; i < dataPorto.length; i++) {
        if (
          dataPorto[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
          dataPorto[i][2].toString().trim().toUpperCase() === sym &&
          dataPorto[i][6].toString().trim() === 'Valuta Asing'
        ) {
          totalUnits += Number(dataPorto[i][3]) || 0;
        }
      }
      if ((totalUnits * rate) + 1 < Math.abs(netDeltaByValas[sym])) {
        return { status: 'error', message: 'Saldo ' + sym + ' tidak mencukupi.' };
      }
    }
    valasUpdates.push({ sym: sym, deltaUnits: netDeltaByValas[sym] / rate });
  }

  // Semua validasi lolos: update saldo atomik lalu tulis transaksi
  const sheetTrx = getOrCreateSheet('T_Transaksi');
  const prevTrxLastRow = sheetTrx.getLastRow();
  const sheetDetail = getSS().getSheetByName('T_Transaksi_Detail');
  const prevDetLastRow = sheetDetail ? sheetDetail.getLastRow() : 0;

  try {
    accUpdates.forEach(function (u) {
      sheetAkun.getRange(u.row, idxSaldoReal + 1).setValue(u.newBal);
    });
    valasUpdates.forEach(function (v) {
      updateValasUnits(payload.email, v.sym, v.deltaUnits);
    });

    for (let k = 0; k < items.length; k++) {
      const it = items[k];
      const res = addTransaction({
        email: payload.email,
        tipe: it.tipe,
        akun: it.akun,
        jumlah: it.jumlah,
        kategori: it.kategori,
        keterangan: it.keterangan,
        tanggal: it.tanggal,
        itemsDetail: it.itemsDetail,
        refId: it.refId,
        _skipBalanceUpdate: true
      });
      if (res.status !== 'success') {
        throw new Error(res.message || 'Gagal menyimpan item batch.');
      }
    }
    return { status: 'success' };
  } catch (err) {
    // Rollback saldo akun & baris yang sempat tertulis
    accUpdates.forEach(function (u) {
      try { sheetAkun.getRange(u.row, idxSaldoReal + 1).setValue(u.oldBal); } catch (e) {}
    });
    const curTrxLast = sheetTrx.getLastRow();
    if (curTrxLast > prevTrxLastRow) {
      sheetTrx.deleteRows(prevTrxLastRow + 1, curTrxLast - prevTrxLastRow);
    }
    if (sheetDetail) {
      const curDetLast = sheetDetail.getLastRow();
      if (curDetLast > prevDetLastRow) {
        sheetDetail.deleteRows(prevDetLastRow + 1, curDetLast - prevDetLastRow);
      }
    }
    return { status: 'error', message: err.message || 'Gagal memproses transaksi batch.' };
  }
}

function deleteTransaction(payload) {
  const idTrx = (payload.idTrx || '').toString().trim();
  if (!idTrx) {
    return { status: 'error', message: 'ID transaksi tidak valid.' };
  }

  const sheetTrx = getOrCreateSheet('T_Transaksi');
  const data = sheetTrx.getDataRange().getValues();
  const headers = data[0];
  const idxEmail = getColumnIndex(headers, 'Email');
  const idxId = getColumnIndex(headers, 'ID_Transaksi', 'ID Trx', 'ID');
  const idxTipe = getColumnIndex(headers, 'Tipe');
  const idxAkun = getColumnIndex(headers, 'Akun', 'Nama_Akun');
  const idxJumlah = getColumnIndex(headers, 'Jumlah');
  const idxRefId = getColumnIndex(headers, 'Ref_ID', 'Ref ID');

  let targetRow = -1;
  let targetRefId = '';

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][idxId].toString().trim() === idTrx
    ) {
      targetRow = i + 1;
      targetRefId = idxRefId !== -1 ? (data[i][idxRefId] || '').toString().trim() : '';
      break;
    }
  }

  if (targetRow === -1) {
    return { status: 'error', message: 'Transaksi tidak ditemukan.' };
  }

  // Jika transaksi bagian dari Transfer (Ref_ID TF-*), hapus semua sisi transfer agar saldo tetap konsisten
  const rowsToDelete = [];
  if (targetRefId && targetRefId.indexOf('TF-') === 0) {
    for (let i = 1; i < data.length; i++) {
      if (
        data[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
        (data[i][idxRefId] || '').toString().trim() === targetRefId
      ) {
        rowsToDelete.push({
          rowIndex: i + 1,
          trxId: (data[i][idxId] || '').toString().trim(),
          tipe: (data[i][idxTipe] || '').toString().trim().toUpperCase(),
          akunStr: (data[i][idxAkun] || '').toString().trim(),
          jumlah: Math.round(Number(data[i][idxJumlah]) || 0)
        });
      }
    }
  } else {
    const idx = targetRow - 1;
    rowsToDelete.push({
      rowIndex: targetRow,
      trxId: idTrx,
      tipe: (data[idx][idxTipe] || '').toString().trim().toUpperCase(),
      akunStr: (data[idx][idxAkun] || '').toString().trim(),
      jumlah: Math.round(Number(data[idx][idxJumlah]) || 0)
    });
  }

  const sheetAkun = getOrCreateSheet('M_Akun');
  const dataAkun = sheetAkun.getDataRange().getValues();
  const accHeaders = dataAkun[0];
  const aIdxEmail = getColumnIndex(accHeaders, 'Email');
  const aIdxAkun = getColumnIndex(accHeaders, 'Nama_Akun', 'Nama Akun');
  const aIdxSaldo = getColumnIndex(accHeaders, 'Saldo_Realtime', 'Saldo Realtime');

  rowsToDelete.forEach(function (item) {
    if ((item.tipe === 'INFLOW' || item.tipe === 'OUTFLOW') && item.jumlah > 0 && item.akunStr && item.akunStr !== '-') {
      if (item.akunStr.startsWith('VALAS_')) {
        const valasSimbol = item.akunStr.replace('VALAS_', '').trim().toUpperCase();
        if (/^[A-Z]{3,5}$/.test(valasSimbol)) {
          const valasRate = getValasRate(payload.email, valasSimbol);
          const amountInValas = item.jumlah / valasRate;
          const reverseDelta = (item.tipe === 'INFLOW') ? -amountInValas : amountInValas;
          updateValasUnits(payload.email, valasSimbol, reverseDelta);
        }
      } else if (aIdxEmail !== -1 && aIdxAkun !== -1 && aIdxSaldo !== -1) {
        for (let i = 1; i < dataAkun.length; i++) {
          if (
            dataAkun[i][aIdxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
            dataAkun[i][aIdxAkun].toString().trim() === item.akunStr
          ) {
            const saldoLama = Number(dataAkun[i][aIdxSaldo]) || 0;
            const restored = (item.tipe === 'INFLOW') ? (saldoLama - item.jumlah) : (saldoLama + item.jumlah);
            dataAkun[i][aIdxSaldo] = restored;
            sheetAkun.getRange(i + 1, aIdxSaldo + 1).setValue(restored);
            break;
          }
        }
      }
    }
  });

  // Hapus detail item terkait (jika ada)
  const trxIdsToDelete = rowsToDelete.map(function (r) { return r.trxId; });
  const sheetDetail = getSS().getSheetByName('T_Transaksi_Detail');
  if (sheetDetail) {
    const detData = sheetDetail.getDataRange().getValues();
    for (let j = detData.length - 1; j >= 1; j--) {
      if (
        detData[j][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
        trxIdsToDelete.indexOf(detData[j][1].toString().trim()) !== -1
      ) {
        sheetDetail.deleteRow(j + 1);
      }
    }
  }

  rowsToDelete.sort(function (a, b) { return b.rowIndex - a.rowIndex; }).forEach(function (item) {
    sheetTrx.deleteRow(item.rowIndex);
  });
  return { status: 'success' };
}

function updateTransaction(payload) {
  const idTrx = (payload.idTrx || '').toString().trim();
  const newTipe = (payload.tipe || '').toString().trim().toUpperCase();
  const newAkun = (payload.akun || '').toString().trim();
  const newJumlah = Math.round(Number(payload.jumlah) || 0);
  const newKategori = (payload.kategori || '').toString().trim();
  const newKet = (payload.keterangan || '').toString();
  const newTanggal = sanitizeDateOrText(payload.tanggal);

  if (!idTrx || ['INFLOW', 'OUTFLOW', 'NEUTRAL'].indexOf(newTipe) === -1 || newJumlah <= 0 || !newAkun || !newKategori) {
    return { status: 'error', message: 'Parameter edit transaksi tidak valid.' };
  }

  const sheetTrx = getOrCreateSheet('T_Transaksi');
  const data = sheetTrx.getDataRange().getValues();
  const headers = data[0];
  const idxEmail = getColumnIndex(headers, 'Email');
  const idxId = getColumnIndex(headers, 'ID_Transaksi', 'ID Trx', 'ID');
  const idxTgl = getColumnIndex(headers, 'Tanggal');
  const idxTipe = getColumnIndex(headers, 'Tipe');
  const idxAkun = getColumnIndex(headers, 'Akun', 'Nama_Akun');
  const idxKat = getColumnIndex(headers, 'Kategori');
  const idxJumlah = getColumnIndex(headers, 'Jumlah');
  const idxKet = getColumnIndex(headers, 'Keterangan');
  const idxRefId = getColumnIndex(headers, 'Ref_ID', 'Ref ID');

  let targetRow = -1;
  let oldTipe = '';
  let oldAkun = '';
  let oldJumlah = 0;
  let oldRefId = '';

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][idxId].toString().trim() === idTrx
    ) {
      targetRow = i + 1;
      oldTipe = (data[i][idxTipe] || '').toString().trim().toUpperCase();
      oldAkun = (data[i][idxAkun] || '').toString().trim();
      oldJumlah = Math.round(Number(data[i][idxJumlah]) || 0);
      oldRefId = idxRefId !== -1 ? (data[i][idxRefId] || '').toString().trim() : '';
      break;
    }
  }

  if (targetRow === -1) {
    return { status: 'error', message: 'Transaksi tidak ditemukan.' };
  }
  if (oldRefId && oldRefId.indexOf('TF-') === 0) {
    return { status: 'error', message: 'Transaksi transfer tidak dapat diedit langsung. Hapus dan buat transfer baru.' };
  }

  const sheetAkun = getOrCreateSheet('M_Akun');
  const dataAkun = sheetAkun.getDataRange().getValues();
  const accHeaders = dataAkun[0];
  const aIdxEmail = getColumnIndex(accHeaders, 'Email');
  const aIdxAkun = getColumnIndex(accHeaders, 'Nama_Akun', 'Nama Akun');
  const aIdxSaldo = getColumnIndex(accHeaders, 'Saldo_Realtime', 'Saldo Realtime');

  const getAccRowAndBal = function (accName) {
    for (let i = 1; i < dataAkun.length; i++) {
      if (
        dataAkun[i][aIdxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
        dataAkun[i][aIdxAkun].toString().trim() === accName
      ) {
        return { row: i + 1, idx: i, bal: Number(dataAkun[i][aIdxSaldo]) || 0 };
      }
    }
    return null;
  };

  // Hitung dampak delta untuk akun lama & baru sebelum menulis
  const oldSign = (oldTipe === 'INFLOW') ? 1 : (oldTipe === 'OUTFLOW' ? -1 : 0);
  const newSign = (newTipe === 'INFLOW') ? 1 : (newTipe === 'OUTFLOW' ? -1 : 0);

  if (oldAkun === newAkun && !newAkun.startsWith('VALAS_') && newAkun !== '-') {
    const accInfo = getAccRowAndBal(newAkun);
    if (!accInfo) return { status: 'error', message: 'Rekening tidak ditemukan.' };
    const updatedBal = accInfo.bal - (oldSign * oldJumlah) + (newSign * newJumlah);
    if (updatedBal < 0) return { status: 'error', message: 'Saldo rekening tidak mencukupi.' };
    sheetAkun.getRange(accInfo.row, aIdxSaldo + 1).setValue(updatedBal);
  } else {
    // Validasi akun baru terlebih dahulu
    let newAccInfo = null;
    if (newSign !== 0 && !newAkun.startsWith('VALAS_') && newAkun !== '-') {
      newAccInfo = getAccRowAndBal(newAkun);
      if (!newAccInfo) return { status: 'error', message: 'Rekening tujuan baru tidak ditemukan.' };
      if (newAccInfo.bal + (newSign * newJumlah) < 0) {
        return { status: 'error', message: 'Saldo rekening tidak mencukupi.' };
      }
    }
    // Reverse akun lama
    if (oldSign !== 0 && oldAkun && oldAkun !== '-') {
      if (oldAkun.startsWith('VALAS_')) {
        const oldSym = oldAkun.replace('VALAS_', '').trim().toUpperCase();
        const oldRate = getValasRate(payload.email, oldSym);
        updateValasUnits(payload.email, oldSym, -(oldSign * oldJumlah) / oldRate);
      } else {
        const oldAccInfo = getAccRowAndBal(oldAkun);
        if (oldAccInfo) {
          sheetAkun.getRange(oldAccInfo.row, aIdxSaldo + 1).setValue(oldAccInfo.bal - (oldSign * oldJumlah));
        }
      }
    }
    // Apply akun baru
    if (newSign !== 0 && newAkun && newAkun !== '-') {
      if (newAkun.startsWith('VALAS_')) {
        const newSym = newAkun.replace('VALAS_', '').trim().toUpperCase();
        const newRate = getValasRate(payload.email, newSym);
        updateValasUnits(payload.email, newSym, (newSign * newJumlah) / newRate);
      } else if (newAccInfo) {
        sheetAkun.getRange(newAccInfo.row, aIdxSaldo + 1).setValue(newAccInfo.bal + (newSign * newJumlah));
      }
    }
  }

  if (idxTgl !== -1) sheetTrx.getRange(targetRow, idxTgl + 1).setValue(newTanggal);
  if (idxTipe !== -1) sheetTrx.getRange(targetRow, idxTipe + 1).setValue(newTipe);
  if (idxAkun !== -1) sheetTrx.getRange(targetRow, idxAkun + 1).setValue(sanitizeSheetText(newAkun));
  if (idxKat !== -1) sheetTrx.getRange(targetRow, idxKat + 1).setValue(sanitizeSheetText(newKategori));
  if (idxJumlah !== -1) sheetTrx.getRange(targetRow, idxJumlah + 1).setValue(newJumlah);
  if (idxKet !== -1) sheetTrx.getRange(targetRow, idxKet + 1).setValue(sanitizeSheetText(newKet));

  return { status: 'success', trxId: idTrx };
}

function transferFunds(payload) {
  const fromAcc = (payload.fromAcc || '').toString().trim();
  const toAcc = (payload.toAcc || '').toString().trim();
  const amount = Math.round(Number(payload.amount) || 0);
  const admin = Math.round(Number(payload.admin) || 0);
  const desc = payload.desc || ("Transfer dari " + fromAcc + " ke " + toAcc);
  const tgl = sanitizeDateOrText(payload.tanggal);
  const refId = generateId("TF");

  if (amount <= 0 || admin < 0 || !fromAcc || !toAcc || fromAcc === toAcc) {
    return { status: 'error', message: 'Parameter transfer tidak valid.' };
  }

  const isFromValas = fromAcc.startsWith('VALAS_');
  const isToValas = toAcc.startsWith('VALAS_');

  const sheetAkun = getOrCreateSheet('M_Akun');
  const dataAkun = sheetAkun.getDataRange().getValues();
  const headers = dataAkun[0];
  const idxEmail = getColumnIndex(headers, 'Email');
  const idxAkun = getColumnIndex(headers, 'Nama_Akun', 'Nama Akun');
  const idxSaldoReal = getColumnIndex(headers, 'Saldo_Realtime', 'Saldo Realtime');

  let fromIdx = -1, toIdx = -1;
  let fromBal = 0, toBal = 0;

  for (let i = 1; i < dataAkun.length; i++) {
    if (dataAkun[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase()) {
      const namaRow = dataAkun[i][idxAkun].toString().trim();
      if (!isFromValas && namaRow === fromAcc) {
        fromIdx = i;
        fromBal = Number(dataAkun[i][idxSaldoReal]) || 0;
      }
      if (!isToValas && namaRow === toAcc) {
        toIdx = i;
        toBal = Number(dataAkun[i][idxSaldoReal]) || 0;
      }
    }
  }

  // Validasi keberadaan akun asal & tujuan
  if (!isFromValas && fromIdx === -1) {
    return { status: 'error', message: 'Rekening asal tidak ditemukan.' };
  }
  if (!isToValas && toIdx === -1) {
    return { status: 'error', message: 'Rekening tujuan tidak ditemukan.' };
  }

  // Validasi saldo rekening asal
  if (!isFromValas) {
    if (fromBal < (amount + admin)) {
      return { status: 'error', message: 'Saldo rekening asal tidak mencukupi.' };
    }
  } else {
    const fromSym = fromAcc.replace('VALAS_', '').trim().toUpperCase();
    const fromRate = getValasRate(payload.email, fromSym);
    const sheetPorto = getOrCreateSheet('M_Portofolio');
    const dataPorto = sheetPorto.getDataRange().getValues();
    let totalUnits = 0;
    for (let i = 1; i < dataPorto.length; i++) {
      if (
        dataPorto[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
        dataPorto[i][2].toString().trim().toUpperCase() === fromSym &&
        dataPorto[i][6].toString().trim() === 'Valuta Asing'
      ) {
        totalUnits += Number(dataPorto[i][3]) || 0;
      }
    }
    if ((totalUnits * fromRate) + 1 < (amount + admin)) {
      return { status: 'error', message: 'Saldo ' + fromSym + ' tidak mencukupi.' };
    }
  }

  // Eksekusi mutasi asal
  if (!isFromValas) {
    sheetAkun.getRange(fromIdx + 1, idxSaldoReal + 1).setValue(fromBal - amount - admin);
  } else {
    const fromSym = fromAcc.replace('VALAS_', '').trim().toUpperCase();
    const fromRate = getValasRate(payload.email, fromSym);
    updateValasUnits(payload.email, fromSym, -((amount + admin) / fromRate));
  }

  // Eksekusi mutasi tujuan
  if (!isToValas) {
    sheetAkun.getRange(toIdx + 1, idxSaldoReal + 1).setValue(toBal + amount);
  } else {
    const toSym = toAcc.replace('VALAS_', '').trim().toUpperCase();
    const toRate = getValasRate(payload.email, toSym);
    updateValasUnits(payload.email, toSym, amount / toRate);
  }

  // Catat histori transaksi mutasi
  const sheetTrx = getOrCreateSheet('T_Transaksi');
  sheetTrx.appendRow([
    payload.email, generateId("TRX"), tgl, 'OUTFLOW',
    sanitizeSheetText(fromAcc), 'Transfer Keluar', amount, sanitizeSheetText(desc), refId
  ]);
  sheetTrx.appendRow([
    payload.email, generateId("TRX"), tgl, 'INFLOW',
    sanitizeSheetText(toAcc), 'Transfer Masuk', amount, sanitizeSheetText(desc), refId
  ]);
  if (admin > 0) {
    sheetTrx.appendRow([
      payload.email, generateId("TRX"), tgl, 'OUTFLOW',
      sanitizeSheetText(fromAcc), 'Biaya Admin', admin, sanitizeSheetText("Admin tf ke " + toAcc), refId
    ]);
  }

  return { status: 'success', refId: refId };
}

// ============================================================================
// 7. RECURRING, WALLETS, GOALS & DEBTS
// ============================================================================

function addRecurring(payload) {
  const nama = (payload.nama || '').toString().trim();
  const nominal = Math.round(Number(payload.nominal) || 0);
  const tglTagihan = parseInt(payload.tgl_tagihan, 10);
  const akun = (payload.akun || '').toString().trim();
  if (!nama || nominal <= 0 || isNaN(tglTagihan) || tglTagihan < 1 || tglTagihan > 31 || !akun) {
    return { status: 'error', message: 'Parameter langganan tidak valid.' };
  }
  getOrCreateSheet('M_Recurring').appendRow([
    payload.email,
    generateId("REC"),
    sanitizeSheetText(nama),
    nominal,
    sanitizeSheetText(payload.frekuensi || 'Bulanan'),
    tglTagihan,
    sanitizeSheetText(akun)
  ]);
  return { status: 'success' };
}

function updateRecurring(payload) {
  const idRec = (payload.idRec || '').toString().trim();
  const nama = (payload.nama || '').toString().trim();
  const nominal = Math.round(Number(payload.nominal) || 0);
  const tglTagihan = parseInt(payload.tgl_tagihan, 10);
  const akun = (payload.akun || '').toString().trim();
  const frekuensi = (payload.frekuensi || 'Bulanan').toString().trim();
  if (!idRec || !nama || nominal <= 0 || isNaN(tglTagihan) || tglTagihan < 1 || tglTagihan > 31 || !akun) {
    return { status: 'error', message: 'Parameter langganan tidak valid.' };
  }
  const sheet = getOrCreateSheet('M_Recurring');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][1].toString().trim() === idRec
    ) {
      sheet.getRange(i + 1, 3).setValue(sanitizeSheetText(nama));
      sheet.getRange(i + 1, 4).setValue(nominal);
      sheet.getRange(i + 1, 5).setValue(sanitizeSheetText(frekuensi));
      sheet.getRange(i + 1, 6).setValue(tglTagihan);
      sheet.getRange(i + 1, 7).setValue(sanitizeSheetText(akun));
      return { status: 'success' };
    }
  }
  return { status: 'error', message: 'Data langganan tidak ditemukan.' };
}

function deleteRecurring(payload) {
  const sheet = getOrCreateSheet('M_Recurring');
  const data = sheet.getDataRange().getValues();
  const targetId = (payload.idRec || '').toString().trim();

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][1].toString().trim() === targetId
    ) {
      sheet.deleteRow(i + 1);
      return { status: 'success' };
    }
  }
  return { status: 'error', message: 'Data langganan tidak ditemukan.' };
}

function addAccount(payload) {
  const nama = (payload.nama || '').toString().trim();
  const tipe = (payload.tipe || 'Bank').toString().trim();
  const atasNama = (payload.atasNama || '').toString().trim();
  const noRek = (payload.noRek || '').toString().trim();
  const saldo = Math.round(Number(payload.saldo) || 0);

  if (!nama || saldo < 0) {
    return { status: 'error', message: 'Nama rekening wajib diisi dan saldo tidak boleh negatif.' };
  }

  const sheet = getOrCreateSheet('M_Akun');
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idxEmail = getColumnIndex(headers, 'Email');
  const idxNama = getColumnIndex(headers, 'Nama_Akun', 'Nama Akun');

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][idxNama].toString().trim().toLowerCase() === nama.toLowerCase()
    ) {
      return { status: 'error', message: 'Rekening dengan nama tersebut sudah ada.' };
    }
  }

  sheet.appendRow([
    payload.email,
    generateId("ACC"),
    sanitizeSheetText(nama),
    sanitizeSheetText(tipe),
    sanitizeSheetText(atasNama || nama),
    sanitizeSheetText(noRek),
    saldo,
    saldo
  ]);
  return { status: 'success' };
}

function updateAccount(payload) {
  const idAkun = (payload.idAkun || '').toString().trim();
  const oldNama = (payload.oldNama || '').toString().trim();
  const nama = (payload.nama || '').toString().trim();
  const tipe = (payload.tipe || 'Bank').toString().trim();
  const atasNama = (payload.atasNama || '').toString().trim();
  const noRek = (payload.noRek || '').toString().trim();
  const saldoBaru = Math.round(Number(payload.saldo) || 0);

  if (!nama || saldoBaru < 0) {
    return { status: 'error', message: 'Nama rekening wajib diisi dan saldo tidak boleh negatif.' };
  }

  const sheet = getOrCreateSheet('M_Akun');
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idxEmail = getColumnIndex(headers, 'Email');
  const idxId = getColumnIndex(headers, 'ID_Akun', 'ID Akun');
  const idxNama = getColumnIndex(headers, 'Nama_Akun', 'Nama Akun');
  const idxTipe = getColumnIndex(headers, 'Tipe_Akun', 'Tipe Akun');
  const idxHolder = getColumnIndex(headers, 'Atas_Nama', 'Atas Nama');
  const idxNoRek = getColumnIndex(headers, 'Nomor_Rekening', 'Nomor Rekening');
  const idxSaldoReal = getColumnIndex(headers, 'Saldo_Realtime', 'Saldo Realtime');

  let targetRow = -1;
  let saldoLama = 0;
  let currentAccName = oldNama;

  for (let i = 1; i < data.length; i++) {
    if (data[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase()) {
      const rowId = idxId !== -1 ? (data[i][idxId] || '').toString().trim() : '';
      const rowNama = idxNama !== -1 ? (data[i][idxNama] || '').toString().trim() : '';
      if ((idAkun && rowId === idAkun) || (oldNama && rowNama.toLowerCase() === oldNama.toLowerCase())) {
        targetRow = i + 1;
        currentAccName = rowNama;
        saldoLama = idxSaldoReal !== -1 ? (Number(data[i][idxSaldoReal]) || 0) : 0;
        break;
      }
    }
  }

  if (targetRow === -1) {
    return { status: 'error', message: 'Rekening tidak ditemukan.' };
  }

  for (let i = 1; i < data.length; i++) {
    if ((i + 1) !== targetRow && data[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase()) {
      const rowNama = idxNama !== -1 ? (data[i][idxNama] || '').toString().trim().toLowerCase() : '';
      if (rowNama === nama.toLowerCase()) {
        return { status: 'error', message: 'Rekening dengan nama tersebut sudah ada.' };
      }
    }
  }

  if (idxNama !== -1) sheet.getRange(targetRow, idxNama + 1).setValue(sanitizeSheetText(nama));
  if (idxTipe !== -1) sheet.getRange(targetRow, idxTipe + 1).setValue(sanitizeSheetText(tipe));
  if (idxHolder !== -1) sheet.getRange(targetRow, idxHolder + 1).setValue(sanitizeSheetText(atasNama));
  if (idxNoRek !== -1) sheet.getRange(targetRow, idxNoRek + 1).setValue(sanitizeSheetText(noRek));
  if (idxSaldoReal !== -1) sheet.getRange(targetRow, idxSaldoReal + 1).setValue(saldoBaru);

  if (currentAccName && currentAccName !== nama) {
    const sheetTrx = getSS().getSheetByName('T_Transaksi');
    if (sheetTrx) {
      const trxData = sheetTrx.getDataRange().getValues();
      const tHeaders = trxData[0];
      const tEmail = getColumnIndex(tHeaders, 'Email');
      const tAkun = getColumnIndex(tHeaders, 'Akun', 'Nama_Akun');
      if (tEmail !== -1 && tAkun !== -1) {
        for (let t = 1; t < trxData.length; t++) {
          if (
            trxData[t][tEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
            trxData[t][tAkun].toString().trim() === currentAccName
          ) {
            sheetTrx.getRange(t + 1, tAkun + 1).setValue(sanitizeSheetText(nama));
          }
        }
      }
    }
    const sheetRec = getSS().getSheetByName('M_Recurring');
    if (sheetRec) {
      const recData = sheetRec.getDataRange().getValues();
      const rHeaders = recData[0];
      const rEmail = getColumnIndex(rHeaders, 'Email');
      const rAkun = getColumnIndex(rHeaders, 'Akun_Sumber', 'Akun');
      if (rEmail !== -1 && rAkun !== -1) {
        for (let r = 1; r < recData.length; r++) {
          if (
            recData[r][rEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
            recData[r][rAkun].toString().trim() === currentAccName
          ) {
            sheetRec.getRange(r + 1, rAkun + 1).setValue(sanitizeSheetText(nama));
          }
        }
      }
    }
  }

  const delta = saldoBaru - saldoLama;
  if (payload.recordAdjustment && delta !== 0) {
    const sheetTrx = getOrCreateSheet('T_Transaksi');
    const tipeAdj = delta > 0 ? 'INFLOW' : 'OUTFLOW';
    const note = (payload.adjNote || '').toString().trim() || 'Penyesuaian Saldo Rekening';
    sheetTrx.appendRow([
      payload.email,
      generateId("TRX"),
      new Date(),
      tipeAdj,
      sanitizeSheetText(nama),
      'Penyesuaian Saldo',
      Math.abs(delta),
      sanitizeSheetText(note),
      ''
    ]);
  }

  return { status: 'success' };
}

function deleteAccount(payload) {
  const idAkun = (payload.idAkun || '').toString().trim();
  const nama = (payload.nama || '').toString().trim().toLowerCase();
  if (!idAkun && !nama) {
    return { status: 'error', message: 'Identitas rekening tidak valid.' };
  }

  const sheet = getOrCreateSheet('M_Akun');
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idxEmail = getColumnIndex(headers, 'Email');
  const idxId = getColumnIndex(headers, 'ID_Akun', 'ID Akun');
  const idxNama = getColumnIndex(headers, 'Nama_Akun', 'Nama Akun');
  const idxSaldoReal = getColumnIndex(headers, 'Saldo_Realtime', 'Saldo Realtime');

  for (let i = 1; i < data.length; i++) {
    if (data[i][idxEmail].toString().trim().toLowerCase() === payload.email.toLowerCase()) {
      const rowId = idxId !== -1 ? (data[i][idxId] || '').toString().trim() : '';
      const rowNamaRaw = idxNama !== -1 ? (data[i][idxNama] || '').toString().trim() : '';
      const rowNama = rowNamaRaw.toLowerCase();
      if ((idAkun && rowId === idAkun) || (nama && rowNama === nama)) {
        const saldoRealtime = idxSaldoReal !== -1 ? (Number(data[i][idxSaldoReal]) || 0) : 0;
        if (saldoRealtime !== 0) {
          return { status: 'error', message: 'Saldo rekening harus 0 sebelum dihapus.' };
        }
        const sheetRec = getSS().getSheetByName('M_Recurring');
        if (sheetRec) {
          const recData = sheetRec.getDataRange().getValues();
          const rHeaders = recData[0];
          const rEmail = getColumnIndex(rHeaders, 'Email');
          const rAkun = getColumnIndex(rHeaders, 'Akun_Sumber', 'Akun');
          if (rEmail !== -1 && rAkun !== -1) {
            for (let r = 1; r < recData.length; r++) {
              if (
                recData[r][rEmail].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
                recData[r][rAkun].toString().trim().toLowerCase() === rowNama
              ) {
                return { status: 'error', message: 'Hapus atau pindahkan langganan aktif pada rekening ini terlebih dahulu.' };
              }
            }
          }
        }
        sheet.deleteRow(i + 1);
        return { status: 'success' };
      }
    }
  }
  return { status: 'error', message: 'Rekening tidak ditemukan.' };
}

function addWallet(payload) {
  const nama = (payload.nama || '').toString().trim();
  const initialSaldo = Math.round(Number(payload.saldo) || 0);
  if (!nama || initialSaldo < 0) {
    return { status: 'error', message: 'Nama dompet wajib diisi dan saldo tidak boleh negatif.' };
  }
  const sheet = getOrCreateSheet('M_Akun');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][2].toString().trim().toLowerCase() === nama.toLowerCase()
    ) {
      return { status: 'error', message: 'Dompet dengan nama tersebut sudah ada.' };
    }
  }
  sheet.appendRow([
    payload.email,
    generateId("ACC"),
    sanitizeSheetText(nama),
    'Wallet Investasi',
    sanitizeSheetText(nama),
    '',
    initialSaldo,
    initialSaldo
  ]);
  return { status: 'success' };
}

function deleteWallet(payload) {
  const sheet = getOrCreateSheet('M_Akun');
  const data = sheet.getDataRange().getValues();
  const targetName = (payload.nama || '').toString().trim().toLowerCase();

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][2].toString().trim().toLowerCase() === targetName &&
      data[i][3].toString().trim() === 'Wallet Investasi'
    ) {
      const saldoRealtime = Number(data[i][7]) || 0;
      if (saldoRealtime > 0) {
        return { status: 'error', message: 'Saldo dompet harus 0 sebelum dihapus.' };
      }
      sheet.deleteRow(i + 1);
      return { status: 'success' };
    }
  }
  return { status: 'error', message: 'Wallet tidak ditemukan.' };
}

function addGoal(payload) {
  const nama = (payload.nama || '').toString().trim();
  const target = Math.round(Number(payload.target) || 0);
  if (!nama || target <= 0) {
    return { status: 'error', message: 'Nama target dan nominal > 0 wajib diisi.' };
  }
  getOrCreateSheet('M_Goals').appendRow([
    payload.email,
    generateId("GOAL"),
    sanitizeSheetText(nama),
    target,
    0,
    '',
    'ACTIVE'
  ]);
  return { status: 'success' };
}

function updateGoal(payload) {
  const idGoal = (payload.idGoal || '').toString().trim();
  const nama = (payload.nama || '').toString().trim();
  const target = Math.round(Number(payload.target) || 0);
  if (!idGoal || !nama || target <= 0) {
    return { status: 'error', message: 'Parameter target tidak valid.' };
  }
  const sheet = getOrCreateSheet('M_Goals');
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (
      rows[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      rows[i][1].toString().trim() === idGoal
    ) {
      sheet.getRange(i + 1, 3).setValue(sanitizeSheetText(nama));
      sheet.getRange(i + 1, 4).setValue(target);
      return { status: 'success' };
    }
  }
  return { status: 'error', message: 'Target tabungan tidak ditemukan.' };
}

function manageGoalFunds(payload) {
  const sheetGoal = getOrCreateSheet('M_Goals');
  const rows = sheetGoal.getDataRange().getValues();
  const targetId = (payload.idGoal || '').toString().trim();
  const targetGoal = (payload.namaGoal || '').toString().trim();
  const nominal = Math.round(Number(payload.nominal) || 0);

  if (nominal <= 0) {
    return { status: 'error', message: 'Nominal harus lebih dari 0.' };
  }

  for (let i = 1; i < rows.length; i++) {
    const rowEmail = rows[i][0].toString().trim().toLowerCase();
    const rowId = (rows[i][1] || '').toString().trim();
    const rowName = (rows[i][2] || '').toString().trim();
    const isMatch = targetId ? (rowId === targetId) : (rowName === targetGoal);
    if (
      rowEmail === payload.email.toLowerCase() &&
      isMatch &&
      (rows[i][6] || 'ACTIVE').toString().trim().toUpperCase() !== 'COMPLETED'
    ) {
      const currentTerkumpul = Number(rows[i][4]) || 0;

      if (payload.tipeAksi === 'withdraw') {
        if (nominal > currentTerkumpul) {
          return { status: 'error', message: 'Nominal tarik melebihi dana target yang terkumpul.' };
        }
        const trxRes = addTransaction({
          email: payload.email,
          tipe: 'INFLOW',
          akun: payload.akun,
          kategori: 'Tabungan & Investasi',
          jumlah: nominal,
          keterangan: 'Pencairan: ' + targetGoal
        });
        if (trxRes.status !== 'success') {
          return trxRes;
        }
        const sisaGoal = Math.max(0, currentTerkumpul - nominal);
        sheetGoal.getRange(i + 1, 5).setValue(sisaGoal);
        if (payload.isAchieved) {
          sheetGoal.getRange(i + 1, 7).setValue('COMPLETED');
        }
        return trxRes;
      } else if (payload.tipeAksi === 'add') {
        const trxRes = addTransaction({
          email: payload.email,
          tipe: 'OUTFLOW',
          akun: payload.akun,
          kategori: 'Tabungan & Investasi',
          jumlah: nominal,
          keterangan: 'Nabung: ' + targetGoal
        });
        if (trxRes.status !== 'success') {
          return trxRes;
        }
        sheetGoal.getRange(i + 1, 5).setValue(currentTerkumpul + nominal);
        return trxRes;
      }
    }
  }
  return { status: 'error', message: 'Goal aktif tidak ditemukan.' };
}

function addDebt(payload) {
  const sheetDebt = getOrCreateSheet('M_Debt');
  const data = sheetDebt.getDataRange().getValues();
  const tipeNorm = (payload.tipe || 'UTANG').toString().trim().toUpperCase();
  const kontakClean = (payload.kontak || '').toString().trim();
  const newAmount = Math.round(Number(payload.jumlah) || 0);

  if (!kontakClean || newAmount <= 0) {
    return { status: 'error', message: 'Data kontak atau nominal tidak valid.' };
  }

  let existingIndex = -1;
  let currentSisa = 0;
  let currentAwal = 0;
  let targetId = "";

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][3].toString().trim().toLowerCase() === kontakClean.toLowerCase() &&
      data[i][2].toString().trim().toUpperCase() === tipeNorm &&
      (data[i][6] || '').toString().trim().toUpperCase() === 'ACTIVE'
    ) {
      existingIndex = i;
      targetId = data[i][1];
      currentAwal = Number(data[i][4]) || 0;
      currentSisa = Number(data[i][5]) || 0;
      break;
    }
  }

  if (existingIndex !== -1) {
    sheetDebt.getRange(existingIndex + 1, 5).setValue(currentAwal + newAmount);
    sheetDebt.getRange(existingIndex + 1, 6).setValue(currentSisa + newAmount);
  } else {
    targetId = generateId("DEBT");
    sheetDebt.appendRow([
      payload.email,
      targetId,
      tipeNorm,
      sanitizeSheetText(kontakClean),
      newAmount,
      newAmount,
      'ACTIVE'
    ]);
  }

  const sheetTrx = getOrCreateSheet('T_Transaksi');
  const ketMsg = kontakClean + " bertambah";
  sheetTrx.appendRow([
    payload.email,
    generateId("TRX"),
    new Date(),
    "NEUTRAL",
    "-",
    "Hutang Bertambah",
    newAmount,
    sanitizeSheetText(ketMsg),
    targetId
  ]);

  return { status: 'success' };
}

function updateDebt(payload) {
  const idDebt = (payload.idDebt || '').toString().trim();
  const kontak = (payload.kontak || '').toString().trim();
  const sisaBaru = Math.round(Number(payload.sisa) || 0);
  if (!idDebt || !kontak || sisaBaru < 0) {
    return { status: 'error', message: 'Parameter utang/piutang tidak valid.' };
  }
  const sheet = getOrCreateSheet('M_Debt');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][1].toString().trim() === idDebt
    ) {
      const oldAwal = Number(data[i][4]) || 0;
      const oldSisa = Number(data[i][5]) || 0;
      const delta = sisaBaru - oldSisa;
      sheet.getRange(i + 1, 4).setValue(sanitizeSheetText(kontak));
      sheet.getRange(i + 1, 5).setValue(Math.max(sisaBaru, oldAwal + delta));
      sheet.getRange(i + 1, 6).setValue(sisaBaru);
      sheet.getRange(i + 1, 7).setValue(sisaBaru <= 0 ? 'COMPLETED' : 'ACTIVE');
      return { status: 'success' };
    }
  }
  return { status: 'error', message: 'Data utang/piutang tidak ditemukan.' };
}

function payDebt(payload) {
  const sheetDebt = getOrCreateSheet('M_Debt');
  const data = sheetDebt.getDataRange().getValues();
  const idDebt = (payload.idDebt || '').toString().trim();

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === payload.email.toLowerCase() &&
      data[i][1].toString().trim() === idDebt
    ) {
      const tipe = (data[i][2] || '').toString().trim().toUpperCase();
      const kontak = data[i][3];
      const currentSisa = Number(data[i][5]) || 0;
      let nominalBayar = Math.round(Number(payload.nominal) || 0);

      if (nominalBayar <= 0 || currentSisa <= 0) {
        return { status: 'error', message: 'Nominal pembayaran tidak valid atau tagihan sudah lunas.' };
      }
      if (nominalBayar > currentSisa) nominalBayar = currentSisa;

      const newSisa = Math.max(0, currentSisa - nominalBayar);
      const status = (newSisa <= 0) ? 'COMPLETED' : 'ACTIVE';

      const trxTipe = (tipe === 'UTANG') ? 'OUTFLOW' : 'INFLOW';
      const ketMsg = (tipe === 'UTANG') ? 'Bayar hutang: ' + kontak : 'Terima piutang: ' + kontak;

      const trxRes = addTransaction({
        email: payload.email,
        tipe: trxTipe,
        akun: payload.akun,
        kategori: 'Kewajiban & Sosial',
        jumlah: nominalBayar,
        keterangan: ketMsg,
        refId: idDebt
      });
      if (trxRes.status !== 'success') {
        return trxRes;
      }

      sheetDebt.getRange(i + 1, 6).setValue(newSisa);
      sheetDebt.getRange(i + 1, 7).setValue(status);
      return trxRes;
    }
  }
  return { status: 'error', message: 'Data hutang/piutang tidak ditemukan.' };
}

function saveBudget(payload) {
  const kategori = (payload.kategori || '').toString().trim();
  const batas = Math.round(Number(payload.batas) || 0);
  if (!kategori || batas <= 0) {
    return { status: 'error', message: 'Kategori dan nominal batas anggaran > 0 wajib diisi.' };
  }
  const sheet = getOrCreateSheet('M_Budget');
  const data = sheet.getDataRange().getValues();
  const targetEmail = payload.email.toLowerCase();

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === targetEmail &&
      data[i][2].toString().trim().toLowerCase() === kategori.toLowerCase()
    ) {
      sheet.getRange(i + 1, 4).setValue(batas);
      return { status: 'success' };
    }
  }
  sheet.appendRow([
    payload.email,
    generateId("BDG"),
    sanitizeSheetText(kategori),
    batas
  ]);
  return { status: 'success' };
}

function deleteBudget(payload) {
  const idBudget = (payload.idBudget || '').toString().trim();
  const kategori = (payload.kategori || '').toString().trim().toLowerCase();
  const sheet = getSS().getSheetByName('M_Budget');
  if (!sheet) return { status: 'error', message: 'Budget tidak ditemukan.' };
  const data = sheet.getDataRange().getValues();
  const targetEmail = payload.email.toLowerCase();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0].toString().trim().toLowerCase() === targetEmail) {
      const rowId = (data[i][1] || '').toString().trim();
      const rowKat = (data[i][2] || '').toString().trim().toLowerCase();
      if ((idBudget && rowId === idBudget) || (kategori && rowKat === kategori)) {
        sheet.deleteRow(i + 1);
        return { status: 'success' };
      }
    }
  }
  return { status: 'error', message: 'Budget tidak ditemukan.' };
}

// ============================================================================
// 8. INVESTMENT PORTFOLIO ENGINE (BUY & FIFO MULTI-LOT SELL)
// ============================================================================

function buyAsset(payload) {
  const sheetPorto = getOrCreateSheet('M_Portofolio');
  const idAset = generateId("AST");
  const pureSimbol = (payload.simbol || '').toString().toUpperCase().replace(/[^A-Z0-9.\-_]/g, '').trim();
  const jenis = (payload.jenis || '').toString().trim();
  const jumlah = Number(payload.jumlah) || 0;
  const harga = Number(payload.harga) || 0;
  const mataUang = (payload.mataUang || 'IDR').toString().toUpperCase().replace(/[^A-Z0-9]/g, '').trim();

  if (!pureSimbol || jumlah <= 0 || harga <= 0) {
    return { status: 'error', message: 'Detail pembelian aset tidak valid.' };
  }

  let totalHargaIDR = Math.round(jumlah * harga);
  let keteranganStr = 'Beli Aset: ' + pureSimbol;

  if (mataUang !== 'IDR') {
    const valasRate = getValasRate(payload.email, mataUang);
    totalHargaIDR = Math.round((jumlah * harga) * valasRate);
    keteranganStr += ' (' + (jumlah * harga) + ' ' + mataUang + ')';
  }

  const adminFee = (!payload.akun || !payload.akun.toString().startsWith('VALAS_'))
    ? Math.max(0, Math.round(Number(payload.admin) || 0))
    : 0;

  // Potong saldo terlebih dahulu; jika saldo kurang, batalkan pencatatan aset
  const trxRes = addTransaction({
    email: payload.email,
    tipe: 'OUTFLOW',
    akun: payload.akun,
    kategori: 'Tabungan & Investasi',
    jumlah: totalHargaIDR,
    admin: adminFee,
    keterangan: keteranganStr
  });
  if (trxRes.status !== 'success') {
    return trxRes;
  }

  let formula = harga;
  if (jenis === 'Cryptocurrency') {
    formula = '=IFERROR(GOOGLEFINANCE("CURRENCY:' + pureSimbol + 'USD") * GOOGLEFINANCE("CURRENCY:USDIDR"), ' + harga + ')';
  } else if (jenis === 'Saham Indonesia') {
    formula = '=IFERROR(GOOGLEFINANCE("IDX:' + pureSimbol + '"), ' + harga + ')';
  } else if (jenis === 'Valuta Asing') {
    formula = '=IFERROR(GOOGLEFINANCE("CURRENCY:' + pureSimbol + 'IDR"), ' + harga + ')';
  } else if (jenis.toLowerCase().includes('amerika') || jenis.toLowerCase().includes('us')) {
    formula = '=IFERROR(GOOGLEFINANCE("' + pureSimbol + '"), ' + harga + ')';
  }

  sheetPorto.appendRow([
    payload.email,
    idAset,
    pureSimbol,
    jumlah,
    harga,
    formula,
    sanitizeSheetText(jenis),
    mataUang
  ]);

  return trxRes;
}

function sellAsset(payload) {
  const sheetPorto = getOrCreateSheet('M_Portofolio');
  const data = sheetPorto.getDataRange().getValues();
  const targetEmail = payload.email.toLowerCase();
  const targetId = (payload.idAset || '').toString().trim();
  const targetSimbol = (payload.simbol || '').toString().trim().toUpperCase();
  let remainingToSell = Number(payload.jumlahJual) || 0;

  if (remainingToSell <= 0) {
    return { status: 'error', message: 'Jumlah unit jual tidak valid.' };
  }

  // Kumpulkan semua lot milik user untuk simbol ini (prioritaskan idAset jika ada, lalu FIFO)
  const lots = [];
  let assetCurrency = 'IDR';

  for (let i = 1; i < data.length; i++) {
    const rowEmail = (data[i][0] || '').toString().trim().toLowerCase();
    const rowId = (data[i][1] || '').toString().trim();
    const rowSimbol = (data[i][2] || '').toString().trim().toUpperCase();

    if (rowEmail === targetEmail && (rowId === targetId || (targetSimbol && rowSimbol === targetSimbol))) {
      const units = Number(data[i][3]) || 0;
      if (units > 0) {
        if (data[i][7]) assetCurrency = data[i][7].toString().trim().toUpperCase();
        lots.push({
          rowIndex: i + 1,
          isPrimary: rowId === targetId,
          units: units,
          buyPrice: parseValidNumber(data[i][4]) || 0
        });
      }
    }
  }

  if (lots.length === 0) {
    return { status: 'error', message: 'Aset tidak ditemukan.' };
  }

  const totalOwnedUnits = lots.reduce(function (sum, l) { return sum + l.units; }, 0);
  if (totalOwnedUnits + 1e-7 < remainingToSell) {
    return { status: 'error', message: 'Jumlah unit aset tidak mencukupi untuk dijual.' };
  }

  const jumlahJualInput = remainingToSell;
  const hargaJualInput = Number(payload.hargaJual);
  const rawProceeds = (isFinite(hargaJualInput) && hargaJualInput > 0)
    ? (jumlahJualInput * hargaJualInput)
    : (Number(payload.totalDapat) || 0);

  if (rawProceeds <= 0) {
    return { status: 'error', message: 'Nominal hasil penjualan aset harus lebih dari 0.' };
  }

  let keteranganStr = 'Jual Aset: ' + (targetSimbol || payload.simbol);
  let totalDapatIDR = Math.round(rawProceeds);
  let fxRateForAsset = 1;

  if (assetCurrency !== 'IDR') {
    fxRateForAsset = getValasRate(payload.email, assetCurrency);
    keteranganStr += ' (' + Number(rawProceeds.toFixed(4)) + ' ' + assetCurrency + ')';
    totalDapatIDR = Math.round(rawProceeds * fxRateForAsset);
  }

  lots.sort(function (a, b) {
    if (a.isPrimary && !b.isPrimary) return -1;
    if (!a.isPrimary && b.isPrimary) return 1;
    return a.rowIndex - b.rowIndex;
  });

  // Hitung estimasi Realized P&L dari lot FIFO yang terjual sebelum memotong sheet
  let calcSell = remainingToSell;
  let totalCostBasisIDR = 0;
  for (let c = 0; c < lots.length && calcSell > 0; c++) {
    const lot = lots[c];
    const takeUnits = Math.min(lot.units, calcSell);
    totalCostBasisIDR += takeUnits * lot.buyPrice * fxRateForAsset;
    calcSell = Math.max(0, calcSell - takeUnits);
  }
  const realizedPnlIDR = Math.round(totalDapatIDR - totalCostBasisIDR);
  const pnlSign = realizedPnlIDR >= 0 ? '+' : '';
  keteranganStr += ' [P&L: ' + pnlSign + 'Rp' + realizedPnlIDR.toLocaleString('id-ID') + ']';

  const adminFee = (!payload.akunTujuan || !payload.akunTujuan.toString().startsWith('VALAS_'))
    ? Math.max(0, Math.round(Number(payload.admin) || 0))
    : 0;

  // Catat & validasi transaksi masuk terlebih dahulu sebelum memotong lot di portofolio
  const trxRes = addTransaction({
    email: payload.email,
    tipe: 'INFLOW',
    akun: payload.akunTujuan,
    kategori: 'Tabungan & Investasi',
    jumlah: totalDapatIDR,
    admin: adminFee,
    keterangan: keteranganStr
  });
  if (trxRes.status !== 'success') {
    return trxRes;
  }

  const rowsToDelete = [];
  for (let j = 0; j < lots.length && remainingToSell > 0; j++) {
    const lot = lots[j];
    const newUnits = lot.units - remainingToSell;
    if (newUnits <= 0.0000001) {
      remainingToSell = Math.max(0, remainingToSell - lot.units);
      rowsToDelete.push(lot.rowIndex);
    } else {
      sheetPorto.getRange(lot.rowIndex, 4).setValue(newUnits);
      remainingToSell = 0;
    }
  }

  // Hapus baris dari indeks terbesar ke terkecil agar nomor baris tidak bergeser
  rowsToDelete.sort(function (a, b) { return b - a; }).forEach(function (rowIdx) {
    sheetPorto.deleteRow(rowIdx);
  });

  trxRes.realizedPnl = realizedPnlIDR;
  return trxRes;
}

// ============================================================================
// 9. GEMINI AI RECEIPT SCANNER
// ============================================================================

function processReceiptWithGemini(base64ImageFull, email) {
  if (!base64ImageFull || typeof base64ImageFull !== 'string') {
    return { status: 'error', message: 'Gambar kosong.' };
  }
  if (base64ImageFull.length > 7000000) {
    return { status: 'error', message: 'Ukuran gambar terlalu besar (maksimal 5MB).' };
  }

  if (email) {
    const cache = CacheService.getScriptCache();
    const scanKey = 'SCAN_RATE_' + sha256Hex(email.toLowerCase());
    const scanCount = Number(cache.get(scanKey) || 0);
    if (scanCount >= 15) {
      return { status: 'error', message: 'Batas pemindaian nota per jam tercapai. Coba lagi nanti.' };
    }
    cache.put(scanKey, String(scanCount + 1), 3600);
  }

  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) {
    return { status: 'error', message: 'Sistem gagal memuat Gemini API Key. Periksa Script Properties.' };
  }

  let mimeType = 'image/jpeg';
  let base64Data = base64ImageFull;
  const commaIdx = base64ImageFull.indexOf(',');
  if (commaIdx > -1) {
    const header = base64ImageFull.substring(0, commaIdx);
    const mimeMatch = header.match(/^data:(image\/(?:jpeg|png|webp));base64$/i);
    if (!mimeMatch) {
      return { status: 'error', message: 'Format gambar tidak didukung (gunakan JPEG, PNG, atau WEBP).' };
    }
    mimeType = mimeMatch[1].toLowerCase();
    base64Data = base64ImageFull.substring(commaIdx + 1);
  }

  const promptText = [
    'Analyze this receipt and extract transaction details.',
    'Return ONLY a valid JSON object without markdown formatting.',
    'Use these exact keys:',
    '{',
    '  "merchant": "String (Merchant or store name)",',
    '  "total": Number (Final total amount paid),',
    '  "date": "String (YYYY-MM-DD)",',
    '  "time": "String (HH:MM)",',
    '  "items": [',
    '    {',
    '      "name": "String (Item name)",',
    '      "qty": Number (Quantity),',
    '      "price": Number (Total line price for this item),',
    '      "category": "String (One of: Makanan, Hiburan, Tagihan, Tabungan & Investasi, Kewajiban & Sosial, Transportasi, Lainnya)"',
    '    }',
    '  ]',
    '}'
  ].join('\n');

  const payload = {
    "contents": [
      {
        "parts": [
          { "text": promptText },
          { "inline_data": { "mime_type": mimeType, "data": base64Data } }
        ]
      }
    ],
    "generationConfig": {
      "responseMimeType": "application/json"
    }
  };

  const options = {
    'method': 'post',
    'contentType': 'application/json',
    'payload': JSON.stringify(payload),
    'muteHttpExceptions': true
  };

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastError = '';

  for (let m = 0; m < models.length; m++) {
    try {
      const url = "https://generativelanguage.googleapis.com/v1beta/models/" + models[m] + ":generateContent?key=" + apiKey;
      const res = UrlFetchApp.fetch(url, options);
      const resultJson = JSON.parse(res.getContentText());

      if (resultJson.error) {
        lastError = resultJson.error.message || 'API Error';
        continue;
      }

      if (
        !resultJson.candidates ||
        !resultJson.candidates[0] ||
        !resultJson.candidates[0].content ||
        !resultJson.candidates[0].content.parts ||
        !resultJson.candidates[0].content.parts[0]
      ) {
        lastError = 'AI tidak dapat mendeteksi teks dari nota tersebut.';
        continue;
      }

      const aiText = resultJson.candidates[0].content.parts[0].text;
      const cleanedText = aiText.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanedText);
      if (!parsed || typeof parsed !== 'object') {
        lastError = 'Format respons AI tidak valid.';
        continue;
      }
      const allowedCats = ['Makanan', 'Hiburan', 'Tagihan', 'Tabungan & Investasi', 'Kewajiban & Sosial', 'Transportasi', 'Lainnya'];
      parsed.merchant = (parsed.merchant || '').toString().trim().substring(0, 120);
      parsed.date = /^\d{4}-\d{2}-\d{2}$/.test((parsed.date || '').toString().trim()) ? parsed.date.toString().trim() : '';
      parsed.time = /^\d{2}:\d{2}$/.test((parsed.time || '').toString().trim()) ? parsed.time.toString().trim() : '';
      parsed.total = Math.max(0, Math.round(Number(parsed.total) || 0));
      parsed.items = Array.isArray(parsed.items) ? parsed.items.map(function (it) {
        const catStr = (it && it.category) ? it.category.toString().trim() : 'Lainnya';
        return {
          name: (it && it.name ? it.name.toString().trim() : 'Item').substring(0, 120),
          qty: Math.max(1, Number(it && it.qty) || 1),
          price: Math.max(0, Math.round(Number(it && it.price) || 0)),
          category: allowedCats.indexOf(catStr) !== -1 ? catStr : 'Lainnya'
        };
      }) : [];
      return { status: 'success', data: parsed };
    } catch (error) {
      lastError = error.toString();
    }
  }

  return { status: 'error', message: 'Gagal memproses nota: ' + lastError };
}

// ============================================================================
// 10. CUSTOM CATEGORIES, BACKUP RESTORE & SCHEDULED REMINDERS
// ============================================================================

function addCategory(payload) {
  const tipe = (payload.tipe || 'OUTFLOW').toString().trim().toUpperCase();
  const nama = (payload.nama || '').toString().trim();
  if ((tipe !== 'INFLOW' && tipe !== 'OUTFLOW') || !nama) {
    return { status: 'error', message: 'Tipe dan nama kategori wajib diisi.' };
  }
  const sheet = getOrCreateSheet('M_Kategori');
  const data = sheet.getDataRange().getValues();
  const targetEmail = payload.email.toLowerCase();

  for (let i = 1; i < data.length; i++) {
    if (
      data[i][0].toString().trim().toLowerCase() === targetEmail &&
      data[i][2].toString().trim().toUpperCase() === tipe &&
      data[i][3].toString().trim().toLowerCase() === nama.toLowerCase()
    ) {
      return { status: 'error', message: 'Kategori tersebut sudah ada.' };
    }
  }
  sheet.appendRow([payload.email, generateId("CAT"), tipe, sanitizeSheetText(nama)]);
  return { status: 'success' };
}

function deleteCategory(payload) {
  const idKat = (payload.idKategori || '').toString().trim();
  const sheet = getSS().getSheetByName('M_Kategori');
  if (!sheet || !idKat) return { status: 'error', message: 'Kategori tidak ditemukan.' };
  const data = sheet.getDataRange().getValues();
  const targetEmail = payload.email.toLowerCase();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0].toString().trim().toLowerCase() === targetEmail && data[i][1].toString().trim() === idKat) {
      sheet.deleteRow(i + 1);
      return { status: 'success' };
    }
  }
  return { status: 'error', message: 'Kategori tidak ditemukan.' };
}

function restoreBackup(payload) {
  const backup = payload.backup;
  if (!backup || typeof backup !== 'object') {
    return { status: 'error', message: 'File backup JSON tidak valid.' };
  }
  const userEmail = payload.email;
  const targetEmailLower = userEmail.toLowerCase();
  const allowedTables = ['M_Akun', 'T_Transaksi', 'T_Transaksi_Detail', 'M_Goals', 'M_Debt', 'M_Recurring', 'M_Portofolio', 'M_Budget', 'M_Kategori'];
  let restoredRows = 0;

  allowedTables.forEach(function (tableName) {
    const rows = backup[tableName];
    if (!Array.isArray(rows) || rows.length === 0) return;
    const sheet = getOrCreateSheet(tableName);
    const headers = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0];
    const existingData = sheet.getDataRange().getValues();

    // Kumpulkan ID yang sudah ada untuk mencegah duplikasi saat restore
    const existingIds = {};
    for (let i = 1; i < existingData.length; i++) {
      if (existingData[i][0] && existingData[i][0].toString().trim().toLowerCase() === targetEmailLower && existingData[i][1]) {
        existingIds[existingData[i][1].toString().trim()] = true;
      }
    }

    rows.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      // Hanya restore data milik user itu sendiri (atau data tanpa owner tag)
      if (item._ownerEmail && item._ownerEmail.toString().trim().toLowerCase() !== targetEmailLower) return;
      const itemEmail = (item.Email || userEmail).toString().trim().toLowerCase();
      if (itemEmail !== targetEmailLower) return;

      const idColName = headers[1];
      const itemId = idColName && item[idColName] ? item[idColName].toString().trim() : '';
      if (itemId && existingIds[itemId] && tableName !== 'T_Transaksi_Detail') return;

      const newRow = headers.map(function (h, idx) {
        if (idx === 0) return userEmail;
        const val = item[h];
        if (typeof val === 'string') return sanitizeSheetText(val);
        return val === undefined || val === null ? '' : val;
      });
      sheet.appendRow(newRow);
      if (itemId) existingIds[itemId] = true;
      restoredRows++;
    });
  });

  return { status: 'success', restoredRows: restoredRows };
}

/**
 * Jalankan fungsi ini via Google Apps Script Time-Driven Trigger (Harian)
 * untuk mengirim pengingat email H-1 & hari-H tagihan M_Recurring.
 */
function sendDueDateReminders() {
  const sheet = getSS().getSheetByName('M_Recurring');
  if (!sheet) return;
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return;

  const today = new Date();
  const currentDay = today.getDate();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getDate();
  const byEmail = {};

  for (let i = 1; i < rows.length; i++) {
    const email = (rows[i][0] || '').toString().trim();
    const nama = (rows[i][2] || '').toString().trim();
    const nominal = Number(rows[i][3]) || 0;
    const dueDay = parseInt(rows[i][5], 10);
    const akun = (rows[i][6] || '').toString().trim();
    if (!email || !nama || (dueDay !== currentDay && dueDay !== tomorrow)) continue;
    if (!byEmail[email]) byEmail[email] = [];
    byEmail[email].push({
      nama: nama,
      nominal: nominal,
      akun: akun,
      label: dueDay === currentDay ? 'Hari Ini' : 'Besok (H-1)'
    });
  }

  for (const email in byEmail) {
    const lines = byEmail[email].map(function (it) {
      return '- ' + it.nama + ' (' + it.label + ') : Rp ' + it.nominal.toLocaleString('id-ID') + ' dari ' + it.akun;
    }).join('\n');
    try {
      MailApp.sendEmail({
        to: email,
        subject: 'Fintrack - Pengingat Tagihan Jatuh Tempo',
        body: 'Berikut daftar tagihan rutin Anda yang segera jatuh tempo:\n\n' + lines + '\n\nSilakan buka Fintrack untuk melakukan pembayaran.'
      });
    } catch (e) {
      Logger.log('Gagal kirim reminder ke ' + email + ': ' + e.toString());
    }
  }
}