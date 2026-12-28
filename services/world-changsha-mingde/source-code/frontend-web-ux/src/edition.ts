// The campus frame is shared. Date only the two sides of the field. The initial
// published layout remains available as a model comparison without a date.
const selection = typeof location === "undefined" ? null : new URLSearchParams(location.search);
const choice = selection?.get("edition");
export const originalPlan = choice === "plan";
export const beforeStand = choice === "2012";
export const earlyBend = beforeStand || choice === "memory";
export const laterBend = !originalPlan && !earlyBend;
export const edition = originalPlan ? "plan" : beforeStand ? "2012" : earlyBend ? "memory" : "";
export const arcadeRevision = 8;
export const northCourtRevision = 9;
export const flagWallRevision = 10;
export const galleryRevision = 11;
export const treeRevision = 12;
// The north gallery rails and the recessed walls of the track annex share this save format.
export const entryWallsRevision = 13;
export const poetryWallRevision = 14;
// Ground 8 is the playable survey prior to the two corrected alignments.
// It has its own saves. A dated field or original plan takes precedence.
export const previousGround = laterBend && selection?.get("ground") === "8";
export const revisedGround = laterBend && !previousGround;
export const alignedLibraryEntry = "south-entry-1";
// Keep the explicit comparison URL and its saves isolated. Ordinary links
// to the current campus use the relocated south door without a query.
export const libraryTrial = laterBend && selection?.get("library") === alignedLibraryEntry;
export const libraryEntryRevision = revisedGround || libraryTrial ? alignedLibraryEntry : undefined;
export const interiorCollisionRevision = revisedGround ? 1 : undefined;
export const sizhenRoofRevision = revisedGround ? 1 : undefined;
export const libraryEntryQuery = libraryTrial ? "&library=" + alignedLibraryEntry : "";
export const landscapeRevision = originalPlan
  ? 1
  : edition
    ? 3
    : previousGround
      ? arcadeRevision
      : poetryWallRevision;
export const editionQuery =
  (edition ? "&edition=" + edition : previousGround ? "&ground=8" : "") + libraryEntryQuery;

export const returnToCampus = editionQuery ? "/?" + editionQuery.slice(1) : "/";
export const whiteModelURL = "/white.html" + returnToCampus.slice(1);
export const editionName = originalPlan
  ? "初版模型"
  : beforeStand
    ? "2012 年西侧树带"
    : earlyBend
      ? "早期南弯道 · 2016 年"
      : previousGround
        ? "北院与四箴堂 · 旧地面"
        : "航拍复原";
