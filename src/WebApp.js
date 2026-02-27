/**
 * Web App エントリポイント
 */

function doGet() {
  try {
    var template = HtmlService.createTemplateFromFile('index');
    return template.evaluate()
      .setTitle('出勤スケジュール入力')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (e) {
    return HtmlService.createHtmlOutput('<h1>エラー</h1><p>' + e.message + '</p>');
  }
}

/**
 * HTMLテンプレート内で他のHTMLファイルをインクルードする
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * クライアントから呼ばれる: 社員名一覧を返す
 */
function getEmployeeNamesForClient() {
  return getEmployeeNames();
}

/**
 * クライアントから呼ばれる: スケジュールを保存し、Discord に反映
 */
function submitScheduleFromClient(name, weekType, schedule) {
  var mondayStr = saveSchedule(name, weekType, schedule);

  // Discord に画像を再投稿（非同期的に実行）
  try {
    updateDiscordSchedule(mondayStr, weekType);
  } catch (e) {
    Logger.log('Discord更新エラー: ' + e.message);
  }

  return { success: true, weekStart: mondayStr };
}

/**
 * クライアントから呼ばれる: 既存の入力データを取得（編集用）
 */
function getExistingScheduleForClient(name, weekType) {
  var monday = getTargetMonday(weekType);
  var mondayStr = formatDate(monday);
  var data = getScheduleForWeek(mondayStr);

  var schedule = {};
  for (var i = 0; i < data.length; i++) {
    if (data[i].name === name) {
      schedule[data[i].day] = data[i].hours;
    }
  }

  return schedule;
}
