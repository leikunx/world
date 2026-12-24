import { fengtingPoint as ft } from "./residence-lines";
import type { Game } from "./game";
import type { Outline } from "./geography";

// Short location labels for nearby lanes. These are deliberately separate
// from the wall survey: a label must never close a gap, colour the atlas or
// relocate a save. The more specific rooms and building aprons take priority.
export function residentialAreas(game: Game) {
  function area(name: string, en: string, outline: Outline) {
    game.areas.push({ name, en, outline });
  }
  area("丰庭园区", "Fengting", [
    // Follow the three shared lanes to their centreline. Include the
    // strip between the arcade and Danan Road, clear of the Keli shops.
    ft(-43.01, 68.85),
    ft(-41.9, -5.97),
    ft(49.01, -5.93),
    ft(49.16, 28),
    ft(49.3, 52),
    ft(48.87, 64.5),
    ft(47.44, 82),
    ft(46.17, 93.82),
    ft(13.91, 92.21),
    ft(13.95, 70.72),
    ft(-12.84, 60.86),
    ft(-28, 55.75),
    ft(-28, 68.85),
  ]);
  area("国光", "Guoguang", [
    [-693, -600],
    [-666, -668],
    [-640, -730],
    [-598, -727],
    [-573, -704],
    [-566, -681],
    [-570, -666],
    [-613, -566],
  ]);
  area("大南住宅区", "Danan", [
    [-704, -578],
    [-695, -600],
    [-621, -576],
    [-614, -565],
    [-632, -528],
    [-692, -548],
  ]);
  // Follow the bend in the shared lane. The approach to No. 16 is
  // on the Danan side and the apron in front of Duxing 1 on the other.
  const lane: Outline = [
    [-600, -593],
    [-555, -570],
    [-513.81, -550.94],
  ];
  area("笃行", "Duxing", [
    [-607, -592],
    ...lane,
    [-516.29, -545.98],
    [-524, -529],
    [-544, -525],
    [-601, -551],
  ]);
  area("大南住宅区", "Danan", [
    [-565, -664],
    [-534, -648],
    [-504, -593],
    [-502, -566],
    [-511.87, -555.39],
    ...[...lane].reverse(),
    [-593, -618],
  ]);
  area("敬贤", "Jingxian", [
    [-548, -460],
    [-510, -566],
    [-505, -639],
    [-446, -646],
    [-440, -493],
    [-513, -427],
  ]);
  area("凌峰", "Lingfeng", [
    [-620, -781],
    [-570, -808],
    [-431, -745],
    [-422, -651],
    [-536, -690],
    [-602, -722],
  ]);
  area("勤业", "Qinye", [
    [-409, -474],
    [-363, -510],
    [-329, -502],
    [-335, -432],
    [-391, -436],
  ]);
  area("勤业", "Qinye", [
    [-443, -343],
    [-417, -374],
    [-399, -343],
    [-421, -320],
  ]);
  area("凌云园区", "Lingyun", [
    [-442, -592],
    [-289, -616],
    [-249, -523],
    [-309, -510],
    [-441, -518],
  ]);
  area("凌云园区", "Lingyun", [
    [-364, -375],
    [-351, -410],
    [-339, -436],
    [-330, -444],
    [-285, -410],
    [-193, -363],
    [-211, -321],
    [-334, -303],
    [-371, -321],
  ]);
  area("凌云北路", "Lingyun North Road", [
    [-363, -406],
    [-344, -394],
    [-340, -422],
    [-358, -434],
  ]);
  area("芙蓉楼群", "Furong", [
    [-378, -175],
    [-371, -198],
    [-344, -201],
    [-336, -153],
    [-317, -136],
    [-302, -90],
    [-238, -88],
    [-203, -56],
    [-175, -48],
    [-195, -33],
    [-271, -34],
    [-334, -6],
    [-365, -16],
    [-375, -125],
  ]);
  area("芙蓉楼群", "Furong", [
    [-270, -245],
    [-207, -260],
    [-209, -192],
    [-268, -189],
  ]);
  area("石井园区", "Shijing", [
    [-278, -33],
    [-165, -45],
    [-165, -70],
    [-119, -73],
    [-106, 37],
    [-174, 49],
    [-256, 9],
  ]);
  area("南光", "Nanguang", [
    [-488, -48],
    [-472, -121],
    [-445, -122],
    [-416, -50],
    [-380, -35],
    [-389, 7],
    [-475, 14],
  ]);
  area("白城住宅区", "Baicheng", [
    [-514, 112],
    [-405, 87],
    [-314, 81],
    [-299, 18],
    [-233, 6],
    [-141, 42],
    [-112, 99],
    [-241, 120],
    [-315, 148],
    [-511, 156],
  ]);
  // The street fronts are closer to the beach or the law campus than
  // to a named tour stop. Follow the north lanes, clear of the beach.
  area("海滨住宅区", "Haibin", [
    [-134, 246],
    [-134, 234],
    [-106, 216],
    [-55, 204],
    [38, 213],
    [94, 225],
    [78, 296],
    [86.5, 328.9],
    [28.6, 312.5],
    [-14.4, 299],
    [-69.2, 276.8],
    [-127, 250],
  ]);
  area("海滨新区", "Haibin Residences", [
    [131, 209],
    [159, 135],
    [184, 114],
    [238, 112],
    [234, 144],
    [207, 220],
    [180, 217],
  ]);
  area("海滨住宅区", "Haibin", [
    [207, 220],
    [231, 142],
    [290, 128],
    [293, 219],
    [238, 224],
  ]);
  area("博士后公寓", "Postdoctoral Apartments", [
    [46, 45],
    [57, 11],
    [129, 3],
    [132, 35],
    [87, 38],
    [81, 64],
  ]);
  area("海滨住宅区", "Haibin", [
    [83, 40],
    [176, 29],
    [170, 115],
    [109, 116],
    [86, 91],
  ]);
  area("海滨东区", "East Haibin", [
    [289, 130],
    [374, 135],
    [401, 252],
    [342, 254],
    [329, 228],
    [286, 224],
  ]);
  area("海滨东区", "East Haibin", [
    [384, 195],
    [619, 171],
    [692, 174],
    [710, 197],
    [710, 304],
    [505, 305],
    [483, 253],
    [399, 250],
  ]);
  // The two sides of North Second Road belong to distinct districts.
  // On the residential side, keep the corner label off the student drive.
  area("海韵教工住宅二期", "Haiyun Staff Housing II", [
    [831, -150],
    [841, -190],
    [952, -266],
    [990, -292],
    [1017, -295],
    [1051, -282],
    [1121, -215],
    [1147, -185],
    [1141, -172],
    [1131, -167],
    [1073, -125],
    [986, -88],
    [925, -126],
    [914, -143],
  ]);
  area("曾厝垵北二路", "Zengcuoan North Second Road", [
    [1035, -283],
    [1048, -290],
    [1115, -228],
    [1148, -205],
    [1156, -182],
    [1140, -173],
    [1135, -193],
    [1118, -210],
  ]);
  area("海韵学生公寓", "Haiyun Student Apartments", [
    [915, -476],
    [975, -595],
    [1121, -721],
    [1240, -692],
    [1350, -516],
    [1322, -403],
    [1194, -388],
    [1018, -399],
  ]);
}
