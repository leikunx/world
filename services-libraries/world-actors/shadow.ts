import type * as T from "three";
export function shadowFactory(
  T: Pick<
    typeof import("three"),
    "CanvasTexture" | "Group" | "Mesh" | "MeshBasicMaterial" | "PlaneGeometry"
  >,
) {
  function contact(root: T.Group, width: number, length: number) {
    const map = document.createElement("canvas");
    map.width = map.height = 96;
    const ctx = map.getContext("2d")!;
    const g = ctx.createRadialGradient(48, 48, 3, 48, 48, 48);
    g.addColorStop(0, "#131526db");
    g.addColorStop(0.52, "#14112883");
    g.addColorStop(1, "#10162b00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, length),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(map),
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.047;
    root.add(mesh);
  }

  return { contact };
}
