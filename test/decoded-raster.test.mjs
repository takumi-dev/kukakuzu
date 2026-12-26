import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyPlot } from 'kukakuzu';
import { toRaster } from '../example/decoded-raster.mjs';

test('packed RGB decoder bytes become opaque RGBA in row order', () => {
  const data = Buffer.from([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]);
  const raster = toRaster({ width: 2, height: 2, channels: 3, data });
  assert.deepEqual(raster, { width: 2, height: 2, data: Uint8Array.from([
    10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255, 100, 110, 120, 255,
  ]) });
  assert.deepEqual([...data], [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]);
});

test('RGBA keeps alpha and copies bytes from a clamped decoder view', () => {
  const backing = Uint8ClampedArray.from([99, 10, 20, 30, 0, 40, 50, 60, 128,
    70, 80, 90, 255, 100, 110, 120, 64, 99]);
  const data = backing.subarray(1, 17);
  const raster = toRaster({ width: 2, height: 2, channels: 4, data });
  assert.deepEqual([...raster.data], [...data]);
  raster.data[3] = 255;
  assert.equal(data[3], 0);
  assert.equal(backing[0], 99);
  assert.equal(backing[17], 99);
});

test('converted pixels work with the classifier and transparency stays blank', () => {
  const rgb = toRaster({ width: 2, height: 2, channels: 3, data: new Uint8Array(12) });
  const rgba = toRaster({ width: 2, height: 2, channels: 4, data: new Uint8Array(16) });
  assert.equal(classifyPlot(rgb).metrics.ink, 1);
  assert.equal(classifyPlot(rgba, '区画図').category, 'blank');
  assert.equal(classifyPlot(rgba).metrics.paper, 1);
});

test('reject invalid dimensions or pixel counts before converting', () => {
  for (const [width, height] of [[1, 2], [2, 1], [2.5, 2], [2, NaN],
    [-2, 2], [Number.MAX_SAFE_INTEGER, 2], [2, 8_000_001]]) {
    assert.throws(() => toRaster({ width, height, channels: 3, data: new Uint8Array(12) }), { name: 'RangeError', message: 'Invalid image dimensions' });
  }
});

test('reject unsupported channel count, byte length and sample type', () => {
  for (const [channels, data] of [[1, new Uint8Array(4)], [2, new Uint8Array(8)],
    [5, new Uint8Array(20)], [3, new Uint8Array(11)], [4, new Uint8Array(17)],
    [3, new Uint16Array(12)], [3, new Int8Array(12)], [3, Array(12).fill(0)]]) {
    assert.throws(() => toRaster({ width: 2, height: 2, channels, data }), RangeError);
  }
});
