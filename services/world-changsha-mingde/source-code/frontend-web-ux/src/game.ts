import { startTelemetry } from "@libraries/telemetry";
import "./world.css";
import { revisedGround } from "./edition";
import { diningArrival, staffDiningArea } from "./dining-places";
import { faceLibraryApproach, initial, jump, readSave, savedWalk, type State } from "./navigation";
import { visitSchool } from "./school-walk";
import { findPlace, gallery, type Place } from "./site";
import { culturalStops } from "./cultural-stops";
import { onSite, setStreets } from "./district/extent";

const boot = document.getElementById("boot")!;

async function loadState(restore: boolean, onEntry: () => void) {
  let raw: string | null, saved;
  try {
    raw = savedWalk(localStorage);
    saved = raw ? JSON.parse(raw) : undefined;
  } catch {
    return initial();
  }
  if (saved?.v === 1 && Number.isFinite(saved.x + saved.z) && !onSite(saved.x, saved.z)) {
    // Preserve cross-tab stamps when a campus link overrides a remote pose.
    // Only a real street resume needs that district's geometry and collision data.
    if (!restore)
      return (
        readSave(JSON.stringify({ ...saved, x: 172, z: -34, altitude: 0, flying: false })) ??
        initial()
      );
    setStreets((await import("./district/plan")).streetMap);
  }
  const resumed = readSave(raw);
  if (restore && resumed && faceLibraryApproach(resumed, saved)) onEntry();
  return resumed ?? initial();
}

type Travel = { place?: Place; walk?: boolean };

// A link to an elevation sheet also works on a device without WebGL. Only
// opening the campus should bring in the renderer, models and saved district.
async function review(st: State, sheet: Place) {
  const { panels } = await import("./panels");
  const target = await new Promise<Travel>((resolve) => {
    const dialogs = panels(st, {
      exit(place, walk) {
        dialogs.dispose();
        resolve({ place, walk });
      },
    });
    document.body.classList.add("review");
    dialogs.album(sheet);
    boot.remove();
    performance.mark("mingde-interactive");
    startTelemetry("world-changsha-mingde", ["/"]);
  });
  document.body.classList.remove("review");
  document.body.append(boot);
  return target;
}

export async function run() {
  const params = new URLSearchParams(location.search);
  const key = params.get("gate") === "east" ? "gate" : params.get("gate") || params.get("place");
  const dining = key ? diningArrival(key) : undefined;
  let requested =
    visitSchool(key, Number(params.get("floor")), params.get("wing"), Number(params.get("room"))) ??
    findPlace(key);
  let arrival: { place: Place; area: string } | undefined;
  const spot = params.get("spot");
  // Keep the saved shuren viewpoint. Resolve the inscription itself via
  // the atlas, which locates both spellings in the clock tower.
  const landmark = culturalStops.find((p) => p.id === key || p.name === key);
  if (landmark && !params.has("angle")) {
    requested = spot ? (await import("./photo-spots")).arrivalAt(landmark, spot) : landmark;
    arrival = {
      place: requested,
      area:
        landmark.zone === "north"
          ? "湖畔"
          : landmark.zone === "west"
            ? "运动区"
            : landmark.id === "poem"
              ? "生活区"
              : "东广场",
    };
  } else if (spot && requested && (key === "lake" || key === "gate") && !params.has("angle")) {
    const point = (await import("./photo-spots")).arrivalAt(requested, spot);
    if (point !== requested) {
      requested = point;
      arrival = { place: point, area: key === "gate" ? "书香路" : "屈子湖" };
    }
  }
  if (key === "basketball" && !params.has("angle"))
    requested = (await import("./field-plan")).courtside;
  if (key === "terrace") requested = (await import("./field-plan")).platform;
  if (key === "gym-court") requested = (await import("./hall-directory")).indoorCourt;
  if (key?.startsWith("hall-"))
    requested = (await import("./hall-directory")).hallEntrances.find((p) => p.id === key);
  let walkTo: Place | undefined;
  const route = params.get("route");
  if (!key && route && !params.has("sheet") && !params.has("land") && !params.has("fly")) {
    const trip = (await import("./trails")).trailTrip(route, params.get("reverse") === "1", true);
    if (trip) {
      requested = trip.start;
      walkTo = trip.dest;
      arrival = { place: trip.start, area: "校园导览" };
    }
  }
  if (key === "covered-walk") {
    const trip = await import("./covered-tour");
    requested = trip.departure;
    walkTo = trip.lunch;
  } else if (key === "lake-walk" || key === "lake-ramp") {
    const trip = await import("./lake-tour");
    requested = trip.departure;
    walkTo = trip.lakesideWalk(key === "lake-ramp");
  }
  if (key && !walkTo && ((!dining && !requested) || params.has("angle"))) {
    const { locateArrival } = await import("./atlas/catalog");
    const atlasArrival = locateArrival(key, params.get("angle"));
    if (atlasArrival) {
      requested = atlasArrival.place;
      arrival = atlasArrival;
    }
  }
  if (dining && !arrival) {
    arrival = dining;
    requested = dining.place;
  }
  if (key === gallery.id) {
    requested = gallery;
    arrival = { place: gallery, area: "教学区" };
  }
  if (
    requested &&
    !arrival &&
    (key === "gym" ||
      key === "terrace" ||
      key === "gym-court" ||
      key === "basketball" ||
      key?.startsWith("hall-"))
  )
    arrival = { place: requested, area: requested.zone === "west" ? "运动区" : "校园" };
  const sheet = findPlace(params.get("sheet"));
  let target: import("./landing").Landing | undefined;
  let notice = revisedGround && requested?.id === "staff-dining" ? staffDiningArea : undefined;
  if (!key && !sheet && (params.has("land") || params.has("fly"))) {
    const { readTarget, resolveTarget } = await import("./landing");
    const point = readTarget(params);
    if (point) target = await resolveTarget(point);
    if (!target || !point) notice = "落点不可用，已保留原位置";
    else if (Math.hypot(target.x - point.x, target.z - point.z) > 0.05)
      notice = "附近有遮挡，已移到最近的空地";
    else notice = target.flying ? "已飞到所选位置 · F 降落" : "已到达所选落点";
  }
  const st = await loadState(!target && !requested && !sheet?.sheet, () => {
    notice = "图书馆南门在东侧，已转向入口方向";
  });
  if (target) Object.assign(st, target);
  if (requested) jump(st, requested);
  if (params.has("time")) st.dusk = params.get("time") === "dusk";
  let save = !!requested || !!target;
  if (sheet?.sheet) {
    const { place, walk } = await review(st, sheet);
    if (place) {
      if (walk) walkTo = place;
      else {
        jump(st, place);
        save = true;
      }
      const url = new URL(location.href);
      url.pathname = "/";
      for (const key of ["place", "spot", "floor", "wing", "room", "view", "time"])
        url.searchParams.delete(key);
      history.replaceState(null, "", url);
    }
  }
  await (await import("./scene")).startWalk(st, save, walkTo, arrival, notice);
}
