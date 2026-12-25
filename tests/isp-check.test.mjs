import test from 'node:test';
import assert from 'node:assert/strict';
import { BLACK, HEIGHT, MAX, WIDTH, encode, makeScene } from '../isp/tools/scene.mjs';
import { grayPng } from '../isp/tools/png.mjs';

test('ISP scene is deterministic 10-bit data with a visible black level', () => {
  const scene = makeScene();
  assert.equal(scene.length, WIDTH * HEIGHT);
  assert.deepEqual(scene, makeScene());
  assert.ok(scene.every(value => Number.isInteger(value) && value > 0 && value <= MAX));
  assert.ok(Math.min(...scene.slice(0, 1000)) < BLACK + 20);
});

test('raw samples are little-endian 16-bit', () => {
  assert.deepEqual([...encode([0x1234, 26])], [0x34, 0x12, 26, 0]);
});

test('PNG export has the expected signature and dimensions', () => {
  const png = grayPng(3, 2, Buffer.from([0, 1, 2, 3, 4, 5]));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [3, 2]);
});
