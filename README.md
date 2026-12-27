# AtCoder パフォーマンスボーダー v0.5.0

AtCoderの順位表で目標Perfを満たす最下位のRated参加者と、その得点・時間を表示する非公式ユーザースクリプトです。開発に生成AIを使用しています。実行時に生成AIは使用しません。

## インストール

1. [Tampermonkey 公式サイト](https://www.tampermonkey.net/index.php?locale=ja) で使用中のブラウザを選び、拡張機能をインストールします。
2. [AtCoder パフォーマンスボーダーをインストール](https://raw.githubusercontent.com/nnnnnnekoooooo/AtCoder-Performance-Border/main/AtCoderBorder.user.js) を開き、Tampermonkey の確認画面でインストールまたは更新します。

コードだけが表示される場合は、全文をコピーして Tampermonkey の新規スクリプトに貼り付け、保存してください。旧版がある場合はその内容を置き換えます。保存済みの目標は引き継がれます。

## 使い方

ボーダー表の上に「自分の成績」が表示されます。ログイン中のユーザー名、総合順位、得点、時間（分:秒）を順位表から取得し、ボーダーと一緒に更新します。Unrated参加でも順位表に掲載されていれば表示できます。この機能のための追加通信はありません。

「該当ユーザーのPerf」は左隣の「該当ユーザー」のパフォーマンスです。時間は通算の分と秒で表示します（例：1時間12分5秒 → `72:05`）。

各ボーダーの「↑」「↓」で1行ずつ移動できます。並び順は自動で保存されます。

順位表で「パフォーマンスボーダー」を開き、目標Perfを直接指定するか、ユーザーIDとレートへの加算値を指定してください。公式結果の公開前はABC・ARC・AGCで推定値を表示します。実際の結果と異なる場合があります。

## 平均Perfのデータ提供元

平均Perfの取得をオンにすると、[keymoon（GitHub では key-moon）](https://github.com/key-moon) 氏が開発した [AC Predictor](https://github.com/key-moon/ac-predictor) の公開データを利用します。

- データリポジトリは [key-moon/ac-predictor-data](https://github.com/key-moon/ac-predictor-data) です。
- 取得先は `https://data.ac-predictor.com/aperfs/{大会ID}.json` です。

## 通信と保存

- パネル表示中は原則60秒ごとにAtCoderの順位表と結果を確認します。非表示タブと公式結果取得後は定期更新を停止します。更新開始間隔は最低10秒です。
- 順位表にないIDはAtCoderの成績履歴からレートを取得します。同じIDをまとめ、最大2件並行、開始間隔は1秒以上です。
- 平均Perfの取得は初期状態でオフです。オンにすると次の推定更新から大会IDを含むURLで data.ac-predictor.com にアクセスします。オフ時や取得失敗時はレート等を代用するため精度が変わります。
- 成績履歴から得たレートはページ内で30分間再利用します。平均Perfは取得から30分間、同じタブで再読み込みしても再利用できます。sessionStorageには直近1大会分だけを保存し、保存できない場合はページ内だけで再利用します。
- 平均Perfの通信は5秒で打ち切ります。通信失敗や無効なデータを受け取った場合は、パネル内に代用を表示し、同じページでの再試行を最低60秒間控えます。
- 目標、外部通信の設定、429の待機期限はAtCoderのlocalStorageに保存します。
- HTTP 429では該当する通信先への新規リクエストを最低60秒停止し、Retry-Afterがより長ければその指定を優先します。期限後の更新で再試行します。

[配信方法の解説](https://qiita.com/keymoon/items/e83259f882f26c8f10a1) と [データ配信元](https://github.com/key-moon/ac-predictor-data) では第三者による利用条件を確認できていません。配信データは同梱していません。

## テスト

Node.js 24で node test.cjs を実行します。画面と通信を模擬し、実サービスには接続しません。
