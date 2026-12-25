// Used both by the entry module and by the head's conditional model preloads.
// An unknown or empty study falls through to the normal walk.
export const studyKeys: readonly string[] = ["bars", "track", "shuren", "lake", "grove"];
// The only grove view entirely outside the lakeside frustum.
export const eastWallSpot = "east-wall";
