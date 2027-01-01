import {
  PerspectiveCamera,
  SRGBColorSpace,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from "three";
import { libraryPoint } from "./library-frame";
import { library } from "./library-steps";
import { along, schools } from "./public-places";

// Frame the library through the central landing window on 2F. Keep the
// player camera, main framebuffer and shadow maps as they were.
export async function captureClassroomWindow(scene: Scene, renderer: WebGLRenderer) {
  if (renderer.getContext().isContextLost()) throw Error("WebGL context unavailable");
  const school = schools.find(({ key }) => key === "b382462")!;
  const [x, z] = along(school, 0.84, -11.56);
  const y = school.floor + school.rise + 1.62;
  const width = 640;
  const height = 360;
  const camera = new PerspectiveCamera(41, width / height, 0.19, 600);
  camera.position.set(x, y, z);
  const steps = libraryPoint(0, library.upper.first);
  camera.lookAt(steps.x, y + 5.4, steps.z);
  const pixels = new Uint8Array(width * height * 4);
  const target = new WebGLRenderTarget(width, height, { colorSpace: SRGBColorSpace });
  const previous = renderer.getRenderTarget();
  const face = renderer.getActiveCubeFace();
  const level = renderer.getActiveMipmapLevel();
  const shadows = renderer.shadowMap.autoUpdate;
  try {
    let read: Promise<unknown>;
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      read = renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height, pixels);
    } finally {
      renderer.setRenderTarget(previous, face, level);
      renderer.shadowMap.autoUpdate = shadows;
    }
    await read;
  } finally {
    target.dispose();
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(width, height);
  const stride = width * 4;
  for (let row = 0; row < height; row++) {
    const start = (height - row - 1) * stride;
    image.data.set(pixels.subarray(start, start + stride), row * stride);
  }
  context.putImageData(image, 0, 0);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("Window image unavailable"))),
      "image/jpeg",
      0.88,
    );
  });
}
