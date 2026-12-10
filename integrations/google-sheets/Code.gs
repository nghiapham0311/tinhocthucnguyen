/**
 * Tin học Thức Nguyễn Edu — ghi dữ liệu website vào Google Sheets.
 *
 * Backend website gửi POST (JSON) tới URL "Ứng dụng web" của script này:
 *   { secret, type: "consultation" | "student", id, ...dữ liệu }
 *   - consultation → thêm dòng vào tab "Đăng ký tư vấn" + email báo thầy
 *   - student      → thêm dòng vào tab "Quản lý học viên" (+ email báo nếu NOTIFY_STUDENTS = true)
 * Gửi trùng (cùng id) chỉ ghi một lần.
 *
 * Cài đặt: xem integrations/google-sheets/HUONG-DAN.md
 * Script properties (Cài đặt dự án → Thuộc tính tập lệnh):
 *   WEBHOOK_SECRET      bắt buộc, ≥ 32 ký tự, trùng với file sheets_webhook_secret trên máy chủ
 *   NOTIFICATION_EMAIL  bắt buộc, email nhận thông báo (nhiều email cách nhau bằng dấu phẩy)
 *   NOTIFY_STUDENTS     tùy chọn, "true" để nhận email khi có học viên mới đăng ký tài khoản
 *   SPREADSHEET_ID      tùy chọn, chỉ cần khi script không gắn trực tiếp vào bảng tính
 */

const TABS = {
  consultation: {
    name: 'Đăng ký tư vấn',
    headers: ['Thời điểm gửi', 'Họ và tên', 'Điện thoại / Zalo', 'Khóa học', 'Thời gian muốn học',
      'Trạng thái liên hệ', 'Mã đăng ký', 'Trạng thái email', 'Ghi chú'],
    idColumn: 7,
    emailColumn: 8,
  },
  student: {
    name: 'Quản lý học viên',
    headers: ['Thời điểm đăng ký', 'Họ và tên', 'Điện thoại', 'Email', 'Nguồn', 'Mã học viên',
      'Trạng thái email', 'Khóa học được cấp', 'Ghi chú'],
    idColumn: 6,
    emailColumn: 7,
  },
};

function settings_() {
  return PropertiesService.getScriptProperties().getProperties();
}

