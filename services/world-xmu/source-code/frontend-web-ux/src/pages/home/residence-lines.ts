import { apronPoint } from "./lingyun-apron";
import { apartmentGate } from "./east-plan";
import { furongHouses, gardenRail } from "./furong-plan";
import type { Outline } from "./geography";

// East X, south Z, in scene metres. Each run stops at a return, an opening
// or a change in construction. Never close these lines as building polygons.
// Evidence, registration limits and original imagery dates in not-code/residence-walls.md.
export type EdgeKind =
  | "iron"
  | "hoop"
  | "gate"
  | "pierced"
  | "brick"
  | "rock"
  | "stoneRail"
  | "ledge"
  | "rail"
  | "bank"
  | "lime"
  | "garden";
export type ResidenceEdge = [name: string, kind: EdgeKind, points: Outline];

// The stonework continues west beyond the bend. Only the eastern part
// follows the estimated campus limit. Share their corner, never a span.
export const streetBank = "北二路石坡";
export const bankTurn: [number, number] = [1027, -299.3];

// The short flight on Furong East Road rises southwards to the shared court.
// Reuse the same jambs and tread schedule in the game and the orbit viewer.
const west: [number, number] = [-282.1, -89.91];
const east: [number, number] = [-277.58, -90.68];
export const furongGate = {
  x: (west[0] + east[0]) / 2,
  z: (west[1] + east[1]) / 2,
  yaw: Math.atan2(east[1] - west[1], west[0] - east[0]),
  width: 5.1,
  lip: 0.42,
  count: 5,
  run: 0.392,
  rise: 0.163,
};

// The flight beside East 25 rises north from the parking lane. The model
// starts at the back of the upper landing and looks down toward the cars.
export const eastTerrace = {
  x: 621,
  z: 188,
  width: 2.68,
  landing: 5.15,
  run: 0.403,
  count: 10,
  rise: 0.16,
};

// The gaps between the two vine-covered retaining walls frame a second
// northbound flight. Scale the rise to the local terrain at both ends.
export const eastAlley = {
  x: 341.91,
  z: 155.25,
  // Minimum opening between the collision faces with room for the
  // angled returns. The ends of the stone treads bed into the walls.
  width: 3.28,
  landing: 8.13,
  run: 0.355,
  count: 14,
  rise: 0.115,
};
export const terraceFlights = [eastTerrace, eastAlley];

// Hinges on the street side, leaves folded into the shared court.
export const dananHinges: [[number, number], [number, number]] = [
  [-649.86, -577.21],
  [-646.89, -575.92],
];

// Local +u follows the lane opposite Duxing. Local +v follows the
// street toward Danan Road. Share this frame with the courtyard paving.
export const fengting = { x: -574.605, z: -540.47, yaw: Math.atan2(-2.12, 4.97) };
export function fengtingPoint(u: number, v: number): [number, number] {
  const { x, z, yaw } = fengting;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return [x + u * c + v * s, z - u * s + v * c];
}
const ft = fengtingPoint;

