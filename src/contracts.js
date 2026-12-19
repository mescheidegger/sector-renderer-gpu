/**
 * Renderer-owned public contracts. Coordinates are world units and angles are radians.
 * @typedef {string|number} RendererId
 * @typedef {Object} RendererVertex
 * @property {number} x Horizontal X coordinate.
 * @property {number} y Horizontal Y coordinate.
 * @typedef {Object} RendererWall
 * @property {number} a Index of the wall's first vertex.
 * @property {number} b Index of the wall's second vertex.
 * @property {string|null} [material] Material key resolved directly through the TextureProvider or through a configured material animation; null/omitted uses flat color.
 * @property {number} [color=0xffffff] RGB fallback tint encoded as 0xRRGGBB.
 * @property {RendererId|null} [portalTo] Exact ID of the sector behind this wall.
 * @property {{sectorId:RendererId,bottomZ:number,topZ:number}[]} [portalLinks] Explicit vertically partitioned portal neighbors.
 * @property {number} [uvScale] Positive world units per horizontal texture repeat.
 * @property {number} [uvScaleV] Positive world units per vertical texture repeat (default 1).
 * @property {number} [uvOffsetV] World Z at vertical UV zero (default 0).
 * @property {boolean} [uvFlipU=false] Mirror horizontal sampling across the authored wall's sampled span; preserves scale/crop and continuity across renderer splits.
 * @typedef {Object} RendererSector
 * @property {RendererId} id Unique ID (also unique after String(id)).
 * @property {RendererVertex[]} vertices Ordered vertices of a simple polygon.
 * @property {RendererWall[]} walls Boundary wall spans referencing vertices.
 * @property {number} floor Floor Z coordinate.
 * @property {number} ceil Ceiling Z coordinate.
 * @property {number} [solidBottomZ] Explicit lower boundary of this contained sector's physical solid interval.
 * @property {string} [solidBottomMaterial] Material used by the downward-facing surface at solidBottomZ.
 * @property {{x:number,y:number}} [floorUvOrigin] Optional planar floor UV origin in world coordinates.
 * @property {string|null} [floorMaterial] Material key resolved directly through the TextureProvider or through a configured material animation.
 * @property {string|null} [ceilingMaterial] Material key resolved directly through the TextureProvider or through a configured material animation.
 * @property {'world'|'sky'} [ceilingProjection='world'] Ceiling texture coordinate projection.
 * @property {number} [floorColor] RGB fallback color encoded as 0xRRGGBB.
 * @property {number} [ceilColor] RGB fallback color encoded as 0xRRGGBB.
 * @property {number} [lightLevel=1] Values in 0..1 are direct brightness scalars; values above 1 use a 0..255 scale. The result is clamped to 0..1, and non-finite values default to 1.
 * @property {RendererId|null} [parentSectorId] Advanced nested-sector surface relationship.
 * @typedef {Object} WallRef
 * @property {RendererId} sectorId Exact sector ID.
 * @property {number} wallIndex Zero-based index into that sector's walls.
 * @typedef {Object} PortalOpening
 * @property {WallRef} wallRef Portal wall to decorate/constrain.
 * @property {number} [bottomZ] Opening lower bound.
 * @property {number} [topZ] Opening upper bound.
 * @property {string|null} [trimMaterial] Material key for side trim, resolved directly through the TextureProvider or through a configured material animation.
 * @typedef {Object} SectorRenderWorld
 * @property {RendererSector[]} sectors
 * @property {RendererId[]} [dynamicSectorIds=[]] Sectors with caller-controlled floor heights; their floors and dependent surfaces are replaced through createDynamicSectorWorldQuads.
 * @property {PortalOpening[]} [portalOpenings=[]]
 * @typedef {{x:number,y:number,z:number,yaw:number}} RendererCamera
 * @typedef {Object} RendererHorizontalPoint
 * @property {number} x Horizontal X coordinate.
 * @property {number} y Horizontal Y coordinate.
 * @typedef {Object} RendererVerticalSurfaceConstraint
 * @property {RendererHorizontalPoint} normal Horizontal normal pointing toward the allowed side; normalized internally.
 * @property {RendererHorizontalPoint} point Any horizontal point on the vertical surface plane.
 * @property {number} [clearanceOffset=0] Additional nonnegative clearance beyond the billboard's projected half-width.
 * @typedef {Object} RendererSurfaceAttachment
 * @property {'preserve-screen-anchor'} mode Moves and uniformly scales the sprite toward the camera so its complete projected screen geometry remains unchanged while obtaining clearance.
 * @typedef {Object} RendererSprite
 * @property {string} textureKey
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} [width]
 * @property {number} [height]
 * @property {number} [size]
 * @property {'center'|'floor'} [anchor='center']
 * @property {number} [opacity=1]
 * @property {number} [order=0]
 * @property {boolean} [flipX=false]
 * @property {boolean} [flipV=false]
 * @property {RendererVerticalSurfaceConstraint[]} [surfaceConstraints] Optional planes that keep this upright billboard in front of one or more vertical world surfaces.
 * @property {RendererSurfaceAttachment} [surfaceAttachment] Optional positioning behavior for a surface-attached sprite.
 * @typedef {Object} RendererWorldQuad
 * @property {[number[],number[],number[],number[]]} corners Four cyclic world-space corners; triangles repeat the third corner as the fourth.
 * @property {string|null} textureKey TextureProvider key, or a material key when surfaceType is supplied.
 * @property {number[]} [color] RGBA fallback color in 0..1; enables flat-color drawing when the texture is missing. Defaults to white for textured quads.
 * @property {'wall'|'floor'|'ceiling'} [surfaceType] Renderer surface semantics: animated material lookup and back-face culling for floors/ceilings. Produced by createDynamicSectorWorldQuads.
 * @property {'world'|'sky'} [projection='world'] Texture coordinate projection.
 * @property {boolean} [cullBackFaces=false] Draw only the front of the cyclic winding. Renderer-generated shared-solid faces use this to preserve per-side ownership; floors/ceilings always cull back faces.
 * @property {number} [opacity=1] Opacity scalar.
 * @property {'opaque'|'mask'|'blend'} [alphaMode] Compositing behavior. When omitted, opacity/color alpha below 1 selects blend; otherwise textured quads select mask and flat-color quads select opaque.
 * @property {number} [alphaCutoff=0.5] Mask threshold applied to combined texture/color opacity alpha; normalized to 0..1. Discarded fragments write neither color nor depth.
 * @property {number} [lightLevel=1] Values in 0..1 are direct brightness scalars; values above 1 use a 0..255 scale. The result is clamped to 0..1, and non-finite values default to 1.
 * @property {[number[],number[],number[],number[]]} [uvs] Four normalized uploaded-image texture coordinates.
 * @property {boolean} [flipX=false] Reverse horizontal texture sampling.
 * @property {boolean} [flipV=false] Reverse vertical texture sampling.
 * @typedef {Object} RendererOverlay
 * @property {string} textureKey
 * @property {number} anchorX Normalized horizontal viewport anchor.
 * @property {number} anchorY Normalized vertical viewport anchor.
 * @property {number} [offsetX=0] Horizontal offset in logical viewport pixels.
 * @property {number} [offsetY=0] Vertical offset in logical viewport pixels.
 * @property {number} width Width in logical viewport pixels.
 * @property {number} height Height in logical viewport pixels.
 * @property {number} [pivotX=0.5] Normalized horizontal pivot within the overlay.
 * @property {number} [pivotY=0.5] Normalized vertical pivot within the overlay.
 * @property {number} [rotation=0]
 * @property {number} [opacity=1]
 * @property {number} [order=0]
 * @typedef {{camera:RendererCamera,timeSeconds?:number,sprites?:RendererSprite[],worldQuads?:RendererWorldQuad[],overlays?:RendererOverlay[]}} RendererFrame
 * @typedef {{materialKey:string,frames:string[],frameDurationSeconds:number}} MaterialAnimation
 * @typedef {{fovY?:number,near?:number,far?:number}} RendererProjection
 * @typedef {{enabled?:boolean,targetSeamKey?:string,targetWallRef?:WallRef}} RendererSeamDebugOptions
 * @typedef {{seam?:RendererSeamDebugOptions}} RendererDebugOptions
 * @typedef {import('./textureProvider.js').TextureProvider} TextureProvider
 * @typedef {{world?:SectorRenderWorld,canvas?:HTMLCanvasElement,container?:HTMLElement,width?:number,height?:number,pixelRatio?:number,projection?:RendererProjection,textureProvider:TextureProvider,textureKeys?:string[]|Set<string>,materialAnimations?:MaterialAnimation[],debug?:RendererDebugOptions}} SectorRendererOptions
 */

