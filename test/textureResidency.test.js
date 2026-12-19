import assert from 'node:assert/strict';
import test from 'node:test';
import { SectorRenderer } from '../src/SectorRenderer.js';
import { createTrackedGl, EventCanvas, world } from './helpers/trackedWebGL.js';

function fixture() {
  const tracked = createTrackedGl();
  const { gl } = tracked;
  const mipmaps = [];
  const binds = [];
  let bound;
  gl.bindTexture = (_target, texture) => { bound = texture; binds.push(texture); };
  gl.generateMipmap = () => { mipmaps.push(bound); };
  const atlas = { width: 4, height: 4 };
  const record = (image, uploadKey, wrap = 'clamp') => ({
    image, uploadKey, wrap, width: image.width, height: image.height,
    uvRect: { u0: 0, v0: 0, u1: 1, v1: 1 }
  });
  const records = new Map([
    ['a', record(atlas, 'atlas')],
    ['alias', { ...record(atlas, 'atlas'), uvRect: { u0: 0, v0: 0, u1: 0.5, v1: 0.5 } }],
    ['b', record({ width: 3, height: 2 }, 'b')],
    ['c', record({ width: 2, height: 2 }, 'c')],
    ['conflictImage', record({ width: 4, height: 4 }, 'atlas')],
    ['conflictWrap', record(atlas, 'atlas', 'repeat')]
  ]);
  const provider = {
    getTextureKeys: () => [...records.keys()],
    getTexture: (key) => records.get(key) ?? null
  };
  const canvas = new EventCanvas(gl);
  const create = (options = {}) => new SectorRenderer({
    canvas, width: 8, height: 6, textureProvider: provider,
    world: world('a'), textureKeys: ['a'], ...options
  });
  return { ...tracked, canvas, create, records, provider, mipmaps, binds };
}

const residency = (renderer) => renderer.getStats().gpu.textureResidency;
const frame = { camera: { x: 0, y: 0, z: 1, yaw: 0 } };

test('subset and alias changes reuse uploads, preserve geometry and report GPU storage', () => {
  const f = fixture();
  const renderer = f.create();
  try {
    const { state, mipmaps } = f;
    const originalWorld = renderer.world;
    const originalScene = renderer.gpuScene;
    const initial = residency(renderer);
    assert.deepEqual(initial.keys, ['a']);
    assert.ok(Object.isFrozen(initial.keys));
    assert.equal(initial.allocations, 1);
    assert.equal(initial.gpuBytes, 84);
    assert.equal(mipmaps.length, 1);
    const buffers = state.bufferAllocations;
    const programs = state.programAllocations;
    const textures = state.textureAllocations;

    renderer.syncTextures(new Set(['alias']));
    assert.deepEqual(residency(renderer).keys, ['alias']);
    assert.equal(residency(renderer).uploaded, 0);
    assert.equal(residency(renderer).retained, 1);
    assert.equal(residency(renderer).released, 0);
    assert.equal(state.textureAllocations, textures);
    assert.equal(state.deletedTextures.length, 0);
    assert.equal(renderer.world, originalWorld);
    assert.equal(renderer.gpuScene, originalScene);
    assert.equal(state.bufferAllocations, buffers);
    assert.equal(state.programAllocations, programs);

    renderer.syncTextures(['alias', 'b', 'c']);
    const expanded = residency(renderer);
    assert.equal(expanded.allocations, 3);
    assert.equal(expanded.gpuBytes, 84 + 24 + 20);
    assert.equal(expanded.uploaded, 2);
    assert.equal(expanded.retained, 1);
    assert.equal(mipmaps.length, 2);
    assert.ok(Number.isFinite(expanded.uploadMs) && expanded.uploadMs >= 0);
    renderer.syncTextures([]);
    assert.equal(residency(renderer).allocations, 0);
    assert.equal(residency(renderer).gpuBytes, 0);
    assert.equal(residency(renderer).released, 3);
    assert.equal(state.deletedTextures.length, 3);
    renderer.render(frame);
    assert.equal(state.programAllocations, programs);
  } finally {
    renderer.destroy();
  }
});

