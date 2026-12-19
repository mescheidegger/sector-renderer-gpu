# sector-renderer-gpu

A small browser/WebGL renderer for sector-authored, 2.5D retro-FPS-style worlds.

The package turns sector polygons into static floors, ceilings, and walls, then presents camera-facing sprites, arbitrary world quads, and screen overlays each frame. It is asset-loader agnostic and contains no assumptions about gameplay, input, physics, or simulation.

## Features

- Static sector geometry with textured or flat-colored walls, floors, and ceilings
- Directionally projected panoramic materials for sky-projected ceilings
- Height-aware portals between neighboring sectors
- Camera-facing sprites, caller-generated world quads, and screen overlays
- Caller-owned textures, including atlas regions for dynamic presentation that share one GPU upload
- World replacement, viewport resizing, diagnostics, and optional seam debugging
- Plain JavaScript API with public JSDoc; no TypeScript or runtime dependencies

## What this package is—and is not

This is the rendering layer of an engine. The caller owns the application loop and supplies a render-ready world plus every frame's camera and presentation objects. World distances have no prescribed real-world scale.

It intentionally does **not** provide a game loop, player controller, physics/collision, AI, gameplay entities, map editor or authoring DSL, asset loading, audio, or input handling. It is not a Node/headless renderer and does not support server-side rendering (SSR).

## Installation

`sector-renderer-gpu` is currently distributed directly from this GitHub repository and is not published to the npm registry.

Install it directly from GitHub:

```sh
npm install github:mescheidegger/sector-renderer-gpu
```

To keep a local copy, clone the repository:

```sh
git clone https://github.com/mescheidegger/sector-renderer-gpu.git
```

Another local project can then install that copy by filesystem path, for example:

```sh
npm install ../sector-renderer-gpu
```

In either case, import the installed package by its package name:

```js
import { SectorRenderer } from 'sector-renderer-gpu';
```

## Quick Start: Hello Room

This complete browser module creates a canvas, generates its own checker texture, builds a rectangular room, and renders it. The vertices are counter-clockwise here for readability, although either winding is accepted.

```js
import { SectorRenderer } from 'sector-renderer-gpu';

const canvas = document.createElement('canvas');
document.body.append(canvas);

// CanvasImageSource generated locally: no image loader or external asset needed.
const checker = document.createElement('canvas');
checker.width = checker.height = 64;
const paint = checker.getContext('2d');
paint.fillStyle = '#263238';
paint.fillRect(0, 0, 64, 64);
paint.fillStyle = '#607d8b';
paint.fillRect(0, 0, 32, 32);
paint.fillRect(32, 32, 32, 32);

const textureRecord = {
  image: checker,
  uploadKey: 'checker-image',
  uvRect: { u0: 0, v0: 0, u1: 1, v1: 1 },
  width: 64,
  height: 64,
  sourceSize: { w: 64, h: 64 }
};

const textureProvider = {
  getTextureKeys() {
    return ['checker'];
  },
  getTexture(key) {
    return key === 'checker' ? textureRecord : null;
  }
};

const vertices = [
  { x: -4, y: -3 },
  { x:  4, y: -3 },
  { x:  4, y:  3 },
  { x: -4, y:  3 }
];

const world = {
  sectors: [{
    id: 'room',
    vertices,
    walls: [
      { a: 0, b: 1, material: 'checker' },
      { a: 1, b: 2, material: 'checker' },
      { a: 2, b: 3, material: 'checker' },
      { a: 3, b: 0, material: 'checker' }
    ],
    floor: 0,
    ceil: 3,
    floorMaterial: 'checker',
    ceilingMaterial: 'checker',
    lightLevel: 1
  }],
  dynamicSectorIds: [],
  portalOpenings: []
};

const renderer = new SectorRenderer({
  world,
  canvas,
  width: 960,
  height: 540,
  pixelRatio: window.devicePixelRatio,
  textureProvider
});

// At yaw = 0 the camera looks toward +Y.
renderer.render({
  camera: { x: 0, y: -1, z: 1.6, yaw: 0 }
});

// Later, for example:
// renderer.resize(1280, 720, { pixelRatio: window.devicePixelRatio });
// renderer.replaceWorld(anotherWorld);
// renderer.destroy();
```

`camera` is required. `sprites`, `worldQuads`, and `overlays` may be omitted (or explicitly `undefined`) and default to empty arrays. Explicit `null` is invalid for collection fields.

## Coordinate System

- **X and Y** form the horizontal world plane. **Z** is vertical; increasing Z means up.
- A camera's `x`, `y`, and `z` are its eye position in the same world units as sector geometry.
- `yaw` is in **radians**. `yaw = 0` faces **+Y**; `Math.PI / 2` faces **+X**. Increasing yaw turns from +Y toward +X (clockwise when the XY plane is viewed from above with +Y at the top).
- Camera pitch and roll are not supported. The view remains level with world Z as up.
- Units are intentionally scale-agnostic. Use one consistent scale for coordinates, heights, sprite dimensions, projection clipping distances, and UV scale.

The +Y-at-zero yaw convention may differ from engines that use +X as forward; adapters must convert their camera heading explicitly.

## World Model

A `SectorRenderWorld` is:

