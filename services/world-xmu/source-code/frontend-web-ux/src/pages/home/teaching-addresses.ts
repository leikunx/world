import type { Place } from "./campus-index";
import type { WalkTarget } from "./game";
import { teachingMeeting, teachingMeetingKey } from "./teaching-meeting";

const teachingKey = "b390034";
const access = {
  label: "教学楼 · 一层双塔穿廊",
  hint: "从学生公寓西门进入，沿广场铺地向东绕开自行车架，在两座白塔之间的穿廊下见。楼顶题字为「厦大学生公寓」。",
};

export const teachingArchPlace = {
  key: teachingMeetingKey,
  name: "双塔穿廊会合点",
  kind: "会合点",
  x: teachingMeeting.x,
  z: teachingMeeting.z,
  walk: [teachingMeeting.x, teachingMeeting.z],
  look: [teachingMeeting.entrance.x, teachingMeeting.entrance.z],
  pitch: teachingMeeting.pitch,
  aliases: [
    "双塔",
    "双圆塔",
    "白塔穿廊",
    "双塔下见",
    "双塔穿廊下",
    "公寓双塔",
    "海韵学生公寓双塔",
    "教学楼双塔",
    "厦大学生公寓题字",
  ],
  access,
  noStamp: true,
  origin: { label: "厦大校图 · 教学楼", url: "https://map.xmu.edu.cn/#/detail/fireBound/390034" },
  view: "?scene=haiyun-courts&angle=1",
  related: { key: teachingKey, label: "查看曾厝垵学生公寓教学楼" },
} satisfies Place;

export function teachingAddressPlace(place: Place): Place | undefined {
  if (place.key !== teachingKey) return;
  return {
    ...place,
    aliases: [...new Set([...(place.aliases ?? []), "097", "曾厝垵学生公寓教学楼（分馆）"])],
    related: { key: teachingMeetingKey, label: "到双塔穿廊会合" },
  };
}

export function teachingAddressTarget(place: Place): WalkTarget | undefined {
  if (place.key !== teachingMeetingKey) return;
  const arrivalHint = "在穿廊下会合。沿南廊可去教学楼楼梯。";
  return {
    ...teachingMeeting,
    key: teachingMeetingKey,
    name: teachingArchPlace.name,
    arrivalHint,
    reference: { label: access.label, hint: arrivalHint, hideStamp: true },
  };
}

// The area and its three meeting choices precede individual dormitories for
// broad apartment searches. Building, gate and photo queries keep their ranks.
const meetingKeys = ["stop-17", "b392915", "g-apartments-west", teachingMeetingKey] as const;
const meetingQueries = new Set(["学生公寓", "海韵学生公寓", "海韵公寓"]);
export function haiyunMeetingKeys(query: string): readonly string[] | undefined {
  if (meetingQueries.has(query)) return meetingKeys;
}
