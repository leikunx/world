import { GradedPaving } from "./graded-paving";
import { haiyunAlleyPaving } from "./haiyun-alley-paving";
import { haiyunSouthPaving } from "./haiyun-south-paving";
import { haiyunSouthCourt } from "./haiyun-south-court";
import { haiyunSouthTrees } from "./haiyun-south-trees";
import { haiyunEastTrees } from "./haiyun-east-trees";
import { haiyunEastPaving } from "./haiyun-east-paving";
import { haiyunEastPaths } from "./haiyun-east-paths";
import { haiyunCourtDetails } from "./haiyun-court-details";
import { haiyunWingDetails } from "./haiyun-wing-details";
import { teachingStreet } from "./teaching-street";
import { teachingSigns } from "./teaching-signs";
import { buildWestGateDetails } from "./west-gate-details";
import { xiliApproachPaving } from "./xili-approach-paving";
import { oldHallPlates } from "./old-halls-front";
import { buildFengtingSigns } from "./fengting-signs";
import { buildLingyunSigns } from "./lingyun-signs";
import { buildJingxianSigns } from "./jingxian-signs";
import { markFengtingWestPassage } from "./courtyard-marks";
import { districtFronts } from "./district-fronts";
import { useDistrictFronts } from "./outdoor-visit";
import { kindergartenPath } from "./kindergarten-path";
import { buildLaneSigns } from "./lane-signs";
import { buildLingfengSigns } from "./lingfeng-signs";
import { chemistrySigns } from "./chemistry-signs";
import { policeSigns } from "./police-signs";
import { onArtSite } from "./arts/grounds";
import { woodedBank } from "./hulishan-bank";
import { BridgeIllumination } from "./bridge-illumination";
import { yanwuSection } from "./seaside-sections";
import { onFurongPlaza, firstWalk } from "./furong-plan";
import { fengtingCourt } from "./fengting-court";
import { xiliStreet } from "./xili-street";
import { residentialAreas } from "./residence-areas";
import { playFields } from "./running-tracks";
import { yanwu } from "./track-plan";
import { besideYanwu, yanwuPalms } from "./yanwu-planting";
import { walks } from "./walk-surfaces";
import { fieldStand } from "./field-stand";
import { walkway } from "./bridge-walkways";
import { BridgeDecks } from "./bridge-decks";
import { crossesRoad } from "./paving";
import { deckCenter, yanwuApproaches, yanwuRamp } from "./yanwu-ramps";
import { baichengPortals } from "./baicheng-portals";
import { baichengRamp, baichengApproaches, openRampRail } from "./baicheng-ramps";
import { CoastalAsphalt, deckCuts } from "./road-surfaces";
import { onStudentPlaza } from "./ziqin-frame";
import { hallForecourt } from "./fengyu-plan";
import { haiyunSports } from "./haiyun-sports";
import { golfRange } from "./golf";
import { onRange } from "./golf-plan";
import { lawBasketball } from "./law-courts";
import { athleticGrounds, onCourt } from "./athletic-grounds";
import { street } from "./opening";
import { kindergarten } from "./kindergarten";
import { bottlingPlant } from "./jiannan-water";
import { climbingWall } from "./climbing";
import { huaqiaoHome } from "./huaqiao";
import { yifuHall } from "./yifu";
import { campusMail } from "./campus-mail";
import { inMappedYard } from "./mapped-lots";
import { plantNursery } from "./nursery";
import { zengcuoanTeaching } from "./zengcuoan-teaching";
import { nearTeaching } from "./zengcuoan-plan";
import { haibinResidences, nearHaibinHome } from "./haibin-residences";
import { onHaibinPath } from "./haibin-links";
import { dananKindergarten } from "./danan-kindergarten";
import { nanguang } from "./nanguang";
import { dananLanes } from "./danan-lanes";
import { labSigns } from "./lab-signs";
import { buildResidenceSigns } from "./residence-signs";
import { hillsideCourts } from "./hillside-courts";
import { addResidencePaving } from "./residence-paving";
import { lingyunCourt } from "./lingyun-court";
import { terraceGarden } from "./east-terrace-garden";
import { byLingyunApron } from "./lingyun-apron";
import { onCycleCourt, nearHillsideHome } from "./hillside-lots";
import { buildStairs } from "./hillside-steps";
import { buildDuskDetails } from "./dusk-details";
import { onLakeWalk } from "./reservoir-loop";
import { reservoirGarden, trimLakeCanopy } from "./reservoir-garden";
import { streetDetails } from "./street-details";
import { streetFurniture } from "./street-furniture";
import { buildNatureDetails } from "./nature-details";
import { buildCollegeDetails } from "./college-details";
import { buildPostcardDetails } from "./postcard-details";
import { dananBus } from "./danan-bus";
import { softwarePark } from "./software-park";
import { perimeter } from "./perimeter";
import { haiyunNeighbors } from "./haiyun-neighbors";
import { campusGates } from "./campus-gates";
import { sportsHalls } from "./sports-halls";
import { panorama } from "./panorama";
import { baichengBridge } from "./baicheng-bridge";
import { beachZ, sailingZ, seaLevel } from "./beach-profile";
import { terrainHeight, graded } from "./relief";
import { valley } from "./valley";
import { eastCampus } from "./east-campus";
import { passages } from "./passages";
import { avenues } from "./avenues";
import { districts } from "./districts";
import { canopy } from "./plants";
import { hills } from "./horizon";
import * as T from "three";
import { buildings, nanputuo } from "./architecture";
import { Campus, post, round, disk, type FoliageMaterials } from "./campus";
import { entrances } from "./entrances";
import { coastalDeck, map, distanceToSegment, type Outline } from "./geography";
import type { Game } from "./game";
import { groundMap } from "./grades";
import { groundSections, segments } from "./terrain";

