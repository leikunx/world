import * as T from "three";
import { disposeFox, foxFigure, foxPetals } from "./fox-figure";
import { foxFov, foxView, riddles } from "./fox-views";
import "./fox-quest.css";

export { riddles } from "./fox-views";

function mount(dialog: HTMLDialogElement, clue: string) {
  dialog.innerHTML = `
    <div class="foxView" data-fox-pan aria-hidden="true"></div>
    <button class="foxTarget" data-fox-target type="button" aria-label="点亮找到的狐影" hidden></button>
    <header class="foxClue">
      <p>凤凰寻踪</p><h2 data-fox-clue></h2>
    </header>
    <button class="foxExit" data-fox-exit type="button">退出寻踪</button>
    <div class="foxBottom">
      <p data-fox-status aria-live="polite">循花瓣找一找，轻触狐影收下一朵凤凰花。</p>
      <div class="foxControls" aria-label="寻狐镜头">
        <button data-fox-left type="button" aria-label="向左看">‹</button>
        <button data-fox-right type="button" aria-label="向右看">›</button>
        <button data-fox-hint type="button" aria-pressed="false">提示</button>
      </div>
    </div>`;
  dialog.querySelector("[data-fox-clue]")!.textContent = clue;
  return {
    view: dialog.querySelector<HTMLElement>("[data-fox-pan]")!,
    target: dialog.querySelector<HTMLButtonElement>("[data-fox-target]")!,
    exit: dialog.querySelector<HTMLButtonElement>("[data-fox-exit]")!,
    hint: dialog.querySelector<HTMLButtonElement>("[data-fox-hint]")!,
    left: dialog.querySelector<HTMLButtonElement>("[data-fox-left]")!,
    right: dialog.querySelector<HTMLButtonElement>("[data-fox-right]")!,
    status: dialog.querySelector<HTMLParagraphElement>("[data-fox-status]")!,
  };
}

type Lens = Pick<
  T.PerspectiveCamera,
  "position" | "quaternion" | "near" | "far" | "fov" | "zoom" | "view"
> & { rotationOrder: T.EulerOrder };

type Search = {
  riddle: (typeof riddles)[number];
  view: ReturnType<typeof foxView>;
  camera: Lens;
  actor: ReturnType<typeof foxFigure>;
  petals: ReturnType<typeof foxPetals>;
  root: T.Group;
  lead: T.Vector3;
  ui: ReturnType<typeof mount>;
  events: AbortController;
  end: (success: boolean) => void;
  age: number;
  yaw: number;
  pitch: number;
  desiredYaw: number;
  desiredPitch: number;
  hint: boolean;
  found?: number;
};

const clamp = T.MathUtils.clamp;
const blossomWait = 0.92;

export class FoxQuest {
  private run?: Search;
  private readonly projected = new T.Vector3();
  private readonly petal = new T.Object3D();

  constructor(
    private readonly scene: T.Scene,
    private readonly camera: T.PerspectiveCamera,
    private readonly dialog: HTMLDialogElement,
  ) {}

  get light() {
    return this.run?.riddle.light ?? 0;
  }

  start(index: number, end: (success: boolean) => void): void {
    const riddle = riddles[index];
    if (!riddle || this.run || !this.dialog.open) {
      end(false);
      return;
    }
    const view = foxView(riddle);
    const actor = foxFigure(index);
    const petals = foxPetals();
    const root = new T.Group();
    root.name = "Phoenix blossom search";
    root.add(actor.group, petals);
    actor.group.position.copy(view.perch);
    actor.group.scale.setScalar(1.12);
    actor.group.rotation.y =
      Math.atan2(view.eye.x - view.perch.x, view.eye.z - view.perch.z) - 0.32;

    const lead = view.landmark.clone().sub(view.eye).normalize().multiplyScalar(3.5).add(view.eye);
    lead.y = T.MathUtils.lerp(view.eye.y, view.perch.y, 0.45);
    const ui = mount(this.dialog, riddle.clue);
    const { position, rotation, quaternion, near, far, fov, zoom, view: offset } = this.camera;
    const run: Search = {
      riddle,
      view,
      actor,
      petals,
      root,
      lead,
      ui,
      end,
      camera: {
        position: position.clone(),
        quaternion: quaternion.clone(),
        rotationOrder: rotation.order,
        near,
        far,
        fov,
        zoom,
        view: offset,
      },
      events: new AbortController(),
      age: 0,
      yaw: view.start.y,
      pitch: view.start.x,
      desiredYaw: view.start.y,
      desiredPitch: view.start.x,
      hint: false,
    };
    this.run = run;
    this.dialog.dataset.foxQuest = riddle.id;
    this.scene.add(root);
    this.scene.userData.lightAddedMeshes?.(actor.group);
    this.camera.position.copy(view.eye);
    this.camera.near = 0.12;
    this.camera.far = 2300;
    this.camera.zoom = 1;
    this.camera.view = null;
    this.camera.updateProjectionMatrix();
    this.bind(run);
    this.compose(0, 0);
    ui.exit.focus({ preventScroll: true });
  }

