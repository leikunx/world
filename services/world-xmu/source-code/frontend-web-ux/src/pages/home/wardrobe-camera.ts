import * as T from "three";
import { paperKite } from "./album-kite";
import { decide, Lens, moment, type Moment } from "./album-lens";
import { furongLevel } from "./heightmap";
import { wardrobeShot, wardrobeShotMinimumAspect, type Shot } from "./wardrobe-shots";
import "./wardrobe-camera.css";

type PhotoId = "swan" | "kite";
type JourneyId = Shot | PhotoId;
type Kite = ReturnType<typeof paperKite>;
type Travel = { kind: "travel"; id: Shot; elapsed: number; progress: HTMLProgressElement };
type Photo = {
  kind: "photo";
  id: PhotoId;
  frame: HTMLElement;
  meter: HTMLElement;
  editor: HTMLElement;
  review: HTMLElement;
  pan: HTMLElement;
  lens: Lens;
  kite?: Kite;
  clock: number;
  lift: number;
  high: boolean;
  close: boolean;
  pending: boolean;
  rejected: boolean;
  proof?: HTMLCanvasElement;
  result?: Moment;
};
type Journey = {
  controller: AbortController;
  restore: () => void;
  end: (success: boolean) => void;
  previousPage?: string;
  lastTime?: number;
  composed: boolean;
  drawn: boolean;
  view: Travel | Photo;
};

const seconds = 6;
const settle = 0.35;
const titles: Record<JourneyId, string> = {
  lake: "芙蓉湖",
  field: "上弦场",
  swan: "芙蓉湖 · 黑天鹅",
  kite: "白城沙滩 · 风筝",
};
const guidance: Record<PhotoId, string> = {
  swan: "拍下双鹅同框，或等近处这只低头点水。",
  kite: "把风筝的顶尖和两片翅膀都收进框里。",
};

function saveCamera(camera: T.PerspectiveCamera) {
  const { fov, near, far, aspect, zoom, filmOffset, view } = camera;
  const position = camera.position.clone();
  const rotation = camera.rotation.clone();
  const up = camera.up.clone();
  return () => {
    Object.assign(camera, { fov, near, far, aspect, zoom, filmOffset, view });
    camera.position.copy(position);
    camera.rotation.copy(rotation);
    camera.up.copy(up);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };
}

function removeKite(kite: Kite) {
  kite.group.removeFromParent();
  kite.group.traverse((child) => {
    if (child instanceof T.Mesh || child instanceof T.Line) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) material.dispose();
    }
  });
}

function freezeFrame(frame: HTMLElement) {
  const world = document.querySelector<HTMLCanvasElement>("#world");
  const view = world?.getBoundingClientRect();
  const crop = frame.getBoundingClientRect();
  const still = document.createElement("canvas");
  still.ariaHidden = "true";
  if (!world || !view?.width || !view.height || !crop.width || !crop.height) return;
  still.width = Math.round(Math.min(crop.width * (world.width / view.width), 900));
  still.height = Math.round((still.width * crop.height) / crop.width);
  const scaleX = world.width / view.width;
  const scaleY = world.height / view.height;
  const context = still.getContext("2d");
  if (!context) return;
  context.drawImage(
    world,
    (crop.left - view.left) * scaleX,
    (crop.top - view.top) * scaleY,
    crop.width * scaleX,
    crop.height * scaleY,
    0,
    0,
    still.width,
    still.height,
  );
  frame.append(still);
  return still;
}

export class WardrobeCamera {
  private journey?: Journey;
  private point = new T.Vector3();

  constructor(
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
    private dialog: HTMLDialogElement,
  ) {}

  get active() {
    return !!this.journey;
  }

  get light() {
    const id = this.journey?.view.id;
    return id === "lake" || id === "kite" ? 1 : 0;
  }

