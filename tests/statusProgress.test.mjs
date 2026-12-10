import assert from 'node:assert';
import test from 'node:test';
import { statusProgress } from '../frontend/src/utils/statusProgress.js';

test('Booked returns 17', () => {
  assert.strictEqual(statusProgress('Booked'), 17);
});

test('Loaded returns 33', () => {
  assert.strictEqual(statusProgress('Loaded'), 33);
});

test('In Transit returns 50', () => {
  assert.strictEqual(statusProgress('In Transit'), 50);
});

test('Arrived at Port returns 67', () => {
  assert.strictEqual(statusProgress('Arrived at Port'), 67);
});

test('Customs Clearance returns 83', () => {
  assert.strictEqual(statusProgress('Customs Clearance'), 83);
});

test('Delivered returns 100 and unknown or non-string returns 0', () => {
  assert.strictEqual(statusProgress('Delivered'), 100);
  assert.strictEqual(statusProgress('Unknown'), 0);
  assert.strictEqual(statusProgress(null), 0);
  assert.strictEqual(statusProgress(undefined), 0);
  assert.strictEqual(statusProgress(123), 0);
});
