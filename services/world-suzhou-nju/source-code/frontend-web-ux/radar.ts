import { createRadar } from "@libraries/campus-ui/radar";
import { byId, write } from "./ui";
import { formatDistance, type Point, type Pose } from "./places";
import { radarImage } from "./resources";
export function radar() {
  const canvas = byId<HTMLCanvasElement>("radar"),
    ctx = canvas.getContext("2d")!;

  const guide = byId("bearing");
  const arrow = guide.querySelector("i")!;
  const label = guide.querySelector("span")!;
  const needle = byId<SVGSVGElement>("heading");
  let heading = NaN;
  const { drawMap, updateBearing } = createRadar(ctx, arrow, (image) =>
    ctx.drawImage(image, -768, -672, 1536, 1344),
  );
  let previous = "";
  return (p: Pose, line: Point[], goal: Point, name: string, assisted: boolean) => {
    const zoom = p.mode === "fly" ? 0.415 : p.mode === "car" ? 0.92 : 1.53;
    const chart = radarImage();
    const id = [
      Boolean(chart),
      Math.round(p.x * zoom),
      Math.round(p.z * zoom),
      zoom,
      goal.x,
      goal.z,
      line.length,
    ].join(",");
    if (id !== previous) {
      previous = id;
      drawMap(p, line, goal, zoom, chart);
    }
    // A turn at a fixed position changes only the arrow. Keep the north-up
    // map, route and destination on the canvas until their own inputs change.
    const angle = Math.round(p.yaw * 100);
    if (angle !== heading) {
      heading = angle;
      needle.style.transform = "rotate(" + p.yaw + "rad)";
    }
    const length = updateBearing(p, line, goal);
    write(label, (assisted ? "跟随 · " : "") + name.split("（")[0] + "　" + formatDistance(length));
  };
}
