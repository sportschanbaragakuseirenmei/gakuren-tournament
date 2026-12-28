# 学連トーナメント

スポーツチャンバラ学生連盟の大会で使う、トーナメント表とリーグ表の作成・進行アプリです。

- 画面：`index.html`（1ファイル）。`?court=3` を付けて開くと、3コートの入力画面が出ます。
- 選手名と結果は Firebase Realtime Database に保存し、このリポジトリには入れません。
- `database.rules.json`：データベースのルール（運営とコート係のログインだけが読み書きできる）。
- `src/`：元のプログラム。`firebase` をnpmで入れ、`FB_SDK` にその場所、`fb/config.json` に接続先を置いて `node build.js` を実行します。
