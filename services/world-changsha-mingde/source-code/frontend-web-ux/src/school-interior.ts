import * as T from "three";
import { Builder, type Library } from "./kit";
import { classroomLight } from "./room-light";
import { planRoomPlaque, roomPlaques } from "./room-plaques";
import { roomNumber } from "./room-numbers";
import { directory } from "./school-directory";
import { furnish } from "./school-furniture";
import { insideWindows } from "./school-windows";
import { classAt, walkingWing, schools, schoolDoors, storey, levelY, wall } from "./school-plan";
import { inscription } from "./materials";
import type { PupilSeat, Room } from "./desk-plan";

type Populate = typeof import("./class-pupils").classPupils;
type FitOut = {
  root: T.Group;
  detail: boolean;
  seats: PupilSeat[];
  pupils?: ReturnType<Populate>;
};

const depthToRoom = (r: Room, x: number, z: number) =>
  Math.hypot(Math.max(0, r.left - x, x - r.right), Math.max(0, r.front - z, z - r.back));

// Reuse the same Sculta kit and materials. Keep a single detailed classroom
// and a few cheaper neighbours, discarding only their instance buffers.
export function classrooms(
  scene: T.Scene,
  lib: Library,
  low: boolean,
  refresh: () => void = () => {},
) {
  const lighting = classroomLight(scene, low);
  const active = new Map<Room, FitOut>();
  let inside: Room | undefined;
  let close: FitOut | undefined;
  let populate: Populate | undefined;
  let loading = false,
    retry = 0;
  const reduced =
    typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : undefined;
  reduced?.addEventListener("change", refresh);
  const labels = new Map<string, T.Material>();
  const rooms = schools.flatMap((p) => p.rooms);
  const root = new T.Group();
  root.name = "教学楼 · 室内";
  scene.add(root);
  const text = (s: string) => {
    if (!labels.has(s))
      labels.set(s, inscription(s, "#295454", "#fff5d8", 158, "PingFang SC, sans-serif"));
    return labels.get(s)!;
  };
  const signs = new Builder(lib, low);
  const numbered: Parameters<typeof roomPlaques>[0] = [];
  for (const p of schools) {
    if (p.clock) directory(signs, p);
    for (let k = 0; k < p.n; k++) {
      const y = levelY(k),
        s = p.stair;
      signs.box(0x795336, s.x, y + 2.52, p.front - wall, 1.91, 0.48, 0.132);
      signs.box(
        0xffffff,
        s.x,
        y + 2.553,
        p.front - wall - 0.074,
        1.827,
        0.408,
        0.023,
        Math.PI,
        text(k + 1 + "F　楼梯"),
      );
      signs.box(
        0xffffff,
        s.a + 0.029,
        y + 1.37,
        p.front + 0.282,
        0.623,
        0.462,
        0.035,
        Math.PI / 2,
        text(k + 1 + "F"),
      );
      if (k === 0)
        signs.box(
          0xffffff,
          s.down,
          y + 1.34,
          s.start - 0.085,
          1.22,
          0.43,
          0.036,
          Math.PI,
          text("靠右通行"),
        );
    }
    const order = new Map<number, number>();
    for (const r of p.rooms) {
      const x = schoolDoors(r)[0];
      const level = 1 + Math.round((r.y - levelY(0)) / storey);
      const index = order.get(level) ?? 0;
      order.set(level, index + 1);
      const name = roomNumber(p, level, index);
      const plaque = name && planRoomPlaque(r, name);
      if (!plaque || !plaque.onDoorFrame)
        signs.box(0x754a2b, x, r.y + 2.51, r.front - wall - 0.02, 0.796, 0.381, 0.082);
      if (plaque) {
        numbered.push(plaque);
        continue;
      }
      signs.box(
        0xffffff,
        x,
        r.y + 2.533,
        r.front - wall - 0.07,
        0.743,
        0.33,
        0.022,
        Math.PI,
        text("教室"),
      );
    }
  }
  root.add(signs.build("楼层与教室标识"));
  if (numbered.length) root.add(roomPlaques(numbered, low));

  function evict(room: Room) {
    const prev = active.get(room);
    if (!prev) return;
    root.remove(prev.root);
    prev.root.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    active.delete(room);
  }
  // Only a detailed classroom needs the animated figures. The callback
  // consults the latest visible group if we moved while fetching the module.
  function fill() {
    if (!close || close.pupils || !root.visible) return;
    if (populate) {
      close.pupils = populate(lib, close.seats, low);
      close.root.add(close.pupils.root);
      return;
    }
    if (loading || performance.now() < retry) return;
    loading = true;
    void import("./class-pupils")
      .then(({ classPupils }) => {
        populate = classPupils;
        if (root.visible && close) {
          fill();
          refresh();
        }
      })
      .catch((error) => {
        retry = performance.now() + 5000;
        console.warn("教室人物暂未载入", error);
      })
      .finally(() => {
        loading = false;
      });
  }
  const animating = () => !!inside && !!close?.pupils && !reduced?.matches;
  function animate(seconds: number) {
    if (animating()) close!.pupils!.pose(seconds);
  }
  let lastX: number, lastZ: number, lastRise: number, lastDusk: boolean;
  function update(x: number, z: number, rise: number, visible: boolean, dusk: boolean) {
    const prev = root.visible;
    // An idle pupil pose or a camera turn needs no room search, lighting
    // pass or new list of nearby classrooms.
    if (visible && prev && x === lastX && z === lastZ && rise === lastRise && dusk === lastDusk) {
      fill();
      return false;
    }
    root.visible = visible;
    inside = undefined;
    close = undefined;
    if (!visible) {
      lighting.illuminate(undefined, x, z, 0, dusk);
      return prev;
    }
    lastX = x;
    lastZ = z;
    lastRise = rise;
    lastDusk = dusk;
    const wing = walkingWing(x, z, rise);
    if (wing) inside = classAt(wing, x, z, rise);
    let changed = !prev;
    const list = rooms
      .filter(
        (r) =>
          Math.abs(r.y - levelY(Math.round(rise / storey))) < 0.01 &&
          depthToRoom(r, x, z) < (low ? 11 : 15),
      )
      .sort((a, b) => depthToRoom(a, x, z) - depthToRoom(b, x, z))
      .slice(0, low ? 3 : 5);
    for (const room of active.keys())
      if (!list.includes(room)) {
        evict(room);
        changed = true;
      }
    for (const [i, room] of list.entries()) {
      const detail = i === 0 && depthToRoom(room, x, z) < 4.6;
      if (active.get(room)?.detail === detail) continue;
      evict(room);
      const builder = new Builder(lib, low);
      const seats = furnish(builder, room, detail, true);
      insideWindows(builder, room, detail);
      if (detail) lighting.contacts(builder, room);
      const group = builder.build(detail ? "教室 · 近景" : "教室 · 邻室");
      active.set(room, { root: group, detail, seats });
      root.add(group);
      changed = true;
    }
    const nearest = list[0] && active.get(list[0]);
    if (nearest?.detail) {
      close = nearest;
      fill();
    }
    lighting.illuminate(list[0], x, z, levelY(0) + rise, dusk);
    return changed;
  }
  return { update, size: () => active.size, animate, animating, currentRoom: () => inside };
}
