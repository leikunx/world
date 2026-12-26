import { expect, test } from "bun:test";
import * as T from "three";
import { FoxQuest, riddles } from "../src/pages/home/fox-quest";
import { foxFov, foxView } from "../src/pages/home/fox-views";
import { inside, map } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { routes } from "../src/pages/home/stamp-book";

test("the five riddles follow the passport and their foxes are in clear local sightlines", () => {
  const route = routes.find((entry) => entry.title === "穿过凤凰花开")!;
  expect(riddles.map((riddle) => riddle.site)).toEqual(route.sites.map((site) => site.key));
  expect(new Set(riddles.map((riddle) => riddle.clue)).size).toBe(5);
  for (const riddle of riddles) {
    expect(riddle.hint).toContain(riddle.place);
    const view = foxView(riddle);
    const face = view.perch.clone().add(new T.Vector3(0, 0.6, 0));
    expect(view.eye.distanceTo(view.perch)).toBeLessThan(11);
    for (let step = 0; step <= 24; step++) {
      const point = view.eye.clone().lerp(face, step / 24);
      expect(point.y - terrainHeight(point.x, point.z)).toBeGreaterThan(0.6);
      expect(map.buildings.some(([, , polygon]) => inside(polygon, point.x, point.z))).toBe(false);
    }
  }
});

test("the Arts fox stands on the west forecourt and is visible before the hint on narrow phones", () => {
  const arts = riddles.find((entry) => entry.site === "b389900")!;
  const view = foxView(arts);
  expect(view.perch.y).toBeCloseTo(17.035, 2);
  for (const aspect of [320 / 920, 390 / 844, 844 / 390, 16 / 9]) {
    const camera = new T.PerspectiveCamera(foxFov(aspect), aspect, 0.12, 2300);
    camera.position.copy(view.eye);
    camera.rotation.copy(view.start);
    camera.updateMatrixWorld();
    for (const y of [0, 1.21]) {
      const point = view.perch
        .clone()
        .add(new T.Vector3(0, y, 0))
        .project(camera);
      expect(Math.abs(point.x)).toBeLessThan(0.8);
      expect(Math.abs(point.y)).toBeLessThan(0.85);
      expect(Math.abs(point.z)).toBeLessThan(1);
    }
  }
});

test("every hinted fox is centered on desktop and narrow phones with room for the ears", () => {
  for (const riddle of riddles) {
    const view = foxView(riddle);
    for (const aspect of [1920 / 1080, 844 / 390, 390 / 844, 320 / 920]) {
      const camera = new T.PerspectiveCamera(foxFov(aspect), aspect, 0.12, 2300);
      camera.position.copy(view.eye);
      camera.rotation.copy(view.target);
      camera.updateMatrixWorld();
      const center = view.perch
        .clone()
        .add(new T.Vector3(0, 0.6, 0))
        .project(camera);
      expect(Math.abs(center.x)).toBeLessThan(0.01);
      expect(Math.abs(center.y)).toBeLessThan(0.01);
      for (const y of [0, 1.21]) {
        const edge = view.perch
          .clone()
          .add(new T.Vector3(0, y, 0))
          .project(camera);
        expect(Math.abs(edge.y)).toBeLessThan(0.25);
      }
    }
  }
});

class Control extends EventTarget {
  textContent = "";
  hidden = true;
  style = { left: "", top: "", width: "", height: "" };
  pressed = "";
  setAttribute(name: string, value: string) {
    if (name === "aria-pressed") this.pressed = value;
  }
  focus() {}
  click() {
    this.dispatchEvent(new Event("click"));
  }
}

class SearchDialog extends EventTarget {
  open = true;
  clientHeight = 844;
  dataset: Record<string, string> = {};
  innerHTML = "";
  nodes = new Map<string, Control>();
  querySelector(selector: string) {
    if (!this.nodes.has(selector)) this.nodes.set(selector, new Control());
    return this.nodes.get(selector)!;
  }
  replaceChildren() {
    this.innerHTML = "";
    this.nodes.clear();
  }
}

function search(aspect = 390 / 844) {
  const dialog = new SearchDialog();
  const camera = new T.PerspectiveCamera(68, aspect, 0.72, 4870);
  camera.position.set(9, 8, 7);
  camera.lookAt(5, 4, 3);
  camera.zoom = 1.2;
  camera.updateProjectionMatrix();
  const original = camera.clone();
  const scene = new T.Scene();
  const results: boolean[] = [];
  const quest = new FoxQuest(scene, camera, dialog as unknown as HTMLDialogElement);
  const advance = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.04) {
      quest.compose(t, 0.04);
      quest.capture();
    }
  };
  const start = (index: number) => quest.start(index, (success) => results.push(success));
  return { dialog, camera, original, scene, results, quest, start, advance };
}

test("a hidden hit target cannot complete the riddle, while clicking the fox completes once", () => {
  const { dialog, camera, original, scene, results, quest, start, advance } = search();
  start(4);
  advance(0.12);
  const target = dialog.querySelector("[data-fox-target]");
  expect(target.hidden).toBe(true);
  target.click();
  expect(results).toEqual([]);

  const hint = dialog.querySelector("[data-fox-hint]");
  hint.click();
  advance(0.75);
  expect(hint.pressed).toBe("true");
  expect(target.hidden).toBe(false);
  expect(parseFloat(target.style.left)).toBeCloseTo(50, 0);
  expect(parseFloat(target.style.top)).toBeCloseTo(50, 0);
  expect(parseFloat(target.style.width)).toBeGreaterThanOrEqual(44);

  target.click();
  expect(dialog.dataset.foxFound).toBe("");
  advance(1);
  quest.cancel();
  target.click();
  expect(results).toEqual([true]);
  expect(scene.children).toHaveLength(0);
  expect(dialog.innerHTML).toBe("");
  expect(camera.position.toArray()).toEqual(original.position.toArray());
  expect(camera.quaternion.toArray()).toEqual(original.quaternion.toArray());
  expect(camera.projectionMatrix.elements).toEqual(original.projectionMatrix.elements);
});

test("Escape and the exit button restore a repeatable camera without awarding an unseen fox", () => {
  const { dialog, camera, original, scene, results, quest, start } = search();
  start(0);
  const event = new Event("cancel", { cancelable: true });
  dialog.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(results).toEqual([false]);
  expect(scene.children).toHaveLength(0);
  expect(camera.position.toArray()).toEqual(original.position.toArray());
  expect(camera.fov).toBe(original.fov);
  expect(camera.near).toBe(original.near);
  expect(camera.far).toBe(original.far);

  start(3);
  expect(quest.light).toBe(1);
  camera.aspect = 844 / 390;
  quest.compose(1, 0.04);
  expect(camera.fov).toBe(foxFov(camera.aspect));
  dialog.querySelector("[data-fox-exit]").click();
  expect(results).toEqual([false, false]);
  expect(camera.aspect).toBe(844 / 390);
  expect(camera.fov).toBe(original.fov);
  expect(scene.children).toHaveLength(0);
  expect(dialog.dataset.foxQuest).toBeUndefined();
});
