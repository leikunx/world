import { archAxis, teachingPoint } from "./zengcuoan-plan";

export const teachingMeetingKey = "teaching-arch-meeting";

// The two drums frame the passage on this axis. The review's walking pose
// under the arch is clear of the outside bicycle racks and the inside pier.
export const teachingMeeting = {
  ...teachingPoint(archAxis, 11),
  entrance: teachingPoint(archAxis, 5.5),
  pitch: 0.01,
  surface: "ground",
} as const;