function workbook_(settings) {
  return settings.SPREADSHEET_ID
    ? SpreadsheetApp.openById(settings.SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
}

function sheetFor_(settings, tab) {
  const book = workbook_(settings);
  const sheet = book.getSheetByName(tab.name) || book.insertSheet(tab.name);
  if (!sheet.getLastRow()) {
    sheet.appendRow(tab.headers);
    sheet.getRange(1, 1, 1, tab.headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  const headers = sheet.getRange(1, 1, 1, tab.headers.length).getDisplayValues()[0];
  if (headers.some((h, i) => h !== tab.headers[i])) {
    throw new Error('Dòng tiêu đề tab "' + tab.name + '" không khớp. Xóa trống tab rồi thử lại.');
  }
  return sheet;
}

function reply_(saved, message) {
  return ContentService.createTextOutput(JSON.stringify({ saved: saved, message: message || '' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function secretMatches_(actual, expected) {
  if (typeof actual !== 'string' || !expected || expected.length < 32 || actual.length !== expected.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function text_(value, max) {
  return typeof value === 'string' && value.length <= max ? value.trim() : null;
}

// Dấu nháy đơn đầu chuỗi: Sheets giữ nguyên chữ (số 0 đầu SĐT, chuỗi bắt đầu bằng "=")
function literal_(value) {
  return value ? "'" + value : '';
}

function rowFor_(type, d) {
  if (type === 'consultation') {
    const name = text_(d.full_name, 120), phone = text_(d.phone, 15);
    const course = text_(d.course || '', 160), schedule = text_(d.schedule || '', 160);
    const note = text_(d.note || '', 1000), source = text_(d.source_page || '', 200);
    if (!name || !/^\d{9,11}$/.test(phone || '') || course === null || schedule === null || note === null || source === null) {
      return null;
    }
    const notes = [note, source ? 'Trang: ' + source : ''].filter(String).join('\n');
    return [new Date(), literal_(name), literal_(phone), literal_(course), literal_(schedule),
      'Chưa liên hệ', d.id, 'Chờ gửi', literal_(notes)];
  }
  if (type === 'student') {
    const name = text_(d.full_name, 120), phone = text_(d.phone, 15), email = text_(d.email, 254);
    const source = text_(d.source || '', 60), courses = text_(d.courses || '', 300);
    if (!name || !/^\d{9,11}$/.test(phone || '') || !email || email.indexOf('@') < 1 || source === null || courses === null) {
      return null;
    }
    return [new Date(), literal_(name), literal_(phone), literal_(email), source, d.id,
      'Chờ gửi', literal_(courses), ''];
  }
  return null;
}

function notify_(sheet, row, tab, type, settings) {
  const status = sheet.getRange(row, tab.emailColumn);
  if (type === 'student' && String(settings.NOTIFY_STUDENTS).toLowerCase() !== 'true') {
    status.setValue('Không gửi');
    return;
  }
  const previous = status.getValue();
  if (previous !== 'Chờ gửi' && previous !== 'Gửi lỗi') return;
  status.setValue('Đang gửi');
  SpreadsheetApp.flush();
  try {
    const values = sheet.getRange(row, 1, 1, tab.headers.length).getDisplayValues()[0];
    const url = sheet.getParent().getUrl() + '#gid=' + sheet.getSheetId();
    const subject = type === 'consultation'
      ? '[Tin học Thức Nguyễn] Đăng ký tư vấn mới: ' + values[1]
      : '[Tin học Thức Nguyễn] Học viên mới tạo tài khoản: ' + values[1];
    const lines = tab.headers.map(function (h, i) { return h + ': ' + (values[i] || '—'); });
    MailApp.sendEmail(settings.NOTIFICATION_EMAIL, subject, lines.join('\n') + '\n\nMở bảng tính: ' + url);
    status.setValue('Đã gửi');
  } catch (err) {
    status.setValue('Gửi lỗi');
  }
}

function doPost(event) {
  const raw = event && event.postData && event.postData.contents;
  if (typeof raw !== 'string' || raw.length > 8192) return reply_(false, 'bad request');
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    return reply_(false, 'bad json');
  }
  const settings = settings_();
  if (!data || !secretMatches_(data.secret, settings.WEBHOOK_SECRET)) return reply_(false, 'forbidden');
  if (!settings.NOTIFICATION_EMAIL) return reply_(false, 'missing NOTIFICATION_EMAIL');
  const tab = TABS[data.type];
  if (!tab || typeof data.id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(data.id)) return reply_(false, 'bad type/id');
  const row = rowFor_(data.type, data);
  if (!row) return reply_(false, 'bad data');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = sheetFor_(settings, tab);
    const count = sheet.getLastRow() - 1;
    const existing = count > 0
      ? sheet.getRange(2, tab.idColumn, count, 1).createTextFinder(data.id).matchEntireCell(true).findNext()
      : null;
    if (existing) return reply_(true, 'duplicate');
    sheet.appendRow(row);
    SpreadsheetApp.flush();
    notify_(sheet, sheet.getLastRow(), tab, data.type, settings);
    return reply_(true);
  } catch (err) {
    return reply_(false, String(err && err.message || err));
  } finally {
    try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  }
}

/** Chạy thử trong trình soạn script: ghi 1 dòng mẫu vào mỗi tab (có thể xóa sau). */
function testWrite() {
  const settings = settings_();
  ['consultation', 'student'].forEach(function (type) {
    const tab = TABS[type];
    const sheet = sheetFor_(settings, tab);
    const sample = type === 'consultation'
      ? { id: 'TEST-TV-' + Date.now(), full_name: 'Dòng thử', phone: '0900000000', course: 'Thử', schedule: '', note: 'Có thể xóa dòng này' }
      : { id: 'TEST-HV-' + Date.now(), full_name: 'Dòng thử', phone: '0900000000', email: 'thu@example.com', source: 'Thử', courses: '' };
    sheet.appendRow(rowFor_(type, sample));
    notify_(sheet, sheet.getLastRow(), tab, type, settings);
  });
}

/** Gửi lại email cho các dòng "Chờ gửi" / "Gửi lỗi" (tối đa 20 dòng mỗi lần chạy). */
function retryEmails() {
  const settings = settings_();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    Object.keys(TABS).forEach(function (type) {
      const tab = TABS[type];
      const sheet = sheetFor_(settings, tab);
      const count = sheet.getLastRow() - 1;
      if (count <= 0) return;
      const statuses = sheet.getRange(2, tab.emailColumn, count, 1).getValues();
      let tried = 0;
      for (let i = 0; i < statuses.length && tried < 20; i++) {
        if (statuses[i][0] === 'Chờ gửi' || statuses[i][0] === 'Gửi lỗi') {
          notify_(sheet, i + 2, tab, type, settings);
          tried++;
        }
      }
    });
  } finally {
    lock.releaseLock();
  }
}
