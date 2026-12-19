import test from 'node:test';
import assert from 'node:assert/strict';

import { buildSceneQuads } from '../src/mesh/buildSceneQuads.js';
import { createWallPrimitive } from '../src/scene/createWallPrimitive.js';

function quad(overrides) {
  const wall = {
    x0: 0, y0: 0, x1: 4, y1: 0, bottomZ: 2.4, topZ: 4.8,
    material: { key: 'display' }, ...overrides
  };
  return [...buildSceneQuads({ walls: [wall], floors: [], ceilings: [] })][0];
}

test('vertical scale and origin fit one display without changing positions or horizontal coordinates', () => {
  const fitted = quad({ uvScale: 4, uvScaleV: 2.4, uvOffsetV: 2.4 });
  const original = quad({ uvScale: 4 });
  assert.deepEqual(fitted.corners, original.corners);
  assert.deepEqual(fitted.uvs, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  assert.deepEqual(original.uvs, [[0, 2.4], [1, 2.4], [1, 4.8], [0, 4.8]]);
});

test('invalid optional values preserve the existing world-space UV defaults', () => {
  for (const uvScaleV of [undefined, null, 0, -1, Infinity, NaN]) {
    assert.deepEqual(quad({ uvScaleV, uvOffsetV: NaN }).uvs, quad({}).uvs);
  }
});

test('wall span splitting preserves the vertical origin across upper/lower bands', () => {
  const makeSpan = (bottomZ, topZ) => createWallPrimitive({
    sector: { id: 'room', lightLevel: 0.8 },
    wall: { uvScale: 4, uvScaleV: 4, uvOffsetV: -0.6 },
    index: 0, a: { x: 0, y: 0 }, b: { x: 4, y: 0 },
    kind: 'solid', bottomZ, topZ
  });
  const walls = [makeSpan(-0.6, 1.4), makeSpan(1.4, 3.4)];
  const [lower, upper] = buildSceneQuads({ walls, floors: [], ceilings: [] });
  assert.equal(lower.uvs[2][1], upper.uvs[0][1]);
  assert.equal(lower.uvs[0][1], 0);
  assert.equal(upper.uvs[2][1], 1);
});
