# kukakuzu

kukakuzu finds land parcel plans in real estate listings locally. This TypeScript library uses straight edges, color and listing captions to shortlist images in a browser or Node.js. **No AI model, external API or upload is required.**

[日本語](README.md) · [Interactive demo](https://takumi-dev.github.io/kukakuzu/) · [Offline demo](docs/index.html) · [Use cases](#who-can-use-it) · [Quick start](#quick-start) · [Image formats](#image-formats-and-decoding) · [Data structures](#input-and-result-structures) · [Example](example/main.ts) · [MIT](LICENSE)

## Example · Find four parcel plans in six sales drawings

The demo mixes a six-lot subdivision, a corner lot, a flag lot and lots along a greenway with a floor plan and directions from a station. These fictional drawings were classified in the demo.

![Four land diagrams are shortlisted. The apartment layout is classified as a floor plan and the station directions as a map.](docs/plan-review.png)

Select a drawing in the [Japanese demo](https://takumi-dev.github.io/kukakuzu/) to inspect the image and reasons. Keep the default threshold of 0.64 and toggle **掲載時の説明文を使う** (use listing captions).

| Input | Candidates in this example | Why |
|---|---|---|
| Pixels alone | 6 | Walls and roads have straight edges much like parcel boundaries. |
| Pixels and captions | 4 | The Japanese captions identify a floor plan and a location map, removing them from the shortlist. |

The application supplies caption text. kukakuzu does not read text from pixels. Scores guide review order and may vary with font rendering or image resolution.

### Filter a large batch before AI review

Suppose you want an AI model to extract lot numbers and areas from 10,000 listing images.

1. Decode one image at a time locally. Save its ID, category and score from `classifyPlot`, then release the pixels.
2. Review `plot` candidates in descending score order. Include `unknown` if missed plans would be costly.
3. Have a person check the shortlist or pass selected images to an AI model in your application. If 800 images qualify, the model receives 800 images out of 10,000. This is an illustrative count.

kukakuzu never sends an image. Check false positives and missed plans on a representative batch before choosing a threshold.

## Who can use it?

| Who | Use case |
|---|---|
| Real estate agents | Find parcel plans in a listing for review before publication. |
| Listing editors | Shortlist images for the plan section of a bulk upload. |
| Subdivision developers | Surface color-coded sales plans alongside monochrome drawings. |
| Municipal land teams | Prioritize scanned pages from past public land sales for manual review. |
| Image import developers | Route blank images and uncertain classifications to different checks. |

## Quick start

```sh
npm install github:takumi-dev/kukakuzu#v0.1.0
```

To install from a checkout, run `npm ci` and `npm pack` in the repository. In your app, run `npm install /path/to/kukakuzu-0.1.0.tgz`.

## Image formats and decoding

**The demo opens JPEG, PNG and WebP files** up to 10 MB each. It limits the longer side to 900 pixels. The library takes decoded red, green, blue and alpha values (RGBA).

| Input | How to pass it in |
|---|---|
| JPEG (.jpg / .jpeg), PNG, WebP | Select a file in the demo or pass a browser `File` to `classifyFile` below. |
| TIFF (.tif / .tiff) | Export the desired page as PNG. Classify each page separately. |
| HEIC (.heic) | Use a HEIC-capable converter to apply orientation and export a PNG. |
| Decoded pixels | Pass browser `ImageData` or a Node.js `Raster` directly. |

### Open JPEG, PNG or WebP in a browser

Use a `File` from a file input. Call `await classifyFile(file, '全体区画図')` with a listing caption, or omit the second argument if none is available.

**Image file → decode with `createImageBitmap` → read pixels from a canvas → classify one image with `classifyPlot`**

```ts
import { classifyPlot } from 'kukakuzu'

async function classifyFile(file: File, caption = '') {
  // 1. Decode the compressed file into an image the browser can draw.
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    // 2. Preserve the aspect ratio. Reduce only images larger than 900 px on the long side.
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    if (Math.min(canvas.width, canvas.height) < 2) throw new RangeError('Image too small')
    const ctx = canvas.getContext('2d')!
    // 3. Draw at the target size and read every pixel from the top left.
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    // 4. Classify pixels and caption together and return the assessment.
    return classifyPlot(image, caption)
  } finally {
    // Release the bitmap even if classification fails.
    bitmap.close()
  }
}
```

| Code | Image at this step |
|---|---|
| `createImageBitmap(file)` | Suppose the original file measures 1,680 × 1,120 pixels. |
| `scale` and `drawImage` | A scale of 900 ÷ 1,680 produces a 900 × 600 canvas. |
| `getImageData` | Read 900 × 600 × 4 = 2,160,000 bytes of pixels and the two dimensions. |

Call `const result = await classifyFile(file, '全体区画図')`. Use `result.category` for the label and `result.needsReview` to decide whether the image goes into the review queue.

### Use decoded pixels in Node.js

The [decoded raster example](example/decoded-raster.mjs) converts packed, row-major 8-bit RGB bytes to RGBA by adding alpha 255; existing RGBA alpha is preserved. Convert grayscale, padded rows, or premultiplied alpha to packed RGB or straight-alpha RGBA in your chosen decoder first. No decoder is required by the library. From a checkout, run `npm ci` then `node example/decoded-raster.mjs` to try synthetic decoder output.

### Pass in TIFF or HEIC images

Convert locally with ImageMagick. HEIC requires a build with HEIC decoding enabled. The selector `[0]` takes the first image. Use `[1]` for the second TIFF page. Select the resulting PNG in the demo or pass it to the function above.

```sh
magick 'scan.tif[0]' -auto-orient -resize '900x900>' PNG32:scan.png
magick 'photo.heic[0]' -auto-orient -resize '900x900>' PNG32:photo.png
```

## Input and result structures

Only the image is required in `classifyPlot(image, caption, options)`. The other arguments are a listing caption and settings such as `{ threshold: 0.64 }`.

| Input `Raster` | Type | Subdivision in the demo |
|---|---|---|
| `width` | Integer | 840 pixels across |
| `height` | Integer | 560 pixels tall |
| `data` | `Uint8Array` or `Uint8ClampedArray` | 840 × 560 × 4 = 1,881,600 bytes |

Store four bytes per pixel in `[R, G, B, A]` order, left to right and top to bottom. Opaque white is `[255, 255, 255, 255]`. Transparency is composited over white. Both dimensions must be at least two pixels. The default limit is 16 million pixels.

Here is an excerpt of the `Assessment` for the subdivision with the caption `全体区画図`.

```json
{
  "category": "plot",
  "score": 1,
  "needsReview": true,
  "metrics": { "monochrome": false, "runs": 70 },
  "reasons": ["aligned-edges", "caption-plot", "candidate"]
}
```

| Output | Meaning |
|---|---|
| `category` | `plot` parcel candidate, `floor` floor plan, `map` location map, `photo` photograph, `blank` uniform image, `unknown` undecided |
| `score` | Ranking score from 0 to 1. Even a score of 1 requires review. |
| `needsReview` | True for `plot` and `unknown`. Use it to route images to a person or a model. |
| `metrics` | Measurements. The example is in color and has 70 long horizontal or vertical edges. |
| `reasons` | Reason codes. Here, straight edges and the caption contributed to the selection. |

### Rank images and recover the originals

`rankPlots` returns only `plot` candidates in descending score order. Each result retains the original object in `item` and its zero-based input position in `index`. If the third image ranks first, `ranked[0].index` is `2` and `ranked[0].item` is `photos[2]`. Use `classifyPlot` on each image to include undecided cases.

Start with one canvas per listing image, already drawn, with its caption in `data-caption`. Rank the canvases and flag candidates for the reviewer.

```ts
import { rankPlots } from 'kukakuzu'

// 1. Collect canvases with the caption attribute in document order.
const photos = Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-caption]'))

// 2. Read pixels and caption for each image. Only plot candidates remain.
const ranked = rankPlots(photos, canvas => {
  const ctx = canvas.getContext('2d')!
  return {
    image: ctx.getImageData(0, 0, canvas.width, canvas.height),
    caption: canvas.dataset.caption,
  }
})

// 3. Mark the original canvas with a one-based rank without moving it in the page.
ranked.forEach(({ item }, i) => { item.dataset.reviewOrder = String(i + 1) })
console.log(ranked.map(({ index, item, score }) => [index, item.dataset.caption, score]))
```

If the first canvas is a floor plan and only the second is a parcel candidate, the logged row starts with index `1`. The second canvas gets `data-review-order="1"`. The original index is zero-based and the review order starts at one.

Use `measure` for color fractions and edge statistics, `classifyPlot` for a reviewable decision, or `rankPlots` to retain candidate identity and stable ordering.

Tune threshold (default 0.64), whiteLevel (238), edgeContrast (42), maxPixels (16 million) or captionHint. Returning undefined falls back to the Japanese dictionary. Scores are heuristic. Floor plans and maps can look similar. The tests use synthetic images and cannot establish real listing accuracy. Always review candidates.

Clone the repository and run `npm ci`, `npm test`, `npm run check:examples` and `node example/main.ts` with Node 22.18 or newer. No runtime dependencies. Please include a minimal redistributable fixture with bug reports.

For one image, call `classifyPlot(image, caption, { threshold: 0.72 })`. Add a local caption rule with `captionHint: text => text === '販売区画' ? 'plot' : undefined`.

## Identify blank scans

Supply row-major RGBA `data` with width × height × 4 bytes. A transparent raster is blank even when its caption suggests a plan.

`metrics` exposes the same paper fraction (`paper`) and edge statistics as `measure`. `needsReview` flags `plot` and `unknown`. Retrieve the original `item` and `index` from each `rankPlots` result.

`ink` and `color` measure dark and colored fractions. `flat`, `texture` and `edges` group neighboring brightness differences from low to high. `runs` counts long horizontal or vertical edges, `longest` scales the longest by the corresponding dimension and `concentration` measures the share of the four most common tone bins.

Save the following block as `example.mts` in your app and run `node example.mts` with Node.js 22.18 or later. The last comment shows the expected output.

```ts
import { captionHint, classifyPlot } from 'kukakuzu'

// All bytes start at zero, including alpha. The transparent pixels appear white.
const image = { width: 32, height: 32, data: new Uint8ClampedArray(32 * 32 * 4) }
const result = classifyPlot(image, '区画図')
console.log(captionHint('間取り図'), result.category, result.needsReview) // => floor blank false
```
