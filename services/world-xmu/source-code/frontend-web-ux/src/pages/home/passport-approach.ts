import { isHaiyunEastStamp, haiyunEastStampAt } from "./haiyun-east-stamps";
import { haiyunWestStampAt, isHaiyunWestStamp } from "./haiyun-west-stamps";
import { requiresExteriorDiscovery } from "./exterior-discovery";
import { isHaiyunWingStamp, haiyunWingStampAt } from "./haiyun-wing-stamps";
import { isNorthStamp, northStampAt } from "./north-stamps";
import { haiyunStudentApproach, haiyunStudentKey } from "../../../../backend-service/landmarks";
import { legacySites, metres, siteById, type Site } from "../../../../backend-service/social-sites";
import { chemistryLinkFooting } from "./chemistry-link-status";
import { haiyunBlockLocationAt, haiyunBlockReference } from "./haiyun-block-presentation";
import {
  haiyunCampusGateStampApproach,
  haiyunCampusGateStampKey,
} from "./haiyun-campus-gate-stamp";
import { atNorthGate } from "./haiyun-gate-location";
import { furongEastGateAt, furongEastGatePlace } from "./furong-east-gate";
import type { Game } from "./game";
import { canteen } from "./nanguang-plan";
import { nanguangTrailArea } from "./nanguang-trail";
import { isArchivalNumberedBuilding } from "./numbered-building-presentation";
import { campusBank, campusBankAt, campusMarket, campusMarketAt } from "./public-places";
import { sanjiaPlazaStopId } from "./sanjia-plaza";
import { atSanjiaPlaza } from "./sanjia-plaza-location";
import { shijingHomeApproach } from "./shijing-homes";
import { tunnelFacilityCard } from "./tunnel-facilities";
import { furongTunnelLandmarkId } from "./tunnel-progress";

const canteenKey = "b382450";
const stairKey = "nanguang-garden";
const plazaKey = "stop-" + sanjiaPlazaStopId;
export const furongTunnelPassportKey = legacySites[furongTunnelLandmarkId];
const furongFrontageKeys = new Set(["b389931", "b389938", "b389942"]);

const referenceKeys = new Set([
  "p389945",
  "p389973",
  furongEastGatePlace.key,
  "g-north",
  "p1585150",
  "p396366",
]);
export function isPassportReference(key: string | number | undefined) {
  if (typeof key !== "string") return false;
  if (referenceKeys.has(key) || campusBank(key) || campusMarket(key) || tunnelFacilityCard(key))
    return true;
  const site = siteById(key);
  return !!site && isArchivalNumberedBuilding(site);
}

export function passportArrivalSite(arrival: string | number, nearby: Site[], preferred?: Site) {
  if (isPassportReference(arrival)) return;
  const key = typeof arrival === "string" ? arrival : legacySites[arrival];
  const site = arrival === -1 ? (preferred ?? nearby[0]) : key && siteById(key);
  return site && !requiresExteriorDiscovery(site.key) && nearby.includes(site) ? site : undefined;
}

const cos = Math.cos(canteen.yaw);
const sin = Math.sin(canteen.yaw);
function atCanteen(x: number, z: number, supported: boolean) {
  const dx = x - canteen.x;
  const dz = z - canteen.z;
  const u = dx * cos - dz * sin;
  const v = dx * sin + dz * cos;
  if (supported) return Math.abs(u) < canteen.width / 2 && v >= -43.31 && v < 0;
  // The directory stops ten metres in front of the east doors.
  if (v < 0 || v > 11.7) return false;
  return (
    Math.abs(u) <= canteen.half + 1 ||
    (u >= canteen.rampStart && u < -canteen.half && v <= canteen.bottom)
  );
}