```js
{
  sectors: RendererSector[],          // required
  dynamicSectorIds: (string|number)[],// optional; default []
  portalOpenings: PortalOpening[]     // optional; default []
}
```

Optional world collections, including per-wall `portalLinks`, follow the same rule: omission or `undefined` means empty, while explicit `null` is invalid.

### `RendererSector`

| Field | Requirement | Meaning/default |
| --- | --- | --- |
| `id` | Required, string or number | Exact identity used by references. IDs must be unique and must not collide after string conversion. |
| `vertices` | Required array | Ordered `RendererVertex` polygon coordinates. |
| `walls` | Required array | Wall spans referencing entries in `vertices`. |
| `floor` | Required | Finite floor Z. |
| `ceil` | Required | Finite ceiling Z greater than `floor`. |
| `floorMaterial` | Optional string/null | Floor material key, resolved directly through the `TextureProvider` or through a configured material animation; absent/null uses flat color. |
| `floorUvOrigin` | Optional `{ x, y }` | Finite world-space origin subtracted from static floor planar UVs. Omission preserves absolute world-space mapping. |
| `ceilingMaterial` | Optional string/null | Ceiling material key, resolved directly through the `TextureProvider` or through a configured material animation; absent/null uses flat color. |
| `ceilingProjection` | Optional `'world'` or `'sky'` | Defaults to `'world'`. World ceilings use planar world-space UVs; sky ceilings use direction-derived panoramic UVs. Other values are rejected. Floors remain world-projected and walls are unaffected. |
| `floorColor` | Optional number | `0xRRGGBB` flat-color fallback. Otherwise derived from wall colors (or gray). |
| `ceilColor` | Optional number | `0xRRGGBB` flat-color fallback. Otherwise derived from wall colors (or gray). |
| `lightLevel` | Optional number | Defaults to `1`. Values `0..1` are direct; values above 1 are interpreted on a `0..255` scale; the result is clamped to `0..1`. |
| `parentSectorId` | Optional exact sector ID | Advanced nested-sector hint. A child omits its ceiling; a child floor matching its parent's floor is also omitted. The relationship is not a general scene graph. |
| `solidBottomZ` | Optional finite number | Explicit physical bottom of a contained solid. Its sides span from this elevation to the child floor; omission retains the parent-floor fallback. |
| `solidBottomMaterial` | Optional material key | Material for the downward-facing underside emitted at `solidBottomZ`. |

### `RendererVertex`

```js
{ x: number, y: number }
```

Both values are horizontal world coordinates. Z comes from the containing sector's `floor` and `ceil`.

### `RendererWall`

```js
{
  a: number,                 // required vertex index
  b: number,                 // required vertex index
  material?: string | null,
  color?: number,
  portalTo?: string | number | null,
  portalLinks?: Array<{ sectorId: string | number, bottomZ: number, topZ: number }>,
  uvScale?: number,
  uvScaleV?: number,
  uvOffsetV?: number,
  uvFlipU?: boolean
}
```