export function elevatedRoad(
  c: Campus,
  id: number,
  w: number,
  path: Outline,
  asphalt?: CoastalAsphalt,
  works?: BridgeIllumination,
) {
  if (asphalt && (baichengRamp(id) || yanwuRamp(id))) return;
  const points = coastalDeck(id, path);
  if (c.game.bridges && w < 3) return walkway(c, id, w, points, works);
  const deck = deckCenter(id);
  const surface = asphalt?.add(id, w, points, deck);
  const marine = surface !== undefined ? works : undefined;
  if (c.game.bridges && surface === undefined) walkway(c, id, w, points);
  c.game.bridges?.flat(
    id,
    w,
    points,
    surface ?? deck + 0.68,
    surface === undefined ? "高架桥" : "演武大桥",
  );
  c.base = 0;
  const cuts = marine ? deckCuts(points) : [];
  let index = 0;
  segments(points, (x, z, len, a) => {
    c.place(x, z, a);
    const top = deck + yanwuSection.thickness / 2;
    if (marine) {
      const next = cuts[index + 1]!.at;
      const at = cuts[index]!.at;
      marine.girder(at, next, w / 2, top);
      for (const sign of [-1, 1]) {
        if (openRampRail(id, sign, x)) continue;
        const side = sign * (w / 2 - 0.045);
        marine.edge(at(side, top), next(side, top), "main");
      }
      index++;
    } else {
      c.box(0, deck, 0, len + 2, 1.36, w, "#bbbdb6");
      for (const s of [-1, 1])
        if (!openRampRail(asphalt ? id : 0, s, x))
          c.box(0, deck + 0.83, s * w * 0.5, len + 1, 0.51, 0.31, "#ece3d4");
    }
    for (let i = 0; i < len; i += yanwuSection.spacing) {
      const support = c.project(i - len / 2, 0);
      if (
        Math.abs(support.x + 283) < 18 ||
        (support.x < -310 && support.x > -520 && crossesRoad(support.x, support.z, -1, 1.8))
      )
        continue;
      // Move the pier within its carriageway, clear of the curved stair
      // and the path that runs underneath the taller span.
      const entrance = Math.abs(support.x + 259.2) < 0.2 && Math.abs(support.z - 177.6) < 0.2;
      const offset = entrance ? Math.sign(Math.cos(a)) * 2.31 : 0;
      if (marine) {
        const foot = c.project(i - len / 2, offset);
        marine.pier(foot.x, foot.z, deck - yanwuSection.thickness / 2, "main");
        if (!openRampRail(id, 1, x)) {
          const pole = c.project(i - len / 2, w * 0.49);
          marine.mast(pole.x, top, pole.z, -1.32 * Math.sin(a), -1.32 * Math.cos(a));
        }
      } else c.add(post, i - len / 2, deck * 0.5, offset, 1.1, deck, 1.1, "#bfbeb2");
      if (entrance)
        c.solid(i - len / 2, offset, 2.12, 2.12, deck - terrainHeight(support.x, support.z));
    }
    c.place();
  });
  c.base = undefined;
}
function greenery(c: Campus) {
  // Preserve saved route vegetation positions after the terrain migration.
  for (let i = 0; i < 38 * 3; i++) c.rnd();
  for (let i = 0; i < 530; i++) {
    const x = c.rnd() * 1590 - 1460,
      z = c.rnd() * 960 - 881;
    if (
      c.game.solid(x, z, 6) ||
      z > 15 ||
      c.game.obstacles.some(
        (b) =>
          b.height === 0.01 &&
          Math.abs(x - b.x) < b.w * 0.5 + 13 &&
          Math.abs(z - b.z) < b.d * 0.5 + 13,
      )
    )
      continue;
    if (Math.abs(x + 800) < 130 && Math.abs(z + 520) < 65) continue;
    if (Math.abs(x + 855) < 38 && z < -510) continue;
    if (Math.hypot(x + 722, z + 320) < 44 || (Math.abs(z + 255) < 60 && x < -519 && x > -745))
      continue;
    if (
      map.roads.some(([, w, , p]) =>
        p.some((a, i) => i > 0 && distanceToSegment(x, z, a, p[i - 1]!) < w * 0.5 + 2),
      )
    )
      continue;
    const byTrack =
      Math.abs((x + 975) * 0.436 - (z + 93) * 0.9) < 85 &&
      Math.abs((x + 975) * 0.9 + (z + 93) * 0.436) < 47;
    const px = byTrack ? x + 118 : x;
    const scale = 1.27 + c.rnd() * 0.83;
    // Keep the understorey low in the surveyed strip beside the courts.
    c.tree(px, z, false, besideYanwu(px, z) ? 0.64 : scale);
  }
}
function promenade(c: Campus) {
  for (const x of [-416, -351, -272, -230, -171, -112, -70]) {
    const z = 244 + (x + 315) * 0.39;
    if (x < -260) {
      // The western trees are grouped on the landward bank. Keep the
      // planting order on the remaining shore and inland unchanged.
      for (let i = 0; i < 50; i++) c.rnd();
    } else {
      c.tree(x, z + 1, true, 1.72);
      c.tree(x + 17, z + 9, true, 1.44);
    }
    const shadeZ = Math.min(z + 25, beachZ(x, 18));
    c.add(post, x, 1.56, shadeZ, 0.09, 3.12, 0.09, "#be7a4c");
    c.add(disk, x, 2.96, shadeZ, 2.22, 0.34, 2.22, "#e96141");
  }
  const beachBase = c.base;
  c.base = seaLevel;
  for (let i = 0; i < 11; i++) {
    const x = -1626 + i * 199,
      z = sailingZ(x, c.rnd());
    c.box(x, 0.86, z, 18, 1.73, 6, "#f4f7df");
    c.box(x, 10, z, 0.21, 20, 0.21, "#ce8844");
    for (let k = 0; k < 8; k++)
      c.box(
        x - 3.6 + k * 0.45,
        3.05 + k * 2.12,
        z,
        7.28 - 0.89 * k,
        2.14,
        0.15,
        i % 2 ? "#e6bca1" : "#f4f4ed",
      );
  }
  c.base = beachBase;
  for (let i = 0; i < 23; i++) c.tree(-645 + i * 5.72, -315 + Math.sin(i) * 2, false, 1.12);
  for (let i = 0; i < 12; i++) c.tree(-720 - i * 3.5, -230 + 3.6 * i, true, 1.68);
  c.add(disk, -810.2, 0.18, -106.2, 9, 0.5, 9, "#cbbaa4");
  c.add(disk, -810.2, 0.55, -106.2, 8.1, 0.24, 8.1, "#5dada8");
  c.add(post, -810.2, 2, -106.2, 0.56, 4, 0.56, "#efe2c4");
  c.solid(-810.2, -106.2, 15, 15, 1);
}
// Offline exporters consume the same sequence synchronously.
export function buildWorld(scene: T.Scene, game: Game, high = false) {
  for (const _ of worldSections(scene, game, high)) {
    /* drain */
  }
}
export function* worldSections(
  scene: T.Scene,
  game: Game,
  high: boolean,
  roadMap = groundMap(high, !scene.userData.recordLot),
  foliage?: FoliageMaterials,
  c = Campus.forWorld(scene, game, high),
) {
  if (!scene.userData.recordLot) {
    c.clearPlanting = (x, z) =>
      onArtSite(x, z, 1.3) ||
      onFurongPlaza(x, z) ||
      firstWalk(x, z, 0) ||
      onCourt(x, z) ||
      onLakeWalk(x, z) ||
      onRange(x, z) ||
      hallForecourt(x, z) ||
      onStudentPlaza(x, z) ||
      nearHaibinHome(x, z) ||
      nearHillsideHome(x, z) ||
      onCycleCourt(x, z) ||
      byLingyunApron(x, z) ||
      nearTeaching(x, z) ||
      inMappedYard(x, z) ||
      onHaibinPath(x, z);
    c.prepareCanopy = trimLakeCanopy;
  }
  yield* groundSections(scene, game, roadMap);
  const asphalt =
    scene.userData.recordLot || typeof HTMLCanvasElement === "undefined"
      ? undefined
      : new CoastalAsphalt();
  if (asphalt) game.bridges = new BridgeDecks();
  const works = asphalt ? new BridgeIllumination() : undefined;
  buildings(c);
  yield;
  sportsHalls(c);
  c.lot = "南普陀寺";
  nanputuo(c);
  c.lot = "大南校门";
  entrances(c);
  campusGates(c);
  dananBus(c);
  yield;
  c.lot = "";
  for (const [id, w, elevated, path] of map.roads)
    if (id === 308027982) baichengBridge(c);
    else if (elevated) elevatedRoad(c, id, w, path, asphalt, works);
    else if (!graded.has(id) && id !== 151338217) street(c, id, w, path);
  asphalt?.finish(scene);
  if (asphalt) {
    baichengApproaches(scene, game.bridges, works);
    yanwuApproaches(scene, game.bridges, works);
    works?.finish(scene);
    baichengPortals(scene);
  }
  if (!scene.userData.recordLot) playFields(c);
  promenade(c);
  yield;
  greenery(c);
  yield;
  landscaping(c);
  yield;
  c.lot = "三家村及校门附属";
  districts(c);
  yield;
  c.lot = "";
  avenues(c);
  yield;
  yield* valley(c);
  yield;
  c.lot = "海韵园";
  yield* eastCampus(c);
  haiyunWingDetails(c);
  haiyunCourtDetails(c);
  buildWestGateDetails(c);
  yield;
  haiyunNeighbors(c);
  if (!scene.userData.recordLot) {
    const paving = (scene.userData.pavedAreas ??= []);
    const first = paving.length;
    haiyunEastPaving(c);
    haiyunEastPaths(c);
    haiyunEastTrees(c);
    const south = new GradedPaving(c);
    haiyunAlleyPaving(c, south);
    haiyunSouthPaving(c, south);
    haiyunSouthCourt(c, south);
    south.finish();
    // Reuse the ground paint outlines for planting in both detail tiers.
    scene.userData.haiyunPaths = paving.slice(first);
    haiyunSouthTrees(c);
  }
  softwarePark(c);
  perimeter(c);
  yield;
  c.lot = "芙蓉隧道";
  yield* passages(c);
  yield;
  c.lot = "";
  panorama(c);
  yield;
  if (!scene.userData.recordLot) {
    athleticGrounds(c);
    lawBasketball(c);
    yield;
    haiyunSports(c);
    yield;
    golfRange(c);
    yield;
    buildPostcardDetails(c);
    yield;
    buildCollegeDetails(c);
    yield;
    buildNatureDetails(c);
    yield;
    streetDetails(c);
    streetFurniture(c);
    reservoirGarden(c);
    yield;
    buildStairs(c);
    nanguang(c);
    buildDuskDetails(c);
    c.prepareCanopy = undefined;
    yield;
    kindergarten(c);
    yield;
    useDistrictFronts(districtFronts);
    dananKindergarten(c);
    kindergartenPath(c);
    yield;
    hillsideCourts(c);
    addResidencePaving(c);
    labSigns(c);
    buildResidenceSigns(c);
    buildLaneSigns(c);
    buildJingxianSigns(c);
    buildLingyunSigns(c);
    buildFengtingSigns(c);
    buildLingfengSigns(c);
    policeSigns(c);
    chemistrySigns(c);
    oldHallPlates(c);
    dananLanes(c);
    fengtingCourt(c);
    markFengtingWestPassage(c);
    lingyunCourt(c);
    terraceGarden(c);
    yield* haibinResidences(c);
    yield;
    zengcuoanTeaching(c);
    teachingSigns(c);
    xiliStreet(c);
    teachingStreet(c);
    xiliApproachPaving(c);
    yield;
    plantNursery(c);
    yield;
    campusMail(c);
    yield;
    yifuHall(c);
    yield;
    huaqiaoHome(c);
    yield;
    climbingWall(c);
    yield;
    bottlingPlant(c);
    residentialAreas(c.game);
  }
  c.flush(foliage);
}

