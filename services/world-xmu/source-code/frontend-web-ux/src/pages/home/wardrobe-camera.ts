import * as T from "three";
import { paperKite } from "./album-kite";
import { decide, Lens, moment, swanPhotoPreset, type Moment } from "./album-lens";
import { furongLevel } from "./heightmap";
import {
  encodeWardrobePhoto,
  readWardrobePhoto,
  saveWardrobePhoto,
  type WardrobePhotoId as PhotoId,
} from "./wardrobe-album";
import { wardrobePhotoReview } from "./wardrobe-photo-review";
import { wardrobeShot, wardrobeShotMinimumAspect, type Shot } from "./wardrobe-shots";
import "./wardrobe-camera.css";

type JourneyId = Shot | PhotoId;
type Kite = ReturnType<typeof paperKite>;
type Travel = { kind: "travel"; id: Shot; elapsed: number; progress: HTMLProgressElement };
type Archive = { kind: "archive"; id: PhotoId };
type Photo = {
  kind: "photo";
  id: PhotoId;
  frame: HTMLElement;
  meter: HTMLElement;
  footer: HTMLElement;
  pan: HTMLElement;
  lens: Lens;
  kite?: Kite;
  clock: number;
  lift: number;
  high: boolean;
  close: boolean;
  pending: boolean;
  rejected: boolean;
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
  view: Travel | Photo | Archive;
  preview?: ReturnType<typeof wardrobePhotoReview>;
  saving?: boolean;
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
  if (!world || !view?.width || !view.height || !crop.width || !crop.height) return;
  const scaleX = world.width / view.width;
  const scaleY = world.height / view.height;
  const left = Math.max(0, Math.round((crop.left - view.left) * scaleX));
  const top = Math.max(0, Math.round((crop.top - view.top) * scaleY));
  const right = Math.min(world.width, Math.round((crop.right - view.left) * scaleX));
  const bottom = Math.min(world.height, Math.round((crop.bottom - view.top) * scaleY));
  if (right <= left || bottom <= top) return;
  const still = document.createElement("canvas");
  still.ariaHidden = "true";
  still.width = right - left;
  still.height = bottom - top;
  const context = still.getContext("2d");
  if (!context) return;
  context.drawImage(world, left, top, still.width, still.height, 0, 0, still.width, still.height);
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
    const run = this.journey;
    return !!run && run.view.kind !== "archive" && !run.preview;
  }

  get light() {
    const id = this.journey?.view.id;
    return id === "lake" || id === "kite" ? 1 : 0;
  }

  start(id: JourneyId, end: (success: boolean) => void): void {
    this.finish(false);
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
      let view: Travel | Archive;
      if (id === "lake" || id === "field") view = this.startTravel(id, heading);
      else {
        view = { kind: "archive", id };
        this.dialog.dataset.wardrobeCamera = "review";
        this.dialog.innerHTML =
          heading + '<p class="wardrobePhotoRead" role="status">正在读取本机照片…</p>';
        this.find<HTMLButtonElement>("[data-camera-leave]").focus({ preventScroll: true });
      }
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
      this.dialog.dataset.page = view.kind === "travel" ? "camera" : "camera-review";
    } catch (error) {
      controller.abort();
      restore();
      delete this.dialog.dataset.wardrobeCamera;
      this.dialog.replaceChildren();
      console.warn("无法开始观景", error);
      end(false);
      return;
    }

    this.bindLeave(settings);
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
        if (!this.dialog.open) this.finish(false);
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

    const run = this.journey;
    if (run.view.kind === "archive") void this.openArchive(run, run.view.id, heading, settings);
    else this.compose(0, 0);
  }

  cancel(): void {
    if (!this.journey?.saving) this.finish(false);
  }

  private finish(success: boolean) {
    const run = this.journey;
    if (!run) return;
    this.journey = undefined;
    run.controller.abort();
    run.preview?.dispose();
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

  private bindLeave(settings: AddEventListenerOptions) {
    this.find("[data-camera-leave]").addEventListener("click", () => this.cancel(), settings);
  }

  private async openArchive(
    run: Journey,
    id: PhotoId,
    heading: string,
    settings: AddEventListenerOptions,
  ) {
    let image: Blob | undefined;
    let unavailable = false;
    try {
      image = await readWardrobePhoto(id);
    } catch {
      unavailable = true;
    }
    if (this.journey !== run || !this.dialog.open) return;
    const live = () => {
      run.preview?.dispose();
      run.preview = undefined;
      try {
        const view = this.startPhoto(id, heading, settings);
        run.view = view;
        if (unavailable) {
          const hint = document.createElement("p");
          hint.className = "wardrobeCameraMeter";
          hint.textContent = "暂时无法读取本机照片，可以继续取景。";
          view.footer.prepend(hint);
        }
        this.bindLeave(settings);
        this.dialog.dataset.page = "camera";
        this.compose(0, 0);
      } catch (error) {
        console.warn("无法开始取景", error);
        this.finish(false);
      }
    };
    if (!image) {
      live();
      return;
    }
    const preview = wardrobePhotoReview(id, true);
    this.find(".wardrobePhotoRead").remove();
    this.dialog.append(preview.element);
    run.preview = preview;
    preview.show(image);
    preview.status.textContent = "上次确认的照片 · 保存在此浏览器";
    preview.retry.onclick = live;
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
      </footer>`;

    const view: Photo = {
      kind: "photo",
      id,
      footer: this.find(".wardrobeCameraFooter"),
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
    else view.lens.set(...swanPhotoPreset(view.close, furongLevel));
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
    if (!run || run.view.kind === "archive" || run.preview || document.hidden || !this.dialog.open)
      return;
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
    if (view.kind !== "photo" || view.result) return;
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

    // Read the original crop in this draw, before the renderer presents it.
    let still: HTMLCanvasElement | undefined;
    try {
      still = freezeFrame(view.frame);
    } catch {
      // A scored shot can still advance the experience.
    }
    view.result = result;
    this.reviewShot(run, view, result, still);
  }

  private reviewShot(run: Journey, view: Photo, result: Moment, still?: HTMLCanvasElement) {
    const preview = wardrobePhotoReview(view.id, false, still);
    const prompt = moment[result].title + " · 确认这张照片？";
    const leave = this.find<HTMLButtonElement>("[data-camera-leave]");
    const current = () => this.journey === run && run.preview === preview && this.dialog.open;
    let image: Blob | undefined;
    let withoutImage = false;
    run.preview = preview;
    view.footer.remove();
    this.dialog.append(preview.element);
    this.dialog.dataset.wardrobeCamera = "review";
    this.dialog.dataset.page = "camera-review";
    preview.status.textContent = prompt;
    preview.retry.focus({ preventScroll: true });
    const unavailable = (message: string) => {
      withoutImage = true;
      preview.status.textContent = message;
      preview.confirm.textContent = "只记录完成";
      preview.confirm.disabled = false;
    };

    preview.retry.onclick = () => {
      preview.dispose();
      run.preview = undefined;
      run.lastTime = undefined;
      run.drawn = false;
      view.result = undefined;
      view.rejected = false;
      view.meter.textContent = guidance[view.id];
      this.dialog.append(view.footer);
      this.dialog.dataset.wardrobeCamera = "photo";
      this.dialog.dataset.page = "camera";
      view.pan.focus({ preventScroll: true });
    };
    preview.confirm.onclick = async () => {
      if (!current() || document.hidden || run.saving) return;
      if (withoutImage) {
        this.finish(true);
        return;
      }
      if (!image) return;
      run.saving = true;
      leave.disabled = preview.retry.disabled = preview.confirm.disabled = true;
      preview.status.textContent = "正在保存原图…";
      try {
        await saveWardrobePhoto(view.id, image);
      } catch {
        run.saving = false;
        if (!current()) return;
        leave.disabled = preview.retry.disabled = false;
        unavailable("未能保存原图。可先下载，再记录体验完成。");
        preview.confirm.focus({ preventScroll: true });
        return;
      }
      if (current()) this.finish(true);
    };
    if (!still) {
      unavailable("无法取得原图，仍可记录体验完成。");
      return;
    }
    void encodeWardrobePhoto(still)
      .then((blob) => {
        if (!current()) return;
        preview.show(blob);
        image = blob;
        preview.confirm.disabled = false;
      })
      .catch(() => {
        if (current()) unavailable("无法生成原图，仍可记录体验完成。");
      });
  }
}
