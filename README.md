# kukakuzu

不動産の掲載画像から、土地の区画図をローカルで探すTypeScriptライブラリです。画像の直線や色、掲載時の説明文を使って候補を絞ります。**AIモデルも外部APIも不要**で、ブラウザやNode.jsで動きます。

[English](README.en.md) · [デモ](https://takumi-dev.github.io/kukakuzu/) · [利用者と活用例](#利用者と活用例) · [使い方](#使い方) · [画像形式](#対応する画像形式と渡し方) · [データ構造](#入力と判定結果のデータ構造) · [動くサンプル](example/main.ts) · [MIT](LICENSE)

## 使用例　6枚の販売資料から区画図を探す

分譲地の全体図、角地の寸法図、旗竿地を含む区画図、緑道沿いの区画図に、住戸の間取り図と駅からの案内図が混ざっています。下図は架空の販売資料をデモで判定した結果です。

![全6区画の分譲地、角地、旗竿地、緑道沿いの土地の4枚が候補。住戸の間取り図と駅からの案内図は対象外。](docs/plan-review.ja.png)

[デモ](https://takumi-dev.github.io/kukakuzu/)で図を選ぶと、拡大図と判定理由を確認できます。しきい値を初期値の0.64にして、**「掲載時の説明文を使う」** を切り替えてみてください。

| 判定に使う情報 | この例の候補 | 理由 |
|---|---|---|
| 画像だけ | 6枚 | 間取り図の壁や案内図の道路にも、区画境界と似た直線があります。 |
| 画像と説明文 | 4枚 | 「参考間取り図」「現地案内図」という説明を使い、残りの2枚を別の種類に分類できます。 |

説明文は掲載データから渡します。図中の文字を読み取るOCR機能はありません。スコアは確認順の目安で、フォントや画像の解像度によって変わります。

### 大量の画像を仕分けてからAIで確認する

たとえば1万枚の物件画像から、区画番号や面積をAIで読み取りたい場合、まず全件を端末内で判定します。

1. 画像を1枚ずつ読み込み、`classifyPlot` で分類します。画像ID、判定結果、スコアを保存すれば、全画像のピクセルをメモリに保持せずに済みます。
2. 区画図候補（`plot`）をスコア順に確認します。見落としを減らしたいときは、判定保留（`unknown`）も確認対象に含めます。
3. 選んだ画像だけを人が確認するか、アプリ側からAIに渡します。仮に確認対象が800枚なら、AIに渡す画像は1万枚から800枚に減ります。これは処理の流れを示す仮定です。

kukakuzu自体は画像を送信しません。導入時は手元の画像で見落としや誤検出を確認し、しきい値を調整してください。

## 利用者と活用例

| 利用者 | 活用例 |
|---|---|
| 不動産仲介会社 | 売地の掲載写真から区画図の候補を探し、公開前に内容を確認する。 |
| 不動産ポータルの編集者 | 一括登録された画像から、図面欄に載せる候補を絞る。 |
| 分譲地の開発会社 | 色分けした販売区画図と白黒の図面をまとめて探す。 |
| 自治体の公有地売却担当者 | 過去の売却資料を画像化し、区画図が含まれそうなページから確認する。 |
| 画像登録システムの開発者 | 白紙（`blank`）や判別が難しい画像（`unknown`）を別々に扱う。 |

## 使い方

GitHub から導入する場合は Git と npm が必要です。サンプルの実行には Node.js 22.18 以降を推奨します。実行時の外部依存はありません。

```sh
npm install github:takumi-dev/kukakuzu#v0.1.0
```

手元のソースから使う場合は、リポジトリ直下で `npm ci`、`npm pack` の順に実行します。アプリのフォルダで `npm install /path/to/kukakuzu-0.1.0.tgz` を実行してください。

## 対応する画像形式と渡し方

**デモで開けるファイルはJPEG・PNG・WebPの3形式**です。1枚10MBまでで、長辺が900pxを超える場合は縮小して判定します。ライブラリには、ファイルを展開した後の赤・緑・青・透明度の値（RGBA）を渡します。

| 入力 | 判定までの手順 |
|---|---|
| JPEG（.jpg / .jpeg）、PNG、WebP | デモでファイルを選ぶか、下の `classifyFile` に `File` を渡します。 |
| TIFF（.tif / .tiff） | 判定したいページをPNGに変換します。複数ページならページごとに渡します。 |
| HEIC（.heic） | HEIC対応の変換ツールで向きを補正し、PNGに変換して渡します。 |
| すでに展開した画像 | ブラウザなら `ImageData`、Node.jsなら下記の `Raster` をそのまま渡します。 |

### JPEG・PNG・WebPをブラウザで開く

ファイル選択欄で取得した `File` を使います。たとえば `await classifyFile(file, '全体区画図')` で説明文も渡せます。説明がなければ省略します。

**画像ファイル → `createImageBitmap` で展開 → Canvasで画素を取得 → `classifyPlot` で1枚を判定**

```ts
import { classifyPlot } from 'kukakuzu'

async function classifyFile(file: File, caption = '') {
  // 1. JPEGなどの圧縮されたファイルを、描画できる画像に展開する。
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    // 2. 縦横比を保ち、長辺が900pxを超えるときだけ縮小する。
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    if (Math.min(canvas.width, canvas.height) < 2) throw new RangeError('Image too small')
    const ctx = canvas.getContext('2d')!
    // 3. 縮小後の大きさで描く。左上の座標 (0, 0) から全画素を取り出す。
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    // 4. ピクセルと説明文を一緒に判定し、呼び出し側に結果を返す。
    return classifyPlot(image, caption)
  } finally {
    // 処理に失敗した場合も、展開に使った画像のメモリを解放する。
    bitmap.close()
  }
}
```

| コード | 画像の変化 |
|---|---|
| `createImageBitmap(file)` | 例として横1,680px、縦1,120pxの画像を開きます。 |
| `scale` と `drawImage` | 倍率は900 ÷ 1,680。Canvasには横900px、縦600pxで描きます。 |
| `getImageData` | 900 × 600 × 4 ＝ 2,160,000バイトの画素と幅・高さを取得します。 |

呼び出し側では `const result = await classifyFile(file, '全体区画図')` として、`result.category` を一覧のラベル、`result.needsReview` を確認待ちリストに加える条件に使えます。

### Node.jsで展開済みの画素を渡す

[変換例](example/decoded-raster.mjs) は行ごとに隙間なく並んだ8ビットRGBに透明度255を追加し、RGBAの場合は元の透明度を保持します。グレースケール、行のパディング付きデータ、乗算済みアルファは、使用するデコーダでRGBまたは乗算されていないRGBAに変換してください。ライブラリにデコーダの依存関係はありません。リポジトリで `npm ci` の後に `node example/decoded-raster.mjs` を実行すると、合成データで試せます。

### TIFF・HEICから渡す場合

手元のImageMagickでPNGに変換する例です。HEICは読み込みに対応したビルドが必要です。`[0]` は先頭の画像を指定します。TIFFの2ページ目なら `[1]` に変えます。生成したPNGをデモで選ぶか、上の関数に渡してください。

```sh
magick 'scan.tif[0]' -auto-orient -resize '900x900>' PNG32:scan.png
magick 'photo.heic[0]' -auto-orient -resize '900x900>' PNG32:photo.png
```

## 入力と判定結果のデータ構造

`classifyPlot(image, caption, options)` の必須引数は画像だけです。第2引数は掲載時の説明文、第3引数は `{ threshold: 0.64 }` などの設定です。

| 入力 `Raster` | 型 | デモの分譲地の例 |
|---|---|---|
| `width` | 整数 | 横840ピクセル |
| `height` | 整数 | 縦560ピクセル |
| `data` | `Uint8Array` または `Uint8ClampedArray` | 840 × 560 × 4 ＝ 1,881,600バイト |

左上から右へ、1行ずつ下に進み、1画素を `[R, G, B, A]` の4バイトで並べます。たとえば不透明な白は `[255, 255, 255, 255]` です。透明部分は白地に合成します。縦横はそれぞれ2ピクセル以上、総画素数の既定上限は1,600万です。

分譲地の図に「全体区画図」と添えたときの戻り値（`Assessment`）の抜粋です。

```json
{
  "category": "plot",
  "score": 1,
  "needsReview": true,
  "metrics": { "monochrome": false, "runs": 70 },
  "reasons": ["aligned-edges", "caption-plot", "candidate"]
}
```

| 出力 | 読み方 |
|---|---|
| `category` | `plot` 区画図候補、`floor` 間取り図、`map` 地図、`photo` 写真、`blank` 白紙・単色、`unknown` 判定保留 |
| `score` | 0〜1の候補スコア。1でも区画図と確定したわけではありません。 |
| `needsReview` | 区画図候補と判定保留で `true`。人やAIによる確認の振り分けに使えます。 |
| `metrics` | 実測値。例ではカラー画像で、長い縦横の辺を70本検出しました。 |
| `reasons` | 判定理由の配列。例では直線の多さと区画図を示す説明文が候補選定に寄与しています。 |

### 複数枚を並べ替えて元の画像を取り出す

`rankPlots` は `plot` だけをスコアの高い順に返します。各結果の `item` は元のオブジェクト、`index` は入力時の位置（0始まり）です。たとえば3枚目の画像が先頭に来たら、`ranked[0].index` は `2`、`ranked[0].item` は `photos[2]` です。保留も確認するときは各画像に `classifyPlot` を使います。

掲載する画像を1枚ずつCanvasに描画済みのページを想定しています。各Canvasの `data-caption` に説明文を入れておくと、画像と説明文の両方を使って確認する順番を決められます。

```ts
import { rankPlots } from 'kukakuzu'

// 1. 説明文の属性があるCanvasだけを、ページに登場する順に集める。
const photos = Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-caption]'))

// 2. 画像ごとにピクセルと説明文を渡す。戻り値には区画図候補だけが残る。
const ranked = rankPlots(photos, canvas => {
  const ctx = canvas.getContext('2d')!
  return {
    image: ctx.getImageData(0, 0, canvas.width, canvas.height),
    caption: canvas.dataset.caption,
  }
})

// 3. 候補の順番を元のCanvasに1から書き込む。画面上の並び順は変わらない。
ranked.forEach(({ item }, i) => { item.dataset.reviewOrder = String(i + 1) })
console.log(ranked.map(({ index, item, score }) => [index, item.dataset.caption, score]))
```

たとえば最初のCanvasが間取り図で、2枚目だけが区画図候補なら、出力の先頭は元の位置を示す `1` です。2枚目のCanvasには `data-review-order="1"` が付きます。入力位置は0始まり、確認順は1始まりです。

1枚の画像だけを判定する場合は `classifyPlot(image, caption, { threshold: 0.72 })` を使います。独自の表現を追加するには `captionHint: text => text === '販売区画' ? 'plot' : undefined` を設定します。

## 白紙の画像を除外する

`data` は左上から行ごとに並べたRGBAの配列で、長さは幅×高さ×4です。次の透明な画像は白紙（`blank`）になります。`captionHint` だけで画像の種類を決めることはできません。

`metrics` には `measure` と同じ白地の割合（`paper`）や輪郭の強さに関する指標が入ります。`needsReview` は区画図候補（`plot`）と判定保留（`unknown`）で真になります。`rankPlots` の結果からは `item` と元の `index` で画像を取り出せます。

`ink` は暗い部分、`color` は色の付いた部分の割合です。隣の画素との明るさの差を小さい順に `flat`、`texture`、`edges` に分けています。`runs` は長い縦線・横線の数、`longest` は最長の線が画像の幅または高さに占める割合、`concentration` は出現頻度の高い上位4つの明るさの区分が占める割合です。

次の例をアプリのフォルダに `example.mts` として保存し、Node.js 22.18以降で `node example.mts` を実行すると、末尾のコメントと同じ結果になります。

```ts
import { captionHint, classifyPlot } from 'kukakuzu'

// 初期値は全バイト0。透明度も0なので、白地に重ねると白紙になる。
const image = { width: 32, height: 32, data: new Uint8ClampedArray(32 * 32 * 4) }
const result = classifyPlot(image, '区画図')
console.log(captionHint('間取り図'), result.category, result.needsReview) // => floor blank false
```

## 組み込み方

- `measure` は白地率、暗部率、有彩色率、濃淡、直線などを返します。白黒だけを知りたい場合は `monochrome`、独自の基準なら `color`（0〜1）を使えます。透明部分は白地に合成します。
- `classifyPlot` は `plot / floor / map / photo / blank / unknown` を返します。説明文が間取り・案内図・現地写真を示す場合はそちらを優先します。説明がない白黒の間取り図と区画図は混同し得ます。傾いた図、手書き、縮小や圧縮が強い画像も苦手です。
- `rankPlots` は候補のみをスコア順に返し、同点なら入力順です。元のオブジェクトと添字を保持します。入力を変更しません。

| オプション | 既定値 | 用途 |
|---|---:|---|
| threshold | 0.64 | 候補として残すしきい値（0〜1） |
| whiteLevel | 238 | 紙面の明るさの下限 |
| edgeContrast | 42 | 境界の濃淡差 |
| maxPixels | 16,000,000 | デコード済み画像の処理上限 |
| captionHint | 組み込み辞書 | 独自の用語。undefined なら標準処理 |

処理時間は画素数、追加メモリは横幅に比例します。スコアは確率ではありません。合成テストでロジックを確認しており、実物件での精度は未計測です。自動削除や土地の価値・法的な境界の判断には使わず、候補の目視確認に使用してください。

## ローカルで試す

リポジトリを取得し、次のコマンドを実行します。デモは [docs/index.html](docs/index.html) を直接開いても動きます。

```sh
npm ci
npm test
npm run check:examples
node example/main.ts
```

不具合の報告には最小の再現例と期待する結果、実行環境を添えてください。公開できるデータだけを使用してください。
