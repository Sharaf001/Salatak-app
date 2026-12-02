import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDuaSlug } from '../data/religious-content';

test('normalizes bookmarked dua IDs with or without the dua prefix', () => {
  assert.equal(normalizeDuaSlug('dua-kumayl'), 'dua-kumayl');
  assert.equal(normalizeDuaSlug('kumayl'), 'dua-kumayl');
});
