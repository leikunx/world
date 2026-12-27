import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene } from "three";
import { lakeBirds } from "../src/pages/home/swans";
import { WardrobeCamera } from "../src/pages/home/wardrobe-camera";
import { wardrobeShot } from "../src/pages/home/wardrobe-shots";

class ElementStub extends EventTarget {
  dataset: Record<string, string> = {};
  attributes = new Set<string>();
  textContent = "";
  clientWidth = 600;
  clientHeight = 400;
  value = 0;
  hidden = false;
  disabled = false;
  src = "";
  onclick?: () => unknown;
  private parent?: ElementStub;
  private children: ElementStub[] = [];
  private nodes = new Map<string, ElementStub>();

  focus() {}
  toggleAttribute(name: string, present: boolean) {
    if (present) this.attributes.add(name);
    else this.attributes.delete(name);
  }

  set innerHTML(markup: string) {
    this.replaceChildren();
    for (const [, attribute] of markup.matchAll(/ (data-camera-[a-z-]+)/g))
      this.node(`[${attribute}]`);
    for (const [, className] of markup.matchAll(/ class="(wardrobe(?:Camera|Photo)\w+)/g))
      this.node("." + className);
    if (markup.includes("<progress")) this.node("progress");
    if (markup.includes("<input")) this.node("input");
    if (markup.includes('role="status"')) this.node("[role=status]");
  }

  node(selector: string) {
    let node = this.querySelector(selector);
    if (!node) {
      node = new ElementStub();
      node.parent = this;
      this.nodes.set(selector, node);
    }
    return node;
  }

  querySelector(selector: string): ElementStub | undefined {
    return (
      this.nodes.get(selector) ??
      this.children.map((child) => child.querySelector(selector)).find(Boolean)
    );
  }

  replaceChildren() {
    this.nodes.clear();
    this.children = [];
  }

  append(child: ElementStub) {
    child.parent = this;
    this.children.push(child);
  }

  prepend(child: ElementStub) {
    child.parent = this;
    this.children.unshift(child);
  }

  remove() {
    const parent = this.parent;
    if (!parent) return;
    parent.children = parent.children.filter((child) => child !== this);
    for (const [selector, node] of parent.nodes) {
      if (node === this) parent.nodes.delete(selector);
    }
    this.parent = undefined;
  }

  getBoundingClientRect() {
    return {
      left: 0,
      top: 0,
      right: this.clientWidth,
      bottom: this.clientHeight,
      width: this.clientWidth,
      height: this.clientHeight,
    };
  }
}

class DialogStub extends ElementStub {
  open = true;
}

class CanvasStub extends ElementStub {
  width = 1200;
  height = 800;
  getContext() {
    return { drawImage() {} };
  }
  toBlob(callback: BlobCallback, type: string) {
    callback(new Blob(["original bitmap"], { type }));
  }
}

class DocumentStub extends ElementStub {
  hidden = false;
  canvases: CanvasStub[] = [];
  previews: ElementStub[] = [];
  world = new CanvasStub();

  override querySelector(selector: string) {
    if (selector === "#world") return this.world;
    return super.querySelector(selector);
  }
  createElement(tag: string) {
    if (tag === "canvas") {
      const image = new CanvasStub();
      this.canvases.push(image);
      return image;
    }
    const element = new ElementStub();
    if (tag === "section") this.previews.push(element);
    return element;
  }
}

async function withCamera(
  check: (value: {
    scene: Scene;
    document: DocumentStub;
    dialog: DialogStub;
    camera: PerspectiveCamera;
    journey: WardrobeCamera;
  }) => void | Promise<void>,
) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  const document = new DocumentStub();
  Object.defineProperty(globalThis, "document", { configurable: true, value: document });
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: {
      open() {
        throw new DOMException("Photo store unavailable", "QuotaExceededError");
      },
    },
  });
  const scene = new Scene();
  const camera = new PerspectiveCamera(65, 16 / 9, 0.19, 2400);
  const dialog = new DialogStub();
  dialog.clientWidth = 1152;
  dialog.clientHeight = 720;
  try {
    await check({
      scene,
      document,
      dialog,
      camera,
      journey: new WardrobeCamera(scene, camera, dialog as unknown as HTMLDialogElement),
    });
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
    if (originalStorage) Object.defineProperty(globalThis, "indexedDB", originalStorage);
    else Reflect.deleteProperty(globalThis, "indexedDB");
  }
}

