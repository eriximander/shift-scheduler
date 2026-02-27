/**
 * Discord Webhook 連携
 * GAS の UrlFetchApp から Discord Bot API は IP 制限で使えないため、
 * Webhook を使用してメッセージを投稿する
 */

/**
 * Webhook URL を取得
 */
function getWebhookUrl() {
  return getConfig('DISCORD_WEBHOOK_URL');
}

/**
 * Discord にメッセージ（テキストのみ）を投稿
 * @param {string} content - メッセージ本文
 * @returns {Object} Discord API レスポンス
 */
function postDiscordMessage(content) {
  var url = getWebhookUrl() + '?wait=true';

  var options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ content: content }),
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var responseCode = response.getResponseCode();
  var responseText = response.getContentText();

  Logger.log('Discord Webhook応答: code=' + responseCode);

  if (responseCode >= 400) {
    throw new Error('Discord Webhook エラー (HTTP ' + responseCode + '): ' + responseText);
  }

  return JSON.parse(responseText);
}

/**
 * Discord にファイル付きメッセージを投稿
 * @param {string} content - メッセージ本文
 * @param {Blob} fileBlob - 添付ファイル
 * @returns {Object} Discord API レスポンス
 */
function postDiscordMessageWithFile(content, fileBlob) {
  var url = getWebhookUrl() + '?wait=true';

  var payload = {
    'payload_json': JSON.stringify({ content: content }),
    'file': fileBlob
  };

  var options = {
    method: 'post',
    payload: payload,
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var responseCode = response.getResponseCode();
  var responseText = response.getContentText();

  Logger.log('Discord Webhook応答(file): code=' + responseCode);

  if (responseCode >= 400) {
    throw new Error('Discord Webhook エラー (HTTP ' + responseCode + '): ' + responseText);
  }

  return JSON.parse(responseText);
}

/**
 * Webhook のメッセージを削除
 * @param {string} messageId - 削除するメッセージID
 */
function deleteDiscordMessage(messageId) {
  if (!messageId) return;

  var url = getWebhookUrl() + '/messages/' + messageId;

  var options = {
    method: 'delete',
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);

  if (response.getResponseCode() >= 400 && response.getResponseCode() !== 404) {
    Logger.log('Discord メッセージ削除エラー: ' + response.getContentText());
  }
}

/**
 * スケジュール画像を Discord に投稿（旧メッセージは削除して差し替え）
 * @param {string} mondayStr - "YYYY-MM-DD"
 * @param {string} weekType - "今週" or "来週"
 */
function updateDiscordSchedule(mondayStr, weekType) {
  // PDF 生成
  var pdfBlob = generateSchedulePdf(mondayStr);

  // 旧メッセージを削除
  var msgIdKey = 'MSG_ID_' + mondayStr;
  var oldMessageId = getConfig(msgIdKey);
  if (oldMessageId) {
    deleteDiscordMessage(oldMessageId);
  }

  // 新しいメッセージを投稿
  var monday = new Date(mondayStr + 'T00:00:00');
  var sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  var content = '📅 **' + formatDate(monday) + ' 〜 ' + formatDate(sunday) + ' の出勤スケジュール**';

  var result = postDiscordMessageWithFile(content, pdfBlob);

  // メッセージIDを保存（次回更新時に削除するため）
  setConfig(msgIdKey, result.id);
}

/**
 * リマインドメッセージを Discord に投稿
 */
function postReminder() {
  var nextMonday = getTargetMonday('来週');
  var mondayStr = formatDate(nextMonday);

  // 未入力者を取得
  var unsubmitted = getUnsubmittedEmployees(mondayStr);

  if (unsubmitted.length === 0) {
    return; // 全員入力済み
  }

  var webAppUrl = getConfig('WEB_APP_URL') || '（URLは設定シートに入力してください）';

  var content = '📢 **来週の出勤スケジュール入力のお願い**\n\n';
  content += '以下のメンバーはまだ来週分を入力していません:\n';
  content += unsubmitted.map(function(name) { return '• ' + name; }).join('\n');
  content += '\n\n入力はこちらから: ' + webAppUrl;

  postDiscordMessage(content);
}
