import * as T from "three";

// Reuse the paused game's context, including shader and geometry caches.
// No second WebGL context or background loop. Draw only on selection,
// drag or resize, and never overwrite the world's last visible frame.
export function turntable(renderer: T.WebGLRenderer, canvas: HTMLCanvasElement) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(25, 1, 0.1, 40);
  const key = new T.DirectionalLight(0xfff7e9, 2.1);
  key.position.set(4, 8, -5);
  const rim = new T.DirectionalLight(0xc9e9ff, 1.43);
  rim.position.set(-4, 4, 5);
  scene.add(key, rim, new T.HemisphereLight(0xeaf7ff, 0x9dacbf, 1.85));
  const target = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace, samples: 2 });
  const ctx = canvas.getContext("2d")!;
  let image: ImageData;
  let angle = 0.91,
    pitch = 0.226;
  let vehicle: T.Group | undefined,
    scheduled = 0,
    pointer = -1,
    lastX = 0,
    lastY = 0;
  function draw() {
    scheduled = 0;
    if (!vehicle || renderer.getContext().isContextLost()) return;
    const scale = Math.min(2, devicePixelRatio, 840 / Math.max(canvas.clientWidth, 1));
    const w = Math.max(1, Math.round(canvas.clientWidth * scale)),
      h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (!image || w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
      target.setSize(w, h);
      image = ctx.createImageData(w, h);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const extent = Math.max(2.11, 5.84 / camera.aspect);
    const radius = extent / (2 * Math.tan((camera.fov * Math.PI) / 360)) + 1.32;
    const ground = radius * Math.cos(pitch);
    camera.position.set(
      ground * Math.sin(angle),
      0.664 + radius * Math.sin(pitch),
      -ground * Math.cos(angle),
    );
    camera.lookAt(0, 0.664, 0);
    const previous = renderer.getRenderTarget(),
      clear = renderer.autoClear;
    const color = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha();
    try {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      renderer.autoClear = true;
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, new Uint8Array(image.data.buffer));
      // WebGL rows start at the bottom. The canvas is flipped in CSS.
      ctx.putImageData(image, 0, 0);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearColor(color, alpha);
      renderer.autoClear = clear;
    }
  }
  function refresh() {
    if (!scheduled) scheduled = requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(refresh);
  resize.observe(canvas);
  canvas.onpointerdown = (e) => {
    if (pointer !== -1) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    lastX = e.clientX;
    lastY = e.clientY;
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== pointer) return;
    angle += (e.clientX - lastX) * 0.014;
    pitch = Math.max(0.045, Math.min(0.74, pitch + (e.clientY - lastY) * 0.008));
    lastX = e.clientX;
    lastY = e.clientY;
    refresh();
  };
  canvas.onlostpointercapture = (e) => {
    if (e.pointerId === pointer) pointer = -1;
  };
  function detach() {
    // Clones own instance buffers, but share all scenery materials and
    // geometry with the ready-to-drive model.
    vehicle?.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    vehicle?.removeFromParent();
    vehicle = undefined;
  }
  return {
    show(source: T.Group) {
      detach();
      vehicle = source.clone();
      vehicle.position.set(0, 0, 0);
      vehicle.rotation.set(0, 0, 0);
      vehicle.visible = true;
      vehicle.getObjectByName("Sprung chassis")?.rotation.set(0, 0, 0);
      scene.add(vehicle);
      cancelAnimationFrame(scheduled);
      draw();
    },
    face(yaw: number) {
      angle = yaw;
      pitch = 0.211;
      refresh();
    },
    dispose() {
      cancelAnimationFrame(scheduled);
      resize.disconnect();
      detach();
      target.dispose();
      scene.clear();
    },
  };
}
