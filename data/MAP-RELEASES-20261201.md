# 阪神間のパン屋・お菓子マップとExcel正本（2026年12月1日）

この記録は正式公開済みの版と次回監査用正本の対応を固定します。HTMLや店舗データを再変更するPRではありません。

| 対象 | 正式版 | 保存場所・取得先 |
|---|---|---|
| パン屋マップ | 1.3.17 | [公開ページ](https://kussoon.com/maps/unified-bread-map.html) / [公開済みソース](https://github.com/Kussoon/kussoon.github.io/blob/66d0d308c2e9ec2517e342eb12a1f0de5a2075ec/maps/unified-bread-map.html) |
| パン屋Excel | 1.4.7 | [公開正本を取得](bread/masters/five-city-master-v1.4.7-20261201.xlsx) |
| お菓子マップ | 1.0.14 | [公開ページ](https://kussoon.com/maps/unified-sweets-map.html) / [公開済みソース](https://github.com/Kussoon/kussoon.github.io/blob/66d0d308c2e9ec2517e342eb12a1f0de5a2075ec/maps/unified-sweets-map.html) |
| お菓子Excel | 0.4.4 | [公開正本を取得](sweets/masters/kussoon-sweets-common-master-v0.4.4-20261201.xlsx) |

パン屋の管理資料は一度所有者限定へ移行しましたが、今回のユーザー指示により最新版Excel1.4.7のみ再公開します。旧版・CSV・内部監査資料は所有者限定保管を維持します。[パン屋管理資料（所有者限定）](https://chatgpt.com/library?file_id=libfile_773bf1a6e1388191a951d56fcf5ca878&account_id=personal)。過去のGitコミット・旧ブランチ・PR参照は未削除です。今回公開する最新版Excel2点については、非公開化・履歴削除の対象から外します。

お菓子Excelのファイル名は `kussoon-sweets-common-master-v0.4.4-20261201.xlsx`。今回のユーザー指示により、この最新版Excel本体を公開GitHubへ追加します。管理CSV・内部監査資料の保管範囲は変更しません。

## 最新版Excel2点の公開（今回のPR）

ユーザーの明示指示により、パン屋Excel1.4.7とお菓子Excel0.4.4の本体を公開GitHubへ追加します。公開リポジトリのPRブランチにあるExcelは、マージ前でも誰でも閲覧・ダウンロードできます。公開サイトのExcel取得先はマージ後に反映されます。このPRではマージしません。

パン屋マップ1.3.17とお菓子マップ1.0.14は現在も公開中で、両HTMLを変更しません。両Excelの内容・ハッシュ・全シート・店舗ID・座標・調査履歴も変更しません。今回公開する管理ファイルは上表の最新版2点のみです。

## SHA-256

| 対象 | SHA-256 |
|---|---|
| パン屋HTML 1.3.17 | `821e3bb04ec7c92dd1badb3c62d7a98a588dcdc5f8107d860bc113ce928590ff` |
| パン屋Excel 1.4.7 | `9c3aa0da73256c6e3a7628701d83b44b775e1334f508be2232fed3aa2190ee33` |
| お菓子HTML 1.0.14 | `c39e3dca5fdf34ae64b10bd9e5c25d81df38f01e82f92d928f96539082ce425a` |
| お菓子Excel 0.4.4 | `7ef73cf4ba2f46a071ff697b11780afd5b20d24b28167d41fe30c6eac673987d` |

## 件数と更新内容

- パン屋：管理266件、公開256件（通常250・参考6）。掲載除外9件と既存閉店履歴1件は別管理。No.120イオン西宮門戸店は参考候補を維持。指定9件のID・座標・調査記録・除外履歴を保持し、古い情報だけで再掲載しません。
- お菓子：管理518件、HTML登録435件（通常364・参考71）。初期表示392件と非表示43件の従来条件を維持。正本v0.4.4の内容・ハッシュと全店舗データは不変です。
- 両マップの全店舗詳細で「ピンの位置」項目を表示しません。お菓子の参考候補案内文に残る位置精度・店舗入口の説明も削除し、住所未確定の注意と掲載理由は維持しました。
- 管理用の座標・位置精度・取得元・調査記録を保持し、地図の座標は変更していません。
- 市別旧ページは統合マップへの案内で、旧店舗一覧と当該詳細項目の残存はありません。独立ページがない市への新規ページ作成は行っていません。

## 検証と正式公開の記録

パン屋の正式反映は [d3bd98b](https://github.com/Kussoon/kussoon.github.io/commit/d3bd98ba6bd3c798260af6f6e4a9eacd8ca0b606)、お菓子は [66d0d30](https://github.com/Kussoon/kussoon.github.io/commit/66d0d308c2e9ec2517e342eb12a1f0de5a2075ec)。ユーザー指示により正式公開済みです。

- パン屋：Excel11シート・CSV・HTML・manifestの全件照合、ID重複0件、既存ID・全座標・調査記録の保全を確認。[除外履歴と報告（所有者限定）](https://chatgpt.com/library?file_id=libfile_773bf1a6e1388191a951d56fcf5ca878&account_id=personal)。
- お菓子：店舗データ435件のJSONが1.0.13と完全一致し、Excel v0.4.4のハッシュを確認。通常364件・参考71件の詳細を直接描画して位置説明が表示されないことを確認。
- 各マップともChromium/WebKit、PC1366px・iPhone14 Plus相当414px・SE3相当375px、ライト/ダークの計12条件を通過。検索・絞り込み・詳細・地図に戻る・ズームの既存動作を確認しました。
- 正式公開後にHTML・manifest等のHTTP200と検証済みファイルのSHA-256一致を確認。WebKitのPC幅・スマホ幅でも公開後の動作を確認しました。
- 今回改訂のiPhone実機確認は実施していません。過去版の実機確認と区別します。

## 次回監査

2027年1月監査の正本はパン屋v1.4.7、お菓子v0.4.4。開始時に [パン屋manifest](bread/manifest.json) と [お菓子manifest](sweets/manifest.json) の最新版を照合してください。[パン屋の1月引き継ぎ（所有者限定）](https://chatgpt.com/library?file_id=libfile_773bf1a6e1388191a951d56fcf5ca878&account_id=personal) と、お菓子の所有者限定監査資料を参照します。詳細欄の位置項目を再表示しないでください。

## 管理資料の公開停止とPRへの反映（過去の対応）

以下はPR #831までの履歴です。最新版2点の現在の公開範囲は、上記「最新版Excel2点の公開」に従います。

2026年12月1日のユーザー指示に基づき、パン屋Excelも所有者限定保管へ移行しました。正本v1.4.7の内容・ハッシュ・11シートは変更していません。旧版・CSV・採否・座標監査・掲載除外履歴・1月引き継ぎと、西宮の旧Excelを含む36ファイルを非公開アーカイブに保全しています。

- 現行mainから管理ファイル33点を撤去し、西宮リポジトリの旧パン屋Excelも撤去しました。
- 確認した旧Excel・CSVの公開URLはHTTP404です。公開マップはHTTP200、HTMLのSHA-256は移行前と一致し、店舗数・座標・操作仕様を維持しています。
- README・manifest・この公開版記録・PR本文の取得先は所有者限定リンクに更新済みです。今後の公開PRにも管理ファイル本体を追加しません。
- **過去のGit履歴・旧ブランチ・PR参照の削除は未完了です。現行URLからの撤去だけで完全な非公開化が済んだとは扱いません。過去に取得されたコピーも回収できません。**

ユーザーから「ここまでのことも反映してマージ」の指示を受領し、PR #831で当時の記録をmainへ取り込み済みです。両マップの再改訂、Excelの再公開、過去履歴の書き換えを伴うものではありません。
