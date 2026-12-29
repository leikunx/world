import { bearing, distance, type Point } from "./places";

export function createRadar(
  ctx: CanvasRenderingContext2D,
  arrow: HTMLElement,
  drawChart: (image: CanvasImageSource) => void,
) {
  let direction = "";

  function drawMap(
    p: Point,
    line: readonly Point[],
    goal: Point,
    zoom: number,
    chart?: CanvasImageSource,
  ) {
    ctx.fillStyle = "#93aa7c";
    ctx.fillRect(0, 0, 272, 272);
    ctx.save();
    ctx.translate(136, 136);
    ctx.scale(zoom, zoom);
    ctx.translate(-p.x, -p.z);
    if (chart) drawChart(chart);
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

  function updateBearing(p: Point & { yaw: number }, line: readonly Point[], goal: Point) {
    const pointing = "rotate(" + (bearing(p, line[0] ?? goal) - p.yaw).toFixed(3) + "rad)";
    if (direction !== pointing) {
      arrow.style.transform = direction = pointing;
    }
    let length = distance(p, line[0] ?? goal);
    for (let i = 1; i < line.length; i++) length += distance(line[i - 1]!, line[i]!);
    return length;
  }

  return { drawMap, updateBearing };
}
