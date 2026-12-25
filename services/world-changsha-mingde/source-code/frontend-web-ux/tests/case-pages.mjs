// Probe the actual page meshes with a calibration atlas. Each slot has
// its own red level. Blue marks the right page, so an inverted or repeated
// spread fails even in the second row. Isolate the indoor bounce from the
// ambient light. A correct diffuse layer can hide a misaligned emissive map.
import * as T from "three";

export function checkCasePages(scene, renderer) {
  let cases;
  scene.traverseVisible((mesh) => {
    if (mesh.isInstancedMesh && mesh.material.customProgramCacheKey() === "gallery-folios")
      cases = mesh;
  });
  if (
    cases?.count !== 8 ||
    !cases.material.map ||
    cases.material.map !== cases.material.emissiveMap
  )
    throw Error("Missing gallery page atlas or case");
  const { material, geometry } = cases;
  const data = new Uint8Array(8 * 2 * 4);
  for (let i = 0; i < 8; i++)
    for (const side of [0, 1]) {
      const pixel = 4 * (2 * ((i + 4) % 8) + side);
      data.set([24 + 28 * i, 0, side * 192, 255], pixel);
    }
  const atlas = new T.DataTexture(data, 8, 2);
  atlas.needsUpdate = true;
  const surface = material.clone();
  surface.onBeforeCompile = material.onBeforeCompile;
  surface.customProgramCacheKey = material.customProgramCacheKey;
  surface.map = surface.emissiveMap = atlas;
  surface.emissive.setHex(0xffffff);
  const sample = new T.InstancedMesh(geometry, surface, cases.count);
  const frames = Array.from({ length: cases.count }, (_, i) => {
    const m = new T.Matrix4();
    cases.getMatrixAt(i, m);
    sample.setMatrixAt(i, m);
    return m;
  }).sort((a, b) => b.elements[12] - a.elements[12]);
  const space = new T.Scene(),
    lamp = new T.AmbientLight(0xffffff, Math.PI);
  space.add(sample, lamp);
  const camera = new T.OrthographicCamera(-7, 7, 0.68, -0.68, 0.1, 5);
  const rotation = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().extractRotation(frames[0]),
  );
  camera.quaternion.copy(rotation);
  for (const m of frames)
    camera.position.addScaledVector(new T.Vector3().setFromMatrixPosition(m), 1 / 8);
  camera.translateZ(2);
  const target = new T.WebGLRenderTarget(448, 48);
  const oldTarget = renderer.getRenderTarget();
  const output = [];
  try {
    renderer.setRenderTarget(target);
    for (const bounced of [false, true]) {
      lamp.intensity = bounced ? 0 : Math.PI;
      surface.emissiveIntensity = bounced ? 1 : 0;
      renderer.render(space, camera);
      const pixels = new Uint8Array(target.width * target.height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
      for (const [i, m] of frames.entries())
        for (const side of [0, 1]) {
          const point = new T.Vector3(side ? 0.25 : -0.25, 0.14, 0.5)
            .applyMatrix4(m)
            .project(camera);
          const x = Math.floor(((point.x + 1) * target.width) / 2),
            y = Math.floor(((point.y + 1) * target.height) / 2);
          const at = 4 * (y * target.width + x);
          const actual = [pixels[at], pixels[at + 2]];
          if (Math.abs(actual[0] - 24 - 28 * i) > 3 || Math.abs(actual[1] - 192 * side) > 3)
            throw Error(
              "Case " +
                (i + 1) +
                " page " +
                side +
                " " +
                (bounced ? "emissive" : "diffuse") +
                " mismatch " +
                actual,
            );
          output.push(actual);
        }
    }
  } finally {
    renderer.setRenderTarget(oldTarget);
    target.dispose();
    sample.dispose();
    surface.dispose();
    atlas.dispose();
  }
  return output;
}
