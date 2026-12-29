# Live SVG Card

[English](README.md) · [電池残量の例](examples/battery.yaml) · [太陽光発電の例](examples/solar.yaml)

**HA の Jinja で図を描ける、約 8.4 kB の軽量な SVG 表示カードです。** 実行時に追加ライブラリは不要です。たとえば発電量の数字とバーの長さを更新しても、電力の流れを表す点線のアニメーションは動き続けます。

![架空の値を使った電池残量74%と太陽光発電3.25kWの表示例](docs/preview.png)

## AI エージェントとカードを作る

[SKILL.md](SKILL.md) と一緒に、使うセンサーの ID、単位、表示の希望を伝えます。次の依頼文はそのまま試せます。

> Live SVG Card で sensor.example_battery の残量を % で表示して。20% 未満は暖色にし、0%・欠測・100% を区別して。スマホ幅で確認してカード1枚分の YAML を返して。Home Assistant への反映は不要です。

コードを実行できるエージェントなら、リポジトリの [検査ツール](docs/check.md) で、架空の値を使った表示検証と PNG プレビューの作成ができます。設定の型と対応する SVG 要素の一覧は `node tools/check.mjs --describe` で取得できます。カードを使うだけならエージェントや検査ツールの導入は不要です。

## ちらつきや位置ずれが起きたら

| 症状や使い方 | 最初に試すこと |
| --- | --- |
| 画像の読み込み時に下のカードまで動く | [画像要素カード](https://www.home-assistant.io/dashboards/picture-elements/)の `aspect_ratio` で先に高さを確保します。欠測時も行を残します。 |
| 固定の図の上で数値だけ変えたい | 標準の状態ラベルやアイコンを重ねます。更新のたびに背景画像の URL を作り直す必要がなくなります。 |
| バーの長さと文字を変えながら、点線を動かし続けたい | SVG の `viewBox` とカードの `ratio` を固定し、図形の幅・文字・クラスだけを変えます。動かす線の `id` を固定します。 |

親カードの条件表示などでカード全体が作り直されると、差分更新でもアニメーションは最初に戻ります。スマートフォンの幅で、欠測・ゼロ・桁数が最大の値を順に表示すると、位置ずれの原因を切り分けられます。

既に button-card を使っているなら、JavaScript のテンプレートリテラルに `html` タグを付ける方法もあります。Tailwind Template Card でも SVG を直接扱えます。[既存の方法と比較結果](docs/alternatives.ja.md)を確認して、自分の用途に合うものを選んでください。

## 何を解決するか

図を一枚の画像として毎回作り直すと、動いている点線が数値の更新ごとに先頭へ戻ることがあります。Live SVG Card は線を画面に残し、同じ要素の文字や幅だけを変更できます。センサーとの対応関係や座標を一つのテンプレートに書けるので、更新する要素を個別に操作する JavaScript は不要です。

Home Assistant は図全体を生成して送信し、ブラウザがその全体を読んで差分を探します。通信量やサーバーの負荷を減らす仕組みはありません。親のレイアウト変更、別のカードの点滅、アニメーション自体の切り替えも防げません。ボタンや機器操作が必要なら、ほかのカードと組み合わせてください。

<!-- ha-marketplace:exclude-start -->

## Marketplace からインストール

1. Home Assistant の「設定 → Marketplace」で **Live SVG Card** を検索します。
2. カードをインストールし、ブラウザを再読み込みします。リソースを YAML で管理している場合は、インストール画面に表示されたモジュール URL を登録します。

[![Home Assistant の Marketplace で Live SVG Card を開く](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=RyogaK&repository=live-svg-card&category=plugin)

HACS を使っている場合も、**Live SVG Card** で検索できます。すでに「リンクから追加」でインストールした方は、そのまま使えます。

手動で試す場合は [live-svg-card.js](https://github.com/RyogaK/live-svg-card/releases/latest/download/live-svg-card.js) を設定フォルダーの `www/` にコピーし、ダッシュボードのリソースに `/local/live-svg-card.js` を JavaScript モジュールとして登録します。www を初めて作成した場合は Home Assistant を再起動します。二重登録は避けてください。

<!-- ha-marketplace:exclude-end -->

## カードの作り方

ダッシュボードの編集画面から「カードを追加 → Live SVG Card」を選ぶと、センサー不要の時計が表示されます。コードエディターで編集するか、手動カードに以下の YAML を貼り付けます。

```yaml
type: custom:live-svg-card
ratio: "3/1"
template: |
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120">
    <title>Local time</title>
    <rect width="360" height="120" rx="18" fill="#102934"/>
    <text x="180" y="76" text-anchor="middle" font-size="44" fill="#66e4be">{{ now().strftime('%H:%M') }}</text>
  </svg>
```

- `ratio` は「幅/高さ」で、既定値は `"3/1"` です。SVG の `viewBox` と同じ比率にします。整数の `height` を指定すると、そのピクセル数が優先されます。
- `template` 内で図形の配置を SVG で指定し、センサーの値や条件を Jinja で埋め込みます。[電池残量](examples/battery.yaml)の `sensor.example_battery` を残量センサーに置き換えてみてください。[太陽光発電](examples/solar.yaml)では `sensor.example_solar_power_w` に W 単位のセンサーを指定し、`peak` で目盛りの上限を決めます。どちらも欠測は「—」、実測ゼロは数値で表示します。
- Home Assistant が更新のたびに図全体を生成し、ブラウザが表示中の要素と比較します。条件で図形が増減する場合は、各図形に変わらない固有の `id` を付けてください。画面を閉じている間も必要な計算には、HA 側のセンサーを使います。

## 制限とトラブルシューティング

表示する文字列は `|e` でエスケープしてください。動かす部分は属性やクラスで指定し、CSS はテンプレートに固定します。スクリプト、外部画像、外部参照、イベント属性、XML 宣言、コメントは使用できません。[対応する要素と上限](README.md#drawing-guidelines)を確認し、信頼できるテンプレートだけを使ってください。

更新に失敗した場合は、次に正しく描画できるまで古い図を隠します。「開発者ツール → テンプレート」で `template` の中身を確認できます。

[検証とリリース](CONTRIBUTING.md) · [MIT ライセンス](LICENSE)