- `a` and `b` index `sector.vertices`; they define the authored direction of the span.
- `material` is an opaque material key resolved directly through the `TextureProvider` or through a configured material animation. Null/absent material renders with `color` (`0xffffff` by default).
- `color` is an RGB integer `0xRRGGBB` and remains the fallback tint if no usable texture exists.
- `portalTo` is the **exact** ID of the sector on the other side. See [Portals](#portals).
- `portalLinks` declares exact vertically bounded neighbors and is mutually exclusive with non-null `portalTo`.
- A positive finite `uvScale` means horizontal world units per texture repeat. Missing, zero, negative, or non-finite values fall back to `1`. A positive finite `uvScaleV` sets vertical world units per repeat (default 1). `uvOffsetV` sets the world Z at vertical UV zero (default 0). `uvFlipU` mirrors horizontal sampling across the authored wall’s sampled span, preserving scale, crop, and continuity across renderer splits.

### Polygon and wall conventions

Floors and ceilings are triangulated from `vertices`; both clockwise and counter-clockwise simple polygons are supported. Do not repeat the first vertex at the end. Concave simple polygons are supported. Sector polygons must be non-degenerate simple polygons. If a structurally valid polygon cannot be triangulated, scene construction throws an error identifying the affected sector.

Walls are explicit spans rather than being synthesized from polygon edges. For a closed room, provide one wall for every polygon boundary edge, normally in the same cyclic order as the vertices. The shallow public validator checks finite vertex coordinates, finite ordered heights, and wall vertex references. It does not verify boundary coverage, winding, polygon simplicity, or other topology; comprehensive geometric/topological correctness remains the caller's responsibility.

### Sky-projected ceilings

A sector can keep its ordinary ceiling polygon while sampling its ceiling material as a camera-relative panorama:

```js
{
  id: 'courtyard',
  // vertices, walls, floor, and ceil...
  ceilingMaterial: 'panorama',
  ceilingProjection: 'sky'
}
```

The ceiling triangles remain the visibility and masking surface. With `'sky'`, texture coordinates come from camera/view direction instead of the ceiling's planar coordinates: yaw changes the visible horizontal portion, while camera translation, authored sector XY position, and ceiling height do not translate the panorama or determine its apparent distance. Horizontal sampling wraps continuously through 360 degrees. Omitting `ceilingProjection`, or setting it to `'world'`, preserves existing ceiling rendering. Camera pitch and roll remain unsupported by the renderer generally.

Sky-projected surfaces display their sampled color at full brightness, independent of sector `lightLevel`. This also applies to submitted world quads with `projection: 'sky'`. Walls, floors, and world-projected ceilings continue to use their sector lighting. Ceiling geometry, depth testing, texture filtering, and alpha behavior are unchanged.

Static draw grouping distinguishes material, projection mode, surface type, and shared-wall sidedness. One texture key may safely appear on world- and sky-projected surfaces. Ordinary walls remain double-sided; each shared-solid face is wound and culled toward its owning sector interior. This preserves both sector materials without letting the reverse face win a distant depth tie. Floors and ceilings retain their existing back-face culling.

## Portals

A normal portal is a wall whose `portalTo` references the neighboring sector. Adjacent sectors normally author geometrically coincident, overlapping shared-wall spans in opposite directions and reference one another reciprocally:

```js
const world = {
  sectors: [
    {
      id: 'west', floor: 0, ceil: 3,
      vertices: [
        { x: -4, y: -2 }, { x: 0, y: -2 },
        { x: 0, y: 2 }, { x: -4, y: 2 }
      ],
      walls: [
        { a: 0, b: 1, material: 'wall' },
        { a: 1, b: 2, material: 'wall', portalTo: 'east' },
        { a: 2, b: 3, material: 'wall' },
        { a: 3, b: 0, material: 'wall' }
      ]
    },
    {
      id: 'east', floor: 0, ceil: 3,
      vertices: [
        { x: 0, y: -2 }, { x: 4, y: -2 },
        { x: 4, y: 2 }, { x: 0, y: 2 }
      ],
      walls: [
        { a: 0, b: 1, material: 'wall' },
        { a: 1, b: 2, material: 'wall' },
        { a: 2, b: 3, material: 'wall' },
        { a: 3, b: 0, material: 'wall', portalTo: 'west' }
      ]
    }
  ]
};
```

One matching side declaring `portalTo` is sufficient for the current seam resolver, so one-way metadata can render an opening. Nevertheless, reciprocal, coincident, oppositely oriented walls are the recommended authoring contract: it is unambiguous, supplies materials from both sides, and describes a genuinely traversable shared boundary. `portalTo` affects rendering only; traversal and collision are external.

The visible opening is normally the vertical overlap of both sectors: `max(floor)` through `min(ceil)`. Any non-overlap is rendered as upper/lower wall bands.

### `PortalOpening` presentation metadata

`portalOpenings` optionally constrains or decorates a normal portal without changing sector connectivity:

```js
{
  wallRef: { sectorId: 'west', wallIndex: 1 },
  bottomZ: 0.5,
  topZ: 2.5,
  trimMaterial: 'portal-trim'
}
```

`WallRef.sectorId` uses exact ID identity and `wallIndex` is zero-based. At most one opening may reference a wall. Finite bounds with `topZ > bottomZ` are intersected with both sectors' height overlap. If either bound is missing/non-finite or `topZ <= bottomZ`, both custom bounds are ignored and normal sector overlap is used. A non-null `trimMaterial` must be a non-empty string; it adds narrow textured side strips around a valid opening. This is generic portal presentation metadata, not a gameplay or moving-boundary API.

## Dynamic Sectors

`dynamicSectorIds` contains exact sector IDs whose floor heights the caller controls. Use `createDynamicSectorWorldQuads(world)` with the same world passed to `SectorRenderer` to prepare their replacement presentation:

```js
import { createDynamicSectorWorldQuads } from 'sector-renderer-gpu';

const buildDynamicQuads = createDynamicSectorWorldQuads(world);
// Each update supplies absolute floor Z values, keyed by exact dynamic sector ID.
const floorZBySectorId = new Map([['platform', currentFloorZ]]);
renderer.render({ camera, timeSeconds, worldQuads: buildDynamicQuads(floorZBySectorId) });
```

The builder uses the same surface triangulation, seam resolution, material ownership, UV mapping, lighting, deduplication, and corner stitching as the static mesh. It replaces all dependent seam surfaces, including bands owned by static neighbors, and preserves nested-floor suppression. Seams whose offset/coplanar geometry can interact stay together in the replacement batch. Ceilings retain their normal static sector/parent behavior.

Floor heights must be finite and below the sector ceiling. Omitted IDs use their authored floor heights. Authored portal-link bounds remain fixed and are intersected with both sectors' current vertical extents. The caller owns movement, timing, and simulation; the builder does not mutate the world or advance motion. Recreate it when topology, materials, ceilings, dynamic IDs, or portal metadata change, alongside `renderer.replaceWorld(world)`. Returned arrays are cached for unchanged heights and should be treated as read-only. This API supports vertical floor movement, not arbitrary sector deformation.

ID identity is strict: numeric `1` and string `"1"` are not interchangeable in `dynamicSectorIds`, `portalTo`, or wall references. In addition, sector definitions cannot contain both IDs because IDs must also be unique after `String(id)` conversion; this prevents ambiguous diagnostic/seam keys.

## Materials

All public material keys are non-empty **strings** and are opaque to the renderer:

- `wall.material`
- `sector.floorMaterial`
- `sector.ceilingMaterial`
- `portalOpening.trimMaterial`

Static material keys resolve either directly through the caller's `TextureProvider` or through a configured material animation whose frames are provider keys. A null/absent static surface material selects its flat-color fallback. Static geometry also uses that fallback when its resolved key is not present in the **successfully created** texture registry. This is different from a declared startup texture failing: the requesting operation fails rather than silently substituting a color. Dynamic sprites/quads/overlays with a key that is not usable in the registry are skipped unless a world quad supplies a `color` fallback. Quads returned by `createDynamicSectorWorldQuads` preserve static material animation and flat-color fallback semantics. Numeric material keys are rejected at the world boundary so every material obeys the string-key contract.

Static walls, floors, and `'world'` ceilings use baked world/planar repeating coordinates and are not remapped through a record's `uvRect` at draw time. A `'sky'` ceiling instead derives UVs at draw time from viewing direction. Consequently, use **full-image texture records for repeating static materials**, including panoramic sky materials. Atlas sub-region records work with the default UV generation used by sprites, world quads, and overlays, but are not a safe source for a wrapping sky panorama or a general repeating static-world material.

Repeat intent is declared by the texture record's optional `wrap` field. Explicit `wrap: 'repeat'` records use native `REPEAT`, mipmaps, and anisotropy when their uploaded dimensions are power-of-two. Under WebGL1, repeating NPOT images remain `CLAMP_TO_EDGE` and non-mipmapped at upload, while the fragment shader emulates bilinear repeat across both axes. This preserves the full source-image repeat period for coordinates outside `0..1` without resizing the source. Explicit `wrap: 'clamp'` records always clamp; POT clamp records retain mipmaps. Repeating records must use a full-image `uvRect` because atlas neighbours cannot safely participate in repetition. Omitting `wrap` retains the legacy dimension-based behavior for existing providers.

## TextureProvider

A provider lists the texture catalog and returns a ready browser image record for each requested key.

```js
const textureProvider = {
  getTextureKeys() { return ['stone']; },
  getTexture(key) {
    if (key !== 'stone') return null;
    return {
      image: stoneImage,
      uploadKey: 'stone-image',
      wrap: 'repeat',
      uvRect: { u0: 0, v0: 0, u1: 1, v1: 1 },
      width: 128,
      height: 128,
      sourceSize: { w: 128, h: 128 }
    };
  }
};
```

`getTextureKeys()` returns a duplicate-free catalog of non-empty strings. By default the renderer requests every key. Pass `textureKeys` to prepare a subset. Material animation definitions are checked against the full catalog. Include every frame needed by the current world and presentation in the requested subset.

For every requested key, `getTexture(key)` must synchronously return a valid, uploadable `RendererTextureRecord`. Unrequested keys may return `null`. Missing records, invalid UVs or dimensions, incompatible images or sampling for one `uploadKey`, and GPU errors abort the operation and release newly staged handles.

### `RendererTextureRecord`

| Field | Requirement | Meaning |
| --- | --- | --- |
| `image` | Required | A non-null WebGL `texImage2D` browser source, normally `HTMLImageElement`, `HTMLCanvasElement`, `ImageBitmap`, `ImageData`, `HTMLVideoElement`, or `OffscreenCanvas` where supported by the browser/WebGL implementation. |
| `uploadKey` | Required non-empty string | Stable identity of the underlying GPU upload. Multiple logical keys can share one upload. The same `uploadKey` plus the same image object is allowed; the same key with a different image object is rejected. |
| `wrap` | Optional `'clamp'` or `'repeat'` | Explicit sampling intent. Repeat works for POT and NPOT full-image uploads; repeat records must use the full `0..1` `uvRect`. Omission preserves legacy dimension-based selection. |
| `uvRect` | Required | Normalized atlas bounds in `0..1`: `{u0,v0,u1,v1}` with non-reversed ranges. Full texture: `{ u0: 0, v0: 0, u1: 1, v1: 1 }`. |
| `width`, `height` | Required positive numbers | Logical dimensions of this key/region, not necessarily the uploaded image's pixel dimensions. They are sprite sizing fallbacks. |
| `sourceSize` | Optional `{w,h}` or null | Positive untrimmed logical dimensions. Sprite auto-sizing prefers these, allowing a trimmed atlas sprite to retain its original layout size. |

Two atlas keys used by dynamic presentation can share an upload:

```js
const records = {
  iconA: { image: atlas, uploadKey: 'ui-atlas', uvRect: { u0: 0, v0: 0, u1: .5, v1: 1 }, width: 32, height: 64 },
  iconB: { image: atlas, uploadKey: 'ui-atlas', uvRect: { u0: .5, v0: 0, u1: 1, v1: 1 }, width: 32, height: 64 }
};
const provider = {
  getTextureKeys: () => Object.keys(records),
  getTexture: (key) => records[key] ?? null
};
```

Sharing by `uploadKey` is generic, but `uvRect` sub-regions are applied by default only to sprites, world quads, and overlays. Repeating static materials use `wrap: 'repeat'` with a full-image record (`0..1` UV rectangle). POT sources take the native mipmapped path; NPOT sources take the WebGL1-safe shader-repeat path.

## Rendering Frames

```js
renderer.render({ camera, sprites, worldQuads, overlays });
```

### `RendererCamera`

```js
{ x: 0, y: -2, z: 1.6, yaw: 0 }
```

All four finite numbers are required. Position is the eye in world coordinates. Yaw follows the [coordinate convention](#coordinate-system); there is currently no pitch.

### `RendererSprite`

```js
{
  textureKey: 'character', // required
  x: 1, y: 2, z: 0,       // required; z is floor when anchor='floor'
  width: 1, height: 2,     // optional
  size: 1,                 // optional shared fallback
  anchor: 'floor',         // 'center' (default) or 'floor'
  opacity: 1,
  order: 0,
  flipX: false,
  flipV: false,
  surfaceConstraints: [{ normal: { x: 1, y: 0 }, point: { x: 0, y: 2 } }]
}
```

Sprites are vertical billboards: they rotate around world Z to face the camera and stay upright; they do not pitch toward it. `'center'` places the quad center at `z`; `'floor'` places its bottom at `z`. Values other than these two are not supported (the current renderer treats them like `'center'`, but callers must not rely on that fallback).

Each dimension resolves independently in this order: explicit `width`/`height`, then `size`, then texture `sourceSize.w`/`.h`, then texture logical `width`/`height`, then `1`. Thus setting only `width` still allows height to come from later fallbacks. Sprites draw far-to-near. `order` (default `0`, ascending) breaks equal-distance ties; it is not a global Z index. `opacity` defaults to `1`; `flipX` and `flipV` reverse texture sampling horizontally and vertically.

`surfaceConstraints` is optional presentation metadata for keeping an upright billboard in front of vertical world surfaces as the camera angle changes. Each constraint has a horizontal `normal` pointing toward the allowed side and a horizontal `point` located on the actual surface plane. An optional nonnegative `clearanceOffset` requests spacing beyond the billboard's projected half-width, such as clearance for geometry extending in front of its reference plane. The renderer normalizes valid normals and ignores zero-length or non-finite constraints. It measures the submitted center's signed distance from each plane—thereby preserving spacing already applied by the caller—and shifts the center by the minimum additional displacement that clears every supplied surface. A plane already farther away than the projected billboard half-width requires no additional push. A sprite without active valid constraints uses its submitted position exactly as a normal billboard does. Setting `surfaceAttachment.mode` to `'preserve-screen-anchor'` moves the center toward the camera by a scale factor and uniformly applies that factor to the billboard dimensions. This camera-centered transformation leaves every vertex on its original camera ray, preserving the complete projected screen geometry while solving all surface planes as a one-dimensional feasible scale interval. If no positive scale is feasible, the submitted placement is retained. Omitting `surfaceAttachment` uses the default minimum-displacement multi-plane solver at full scale.

```js
{
  textureKey: 'effect',
  x: 4.02, y: 2, z: 1,
  size: 1.2,
  surfaceConstraints: [
    { normal: { x: 1, y: 0 }, point: { x: 4, y: 2 } },
    { normal: { x: 0, y: 1 }, point: { x: 4, y: 2 } }
  ]
}
```

The renderer does not inspect world geometry, determine collisions, detect corners, or derive these normals. The rendering-only caller supplies constraints obtained from its own presentation or simulation logic. Constrained sprites are sorted using their resolved presentation center; other transparent-sprite sorting behavior is unchanged.

### `RendererWorldQuad`

```js
{
  textureKey: 'energy',
  corners: [
    [0, 2, 3], // top-left
    [2, 2, 3], // top-right
    [2, 2, 0], // bottom-right
    [0, 2, 0]  // bottom-left
  ],
  opacity: 1,
  alphaMode: 'blend',       // 'opaque', 'mask', or 'blend'
  alphaCutoff: 0.5,         // used only by 'mask'
  lightLevel: 0.65,
  flipX: false,
  flipV: false
}
```

`textureKey` and exactly four cyclic `[x, y, z]` corners are required. With default UVs, use **top-left, top-right, bottom-right, bottom-left** as viewed from the intended front. A triangle can repeat its third corner as the fourth. Default UVs map the texture record's atlas rectangle to that order. `flipX` reverses its left/right coordinates, `flipV` reverses its top/bottom coordinates, and enabling both reverses both axes. Optional `uvs` supplies four `[u,v]` pairs in the same order; these are direct normalized uploaded-image coordinates, so custom UVs take responsibility for atlas placement and supersede both flip flags. `lightLevel` defaults to `1`; values from `0..1` are direct brightness scalars, while values above `1` are interpreted on a `0..255` scale, and the resulting value is clamped to `0..1`. These semantics intentionally match `RendererSector.lightLevel` and are particularly useful when `worldQuads` provide replacement geometry for `dynamicSectorIds`.

`alphaMode` makes world compositing explicit. `'opaque'` ignores calculated fragment alpha, writes opaque color, and writes depth. `'mask'` discards fragments whose combined texture/color/opacity alpha is below `alphaCutoff` (default `0.5`); surviving fragments are opaque and write depth. `'blend'` preserves calculated alpha, depth-tests without writing depth, and joins billboard sprites in one camera-forward, back-to-front transparent-world queue. Object-level sorting cannot perfectly composite intersecting translucent surfaces.

For compatibility, an omitted `alphaMode` resolves in one place: a quad with `opacity < 1` or color alpha below `1` is `'blend'`; otherwise a textured quad is `'mask'` so transparent texture holes remain holes, while an untextured color quad is `'opaque'`. The renderer does not inspect texture pixels to infer translucency. Opaque and masked world quads draw before the transparent queue regardless of submission order.

Quads produced by `createDynamicSectorWorldQuads` explicitly use `'opaque'`, preserving the compositing and depth-write policy of their equivalent static renderer-generated surfaces without changing the omitted-mode behavior of caller-submitted world quads.

Renderer-generated surface quads also carry `surfaceType` (`'wall'`, `'floor'`, or `'ceiling'`), RGBA `color` (components in `0..1`), and `projection` (`'world'` by default, or `'sky'`). `surfaceType` enables material-animation resolution at the submitted `timeSeconds` and back-face culling for floors/ceilings. Shared-solid wall faces additionally set `cullBackFaces: true`, with cyclic corners wound toward their owning interior; other walls remain double-sided. Callers may explicitly set `cullBackFaces: true` to render only the front of their cyclic winding. Omission/false preserves the ordinary quad default; floors/ceilings always cull back faces. `color` is used when `textureKey` is null or its resolved texture is unavailable. Explicit UVs from the dynamic builder use the same full-image repeating coordinates as static surfaces.

### `RendererOverlay`

```js
{
  textureKey: 'reticle',
  anchorX: 0.5,
  anchorY: 0.5,
  offsetX: 0,
  offsetY: 0,
  width: 32,
  height: 32,
  pivotX: 0.5,
  pivotY: 0.5,
  rotation: 0,
  opacity: 1,
  order: 0
}
```

`textureKey`, normalized `anchorX`/`anchorY`, and dimensions are required. Anchor origin `(0,0)` is the logical viewport's top-left and `(1,1)` its bottom-right. Overlay `offsetX`, `offsetY`, `width`, and `height` are logical viewport pixels. Pivots are normalized within the overlay: `(0,0)` top-left, `(0.5,0.5)` center (default), `(1,1)` bottom-right. Rotation is radians around the pivot; positive values appear clockwise on screen because screen Y grows downward. Overlays draw after the world with depth testing disabled, sorted by ascending `order` (default `0`).

The renderer retains logical viewport dimensions separately from the canvas backing store. `pixelRatio` increases or decreases backing-store and WebGL viewport resolution, but never changes overlay layout, offsets, or logical on-screen size.

## Projection

```js
import { DEFAULT_PROJECTION } from 'sector-renderer-gpu';
// { fovY: Math.PI / 3, near: 0.1, far: 512 }
```

Pass partial overrides as `projection: { fovY, near, far }`. `fovY` is vertical radians and must be finite, greater than `0`, and less than `Math.PI`. `near` must be finite and `> 0`; `far` must be finite and `> near`. Projection does not add camera pitch.

The default far plane includes long exterior sightlines and sky-ceiling visibility masks.
The 60° vertical FOV and `0.1` near plane preserve screen scale and close-range clearance.
Sky masks remain ordinary finite, depth-tested geometry. Raising `far` does not change
static mesh submission or allocate additional GPU resources, although more fragments may
survive clipping.

## Renderer Construction and Lifecycle

Recommended construction uses a caller-owned canvas, as in Quick Start:

```js
const renderer = new SectorRenderer({
  world, canvas, width: 960, height: 540,
  pixelRatio: window.devicePixelRatio,
  projection: { far: 300 },
  textureProvider,
  debug: { seam: { enabled: false } }
});
```

Constructor options:

| Option | Requirement | Behavior |
| --- | --- | --- |
| `world` | Optional | When supplied, valid `SectorRenderWorld`; static geometry and shared resources are built synchronously. Omit to prepare shared resources before installing a world. |
| `canvas` / `container` | Exactly one | A supplied canvas remains caller-owned. With a container, the renderer creates/appends a canvas and removes it on failed construction or `destroy()`. |
| `width`, `height` | Optional, default `1280`, `720` | Positive logical CSS viewport dimensions. |
| `pixelRatio` | Optional, default `1` | Positive finite backing-store multiplier; invalid values fall back to `1`. It does not affect logical overlay dimensions, and the renderer does not automatically read device DPR. |
| `projection` | Optional | Partial perspective override. |
| `textureProvider` | Required | Synchronous provider described above. |
| `textureKeys` | Optional | Initial resident keys as a unique string array or Set. Defaults to the provider catalog. |
| `debug` | Optional | Advanced seam diagnostics configuration. |

Normal lifecycle:

```text
construct → render many frames → resize as needed
          → optionally replaceWorld → render more → destroy
```

- `render(frame)` validates the required finite camera and that optional collections are arrays, then draws one frame.
- `resize(width, height, { pixelRatio = 1 } = {})` updates CSS size, backing-store size, viewport, and aspect. Pass DPR again when retaining a non-1 value.
- `replaceWorld(world)` rebuilds and uploads static geometry while preserving the WebGL context, canvas, shader, and texture registry. Replacement is transactional at a useful resource level: a build/upload failure leaves the previous world/mesh installed.
- `getStats()` returns the latest diagnostics snapshot.
- `destroy()` frees WebGL resources and removes only a renderer-created canvas. It is safe to call repeatedly. Do not render/resize/replace after destruction.

### Synchronize resident textures

```js
const renderer = new SectorRenderer({ canvas, textureProvider, textureKeys: ['ui'] });
await renderer.prepareSharedResources();
renderer.replaceWorld(world, { textureKeys: ['ui', 'stone', 'iconA'] });
renderer.syncTextures(new Set(['ui', 'stone', 'iconB']));
```

Both operations take the complete desired set, including shared entries. Pass an empty array or Set to release all textures. They run synchronously on a ready renderer. A failed combined replacement leaves the old world and textures installed. A texture-only change preserves all buffers. The one-argument `replaceWorld(world)` preserves residency and accepts CPU geometry during context loss.

Supply decoded images before requesting keys. Keep each resident upload's image object and sampling stable, even when swapping logical atlas aliases. After success, release only images no longer used by any resident key. Restoration requests exactly the last committed keys. While lost or restoring, wait for a ready renderer before changing residency.

`getStats().gpu.textureResidency` is null without an installed registry. Otherwise it reports frozen logical `keys`, unique `allocations`, estimated RGBA8 `gpuBytes` including generated mip levels, and `peakGpuBytes` during staging. `uploaded`, `retained`, `released` and CPU-side `uploadMs` describe the most recent successful registry installation. Counts use physical upload identities. Driver overhead and deferred GPU execution are outside the estimate.

### Prepare shared resources before a world

```js
const renderer = new SectorRenderer({ canvas, textureProvider, materialAnimations });
await renderer.prepareSharedResources();
renderer.replaceWorld(world);
// Render normally, replace more worlds, then renderer.destroy().
```

Without `world`, construction creates the canvas/context owner but no geometry, shaders, or GPU textures. `prepareSharedResources()` prepares the program, texture registry, sampling/capability state, and presentation buffers. It is idempotent when ready; concurrent calls return the same in-flight promise. Applications may begin preparation whenever preloaded provider images are available and await that same operation when they need their first world. The provider and the requested image records must remain available and stable throughout preparation and context restoration.

Preparation runs in batches with an 8 ms soft budget and at most 64 steps (texture records or individual upload stages). Each batch is scheduled in a task after an animation-frame opportunity, so paint and input can run between batches. Hidden documents use tasks without waiting for animation frames. One image upload, mipmap operation, or shader compilation is indivisible and can exceed the budget. The synchronous constructor drains these same staging steps without yielding; texture validation, deduplication, sampling, and rollback are identical.

Await preparation before the first `replaceWorld()`: calls in `unprepared`, `preparing`, or `failed` states throw. Rendering without a world or while preparing is a validated no-op. World installation uploads static geometry and any explicitly requested new textures, transactionally. Resizing is supported in every live state.

Destroy cancels queued work, rejects pending preparation, and immediately releases staged and installed resources. Preparation failure rejects, rolls back staging, and enters `failed`; callers may explicitly retry on the same owner. Context loss rejects the interrupted operation and invalidates staging without issuing cleanup calls on the lost context. Restoration automatically starts a fresh transaction on the same owner: renderers created without a world restore incrementally, while the existing synchronous construction path retains synchronous restoration. Call `prepareSharedResources()` during restoration to await it; while `lost`, it rejects. World replacement while lost/restoring retains the latest CPU mesh for restoration, as before. Callers must handle preparation rejection, including shutdown or context loss.

The renderer also recovers the same instance after browser WebGL context loss. It prevents the loss event's default behavior, enters `lost`, invalidates its GPU handles, and makes `render()` a GPU no-op with zero draw statistics until restoration. `replaceWorld()` remains CPU-active while unavailable, so the most recently accepted world is the one uploaded on restore. `resize()` updates the logical size, CSS size, and backing store without issuing GL calls, and the latest viewport is applied during restore. A successful restore rebuilds the program and locations, static mesh buffers, presentation vertex/fixed-index buffers, the last committed texture registry/uploads, global GL state, and viewport before returning to `ready`. The canvas itself is never replaced.

Restoration is transactional. If any rebuild stage fails, staged resources are released, the renderer returns to `lost`, and `getStats().gpu.restoreError` contains the contextual failure message. `destroy()` removes the two context listeners in every lifecycle state and prevents a later restore callback from rebuilding the renderer.

## Diagnostics

`getStats()` returns `{ backend: 'gpu', gpu: { ... } }`. The GPU object reports useful counts (sectors, authored walls, primitives, triangles, materials, textures, vertices, indices, and draw calls), timings (`buildMs`, `uploadInitMs`, `renderMs`), context `lifecycle` (`unprepared`, `preparing`, `failed`, `ready`, `lost`, `restoring`, or `destroyed`), nullable `restoreError`, and optional `seamDebug`. World counts are zero before installation. For incremental preparation, `uploadInitMs` includes the time spent yielding between batches. It is a diagnostics/performance payload, not mutable renderer state. Its detailed shape may evolve during the **0.x** release series; avoid persisting it as application data.

### Manual context-loss check

For a browser smoke test, run the game normally, select the renderer canvas in the DevTools Elements panel so it is available as `$0`, and execute the following in the Console:

```js
const canvas = $0;
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Select the renderer canvas in Elements first');
const gl = canvas.getContext('webgl');
const loseContext = gl.getExtension('WEBGL_lose_context');
loseContext.loseContext();
setTimeout(() => loseContext.restoreContext(), 2000);
```

The scene should stop receiving new GPU frames during the two-second loss without repeated WebGL errors, then resume on the same canvas after restoration. Continue through a campaign level transition afterward; the next level exercises `replaceWorld()` on the recovered renderer and should render normally. For the stricter replacement-during-loss case, call the application's normal `renderer.replaceWorld(nextWorld)` path between `loseContext()` and `restoreContext()` and confirm that only `nextWorld` appears after restore.

## Advanced Debugging

Seam debugging inspects how shared walls/portals were resolved:

```js
const debug = {
  seam: {
    enabled: true,
    targetSeamKey: 'known-internal-seam-key'
    // or targetWallRef: { sectorId: 'west', wallIndex: 1 }
  }
};
```

`enabled` activates collection. `targetWallRef` is usually the practical selector; `targetSeamKey` directly selects a diagnostic seam key and takes precedence. Results appear at `renderer.getStats().gpu.seamDebug`, including participants and resolution/deduplication information. Seam keys and the detailed debug payload are diagnostic and may evolve during 0.x.

## Public API Reference

### Primary API

- `SectorRenderer` — construct and operate a renderer.
- `DEFAULT_PROJECTION` — frozen default projection values.

### Utility API

These validators are retained for adapters, tooling, integration tests, and callers that want early boundary errors:

- `assertRendererWorld(world)` checks the shallow world shape, basic sector geometry (finite coordinates, valid heights, and wall vertex references), unique/exact references, portal-opening references, and string material keys. It returns the same object or throws `TypeError`. It does **not** comprehensively validate polygon topology.
- `assertRendererFrame(frame)` checks the camera and optional collection containers. It returns the same object or throws `TypeError`; individual sprite/quad/overlay fields remain caller responsibilities.
- `assertTextureProvider(provider)` checks the two required methods. It returns the provider or throws `TypeError`.
- `assertRendererTextureRecord(record, key?)` checks upload identity, UV bounds, and logical/source dimensions. It returns the record or throws `TypeError`.

`buildGpuScene` and `buildStaticMeshFromGpuScene` are deliberately **not public in 0.1.0**. Their intermediate formats are implementation details and have no stable external contract.

No package subpaths are public exports.

## Current Limitations

**Unsupported runtime capabilities:**

- Browser DOM plus WebGL are required; no Node, headless, SSR, or software rendering
- No camera pitch or roll
- Static meshes use WebGL 1 `Uint16` indices and fail before exceeding the 65,536-vertex/index-addressing capacity
- Polygon topology is not comprehensively validated; non-triangulatable sectors fail with an error
- Texture records must be ready when requested; image loading remains caller-owned

**Intentionally external to this renderer:** asset loading, game loop, controls, collision/physics, AI, gameplay, audio, map editing, and a map-authoring DSL.

## Browser Support / Environment

Use a modern browser with DOM canvas APIs, ES modules, and WebGL. Construction throws when WebGL context creation fails. Exact browser/version support has not yet been formalized.

## Assets and Licensing

The package includes no maps, art, textures, audio, or other game assets. Consumers supply and license every image exposed through their `TextureProvider`. The package source is available under the MIT License; this does not license consumer-supplied assets.

## Development Status

The package follows a `0.x` contract: the documented public API is suitable for use, while compatibility may evolve between minor releases before `1.0.0`.

## Animated static materials

`SectorRenderer` accepts an optional, generic `materialAnimations` array. Each entry declares a logical material key, two or more texture-provider frame keys, and a positive frame duration:

```js
new SectorRenderer({
  // other options...
  materialAnimations: [{
    materialKey: 'animated-liquid',
    frames: ['liquid-a', 'liquid-b', 'liquid-c'],
    frameDurationSeconds: 0.2
  }]
});
renderer.render({ camera, timeSeconds: simulationTime });
```

Every frame key must exist in the supplied `TextureProvider`; include all frames needed by the current world in the resident set. The logical key itself does not need a texture record. `timeSeconds` is optional and defaults to zero. The caller owns this simulation time: the renderer never creates an animation clock. Static mesh groups retain the logical material key, and drawing selects an already uploaded frame with `Math.floor(timeSeconds / frameDurationSeconds) % frames.length`. Geometry and textures are not rebuilt or uploaded per frame, and the mechanism applies equally to wall, floor, or ceiling groups.

### Vertically partitioned portals

`RendererWall` may declare either `portalTo?: RendererId | null` or `portalLinks?: Array<{ sectorId: RendererId, bottomZ: number, topZ: number }>`; a non-empty `portalLinks` array is mutually exclusive with `portalTo`. Each finite positive interval must be non-overlapping on its wall, reference an existing sector, and lie inside the shared vertical extent. Solid wall bands are emitted outside the declared openings. Reciprocity is recommended but not required by the reusable renderer boundary.

Static mesh groups are separated by material, projection, surface type, and shared-wall sidedness. Ordinary walls retain double-sided/no-cull presentation, shared-solid faces draw only toward their owning interiors, and planar floors/ceilings remain one-sided. For `dynamicSectorIds`, dependent floors and seams are omitted from the static mesh and supplied by `createDynamicSectorWorldQuads`, including reciprocal `portalTo`/`portalLinks` surfaces. This keeps both sides of each moving seam under the same renderer geometry rules.
