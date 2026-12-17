# 更新のたびに図が動くときの選び方

[English](alternatives.md) · [導入方法に戻る](../README.ja.md)

まず、下のカードまで動くのか、枠の中で図だけが点滅するのかを確認します。前者は表示領域の確保、後者は更新方法の見直しから始めます。数字の桁数が増えるときや、センサーが取得できなくなったときにも試してください。

## 既存の選択肢

| 作りたいもの | 最初に検討する方法 | 作り方 |
| --- | --- | --- |
| 間取り図に温度を表示 | 標準の[画像要素カード](https://www.home-assistant.io/dashboards/picture-elements/) | 背景の縦横比を固定し、状態ラベルを重ねる |
| 太陽光と蓄電池の電力図 | [Power Flow Card Plus](https://github.com/flixlix/power-flow-card-plus) | 既成の図にセンサーを割り当てる |
| 既存の SVG で家電を操作 | [Floorplan](https://experiencelovelace.github.io/ha-floorplan/docs/usage/) | SVG 要素の ID とエンティティをルールで結び、状態やタップに応じて動かす |
| JavaScript で図とボタンを作成 | [button-card](https://custom-cards.github.io/button-card/stable/advanced/js-templates/) | 同じ custom_fields の中で Lit の html タグ付きテンプレートを返す |
| HA の Jinja で HTML と SVG を一緒に表示 | [Tailwind Template Card 派生版](https://github.com/chukwudibarrah/tailwind-template-card/tree/v4.4.1) | content にテンプレートを書き、Idiomorph が表示中の要素を再利用する |
| HA の Jinja で図だけを自由に描画 | [Live SVG Card](../README.ja.md) | template に SVG 全体を書き、カードの比率を指定する。実行時の外部依存や操作設定は不要 |

Tailwind は CSS のツールで、SVG にも使えます。実際に太陽光の例のテンプレートをそのまま Tailwind Template Card の content に渡せました。既にその仕組みを使っている場合は、継続利用が手軽です。ここで検証したのは上記の派生版です。同名に近い[元のプロジェクト](https://github.com/usernein/tailwindcss-template-card)とは実装が違います。

ほかに、ブラウザ側で Jinja 式を処理する [Neon Markdown Card](https://cerealkiller57540.github.io/Home-Assistant-Neon-Cards/cards/neon-markdown-card.html) や、ヒートポンプ用に SVG を差分更新する [ThermIQ](https://github.com/ThermIQ/thermiq_mqtt-ha/blob/e1123c5713afdc6465bce196558255500735ec22/custom_components/thermiq_mqtt/frontend/thermiq-widget-card.js#L59-L146) もあります。

## 同じ線は残るか

ヘッドレス Chromium 145 で架空の発電量を 3,250 W と 1,000 W の間で100回切り替え、更新後の線と CSS アニメーションが直前と同じオブジェクトかを確認しました。

| 更新方法 | 線の作り直し | アニメーションの作り直し |
| --- | ---: | ---: |
| innerHTML で全置換 | 100回 | 100回 |
| 文字と属性を個別に更新 | 0回 | 0回 |
| Live SVG Card | 0回 | 0回 |
| Tailwind Template Card v4.4.1 | 0回 | 0回 |
| button-card v7.1.1 で文字列を返す | 100回 | 100回 |
| 同じ button-card で Lit の html タグを使う | 0回 | 0回 |

先頭3行は [比較テスト](../tests/comparison.test.mjs)で再現できます。Tailwind 版は同じ太陽光の SVG、button-card は同様の数値・バー・点線を含む簡略図を使用しました。外部カードは公式配布ファイルと模擬接続を使った別のブラウザ試験です。実機で見えるちらつきの回数、描画速度、ほかのバージョンの挙動はこの表からは判断できません。

## 処理時間と限界

[テスト環境](../CONTRIBUTING.md)で `node tests/measure.mjs` を実行します。各方式で20回ずつ更新する処理を5セット予備実行し、実行順を入れ替えながら40セット、計800回ずつ計測します。各セットの所要時間を20で割った値の中央値は、手元での2回の試験とも、個別更新が0.020 ms、全置換が0.110 ms、Live SVG Card が0.135 ms でした。

図の寸法を読み取るところまでの時間です。サーバー側の生成、通信、画面への描画は含みません。外部カードとの速度比較も行っていません。図が複雑になるほど SVG 全体の解析と比較の負荷にも注意してください。
