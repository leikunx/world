import { isUnverifiedBuildingName } from "./numbered-building-name";

type SiteIdentity = { key: string; name: string };

const mingpeiWest = {
  displayName: "明培体育馆西侧楼外",
  aliases: ["明培馆西侧楼外", "王清明游泳馆东北侧楼外"],
  hint: "游戏中位于明培体育馆西侧、王清明游泳馆东北侧，楼外可见雨棚和深色门。楼名待核。",
} as const;

export function numberedBuildingReference(site: SiteIdentity) {
  // The game outline lies west of b380564 and northeast of b380561.
  // This is an exterior reference while the building's name is unverified.
  if (site.key === "osm-1213243560" && isUnverifiedBuildingName(site)) return mingpeiWest;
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
