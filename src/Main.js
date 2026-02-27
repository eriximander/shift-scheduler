/**
 * メインエントリポイント
 * トリガー設定と各種定期実行関数
 */

/**
 * 初回セットアップ: 全トリガーを登録
 * GAS エディタから手動で1回実行する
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
