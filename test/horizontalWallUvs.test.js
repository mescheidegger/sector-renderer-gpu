import test from 'node:test';
import assert from 'node:assert/strict';

import { buildGpuScene } from '../src/buildGpuScene.js';
import { buildSceneQuads } from '../src/mesh/buildSceneQuads.js';
import { createWallPrimitive } from '../src/scene/createWallPrimitive.js';
import { dedupeCoplanarWallPrimitives } from '../src/scene/dedupeCoplanarWallPrimitives.js';
import { rectangularSector } from './fixtures/syntheticMaps.js';

function primitive(uvFlipU, overrides = {}) {
  return createWallPrimitive({
    sector: { id: 'z', floor: 0, ceil: 3 },
    wall: { material: 'sign', uvScale: 4, uvFlipU },
    index: 0, a: { x: 0, y: 0 }, b: { x: 3, y: 0 },
    kind: 'solid', bottomZ: 0, topZ: 3,
    ...overrides
  });
}

function quad(wall) {
  return [...buildSceneQuads({ walls: [wall], floors: [], ceilings: [] })][0];
}

test('horizontal wall mirroring is opt-in and preserves a sub-repeat crop, V and world corners', () => {
  const normal = quad(primitive());
  const flipped = quad(primitive(true));
  for (const value of [false, undefined, null, 1, 'true']) {
    assert.deepEqual(quad(primitive(value)), normal);
  }
  assert.deepEqual(normal.uvs, [[0, 0], [0.75, 0], [0.75, 3], [0, 3]]);
  assert.deepEqual(flipped.uvs, [[0.75, 0], [0, 0], [0, 3], [0.75, 3]]);
  assert.deepEqual(flipped.corners, normal.corners);
});

test('seam clipping and later XY/Z deduplication keep one authored mirror anchor', () => {
  const source = primitive(true, { b: { x: 8, y: 0 } });
  const clipped = primitive(true, {
    b: { x: 8, y: 0 },
    segment: { a: { x: 2, y: 0 }, b: { x: 6, y: 0 } },
    uvUOffset: 2
  });
  assert.deepEqual(quad(clipped).uvs.map(([u]) => u), [1.5, 0.5, 0.5, 1.5]);

  const blocker = { ...source, id: 'a-wall', sectorId: 'a', x0: 2, x1: 6, bottomZ: 1, topZ: 2 };
  const { walls } = dedupeCoplanarWallPrimitives([blocker, source]);
  const surviving = walls.filter((wall) => wall.sectorId === 'z');
  assert.ok(surviving.length > 1);
  for (const wall of surviving) {
    const { corners, uvs } = quad(wall);
    corners.forEach(([x], i) => assert.equal(uvs[i][0], (8 - x) / 4));
  }
});

test('fitted portal trim mirrors its explicit full image rather than its source wall repeat', () => {
  const trim = { ...primitive(true), uvUStart: 0, uvUEnd: 1 };
  assert.deepEqual(quad(trim).uvs.map(([u]) => u), [1, 0, 0, 1]);
});

test('an authored flipped wall retains continuous U through renderer seam partitioning', () => {
  const left = rectangularSector({ id: 'left', x0: 0, x1: 4, y1: 8, portals: { 1: 'right' } });
  const right = rectangularSector({
    id: 'right', x0: 4, x1: 8, y0: 2, y1: 6, floor: 1, ceil: 2, portals: { 3: 'left' }
  });
  Object.assign(left.walls[1], { uvFlipU: true, uvScale: 4 });
  const scene = buildGpuScene({ sectors: [left, right] });
  const walls = scene.walls.filter((wall) => wall.sectorId === 'left' && wall.wallIndex === 1);
  assert.ok(walls.length >= 4);
  for (const wall of walls) {
    const { corners, uvs } = quad(wall);
    corners.forEach(([, y], i) => assert.equal(uvs[i][0], (8 - y) / 4));
  }
});
