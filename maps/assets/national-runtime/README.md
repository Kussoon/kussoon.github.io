# 全国市区町村マップ：公開用ランタイム

このディレクトリは正式公開ページ `/maps/national-municipalities.html` が読み込む JavaScript/CSS と表示用メタデータの置き場所です。

- 原本は `v2/` 内に作成されたものですが、本番公開ページからの依存を段階的に解消するため、ファイル内容を変更せず複製しました。
- `/maps/prefecture-overview-label-preview.html` も現時点ではこのランタイムを参照します。
- 地図本体のデータ（`/v2/data/national/`、`/v2/data/offices/`）は容量・他リポジトリ依存のため次の工程で移します。
- 他リポジトリ（とくに `Kussoon/hyogo`）が旧 `/v2/` を使用しています。参照を完全に切り替えるまで旧ファイルを削除してはいけません。
- 本PRは段階的移行用で、`v2/` の元ファイルを削除しません。まず表示検証と他リポジトリの参照調査を行ってください。
- `progressive-geometry.worker.js` は同じディレクトリの `progressive-geometry.js` を `importScripts` で読み込みます。両方を同じ位置に置きます。

移行対象のファイル数：26。コード・データの内容は既存Git blobを再利用しており、変更は公開HTMLの参照先だけです。
