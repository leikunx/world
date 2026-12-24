// Run with Bun in the candidate worktree. Print the fixed cameras only.
// This file is part of the test harness and never shipped with either game.
import { guideEntries } from "../../src/pages/home/scene-guide";

const slugs = process.argv.slice(2);
if (!slugs.length || slugs.length !== new Set(slugs).size) throw Error("Specify unique tour IDs");
const guides = slugs.map((slug) => {
  const item = guideEntries.get("scene-" + slug);
  if (!item) throw Error("Unknown tour " + slug);
  const { id, views, name, area, fitPortrait, chapters } = item.entry;
  return {
    id,
    name,
    area,
    fitPortrait,
    views,
    note: "历史代码 · 补充机位回放",
    chapters: chapters?.map(({ name, building, walk }) => ({
      name,
      building,
      walk,
      note: "历史代码 · 补充机位回放",
    })),
  };
});
console.log("export const replay = " + JSON.stringify(guides, null, 2) + ";");