  cancel(): void {
    this.finish(this.run?.found !== undefined);
  }

  private finish(success: boolean) {
    const run = this.run;
    if (!run) return;
    this.run = undefined;
    run.events.abort();
    disposeFox(run.root);
    // Resize is owned by the renderer, even while the quest borrows the lens.
    const { position, quaternion, rotationOrder, near, far, fov, zoom, view } = run.camera;
    this.camera.position.copy(position);
    this.camera.rotation.order = rotationOrder;
    this.camera.quaternion.copy(quaternion);
    Object.assign(this.camera, { near, far, fov, zoom, view });
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    delete this.dialog.dataset.foxQuest;
    delete this.dialog.dataset.foxFound;
    this.dialog.replaceChildren();
    run.end(success);
  }

  private bind(run: Search) {
    const { ui, events, view } = run;
    const options = { signal: events.signal };
    const nudge = (yaw: number, pitch: number) => {
      if (run.found !== undefined) return;
      run.desiredYaw = clamp(run.desiredYaw + yaw, view.start.y - 0.99, view.start.y + 0.99);
      run.desiredPitch = clamp(run.desiredPitch + pitch, view.start.x - 0.48, view.start.x + 0.45);
    };

    this.dialog.addEventListener(
      "cancel",
      (event) => {
        event.preventDefault();
        this.cancel();
      },
      options,
    );
    this.dialog.addEventListener("close", () => this.cancel(), options);
    this.dialog.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "ArrowLeft") nudge(0.23, 0);
        else if (event.key === "ArrowRight") nudge(-0.23, 0);
        else if (event.key === "ArrowUp") nudge(0, 0.145);
        else if (event.key === "ArrowDown") nudge(0, -0.145);
        else return;
        event.preventDefault();
      },
      options,
    );
    ui.exit.addEventListener("click", () => this.cancel(), options);
    ui.left.addEventListener("click", () => nudge(0.23, 0), options);
    ui.right.addEventListener("click", () => nudge(-0.23, 0), options);
    ui.hint.addEventListener(
      "click",
      () => {
        if (run.found !== undefined) return;
        run.hint = true;
        run.desiredYaw = view.target.y;
        run.desiredPitch = view.target.x;
        ui.hint.setAttribute("aria-pressed", "true");
        ui.status.textContent = run.riddle.hint;
      },
      options,
    );
    ui.target.addEventListener(
      "click",
      () => {
        if (run.found !== undefined || ui.target.hidden) return;
        run.found = run.age;
        ui.target.hidden = true;
        ui.status.textContent = "找到了。凤凰花已点亮！";
        this.dialog.dataset.foxFound = "";
      },
      options,
    );

    let pointer = -1,
      x = 0,
      y = 0;
    ui.view.addEventListener(
      "pointerdown",
      (event) => {
        if (!event.isPrimary || event.button !== 0 || run.found !== undefined) return;
        pointer = event.pointerId;
        x = event.clientX;
        y = event.clientY;
        ui.view.setPointerCapture(pointer);
      },
      options,
    );
    ui.view.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerId !== pointer) return;
        const gain = 1.65 / Math.max(280, ui.view.clientWidth);
        nudge((event.clientX - x) * gain, (event.clientY - y) * gain);
        x = event.clientX;
        y = event.clientY;
      },
      options,
    );
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      ui.view.addEventListener(
        event,
        (e) => {
          if ((e as PointerEvent).pointerId === pointer) pointer = -1;
        },
        options,
      );
    }
  }

  compose(time: number, delta: number): void {
    const run = this.run;
    if (!run) return;
    const dt = clamp(delta, 0, 0.12);
    run.age += dt;
    run.yaw = T.MathUtils.damp(run.yaw, run.desiredYaw, 9, dt);
    run.pitch = T.MathUtils.damp(run.pitch, run.desiredPitch, 9, dt);
    const fov = foxFov(this.camera.aspect);
    if (fov !== this.camera.fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.rotation.set(run.pitch, run.yaw, 0, "YXZ");
    this.camera.updateMatrixWorld(true);
    const reveal = run.found === undefined ? 0 : (run.age - run.found) / blossomWait;
    run.actor.head.rotation.set(
      Math.sin(time * 2.0) * 0.07,
      Math.sin(time * 1.75) * 0.17,
      Math.cos(time * 1.65) * 0.055,
    );
    run.actor.tail.rotation.y = Math.sin(time * 4.3) * (reveal ? 0.35 : 0.12);
    run.actor.body.position.y = reveal > 0 ? Math.sin(Math.PI * clamp(reveal, 0, 1)) * 0.25 : 0;
    this.drawPetals(run, reveal);
    if (
      run.age > 13 &&
      !run.hint &&
      run.found === undefined &&
      run.ui.status.textContent?.startsWith("循花瓣")
    ) {
      run.ui.status.textContent = "拖动镜头找找，或点「提示」让花瓣引路。";
    }
  }

  private drawPetals(run: Search, reveal: number) {
    const { petals, view, lead } = run;
    for (let i = 0; i < petals.count; i++) {
      const phase = (i / petals.count + run.age * (run.hint ? 0.21 : 0.15)) % 1;
      const swing = i * 2.399 + run.age * 1.6;
      const item = this.petal;
      if (reveal > 0) {
        const radius = reveal * (0.9 + (i % 5) * 0.17);
        item.position.copy(view.perch);
        item.position.x += Math.cos(swing) * radius;
        item.position.z += Math.sin(swing) * radius;
        item.position.y += 0.55 + Math.sin(reveal * 2.2) * (0.77 + (i % 4) * 0.19);
      } else {
        item.position.copy(lead).lerp(view.perch, phase);
        item.position.x += Math.sin(swing) * 0.27;
        item.position.z += Math.cos(swing) * 0.27;
        item.position.y += 0.49 + Math.sin(swing * 1.3) * 0.18;
      }
      item.quaternion.copy(this.camera.quaternion);
      item.rotateY(Math.sin(swing * 2.2) * 1.2).rotateZ(swing);
      item.scale.setScalar(0.48 + (i % 4) * 0.14);
      item.updateMatrix();
      petals.setMatrixAt(i, item.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  }

  capture(): void {
    const run = this.run;
    if (!run) return;
    if (run.found !== undefined) {
      if (run.age - run.found >= blossomWait) this.finish(true);
      return;
    }
    // The button follows the rendered fox. Its minimum size makes the same
    // world-space target tappable on touch screens and reachable by Tab.
    const target = run.ui.target;
    const at = run.actor.anchor.getWorldPosition(this.projected).project(this.camera);
    target.hidden = at.z < -1 || at.z > 1 || Math.abs(at.x) > 0.955 || Math.abs(at.y) > 0.78;
    if (target.hidden) return;
    const diameter = T.MathUtils.clamp(
      (this.dialog.clientHeight * 0.96) /
        (run.view.eye.distanceTo(run.view.perch) *
          2 *
          Math.tan(T.MathUtils.degToRad(this.camera.fov * 0.5))),
      44,
      150,
    );
    target.style.left = `${(at.x * 0.5 + 0.5) * 100}%`;
    target.style.top = `${(0.5 - at.y * 0.5) * 100}%`;
    target.style.width = `${diameter}px`;
    target.style.height = `${diameter}px`;
  }
}
