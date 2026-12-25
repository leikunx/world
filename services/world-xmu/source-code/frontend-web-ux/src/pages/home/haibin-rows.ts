import { eastTwentyFive, type Block } from "./east-plan";

// Compact roof register for the atlas and directory. Keep detailed district
// meshes and their survey JSON out of a cold map visit. The two independent
// footprint collections are checked in haibin-rows.test.ts. YW is the west
// edge of the Haiyun survey. D01–03 are the distinct row west of 51–55.
const rows: [string, ...Block][] = [
  ["b510838", 97.4, 25, 0.009, 56.2, 11.3], // 博士后公寓1 · P01
  ["b510839", 64.6, 51.8, 0.029, 15.7, 10.9], // 博士后公寓2 · P02
  ["b510843", 99.8, 50.8, 0.017, 32.8, 13], // 海滨15 · P03
  ["b510852", 150, 102.5, 0.03, 25, 10], // 海滨46 · W07
  ["b510851", 126.8, 103, 0.045, 14.4, 9.6], // 海滨47 · W06
  ["b510849", 156.2, 76.8, 0.032, 25, 10], // 海滨48 · W05
  ["b510848", 126, 79.9, 0.018, 25, 10.5], // 海滨49 · W04
  ["b510847", 143.5, 57.8, 0.021, 28.2, 10.3], // 海滨50 · P04
  ["b510828-a", 267.2, 210.2, 0.015, 28.1, 10.5], // 海滨51 · A · N10
  ["b510829", 236, 204.8, 0.051, 27.2, 9.4], // 海滨52 · N09
  ["b510830", 269, 182.1, 0.025, 23.3, 9], // 海滨53 · N05
  ["b510831", 237.8, 181, 0.013, 25, 10.4], // 海滨54 · N04
  ["b510832", 252, 156.3, 0.043, 37.6, 11.5], // 海滨55 · N01
  ["b504595", 304, 207.3, 0.014, 21.5, 11.6], // 海滨东区01 · 南 · N11
  ["b504606", 304, 180.4, 0.005, 21.8, 11.4], // 海滨东区02 · N06
  ["b504663", 314.5, 153.6, -0.02, 39.3, 11.7], // 海滨东区03 · N02
  ["b504665", 331, 207.5, 0.021, 20.9, 10.7], // 海滨东区04 · N12
  ["b510622", 331.4, 180.3, -0.002, 22.1, 11.5], // 海滨东区05 · N07
  ["b510632", 370.1, 213.2, 0.014, 21.1, 11.2], // 海滨东区07 · N13
  ["b510630", 367.6, 184.2, 0.03, 22.4, 11.7], // 海滨东区08 · N08
  ["b510628", 355.8, 156.8, -0.02, 21.3, 10.9], // 海滨东区09 · N03
  ["b510636", 407.7, 242.9, 0.017, 37.5, 11.8], // 海滨东区10 · A05
  ["b510638", 414.3, 216.4, 0.033, 36, 9.2], // 海滨东区11 · A01
  ["b510640", 453.7, 242.4, 0.02, 37.3, 11.8], // 海滨东区12 · A06
  ["b510642", 461.8, 217.6, -0.009, 36, 10.3], // 海滨东区13 · A02
  ["b510652", 514.8, 296, -0.005, 21.7, 11.9], // 海滨东区14 · A09
  ["b510649", 513.8, 270.3, 0.006, 21.8, 11.5], // 海滨东区15 · A08
  ["b510645", 502.8, 244, 0.01, 37.9, 11.7], // 海滨东区16 · A07
  ["b510647", 521.8, 217.8, 0.003, 53.7, 10.2], // 海滨东区17 · A03
  ["b510655", 568.5, 292.1, 0.011, 38.7, 11.4], // 海滨东区18 · E07
  ["b510657", 582.2, 264.8, 0.007, 39.5, 10.7], // 海滨东区19 · E06
  ["b510659", 582.5, 239.4, -0.014, 38.2, 11.4], // 海滨东区20 · E04
  ["b510661", 572.4, 215.6, 0.005, 16.6, 9], // 海滨东区21 · E02
  ["b510663", 618.2, 291.8, 0.003, 40.2, 11.6], // 海滨东区22 · E08
  ["b510665", 633.8, 240.8, -0.01, 38.3, 11.5], // 海滨东区23 · E05
  ["b510668", 623.7, 214.9, 0.002, 48.6, 9.1], // 海滨东区24 · E03
  ["b510670", ...eastTwentyFive], // 海滨东区25 · E01 and W01
  ["b510682", 662, 292, 0, 22, 12], // 海滨东区26 · YW05
  ["b510679", 690, 292, 0, 25, 12], // 海滨东区27 · YW06
  ["b510677", 685, 266, -0.005, 36.27, 10.23], // 海滨东区28 · YW04
  ["b510674", 691, 240, -0.01, 35, 12], // 海滨东区29 · YW03
  ["b510672", 684, 213, -0.012, 35, 11], // 海滨东区30 · YW02
  ["D01", 178.5, 192.5, 0.23, 47, 11.2], // 海滨新区1 · D01
  ["D02", 188.5, 164, 0.198, 44, 10.4], // 海滨新区2 · D02
  ["D03", 210, 130.7, 0.038, 47, 12.1], // 海滨新区3 · D03
];
const registry = new Map(rows.map(([key, ...block]) => [key, block]));
export const haibinRoofByKey: ReadonlyMap<string, Block> = registry;
export const haibinRowLots = [...registry.values()];

// Campus polygons overlap at 51 A/B (same source ID) and east 01 north/03.
// Keep both search keys and share the corresponding roof and porch.
export function haibinArrival(key: string) {
  const row = registry.get(key === "b510828-b" ? "b510828-a" : key === "b510625" ? "b504663" : key);
  if (!row) return;
  const [x, z, angle, , depth] = row;
  // The two return porches face each other across the narrow east alley.
  if (key === "b510682" || key === "b510679")
    return {
      x,
      z,
      walk: [675.25, key === "b510682" ? 289.5 : 294.5],
      look: [key === "b510682" ? 673 : 677.5, 292],
    };
  // W03/W04 face the sea. East 25 opens onto the uphill lane. The parking
  // spaces on the south side sit a full storey below the front doors.
  const south = key === "b510674" || key === "b510677";
  const setback = (depth / 2 + (key === "b510670" ? 5.1 : 3.8)) * (south ? 1 : -1);
  return { x, z, walk: [x + Math.sin(angle) * setback, z + Math.cos(angle) * setback] };
}

const dormNodes = [
  ["D01", 3196505593],
  ["D02", 3196505592],
  ["D03", 3196505591],
] as const;
export const haibinDorms = dormNodes.map(([key, node], i) => ({
  key,
  name: "海滨新区" + "一二三"[i],
  aliases: ["海滨新区" + (i + 1) + "号楼"],
  kind: "居住",
  ...haibinArrival(key)!,
  origin: { label: "OSM", url: "https://www.openstreetmap.org/node/" + node },
}));
