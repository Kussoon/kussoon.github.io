> 2026-12-01 正式採用：ユーザーSafari実機確認済み。PR #827でHTML 1.3.14・正式Excel 1.4.6を同時採用。以下の候補表記は検収時の履歴です。

# 阪神間パン屋マップ・12月最終改訂候補

2026-12-01。従来の採用案20件・確定維持4件を保持し、ユーザー最終改訂指示を反映しました。正式公開・PR #827のマージは行いません。

| 項目 | 現行正式版 | 最終候補 |
|---|---:|---:|
| 通常掲載 | 245 | 250 |
| 参考候補 | 17 | 15 |
| 閉店履歴 | 1 | 1 |
| 管理合計 | 263 | 266 |
| 公開対象 | 262 | 265 |
| 公開対象の公式リンク | 178 | 185 |

新規通常掲載：No.264 パンタジー コープ安倉店、No.265 パンタジー 逆瀬川店、No.266 ブーランジェリー シュシュ。候補番号BR-N-003〜005も履歴に保持。No.243 Bakery Smile・No.252 boulangerie TERAKOYAをB→Aへ変更し、No.243住所を伊丹5-11-3へ整合しました。既存ID・unified_keyは全件保持し、欠番再利用なし。

座標は国土地理院住所検索を使用し、取得レスポンス・URL・精度を [coordinate-evidence.json](coordinate-evidence.json) に保存。新規3件とNo.243に反映。逆瀬川店は街区付近、他は住所付近で、入口未確認です。掲載条件の追加は行っていません。BAKEY’Sは旧所在地のまま、移転予定の注記を保持し、新所在地を営業中と扱いません。

No.215は公式名称確定・同名のため変更不要。No.135はユーザーが公式Instagram閉店告知を確認済み・閉店履歴維持。No.147 FLAX芦屋、No.48 パンネル西宮店はユーザー確認済み・既存掲載維持。これら4件を疑義・未解決案件には含めません。

109検収項目：従来採用案20、確定維持4、今回ユーザー承認反映6（店舗追加3・区分変更2・住所修正1）、次回引継ぎ79。過去の保留履歴はExcelに保持し、解消した判定との関係を記録。

## 成果物

- [判定一覧](decisions.md)・[CSV](decisions.csv)
- [改訂候補Excel](five-city-master-v1.4.6-candidate-20261201.xlsx)：全11シート・既存履歴保持
- [同期CSV](five-city-master-v1.4.6-candidate-20261201.csv)・[候補manifest](manifest.candidate.json)
- [変更一覧](changes.csv)・[新規店舗データ](new-stores.json)
- [次回引継ぎ](unresolved.md)・[根拠補足](evidence-notes.md)・[既存リンク178件の取得記録](existing-links.csv)
- [直接照合結果](validation.json)・[画面検証の範囲](browser-report.md)

検証HTMLは `v2/verification/bread-integration/20261201/index.html`。検証ページだけを別PRで公開し、noindex,nofollow,noarchiveを設定。サイトマップ・一般向けナビには追加しません。公開実績は preview-publication.md に記録します。

正式マスター・本番HTML・正式manifestは変更しません。検証ページの公開と正式採用は別です。iPhone Safari実機はユーザー確認待ちです。

検証コマンド：`python v2/tests/verify-bread-december-20261201.py`、`node v2/tests/verify-bread-december-filter-20261201.mjs`。ExcelはArtifact Toolによる編集後、既存の未変更ZIP部品を保全して保存します。再生成は scripts/bread のbuild・packageスクリプトを使用。編集定義はworkbook-edits.json。現行アプリJSはNo.243の地図検索住所文字列の整合だけを除き保持、クラスタ解除zoom14も保持。

正式正本は ../../masters/five-city-master-v1.4.6-20261201.xlsx 。次回は [1月引継ぎ](JANUARY-2027-HANDOFF.md) を使用してください。
