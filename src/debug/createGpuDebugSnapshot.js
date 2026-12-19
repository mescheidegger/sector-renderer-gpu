/**
 * Module: Builds a single normalized debug payload that UI/debug tools can consume without knowing renderer internals.
 */
export function createGpuDebugSnapshot({
  sectorCount,
  authoredWallCount,
  wallPrimitiveCount,
  wallTriangleCount,
  floorTriangleCount,
  ceilingTriangleCount,
  wallMaterialCount,
  floorMaterialCount,
  ceilingMaterialCount,
  loadedTextureCount,
  textureResidency,
  totalTextureCount,
  texturedDrawCallCount,
  totalVertexCount,
  totalIndexCount,
  drawCallCount,
  buildMs,
  uploadInitMs,
  renderMs,
  lifecycle = 'ready',
  restoreError = null,
  seamDebug = null
}) {
  return {
    backend: 'gpu',
    gpu: {
      sectors: sectorCount,
      authoredWalls: authoredWallCount,
      wallPrimitives: wallPrimitiveCount,
      wallTriangles: wallTriangleCount,
      floorTriangles: floorTriangleCount,
      ceilingTriangles: ceilingTriangleCount,
      wallMaterials: wallMaterialCount,
      floorMaterials: floorMaterialCount,
      ceilingMaterials: ceilingMaterialCount,
      texturesLoaded: loadedTextureCount,
      textureResidency,
      texturesTotal: totalTextureCount,
      texturedDrawCalls: texturedDrawCallCount,
      totalVertices: totalVertexCount,
      totalIndices: totalIndexCount,
      drawCalls: drawCallCount,
      buildMs,
      uploadInitMs,
      renderMs,
      lifecycle,
      restoreError,
      seamDebug
    }
  };
}
