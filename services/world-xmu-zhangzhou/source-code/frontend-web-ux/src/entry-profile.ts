// The HTML preload and the game must agree on the first camera and quality.
// Keep this function self-contained. The production build also emits it in the head.
export function entryProfile(path: string, query: URLSearchParams, touch: boolean) {
  const directMap =
    /^\/(sky-view|campus(?:\.html)?)$/.test(path) || query.get("mode") === "sandbox";
  const small = query.get("quality") === "mobile" || (query.get("quality") !== "high" && touch);
  return { directMap, small };
}

export const mobileQuery = "(pointer: coarse)";
