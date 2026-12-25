import { drop } from "../frontend-web-ux/src/field-plan";
// Offline-only scene. Keep the site registered to the white model so both files
// can be overlaid without a manual move. Windows and gates remain real solids.
import * as T from "three";
import { track as pitch, basketball } from "../frontend-web-ux/src/fixtures";
import { Builder, Library, facade } from "../frontend-web-ux/src/kit";
import { classroom, joinWings, artsAndSouth } from "../frontend-web-ux/src/architecture";
import { grounds, poetryWall } from "../frontend-web-ux/src/grounds";
import { entrance, tower } from "../frontend-web-ux/src/gate";
import { courts } from "../frontend-web-ux/src/courts";
import { lakeside, waterLevel } from "../frontend-web-ux/src/lake";
import { sportsLayout, playYard } from "../frontend-web-ux/src/sports";
import { boundary, inside, pond, theta, wings } from "../frontend-web-ux/src/site";
import { trees } from "../frontend-web-ux/src/plantings";
import { canopyColor } from "../frontend-web-ux/src/grove";
import type { Component } from "./assemblies";
import { solidParts } from "./parts";
import { furnish } from "../frontend-web-ux/src/school-furniture";
import { insideWindows } from "../frontend-web-ux/src/school-windows";
import { schools } from "../frontend-web-ux/src/school-plan";
import { diningInterior } from "../frontend-web-ux/src/dining-interior";
import { dormInterior } from "../frontend-web-ux/src/dorm-interior";
import { gymEquipment } from "../frontend-web-ux/src/gym-equipment";
import { exhibit } from "../frontend-web-ux/src/hall-exhibit";
import { readingRoom } from "../frontend-web-ux/src/library-room";
import { plazaRoom } from "../frontend-web-ux/src/hall-plaza";
import { installTablets, furnishShuren, tablets } from "../frontend-web-ux/src/sizhen";
import { facadePlan } from "../frontend-web-ux/src/gallery-plan";

const north = new T.Matrix4().makeRotationY(-theta);

// The web paints lines onto a single UV-mapped track. For CAD, give the pitch
// and court markings a few millimetres of relief above the same bases.
function playingFields(b: Builder) {
  const stripe = 0xfaf6e1;
  b.atLevel(-drop, () => {
    const track = facade(b, ...pitch);
    track("oval", 0x57927a, 0, 0.162, 0, 71.3, 0.009, 153.3);
    for (let n = 0; n < 16; n++)
      track(
        "block",
        n % 2 ? 0x6b9859 : 0x82a560,
        0,
        0.171,
        -54.2 + (n + 0.5) * 6.775,
        70,
        0.008,
        6.778,
      );
    for (const sign of [-1, 1]) {
      track("block", stripe, sign * 33, 0.179, 0, 0.135, 0.008, 104);
      track("block", stripe, 0, 0.179, sign * 52, 66, 0.008, 0.135);
      track("block", stripe, 0, 0.179, sign * 35.5, 40.32, 0.008, 0.135);
      for (const side of [-1, 1])
        track("block", stripe, side * 20.16, 0.179, sign * 43.75, 0.135, 0.008, 16.5);
    }
    track("block", stripe, 0, 0.179, 0, 66, 0.008, 0.135);
    track("hoop", stripe, 0, 0.179, 0, 18.3, 0.008, 18.3);
  });
  const court = facade(b, ...basketball);
  for (const x of [-9, 9])
    for (const z of [-48, -16, 16, 48]) {
      court("column", 0xd77952, x, 0.124, z, 3.6, 0.009, 3.6);
      court("block", stripe, x, 0.133, z, 15, 0.008, 0.11);
      for (const sign of [-1, 1]) {
        court("block", stripe, x + sign * 7.5, 0.124, z, 0.11, 0.01, 28);
        court("block", 0xd77952, x, 0.124, z + sign * 11.1, 4.9, 0.009, 5.8);
        court("block", stripe, x, 0.133, z + sign * 14, 15, 0.008, 0.11);
      }
    }
}