test('mixed replacements release only obsolete uploads and count staging memory once', () => {
  const f = fixture();
  const renderer = f.create({ textureKeys: ['a', 'b'] });
  try {
    const atlas = renderer.host.textureRegistry.get('a').texture;
    const obsolete = renderer.host.textureRegistry.get('b').texture;
    renderer.replaceWorld(world('c'), { textureKeys: ['alias', 'a', 'c'] });
    const stats = residency(renderer);
    assert.equal(stats.gpuBytes, 84 + 20);
    assert.equal(stats.peakGpuBytes, 84 + 24 + 20);
    assert.equal(stats.uploaded, 1);
    assert.equal(stats.retained, 1);
    assert.equal(stats.released, 1);
    assert.deepEqual(f.state.deletedTextures, [obsolete]);
    assert.equal(renderer.host.textureRegistry.get('alias').texture, atlas);
    assert.equal(renderer.host.textureRegistry.get('a').texture, atlas);
  } finally {
    renderer.destroy();
  }
  assert.equal(f.state.deletedTextures.length, f.state.textureAllocations);
  assert.equal(new Set(f.state.deletedTextures).size, f.state.textureAllocations);
});

test('invalid requests and conflicting retained uploads leave the committed state intact', () => {
  const f = fixture();
  const renderer = f.create();
  try {
    const snapshot = residency(renderer);
    const allocations = f.state.textureAllocations;
    for (const keys of [null, 'a', ['a', 'a'], [''], [42], ['missing'],
      ['a', 'conflictImage'], ['a', 'conflictWrap']]) {
      assert.throws(() => renderer.syncTextures(keys));
      assert.deepEqual(residency(renderer), snapshot);
    }
    assert.equal(f.state.textureAllocations, allocations);
    f.records.delete('b');
    assert.throws(() => renderer.syncTextures(['b']));
    assert.deepEqual(residency(renderer), snapshot);
  } finally {
    renderer.destroy();
  }
});

test('failed texture upload rolls back staged resources and permits retry', () => {
  const f = fixture();
  const renderer = f.create();
  try {
    const old = residency(renderer);
    const upload = f.gl.texImage2D;
    let calls = 0;
    f.gl.texImage2D = (...args) => {
      upload(...args);
      if (++calls === 4) f.state.errors.push(f.gl.OUT_OF_MEMORY);
    };
    assert.throws(() => renderer.syncTextures(['b', 'c']));
    assert.deepEqual(residency(renderer), old);
    assert.equal(f.state.deletedTextures.length, 2);
    f.gl.texImage2D = upload;
    renderer.syncTextures(['b', 'c']);
    assert.deepEqual(residency(renderer).keys, ['b', 'c']);
    assert.equal(residency(renderer).released, 1);
  } finally {
    renderer.destroy();
  }
});

test('world and texture replacement roll back together on mesh failure and can be retried', () => {
  const f = fixture();
  const renderer = f.create();
  try {
    const oldWorld = renderer.world;
    const oldScene = renderer.gpuScene;
    const old = residency(renderer);
    const programCount = f.state.programAllocations;
    const dynamicBuffers = renderer.host.dynamicBuffers;
    const program = renderer.host.program;
    f.options.bufferUploadErrorAt = f.state.bufferUploads.length + 2;
    const next = world('b');
    assert.throws(() => renderer.replaceWorld(next, { textureKeys: ['b'] }));
    assert.equal(renderer.world, oldWorld);
    assert.equal(renderer.gpuScene, oldScene);
    assert.deepEqual(residency(renderer), old);
    renderer.render(frame);
    assert.ok(f.state.drawCalls > 0);
    delete f.options.bufferUploadErrorAt;
    renderer.replaceWorld(next, { textureKeys: ['b'] });
    assert.equal(renderer.world, next);
    assert.deepEqual(residency(renderer).keys, ['b']);
    assert.equal(f.state.programAllocations, programCount);
    assert.equal(renderer.host.dynamicBuffers, dynamicBuffers);
    assert.equal(renderer.host.program, program);
  } finally {
    renderer.destroy();
  }
});