test("travel presents the opening and ending, discards suspended time, and restores the camera", () =>
  withCamera(({ scene, document, dialog, camera, journey }) => {
    camera.setViewOffset(1600, 900, 18, 24, 1400, 880);
    camera.zoom = 1.65;
    camera.filmOffset = 3;
    camera.position.set(9, 10, 11);
    camera.rotation.set(0.2, 0.3, -0.5, "ZXY");
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const saved = camera.clone();
    const outcomes: boolean[] = [];

    journey.start("lake", (success) => {
      outcomes.push(success);
      expect(camera.matrixWorld.equals(saved.matrixWorld)).toBe(true);
      expect(camera.projectionMatrix.equals(saved.projectionMatrix)).toBe(true);
      expect(camera.rotation.order).toBe(saved.rotation.order);
      expect(camera.view).toEqual(saved.view);
      expect(dialog.dataset.wardrobeCamera).toBeUndefined();
    });
    const tick = (time: number, delta = 1 / 60, draw = true) => {
      journey.compose(time, delta);
      if (!draw) return;
      scene.updateMatrixWorld();
      journey.capture();
    };
    expect(camera.position.toArray()).toEqual(wardrobeShot("lake", 0, 1.6).eye);
    expect(journey.light).toBe(1);
    for (let frame = 0; frame < 40; frame++) tick(frame / 60, 1 / 60, false);
    expect(dialog.node("progress").value).toBe(0);
    tick(1);

    document.hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    tick(125, 124);
    document.hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    tick(126, 125);
    expect(dialog.node("progress").value).toBe(0);
    expect(outcomes).toEqual([]);

    for (let frame = 1; frame <= 382; frame++) tick(126 + frame / 60);
    expect(outcomes).toEqual([true]);
    expect(journey.active).toBe(false);
    journey.cancel();
    expect(outcomes).toEqual([true]);
  }));

test("portrait masking preserves the sample crop and escape cancels exactly once", () =>
  withCamera(({ dialog, camera, journey }) => {
    dialog.clientWidth = 390;
    dialog.clientHeight = 844;
    dialog.dataset.page = "loading";
    const outcomes: boolean[] = [];
    journey.start("field", (success) => outcomes.push(success));
    expect(dialog.dataset.page).toBe("camera");
    expect(camera.aspect).toBe(390 / 844);
    const expected = wardrobeShot("field", 0, 1.25);
    const apertureAngle = (Math.tan((camera.fov * Math.PI) / 360) * (390 / 1.25)) / 844;
    expect(apertureAngle).toBeCloseTo(Math.tan((expected.fov * Math.PI) / 360), 12);
    expect(camera.position.toArray()).toEqual(expected.eye);
    const escape = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(dialog.dataset.page).toBe("loading");
    journey.cancel();
    expect(outcomes).toEqual([false]);
  }));

for (const id of ["swan", "kite"] as const) {
  test(`${id} scores a visible subject, allows retakes, and confirms only explicitly`, () => {
    return withCamera(async ({ scene, document, dialog, journey }) => {
      const swim = lakeBirds(scene);
      const outcomes: boolean[] = [];
      journey.start(id, (success) => outcomes.push(success));
      expect(journey.active).toBe(false);
      await Bun.sleep(0);
      expect(journey.active).toBe(true);
      const photograph = () => {
        const frame = dialog.node(".wardrobeCameraFrame");
        for (let i = 0; i <= 1200; i++) {
          journey.compose(i / 60, 1 / 60);
          swim(i / 60);
          scene.updateMatrixWorld(true);
          journey.capture();
          if (!frame.attributes.has("data-ready")) continue;
          dialog.node("[data-camera-shutter]").dispatchEvent(new Event("click"));
          journey.compose(i / 60, 0);
          scene.updateMatrixWorld(true);
          journey.capture();
          return;
        }
        throw new Error("The live subject never entered the photo framing");
      };

      photograph();
      const preview = () => document.previews.at(-1)!;
      expect(preview().node("[role=status]").textContent).toContain("确认这张照片");
      expect(journey.active).toBe(false);
      expect(document.canvases[0]?.width).toBe(1200);
      expect(document.canvases[0]?.height).toBe(800);
      expect(outcomes).toEqual([]);
      preview().node("[data-camera-retry]").onclick?.();
      expect(journey.active).toBe(true);
      expect(outcomes).toEqual([]);
      photograph();
      await Bun.sleep(0);
      const confirm = preview().node("[data-camera-confirm]");
      expect(confirm.disabled).toBe(false);
      const originalUrl = preview().node("[data-camera-original]").src;
      expect(originalUrl.startsWith("blob:")).toBe(true);
      await confirm.onclick?.();
      expect(preview().node("[role=status]").textContent).toContain("未能保存原图");
      expect(preview().node("[data-camera-original]").src).toBe(originalUrl);
      expect(preview().node("[data-camera-download]").disabled).toBe(false);
      expect(outcomes).toEqual([]);
      expect(confirm.textContent).toBe("只记录完成");
      await confirm.onclick?.();
      expect(outcomes).toEqual([true]);
      expect(scene.getObjectByName("白城纸鸢")).toBeUndefined();
    });
  });
}

test("a cropped subject cannot be confirmed", () =>
  withCamera(async ({ scene, dialog, journey }) => {
    const outcomes: boolean[] = [];
    journey.start("kite", (success) => outcomes.push(success));
    await Bun.sleep(0);
    for (let i = 0; i < 30; i++) {
      const key = Object.assign(new Event("keydown", { cancelable: true }), { code: "ArrowLeft" });
      dialog.dispatchEvent(key);
    }
    dialog.node("[data-camera-shutter]").dispatchEvent(new Event("click"));
    for (let i = 0; i < 3; i++) {
      journey.compose(i / 60, 1 / 60);
      scene.updateMatrixWorld(true);
      journey.capture();
    }
    expect(dialog.querySelector("[data-camera-confirm]")).toBeUndefined();
    expect(dialog.node(".wardrobeCameraMeter").textContent).toContain("这张没拍好");
    expect(outcomes).toEqual([]);
    journey.cancel();
    expect(outcomes).toEqual([false]);
  }));
