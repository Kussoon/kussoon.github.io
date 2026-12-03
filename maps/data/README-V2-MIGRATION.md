# 全国市区町村マップ：データ依存のV2外移行（第2段階）

このディレクトリは、正式公開の全国マップが実際に参照している地図データの置き場所です。

- コピー件数：106 件、コピー元合計：226304403 bytes（Git blobをそのまま再利用）
- 都道府県47件のTopologyを `v2/data/national/2026-common/national-2026-pilot/manifest.json` に基づいて選択し、同じディレクトリ構造で配置
- 全国俯瞰データとmanifestも複製
- `2026-shared-preview/` に存在する共通境界のデータ7件を複製
- `v2/data/offices/` の庁舎情報JSON48件とREADME1件を複製
- 読み仮名ファイル `municipality-readings-all-source.json` を複製
- `v2/data/national/2026-common/` 内の未参照試作用16件（168331073 bytes）は対象外

本PRは `chore/migrate-v2-national-runtime-20261203` を基点とした**積み重ねPR**です。親PRの検証が必要です。

## 絶対に行わないこと
- `main` への無検証マージ、旧V2データの削除
- 旧データを参照する `Kussoon/hyogo` など別リポジトリの互換性破壊
- 内容の再生成・変更（全データは元のGit blob SHAを再利用）

## 検証
- manifest中の全47都道府県ファイル、新URL、全国俯瞰データ、庁舎情報JSON48件、読み仮名、共有境界の配信を確認
- 全国マップで全都道府県、境界・色・地名・検索・クイズ・役所・ズーム・全画面をブラウザとiPhone Safariで確認
- 別リポジトリの旧パスをすべて新パスに移した後に、V2旧データを削除するための別PRを作る

**容量注意**：旧データの複製を維持したままマージするとデプロイ成果物が大きくなります。公開用成果物1GBというGitHub Pages上限の余裕を確認すること。