function landscaping(c: Campus) {
  c.place(yanwu.x, yanwu.z, -yanwu.angle);
  const datum = c.base;
  c.lot = c.scene.userData.recordLot ? "演武场看台" : "";
  c.base = terrainHeight(yanwu.x, yanwu.z);
  if (c.scene.userData.recordLot) fieldStand(c);
  c.base = datum;
  c.lot = "";
  for (const s of [-1, 1])
    for (let i = 0; i < 20; i++) {
      const x = i * 6.4 - 61;
      const z = s * (51 + Math.sin(i) * 3);
      const at = c.project(x, z);
      if (c.game.solid(at.x, at.z, 1.4)) continue;
      if (z < 0 || Math.abs(x) < 46) {
        // Preserve the planting sequence on unrelated roads and courtyards.
        for (let j = 0; j < (i % 5 === 0 ? 25 : 1); j++) c.rnd();
        continue;
      }
      c.tree(x, z, i % 5 === 0, 1.54);
    }
  if (!c.scene.userData.recordLot) {
    yanwuPalms(c);
    c.base = terrainHeight(yanwu.x, yanwu.z);
    fieldStand(c, (u, v, w, d, h) => walks(c).landing(c, u, v, w, d, c.base! + h));
    c.base = datum;
  }
  c.place();
  for (let i = 0; i < 34; i++) {
    const x = -704 + i * 3.03,
      z = -332 + Math.sin(i * 0.98) * 3;
    if (!c.game.solid(x, z, 1)) c.tree(x, z, i % 7 === 0, 1.7 + c.rnd() * 0.67);
  }
  for (let i = 0; i < 18; i++) {
    const x = -706 + i * 4,
      z = -209 + Math.sin(i) * 2;
    if (!c.game.solid(x, z, 1)) c.tree(x, z, false, 1.6 + c.rnd() * 0.66);
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 8; j++) {
      const x = -853 + s * (25 + j * 4),
        z = -697 - s * 12 - j * 1.7;
      if (!c.game.solid(x, z, 1)) c.tree(x, z, j % 3 === 0, 2.01);
    }
  waterfront(c);
  hills(c.scene);
}

