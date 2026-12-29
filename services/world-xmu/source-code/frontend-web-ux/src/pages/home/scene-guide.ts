import { trainingFloor, trainingTour } from "./training-tour";
import { chemistryStart, chemistryTour } from "./chemistry-tour";
import { seafrontTour } from "./seafront-tour";
import { furongTour } from "./furong-tour";
export { stairStarts } from "./stair-starts";
import { studentTour } from "./student-tour";
import { auditoriumTour } from "./auditorium-tour";
import { eastSlope } from "./east-slope";
import { diningWalk } from "./dining-tour";
import { stationTour } from "./station-tour";
import { museumTour } from "./museum-tour";
import { housingScene } from "./haiyun-housing";
import { lawCourts } from "./law-courts-plan";
import { yanwuScene } from "./yanwu-plan";
import { fieldTour } from "./field-trip";
import { inscriptionTours } from "./inscription-tours";
import { fieldTours } from "./field-tours";
import { coastalTour } from "./coastal-tour";
import { haiyunPhaseStop } from "./haiyun-phase-stops";
import { haiyunApproach, haiyunLanes, haiyunRails } from "./haiyun-tour";
import { lingyunTour } from "./lingyun-tour";
import { sportScenes } from "./sport-scenes";
import { kindergartenScene } from "./kindergarten";
import { factoryScene } from "./jiannan-water";
import { climbingScene } from "./climbing";
import { huaqiaoScene } from "./huaqiao";
import { yifuScene } from "./yifu";
import { mailScene } from "./campus-mail";
import { nurseryScene } from "./nursery";
import { teachingScene } from "./zengcuoan-teaching";
import { haibinScene } from "./haibin-residences";
import { dananScene } from "./danan-kindergarten";
import { duskScenes } from "./dusk-scenes";
import { trailScenes } from "./trail-scenes";
import { streetScenes } from "./street-scenes";
import { natureScenes } from "./nature-scenes";
import { collegeScenes, type CollegeScene } from "./college-scenes";
import { postcardScenes } from "./postcard-scenes";
import { terrainHeight, tunnelFloor } from "./relief";
export { muralWalkPose, muralOffset, nearbyMuralAngle } from "./mural-tour";
import { muralTour, muralPicker, muralFocus } from "./mural-tour";
import { entranceView } from "./arts-plan";
import { artTour, artsPicker } from "./arts/tour";

export type GuidedScene = Pick<CollegeScene, "id" | "name" | "area" | "note" | "views"> &
  Partial<Pick<CollegeScene, "building">> & {
    aliases?: string[];
    fitPortrait?: boolean;
    // A multi-stop tour can pair a high photograph with its own entrance.
    chapters?: readonly {
      name: string;
      building: string;
      note: string;
      walk: number;
      // Minimum visible width in metres at the target, for groups of objects.
      span?: number;
      // Verified support, resolved against the loaded walk mesh before entering.
      level?: import("./walk-surfaces").Floor;
    }[];
  };

const groups = [
  { prefix: "college", label: "院系导览", list: collegeScenes },
  {
    prefix: "scene",
    label: "厦园风景",
    list: [
      ...postcardScenes,
      auditoriumTour,
      studentTour,
      ...natureScenes,
      ...duskScenes,
      ...trailScenes,
      kindergartenScene,
      ...sportScenes,
      ...fieldTours,
      ...inscriptionTours,
      fieldTour,
      yanwuScene,
      lawCourts,
      housingScene,
      dananScene,
      haibinScene,
      teachingScene,
      nurseryScene,
      mailScene,
      museumTour,
      stationTour,
      diningWalk,
      eastSlope,
      yifuScene,
      huaqiaoScene,
      climbingScene,
      factoryScene,
      muralTour,
      lingyunTour,
      coastalTour,
      furongTour,
      haiyunLanes,
      haiyunRails,
      haiyunApproach,
      seafrontTour,
      trainingTour,
      ...streetScenes,
    ],
  },
] as const;

const key = (prefix: string, entry: GuidedScene) => prefix + "-" + entry.id;
export const guideEntries = new Map(
  groups.flatMap(({ prefix, list }) =>
    list.map(
      (entry: GuidedScene, index) => [key(prefix, entry), { entry, list, prefix, index }] as const,
    ),
  ),
);

