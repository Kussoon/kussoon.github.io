# 阪神間パン屋マップの管理用正本

次回（2027年1月）監査の正式正本は **Excel v1.4.7** です。管理266件・公開256件（通常250・参考6）、閉店履歴1件・ユーザー判断の掲載除外9件を保持。公開HTML Version 1.3.17は変更していません。

- [正式Excel v1.4.7（所有者限定）](https://chatgpt.com/library?file_id=libfile_8a4520b8104881918c643bfbad3d1446&account_id=personal)
- [旧版・同期CSV・監査記録・除外履歴・1月引き継ぎ（所有者限定）](https://chatgpt.com/library?file_id=libfile_773bf1a6e1388191a951d56fcf5ca878&account_id=personal)
- [版・取得先・ハッシュ・件数](manifest.json)
- [公開マップ](https://kussoon.com/maps/unified-bread-map.html)

正本のファイル名は `five-city-master-v1.4.7-20261201.xlsx`、SHA-256は `9c3aa0da73256c6e3a7628701d83b44b775e1334f508be2232fed3aa2190ee33`。移行時にファイルを変更していません。11シート、全ID・座標・位置精度・取得元・調査記録と掲載除外履歴を保全しています。同期CSVは非公開アーカイブの `data/bread/views/five-city-master-v1.4.7-20261201.csv`。

Excel・CSV・内部監査資料は公開リポジトリに追加しません。PRには公開HTML、正本の版・取得先・ハッシュ・件数のみ記載してください。次回監査では非公開アーカイブの除外台帳を参照し、古い情報だけで再掲載しないでください。No.120イオン西宮門戸店は参考候補を維持します。

現在の公開先から管理ファイルを撤去しても、過去のGitコミット・旧ブランチ・PRの参照は消えません。完全な履歴削除は別途対応が必要で、過去に取得されたコピーは回収できません。

## 検証

公開CIはHTML・manifest・公開対象256件・座標・掲載制御と管理ファイル混入を検査します。所有者環境で `KUSSOON_BREAD_PRIVATE_MASTER` と `KUSSOON_BREAD_PRIVATE_CSV` を指定すると、非公開正本との全件照合も実行できます。CIだけで私有Excelの全件検査を実施したとみなさないでください。
