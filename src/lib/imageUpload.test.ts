import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_RAW_IMAGE_BYTES,
  computeFitDimensions,
  estimateDataUrlSizeKb,
  isDataUrlImage,
  isSafeWorldImageUrl,
  validateRawImageFile,
} from './imageUpload.ts';

test('validateRawImageFile accepts valid JPG/PNG/WebP and rejects invalid inputs', () => {
  assert.equal(validateRawImageFile({ type: 'image/jpeg', size: 120_000 }), null);
  assert.equal(validateRawImageFile({ type: 'image/png', size: 2_000_000 }), null);
  assert.equal(validateRawImageFile({ type: 'image/webp', size: 500_000 }), null);

  assert.ok(validateRawImageFile({ type: 'image/svg+xml', size: 1_000 }));
  assert.ok(validateRawImageFile({ type: 'application/pdf', size: 5_000 }));
  assert.ok(validateRawImageFile({ type: 'image/jpeg', size: 0 }));
  assert.ok(validateRawImageFile({ type: 'image/jpeg', size: MAX_RAW_IMAGE_BYTES + 1 }));
});

test('computeFitDimensions preserves aspect ratio and never upscales small images', () => {
  assert.deepEqual(computeFitDimensions(1920, 1080, 960, 540), { width: 960, height: 540 });
  assert.deepEqual(computeFitDimensions(640, 400, 960, 540), { width: 640, height: 400 });
  assert.deepEqual(computeFitDimensions(1000, 1000, 960, 540), { width: 540, height: 540 });
});

test('isSafeWorldImageUrl permits relative, HTTPS, empty, and compressed image data URLs only', () => {
  assert.equal(isSafeWorldImageUrl(''), true);
  assert.equal(isSafeWorldImageUrl('/src/assets/images/test.jpg'), true);
  assert.equal(isSafeWorldImageUrl('https://example.com/world.png'), true);
  assert.equal(isSafeWorldImageUrl('data:image/jpeg;base64,/9j/4AAQ'), true);
  assert.equal(isSafeWorldImageUrl('data:image/webp;base64,UklGR'), true);

  assert.equal(isSafeWorldImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeWorldImageUrl('http://insecure.example.com/a.jpg'), false);
  assert.equal(isSafeWorldImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeWorldImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
});

test('isDataUrlImage and estimateDataUrlSizeKb identify and measure base64 images', () => {
  const sample = `data:image/jpeg;base64,${'A'.repeat(4000)}`;
  assert.equal(isDataUrlImage(sample), true);
  assert.equal(isDataUrlImage('/src/assets/images/a.jpg'), false);
  assert.equal(estimateDataUrlSizeKb(sample), 3);
});
