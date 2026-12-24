// Kept behind an explicit action. The form uses the same grid as the
// walk. Looking at the campus profile never requests the city geometry.
import styles from "./relief.css?inline";
import { boundary, survey, inside, theta, type Footprint } from "../site";
import { groundHeight, heightDifference } from "../terrain";
import terrain from "../../../../data/survey/campus-levels.json";
import { catalog, type Landmark } from "./catalog";
import type { Pose } from "./camera";
import { el, icon } from "./shell";

export function showTerrain(
  selected: Landmark | undefined,
  district: boolean,
  pose: Pose,
  jump: (pose: Pose) => void,
  initialLayer?: "floors",
) {
  if (document.querySelector("dialog[open]")) return;
  const view = document.createElement("dialog");
  view.id = "relief";
  view.setAttribute("aria-labelledby", "relief-title");
  view.innerHTML = `
    <div class="row"><h2 id="relief-title">地形与楼高</h2><button id="relief-close" aria-label="关闭高程">${icon("close")}</button></div>
    <nav aria-label="数据图层"><button id="profile">校内高差</button><button id="campus-floors">楼栋层数</button><button id="field-profile">馆场台阶</button><button id="heights">周边楼高</button></nav>
    <div id="terrain-tools"><select id="from" aria-label="起点"></select><button id="swap" aria-label="交换起点和终点">⇄</button><select id="to" aria-label="终点"></select></div>
    <select id="school-building" aria-label="选择校内楼栋" hidden></select>
    <div class="survey"><canvas id="relief-map" width="840" height="564"></canvas><small>↑ 北</small></div>
    <output id="reading" aria-live="polite"></output>
    <button id="inspect" hidden>在沙盘定位</button>
    <p id="survey-notes"></p>`;
  // Keep these small, dialog-only styles in the same deferred module. A
  // failed stylesheet preload must not leave a retried dialog unstyled.
  const style = document.createElement("style");
  style.textContent = styles;
  view.prepend(style);
  el("atlas").append(view);
  el("relief-close").onclick = () => view.close();
  view.onclose = () => view.remove();
  const canvas = el<HTMLCanvasElement>("relief-map");
  const ctx = canvas.getContext("2d")!;
  const report = el("reading"),
    notes = el("survey-notes"),
    button = el("inspect");
  const from = el<HTMLSelectElement>("from"),
    to = el<HTMLSelectElement>("to");
  for (const l of catalog) {
    for (const control of [from, to]) control.add(new Option(l.place.name, l.place.id));
  }
  from.value = "gate";
  to.value =
    selected && selected.area !== "周边街区" && selected.place.id !== "gate"
      ? selected.place.id
      : "south";
  let selection = 0;
  const building = el<HTMLSelectElement>("school-building");
  function clear(city: boolean, field = false, floors = false) {
    building.hidden = !floors;
    el("campus-floors").setAttribute("aria-pressed", String(floors));
    selection++;
    el("field-profile").setAttribute("aria-pressed", String(field));
    (view.querySelector(".survey small") as HTMLElement).hidden = field || floors;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#e6eee7";
    ctx.fillRect(0, 0, 840, 564);
    ctx.translate(420, 282);
    ctx.rotate(theta);
    const k = city ? 0.236 : 1.35;
    ctx.scale(k, k);
    el("profile").setAttribute("aria-pressed", String(!city && !field && !floors));
    el("heights").setAttribute("aria-pressed", String(city));
    el("terrain-tools").hidden = city || field || floors;
    button.hidden = true;
    canvas.classList.toggle("city", city || floors);
    canvas.onclick = null;
  }
  function trace(p: Footprint) {
    ctx.beginPath();
    for (const [x, z] of p) ctx.lineTo(x, z);
  }
  function dot(x: number, z: number, color: string, r: number) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, z, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  let cityMode = false;
  const profile = () => {
    cityMode = false;
    clear(false);
    const a = catalog.find((l) => l.place.id === from.value)!.place;
    const b = catalog.find((l) => l.place.id === to.value)!.place;
    const { run, rise, grade } = heightDifference(a.x, a.z, b.x, b.z);
    const h1 = groundHeight(a.x, a.z),
      h2 = groundHeight(b.x, b.z);
    const message = (n: number) => (n > 0 ? "+" : "") + n.toFixed(1);
    report.innerHTML = `<strong>高差 ${message(rise)} 米　坡度 ${message(grade)}%</strong>
      <span>起点约 ${h1.toFixed(1)} 米 → 终点约 ${h2.toFixed(1)} 米 · 水平距离 ${Math.round(run)} 米</span>`;
    notes.innerHTML = `Ho 和 Hengl 的 <a href="${terrain.source}" target="_blank" rel="noreferrer">GEDTM30 v1.2</a> · ${terrain.points.length} 个空地样本 · <a href="${terrain.license}" target="_blank" rel="noreferrer">CC BY 4.0</a>。蓝低黄高。按约 30 米栅格拟合校内地势，计算两个漫游落点之间的平均坡度。误差可达数米，台阶和局部坡道需现场核实。`;
    trace(boundary);
    const gradient = ctx.createLinearGradient(-155, -78, 155, 78);
    gradient.addColorStop(0, "#64afbe");
    gradient.addColorStop(0.5, "#b3d5a7");
    gradient.addColorStop(1, "#f7cd79");
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = "#467875";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (const f of survey) {
      if (f.kind !== "building" && f.id !== "470178167") continue;
      trace(f.p);
      ctx.fillStyle = f.kind === "building" ? "#fff9" : "#89b9c0";
      ctx.fill();
    }
    for (const [x, z] of terrain.points) dot(x!, z!, "#183b46a3", 1.85);
    trace([
      [a.x, a.z],
      [b.x, b.z],
    ]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#99412d";
    ctx.stroke();
    for (const [i, place, h] of [
      [0, a, h1],
      [1, b, h2],
    ] as const) {
      dot(place.x, place.z, "#fff", 7.5);
      dot(place.x, place.z, i ? "#aa4230" : "#174458", 5.3);
      ctx.save();
      ctx.translate(place.x, place.z);
      ctx.rotate(-theta);
      ctx.font = "650 18px system-ui";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#ffffff";
      ctx.fillStyle = i ? "#943621" : "#133d52";
      ctx.lineWidth = 4;
      const text = (i ? "终 " : "起 ") + h.toFixed(1) + " m";
      const y = i ? 28 : -14;
      ctx.strokeText(text, 0, y);
      ctx.fillText(text, 0, y);
      ctx.restore();
    }
    canvas.setAttribute("aria-label", a.name + "至" + b.name + "地势示意");
  };
  const heights = async () => {
    cityMode = true;
    clear(true);
    report.textContent = "读取周边建筑…";
    notes.textContent = "";
    try {
      const { blocks, paint } = await import("../district/plan");
      if (!view.open || !cityMode) return;
      const visible = blocks.filter((b) => b.mapped);
      const colors = ["#85b5a7", "#308382", "#225171", "#ba5132"];
      const level = (h: number) => (h < 15 ? 0 : h < 30 ? 1 : h < 55 ? 2 : 3);
      let chosen = visible.find((b) => b.id === Number(selected?.osm)) ?? closest(pose.x, pose.z);
      function closest(x: number, z: number) {
        let min = Infinity,
          best = visible[0]!;
        for (const b of visible) {
          if (inside(x, z, b.ring)) return b;
          const d = (b.x - x) ** 2 + (b.z - z) ** 2;
          if (d < min) {
            best = b;
            min = d;
          }
        }
        return best;
      }
      const draw = () => {
        paint(ctx);
        for (const b of visible) {
          trace(b.ring);
          ctx.fillStyle = colors[level(b.h)]!;
          ctx.fill();
        }
        trace(boundary);
        ctx.fillStyle = "#ffefb7";
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#a56933";
        ctx.stroke();
        const { x, z, h, object, raster, source, record, id } = chosen;
        ctx.beginPath();
        ctx.arc(x, z, 54, 0, Math.PI * 2);
        ctx.lineWidth = 19;
        ctx.strokeStyle = "white";
        ctx.stroke();
        ctx.lineWidth = 11;
        ctx.strokeStyle = "#a8341c";
        ctx.stroke();
        const num = (n?: number) => (n ? n.toFixed(1) + " m" : "无匹配");
        report.innerHTML = `<strong>模型楼高约 ${h.toFixed(1)} 米 · ${source}</strong><span>3D-GloBFP ${num(object)}　CNBH ${num(raster)}</span><small>${record ? "图幅 2232 · 记录 " + record : "OSM " + id}</small>`;
      };
      draw();
      canvas.setAttribute("aria-label", "周边建筑高度分布，点击选择最近的建筑");
      canvas.onclick = (e) => {
        const rect = canvas.getBoundingClientRect();
        const pos = new DOMPoint(
          ((e.clientX - rect.left) * 840) / rect.width,
          ((e.clientY - rect.top) * 564) / rect.height,
        ).matrixTransform(ctx.getTransform().inverse());
        chosen = closest(pos.x, pos.y);
        draw();
      };
      button.hidden = false;
      button.onclick = () => {
        const { x, z, h, w, d } = chosen;
        view.close();
        jump({
          x,
          z,
          y: Math.min(26, h * 0.46),
          pitch: 0.85,
          yaw: 0.35,
          span: Math.max(80, 2 * Math.max(w, d, h)),
        });
      };
      notes.innerHTML = `<span class="ranges">${["＜15 m", "15–30", "30–55", "≥55"].map((l, i) => '<span style="--tint:' + colors[i] + '">' + l + "</span>").join("")}</span>
        轻点楼块查看 ${visible.length} 处建筑中的最近一处。Che 等 <a href="https://doi.org/10.5281/zenodo.15487037" target="_blank" rel="noreferrer">3D-GloBFP</a> 与 Wu 的 <a href="https://doi.org/10.5281/zenodo.7923866" target="_blank" rel="noreferrer">CNBH</a>（2020），裁剪、简化和校正，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>。估算值可能与现状有差异。底图 © OpenStreetMap 贡献者。`;
    } catch {
      if (view.open && cityMode) report.textContent = "楼高未能载入，请再点一次「周边楼高」。";
    }
  };
  const floors = async () => {
    cityMode = false;
    clear(false, false, true);
    const token = selection;
    notes.textContent = "";
    report.textContent = "正在读取楼层资料…";
    try {
      const { inspectBuilding } = await import("./building-section");
      if (view.open && token === selection)
        inspectBuilding(canvas, report, notes, building, selected);
    } catch {
      if (token === selection) report.textContent = "楼层资料载入失败，请再点一次「楼栋层数」。";
    }
  };
  el("field-profile").onclick = async () => {
    cityMode = false;
    clear(false, true);
    const token = selection;
    notes.textContent = "";
    report.textContent = "正在读取台阶资料…";
    try {
      const { section } = await import("./field-section");
      if (view.open && token === selection) section(canvas, report, notes);
    } catch {
      if (token === selection) report.textContent = "资料载入失败，请重新选择馆场台阶。";
    }
  };
  el("profile").onclick = profile;
  el("campus-floors").onclick = floors;
  el("heights").onclick = heights;
  el("swap").onclick = () => {
    [from.value, to.value] = [to.value, from.value];
    profile();
  };
  from.onchange = to.onchange = profile;
  view.showModal();
  if (initialLayer === "floors") void floors();
  else if (district) void heights();
  else profile();
}