function campusLayer() {
  const parts: Component[] = [];
  const library = new Library();
  function collect(zone: string, build: (b: Builder) => void) {
    const b = new Builder(library, false);
    build(b);
    const items = solidParts(b, north, zone);
    if (!items.length) throw Error("Empty campus layer: " + zone);
    parts.push(...items);
  }
  return { parts, collect };
}

// Teaching wings and dining areas are already in detailed.glb. Group the
// furnishings that load on approach by room so the shell can be hidden.
export function hallFittings() {
  const { parts, collect } = campusLayer();
  collect("gymInterior", gymEquipment);
  collect("westGallery", (b) => exhibit(b, true));
  collect("eastGallery", (b) => exhibit(b, false));
  const zones: Record<string, string> = {
    图书馆: "reading",
    四箴堂: "sizhen",
    学生宿舍北楼: "northHall",
    学生宿舍中楼: "middleHall",
    学生宿舍南楼: "southHall",
    教师公寓: "staffHall",
  };
  for (const wing of wings) {
    const zone = zones[wing[0]];
    if (!zone) continue;
    const p = facadePlan(wing);
    const home = p.home;
    if (home) collect(zone, (b) => dormInterior(b, home));
    else {
      if (!p.lobby) throw Error("Expected a public hall: " + zone);
      collect(zone, (b) => {
        const f = facade(b, p.x, p.z + (p.lobby * p.depth) / 2, p.lobby > 0 ? 0 : Math.PI);
        plazaRoom(f, p, false);
        if (p.photoHall) furnishShuren(b, tablets);
        else if (p.lobby < 0) installTablets(f, p, false);
        else readingRoom(f, p, false);
      });
    }
  }
  return parts;
}

export function detailedCampus() {
  const { parts, collect } = campusLayer();
  collect("grounds", grounds);
  collect("gate", entrance);
  collect("clock", tower);
  collect("courts", courts);
  wings.forEach((wing, i) =>
    collect(wing[0] === "图书馆" ? "library" : "wing" + (i + 1), (b) => classroom(b, wing, i)),
  );
  collect("arcades", joinWings);
  collect("arts", artsAndSouth);
  collect("dining", diningInterior);
  // Keep the same full geometry at the lesson and a lighter furniture
  // layout in the remaining rooms, just as the browser streams them.
  for (const wing of schools) {
    collect("school" + (wing.index + 1), (b) => {
      for (const room of wing.rooms) {
        const full =
          wing.clock && room.left > wing.stair.b && room.left < wing.stair.b + 1 && room.y < 5;
        furnish(b, room, full);
        if (full) insideWindows(b, room);
      }
    });
  }
  collect("track", sportsLayout);
  collect("yard", playYard);
  collect("boundary", poetryWall);
  collect("fields", playingFields);
  collect("lake", (b) => {
    lakeside(b);
    const box = new T.Box2().setFromPoints(pond.map(([x, z]) => new T.Vector2(x, z)));
    const center = box.getCenter(new T.Vector2()),
      size = box.getSize(new T.Vector2());
    b.add(
      "shore",
      0x559792,
      center.x,
      waterLevel - 0.065,
      center.y,
      size.x,
      0.065,
      size.y,
      0,
      "water",
    );
  });
  // Do not turn the thousands of transparent leaf cards into solid rectangles.
  // Use the same planting plan, with the white model's closed crown profile.
  for (const t of trees) {
    const { x, z, y, h, r } = t;
    if (!inside(x, z, boundary)) continue;
    const crown = canopyColor(t);
    for (const [shape, finish, tint, width, height, base] of [
      ["branch", "bark", 0x604934, h * 0.056, h * 0.65, y],
      ["crown", "leaves", crown, 2 * r, h * 0.69, y + h * 0.31],
    ] as const) {
      const matrix = new T.Matrix4()
        .makeScale(width, height, width)
        .setPosition(x, base + height / 2, z);
      parts.push({
        zone: "trees",
        shape,
        finish,
        color: tint.toString(16).padStart(6, "0"),
        matrix: north.clone().multiply(matrix).toArray(),
      });
    }
  }
  return parts;
}
