import * as T from "three";
import type { Mount as FixtureMount } from "@libraries/city-runtime/fixtures";
import {
  createWorkshop,
  createSignRenderer,
  type Sign as Plaque,
} from "@libraries/city-runtime/workshop";
import { Batch } from "./mesh";

export type Piece =
  | "shaft"
  | "bud"
  | "plinth"
  | "gong"
  | "ang"
  | "tail"
  | "coin"
  | "bell"
  | "finial";
export type Mount = FixtureMount<Piece>;
export type Sign = Plaque;
export type Fixtures = { mounts: Mount[]; signs: Sign[] };

export class Work extends createWorkshop<Piece>(Batch, T.Group) {}

export const hangSigns = createSignRenderer<Sign>(
  {
    CanvasTexture: T.CanvasTexture,
    SRGBColorSpace: T.SRGBColorSpace,
    Mesh: T.Mesh,
    PlaneGeometry: T.PlaneGeometry,
  },
  {
    key: ({ label, dark, height, width }) => label + dark + (height > width ? "v" : "h"),
    style({ label, dark }) {
      const stone = label === "太平老街" && !dark;
      return {
        resolution: label === "阁江甫杜" ? 768 : 320,
        background: stone ? "#bab2a1" : dark ? "#251e21" : "#ede1c7",
        color: stone ? "#a4630c" : dark ? "#ffe1a2" : "#352720",
      };
    },
    material: (_, map) => new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x645746 }),
  },
);
