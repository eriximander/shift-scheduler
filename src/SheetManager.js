/**
 * スプレッドシートの CRUD 操作
 *
 * スケジュールシート構成:
 *   A: タイムスタンプ | B: 名前 | C: 対象週開始日 | D: 曜日 | E: 出勤時間(カンマ区切り)
 *
 * 社員マスタシート構成:
 *   A: 名前 | B: 表示色(HEX)
 */

var SCHEDULE_SHEET_NAME = 'スケジュール';
var EMPLOYEE_SHEET_NAME = '社員マスタ';

// ============================================
// ユーティリティ
// ============================================

/**
 * 指定日が属する週の月曜日の日付を返す
 */
function getMonday(date) {
  var d = new Date(date);
  var day = d.getDay();
  var diff = day === 0 ? -6 : 1 - day; // 日曜は前の月曜に
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * 「今週」「来週」の月曜日を取得
 */
function getTargetMonday(weekType) {
  var today = new Date();
  var monday = getMonday(today);
  if (weekType === '来週') {
    monday.setDate(monday.getDate() + 7);
  }
  return monday;
}

/**
 * 日付を "YYYY-MM-DD" 形式の文字列に変換
 */
function formatDate(date) {
  var d = new Date(date);
  var year = d.getFullYear();
  var month = ('0' + (d.getMonth() + 1)).slice(-2);
  var day = ('0' + d.getDate()).slice(-2);
  return year + '-' + month + '-' + day;
}

// ============================================
// スケジュール操作
// ============================================

/**
 * スケジュールを保存（上書き対応）
 * @param {string} name - 社員名
 * @param {string} weekType - "今週" or "来週"
 * @param {Object} schedule - { "月": [9,10,11,...], "火": [9,10], ... }
 */
function saveSchedule(name, weekType, schedule) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEDULE_SHEET_NAME);
  var monday = getTargetMonday(weekType);
  var mondayStr = formatDate(monday);
  var now = new Date();

  // 既存データを削除（同じ名前＋同じ週）
  deleteScheduleForPersonWeek_(sheet, name, mondayStr);

  // 新しいデータを挿入
  var days = ['月', '火', '水', '木', '金', '土', '日'];
  var rows = [];
  for (var i = 0; i < days.length; i++) {
    var day = days[i];
    var hours = schedule[day];
    if (hours && hours.length > 0) {
      rows.push([now, name, mondayStr, day, hours.join(',')]);
    }
  }

  if (rows.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 5).setValues(rows);
  }

  return mondayStr;
}

/**
 * 指定された人＋週のデータを削除
 */
function deleteScheduleForPersonWeek_(sheet, name, mondayStr) {
  var data = sheet.getDataRange().getValues();
  var rowsToDelete = [];

  for (var i = data.length - 1; i >= 1; i--) { // ヘッダー行をスキップ
    if (data[i][1] === name && formatDate(data[i][2]) === mondayStr) {
      rowsToDelete.push(i + 1); // シートは1始まり
    }
  }

  // 下から削除（行番号がずれないように）
  for (var j = 0; j < rowsToDelete.length; j++) {
    sheet.deleteRow(rowsToDelete[j]);
  }
}

/**
 * 指定週のスケジュールを全件取得
 * @param {string} mondayStr - "YYYY-MM-DD" 形式の月曜日
 * @returns {Array} [{ name, day, hours: [9,10,...] }, ...]
 */
function getScheduleForWeek(mondayStr) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEDULE_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  var results = [];

  for (var i = 1; i < data.length; i++) { // ヘッダースキップ
    if (formatDate(data[i][2]) === mondayStr) {
      var hoursStr = String(data[i][4]);
      var hours = hoursStr ? hoursStr.split(',').map(Number) : [];
      results.push({
        name: data[i][1],
        day: data[i][3],
        hours: hours
      });
    }
  }

  return results;
}

/**
 * 2週間以上前のデータを削除
 */
function cleanupOldData() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEDULE_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  var twoWeeksAgo = new Date();
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
  twoWeeksAgo.setHours(0, 0, 0, 0);

  var rowsToDelete = [];
  for (var i = data.length - 1; i >= 1; i--) {
    var weekStart = new Date(data[i][2]);
    if (weekStart < twoWeeksAgo) {
      rowsToDelete.push(i + 1);
    }
  }

  for (var j = 0; j < rowsToDelete.length; j++) {
    sheet.deleteRow(rowsToDelete[j]);
  }

  return rowsToDelete.length;
}

// ============================================
// 社員マスタ操作
// ============================================

/**
 * 社員一覧を取得
 * @returns {Array} [{ name, color }, ...]
 */
function getEmployees() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EMPLOYEE_SHEET_NAME);
  var data = sheet.getDataRange().getValues();
  var employees = [];

  for (var i = 1; i < data.length; i++) { // ヘッダースキップ
    if (data[i][0]) {
      employees.push({
        name: String(data[i][0]),
        color: String(data[i][1]) || '#4A90D9'
      });
    }
  }

  return employees;
}

/**
 * 社員名の一覧を取得（プルダウン用）
 */
function getEmployeeNames() {
  return getEmployees().map(function(e) { return e.name; });
}

/**
 * 社員の表示色を取得
 */
function getEmployeeColorMap() {
  var employees = getEmployees();
  var map = {};
  for (var i = 0; i < employees.length; i++) {
    map[employees[i].name] = employees[i].color;
  }
  return map;
}

/**
 * 指定週にまだ入力していない社員一覧を取得
 */
function getUnsubmittedEmployees(mondayStr) {
  var allNames = getEmployeeNames();
  var schedule = getScheduleForWeek(mondayStr);
  var submittedNames = {};
  for (var i = 0; i < schedule.length; i++) {
    submittedNames[schedule[i].name] = true;
  }

  var unsubmitted = [];
  for (var j = 0; j < allNames.length; j++) {
    if (!submittedNames[allNames[j]]) {
      unsubmitted.push(allNames[j]);
    }
  }
  return unsubmitted;
}
