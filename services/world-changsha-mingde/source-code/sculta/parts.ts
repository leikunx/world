// Shared by the individual plates and the north-aligned campus export.
// A material on a browser-only label provides the paint behind the lettering.
import * as T from "three";
import type { Builder } from "../frontend-web-ux/src/kit";
import { preparePaint } from "../frontend-web-ux/src/materials";
import type { Component } from "./assemblies";

export function solidParts(builder: Pick<Builder, "items">, frame: T.Matrix4, zone?: string) {
  const components: Component[] = [];
  for (const { mat, shape, matrices, colors } of builder.items.values()) {
    if (mat.name === "shadow") continue;
    let background: string | undefined;
    if (
      mat.name === "decal" &&
      (mat instanceof T.MeshLambertMaterial || mat instanceof T.MeshBasicMaterial) &&
      mat.map
    ) {
      preparePaint(mat);
      const image = mat.map.image as HTMLCanvasElement;
      const [r, g, b] = image.getContext("2d")!.getImageData(1, 1, 1, 1).data;
      background = new T.Color()
        .setRGB(r! / 255, g! / 255, b! / 255, T.SRGBColorSpace)
        .getHexString();
    }
    matrices.forEach((m, i) => {
      if (shape === "sprig") {
        // The last horizontal leaf card in each hedge is centred on the
        // plant. Replace the alpha-tested spray with a closed crown.
        const depth = new T.Vector3().setFromMatrixColumn(m, 2).normalize();
        if (depth.y < 0.999) return;
        const center = new T.Vector3().setFromMatrixPosition(m);
        const diameter = new T.Vector3().setFromMatrixScale(m).x;
        const height = Math.max(0.2, Math.min(diameter * 0.72, center.y * 1.26));
        center.y -= height * 0.18;
        components.push({
          zone,
          shape: "crown",
          finish: "leaves",
          color: "638039",
          matrix: frame
            .clone()
            .multiply(new T.Matrix4().makeScale(diameter, height, diameter).setPosition(center))
            .toArray(),
        });
        return;
      }
      components.push({
        zone,
        shape,
        finish: mat.name,
        color: background ?? colors[i]!.getHexString(),
        matrix: frame.clone().multiply(m).toArray(),
      });
    });
  }
  return components;
}
