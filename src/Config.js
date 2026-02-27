/**
 * 「設定」シートから設定値を読み書きする
 */

function getConfigSheet_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName('設定');
}

function getConfig(key) {
  var sheet = getConfigSheet_();
  var data = sheet.getDataRange().getValues();
  for (var i = 0; i < data.length; i++) {
    if (data[i][0] === key) {
      return data[i][1];
    }
  }
  return null;
}

function setConfig(key, value) {
  var sheet = getConfigSheet_();
  var data = sheet.getDataRange().getValues();
  for (var i = 0; i < data.length; i++) {
    if (data[i][0] === key) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value]);
}

function getDiscordBotToken() {
  return getConfig('DISCORD_BOT_TOKEN');
}

function getDiscordChannelId() {
  return getConfig('DISCORD_CHANNEL_ID');
}
