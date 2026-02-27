/**
 * メインエントリポイント
 * トリガー設定と各種定期実行関数
 */

/**
 * 初回セットアップ: シート作成 + トリガー登録
 * GAS エディタから手動で1回実行する
 */
function initialSetup() {
  setupSheets();
  setupTriggers();
  Logger.log('初回セットアップ完了');
}

/**
 * スプレッドシートのシートを自動作成
 */
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 「スケジュール」シート
  var scheduleSheet = ss.getSheetByName('スケジュール');
  if (!scheduleSheet) {
    scheduleSheet = ss.insertSheet('スケジュール');
    scheduleSheet.getRange(1, 1, 1, 5).setValues([
      ['タイムスタンプ', '名前', '対象週開始日', '曜日', '出勤時間']
    ]);
    scheduleSheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#E8E8E8');
    scheduleSheet.setFrozenRows(1);
  }

  // 「社員マスタ」シート
  var employeeSheet = ss.getSheetByName('社員マスタ');
  if (!employeeSheet) {
    employeeSheet = ss.insertSheet('社員マスタ');
    employeeSheet.getRange(1, 1, 1, 2).setValues([['名前', '表示色']]);
    employeeSheet.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#E8E8E8');
    employeeSheet.setFrozenRows(1);
    // サンプルデータ（色パレット）
    var sampleColors = [
      ['サンプル太郎', '#4A90D9'],
      ['サンプル花子', '#E74C3C']
    ];
    employeeSheet.getRange(2, 1, sampleColors.length, 2).setValues(sampleColors);
  }

  // 「設定」シート
  var settingsSheet = ss.getSheetByName('設定');
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet('設定');
    settingsSheet.getRange(1, 1, 1, 2).setValues([['キー', '値']]);
    settingsSheet.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#E8E8E8');
    settingsSheet.setFrozenRows(1);
    var settings = [
      ['DISCORD_BOT_TOKEN', ''],
      ['DISCORD_CHANNEL_ID', ''],
      ['WEB_APP_URL', '']
    ];
    settingsSheet.getRange(2, 1, settings.length, 2).setValues(settings);
    settingsSheet.setColumnWidth(1, 200);
    settingsSheet.setColumnWidth(2, 400);
  }

  // デフォルトの「Sheet1」を削除
  var defaultSheet = ss.getSheetByName('Sheet1') || ss.getSheetByName('シート1');
  if (defaultSheet && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  Logger.log('シートを準備しました');
}

/**
 * トリガーを登録
 */
function setupTriggers() {
  // 既存トリガーを削除（重複防止）
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(trigger) {
    ScriptApp.deleteTrigger(trigger);
  });

  // 土曜 08:00 - 来週スケジュール投稿
  ScriptApp.newTrigger('triggerWeeklyPost')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.SATURDAY)
    .atHour(8)
    .create();

  // 金曜 18:00 - リマインド投稿
  ScriptApp.newTrigger('triggerReminder')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.FRIDAY)
    .atHour(18)
    .create();

  // 日曜 03:00 - 古いデータの削除
  ScriptApp.newTrigger('triggerCleanup')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(3)
    .create();

  Logger.log('トリガーを設定しました');
}

/**
 * 土曜 08:00 に実行: 来週のスケジュール画像を生成＆Discord に投稿
 */
function triggerWeeklyPost() {
  try {
    var nextMonday = getTargetMonday('来週');
    var mondayStr = formatDate(nextMonday);

    updateDiscordSchedule(mondayStr, '来週');
    Logger.log('週次スケジュール投稿完了: ' + mondayStr);
  } catch (e) {
    Logger.log('週次スケジュール投稿エラー: ' + e.message);
  }
}

/**
 * 金曜 18:00 に実行: 未入力者にリマインド
 */
function triggerReminder() {
  try {
    postReminder();
    Logger.log('リマインド投稿完了');
  } catch (e) {
    Logger.log('リマインド投稿エラー: ' + e.message);
  }
}

/**
 * 日曜 03:00 に実行: 2週間前のデータを削除
 */
function triggerCleanup() {
  try {
    var count = cleanupOldData();
    Logger.log('データクリーンアップ完了: ' + count + '行削除');
  } catch (e) {
    Logger.log('クリーンアップエラー: ' + e.message);
  }
}

/**
 * 手動テスト用: 今週のスケジュール画像を生成してDiscordに投稿
 */
function testPostThisWeek() {
  var monday = getTargetMonday('今週');
  var mondayStr = formatDate(monday);
  updateDiscordSchedule(mondayStr, '今週');
}

/**
 * 手動テスト用: 来週のスケジュール画像を生成してDiscordに投稿
 */
function testPostNextWeek() {
  var monday = getTargetMonday('来週');
  var mondayStr = formatDate(monday);
  updateDiscordSchedule(mondayStr, '来週');
}

/**
 * 手動テスト用: PDF を生成してドライブに保存（確認用）
 */
function testGeneratePdf() {
  var monday = getTargetMonday('今週');
  var mondayStr = formatDate(monday);
  var pdfBlob = generateSchedulePdf(mondayStr);
  DriveApp.createFile(pdfBlob);
  Logger.log('PDF をドライブに保存しました: schedule_' + mondayStr + '.pdf');
}

/**
 * セットアップ用: Discord設定を書き込む（実行後に削除してOK）
 */
function writeDiscordConfig() {
  setConfig('DISCORD_WEBHOOK_URL', ''); // ← ここにWebhook URLを入れる
  setConfig('WEB_APP_URL', 'https://script.google.com/macros/s/AKfycbxD_BE3-R8U19K0i772cnvDOlrTC6EGDPyVSOTnZ1thpX8KBgpSNRjIdMKb8-GJmwK5/exec');
  Logger.log('設定を書き込みました');
}

/**
 * テスト用: Discordにテキストメッセージだけ投稿
 */
function testDiscordText() {
  var result = postDiscordMessage('テスト投稿です');
  Logger.log('投稿成功: messageId=' + result.id);
}
