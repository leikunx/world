import * as T from "three";
export function gridCamera(x: number, y: number) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 8000);
  camera.position.set(2000, 2600, 2100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.matrixAutoUpdate = false;
  const projection = new T.Matrix4();
  const a = (4 * 66333.42591941124) / 99100,
    b = (-4 * 72016.22133340154) / 110600;
  const c = (4 * 39511.103516287694) / 99100,
    d = (4 * 43416.041235740784) / 110600;
  const lng = 118.31119366,
    lat = 24.60570749;
  const u = 4 * (72016.22133340154 * lat + 66333.42591941124 * lng + 18232624.080229614);
  const v = 4 * (-43416.041235740784 * lat + 39511.103516287694 * lng + 12474856.313347109);
  const k = 1 / 512;
  projection.set(
    a * k,
    0,
    b * k,
    (u + 85 * a - 65 * b - 256 * x - 512) * k,
    -c * k,
    3 * k,
    -d * k,
    -(v + 85 * c - 65 * d + 3 * 16 - 256 * y - 512) * k,
    -0.00018,
    -0.00027,
    -0.00018,
    0,
    0,
    0,
    0,
    1,
  );
  camera.projectionMatrix.multiplyMatrices(projection, camera.matrixWorld);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return camera;
}
export function flipGridRows(pixels: Uint8Array, row: Uint8Array) {
  const stride = row.length, height = pixels.length / stride;
  for (let j = 0; j < Math.floor(height / 2); j++) {
    const top = j * stride,
      bottom = (height - 1 - j) * stride;
    row.set(pixels.subarray(top, top + stride));
    pixels.copyWithin(top, bottom, bottom + stride);
    pixels.set(row, bottom);
  }
}
export function capture(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  sky: T.Object3D,
  prepare: (camera: T.Camera) => Promise<() => () => void>,
) {
  const size = new URLSearchParams(location.search).get("gridParts") === "4" ? 512 : 1024;
  function allocate() {
    const target = new T.WebGLRenderTarget(size, size, { colorSpace: T.SRGBColorSpace });
    const image = document.createElement("canvas");
    image.width = image.height = 1024;
    const ctx = image.getContext("2d")!;
    const frame = ctx.createImageData(size, size);
    return {
      target,
      image,
      ctx,
      frame,
      pixels: new Uint8Array(frame.data.buffer),
      row: new Uint8Array(4 * size),
    };
  }
  let buffers: ReturnType<typeof allocate> | undefined;
  return async (x: number, y: number) => {
    const camera = gridCamera(x, y);
    const apply = await prepare(camera);
    const { target, image, ctx, frame, pixels, row } = (buffers ??= allocate());
    const previous = renderer.getRenderTarget();
    const restore = apply();
    const fog = scene.fog,
      skyVisible = sky.visible;
    scene.fog = null;
    sky.visible = false;
    try {
      // Shift a full-size viewport over the smaller framebuffer. The camera,
      // frustum, pixel scale and loaded details stay fixed across quadrants.
      for (let left = 0; left < 1024; left += size) {
        for (let bottom = 0; bottom < 1024; bottom += size) {
          target.viewport.set(-left, -bottom, 1024, 1024);
          renderer.setRenderTarget(target);
          renderer.render(scene, camera);
          renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
          flipGridRows(pixels, row);
          ctx.putImageData(frame, left, 1024 - bottom - size);
        }
      }
      return image.toDataURL();
    } finally {
      renderer.setRenderTarget(previous);
      scene.fog = fog;
      sky.visible = skyVisible;
      restore();
    }
  };
}
