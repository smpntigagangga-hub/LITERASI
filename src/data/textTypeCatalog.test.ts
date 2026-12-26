import assert from 'node:assert/strict';
import test from 'node:test';
import {
  READING_LENGTH_SPECS,
  TEXT_TYPES,
  buildGenreWorldId,
  buildWorldsForTextType,
  canonicalCrystalWorldId,
  countWordsInDocuments,
  getReadingLengthSpec,
  parseGenreWorldId,
} from './textTypeCatalog.ts';

test('contains all 15 requested Indonesian text types with 6 worlds each', () => {
  assert.equal(TEXT_TYPES.length, 15);
  for (const t of TEXT_TYPES) {
    const worlds = buildWorldsForTextType(t);
    assert.equal(worlds.length, 6, `${t.id} should have 6 worlds`);
    assert.equal(worlds[0].order, 1);
    assert.equal(worlds[5].order, 6);
  }
});

test('reading length strictly increases with each level from 1 to 6', () => {
  assert.equal(READING_LENGTH_SPECS.length, 6);
  for (let i = 1; i < 6; i++) {
    const prev = getReadingLengthSpec(i);
    const next = getReadingLengthSpec(i + 1);
    assert.ok(next.minWords > prev.minWords, `Level ${i + 1} minWords should exceed Level ${i}`);
    assert.ok(next.maxWords > prev.maxWords, `Level ${i + 1} maxWords should exceed Level ${i}`);
    assert.ok(next.paragraphCount >= prev.paragraphCount);
  }
});

test('genre world IDs round-trip and map cleanly to canonical crystals', () => {
  const id = buildGenreWorldId('puisi-rakyat', 4);
  assert.equal(id, 'puisi-rakyat-w4');
  assert.deepEqual(parseGenreWorldId(id), { textTypeId: 'puisi-rakyat', level: 4 });
  assert.equal(canonicalCrystalWorldId(id), 'world-4');
  assert.equal(canonicalCrystalWorldId('world-2'), 'world-2');
  assert.equal(parseGenreWorldId('unknown-w1'), null);
});

test('countWordsInDocuments accurately counts words across multi-line passages', () => {
  const total = countWordsInDocuments([
    { paragraphs: [{ text: 'Halo dunia\nbaru yang cerah' }] },
    { paragraphs: [{ text: 'Empat kata di sini' }] },
  ]);
  assert.equal(total, 9);
});