function waterfront(c: Campus) {
  c.place(-232, 232, -0.412);
  for (let j = 0; j < 28; j++) {
    const x = j * 9 - 16;
    c.tree(x, 2.5, true, 1 + c.rnd() * 0.52);
    for (let k = 0; k < 3; k++)
      c.add(
        canopy,
        x + k * 2.7,
        0.74,
        0.52,
        4.98,
        2.42,
        1,
        k % 2 ? "#99ad72" : "#6d8856",
        k * 0.51,
      );
    if (j % 3 === 1) {
      c.add(post, x, 4.5, 5, 0.123, 9, 0.123, "#899399");
      c.box(x, 9, 4, 0.15, 0.1, 2.31, "#bcc4bf");
      c.box(x, 8.89, 2.87, 0.47, 0.27, 1.15, "#e6ede1");
      c.box(x, 5.34, 4.35, 0.038, 1.57, 1.32, "#be2825");
    }
    if (j % 4 === 1 || j % 5 === 2) parked(c, x, -3.19, j);
  }
  c.place();
  shoreline(c);
}
function shoreline(c: Campus) {
  woodedBank(c);
  for (let j = 0; j < 33; j++)
    c.add(
      round,
      -88 + j * 1.6,
      0,
      402 + Math.sin(j) * 7,
      1.8,
      1 + c.rnd() * 1.3,
      2.3,
      "#867867",
      j,
    );
}
function parked(c: Campus, x: number, z: number, i: number) {
  const body = ["#f2f1ee", "#456470", "#ca3a32", "#e2e4da", "#3a4149"][i % 5]!;
  c.box(x, 0.61, z, 4.34, 0.73, 1.94, body);
  c.box(x - 0.17, 1.11, z, 2.67, 0.67, 1.72, "#293845");
  c.box(x - 0.17, 1.49, z, 2.76, 0.104, 1.78, body);
  for (const s of [-1, 1]) {
    c.box(x + 1.51 * s, 1.16, z, 0.11, 0.84, 1.74, "#2f4853", 0, s * 0.43);
    c.box(x - 2.17, 0.79, z + s * 0.66, 0.083, 0.208, 0.398, "#dd3822");
    c.box(x - 0.12, 1.18, z + s * 0.87, 0.108, 0.52, 0.066, body);
    for (const side of [-1, 1])
      c.add(post, x + s * 1.39, 0.36, z + side * 0.92, 0.361, 0.26, 0.37, "#1d2024", 0, 0, 1.57);
  }
  c.solid(x, z, 4.37, 1.94, 1.5);
}
