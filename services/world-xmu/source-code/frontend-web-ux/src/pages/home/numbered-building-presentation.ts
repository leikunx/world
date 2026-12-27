import { isUnverifiedBuildingName } from "./numbered-building-name";

type SiteIdentity = { key: string; name: string };
type ExteriorReference = {
  displayName: string;
  aliases: readonly string[];
  hint: string;
  locationOnly?: true;
};

const references: Readonly<Partial<Record<string, ExteriorReference>>> = {
  // West of Mingpei Gymnasium and northeast of Wang Qingming Swimming Hall.
  "osm-1213243560": {
    displayName: "明培体育馆西侧楼外",
    aliases: ["明培馆西侧楼外", "王清明游泳馆东北侧楼外"],
    hint: "游戏中位于明培体育馆西侧、王清明游泳馆东北侧，楼外可见雨棚和深色门。楼名待核。",
  },
  // The model roofs are distinct, and both outlines lie northeast of the same road.
  "osm-409154038": {
    displayName: "演武片区 · 路边红顶楼外",
    aliases: ["路边红顶楼", "演武红顶楼外"],
    hint: "游戏里可在林坡车道旁看到红顶，浅色平顶楼在它西北侧。楼名待核，只作楼外位置参考。",
    locationOnly: true,
  },
  "osm-1110997838": {
    displayName: "红顶楼西北侧 · 浅色平顶楼外",
    aliases: ["演武浅色平顶楼外", "红顶楼西北侧"],
    hint: "游戏里，沿同一段林坡道路可看到红顶楼西北侧的浅色平顶。现有参考点在窗墙和绿篱旁，楼名与正门位置待核。",
    locationOnly: true,
  },
};

export function numberedBuildingReference(site: SiteIdentity) {
  const reference = references[site.key];
  return reference && isUnverifiedBuildingName(site) ? reference : undefined;
}

export function isLocationOnlyNumberedBuilding(site: SiteIdentity) {
  return numberedBuildingReference(site)?.locationOnly === true;
}

export function passportSiteName(site: SiteIdentity) {
  return numberedBuildingReference(site)?.displayName ?? site.name;
}

export function numberedBuildingLocation(site: SiteIdentity) {
  if (!isUnverifiedBuildingName(site)) return undefined;
  return numberedBuildingReference(site)?.displayName ?? site.name.slice(0, 2) + "片区楼外";
}

export function passportCollection<T extends SiteIdentity>(
  sites: readonly T[],
  marks: ReadonlyMap<string, unknown> | ReadonlySet<string>,
) {
  const main: T[] = [];
  const references: T[] = [];
  let mainCollected = 0;
  let referenceCollected = 0;
  for (const site of sites) {
    if (isUnverifiedBuildingName(site)) {
      references.push(site);
      if (marks.has(site.key)) referenceCollected++;
    } else {
      main.push(site);
      if (marks.has(site.key)) mainCollected++;
    }
  }
  return { main, references, mainCollected, referenceCollected };
}