const fail = (message) => { throw new TypeError(`[SectorRenderer] ${message}`); };
const normalizedId = (id) => String(id);
const isRendererId = (id) => typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id));
const assertRendererId = (id, label) => {
  if (!isRendererId(id)) fail(`${label} must be a string or finite number.`);
};
const assertMaterialKey = (value, label) => {
  if (value != null && (typeof value !== 'string' || value.length === 0)) fail(`${label} must be a non-empty string or null.`);
};

/**
 * Validates the public world shape and cross-references, then returns the same object.
 * This intentionally does not prove polygon topology or geometric correctness.
 * @param {SectorRenderWorld} world
 * @returns {SectorRenderWorld}
 * @throws {TypeError} When a checked API-shape or reference invariant is invalid.
 */
export function assertRendererWorld(world) {
  if (!world || typeof world !== 'object') fail('Renderer world must be an object.');
  if (!Array.isArray(world.sectors)) fail('Renderer world sectors must be an array.');
  const sectorById = new Map();
  const normalizedSectorIds = new Set();
  world.sectors.forEach((sector, index) => {
    if (!sector || typeof sector !== 'object') fail(`Sector at index ${index} must be an object.`);
    assertRendererId(sector.id, `Sector at index ${index} id`);
    if (!Array.isArray(sector.vertices)) fail(`Sector "${sector.id}" vertices must be an array.`);
    if (sector.vertices.length < 3) fail(`Sector "${sector.id}" must contain at least 3 vertices.`);
    if (!Array.isArray(sector.walls)) fail(`Sector "${sector.id}" walls must be an array.`);
    const key = normalizedId(sector.id);
    if (normalizedSectorIds.has(key)) fail(`Sector id "${key}" is duplicate or collides after string conversion.`);
    normalizedSectorIds.add(key);
    sectorById.set(sector.id, sector);
    sector.vertices.forEach((vertex, vertexIndex) => {
      if (!vertex || typeof vertex !== 'object' || Array.isArray(vertex)) fail(`Sector "${key}" vertex ${vertexIndex} must be an object.`);
      if (!Number.isFinite(vertex.x)) fail(`Sector "${key}" vertex ${vertexIndex} x must be finite.`);
      if (!Number.isFinite(vertex.y)) fail(`Sector "${key}" vertex ${vertexIndex} y must be finite.`);
    });
    if (!Number.isFinite(sector.floor)) fail(`Sector "${key}" floor must be finite.`);
    if (!Number.isFinite(sector.ceil)) fail(`Sector "${key}" ceil must be finite.`);
    if (sector.ceil <= sector.floor) fail(`Sector "${key}" ceil must be greater than floor.`);
    if (sector.solidBottomZ !== undefined && !Number.isFinite(sector.solidBottomZ)) {
      fail(`Sector "${key}" solidBottomZ must be finite when provided.`);
    }
    if (Number.isFinite(sector.solidBottomZ) && sector.solidBottomZ > sector.floor) {
      fail(`Sector "${key}" solidBottomZ must be <= floor.`);
    }
    if (sector.solidBottomMaterial !== undefined &&
        (typeof sector.solidBottomMaterial !== 'string' || sector.solidBottomMaterial.length === 0)) {
      fail(`Sector "${key}" solidBottomMaterial must be a non-empty string when provided.`);
    }
    if (sector.solidBottomMaterial !== undefined && sector.solidBottomZ === undefined) {
      fail(`Sector "${key}" solidBottomMaterial requires solidBottomZ.`);
    }
    assertMaterialKey(sector.floorMaterial, `Sector "${key}" floorMaterial`);
    if (sector.floorUvOrigin != null && (!sector.floorUvOrigin || typeof sector.floorUvOrigin !== 'object' || Array.isArray(sector.floorUvOrigin) || !Number.isFinite(sector.floorUvOrigin.x) || !Number.isFinite(sector.floorUvOrigin.y))) {
      fail(`Sector "${key}" floorUvOrigin must contain finite x and y coordinates.`);
    }
    assertMaterialKey(sector.ceilingMaterial, `Sector "${key}" ceilingMaterial`);
    if (sector.ceilingProjection != null && sector.ceilingProjection !== 'world' && sector.ceilingProjection !== 'sky') {
      fail(`Sector "${key}" ceilingProjection must be "world" or "sky".`);
    }
    sector.walls.forEach((wall, wallIndex) => {
      for (const endpoint of ['a', 'b']) {
        const vertexIndex = wall?.[endpoint];
        if (!Number.isInteger(vertexIndex)) fail(`Sector "${key}" wall ${wallIndex} ${endpoint} must be an integer vertex index.`);
        if (vertexIndex < 0 || vertexIndex >= sector.vertices.length) {
          fail(`Sector "${key}" wall ${wallIndex} references vertex ${vertexIndex}, but only ${sector.vertices.length} vertices exist.`);
        }
      }
      if (wall.a === wall.b) fail(`Sector "${key}" wall ${wallIndex} must reference two different vertices.`);
      assertMaterialKey(wall.material, `Sector "${key}" wall ${wallIndex} material`);
      if (wall.portalLinks !== undefined && !Array.isArray(wall.portalLinks)) {
        fail(`Sector "${key}" wall ${wallIndex} portalLinks must be an array.`);
      }
    });
  });
  world.sectors.forEach((sector) => {
    const sectorKey = normalizedId(sector.id);
    if (sector.parentSectorId != null) {
      assertRendererId(sector.parentSectorId, `Sector "${sectorKey}" parentSectorId`);
      if (!sectorById.has(sector.parentSectorId)) {
        fail(`Sector "${sectorKey}" parentSectorId references unknown sector "${normalizedId(sector.parentSectorId)}".`);
      }
      const parent = sectorById.get(sector.parentSectorId);
      if (Number.isFinite(sector.solidBottomZ) && sector.solidBottomZ < parent.floor) {
        fail(`Sector "${sectorKey}" solidBottomZ must be >= parent sector floor.`);
      }
    } else if (sector.solidBottomZ !== undefined) {
      fail(`Sector "${sectorKey}" solidBottomZ requires parentSectorId.`);
    }
    sector.walls.forEach((wall, wallIndex) => {
      if (wall.portalTo != null && (wall.portalLinks?.length ?? 0) > 0) {
        fail(`Sector "${sectorKey}" wall ${wallIndex} cannot combine portalTo with portalLinks.`);
      }
      const intervals = [];
      for (const link of wall.portalLinks ?? []) {
        assertRendererId(link.sectorId, `Sector "${sectorKey}" wall ${wallIndex} portalLinks sectorId`);
        if (!sectorById.has(link.sectorId) || !Number.isFinite(link.bottomZ) || !Number.isFinite(link.topZ) || !(link.topZ > link.bottomZ)) {
          fail(`Sector "${sectorKey}" wall ${wallIndex} has invalid portalLinks entry.`);
        }
        const target = sectorById.get(link.sectorId);
        const sharedBottomZ = Math.max(sector.floor, target.floor);
        const sharedTopZ = Math.min(sector.ceil, target.ceil);
        if (link.bottomZ < sharedBottomZ || link.topZ > sharedTopZ) {
          fail(`Sector "${sectorKey}" wall ${wallIndex} portalLinks interval must lie inside shared vertical extent ${sharedBottomZ}..${sharedTopZ}.`);
        }
        intervals.push(link);
      }
      intervals.sort((left, right) => left.bottomZ - right.bottomZ);
      for (let index = 1; index < intervals.length; index += 1) {
        if (intervals[index].bottomZ < intervals[index - 1].topZ) {
          fail(`Sector "${sectorKey}" wall ${wallIndex} portalLinks intervals must not overlap.`);
        }
      }
      if (wall.portalTo == null) return;
      assertRendererId(wall.portalTo, `Sector "${sectorKey}" wall ${wallIndex} portalTo`);
      if (!sectorById.has(wall.portalTo)) {
        fail(`Sector "${sectorKey}" wall ${wallIndex} portalTo references unknown sector "${normalizedId(wall.portalTo)}".`);
      }
    });
  });
  if (world.dynamicSectorIds !== undefined && !Array.isArray(world.dynamicSectorIds)) fail('dynamicSectorIds must be an array.');
  const dynamic = new Set();
  for (const id of world.dynamicSectorIds ?? []) {
    if (id == null) fail('dynamicSectorIds may not contain null IDs.');
    if (!sectorById.has(id)) fail(`Unknown dynamic sector id "${String(id)}".`);
    if (dynamic.has(id)) fail(`Duplicate dynamic sector id "${String(id)}".`);
    if (sectorById.get(id)?.solidBottomZ !== undefined) {
      fail(`Dynamic sector id "${String(id)}" cannot reference an explicitly elevated contained solid.`);
    }
    if (world.sectors.some((sector) =>
      sector.parentSectorId === id && sector.solidBottomZ !== undefined
    )) {
      fail(`Dynamic sector id "${String(id)}" cannot own an explicitly elevated contained solid.`);
    }
    dynamic.add(id);
  }
  if (world.portalOpenings !== undefined && !Array.isArray(world.portalOpenings)) fail('portalOpenings must be an array.');
  const refs = new Set();
  (world.portalOpenings ?? []).forEach((opening, index) => {
    const ref = opening?.wallRef;
    if (!ref || ref.sectorId == null || !Number.isInteger(ref.wallIndex) || ref.wallIndex < 0) fail(`Portal opening at index ${index} has an invalid wallRef.`);
    const sector = sectorById.get(ref.sectorId);
    if (!sector) fail(`Portal opening at index ${index} references unknown sector "${ref.sectorId}".`);
    if (ref.wallIndex >= sector.walls.length) fail(`Portal opening at index ${index} wall index ${ref.wallIndex} is out of range.`);
    const key = `${normalizedId(ref.sectorId)}:${ref.wallIndex}`;
    if (refs.has(key)) fail(`Duplicate portal opening wallRef "${key}".`);
    refs.add(key);
    assertMaterialKey(opening.trimMaterial, `Portal opening at index ${index} trimMaterial`);
  });
  return world;
}

/**
 * Validates the shallow per-frame public boundary and returns the same object.
 * @param {RendererFrame} frame
 * @returns {RendererFrame}
 * @throws {TypeError} When the camera or optional collection shapes are invalid.
 */
export function assertRendererFrame(frame) {
  if (!frame || typeof frame !== 'object') fail('Renderer frame must be an object.');
  if (!frame.camera || typeof frame.camera !== 'object') fail('Renderer frame requires a camera.');
  for (const key of ['x', 'y', 'z', 'yaw']) if (!Number.isFinite(frame.camera[key])) fail(`Camera ${key} must be a finite number.`);
  if (frame.timeSeconds != null && (!Number.isFinite(frame.timeSeconds) || frame.timeSeconds < 0)) fail('timeSeconds must be a non-negative finite number.');
  for (const key of ['sprites', 'worldQuads', 'overlays']) if (frame[key] !== undefined && !Array.isArray(frame[key])) fail(`${key} must be an array.`);
  return frame;
}
