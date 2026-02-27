# 出勤スケジュール管理システム

会社の週間出勤スケジュールを管理する Google Apps Script (GAS) アプリケーション。

## 機能

- **専用入力ページ**: ドラッグ操作で出勤時間帯を選択（PC/スマホ対応）
- **タイムテーブル画像**: Google Slides で自動生成 → PDF 出力
- **Discord 連携**: Bot が自動的にスケジュール画像を投稿・更新
- **自動化**: 週次投稿、リマインド、古いデータの自動削除

## アーキテクチャ

```
ユーザー → GAS Web App (入力) → スプレッドシート → GAS → Google Slides (PDF) → Discord Bot
```

全て GAS + Google サービスで完結。外部サーバー不要。

---

## セットアップ手順

### 1. 前提条件

- [Node.js](https://nodejs.org/) (v18以上) がインストール済み
- Google アカウント
- Discord サーバーの管理権限

### 2. clasp のインストール

```bash
npm install -g @google/clasp
```

### 3. clasp でログイン

```bash
clasp login
```

ブラウザが開くので、Google アカウントでログインして権限を許可。

### 4. スプレッドシートを作成

1. [Google スプレッドシート](https://sheets.google.com) で新しいスプレッドシートを作成
2. スプレッドシートの名前を「出勤スケジュール管理」等にする
3. URLからスプレッドシートIDをコピー
   - `https://docs.google.com/spreadsheets/d/【ここがID】/edit`

### 5. シートを準備

以下の3つのシートを作成:

#### シート「スケジュール」
ヘッダー行（1行目）に以下を入力:

| A | B | C | D | E |
|---|---|---|---|---|
| タイムスタンプ | 名前 | 対象週開始日 | 曜日 | 出勤時間 |

#### シート「社員マスタ」
ヘッダー行 + 社員データを入力:

| A (名前) | B (表示色) |
|----------|-----------|
| 名前 | 表示色 |
| 田中太郎 | #4A90D9 |
| 佐藤花子 | #E74C3C |
| 鈴木一郎 | #2ECC71 |
| ... | ... |

色は HEX カラーコード。おすすめの色例:
- `#4A90D9` (青), `#E74C3C` (赤), `#2ECC71` (緑), `#F39C12` (オレンジ)
- `#9B59B6` (紫), `#1ABC9C` (ティール), `#E67E22` (ダークオレンジ), `#3498DB` (水色)
- `#E91E63` (ピンク), `#00BCD4` (シアン), `#8BC34A` (ライム), `#FF5722` (深赤)

#### シート「設定」

| A (キー) | B (値) |
|----------|--------|
| DISCORD_BOT_TOKEN | （手順7で取得） |
| DISCORD_CHANNEL_ID | （手順8で取得） |
| WEB_APP_URL | （手順10で取得） |

### 6. GAS プロジェクトを作成してデプロイ

```bash
# リポジトリをクローン
git clone https://github.com/YOUR_USERNAME/shift-scheduler.git
cd shift-scheduler

# GAS プロジェクトを作成（スプレッドシートにバインド）
clasp create --type sheets --parentId 【スプレッドシートID】 --rootDir src

# ソースコードをプッシュ
clasp push
```

### 7. Discord Bot を作成

1. [Discord Developer Portal](https://discord.com/developers/applications) にアクセス
2. 「New Application」をクリック → 名前を入力（例: 出勤スケジュールBot）
3. 左メニュー「Bot」→「Add Bot」をクリック
4. 「Reset Token」をクリックしてトークンをコピー
5. **トークンをスプレッドシートの「設定」シートに貼り付け**

#### Bot の権限設定

1. 左メニュー「Bot」→ 以下を有効化:
   - 「MESSAGE CONTENT INTENT」→ ON
2. 左メニュー「OAuth2」→「URL Generator」
3. SCOPES で `bot` にチェック
4. BOT PERMISSIONS で以下にチェック:
   - `Send Messages`
   - `Attach Files`
   - `Manage Messages`
5. 生成された URL をブラウザで開き、bestiee サーバーに Bot を招待

### 8. Discord チャンネルIDを取得

1. Discord の設定 → 「詳細設定」→ 「開発者モード」を ON
2. times_kamei チャンネルを右クリック → 「IDをコピー」
3. スプレッドシートの「設定」シートにチャンネルIDを貼り付け

### 9. GAS の Advanced Service を有効化

1. `clasp open` でGASエディタを開く
2. 左メニュー「サービス」の「+」をクリック
3. 「Google Slides API」を選択して追加

### 10. Web App をデプロイ

1. GAS エディタ → 右上「デプロイ」→「新しいデプロイ」
2. 種類: 「ウェブアプリ」
3. 説明: 「出勤スケジュール入力」
4. 次のユーザーとして実行: 「自分」
5. アクセスできるユーザー: 「全員」（社内メンバーがアクセスできるように）
6. 「デプロイ」をクリック
7. 表示された URL をコピー → スプレッドシートの「設定」シートの `WEB_APP_URL` に貼り付け
8. この URL を Discord チャンネルにピン留めしておくと便利

### 11. トリガーを設定

1. GAS エディタで `Main.js` の `setupTriggers` 関数を選択して実行
2. 初回は権限の承認を求められるので「許可」する

これで以下が自動実行されます:
- **土曜 08:00**: 来週の出勤スケジュール画像を Discord に投稿
- **金曜 18:00**: 未入力者にリマインドを投稿
- **日曜 03:00**: 2週間以上前のデータを削除

### 12. 動作確認

1. Web App URL にアクセスして、入力画面が表示されることを確認
2. 名前を選択、時間帯をドラッグ選択して送信
3. GAS エディタで `testPostThisWeek` を実行 → Discord にスケジュール画像が投稿されることを確認

---

## ファイル構成

```
src/
├── Main.js              # トリガー設定・定期実行
├── Config.js            # 設定値の読み書き
├── SheetManager.js      # スプレッドシート操作
├── ImageGenerator.js    # Google Slides でPDF生成
├── DiscordClient.js     # Discord Bot REST API
├── WebApp.js            # Web App (doGet, include)
├── index.html           # 入力画面
├── stylesheet.html      # CSS
└── javascript.html      # クライアントサイドJS
```

## 更新方法

コードを修正した場合:

```bash
clasp push   # GAS にアップロード
```

Web App を更新した場合は再デプロイが必要:
1. GAS エディタ → 「デプロイ」→「デプロイを管理」
2. 編集アイコン → バージョン「新しいバージョン」→「デプロイ」