test('world replacement rolls back on texture failure before retry', () => {
  const f = fixture();
  const renderer = f.create();
  try {
    const oldWorld = renderer.world;
    const old = residency(renderer);
    const oldTexture = renderer.host.textureRegistry.get('a').texture;
    const oldBuffers = renderer.host.meshBuffers;
    const bufferCount = f.state.bufferAllocations;
    const upload = f.gl.texImage2D;
    f.gl.texImage2D = (...args) => {
      upload(...args);
      f.state.errors.push(f.gl.OUT_OF_MEMORY);
    };
    const next = world('b');
    assert.throws(() => renderer.replaceWorld(next, { textureKeys: ['alias', 'b'] }), /OUT_OF_MEMORY/);
    assert.equal(renderer.world, oldWorld);
    assert.deepEqual(residency(renderer), old);
    assert.equal(renderer.host.meshBuffers, oldBuffers);
    assert.equal(f.state.deletedBuffers.length, f.state.bufferAllocations - bufferCount);
    assert.equal(f.state.deletedTextures.length, 1);
    assert.ok(!f.state.deletedTextures.includes(oldTexture));
    f.binds.length = 0;
    renderer.render(frame);
    assert.equal(f.binds.at(-1), oldTexture);
    f.gl.texImage2D = upload;
    renderer.replaceWorld(next, { textureKeys: ['b'] });
    assert.equal(renderer.world, next);
    assert.deepEqual(residency(renderer).keys, ['b']);
  } finally {
    renderer.destroy();
  }
});

test('context restoration uses the last committed subset and teardown releases once', () => {
  const f = fixture();
  const renderer = f.create();
  renderer.syncTextures(['alias', 'b']);
  f.canvas.emit('webglcontextlost', { preventDefault() {} });
  assert.equal(residency(renderer), null);
  const count = f.state.textureAllocations;
  const oldWorld = renderer.world;
  assert.throws(() => renderer.syncTextures(['c']));
  assert.throws(() => renderer.replaceWorld(world('c'), { textureKeys: ['c'] }));
  assert.equal(renderer.world, oldWorld);
  assert.equal(f.state.textureAllocations, count);
  f.canvas.emit('webglcontextrestored');
  assert.deepEqual(residency(renderer).keys, ['alias', 'b']);
  assert.equal(f.state.textureAllocations, count + 2);
  renderer.destroy();
  const deleted = f.state.deletedTextures.length;
  renderer.destroy();
  assert.equal(f.state.deletedTextures.length, deleted);
  assert.equal(f.canvas.listenerCount('webglcontextlost'), 0);
});

test('worldless preparation and legacy replacement retain the chosen keys', async () => {
  const f = fixture();
  const keys = new Set(['a']);
  const renderer = f.create({ world: null, textureKeys: keys });
  try {
    keys.add('c');
    assert.throws(() => renderer.syncTextures(['b']), /ready renderer/);
    await renderer.prepareSharedResources();
    assert.deepEqual(residency(renderer).keys, ['a']);
    renderer.replaceWorld(world('a'));
    const allocations = f.state.textureAllocations;
    renderer.replaceWorld(world('a'));
    assert.equal(f.state.textureAllocations, allocations);
    f.canvas.emit('webglcontextlost', { preventDefault() {} });
    const next = world('a');
    renderer.replaceWorld(next);
    f.canvas.emit('webglcontextrestored');
    assert.throws(() => renderer.syncTextures(['b']), /ready renderer/);
    await renderer.prepareSharedResources();
    assert.equal(renderer.world, next);
    assert.deepEqual(residency(renderer).keys, ['a']);
  } finally {
    renderer.destroy();
  }
});

test('omitting textureKeys keeps the legacy full catalog behavior', () => {
  const f = fixture();
  f.provider.getTextureKeys = () => ['a', 'alias', 'b', 'c'];
  const renderer = f.create({ textureKeys: undefined });
  try {
    assert.deepEqual(residency(renderer).keys, ['a', 'alias', 'b', 'c']);
    assert.equal(residency(renderer).allocations, 3);
    renderer.replaceWorld(world('c'));
    assert.deepEqual(residency(renderer).keys, ['a', 'alias', 'b', 'c']);
  } finally {
    renderer.destroy();
  }
});

test('retained upload identities cannot silently change image or wrapping', () => {
  const f = fixture();
  const renderer = f.create();
  try {
    const old = residency(renderer);
    const record = f.records.get('a');
    const originalImage = record.image;
    record.image = { ...originalImage };
    assert.throws(() => renderer.syncTextures(['a']));
    assert.deepEqual(residency(renderer), old);
    record.image = originalImage;
    record.wrap = 'repeat';
    assert.throws(() => renderer.syncTextures(['a']));
    assert.deepEqual(residency(renderer), old);
    record.wrap = 'clamp';
    renderer.syncTextures(['a']);
    assert.equal(residency(renderer).uploaded, 0);
  } finally {
    renderer.destroy();
  }
});
