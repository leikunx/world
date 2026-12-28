import { haiyunWestDescription } from "./haiyun-west-descriptions";
import { haiyunWestStampAt } from "./haiyun-west-stamps";
import { haiyunEdgeLocationAt } from "./numbered-building-presentation";
import { haiyunEastLocationAt } from "./haiyun-east-descriptions";
import { haiyunAcademicLocation } from "./haiyun-academic-address";
import { haiyunBlockLocationAt } from "./haiyun-block-presentation";
import { haiyunIndoorLocation } from "./haiyun-indoor-location";
import { haiyunWingStampAt, isHaiyunWingStamp } from "./haiyun-wing-stamps";
import { haiyunWingForKey } from "./haiyun-wings";
import { teachingPassageHint } from "./teaching-passage";
import { xiliLandingHint } from "./xili-landing";
import { haiyunLocation, teachingFrontLocation } from "./haiyun-location";
import { xiliGateStatusAt } from "./xili-approach";
import { furongTunnelGateHint } from "./furong-tunnel-gate";
import { shijingHomeApproach } from "./shijing-homes";
import { campusBank, campusBankAt } from "./public-places";
import { bankCampusGuide, bankCampusGuideAt } from "./bank-campus-guide";
import { collegeThresholdVisit } from "./college-thresholds";
import { furongHomeAt, furongHomeVisit } from "./furong-homes";
import { furongOneDoorAt, furongOneDoor, furongOneKey } from "./furong-one";
import { nanguangHomeAt, nanguangHomeVisit } from "./nanguang-homes";
import { fengyuArrival, fengyuArrivalAt } from "./fengyu-arrivals";
import { dongyuanAt, dongyuanVisit } from "./dongyuan-fronts";
import { chowAt, chowVisit } from "./chow-institute";
import { economicsVisit, economicsAt, economicsHint, economicsName } from "./economics-front";
import { oldHallName, oldHallAt, oldHallVisit, oldHallHint } from "./old-halls-front";
import { sportsName, sportsApproach, sportsVisit } from "./sports-front";
import { taiwanKey, taiwanHint, taiwanName, taiwanFrontAt, taiwanVisit } from "./taiwan-front";
import { hallKey } from "./chemistry-plan";
import { chemistryApproach, chemistryFronts, chemistryWalk } from "./chemistry-fronts";
import { luApproach, luKey, luName, luVisit } from "./lu-approach";
import { fengtingFrontAt, fengtingFronts, fengtingReferenceKey } from "./fengting-front";
import { lingyunFrontAt, lingyunFronts } from "./lingyun-front";
import { jingxianFrontAt, jingxianFronts } from "./jingxian-front";
import { yifuFront, yifuWalk, yifuApproach } from "./yifu-approach";
import { keliKey, keliWalk, keliApproach } from "./keli-approach";
import { courtyardGateAt, courtyardGatePlaces } from "./courtyard-gates";
import { laneFrontAt, laneFronts } from "./lane-front";
import { lingfengFrontAt, lingfengFronts } from "./lingfeng-front";
import {
  dananKindergartenKey,
  kindergartenApproach,
  kindergartenForecourt,
} from "./kindergarten-approach";
import { policeApproach, policeKey, policeName, policeWalk } from "./police-approach";