export function passportCandidates(
  game: Game,
  nearby: Site[],
  focus?: string,
  reference = false,
): { sites: Site[]; preferred?: Site } {
  if (reference || isPassportReference(focus)) return { sites: [] };

  if (game.underground) {
    // The west-portal passport keeps its existing server-verified range.
    const stamp = game.walkingOnGround && nearby.find(({ key }) => key === furongTunnelPassportKey);
    return stamp ? { sites: [stamp], preferred: stamp } : { sites: [] };
  }

  const { x, z } = game.subject;
  if (atNorthGate(x, z)) return { sites: [] };

  const onFoot = game.walkingOnGround;
  const support = onFoot ? game.footSupport : undefined;
  const supported = !!support?.floor;
  const outdoor = onFoot && !supported;
  if (
    onFoot &&
    (campusBankAt(x, z) ||
      campusMarketAt(x, z) ||
      (outdoor && furongEastGateAt(x, z)) ||
      chemistryLinkFooting(game.subject, support))
  )
    return { sites: [] };

  const north =
    outdoor && game.view !== undefined && nearby.some((s) => isNorthStamp(s.key))
      ? northStampAt(x, z, game.view)
      : undefined;
  if (north) {
    const sites = nearby.filter(
      ({ key }) => key === north || (north === "north-2" && key === "haiyun-housing"),
    );
    return {
      sites,
      preferred:
        sites.find((s) => s.key === focus) ?? sites.find((s) => s.key === north) ?? sites[0],
    };
  }

  const stairs = outdoor && !!nanguangTrailArea(x, z);
  const plaza = outdoor && atSanjiaPlaza(x, z);
  const dining = onFoot && atCanteen(x, z, supported);
  const student = outdoor && haiyunStudentApproach(x, z);
  const gate =
    outdoor && haiyunCampusGateStampApproach(x, z) ? haiyunCampusGateStampKey : undefined;
  const east =
    outdoor && nearby.some(({ key }) => isHaiyunEastStamp(key))
      ? haiyunEastStampAt(game)
      : undefined;
  const west =
    outdoor && nearby.some(({ key }) => isHaiyunWestStamp(key))
      ? haiyunWestStampAt(game)
      : undefined;
  const station = outdoor
    ? nearby.find((site) => site.key === "p389913" && metres(site, { x, z, y: game.height }) === 0)
    : undefined;
  const block =
    outdoor && nearby.some(({ key }) => haiyunBlockReference(key))
      ? haiyunBlockLocationAt(game)?.key
      : undefined;
  const wing =
    onFoot && nearby.some(({ key }) => isHaiyunWingStamp(key))
      ? haiyunWingStampAt(x, z)
      : undefined;
  const discovered =
    game.exteriorDiscovery &&
    game.relocations !== undefined &&
    nearby.some((site) => requiresExteriorDiscovery(site.key))
      ? game.exteriorDiscovery.keyAt({
          subject: game.subject,
          walkingOnGround: onFoot,
          footSupport: support,
          underground: game.underground,
          relocations: game.relocations,
        })
      : undefined;
  if (stairs) {
    // The walkable foot path is behind Furong 1, away from its doors.
    const stamp = nearby.find(({ key }) => key === stairKey);
    return stamp ? { sites: [stamp], preferred: stamp } : { sites: [] };
  }

  const porch = outdoor ? shijingHomeApproach(x, z) : undefined;
  const frontage = porch && furongFrontageKeys.has(porch.key) ? porch.key : undefined;
  const atStampApproach = (site: Site) => metres(site, { x, z, y: game.height }) === 0;
  const sites = nearby.filter(
    (site) =>
      !isNorthStamp(site.key) &&
      (!requiresExteriorDiscovery(site.key) || site.key === discovered) &&
      (!isHaiyunWingStamp(site.key) || site.key === wing) &&
      (site.key !== "p389913" || site === station) &&
      (!isHaiyunEastStamp(site.key) || (site.key === east && atStampApproach(site))) &&
      (!isHaiyunWestStamp(site.key) || (site.key === west && atStampApproach(site))) &&
      (isHaiyunWestStamp(site.key) ||
        !haiyunBlockReference(site.key) ||
        (site.key === block && atStampApproach(site))) &&
      (site.key !== "b390018" || atStampApproach(site)) &&
      site.key !== furongTunnelPassportKey &&
      !tunnelFacilityCard(site.key) &&
      (site.key !== haiyunStudentKey || student) &&
      (site.key !== haiyunCampusGateStampKey || site.key === gate) &&
      !isArchivalNumberedBuilding(site) &&
      (!furongFrontageKeys.has(site.key) || site.key === frontage) &&
      (site.key !== canteenKey || dining) &&
      (site.key !== plazaKey || plaza),
  );
  const local =
    discovered ??
    wing ??
    gate ??
    station?.key ??
    east ??
    west ??
    block ??
    (plaza ? plazaKey : dining ? canteenKey : frontage);
  const preferred = student && (!focus || focus === haiyunStudentKey) ? haiyunStudentKey : local;
  return { sites, preferred: sites.find(({ key }) => key === preferred) };
}
