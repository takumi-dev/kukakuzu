import { pathToFileURL } from 'node:url';
import { classifyPlot } from 'kukakuzu';

// Supply packed, row-major, 8-bit RGB or straight-alpha RGBA from any decoder.
// Convert other layouts (e.g. grayscale or padded rows) in the decoder first.
export function toRaster({ width, height, channels, data }) {
  const pixels = width * height;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 2 || height < 2 || !Number.isSafeInteger(pixels) || pixels > 16_000_000)
    throw new RangeError('Invalid image dimensions');
  if ((channels !== 3 && channels !== 4) ||
      !(data instanceof Uint8Array || data instanceof Uint8ClampedArray) ||
      data.length !== pixels * channels)
    throw new RangeError('Expected packed 8-bit RGB or RGBA bytes');

  if (channels === 4) return { width, height, data: Uint8Array.from(data) };
  const rgba = new Uint8Array(pixels * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    rgba[j] = data[i];
    rgba[j + 1] = data[i + 1];
    rgba[j + 2] = data[i + 2];
    rgba[j + 3] = 255; // No alpha channel: fully opaque.
  }
  return { width, height, data: rgba };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Simulate decoder output with a synthetic 2 × 2 black image; no decoder needed.
  const rgb = toRaster({ width: 2, height: 2, channels: 3, data: Buffer.alloc(12) });
  const transparent = toRaster({ width: 2, height: 2, channels: 4, data: Buffer.alloc(16) });
  console.log(classifyPlot(rgb).metrics.ink);          // 1: opaque black
  console.log(classifyPlot(transparent).category);    // blank: transparent pixels
}
