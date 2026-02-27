/**
 * Discord Bot REST API 連携
 * Gateway (WebSocket) は使用せず、HTTP REST API のみで動作
 */

var DISCORD_API_BASE = 'https://discord.com/api/v10';

/**
 * Discord にメッセージ（テキストのみ）を投稿
 * @param {string} content - メッセージ本文
 * @returns {Object} Discord API レスポンス (message object)
 */
function postDiscordMessage(content) {
  var url = DISCORD_API_BASE + '/channels/' + getDiscordChannelId() + '/messages';

  var options = {
    method: 'post',
    headers: {
      'Authorization': 'Bot ' + getDiscordBotToken(),
      'Content-Type': 'application/json'
    },
    payload: JSON.stringify({ content: content }),
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var result = JSON.parse(response.getContentText());

  if (response.getResponseCode() >= 400) {
    throw new Error('Discord API エラー: ' + response.getContentText());
  }

  return result;
}

/**
 * Discord にファイル付きメッセージを投稿
 * @param {string} content - メッセージ本文
 * @param {Blob} fileBlob - 添付ファイル
 * @returns {Object} Discord API レスポンス (message object)
 */
function postDiscordMessageWithFile(content, fileBlob) {
  var url = DISCORD_API_BASE + '/channels/' + getDiscordChannelId() + '/messages';

  var payload = {
    'payload_json': JSON.stringify({ content: content }),
    'files[0]': fileBlob
  };

  var options = {
    method: 'post',
    headers: {
      'Authorization': 'Bot ' + getDiscordBotToken()
    },
    payload: payload,
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var result = JSON.parse(response.getContentText());

  if (response.getResponseCode() >= 400) {
    throw new Error('Discord API エラー: ' + response.getContentText());
  }

  return result;
}

/**
 * Discord のメッセージを削除
 * @param {string} messageId - 削除するメッセージID
 */
function deleteDiscordMessage(messageId) {
  if (!messageId) return;

  var url = DISCORD_API_BASE + '/channels/' + getDiscordChannelId() + '/messages/' + messageId;

  var options = {
    method: 'delete',
    headers: {
      'Authorization': 'Bot ' + getDiscordBotToken()
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);

  // 404 (既に削除済み) は無視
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

  // メッセージIDを保存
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
