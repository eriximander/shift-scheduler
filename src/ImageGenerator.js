/**
 * Google Slides でタイムテーブル画像（PDF）を生成する
 *
 * レイアウト:
 *   - 横軸: 月〜日（7列）
 *   - 縦軸: 6:00〜20:00（14行）
 *   - ブロック: 各社員の出勤時間帯を色付きの矩形で表示
 *   - 同時間帯に複数人 → 列幅を等分して横に並べる
 */

// スライドのサイズ（ポイント単位: 1pt = 1/72 inch）
var SLIDE_WIDTH = 720;   // 10 inch
var SLIDE_HEIGHT = 540;  // 7.5 inch

// レイアウト定数
var MARGIN_LEFT = 50;
var MARGIN_TOP = 60;
var MARGIN_RIGHT = 10;
var MARGIN_BOTTOM = 10;
var HEADER_HEIGHT = 30;
var TIME_LABEL_WIDTH = 45;

var DAYS = ['月', '火', '水', '木', '金', '土', '日'];
var START_HOUR = 6;
var END_HOUR = 20;
var TOTAL_HOURS = END_HOUR - START_HOUR;

// 色定数
var COLOR_HEADER_BG = '#2C3E50';
var COLOR_HEADER_TEXT = '#FFFFFF';
var COLOR_GRID_LINE = '#DEE2E6';
var COLOR_TIME_TEXT = '#666666';
var COLOR_TITLE_TEXT = '#2C3E50';

/**
 * 指定週のスケジュール画像を PDF Blob として生成
 * @param {string} mondayStr - "YYYY-MM-DD"
 * @returns {Blob} PDF blob
 */
