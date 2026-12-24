import * as T from "three";
import { landCover } from "./land-cover";
import { musicStage } from "./music-stage";
import { stadium } from "./stadium";
import { library } from "./library";
import { entrance } from "./entrance";
import { courts } from "./courts";
import { linJican } from "./lin-jican";
import { eastBank, lakeside } from "./lakeside";
import { gradeCampus } from "./terrain";
import { extendCampus } from "./extension";

// The browser and route tests use the same meshes, including the walkable
// stage apron and bridge approaches. Headless checks omit DOM textures.
export async function assemble(model: T.Group, review?: { windows: string }) {
  linJican(model);
  eastBank(model);
  const displayContours = gradeCampus(model);
  stadium(model);
  courts(model);
  lakeside(model);
  const stage = musicStage(model);
  extendCampus(model, review ? () => new T.MeshStandardMaterial() : undefined);
  const joinery = new T.Scene(),
    trees = new T.Scene(),
    fixtures = new T.Scene();
  // Keep the geometry and camera in one WebGL context across transitions.
  const windows = await library(model, joinery, review?.windows ?? null);
  const monument = entrance(fixtures, model, review ? null : undefined);
  landCover(model);
  // The source tree proxies are replaced in the colored scene. Hide them
  // before the first whitebox too, so toggling modes is reversible.
  model.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh) || Array.isArray(mesh.material)) return;
    if (
      ["679751", "407b63", "91b55b", "347361"].includes(mesh.material.name) ||
      (/^(Roads|XA05_East_roads|XA16_Nancuntian)/.test(mesh.name) &&
        mesh.material.name === "73583e")
    ) {
      mesh.visible = false;
      mesh.userData.visualProxy = true;
    }
  });
  return { stage, displayContours, joinery, trees, fixtures, windows, monument };
}
