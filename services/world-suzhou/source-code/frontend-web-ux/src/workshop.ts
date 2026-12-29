import * as T from "three";
import type { Vec } from "./geography";
import type { Mount as FixtureMount } from "@libraries/city-runtime/fixtures";
import {
  createWorkshop,
  createSignRenderer,
  type Sign as Plaque,
} from "@libraries/city-runtime/workshop";
import { Batch } from "./mesh";
import { Wood } from "./finishes";

export type Piece = "pier" | "foot" | "silk" | "brass" | "chi" | "bracket" | "moon";
export type Mount = FixtureMount<Piece>;
export type Sign = Plaque & { lettersOnly?: boolean };
export type Fixtures = { mounts: Mount[]; signs: Sign[] };

export class Work extends createWorkshop<Piece>(Batch, T.Group) {
  declare readonly signs: Sign[];
  lantern(p: Vec, size = 1) {
    const [x, y, z] = p;
    this.surface = Wood;
    this.pole(x, y - 0.19 * size, z, 0.012 * size, 0.2 * size, 0x3e2315, 6);
    const bottom = y - 0.805 * size;
    this.part("silk", [x, bottom, z], 0, 0xdf321a, size);
    this.part("brass", [x, bottom, z], 0, 0xcf8b39, size);
    this.part("brass", [x, bottom + 0.6 * size, z], 0, 0xd19a49, size, true);
    this.pole(x, bottom - 0.27 * size, z, 0.03 * size, 0.21 * size, 0xbd3218, 8, 0.014 * size);
    this.pole(x, bottom - 0.125 * size, z, 0.038 * size, 0.046 * size, 0xffad34, 8);
  }
}

export const hangSigns = createSignRenderer<Sign>(
  {
    CanvasTexture: T.CanvasTexture,
    SRGBColorSpace: T.SRGBColorSpace,
    Mesh: T.Mesh,
    PlaneGeometry: T.PlaneGeometry,
  },
  {
    key: ({ label, dark, lettersOnly = false }) => label + dark + lettersOnly,
    style: ({ label, dark, lettersOnly }) => ({
      resolution: 640,
      background: lettersOnly ? undefined : dark ? "#221c18" : "#ede1c7",
      color: lettersOnly ? "#26262b" : dark ? "#ffd885" : "#352720",
      font:
        lettersOnly && /^[A-Z ]+$/.test(label) ? '"Helvetica Neue",Arial,sans-serif' : undefined,
    }),
    material: ({ lettersOnly = false }, map) =>
      new T.MeshLambertMaterial({ map, transparent: lettersOnly, depthWrite: !lettersOnly }),
  },
);