function generateSchedulePdf(mondayStr) {
  var scheduleData = getScheduleForWeek(mondayStr);
  var colorMap = getEmployeeColorMap();

  // 日付ラベル生成
  var monday = new Date(mondayStr + 'T00:00:00');
  var dayLabels = DAYS.map(function(d, i) {
    var date = new Date(monday);
    date.setDate(date.getDate() + i);
    var m = date.getMonth() + 1;
    var day = date.getDate();
    return d + ' ' + m + '/' + day;
  });

  // データを構造化: { "月": { 9: ["田中", "佐藤"], 10: [...] }, ... }
  var grid = {};
  DAYS.forEach(function(d) {
    grid[d] = {};
    for (var h = START_HOUR; h < END_HOUR; h++) {
      grid[d][h] = [];
    }
  });

  scheduleData.forEach(function(entry) {
    entry.hours.forEach(function(h) {
      if (grid[entry.day] && grid[entry.day][h] !== undefined) {
        grid[entry.day][h].push(entry.name);
      }
    });
  });

  // 各曜日の最大同時人数を計算（列幅の決定に使用）
  var maxPeoplePerDay = {};
  DAYS.forEach(function(d) {
    var max = 0;
    for (var h = START_HOUR; h < END_HOUR; h++) {
      max = Math.max(max, grid[d][h].length);
    }
    maxPeoplePerDay[d] = max;
  });

  // 各人物のブロック（連続時間帯をまとめる）を生成
  var personBlocks = buildPersonBlocks(scheduleData);

  // Google Slides を作成
  var presentation = SlidesApp.create('schedule_temp_' + mondayStr);
  var slide = presentation.getSlides()[0];

  // スライドサイズ設定
  presentation.setPageSize(SLIDE_WIDTH, SLIDE_HEIGHT);

  // 既存要素をクリア
  slide.getPageElements().forEach(function(elem) {
    elem.remove();
  });

  // レイアウト計算
  var gridLeft = MARGIN_LEFT + TIME_LABEL_WIDTH;
  var gridTop = MARGIN_TOP + HEADER_HEIGHT;
  var gridWidth = SLIDE_WIDTH - gridLeft - MARGIN_RIGHT;
  var gridHeight = SLIDE_HEIGHT - gridTop - MARGIN_BOTTOM;
  var colWidth = gridWidth / 7;
  var rowHeight = gridHeight / TOTAL_HOURS;

  // タイトル
  var sundayDate = new Date(monday);
  sundayDate.setDate(sundayDate.getDate() + 6);
  var titleText = formatDate(monday) + ' 〜 ' + formatDate(sundayDate) + ' 出勤スケジュール';
  var titleShape = slide.insertShape(SlidesApp.ShapeType.TEXT_BOX, MARGIN_LEFT, 10, SLIDE_WIDTH - MARGIN_LEFT * 2, 40);
  var titleTf = titleShape.getText();
  titleTf.setText(titleText);
  titleTf.getTextStyle().setFontSize(14).setBold(true).setForegroundColor(COLOR_TITLE_TEXT);
  titleTf.getTextStyle().setFontFamily('Noto Sans JP');
  titleTf.getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);

  // ヘッダー行（曜日）
  for (var di = 0; di < 7; di++) {
    var hx = gridLeft + di * colWidth;
    var headerShape = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, hx, MARGIN_TOP, colWidth, HEADER_HEIGHT);
    headerShape.getFill().setSolidFill(COLOR_HEADER_BG);
    headerShape.getBorder().setTransparent();
    var htf = headerShape.getText();
    htf.setText(dayLabels[di]);
    htf.getTextStyle().setFontSize(9).setBold(true).setForegroundColor(COLOR_HEADER_TEXT);
    htf.getTextStyle().setFontFamily('Noto Sans JP');
    htf.getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);
  }

  // 時間ラベル列ヘッダー
  var cornerShape = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, MARGIN_LEFT, MARGIN_TOP, TIME_LABEL_WIDTH, HEADER_HEIGHT);
  cornerShape.getFill().setSolidFill('#34495E');
  cornerShape.getBorder().setTransparent();
  var ctf = cornerShape.getText();
  ctf.setText('時間');
  ctf.getTextStyle().setFontSize(8).setBold(true).setForegroundColor(COLOR_HEADER_TEXT);
  ctf.getTextStyle().setFontFamily('Noto Sans JP');
  ctf.getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);

  // 時間ラベル + 横罫線
  for (var hi = 0; hi < TOTAL_HOURS; hi++) {
    var hy = gridTop + hi * rowHeight;
    var hour = START_HOUR + hi;

    // 時間ラベル
    var timeLabelShape = slide.insertShape(SlidesApp.ShapeType.TEXT_BOX, MARGIN_LEFT, hy, TIME_LABEL_WIDTH, rowHeight);
    var tlTf = timeLabelShape.getText();
    tlTf.setText(hour + ':00');
    tlTf.getTextStyle().setFontSize(7).setForegroundColor(COLOR_TIME_TEXT);
    tlTf.getTextStyle().setFontFamily('Noto Sans JP');
    tlTf.getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);

    // 横罫線
    var line = slide.insertLine(
      SlidesApp.LineCategory.STRAIGHT,
      gridLeft, hy, gridLeft + gridWidth, hy
    );
    line.getLineFill().setSolidFill(COLOR_GRID_LINE);
    line.setWeight(0.5);
  }

  // 最下部の罫線
  var bottomY = gridTop + TOTAL_HOURS * rowHeight;
  var bottomLine = slide.insertLine(
    SlidesApp.LineCategory.STRAIGHT,
    gridLeft, bottomY, gridLeft + gridWidth, bottomY
  );
  bottomLine.getLineFill().setSolidFill(COLOR_GRID_LINE);
  bottomLine.setWeight(0.5);

  // 縦罫線
  for (var ci = 0; ci <= 7; ci++) {
    var cx = gridLeft + ci * colWidth;
    var vline = slide.insertLine(
      SlidesApp.LineCategory.STRAIGHT,
      cx, gridTop, cx, bottomY
    );
    vline.getLineFill().setSolidFill(COLOR_GRID_LINE);
    vline.setWeight(0.5);
  }

  // 出勤ブロックを描画
  drawPersonBlocks(slide, personBlocks, colorMap, grid, gridLeft, gridTop, colWidth, rowHeight);

  // PDF としてエクスポート
  presentation.saveAndClose();
  var file = DriveApp.getFileById(presentation.getId());
  var pdfBlob = file.getAs('application/pdf');
  pdfBlob.setName('schedule_' + mondayStr + '.pdf');

  // 一時ファイルを削除
  file.setTrashed(true);

  return pdfBlob;
}