// Read the porch schedule when the district or its directory is loaded.
// The gate-only HUD needs neither the full fences nor the porch geometry.
export const districtFronts = {
  homes: {
    ...laneFronts,
    ...lingfengFronts,
    ...jingxianFronts,
    ...lingyunFronts,
    ...fengtingFronts,
  },
  gates: courtyardGatePlaces,
  directionOnly: fengtingReferenceKey,
  haiyunLocation,
  teachingFrontLocation,
  haiyunIndoorLocation,
  haiyunAcademicLocation,
  haiyunEastLocationAt,
  haiyunEdgeLocationAt,
  haiyunBlockLocationAt,
  haiyunWestLocationAt(game: Parameters<typeof haiyunWestStampAt>[0]) {
    const ref = haiyunWestDescription(haiyunWestStampAt(game));
    if (ref) return { key: ref.key, name: ref.displayName, hint: ref.access.hint };
  },
  haiyunWingStampAt,
  haiyunWingForKey,
  isHaiyunWingStamp,
  teachingPassageHint,
  xiliLandingHint,
  xiliGateStatusAt,
  furongTunnelGateHint,
  shijingHomeApproach,
  bank: campusBank,
  bankAt: campusBankAt,
  bankGuide: bankCampusGuide,
  bankGuideAt: bankCampusGuideAt,
  name(key: string) {
    if (key === furongOneKey) return "芙蓉1";
    const south = furongHomeVisit(key) ?? nanguangHomeVisit(key) ?? fengyuArrival(key);
    if (south) return south.name;
    if (key === taiwanKey) return taiwanName;
    const sport =
      sportsName(key) ??
      oldHallName(key) ??
      economicsName(key) ??
      chowVisit(key)?.name ??
      dongyuanVisit(key)?.name;
    if (sport) return sport;
    if (key === luKey) return luName;
    const chemistry = chemistryFronts.find((site) => site.key === key);
    if (chemistry) return chemistry.name;
    if (key === yifuFront.key) return yifuFront.name;
    if (key === keliKey) return "克立楼";
    if (key === policeKey) return policeName;
    if (key === dananKindergartenKey) return "厦大幼儿园（大南）";
    return this.gates.find((gate) => gate.key === key)?.name;
  },
  galleryHome(x: number, z: number) {
    if (x > -360 && x < -310 && z > -115 && z < -10) return furongHomeAt(x, z);
    if (x > -490 && x < -385 && z > -126 && z < 0) return nanguangHomeAt(x, z);
  },
  at(x: number, z: number) {
    if (x > -360 && x < -310 && z > -115 && z < -10) return this.galleryHome(x, z);
    if (x > -650 && x < -385 && z > -126 && z < 26)
      return this.galleryHome(x, z) ?? furongOneDoorAt(x, z) ?? fengyuArrivalAt(x, z);
    if (x > -365 && x < -274 && z > -293 && z < -170) {
      const east = dongyuanAt(x, z);
      if (east) return east;
    }
    if (x < -980)
      return (
        economicsAt(x, z) ??
        chowAt(x, z) ??
        taiwanFrontAt(x, z) ??
        oldHallAt(x, z) ??
        sportsApproach(x, z) ??
        luApproach(x, z) ??
        chemistryApproach(x, z)
      );
    const lingyun = lingyunFrontAt(x, z);
    if (lingyun) return lingyun.key;
    if (x < -665 || x > -350 || z < -850 || z > -340) return;
    const porch = jingxianFrontAt(x, z);
    if (porch) return porch.key;
    if (z > -570) {
      const near =
        courtyardGateAt(x, z)?.key ??
        yifuApproach(x, z) ??
        keliApproach(x, z) ??
        fengtingFrontAt(x, z)?.key;
      if (near) return near;
    }
    if (Math.hypot(x - kindergartenForecourt.x, z - kindergartenForecourt.z) < 6.9)
      return dananKindergartenKey;
    return (
      policeApproach(x, z) ??
      laneFrontAt(x, z)?.key ??
      lingfengFrontAt(x, z)?.key ??
      courtyardGateAt(x, z)?.key
    );
  },
  hint(key: string) {
    if (key === furongOneKey) return furongOneDoor.access.hint;
    const south = furongHomeVisit(key) ?? nanguangHomeVisit(key) ?? fengyuArrival(key);
    if (south) return south.access.hint;
    if (key === taiwanKey) return taiwanHint;
    if (key === hallKey) return "化学报告厅 · 长梯通往室外平台 · 仅外观";
    const old =
      oldHallHint(key) ??
      economicsHint(key) ??
      chowVisit(key)?.access.hint ??
      dongyuanVisit(key)?.access.hint;
    if (old) return old;
    const sport = sportsVisit(key);
    if (sport) return sportsName(key) + " · " + sport.access.hint;
    if (key === luKey) return "卢嘉锡楼 · 楼外可登短阶，玻璃门关闭";
    const chemistry = chemistryFronts.find((site) => site.key === key);
    if (chemistry) return chemistry.name + " · 楼外 · 仅外观";
    if (key === fengtingReferenceKey) return "丰庭6 · 方向参考，独立入口待核";
    if (key === policeKey) return "大学路派出所 · 挡墙旁为校图位置标识，游戏内仅可查看外观";
    if (key === dananKindergartenKey) return "园门外 · 沿浅色铺地穿过红柱回到街边";
    return this.gates.find((gate) => gate.key === key)?.access?.hint;
  },
  visit(key: string) {
    const home = furongHomeVisit(key);
    if (home) return home;
    const school = collegeThresholdVisit(key);
    if (school) return school;
    const west =
      taiwanVisit(key) ??
      oldHallVisit(key) ??
      sportsVisit(key) ??
      economicsVisit(key) ??
      chowVisit(key) ??
      dongyuanVisit(key);
    if (west) return west;
    if (key === luKey) return luVisit(key);
    const front = chemistryWalk(key);
    if (front)
      return {
        ...front,
        access: {
          label: "楼外 · 仅外观",
          hint:
            key === hallKey
              ? "从棕榈之间登上长梯，到平台右转可走二层连廊，尽头请原路折返。玻璃门关闭。"
              : "朝绿色导览牌走到雨棚下。游戏内暂未开放室内。",
        },
      };
    const lobby = yifuWalk(key);
    if (lobby)
      return {
        ...lobby,
        access: { label: "大堂外", hint: "面向金字楼名和玻璃门，游戏内大堂暂未开放。" },
      };
    const porch = keliWalk(key);
    if (porch)
      return {
        walk: [porch.x, porch.z],
        look: [porch.entrance.x, porch.entrance.z],
        pitch: porch.pitch,
        access: { label: "临街门廊", hint: "可在楼外查看临街门廊，游戏内暂未开放室内。" },
      };
    return policeWalk(key) ?? kindergartenApproach(key);
  },
};