  start(id: JourneyId, end: (success: boolean) => void): void {
    this.cancel();
    if (!this.dialog.open) {
      end(false);
      return;
    }

    const controller = new AbortController();
    const restore = saveCamera(this.camera);
    const previousPage = this.dialog.dataset.page;
    const settings = { signal: controller.signal };
    const subject = id === "swan" || id === "kite" ? "<small>山海取景</small>" : "";
    const heading = `<header class="wardrobeCameraHead"><h2>${subject}${titles[id]}</h2>
      <button type="button" data-camera-leave>退出</button></header>`;
    this.camera.view = null;
    this.camera.zoom = 1;
    this.camera.filmOffset = 0;
    this.camera.up.set(0, 1, 0);
    this.camera.far = 3200;
    try {
      const view =
        id === "lake" || id === "field"
          ? this.startTravel(id, heading)
          : this.startPhoto(id, heading, settings);
      this.journey = {
        controller,
        restore,
        end,
        previousPage,
        view,
        drawn: false,
        composed: false,
      };
      // The open dialog may already have paused the game while assets loaded.
      this.dialog.dataset.page = "camera";
    } catch (error) {
      controller.abort();
      restore();
      delete this.dialog.dataset.wardrobeCamera;
      this.dialog.replaceChildren();
      console.warn("无法开始观景", error);
      end(false);
      return;
    }

    this.find("[data-camera-leave]").addEventListener("click", () => this.cancel(), settings);
    this.dialog.addEventListener(
      "cancel",
      (event) => {
        event.preventDefault();
        this.cancel();
      },
      settings,
    );
    this.dialog.addEventListener(
      "close",
      () => {
        if (!this.dialog.open) this.cancel();
      },
      settings,
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        const run = this.journey;
        if (!run) return;
        run.drawn = run.composed = false;
        run.lastTime = undefined;
        if (run.view.kind === "photo") run.view.pending = false;
      },
      settings,
    );

