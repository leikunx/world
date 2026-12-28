import { expect, test } from "bun:test";
import { Color, InstancedMesh } from "three";
import { arcadeRevision, edition, landscapeRevision, revisedGround } from "../src/edition";
import { guided } from "../src/guided";
import { Builder, type Library } from "../src/kit";
import { preparePaint } from "../src/materials";
import { airBase, allowed, cameraBlocked, initial, readSave, surface } from "../src/navigation";
import { northLobbyPlaque } from "../src/north-lobby-finish";
import { hallLevel, hallX, northLobby } from "../src/shuren-plan";
import { shurenCanopy } from "../src/shuren-shell";
import { furnishShuren, tablets } from "../src/sizhen";
import { trails, trailTrip } from "../src/trails";

const finishes = [
  "plain",
  "brick",
  "glass",
  "stone",
  "roof",
  "lantern",
  "clear",
  "bronze",
  "lacquer",
  "leaves",
  "shadow",
  "paving",
];
const materials = Object.fromEntries(finishes.map((name, i) => [name, { id: -1 - i, name }]));
const library = { materials } as unknown as Library;

if (!edition) {
  for (const low of [true, false]) {
    test(
      "the current 四箴堂 entrance has three plaques and square glazing " +
        (low ? "mobile" : "desktop"),
      () => {
        const b = new Builder(library, low);
        shurenCanopy(b);
        const front = Array.from(b.items.values()).flatMap(({ mat, matrices, colors, shape }) =>
          matrices.map(({ elements: m }, i) => ({
            shape,
            mat: mat.name,
            x: m[12]!,
            y: m[13]!,
            z: m[14]!,
            w: Math.abs(m[0]!),
            h: m[5]!,
            colour: colors[i]!.getHex(),
          })),
        );
        const plaques = front.filter(
          ({ z, y }) => z === northLobby.face - 0.361 && y > northLobby.head,
        );
        expect(plaques).toHaveLength(3);
        const backing = front.filter(
          ({ z, y }) => z === northLobby.face - 0.245 && y > northLobby.head,
        );
        const faces = front.filter(
          ({ z, y }) => z === northLobby.face - 0.332 && y > northLobby.head,
        );
        expect(backing).toHaveLength(3);
        expect(faces).toHaveLength(3);
        expect(faces.every(({ w }) => w === 0.816)).toBeTrue();
        if (revisedGround) {
          expect(plaques[1]!.x).toBeCloseTo((hallX + northLobby.halfBay + northLobby.west) / 2, 0);
          for (const [i, { x, w }] of backing.entries()) {
            expect(x).toBe(plaques[i]!.x);
            expect(w).toBeCloseTo(0.86, 8);
            expect(plaques[i]!.w).toBeCloseTo(0.777, 8);
            // The survey uses a gap of 1.17 backing widths.
            if (i > 0) expect((backing[i - 1]!.x - x - w) / w).toBeCloseTo(1.17, 4);
          }
        } else {
          expect(plaques.map(({ x }) => x)).toEqual([112.08, 110, 107.92]);
          expect(plaques.every(({ w }) => w === 0.756)).toBeTrue();
          expect(backing.every(({ w }) => w === 0.86)).toBeTrue();
        }
        expect(
          plaques.every(({ y }) => y > northLobby.head && y + 0.4 < northLobby.eave),
        ).toBeTrue();
        expect(
          front.some(
            ({ mat, y, z, w }) =>
              mat === "brick" && z === northLobby.face && y > northLobby.head && w > 20,
          ),
        ).toBeTrue();
        expect(
          front.some(({ shape, y }) => shape === "gable" && y < (revisedGround ? 9 : 7)),
        ).toBeTrue();
        if (revisedGround) {
          const bottom = ({ y, h }: { y: number; h: number }) => y - h / 2;
          const top = ({ y, h }: { y: number; h: number }) => y + h / 2;
          const lintel = front.find(({ colour }) => colour === 0x777b77)!;
          const brick = front.find(
            ({ mat, z, w }) => mat === "brick" && z === northLobby.face && w > 20,
          )!;
          const trim = front.find(({ colour }) => colour === 0x656b68)!;
          const fascia = front.find(({ colour }) => colour === 0xb2b5b0)!;
          const roof = front.find(({ shape, w }) => shape === "gable" && w === fascia.w)!;
          expect(top(lintel)).toBeCloseTo(bottom(brick), 8);
          expect(top(brick)).toBeCloseTo(bottom(trim), 8);
          expect(top(trim)).toBeCloseTo(bottom(fascia), 8);
          expect(top(fascia)).toBeCloseTo(bottom(roof), 8);
          expect(top(roof)).toBeCloseTo(northLobby.ridge, 8);
          expect(roof.h).toBeCloseTo(0.59, 8);
          for (const face of faces) {
            expect(bottom(face) - top(lintel)).toBeGreaterThan(face.h / 3);
            expect(top(brick) - top(face)).toBeGreaterThan(face.h * 1.65);
          }
        }
        expect(
          front.filter(
            ({ mat, x, z, h }) =>
              mat === "glass" && x > hallX + northLobby.halfBay && z < northLobby.face && h > 2.8,
          ),
        ).toHaveLength(3);
        const awards = front.filter(
          ({ mat, x, z, w, h }) =>
            x > hallX + northLobby.halfBay &&
            z < northLobby.face &&
            (revisedGround ? mat === "north lobby polished metal" : w === 0.565 && h === 0.23),
        );
        expect(awards.length).toBeGreaterThan(24);
        expect(new Set(awards.map(({ y }) => y)).size).toBeGreaterThan(3);
        if (revisedGround) {
          expect(new Set(awards.map(({ colour }) => colour)).size).toBe(3);
          const byDoor = awards.filter(({ w }) => w < 0.31);
          const rows = [...new Set(byDoor.map(({ y }) => y))].sort((a, b) => b - a);
          expect(rows).toHaveLength(6);
          expect(rows.map((row) => byDoor.filter(({ y }) => y === row).length)).toEqual([
            6, 6, 6, 6, 6, 1,
          ]);
          const right = Math.min(...byDoor.map(({ x }) => x));
          const rightColumn = byDoor.filter(({ x }) => x === right).sort((a, b) => b.y - a.y);
          expect(rightColumn.slice(0, 2).map(({ colour }) => colour)).toEqual([0xe1c77d, 0xb5bfbe]);
          const next = Math.min(...byDoor.filter(({ x }) => x > right).map(({ x }) => x));
          expect(byDoor.find(({ x, y }) => x === next && y === rows[2])?.colour).toBe(0xb5bfbe);
          const curved = b.root.getObjectByName("四箴堂 · 荣誉墙弧底挂牌") as InstancedMesh;
          expect(curved).toBeInstanceOf(InstancedMesh);
          expect(curved.count).toBe(5);
          const outline = curved.geometry.getAttribute("position");
          for (let i = 0; i < outline.count; i++) {
            if (Math.abs(outline.getX(i)) > 0.15) expect(outline.getY(i)).toBeGreaterThan(0.1);
          }
          curved.geometry.computeBoundingBox();
          expect(curved.geometry.boundingBox!.min.y).toBeLessThan(0.01);
        }
        expect(
          front.filter(({ z, w }) => z === northLobby.glazing - 0.061 && w === 0.063),
        ).toHaveLength(11);
        expect(front.filter(({ mat }) => mat === "lantern")).toHaveLength(0);
      },
    );
  }

  test("the current entrance uses a continuous staggered tile with lighter mortar", () => {
    const fills: { colour: string; x: number; y: number; w: number; h: number }[] = [];
    const context = {
      fillStyle: "",
      fillRect(x: number, y: number, w: number, h: number) {
        fills.push({ colour: this.fillStyle, x, y, w, h });
      },
      getImageData: () => ({ data: new Uint8ClampedArray(0) }),
      putImageData() {},
    };
    const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({ getContext: () => context }) },
    });
    try {
      const b = new Builder(library, false);
      shurenCanopy(b);
      const brick = [...b.items.values()].find(({ mat }) => mat.name === "north lobby brick");
      if (!revisedGround) {
        expect(brick).toBeUndefined();
        return;
      }
      expect(brick).toBeDefined();
      expect(brick!.colors.every((colour) => colour.getHex() === 0xffffff)).toBeTrue();
      const wall = brick!.matrices.filter((m) => m.elements[14] === northLobby.face);
      expect(wall.some((m) => m.elements[0]! > 20 && m.elements[13]! > northLobby.head)).toBeTrue();
      expect(wall.some((m) => m.elements[12]! > hallX + northLobby.halfBay)).toBeTrue();
      const material = brick!.mat;
      preparePaint(material);
      fills.reverse();
      function at(x: number, y: number) {
        return new Color(
          fills.find((a) => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h)!.colour,
        );
      }
      const brightness = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const brickFace = brightness(at(7, 5));
      expect(brightness(at(7, 0))).toBeGreaterThan(brickFace);
      expect(brightness(at(0, 5))).toBeGreaterThan(brickFace);
      expect(brightness(at(16, 16))).toBeGreaterThan(brightness(at(7, 16)));
      expect(at(0, 16).getHex()).toBe(at(255, 16).getHex());
      const mortar = at(7, 0).getHex();
      const courses = Array.from({ length: 256 }, (_, y) => y).filter(
        (y) => at(7, y).getHex() === mortar && at(23, y).getHex() === mortar,
      ).length;
      const shader = { uniforms: {}, vertexShader: "#include <uv_vertex>" } as Parameters<
        typeof material.onBeforeCompile
      >[0];
      material.onBeforeCompile(shader, {} as Parameters<typeof material.onBeforeCompile>[1]);
      const coursePitch = Number(shader.uniforms.tileSize!.value) / courses;
      // a2eee93d029c and d8ae5a18c819 agree on this pitch per plaque height.
      const pitchOverFace = coursePitch / northLobbyPlaque.faceHeight;
      expect(pitchOverFace).toBeGreaterThanOrEqual(0.084);
      expect(pitchOverFace).toBeLessThanOrEqual(0.089);
    } finally {
      if (previous) Object.defineProperty(globalThis, "document", previous);
      else Reflect.deleteProperty(globalThis, "document");
    }
  });

  test("the north vestibule keeps the walking lanes open and blocks flight through its glazing and roof", () => {
    for (const x of [106.3, 110, 113.7])
      for (const z of [-1.2, 0.01, 0.62, 0.94, 1.46, 1.95, 2.5])
        expect(allowed(x, z), x + " / " + z).toBeTrue();
    if (revisedGround) {
      // The transom descends with the landing. Check the same headroom.
      expect(allowed(hallX, northLobby.glazing, 0.682)).toBeTrue();
      expect(allowed(hallX, northLobby.glazing, 1.52)).toBeFalse();
      expect(allowed(hallX, northLobby.face, 7.1 - airBase)).toBeFalse();
      expect(cameraBlocked(hallX, 7.1, northLobby.face + 0.15)).toBeTrue();
    } else expect(allowed(hallX, northLobby.glazing, 1.52)).toBeTrue();
    expect(allowed(hallX, northLobby.glazing, 2)).toBeFalse();
    expect(cameraBlocked(hallX, 4.12, northLobby.glazing)).toBeTrue();
    expect(allowed(120.13, northLobby.face, 2)).toBeFalse();
    expect(allowed(120.13, northLobby.face, 5)).toBeFalse();
    expect(allowed(120.13, northLobby.face, northLobby.ridge - airBase + 0.12)).toBeTrue();
  });

  test("R12 reaches every frozen waypoint in both directions and leaves the S18 reading position available", () => {
    const b = new Builder(library, false);
    const byTablets = furnishShuren(b, tablets);
    const path = trails.find(({ id }) => id === "R12")!.path;
    for (const reverse of [false, true]) {
      const { start, dest } = trailTrip("R12", reverse)!;
      const state = initial(start);
      const reached = new Set([state.x + "," + state.z]);
      const guide = guided(state, dest, () => {})!;
      let reading = false;
      let finished = false;
      for (let frame = 0; frame < 3600; frame++) {
        finished = !guide.frame(1 / 60);
        reached.add(state.x + "," + state.z);
        if (!reading && state.x === 110 && state.z === 7.6) {
          reading = byTablets(state.x, state.z);
          expect(surface(state.x, state.z)).toBe(hallLevel);
        }
        if (finished) break;
      }
      expect(finished).toBeTrue();
      expect([state.x, state.z, state.rise]).toEqual([dest.x, dest.z, 0]);
      expect(path.every(([x, z]) => reached.has(x + "," + z))).toBeTrue();
      expect(reading).toBeTrue();
    }
  });

  test("a previously clear flight save can move clear of the new north wall at its original altitude", () => {
    const saved = {
      ...initial(),
      v: 1,
      layout: 6,
      landscape: arcadeRevision - 1,
      x: 120.13,
      z: northLobby.face,
      altitude: 2,
      flying: true,
      dusk: true,
      visited: ["gate"],
    };
    expect(allowed(saved.x, saved.z, saved.altitude)).toBeFalse();
    expect(readSave(JSON.stringify({ ...saved, landscape: arcadeRevision }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...saved, landscape: 9 }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...saved, landscape: landscapeRevision }))).toBeUndefined();
    expect(
      readSave(JSON.stringify({ ...saved, landscape: landscapeRevision + 1 })),
    ).toBeUndefined();
    const loaded = readSave(JSON.stringify(saved))!;
    expect(loaded).toBeDefined();
    expect(allowed(loaded.x, loaded.z, loaded.altitude)).toBeTrue();
    expect(Math.hypot(loaded.x - saved.x, loaded.z - saved.z)).toBeLessThan(1);
    expect(loaded).toMatchObject({
      altitude: saved.altitude,
      flying: true,
      dusk: true,
      visited: ["gate"],
    });
    expect(readSave(JSON.stringify({ ...saved, x: 103.37, z: -1.02 }))).toBeUndefined();
    const reader = { ...saved, x: 110, z: 7.6, altitude: 0, flying: false };
    expect(readSave(JSON.stringify(reader))).toMatchObject({
      x: reader.x,
      z: reader.z,
      altitude: 0,
    });
  });
}