// A high viewpoint may be over a roof. Prefer the corresponding ground
// camera and let Game.teleport validate its footprint before walking.
export function walkFromScene(scene: GuidedScene, angle: number) {
  if (scene === chemistryTour) return chemistryStart(angle);
  if (scene.id === "art" && angle === 0)
    return [entranceView.point, entranceView.yaw, entranceView.pitch] as const;
  const chapter = scene.chapters?.[angle];
  const chosen = scene.views[chapter?.walk ?? angle] ?? scene.views[0]!;
  if (chapter?.level) {
    const [x, y, z, tx, ty, tz] = chosen;
    const pitch = Math.atan2(y - ty, Math.hypot(tx - x, tz - z));
    return [{ x, z }, Math.atan2(tx - x, z - tz), Math.min(0.28, Math.max(-0.36, pitch))] as const;
  }
  const floor =
    scene.id === muralTour.id
      ? () => tunnelFloor
      : scene.id === trainingTour.id
        ? trainingFloor
        : terrainHeight;
  const gap = ([x, y, z]: GuidedScene["views"][number]) => Math.abs(y - floor(x, z) - 1.7);
  const shot = gap(chosen) < 4 ? chosen : scene.views.reduce((a, b) => (gap(a) <= gap(b) ? a : b));
  // The two close-ups of the swans are above water. Start on the bank
  // from the wide view, still looking at the subject of the chosen shot.
  const [eyeX, , eyeZ] = scene.id === "swans" ? scene.views[0]! : shot;
  // The north lens looks across the retaining wall. Start on the plaza
  // with the directory walk, still looking at the recessed red frame.
  const { x, z } =
    scene.id === "film2" && angle === 1
      ? haiyunPhaseStop("seaside-N02")!.walk
      : { x: eyeX, z: eyeZ };
  const [, , , tx, ty, tz] = shot;
  const yaw = Math.atan2(tx - x, z - tz);
  const pitch = Math.atan2(floor(x, z) + 1.7 - ty, Math.hypot(tx - x, tz - z));
  return [{ x, z }, yaw, Math.min(0.28, Math.max(-0.36, pitch))] as const;
}

const el = (id: string) => document.getElementById(id)!;
export function sceneGuide(
  place: HTMLSelectElement,
  open: () => void,
  select: (n: number) => void,
  game: import("./game").Game,
) {
  const panel = el("sceneGuide");
  let picker: HTMLSelectElement | undefined;
  let collegePicker: HTMLSelectElement | undefined;
  let chemistry: ReturnType<typeof import("./chemistry-picker").chemistryPicker> | undefined;
  let selectedChapter: number | undefined;
  let loading = false;
  function close() {
    selectedChapter = undefined;
    chemistry?.hide();
  }
  function showChemistry(angle: number) {
    selectedChapter = angle;
    if (chemistry) return chemistry.display(angle);
    if (loading) return;
    loading = true;
    void import("./chemistry-picker")
      .then(({ chemistryPicker }) => {
        if (selectedChapter === undefined) return;
        chemistry = chemistryPicker(panel, select, game);
        chemistry.display(selectedChapter);
      })
      .catch(() => {
        // The ordinary lens arrows still reach every door without the chooser.
        if (selectedChapter !== undefined)
          el("sceneNote").textContent = "楼宇卡片暂时无法加载，可用取景箭头切换楼门。";
      })
      .finally(() => {
        loading = false;
      });
  }
  for (const { prefix, label, list } of groups) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const entry of list) group.append(new Option(entry.name, key(prefix, entry)));
    place.append(group);
    el(prefix + "Tour").onclick = () => {
      place.value = key(prefix, list[0]!);
      open();
    };
  }
  const step = (direction: number) => {
    const current = guideEntries.get(place.value);
    if (!current) return;
    const { prefix, list, index } = current;
    place.value = key(prefix, list[(index + list.length + direction) % list.length]!);
    select(0);
  };
  el("prevScene").onclick = () => step(-1);
  el("nextScene").onclick = () => step(1);
  return {
    close,
    requested(search: URLSearchParams) {
      for (const { prefix, list } of groups) {
        const request = search.get(prefix);
        const entry = list.find((item) => item.id === request || item.name === request);
        if (entry) return key(prefix, entry);
      }
    },
    display(angle: number) {
      const current = guideEntries.get(place.value);
      panel.hidden = !current;
      if (current?.entry === chemistryTour) showChemistry(angle);
      else close();
      const murals = current?.entry === muralTour;
      if (murals) {
        picker ??= muralPicker(panel, select);
        picker.value = String(angle);
        el("world").dataset.murals = "loading";
        el("world").dataset.selectedMural = String(muralFocus(angle));
      } else {
        delete el("world").dataset.selectedMural;
      }
      if (picker) picker.hidden = !murals;
      panel.toggleAttribute("data-murals", murals);
      const arts = current?.entry === artTour;
      if (arts) {
        collegePicker ??= artsPicker(panel, select);
        collegePicker.value = String(angle);
      }
      if (collegePicker) collegePicker.hidden = !arts;
      panel.toggleAttribute("data-arts", arts);
      if (!current) return;
      const { entry, list, index } = current;
      panel.dataset.angle = String(angle);
      el("sceneIndex").textContent = [entry.area, index + 1 + " / " + list.length].join("　");
      const content = entry.chapters?.[angle] ?? entry;
      el("sceneName").textContent = content.name;
      el("sceneBuilding").textContent = content.building ?? "";
      el("sceneNote").textContent = content.note;
      return content;
    },
  };
}