    this.compose(0, 0);
  }

  cancel(): void {
    this.finish(false);
  }

  private finish(success: boolean) {
    const run = this.journey;
    if (!run) return;
    this.journey = undefined;
    run.controller.abort();
    if (run.view.kind === "photo" && run.view.kite) removeKite(run.view.kite);
    run.restore();
    delete this.dialog.dataset.wardrobeCamera;
    if (run.previousPage !== undefined) this.dialog.dataset.page = run.previousPage;
    else delete this.dialog.dataset.page;
    this.dialog.replaceChildren();
    run.end(success);
  }

  private find<E extends HTMLElement = HTMLElement>(selector: string) {
    return this.dialog.querySelector<E>(selector)!;
  }

  private startTravel(id: Shot, heading: string): Travel {
    this.dialog.dataset.wardrobeCamera = "travel";
    this.dialog.innerHTML = `<div class="wardrobeCameraAperture" style="--camera-aperture:${100 / wardrobeShotMinimumAspect}vw"></div>${heading}
      <progress class="wardrobeCameraProgress" max="${seconds}" value="0" aria-label="观景进度"></progress>`;
    this.find<HTMLButtonElement>("[data-camera-leave]").focus({ preventScroll: true });
    return { kind: "travel", id, elapsed: 0, progress: this.find("progress") };
  }

  private startPhoto(id: PhotoId, heading: string, settings: AddEventListenerOptions): Photo {
    this.dialog.dataset.wardrobeCamera = "photo";
    this.dialog.innerHTML = `<div class="wardrobeCameraPan" tabindex="0" role="group"
      aria-label="拖动或按方向键调整构图，空格拍摄"></div>
      <div class="wardrobeCameraFrame" aria-hidden="true"></div>${heading}
      <footer class="wardrobeCameraFooter">
        <p class="wardrobeCameraMeter" role="status"></p>
        <div class="wardrobeCameraEditor">
          <button type="button" data-camera-action></button>
          <label class="wardrobeCameraZoom">变焦 <input type="range" aria-label="变焦" min="0.72" max="2.35" step="0.01" value="1"></label>
          <button type="button" data-camera-reset>回正</button>
          <button type="button" data-camera-shutter class="wardrobeCameraPrimary">拍摄</button>
        </div>
        <div class="wardrobeCameraReview" hidden>
          <button type="button" data-camera-retry>重拍</button>
          <button type="button" data-camera-confirm class="wardrobeCameraPrimary">确认照片</button>
        </div>
      </footer>`;

    const view: Photo = {
      kind: "photo",
      id,
      editor: this.find(".wardrobeCameraEditor"),
      review: this.find(".wardrobeCameraReview"),
      frame: this.find(".wardrobeCameraFrame"),
      meter: this.find(".wardrobeCameraMeter"),
      pan: this.find(".wardrobeCameraPan"),
      lens: new Lens(this.camera),
      kite: id === "kite" ? paperKite() : undefined,
      clock: 0,
      lift: 0,
      high: false,
      close: false,
      pending: false,
      rejected: false,
    };
    view.meter.textContent = guidance[id];
    this.resetLens(view);
    this.photoControls(view, settings);
    view.pan.focus({ preventScroll: true });
    if (view.kite) this.scene.add(view.kite.group);
    return view;
  }

  private resetLens(view: Photo) {
    if (view.kite) view.lens.set(...view.kite.camera);
    else if (view.close)
      view.lens.set(-545.34, furongLevel + 0.64, -246.04, -548.07, furongLevel + 0.4, -246.37, 31);
    else
      view.lens.set(-544.33, furongLevel + 0.94, -245.72, -548.02, furongLevel + 0.65, -247.06, 41);
  }

  private photoControls(view: Photo, settings: AddEventListenerOptions) {
    const action = this.find<HTMLButtonElement>("[data-camera-action]");
    const slider = this.find<HTMLInputElement>("input");
    const { lens, pan, frame } = view;
    const fingers = new Map<number, PointerEvent>();
    const span = () => {
      const [a, b] = fingers.values();
      return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
    };
    const zoom = (value: number) => {
      slider.value = String(value);
      lens.zoom = slider.valueAsNumber;
    };
    const syncAction = () => {
      action.textContent = view.kite
        ? view.high
          ? "收线"
          : "放线"
        : view.close
          ? "退到岸边"
          : "贴近水面";
    };
    const reset = () => {
      this.resetLens(view);
      zoom(1);
    };
    const snap = () => {
      if (!view.result && !document.hidden) view.pending = true;
    };
    const interact = () => {
      if (view.kite) view.high = !view.high;
      else {
        view.close = !view.close;
        reset();
      }
      syncAction();
    };
    syncAction();
    action.addEventListener("click", interact, settings);
    slider.addEventListener("input", () => zoom(slider.valueAsNumber), settings);
    this.find("[data-camera-reset]").addEventListener("click", reset, settings);
    this.find("[data-camera-shutter]").addEventListener("click", snap, settings);
    this.find("[data-camera-confirm]").addEventListener(
      "click",
      () => {
        if (view.result && !document.hidden) this.finish(true);
      },
      settings,
    );
    this.find("[data-camera-retry]").addEventListener(
      "click",
      () => {
        view.result = undefined;
        view.rejected = false;
        view.proof?.remove();
        view.proof = undefined;
        view.review.hidden = true;
        view.editor.hidden = false;
        view.meter.textContent = guidance[view.id];
        pan.focus({ preventScroll: true });
      },
      settings,
    );

    pan.addEventListener(
      "pointerdown",
      (event) => {
        if (view.result || event.button !== 0 || fingers.size >= 2) return;
        pan.setPointerCapture(event.pointerId);
        fingers.set(event.pointerId, event);
      },
      settings,
    );
    const lift = (event: PointerEvent) => {
      fingers.delete(event.pointerId);
    };
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      pan.addEventListener(name, lift, settings);
    }
    pan.addEventListener(
      "pointermove",
      (event) => {
        const previous = fingers.get(event.pointerId);
        if (!previous || view.result) return;
        const distance = span();
        fingers.set(event.pointerId, event);
        if (fingers.size === 1)
          lens.pan(
            event.clientX - previous.clientX,
            event.clientY - previous.clientY,
            frame.clientHeight,
          );
        else if (distance > 4) zoom((lens.zoom * span()) / distance);
      },
      settings,
    );
    pan.addEventListener(
      "wheel",
      (event) => {
        if (view.result || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        zoom(lens.zoom * Math.exp(-event.deltaY * 0.0015));
      },
      settings,
    );
    this.dialog.addEventListener(
      "keydown",
      (event) => {
        if (view.result || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.code === "Space" && event.target === pan) {
          event.preventDefault();
          if (!event.repeat) snap();
          return;
        }
        if (event.code === "KeyE" && !event.repeat) interact();
        else if (event.code === "KeyR" && !event.repeat) reset();
        else if (event.code.startsWith("Arrow") && event.target !== slider) {
          event.preventDefault();
          const unit = frame.clientHeight * (event.shiftKey ? 0.012 : 0.046);
          lens.pan(
            event.code === "ArrowLeft" ? unit : event.code === "ArrowRight" ? -unit : 0,
            event.code === "ArrowUp" ? unit : event.code === "ArrowDown" ? -unit : 0,
            frame.clientHeight,
          );
        }
      },
      settings,
    );
  }

  compose(time: number, delta: number): void {
    const run = this.journey;
    if (!run || document.hidden || !this.dialog.open) return;
    const { clientWidth: width, clientHeight: height } = this.dialog;
    if (width === 0 || height === 0) return;
    // Count bounded intervals only after an actual presentation. A hidden
    // window or suspended draw loop cannot consume the tour in one tick.
    const gap = time - (run.lastTime ?? time);
    const dt =
      run.drawn && gap >= 0 && gap <= 0.3 && Number.isFinite(delta)
        ? T.MathUtils.clamp(delta, 0, 0.12)
        : 0;
    run.drawn = false;
    run.composed = true;
    run.lastTime = time;
    const { view } = run;
    const camera = this.camera;
    camera.aspect = width / height;
    if (view.kind === "travel") {
      view.elapsed = Math.min(settle + seconds, view.elapsed + dt);
      const progress = Math.max(0, view.elapsed - settle);
      const aperture = Math.min(height, width / wardrobeShotMinimumAspect);
      const shot = wardrobeShot(view.id, progress / seconds, width / aperture);
      camera.near = 0.72;
      camera.fov =
        aperture === height
          ? shot.fov
          : 2 *
            T.MathUtils.radToDeg(
              Math.atan(Math.tan(T.MathUtils.degToRad(shot.fov / 2)) * (height / aperture)),
            );
      camera.position.set(...shot.eye);
      camera.lookAt(...shot.target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      view.progress.value = progress;
    } else {
      camera.near = 0.12;
      view.lens.fit(height, view.frame.clientHeight);
      camera.updateProjectionMatrix();
      if (view.kite && !view.result) {
        view.clock += dt;
        view.lift = T.MathUtils.damp(view.lift, view.high ? 1 : 0, 2.1, dt);
        view.kite.animate(view.clock, view.lift);
      }
    }
  }

  private at(view: Photo, object: T.Object3D, x: number, y: number, z: number) {
    return view.lens.project(this.point.set(x, y, z).applyMatrix4(object.matrixWorld));
  }

  private score(view: Photo) {
    if (view.kite) {
      const wing = view.kite.wing;
      if (!this.at(view, wing, 0, 0.92, 0).inside) return;
      const left = this.at(view, wing, -1.24, 0.12, -0.18);
      const right = this.at(view, wing, 1.24, 0.12, -0.18);
      return decide("beach", [left, right], [], view.lift);
    }

    const points = (body: T.Mesh, bend: number) =>
      [
        this.at(view, body, 0.474 + 0.351 * bend, 0.73 - 0.519 * bend, 0),
        this.at(view, body, -0.37, 0.18, 0),
      ] as const;
    const near = this.scene.getObjectByName("Furong swan 0");
    const other = this.scene.getObjectByName("Furong swan 1");
    if (!(near instanceof T.Mesh) || !near.visible) return;
    const bend = near.morphTargetInfluences?.[0] ?? 0;
    const pair =
      other instanceof T.Mesh && other.visible
        ? [...points(other, other.morphTargetInfluences?.[0] ?? 0)]
        : [];
    return decide("lake", [...points(near, bend)], pair, bend);
  }

  capture(): void {
    const run = this.journey;
    if (!run || !run.composed || document.hidden || !this.dialog.open) return;
    run.composed = false;
    run.drawn = true;
    const { view } = run;
    if (view.kind === "travel") {
      if (view.elapsed >= settle + seconds) this.finish(true);
      return;
    }
    if (view.result) return;
    const result = this.score(view);
    view.frame.toggleAttribute("data-ready", !!result);
    if (result) view.rejected = false;
    const instruction = view.rejected ? "这张没拍好。 " + guidance[view.id] : guidance[view.id];
    const text = result ? "已入镜 · " + moment[result].title : instruction;
    if (view.meter.textContent !== text) view.meter.textContent = text;
    if (!view.pending) return;
    view.pending = false;
    if (!result) {
      view.rejected = true;
      view.meter.textContent = "这张没拍好。 " + guidance[view.id];
      return;
    }

    view.result = result;
    // Copy only the preview in this render tick. It lives with the dialog.
    try {
      view.proof = freezeFrame(view.frame);
    } catch {
      // The scored shot is still valid if the browser cannot copy the canvas.
    }
    view.meter.textContent = moment[result].title + " · 确认这张照片？";
    view.editor.hidden = true;
    view.review.hidden = false;
    this.find<HTMLButtonElement>("[data-camera-confirm]").focus({ preventScroll: true });
  }
}
