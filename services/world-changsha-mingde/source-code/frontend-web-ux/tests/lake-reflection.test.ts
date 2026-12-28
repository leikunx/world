import { expect, mock, spyOn, test } from "bun:test";
import {
  BoxGeometry,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  type WebGLRenderer,
} from "three";
import { Builder, type Library } from "../src/kit";
import { buildLake } from "../src/lake";

type Program = { complete: boolean };

function simulateMirror(
  parallel: boolean,
  run: (mirror: ReturnType<typeof mirrorFixture>) => void,
) {
  const frames: FrameRequestCallback[] = [];
  const previous = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame");
  let now = 0;
  const clock = spyOn(performance, "now").mockImplementation(() => now);
  Object.defineProperty(globalThis, "requestAnimationFrame", {
    configurable: true,
    value: (frame: FrameRequestCallback) => frames.push(frame),
  });
  try {
    run(mirrorFixture(parallel, frames, (cost) => (now += cost)));
  } finally {
    clock.mockRestore();
    if (previous) Object.defineProperty(globalThis, "requestAnimationFrame", previous);
    else Reflect.deleteProperty(globalThis, "requestAnimationFrame");
  }
}

function mirrorFixture(
  parallel: boolean,
  frames: FrameRequestCallback[],
  spend: (cost: number) => void,
) {
  const makeProgram = (complete: boolean, cost = 0) => ({
    program: { complete },
    getUniforms: mock(() => spend(cost)),
  });
  const screen = makeProgram(true);
  const programs = [screen];
  const submitted: typeof programs = [];
  const renderer = {
    domElement: new EventTarget(),
    extensions: { has: () => true },
    getContext: () => ({
      getExtension: () => (parallel ? { COMPLETION_STATUS_KHR: 0x91b1 } : null),
      getProgramParameter: (program: Program) => program.complete,
      isContextLost: () => false,
    }),
    getRenderTarget: () => null,
    setRenderTarget: () => {},
    info: { programs },
    compile: () => programs.push(...submitted),
  } as unknown as WebGLRenderer;
  const geometry = new BoxGeometry(1, 1, 1);
  const materials = Object.fromEntries(
    ["plain", "paving", "asphalt", "stone", "flagstone", "roof", "bark", "leaves"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  const lib = { geometry: { get: () => geometry }, materials } as unknown as Library;
  const scene = new Scene();
  const refresh = mock(() => {});
  const lake = buildLake(new Builder(lib, false), renderer, scene, refresh);
  scene.add(lake.root);
  const view = new PerspectiveCamera();
  view.position.copy(lake.root.getObjectByName("屈子湖")!.position);
  view.position.y += 5;
  function start(...jobs: typeof programs) {
    submitted.push(...jobs);
    lake.tick(0, false, view);
  }
  function frame() {
    expect(frames).toHaveLength(1);
    frames.shift()!(0);
  }
  return { makeProgram, screen, refresh, start, frame, frames };
}

test("lake mirror warms completed programs while the first one is still linking", () => {
  simulateMirror(true, ({ makeProgram, screen, refresh, start, frame, frames }) => {
    const slow = makeProgram(false);
    const completed = [makeProgram(true), makeProgram(true), makeProgram(true)];
    start(slow, ...completed);
    frame();
    expect(slow.getUniforms).not.toHaveBeenCalled();
    expect(screen.getUniforms).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    for (const job of completed) expect(job.getUniforms).toHaveBeenCalledTimes(1);

    slow.program.complete = true;
    frame();
    expect(slow.getUniforms).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
  });
});

test("lake mirror yields when uniform setup takes up its frame budget", () => {
  simulateMirror(false, ({ makeProgram, refresh, start, frame, frames }) => {
    const [first, second, third] = [
      makeProgram(true, 1),
      makeProgram(true, 1),
      makeProgram(true, 1),
    ];
    start(first, second, third);
    frame();
    expect(first.getUniforms).toHaveBeenCalledTimes(1);
    expect(second.getUniforms).toHaveBeenCalledTimes(1);
    expect(third.getUniforms).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();

    frame();
    expect(third.getUniforms).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
  });
});
