import { laterBend } from "./edition";
import { bedBoundary, bedDepth, bedFrame, bedWidth } from "./forecourt-plan";
import { survey, pond, boundary, type Footprint, type Point } from "./site";
import { trees, beds } from "./plantings";
export function drawPlan(ctx: CanvasRenderingContext2D, scale: number) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(200, 200);
  function path(points: Footprint) {
    ctx.beginPath();
    for (const [x, z] of points) ctx.lineTo(x, z);
  }
  function polygon(p: Footprint, tint: string) {
    path(p);
    ctx.closePath();
    ctx.fillStyle = tint;
    ctx.fill();
  }
  function stroke(p: Footprint, tint: string, size: number) {
    path(p);
    ctx.strokeStyle = tint;
    ctx.lineWidth = size;
    ctx.stroke();
  }
  ctx.fillStyle = "#e8e4d8";
  ctx.fillRect(-200, -200, 400, 400);
  ctx.lineJoin = ctx.lineCap = "round";
  stroke(
    [
      [178, -200],
      [178, 200],
    ],
    "#d0cabc",
    21,
  );
  polygon(boundary, "#c3d0ad");
  stroke(boundary, "#78876a", 0.9);
  for (const way of survey) {
    if (way.kind === "multi" || way.kind === "soccer" || way.kind === "basketball") {
      polygon(way.p, way.kind === "multi" ? "#c88a75" : "#83a685");
      stroke(way.p, "#fff9e0", 1.19);
    }
  }
  polygon(pond, "#609b9e");
  ctx.fillStyle = "#faf4e5";
  ctx.fillRect(76, -66, 75, 64);
  const bedOutline = laterBend ? bedBoundary() : undefined;
  for (const { x, z, direction } of beds) {
    if (!bedOutline) {
      ctx.fillStyle = "#90ab73";
      ctx.fillRect(x - 9, z - 5, 18, 10);
      continue;
    }
    const { east } = bedFrame(x, direction);
    polygon(
      bedOutline.map(([u, v]) => [
        x + east * (u - 0.5) * bedWidth,
        z - direction * (v - 0.5) * bedDepth,
      ]),
      "#90ab73",
    );
  }
  for (const way of survey) {
    if (["residential", "footway", "service", "steps"].includes(way.kind)) {
      stroke(way.p, "#f7f1e3", way.kind === "residential" ? 5.8 : 2.61);
    }
  }
  for (const way of survey) {
    if (way.kind === "building" || way.kind === "gate" || way.name === "楚辞亭") {
      if (way.kind === "gate") {
        stroke(way.p, "#814a36", 5);
        continue;
      }
      const shadow = way.p.map(([x, z]) => [x - 2, z + 2] as Point);
      polygon(shadow, "#a78f76");
      polygon(way.p, way.name === "乐诚堂" ? "#b76a4b" : "#e3ab87");
      stroke(way.p, "#8b583e", 0.63);
    }
  }
  for (const t of trees) {
    ctx.beginPath();
    ctx.fillStyle = t.tone > 0.84 ? "#9eac60" : "#789563";
    ctx.arc(t.x, t.z, t.r * 0.83, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
