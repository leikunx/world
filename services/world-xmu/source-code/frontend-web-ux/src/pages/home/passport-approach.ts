import type { Site } from "../../../../backend-service/social-sites";
import { chemistryLinkFooting } from "./chemistry-link-status";
import type { Game } from "./game";
import { canteen } from "./nanguang-plan";
import { nanguangTrailArea } from "./nanguang-trail";
import { isArchivalNumberedBuilding } from "./numbered-building-presentation";
import { campusBank, campusBankAt } from "./public-places";
import { sanjiaPlazaStopId } from "./sanjia-plaza";
import { atSanjiaPlaza } from "./sanjia-plaza-location";

const canteenKey = "b382450";
const stairKey = "nanguang-garden";
const plazaKey = "stop-" + sanjiaPlazaStopId;

const referenceKeys = new Set(["p389945", "p389973"]);
export function isPassportReference(key: string | number | undefined) {
  return typeof key === "string" && (referenceKeys.has(key) || !!campusBank(key));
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
  game: Pick<Game, "subject" | "footSupport" | "walkingOnGround" | "underground">,
  nearby: Site[],
  focus?: string,
  reference = false,
): { sites: Site[]; preferred?: Site } {
  if (reference || isPassportReference(focus)) return { sites: [] };

  const { x, z } = game.subject;
  const onFoot = game.walkingOnGround && !game.underground;
  const support = onFoot ? game.footSupport : undefined;
  const supported = !!support?.floor;
  const outdoor = onFoot && !supported;
  if (onFoot && (campusBankAt(x, z) || chemistryLinkFooting(game.subject, support)))
    return { sites: [] };

  const stairs = outdoor && !!nanguangTrailArea(x, z);
  const plaza = outdoor && atSanjiaPlaza(x, z);
  const dining = onFoot && atCanteen(x, z, supported);
  if (stairs) {
    // The walkable foot path is behind Furong 1, away from its doors.
    const stamp = nearby.find(({ key }) => key === stairKey);
    return stamp ? { sites: [stamp], preferred: stamp } : { sites: [] };
  }

  const sites = nearby.filter(
    (site) =>
      !isArchivalNumberedBuilding(site) &&
      (site.key !== canteenKey || dining) &&
      (site.key !== plazaKey || plaza),
  );
  const local = plaza ? plazaKey : dining ? canteenKey : undefined;
  return { sites, preferred: local ? sites.find(({ key }) => key === local) : undefined };
}
