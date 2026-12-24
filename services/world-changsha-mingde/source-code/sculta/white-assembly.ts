// The white kit retains survey coordinates. Convert the uncentred meshes to
// the centred unit prototypes used by the standalone Sculta assembly format.
import { NodeIO } from "@gltf-transform/core";
import { Box3, Matrix4, Vector3 } from "three";
import { placeWhite } from "../frontend-web-ux/src/white-layout";
import { target } from "./compile";
import { assembly, type Component } from "./assemblies";

export async function whiteAssembly() {
  const doc = await new NodeIO().read(target("mingde"));
  const bounds: Record<string, Box3> = {};
  for (const node of doc.getRoot().listNodes()) {
    const pos = node.getMesh()?.listPrimitives()[0]?.getAttribute("POSITION");
    if (!pos) throw Error("Missing white model part: " + node.getName());
    bounds[node.getName()] = new Box3(
      new Vector3().fromArray(pos.getMin([])),
      new Vector3().fromArray(pos.getMax([])),
    );
  }
  const components: Component[] = [];
  placeWhite(bounds, (shape, tint, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, angle = 0) => {
    const bb = bounds[shape]!;
    const size = bb.getSize(new Vector3());
    const center = bb.getCenter(new Vector3());
    const transform = new Matrix4()
      .makeRotationY(angle)
      .scale(new Vector3(w, h, d))
      .setPosition(x, y, z);
    transform.multiply(new Matrix4().makeTranslation(center).scale(size));
    components.push({
      shape,
      color: tint.toString(16).padStart(6, "0"),
      finish: "plaster",
      matrix: transform.toArray(),
    });
  });
  return { ...(await assembly("campus", components)), count: components.length };
}
