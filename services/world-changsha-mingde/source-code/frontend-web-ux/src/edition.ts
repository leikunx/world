// The campus frame is shared. Date only the two sides of the field. The initial
// published layout remains available as a model comparison without a date.
const choice =
  typeof location === "undefined" ? null : new URLSearchParams(location.search).get("edition");
export const originalPlan = choice === "plan";
export const beforeStand = choice === "2012";
export const earlyBend = beforeStand || choice === "memory";
export const laterBend = !originalPlan && !earlyBend;
export const edition = originalPlan ? "plan" : beforeStand ? "2012" : earlyBend ? "memory" : "";
export const arcadeRevision = 8;
export const landscapeRevision = originalPlan ? 1 : edition ? 3 : arcadeRevision;
export const editionQuery = edition ? "&edition=" + edition : "";

export const returnToCampus = edition ? "/?edition=" + edition : "/";
export const whiteModelURL = "/white.html" + returnToCampus.slice(1);
export const editionName = originalPlan
  ? "初版模型"
  : beforeStand
    ? "2012 年西侧树带"
    : earlyBend
      ? "早期南弯道 · 2016 年"
      : "航拍复原";