export const residenceLines: ResidenceEdge[] = [
  // The west rail ends at the gable. There is a separate, short length
  // beyond No. 4. Keep the side opening by the western arch in the walk.
  ["丰庭西院", "iron", [ft(-35.61, 40.82), ft(-37.16, 40.79), ft(-37.04, 33.04)]],
  [
    "丰庭北院",
    "iron",
    [ft(-36.91, 25.51), ft(-36.5, -0.02), ft(-34.55, -1.83), ft(-12.92, -1.75), ft(-8.53, -0.85)],
  ],
  ["丰庭北院", "gate", [ft(-8.53, -0.85), ft(-2.87, -0.85)]],
  ["丰庭北院", "iron", [ft(-2.87, -0.85), ft(7.19, -0.87), ft(15.63, -0.81)]],
  ["丰庭东院", "gate", [ft(42.96, 32.57), ft(42.79, 37.85)]],
  ["丰庭东院", "iron", [ft(42.79, 37.85), ft(42.74, 39.48), ft(40.66, 41.21)]],
  ["丰庭东院南段", "iron", [ft(42.38, 65.62), ft(42.24, 69.12), ft(40.27, 70.23)]],
  [
    "丰庭西院",
    "iron",
    [ft(-36.51, 69.08), ft(-37.56, 68.56), ft(-37.35, 55.65), ft(-35.51, 55.27)],
  ],
  ["丰庭三号西栏", "iron", [ft(15.58, 79.08), ft(24.96, 79.16)]],
  // Red piers by the Guoguang arcades. Openwork by the pale houses opposite.
  [
    "国光路北",
    "brick",
    [
      [-688.44, -605.58],
      [-685.35, -604.21],
    ],
  ],
  [
    "国光路北",
    "brick",
    [
      [-625.39, -577.66],
      [-620.35, -575.43],
      [-617.65, -581.63],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-662.74, -664.61],
      [-657.86, -662.44],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-597.51, -635.72],
      [-594.17, -634.24],
      [-593.6, -635.55],
    ],
  ],
  // Stone base and diamond lattice along Lane One, turning into the
  // lane on the east. The two inner piers frame the shared court.
  [
    "大南路南",
    "pierced",
    [
      [-692.31, -593.01],
      [-682.77, -590.92],
      [-671.1, -586.5],
    ],
  ],
  ["大南路南", "pierced", [[-671.1, -586.5], dananHinges[0]]],
  ["大南路南", "pierced", [dananHinges[1], [-628.72, -567.8]]],
  [
    "大南路南",
    "pierced",
    [
      [-628.72, -567.8],
      [-622.49, -564.04],
      [-618.8, -561.26],
      [-620.41, -557.27],
    ],
  ],
  // The lower wall turns beside the road. The higher cutting follows
  // the north side of the road towards the Lingfeng terraces.
  [
    "凌峰南坡",
    "rock",
    [
      [-542.8, -697.43],
      [-524.3, -689.1],
      [-500.6, -678.5],
      [-488, -672.8],
      [-469, -659.7],
      [-447, -644.6],
      [-433.1, -633.4],
    ],
  ],
  [
    "凌峰西坡",
    "stoneRail",
    [
      [-558.9, -669],
      [-554, -682.7],
    ],
  ],
  // Short retaining returns above the bend.
  [
    "敬贤",
    "ledge",
    [
      [-502.18, -568.52],
      [-509.35, -553.1],
      [-488, -550.5],
    ],
  ],
  [
    "敬贤",
    "ledge",
    [
      [-511.04, -549.47],
      [-517.7, -535.15],
    ],
  ],
  // The cut behind Qinye follows the bank, clear of the dining forecourt.
  [
    "勤业路",
    "ledge",
    [
      [-448, -455],
      [-435, -465],
      [-407, -464],
      [-381, -466],
    ],
  ],
  [
    "勤业路",
    "bank",
    [
      [-446, -445],
      [-428, -436],
      [-420, -435],
      [-386, -433],
    ],
  ],
  // Low parapet on the downhill side of the street, split at the cross path.
  [
    "南光台地",
    "rail",
    [
      [-484, -17],
      [-440, -23],
    ],
  ],
  [
    "南光台地",
    "rail",
    [
      [-420, -26.15],
      [-407, -27.9],
      [-383, -31.5],
    ],
  ],
  // Shijing and Furong share a terraced hillside. The road cuts and the inner yard are separate structures.
  [
    "石井路堑",
    "bank",
    [
      [-375.1, -51.8],
      [-350.65, -30.12],
    ],
  ],
  [
    "石井路堑",
    "bank",
    [
      [-340.3, -22.34],
      [-327.87, -13.56],
      [-307.17, 1.78],
      [-295.61, 15.28],
    ],
  ],
  [
    "南光路堑",
    "bank",
    [
      [-369.9, -31.53],
      [-355.05, -18.29],
      [-335.09, -3.56],
      [-315.23, 10.42],
    ],
  ],
  [
    "芙蓉七舍",
    "iron",
    [
      // The porch steps extend 2.65 m beyond the south façade.
      [-337.1, -20.42],
      [-319.2, -23.67],
      [-315, -26.1],
      [-312, -26.7],
    ],
  ],
  [
    "石井北院",
    "iron",
    [
      [-321, -55],
      [-284, -62],
      [-251, -68],
      [-224, -73],
      [-210, -75.2],
    ],
  ],
  [
    "石井北院",
    "iron",
    [
      [-202.25, -76.4],
      [-185, -79.7],
      [-174, -81.6],
      [-153, -84.5],
    ],
  ],
  [
    "石井西院",
    "iron",
    [
      [-311.4, -5.1],
      [-312, -26.7],
      [-308, -31],
      [-307, -35],
    ],
  ],
  [
    "石井南院",
    "iron",
    [
      [-292.5, 16.7],
      [-273, 13.3],
      [-255, 10.55],
      [-243, 8.7],
      [-241, 10.5],
      [-238, 28.6],
    ],
  ],
  [
    // 6 is on a separate terrace south of the long 4–5 roof. Turn
    // around that terrace, leaving the stepped alley in the courtyard.
    "石井东院",
    "iron",
    [
      [-116.6, 36.5],
      [-121.5, 16.3],
      [-126.4, -36],
      // Bow out along the upper landing by 石井 7.
      [-128.35, -60],
      [-130.24, -72.5],
      [-133.15, -86],
      [-153, -84.5],
    ],
  ],
  [
    "石井南院",
    "iron",
    [
      [-238, 28.6],
      [-226, 30],
      [-195, 26],
      [-181, 25.6],
      [-178.6, 46.1],
      [-153, 42.3],
      [-142, 40.5],
    ],
  ],
  [
    "石井南院",
    "iron",
    [
      [-135, 39.4],
      [-116.6, 36.5],
    ],
  ],
  // Two faces along the lane west of the three New Area dormitories. The apartment side
  // has a higher bank and the opposite face carries a lighter fence.
  [
    "海滨西坡",
    "rock",
    [
      [135, 201],
      [142.5, 183.5],
      [151, 163.7],
      [153.5, 158],
    ],
  ],
  [
    "海滨西坡",
    "bank",
    [
      [127, 190],
      [133, 176.3],
      [141.7, 155.9],
    ],
  ],
  [
    "海滨北坡",
    "rock",
    [
      [174.3, 145.1],
      [186, 142.9],
      [207, 139.5],
      [216.6, 137.9],
    ],
  ],
  [
    "海滨北坡",
    "rock",
    [
      [225, 137.5],
      [264, 136.9],
    ],
  ],
  // Looking uphill from the canteen, the white dormitories and dark iron
  // railings are on the left. The pink gables across the road stand on
  // a higher cut. Keep the two fronts separate at the side lane.
  [
    "海滨新区东栏",
    "iron",
    [
      [215.65, 150.3],
      [214.3, 157.8],
      [213.1, 161.5],
    ],
  ],
  [
    "海滨新区东栏",
    "iron",
    [
      [211.72, 166.55],
      [208.6, 177.7],
      [205.8, 186.6],
    ],
  ],
  [
    "海滨东区八号南坡",
    "rock",
    [
      [355.1, 180.1],
      [355.24, 189.46],
      [356.3, 191.9],
      [358.5, 193.05],
      [373.4, 192.95],
      [382.6, 192.95],
    ],
  ],
  // The bank opposite the dining room ends before the uphill turn.
  [
    "海滨路",
    "rock",
    [
      [150, 206.3],
      [182, 210.3],
      [194.6, 212.4],
    ],
  ],
  // The north rail in front of the court lies between the shopfront
  // on no. 6 and the ivy-clad gable of no. 11. Nos. 8 and 9 are one row back.
  ["芙蓉东路院前", "iron", [[-300.9, -86.76], west]],
  [
    "芙蓉十一舍",
    "iron",
    [
      [-269.4, -92.84],
      [-254, -96.6],
      [-242, -99],
      [-220.35, -104.15],
    ],
  ],
  // Two banks along the Baicheng bend. Side streets and the footpath
  // beside the west retaining wall interrupt the railings.
  [
    "白城坡西",
    "bank",
    [
      [-308.4, 23],
      [-306, 41.6],
      [-304.5, 55.4],
    ],
  ],
  [
    "白城坡东",
    "bank",
    [
      [-292, 25.2],
      [-290, 36],
    ],
  ],
  [
    "白城坡东",
    "bank",
    [
      [-289.0, 49.25],
      [-288.3, 61.9],
    ],
  ],
  [
    "白城坡东",
    "bank",
    [
      [-282.2, 78.7],
      [-281.2, 86.7],
    ],
  ],
  [
    "白城南段",
    "lime",
    [
      [-279.8, 92],
      [-279.4, 98.9],
      [-276.2, 132.2],
      [-275.7, 135.6],
    ],
  ],
  // The university bird view shows a separate line returning from Haibin
  // Middle Road behind the dining room. Leave the plaza and steps open.
  [
    "海滨餐厅北坡",
    "rock",
    [
      [167.4, 219.08],
      [176.3, 220.2],
      [181.1, 220.8],
    ],
  ],
  [
    "海滨中路东侧",
    "iron",
    [
      [109.75, 304.4],
      [114.87, 291.2],
      [121.12, 275.4],
      [127.88, 258.4],
      [134.6, 242.5],
    ],
  ],
  [
    "海滨餐厅后院",
    "iron",
    [
      [134.6, 242.5],
      [144.5, 242],
      [169.2, 244.2],
      [182, 247.8],
      [198.5, 248],
      [198.5, 227.5],
    ],
  ],
  // Opposite banks below the East 07 terrace. The low fence at 04 ends
  // before the corner. The last pair follow the lanes at 24 and 30.
  [
    "海滨东区七号西坡",
    "rock",
    [
      [358.85, 204.86],
      [358.61, 219.65],
      [359.25, 221.35],
      [363, 221.64],
    ],
  ],
  [
    "海滨东区四号东坡",
    "ledge",
    [
      [346.85, 203.5],
      [346.73, 215],
      [346.7, 220.1],
    ],
  ],
  [
    "海滨东区二十四号",
    "rock",
    [
      [601.2, 220.8],
      [614.9, 220.63],
      [632, 220.45],
      [651.4, 220.16],
      [654.25, 219.8],
      [654.21, 209.04],
      [653.3, 208.46],
      [649.9, 208.55],
    ],
  ],
  [
    "海滨东区三十号",
    "rock",
    [
      [666, 208.1],
      [666, 217.85],
      [666.1, 219.17],
      [667.9, 219.5],
      [671.3, 219.68],
      [682.04, 219.67],
      [692.36, 219.85],
    ],
  ],
  [streetBank, "bank", [[993, -302], [1003, -304.6], bankTurn]],
  // Guoguang 3 faces the third lane. Leave the breaks between the brick
  // piers clear. The western pair of short iron leaves turn into the court.
  [
    "国光三号院前",
    "brick",
    [
      [-638.72, -699.24],
      [-633.4, -697.02],
      [-629.0, -695.19],
    ],
  ],
  [
    "国光三号院前",
    "brick",
    [
      [-627.0, -694.35],
      [-621.1, -691.89],
      [-615.4, -689.51],
    ],
  ],
  [
    "国光三号院前",
    "brick",
    [
      [-608.1, -686.46],
      [-600.6, -683.32],
    ],
  ],
  // At the far end of the upper lane the retaining wall stops at a stair.
  [
    "博后上巷",
    "rock",
    [
      [74.1, 33.95],
      [84.5, 33.5],
      [102.8, 33.45],
      [120, 33.45],
      [123.1, 34.25],
    ],
  ],
  // The public road climbs through a cutting below block 4. The two
  // masonry faces have different heights. Neither is a closed property line.
  [
    "博后下巷北坡",
    "rock",
    [
      [89.3, 107.4],
      [98.3, 106.96],
      [109.2, 107.95],
      [122, 109.85],
      [138, 110.45],
      [149.7, 110.09],
      [158, 110.18],
    ],
  ],
  [
    "博后下巷南坡",
    "rock",
    [
      [91.4, 113.23],
      [99.4, 113.28],
      [109.2, 114.7],
      [120.25, 116.3],
      [135.35, 117.05],
      [146, 116.9],
      [152.2, 116.3],
    ],
  ],
  // Lingyun North Road. Separate the eastern residential frontage and
  // its return by the uphill bend from the low west sidewalk rail.
  [
    "凌云北路东院",
    "iron",
    [
      [-358.87, -319.2],
      [-355.14, -332],
      [-351.63, -344],
      [-349.82, -350.2],
    ],
  ],
  [
    "凌云北路东院",
    "gate",
    [
      [-349.82, -350.2],
      [-348.19, -355.8],
    ],
  ],
  [
    "凌云北路东院",
    "iron",
    [
      [-348.19, -355.8],
      [-345.5, -365],
      [-342.0, -377],
      [-340.79, -381.13],
      [-338.97, -381.6],
      [-335.92, -381.67],
    ],
  ],
  [
    "凌云北路西栏",
    "rail",
    [
      [-368.41, -325],
      [-363.16, -343],
      [-358.48, -359],
      [-354.1, -374],
      [-350.6, -386],
    ],
  ],
  // Across from Lingyun 7 the ironwork is set back into the trees.
  [
    "凌云四舍东侧",
    "iron",
    [
      [-308.7, -572.3],
      [-308.03, -562.2],
      [-307.4, -556.15],
    ],
  ],
  [
    "凌云四舍东侧",
    "gate",
    [
      [-307.4, -556.15],
      [-307.15, -550.6],
    ],
  ],
  [
    "凌云四舍东侧",
    "iron",
    [
      [-307.15, -550.6],
      [-307.1, -543.94],
      [-310.1, -538.83],
      [-315.5, -534.62],
    ],
  ],
  // At the hairpin below Lingyun 4 the retaining face starts below the
  // railing. The return road higher up has a short downhill parapet.
  [
    "凌云四舍弯道",
    "rock",
    [
      [-315.5, -534.62],
      [-323.5, -528.1],
      [-331.4, -522.75],
      [-335.2, -515],
      [-335.25, -511],
    ],
  ],
  [
    "凌云七舍东坡",
    "rail",
    [
      [-257.48, -550.42],
      [-258.41, -562.4],
      [-260.5, -577],
      [-262.26, -589.63],
      [-263.13, -597.4],
    ],
  ],
  [
    "国光三号院前",
    "brick",
    [
      [-646, -702.28],
      [-641.74, -700.51],
    ],
  ],
  [
    "国光三号院门",
    "iron",
    [
      [-641.74, -700.51],
      [-641.46, -701.92],
    ],
  ],
  [
    "国光三号院门",
    "iron",
    [
      [-638.72, -699.24],
      [-637.96, -700.45],
    ],
  ],
  [
    "国光三号院前",
    "brick",
    [
      [-597.8, -682.15],
      [-588.1, -678.1],
      [-582.2, -675.64],
    ],
  ],
  [
    "国光三号院前",
    "brick",
    [
      [-579.75, -674.62],
      [-575.25, -672.74],
    ],
  ],
  ["芙蓉东路院门", "gate", [west, east]],
  ["芙蓉东路院前", "iron", [east, [-273, -91.58], [-270.95, -91.9]]],
  // Short sections seen through trees opposite the dining hall. Do not
  // span the lane between 10 and 12, or the footpath around the corner.
  [
    "芙蓉十二舍东侧",
    "iron",
    [
      [-316.4, -169.86],
      [-314.83, -168.98],
      [-311.67, -159.92],
      [-310.42, -157.44],
    ],
  ],
  [
    "芙蓉十舍东侧",
    "iron",
    [
      [-305.83, -144.12],
      [-303.54, -137.93],
      [-302.04, -133.97],
    ],
  ],
  // West of building 13 the terrain falls toward the dining halls.
  // A return is documented in 2022, its length and bend are estimates.
  [
    "芙蓉十三舍西坡",
    "rock",
    [
      [-269.7, -218.4],
      [-265.3, -205.2],
      [-261.4, -195.1],
      [-258.8, -187.5],
      [-256.65, -185.43],
      [-248.3, -184.4],
    ],
  ],
  // The diagonal masonry behind Furong 6 follows the uphill side
  // of the grass strip. It is distinct from the higher courtyard rail.
  [
    "芙蓉六舍后坡",
    "rock",
    [
      [-360.4, -54.1],
      [-348.8, -56.8],
      [-333.5, -60.1],
      [-324, -62.6],
    ],
  ],
  // Lingyun 10, looking east from the former activity court. The
  // green dividers within the court are lower than the dark road fence.
  [
    "凌云十舍场边",
    "hoop",
    [
      [-350.33, -567.09],
      [-311.32, -570.92],
    ],
  ],
  [
    "凌云十舍楼前",
    "hoop",
    [
      [-318.08, -587.59],
      [-311.12, -588.27],
    ],
  ],
  [
    "凌云十舍路侧",
    "iron",
    [
      [-308.95, -583.14],
      [-307.98, -573.24],
    ],
  ],
  // Two separate arched gates link the three lengths of ironwork.
  // The southern end sits on a deep plinth as the road descends.
  [
    "海滨新区二号院门",
    "gate",
    [
      [213.1, 161.5],
      [211.72, 166.55],
    ],
  ],
  [
    "海滨新区一号院门",
    "gate",
    [
      [205.8, 186.6],
      [204.31, 191.86],
    ],
  ],
  [
    "海滨新区南栏",
    "iron",
    [
      [204.31, 191.86],
      [202.45, 200.0],
      [200.6, 206.4],
    ],
  ],
  [
    "海滨新区石座",
    "bank",
    [
      [200.6, 206.4],
      [199.1, 211.7],
      [198.3, 212.7],
      [194.6, 212.4],
    ],
  ],
  // Retaining walls on the opposite side end at each cross street.
  [
    "海滨五十五号边坡",
    "bank",
    [
      [227.5, 148.4],
      [222.92, 165.55],
    ],
  ],
  [
    "海滨五十四号边坡",
    "rock",
    [
      [220.76, 173.5],
      [217.13, 186.3],
    ],
  ],
  [
    "海滨五十二号边坡",
    "bank",
    [
      [213.8, 199.25],
      [210.45, 210.3],
      [210.65, 211.5],
      [212.0, 212.65],
      [214.4, 214.4],
      [218.2, 215.8],
      [233, 218.5],
    ],
  ],
  // The ivy behind the perpendicular parking spaces is on the next
  // terrace up from 24. Stop beside the stair, not across its landing.
  [
    "海滨东区二十五号",
    "rock",
    [
      [622.86, 195.4],
      [628, 195.51],
      [642.1, 195.68],
      [654.3, 195.78],
      [659.25, 195.71],
      // The stone and the ivy continue beyond the palms along the east
      // half. The end by the side lane is hidden in the street view.
      [667.6, 195.92],
      [678.2, 196.17],
      [683.15, 196.04],
    ],
  ],
  [
    "海滨东区六号西坡",
    "rock",
    [
      [362.6, 233.81],
      [359.64, 233.81],
      [358.74, 234.8],
      [358.63, 245.73],
      [359.5, 247.82],
      [362.58, 248.7],
    ],
  ],
  [
    "海滨东区五号南坡",
    "bank",
    [
      [319.4, 187.7],
      [336.6, 188.05],
      [345.3, 190.25],
      [347.02, 189.48],
      [347.15, 178.9],
    ],
  ],
  // The green mesh below 02 continues into the return below 05.
  [
    "海滨东区二号南坡",
    "bank",
    [
      [292.08, 184.26],
      [292.21, 186.31],
      [293.46, 187.32],
      [300, 187.44],
      [312.7, 187.62],
      [319.4, 187.7],
    ],
  ],
  [
    "海滨东区三号南坡",
    "rock",
    [
      [308.1, 164.46],
      [321.92, 164.66],
      [335.23, 164.71],
      [338.71, 166.3],
      [339.85, 167.02],
      [339.87, 158.25],
    ],
  ],
  [
    "海滨东区九号南坡",
    "rock",
    [
      [343.94, 158.25],
      [343.94, 167.02],
      [345.08, 166.39],
      [350.25, 165.51],
      [353.61, 166.26],
      [354.97, 168.15],
      [355.1, 180.1],
    ],
  ],
  [
    "海滨东区十三号东坡",
    "rock",
    [
      [445.47, 223.13],
      [457, 223.37],
      [471, 223.68],
      [480.74, 223.75],
      [481.83, 223.26],
      [482.09, 222.31],
      [482.14, 210.92],
    ],
  ],
  [
    "海滨东区二十一号南坡",
    "rock",
    [
      [563.42, 217.35],
      [563.44, 220.24],
      [564.02, 220.96],
      [570.45, 221.04],
      [579.23, 221.15],
      [582.44, 220.74],
      [582.86, 219.84],
      [582.84, 216.7],
    ],
  ],
  [
    "海滨东区十七号南坡",
    "rock",
    [
      [511.7, 224.12],
      [525.83, 224.32],
      [534.51, 224.24],
      [541.57, 224.11],
      [546.7, 223.89],
    ],
  ],
  // The three edges are at different levels. Keep open ground between
  // No. 14's upper parking terrace and the two downhill gable walls.
  [
    "大南十四号台地",
    "rock",
    [
      [-551.3, -626.63],
      [-538.8, -620.99],
      [-531.77, -617.79],
    ],
  ],
  [
    "大南十五号西墙",
    "rock",
    [
      [-582.6, -609.31],
      [-587.36, -598.68],
    ],
  ],
  [
    "大南十六号草坡",
    "rock",
    [
      [-512.63, -580.89],
      [-516.49, -571.38],
      [-520.96, -560.19],
      [-529.25, -563.78],
    ],
  ],
  // The higher red-capped wall and both lintels belong on the other
  // side of the lane from No. 15. The stone building itself fills the
  // space between the two runs on the west street.
  [
    "大南北巷街墙",
    "rock",
    [
      [-564.37, -655.85],
      [-554.84, -650.32],
      [-545.54, -645.0],
      [-541.73, -635.94],
    ],
  ],
  [
    "大南北巷门楼",
    "gate",
    [
      [-564.37, -655.85],
      [-565.39, -653.42],
    ],
  ],
  [
    "大南北巷街墙",
    "rock",
    [
      [-565.39, -653.42],
      [-565.68, -652.68],
    ],
  ],
  [
    "大南北巷街墙",
    "rock",
    [
      [-573.61, -634.45],
      [-579.12, -621.32],
    ],
  ],
  [
    "大南北巷门楼",
    "gate",
    [
      [-579.12, -621.32],
      [-580.59, -617.89],
    ],
  ],
  [
    "大南北巷街墙",
    "rock",
    [
      [-580.59, -617.89],
      [-580.97, -616.94],
      [-564.72, -609.46],
    ],
  ],
  // Intermediate panels between the piers, west to east. The four
  // end pieces above include both returns towards the arcades.
  [
    "国光路北",
    "brick",
    [
      [-683.34, -603.32],
      [-677.69, -600.82],
    ],
  ],
  [
    "国光路北",
    "brick",
    [
      [-675.77, -599.97],
      [-668.7, -596.84],
    ],
  ],
  [
    "国光路北",
    "brick",
    [
      [-666.88, -596.03],
      [-660.27, -593.11],
    ],
  ],
  [
    "国光路北",
    "brick",
    [
      [-658.08, -592.14],
      [-651.72, -589.32],
    ],
  ],
  [
    "国光路北",
    "brick",
    [
      [-649.57, -588.37],
      [-643.41, -585.64],
    ],
  ],
  [
    "国光路北",
    "brick",
    [
      [-641.49, -584.79],
      [-635.8, -582.27],
    ],
  ],
  [
    "国光路北",
    "brick",
    [
      [-633.98, -581.46],
      [-627.31, -578.51],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-655.99, -661.61],
      [-648.7, -658.39],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-646.94, -657.61],
      [-640.36, -654.69],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-638.44, -653.84],
      [-631.99, -650.99],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-630.12, -650.16],
      [-623.28, -647.13],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-621.48, -646.34],
      [-614.97, -643.45],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-613.05, -642.6],
      [-606.84, -639.85],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-604.99, -639.03],
      [-599.28, -636.5],
    ],
  ],
  // Each iron leaf is drawn from its hinge into the courtyard.
  ["大南五号院门", "gate", [dananHinges[0], [-650.05, -575.8]]],
  ["大南五号院门", "gate", [dananHinges[1], [-647.8, -574.82]]],
  // Looking through the gap between Duxing 2 and 3, the low horizontal
  // courses are visible below a planted slope. Its ends are obscured.
  // Keep them separate from the higher diamond-cut return at Danan 16.
  [
    "笃行楼后坡脚",
    "rock",
    [
      [-549.72, -566.74],
      [-538.95, -561.81],
    ],
  ],
  // The white gable is marked Lingyun 6 in both street surveys. A
  // second gate sits back from the road. Its northern jamb meets a
  // vine-covered stone retaining wall below the iron railings.
  [
    "凌云六舍西门",
    "gate",
    [
      [-335.92, -381.67],
      [-334.81, -386.83],
    ],
  ],
  [
    "凌云六舍西坡",
    "bank",
    [
      [-334.81, -386.83],
      [-335.07, -387.95],
      [-335.68, -389.51],
      [-335.94, -391.26],
      [-335.48, -395.61],
      [-335.65, -397.27],
      [-336.84, -399.04],
    ],
  ],
  // The higher fork runs between a dressed retaining wall at the
  // gutter and a light stone guardrail on the downhill side.
  [
    "凌云北路上坡挡墙",
    "rock",
    [
      [-336.84, -399.04],
      [-335.73, -404.04],
      [-334.32, -410.21],
      [-332.62, -417.1],
      [-330.94, -424.75],
      [-329.61, -429.83],
      [-327.68, -433.9],
    ],
  ],
  [
    "凌云北路上坡西栏",
    "rail",
    [
      [-345.77, -404.72],
      [-344.55, -410.26],
      [-341.21, -424.17],
      [-340.12, -428.51],
    ],
  ],
  // The June 2025 series at Lingyun 1 shows the bench row on a low
  // kerb, a higher stone base under the bamboo and a short return.
  // Do not carry the mesh across the unseen strip to the street gate.
  ["凌云一舍场边", "ledge", [apronPoint(22, 11.4), apronPoint(40, 11.4)]],
  [
    "凌云一舍竹坡",
    "ledge",
    [apronPoint(40, 11.4), apronPoint(50.8, 10.55), apronPoint(53.35, 9.35)],
  ],
  ["凌云一舍折栏", "ledge", [apronPoint(53.35, 9.35), apronPoint(53.35, 2)]],
  // The two northern arches differ in width and pier treatment. The
  // smaller one's axis passes just west of the projecting wing.
  ["丰庭北院小门", "gate", [ft(15.63, -0.81), ft(19.29, -0.81)]],
  ["丰庭东北角", "iron", [ft(19.29, -0.81), ft(42.96, -0.61), ft(44.5, 0.95), ft(44.13, 10.87)]],
  ["丰庭东院侧门", "gate", [ft(44.13, 10.87), ft(44.08, 12.45)]],
  ["丰庭东院", "iron", [ft(44.08, 12.45), ft(43.76, 22.74), ft(43.46, 31.83), ft(42.96, 32.57)]],
  // The silver lattice sits behind the plane of the iron front.
  ["丰庭东院伸缩门", "gate", [ft(40.66, 41.21), ft(40.46, 46.88)]],
  [
    "丰庭东院南段",
    "iron",
    [ft(40.46, 46.88), ft(44.13, 48.05), ft(44.54, 50.32), ft(44.12, 65.37), ft(42.38, 65.62)],
  ],
  ["丰庭西院", "gate", [ft(-37, 30.82), ft(-36.91, 25.51)]],
  ["丰庭三号东栏", "iron", [ft(29.89, 79.2), ft(39.47, 79.28)]],
  // Opposing, discontinuous lawn edges in street views 056 and 057. The
  // lane is at x=660.7. Both returns end before the cross streets.
  [
    "海滨东区二十三号东坪",
    "rock",
    [
      [654.48, 232.84],
      [654.63, 241.4],
      [654.68, 248.27],
    ],
  ],
  [
    "海滨东区二十九号西坪",
    "rock",
    [
      [667.25, 249.1],
      [667.13, 240.04],
      [667.12, 232.32],
    ],
  ],
];

