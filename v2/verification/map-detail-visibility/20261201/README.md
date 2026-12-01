# 地図の吹き出し「詳細」表示位置の修正・検証版

当初V2で検証し、2026年12月1日にユーザーが両マップの正式反映を承認。お菓子Version 1.0.12、パン屋Version 1.3.15へ反映します。店舗データ・掲載判定・座標・CSSは変更しません。

- [お菓子 v1.0.12検証版](https://kussoon.com/v2/verification/map-detail-visibility/20261201/sweets.html)
- [パン屋 比較用検証版](https://kussoon.com/v2/verification/map-detail-visibility/20261201/bread.html)

両HTMLにnoindex,nofollow。正式導線・サイトマップへ追加せず、店舗データを変えず正式版へ同じ修正を反映します。

## 原因と変更

現行のshowDetailは詳細欄を表示しますが、自動スクロールが`window.innerWidth < 1000`の場合だけでした。PCで地図を見ながら吹き出しの詳細を押すと、詳細欄が画面外に開き、反応がないように見えます。

変更はお菓子で`if(fromSweetPreview || window.innerWidth < 1000)`、パン屋で`if(fromBreadPreview || window.innerWidth < 1000)`の1条件のみ。吹き出しからの詳細は全画面幅で詳細欄へスクロールし、スマホの既存動作とPCの通常一覧選択の動作は維持します。地図に戻る際の地図中心・ズーム・選択済み吹き出しのスクロール位置を保持する既存処理も変更しません。

## 検証

`v2/tests/map-detail-visibility.browser.cjs`でChromium/WebKit、単独/複数店舗、1366・1000・999・428・375px、ライト/ダークを検証します。詳細欄のDOM表示だけでなく、画面内に入ったことをboundingClientRectで検証します。地図への復帰は中心位置（1表示ピクセル以内）・ズーム・吹き出し内スクロール位置と、地図が画面内へ戻ったことを検証します。背景タイルはテストで取得せず、実Leaflet/MarkerClusterと固定版CSSを利用します。

元データの比較基準はmainコミット`1992b742a5a920bb925dd48d06d59d5118035540`。お菓子435レコード、パン屋266管理レコードのJSON本文をバイト単位で保持します。

テストは既存の`v2/tests/browser`のPlaywrightを利用。`KUSSOON_SWEETS_FIXTURES`に既存CIと同じLeaflet/MarkerClusterの5ファイルを置いたディレクトリ、`KUSSOON_BROWSER_ARTIFACTS`に出力先を指定して実行します。任意で`KUSSOON_MAP_DETAIL_BASELINE_DIR`に修正前HTML2枚を渡すと、旧PCの画面外表示と旧スマホの画面内表示も再現します。指定しなければ検証版の回帰検証のみを実行します。

会社PCではV2を確認できないため、ユーザーが追加実機確認を省略して両正式版への反映を明示的に承認しました。

## 確認結果

ChromiumとWebKitで合計40画面条件（修正版32、旧版再現8）を実行し全通過。各条件で単独・複数店舗の詳細と復帰を確認し、詳細ボタン計80ケースを検証。旧PCでは詳細上端が約1700～2300px下に残ることを再現し、候補では約90～175pxの画面内へ移動。旧スマホの動作を維持。

前回のテストは詳細欄がDOM上で開くことだけを確認しており、PCで画面内に入ったことの確認が不足していました。今回の回帰テストでは表示領域内の座標を必須検査にしています。結果の全条件はverification.jsonを参照。正式公開でも店舗データ・掲載判定は変更しません。

正式URL：https://kussoon.com/maps/unified-sweets-map.html ／ https://kussoon.com/maps/unified-bread-map.html 。Excel正本の変更はありません。
