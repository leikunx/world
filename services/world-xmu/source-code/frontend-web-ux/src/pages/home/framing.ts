import { MathUtils, type PerspectiveCamera } from "three";

export function downloadFrame(
  canvas: HTMLCanvasElement,
  name: string,
  finished?: (blob: Blob | null) => void,
) {
  canvas.toBlob((blob) => {
    if (blob) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = name + ".png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    }
    finished?.(blob);
  }, "image/png");
}

// Offsets are applied after the registered camera is composed each frame.
// Do not move the avatar or alter its saved view direction.
export function framing(camera: PerspectiveCamera, bar: HTMLElement, canCapture = () => true) {
  const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
  const zoom = document.querySelector<HTMLInputElement>("#photoZoom")!;
  const shutter = document.querySelector<HTMLButtonElement>("#savePhoto")!;
  let drag: PointerEvent | undefined;
  let yaw = 0,
    pitch = 0,
    pending = false;
  canvas.addEventListener("pointerdown", (event) => {
    if (bar.hidden || bar.dataset.bird || !event.isPrimary || event.button !== 0) return;
    drag = event;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const radians = MathUtils.degToRad(camera.getEffectiveFOV()) / canvas.clientHeight;
    yaw += (event.clientX - drag.clientX) * radians;
    pitch += (event.clientY - drag.clientY) * radians;
    drag = event;
  });
  canvas.addEventListener("lostpointercapture", () => {
    drag = undefined;
  });
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (bar.hidden || bar.dataset.bird || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      zoom.valueAsNumber -= Math.sign(event.deltaY) * 0.1;
    },
    { passive: false },
  );
  function reset() {
    drag = undefined;
    yaw = pitch = 0;
    camera.zoom = zoom.valueAsNumber = 1;
  }
  document.getElementById("resetPhoto")!.onclick = reset;
  shutter.onclick = () => {
    pending = canCapture();
  };
  function cancelCapture() {
    pending = false;
  }
  function adjust() {
    if (yaw || pitch) {
      camera.rotation.reorder("YXZ");
      camera.rotation.y += yaw;
      camera.rotation.x = MathUtils.clamp(camera.rotation.x + pitch, -1.56, 1.56);
    }
    if (camera.zoom !== zoom.valueAsNumber) {
      camera.zoom = zoom.valueAsNumber;
      camera.updateProjectionMatrix();
    }
  }

  // Read the current framebuffer before WebGL presents and clears it.
  function capture(prepareSave?: () => ((blob: Blob) => void) | undefined) {
    if (!pending) return;
    pending = false;
    if (!canCapture()) return;
    // Bind the saved photo to this frame before PNG encoding can outlive the view.
    const saved = prepareSave?.();
    shutter.disabled = true;
    const name = document
      .getElementById("caption")!
      .textContent!.trim()
      .replace(/\s*\/\s*/g, "-");
    downloadFrame(canvas, name, (blob) => {
      shutter.disabled = false;
      shutter.textContent = blob ? "保存照片" : "重试保存";
      if (blob) saved?.(blob);
    });
  }
  return { reset, adjust, capture, cancelCapture };
}
