import {
  PerspectiveCamera,
  SRGBColorSpace,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from "three";
import { downloadFrame } from "./framing";
import { sportsPoint } from "./haiyun-sports-grade";
import { terrainHeight } from "./relief";

const width = 1280;
const height = 720;
const footer = 112;
const filename = "海韵北区田径场-单圈纪念";
const fonts = '"PingFang SC", "Noto Sans CJK SC", sans-serif';

type Lap = { elapsedMs: number; deltaMs?: number };

function cameraForLap() {
  // Frame the residential side across the bend from inside the oval.
  const [x, z] = sportsPoint(57, 205);
  const [aimX, aimZ] = sportsPoint(-34, 208);
  const camera = new PerspectiveCamera(48, width / height, 0.15, 1800);
  camera.position.set(x, terrainHeight(x, z) + 17, z);
  camera.lookAt(aimX, terrainHeight(aimX, aimZ) + 0.3, aimZ);
  return camera;
}

function paintTime(context: CanvasRenderingContext2D, { elapsedMs, deltaMs }: Lap) {
  const hundredths = Math.floor(elapsedMs / 10);
  const digits = (value: number) => String(value).padStart(2, "0");
  const minutes = digits(Math.floor(hundredths / 6000));
  const seconds = digits(Math.floor(hundredths / 100) % 60);
  const fraction = digits(hundredths % 100);
  const delta = deltaMs === undefined ? 0 : Math.abs(deltaMs);
  const comparison =
    deltaMs === undefined
      ? "首圈记录"
      : delta < 5
        ? "与上圈用时相同"
        : `比上圈${deltaMs < 0 ? "快" : "慢"} ${(delta / 1000).toFixed(2)} 秒`;

  context.fillStyle = "#f4f2e8";
  context.fillRect(0, height, width, footer);
  context.fillStyle = "#a84d3b";
  context.fillRect(0, height, width, 4);
  context.fillStyle = "#173d37";
  context.font = `600 36px ${fonts}`;
  context.fillText("海韵北区田径场", 42, height + 53);
  context.fillStyle = "#4b5f58";
  context.font = `20px ${fonts}`;
  context.fillText("厦大漫游 · 单圈纪念 · 游戏内计时", 44, height + 86);
  context.textAlign = "right";
  context.fillStyle = "#173d37";
  context.font = `600 43px ${fonts}`;
  context.fillText(`${minutes}:${seconds}.${fraction}`, width - 42, height + 55);
  context.fillStyle = "#4b5f58";
  context.font = `20px ${fonts}`;
  context.fillText(comparison, width - 44, height + 86);
}

export async function captureHaiyunLapPhoto(scene: Scene, renderer: WebGLRenderer, lap: Lap) {
  if (
    !Number.isFinite(lap.elapsedMs) ||
    lap.elapsedMs <= 0 ||
    (lap.deltaMs !== undefined && !Number.isFinite(lap.deltaMs)) ||
    renderer.getContext().isContextLost()
  )
    return false;
  try {
    const paper = document.createElement("canvas");
    paper.width = width;
    paper.height = height + footer;
    const context = paper.getContext("2d");
    if (!context) return false;
    const camera = cameraForLap();
    const pixels = new Uint8Array(width * height * 4);
    const previous = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace();
    const level = renderer.getActiveMipmapLevel();
    const shadows = renderer.shadowMap.autoUpdate;
    const target = new WebGLRenderTarget(width, height, { colorSpace: SRGBColorSpace });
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
    const photo = context.createImageData(width, height);
    const stride = width * 4;
    for (let row = 0; row < height; row++) {
      const start = (height - row - 1) * stride;
      photo.data.set(pixels.subarray(start, start + stride), row * stride);
    }
    context.putImageData(photo, 0, 0);
    paintTime(context, lap);
    return await new Promise<boolean>((resolve) =>
      downloadFrame(paper, filename, (blob) => resolve(!!blob)),
    );
  } catch {
    return false;
  }
}