// The public street and the village beyond it lie east of the apartment
// railings. The fork, the path into campus and the bus stop stay clear.
// Local u faces uphill along the gateway. Keep the curb return aligned
// with the two end piers when the heading is adjusted.
function gateEnd(u: number): [number, number] {
  const { x, z, yaw } = apartmentGate;
  return [x + u * Math.cos(yaw), z - u * Math.sin(yaw)];
}
export const apartmentStreet: Outline = [
  [1153.9, -215.4],
  [1160.7, -243],
  [1168.5, -276],
  [1176, -309],
  [1184.4, -348],
  gateEnd(-9.5),
  gateEnd(9.5),
];

// Already rendered with the garden in the walking scene. Expose the same
// 24 short runs to the atlas and the color viewer without a second collider.
export function arcadeRails() {
  const lines: ResidenceEdge[] = [];
  for (const [index, [x, z, yaw, width, depth]] of furongHouses.entries()) {
    const { spans, z: v } = gardenRail(index + 1, width, depth / 2);
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const side of [-1, 1]) {
      const point = (u: number): [number, number] => [
        x + c * u * side + s * v,
        z - s * u * side + c * v,
      ];
      for (const [a, b] of spans)
        lines.push(["芙蓉" + (index + 1) + "连廊", "garden", [point(a), point(b)]]);
    }
  }
  return lines;
}
