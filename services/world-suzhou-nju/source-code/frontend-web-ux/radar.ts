import { byId, write } from "./ui";
import { distance, bearing, formatDistance, type Point, type Pose } from "./places";
import { radarImage } from "./resources";
export function radar() {
  const canvas = byId<HTMLCanvasElement>("radar"),
    ctx = canvas.getContext("2d")!;

  const guide = byId("bearing");
  const arrow = guide.querySelector("i")!;
  const label = guide.querySelector("span")!;
  const needle = byId<SVGSVGElement>("heading");
  let heading = NaN;
  let previous = "",
    direction = "";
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
      ctx.fillStyle = "#93aa7c";
      ctx.fillRect(0, 0, 272, 272);
      ctx.save();
      ctx.translate(136, 136);
      ctx.scale(zoom, zoom);
      ctx.translate(-p.x, -p.z);
      if (chart) ctx.drawImage(chart, -768, -672, 1536, 1344);
      if (line.length) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.z);
        for (const pt of line) ctx.lineTo(pt.x, pt.z);
        ctx.lineCap = ctx.lineJoin = "round";
        ctx.lineWidth = 10 / zoom;
        ctx.strokeStyle = "#70431e";
        ctx.stroke();
        ctx.lineWidth = 6 / zoom;
        ctx.strokeStyle = "#ffdb64";
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(goal.x, goal.z, 8 / zoom, 0, Math.PI * 2);
      ctx.fillStyle = "#ffc143";
      ctx.fill();
      ctx.lineWidth = 3 / zoom;
      ctx.strokeStyle = "#663c23";
      ctx.stroke();
      ctx.restore();
    }
    // A turn at a fixed position changes only the arrow. Keep the north-up
    // map, route and destination on the canvas until their own inputs change.
    const angle = Math.round(p.yaw * 100);
    if (angle !== heading) {
      heading = angle;
      needle.style.transform = "rotate(" + p.yaw + "rad)";
    }
    const pointing = "rotate(" + (bearing(p, line[0] ?? goal) - p.yaw).toFixed(3) + "rad)";
    if (direction !== pointing) {
      arrow.style.transform = direction = pointing;
    }
    let length = distance(p, line[0] ?? goal);
    for (let i = 1; i < line.length; i++) length += distance(line[i - 1], line[i]);
    write(label, (assisted ? "跟随 · " : "") + name.split("（")[0] + "　" + formatDistance(length));
  };
}