/**
 * 各人物の連続時間ブロックを構築
 * 例: 田中 月 [9,10,11,14,15] → [{start:9, end:12}, {start:14, end:16}]
 */
function buildPersonBlocks(scheduleData) {
  var blocks = []; // [{ name, day, startHour, endHour }]

  scheduleData.forEach(function(entry) {
    var hours = entry.hours.slice().sort(function(a, b) { return a - b; });
    if (hours.length === 0) return;

    var blockStart = hours[0];
    var prev = hours[0];

    for (var i = 1; i < hours.length; i++) {
      if (hours[i] !== prev + 1) {
        blocks.push({ name: entry.name, day: entry.day, startHour: blockStart, endHour: prev + 1 });
        blockStart = hours[i];
      }
      prev = hours[i];
    }
    blocks.push({ name: entry.name, day: entry.day, startHour: blockStart, endHour: prev + 1 });
  });

  return blocks;
}

/**
 * 出勤ブロックをスライドに描画
 */
function drawPersonBlocks(slide, blocks, colorMap, grid, gridLeft, gridTop, colWidth, rowHeight) {
  // 曜日ごとにブロックをグループ化
  var blocksByDay = {};
  DAYS.forEach(function(d) { blocksByDay[d] = []; });
  blocks.forEach(function(b) {
    if (blocksByDay[b.day]) {
      blocksByDay[b.day].push(b);
    }
  });

  DAYS.forEach(function(day, dayIdx) {
    var dayBlocks = blocksByDay[day];
    if (dayBlocks.length === 0) return;

    // 各時間帯にいる人のリストを作成し、列位置を決定
    var assignments = assignColumns(dayBlocks, grid[day]);
    var totalCols = assignments.totalColumns;

    dayBlocks.forEach(function(block) {
      var colIndex = assignments.blockColumn[block.name + '_' + block.startHour];
      if (colIndex === undefined) colIndex = 0;

      var blockColWidth = colWidth / Math.max(totalCols, 1);
      var x = gridLeft + dayIdx * colWidth + colIndex * blockColWidth;
      var y = gridTop + (block.startHour - START_HOUR) * rowHeight;
      var w = blockColWidth - 1; // 1ptの隙間
      var h = (block.endHour - block.startHour) * rowHeight;

      var color = colorMap[block.name] || '#4A90D9';

      // ブロック矩形
      var rect = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, x, y, w, h);
      rect.getFill().setSolidFill(color);
      rect.getBorder().setTransparent();

      // 名前テキスト
      var tf = rect.getText();
      tf.setText(block.name);
      var fontSize = Math.min(8, Math.max(5, blockColWidth / 5));
      tf.getTextStyle().setFontSize(fontSize).setForegroundColor('#FFFFFF').setBold(true);
      tf.getTextStyle().setFontFamily('Noto Sans JP');
      tf.getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);
    });
  });
}

/**
 * ブロックの列位置を決定（重なりを考慮）
 */
function assignColumns(dayBlocks, dayGrid) {
  // 各時間帯にいる人を確認して最大同時人数を取得
  var maxCols = 0;
  for (var h = START_HOUR; h < END_HOUR; h++) {
    maxCols = Math.max(maxCols, (dayGrid[h] || []).length);
  }

  // 各人物に列番号を割り当て
  // 同じ人物が複数ブロックを持つ場合は同じ列を使う
  var personColumn = {};
  var nextCol = 0;
  var blockColumn = {};

  // 開始時刻でソート
  dayBlocks.sort(function(a, b) { return a.startHour - b.startHour; });

  dayBlocks.forEach(function(block) {
    if (personColumn[block.name] === undefined) {
      personColumn[block.name] = nextCol;
      nextCol++;
    }
    blockColumn[block.name + '_' + block.startHour] = personColumn[block.name];
  });

  return {
    totalColumns: Math.max(nextCol, 1),
    blockColumn: blockColumn
  };
}
