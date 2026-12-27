import { Color, MeshPhongMaterial, type Mesh } from "three";

const doorColors = [
  [0x223045, 0x44576a],
  [0x253443, 0x344653],
] as const;
const drumColors = [
  [0x435778, 0x4c627d],
  [0x51698a, 0x5b7490],
  [0x4a6287, 0x546d8a],
  [0x3c5472, 0x475e77],
  [0x586d8b, 0x637891],
] as const;
const plinthColors = [
  [0xafb6be, 0x88969e],
  [0xabb4bc, 0x83929a],
  [0xbcc0c4, 0x929da3],
  [0xc6c6c2, 0xa0a6a5],
] as const;

function recolor(mesh: Mesh, palette: readonly (readonly [number, number])[]) {
  const colors = mesh.geometry.getAttribute("color");
  const replacements = palette.map(
    ([source, target]) => [new Color(source), new Color(target)] as const,
  );
  // The source GLB stores its linear vertex colors in normalized 16-bit
  // integers. Match each finish within the rounding error of that encoding.
  const tolerance = 1 / 65535;
  for (let i = 0; i < colors.count; i++) {
    const r = colors.getX(i),
      g = colors.getY(i),
      b = colors.getZ(i);
    for (const [source, target] of replacements) {
      if (
        Math.abs(r - source.r) <= tolerance &&
        Math.abs(g - source.g) <= tolerance &&
        Math.abs(b - source.b) <= tolerance
      ) {
        colors.setXYZ(i, target.r, target.g, target.b);
        break;
      }
    }
  }
  colors.needsUpdate = true;
}

export function ziqinEntranceFinish(mesh: Mesh, key: string) {
  switch (key) {
    case "Entry":
      recolor(mesh, doorColors);
      // A small contribution from the open forecourt lifts the closed door
      // panes under the overhang while retaining shade on the jambs.
      return new MeshPhongMaterial({
        vertexColors: true,
        shininess: 30,
        specular: 0x566775,
        emissive: 0x161d25,
        emissiveIntensity: 0.62,
      });
    case "Glass drum":
      recolor(mesh, drumColors);
      return new MeshPhongMaterial({
        vertexColors: true,
        shininess: 36,
        specular: 0x667584,
      });
    case "Red ceramic":
      // This section also carries 084's gray stone plinth. Its four
      // original shades identify the facing and coping independently of brick.
      recolor(mesh, plinthColors);
      break;
    case "Plaza dedication":
      return new MeshPhongMaterial({
        vertexColors: true,
        shininess: 26,
        specular: 0x826a44,
        emissive: 0x302012,
        emissiveIntensity: 0.32,
      });
    case "Ziqin lettering":
      return new MeshPhongMaterial({
        vertexColors: true,
        shininess: 24,
        specular: 0x71716b,
      });
  }
}
