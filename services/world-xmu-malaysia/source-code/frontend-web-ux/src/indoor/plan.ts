// Visual key to the library. Rectangles express adjacency and ordering, not
// walkable footprints. Coordinates are in a 300 x 300 illustration.
import type { Stop } from "./directory";

type Zone = [string, number, number, number, number, string?];
const plans: Record<string, Zone[]> = {
  "1": [
    ["D", 12, 27, 61, 34, "自助"],
    ["梯", 12, 66, 61, 50],
    ["F", 12, 121, 61, 52, "影院"],
    ["G", 12, 229, 61, 59],
    ["B", 207, 27, 27, 34],
    ["A", 238, 27, 50, 34, "IT"],
    ["C", 207, 65, 27, 31],
    ["K", 228, 121, 60, 48, "培训"],
    ["J", 237, 173, 51, 34],
    ["I", 237, 232, 51, 56, "创客"],
    ["H", 87, 224, 134, 64, "上网区"],
    ["E", 78, 113, 18, 65],
  ],
  "2": [
    ["H", 6, 36, 18, 230],
    ["H", 276, 36, 18, 230],
    ["A", 47, 22, 79, 16],
    ["A", 174, 22, 79, 16],
    ["K", 48, 41, 78, 13],
    ["K", 174, 41, 78, 13],
    ["L", 26, 57, 18, 29],
    ["L", 256, 57, 18, 29],
    ["L", 26, 210, 18, 31],
    ["L", 256, 210, 18, 31],
    ["B", 68, 57, 62, 29],
    ["B", 170, 57, 62, 29],
    ["C", 90, 96, 30, 26],
    ["D", 180, 96, 30, 26],
    ["E", 89, 169, 21, 36],
    ["E", 190, 169, 21, 36],
    ["F", 170, 210, 62, 31],
    ["I", 213, 168, 40, 27],
    ["J", 213, 129, 40, 17],
    ["N", 47, 106, 39, 23],
    ["O", 26, 39, 18, 15],
    ["O", 256, 39, 18, 15],
    ["O", 26, 244, 18, 15],
    ["O", 256, 244, 18, 15],
    ["M", 47, 244, 80, 15],
    ["M", 173, 244, 80, 15],
    ["梯", 26, 108, 18, 25],
    ["梯", 256, 108, 18, 25],
    ["梯", 26, 162, 18, 25],
    ["梯", 256, 162, 18, 25],
    ["A", 47, 262, 44, 16],
    ["G", 95, 262, 32, 16],
    ["G", 173, 262, 80, 16],
  ],
  "3": [
    ["西", 31, 79, 16, 139],
    ["B", 254, 79, 16, 139],
    ["C", 50, 126, 34, 46],
    ["D", 91, 221, 68, 40],
    ["E", 196, 123, 55, 46, "医学"],
    ["G", 208, 172, 43, 29],
    ["F", 174, 36, 38, 44],
    ["A", 215, 36, 40, 22],
    ["梯", 8, 104, 20, 72],
    ["梯", 273, 104, 20, 72],
  ],
};
export function sketch(stop: Stop) {
  const boxes = stop.building === "A3" && plans[stop.floor];
  if (!boxes || !stop.mark) return "";
  const zones = boxes
    .map(([mark, x, y, w, h, text]) => {
      const selected = mark === stop.mark;
      const label = text ? mark + " " + text : mark;
      return `<g class="${selected ? "chosen" : ""}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>
  <text x="${x + w / 2}" y="${y + h / 2 + 3.5}" >${label}</text></g>`;
    })
    .join("");
  const centre = stop.floor === "3" ? "中庭" : "圆梯";
  return `<svg viewBox="0 0 300 300" role="img" aria-label="图书馆${stop.floor}层示意，橙色标出${stop.name}">
 <rect x="1" y="1" width="298" height="298" fill="#fbfaf3" stroke="#8da8a6" rx="7"/>
 <circle cx="150" cy="150" r="32" stroke="#71908a" fill="none"/><circle cx="150" cy="150" r="25" stroke="#71908a" stroke-dasharray="2 2" fill="none"/>
 <text x="150" y="154">${centre}</text>${stop.floor === "1" ? '<text x="150" y="23">入口 ↓</text>' : ""}${zones}</svg>`;
}
