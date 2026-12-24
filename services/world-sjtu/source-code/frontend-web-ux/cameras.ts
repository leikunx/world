import { jsonAsset } from "./places";
import { modal, el, box, button, close } from "./ui";
type Vec = [number, number, number];
type Frame = [string, Vec, Vec, number];
let job: Promise<Frame[]> | undefined;
export function gallery() {
  return (job ??= jsonAsset<Frame[]>("gallery.bin").catch((e) => {
    job = undefined;
    throw e;
  }));
}
export function poseOf([name, [x, y, altitude], [dx, dy, dz], fov]: Frame) {
  return {
    name,
    x,
    y,
    altitude,
    yaw: Math.atan2(dx, dy),
    pitch: Math.asin(Math.min(1, Math.max(-1, dz))),
    fov: (fov * 180) / Math.PI,
  };
}
export function album(frames: Frame[], pick: (n: number) => void) {
  const b = modal("原作机位", "directory");
  const input = el(b, "input", "search");
  input.type = "search";
  input.placeholder = "按编号或名称查找 " + frames.length + " 个 Blender 机位";
  input.setAttribute("aria-label", "查找机位");
  const list = box(b, "results shots");
  function repaint() {
    list.replaceChildren();
    const q = input.value.trim().toLowerCase();
    for (const [i, [name]] of frames.entries()) {
      if (q && !name.toLowerCase().includes(q)) continue;
      button(
        list,
        name,
        () => {
          close();
          pick(i);
        },
        "camera",
        "result",
      );
    }
  }
  input.oninput = repaint;
  repaint();
}
