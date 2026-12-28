import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3, WebGLRenderTarget, type WebGLRenderer } from "three";
import { captureHaiyunLapPhoto } from "../src/pages/home/haiyun-lap-photo";
import { terrainHeight } from "../src/pages/home/relief";

function rendererFor(scene: Scene, fail = false) {
  const previous = new WebGLRenderTarget(3, 3);
  const state = { target: previous, face: 3, level: 2, disposed: 0 };
  const shadowMap = { autoUpdate: true };
  const renderer = {
    getContext: () => ({ isContextLost: () => false }),
    getRenderTarget: () => state.target,
    getActiveCubeFace: () => state.face,
    getActiveMipmapLevel: () => state.level,
    setRenderTarget(target: WebGLRenderTarget, face = 0, level = 0) {
      Object.assign(state, { target, face, level });
    },
    shadowMap,
    clear() {},
    render(current: Scene, camera: PerspectiveCamera) {
      expect(current).toBe(scene);
      expect([state.target.width, state.target.height]).toEqual([1280, 720]);
      expect(shadowMap.autoUpdate).toBe(false);
      camera.updateMatrixWorld();
      for (const [x, z, offset] of [
        [1292.75, -619.19, 0],
        [1299.88, -606.36, 0],
        [1268, -549, 18],
        [1247, -569, 18],
      ] as const) {
        const point = new Vector3(x, terrainHeight(x, z) + offset, z).project(camera);
        expect(Math.abs(point.x)).toBeLessThan(0.95);
        expect(Math.abs(point.y)).toBeLessThan(0.95);
      }
    },
    async readRenderTargetPixelsAsync(
      target: WebGLRenderTarget,
      x: number,
      y: number,
      width: number,
      height: number,
      buffer: Uint8Array,
    ) {
      expect([x, y, width, height]).toEqual([0, 0, 1280, 720]);
      expect(target).toBe(state.target);
      target.addEventListener("dispose", () => state.disposed++);
      buffer[0] = 13;
      buffer[(height - 1) * width * 4] = 71;
      await Promise.resolve();
      expect([state.target, state.face, state.level, shadowMap.autoUpdate]).toEqual([
        previous,
        3,
        2,
        true,
      ]);
      if (fail) throw Error("readback failed");
      return buffer;
    },
  } as unknown as WebGLRenderer;
  return { renderer, state };
}

async function savePhoto(fail = false, empty = false) {
  const painted: string[] = [];
  const downloads: string[] = [];
  const encoded: string[] = [];
  let copied = false;
  const paper = {
    width: 0,
    height: 0,
    getContext() {
      return {
        createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData(image: { data: Uint8ClampedArray }, x: number, y: number) {
          expect([x, y]).toEqual([0, 0]);
          expect(image.data[0]).toBe(71);
          expect(image.data[719 * 1280 * 4]).toBe(13);
          copied = true;
        },
        fillRect() {},
        fillText(text: string, _x: number, y: number) {
          expect(y).toBeGreaterThan(720);
          expect(y).toBeLessThan(paper.height);
          painted.push(text);
        },
      };
    },
    toBlob(finish: (blob: Blob | null) => void, mimeType: string) {
      expect(copied).toBe(true);
      expect([paper.width, paper.height]).toEqual([1280, 832]);
      encoded.push(mimeType);
      finish(empty ? null : new Blob(["PNG"], { type: mimeType }));
    },
  };
  const link = {
    href: "",
    download: "",
    click() {
      expect(link.href.startsWith("blob:")).toBe(true);
      downloads.push(link.download);
    },
  };
  const old = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: (tag: string) => (tag === "canvas" ? paper : link) },
  });
  try {
    const scene = new Scene();
    const { renderer, state } = rendererFor(scene, fail);
    const saved = await captureHaiyunLapPhoto(scene, renderer, {
      elapsedMs: 63251,
      deltaMs: -1740,
    });
    expect(state.disposed).toBe(1);
    return { saved, downloads, painted, encoded };
  } finally {
    if (old) Object.defineProperty(globalThis, "document", old);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("the lap photo downloads the current track view with game timing below the frame", async () => {
  const image = await savePhoto();
  expect(image).toEqual({
    saved: true,
    downloads: ["海韵北区田径场-单圈纪念.png"],
    encoded: ["image/png"],
    painted: ["海韵北区田径场", "厦大漫游 · 单圈纪念 · 游戏内计时", "01:03.25", "比上圈快 1.74 秒"],
  });
});

test("readback and encoder failures release the target without downloading", async () => {
  expect(await savePhoto(true)).toEqual({ saved: false, downloads: [], painted: [], encoded: [] });
  const image = await savePhoto(false, true);
  expect(image.saved).toBe(false);
  expect(image.downloads).toEqual([]);
});

test("invalid lap times and a lost WebGL context stop before rendering", async () => {
  const scene = new Scene();
  const renderer = { getContext: () => ({ isContextLost: () => true }) } as WebGLRenderer;
  expect(await captureHaiyunLapPhoto(scene, renderer, { elapsedMs: 42000 })).toBe(false);
  expect(await captureHaiyunLapPhoto(scene, renderer, { elapsedMs: 0 })).toBe(false);
  expect(await captureHaiyunLapPhoto(scene, renderer, { elapsedMs: 42000, deltaMs: NaN })).toBe(
    false,
  );
});
