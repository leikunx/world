import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { service } from "./dataset";

const directory = join(service, "not-code/现实复核");
const content = (...paths: string[]) => readFileSync(join(directory, ...paths), "utf8");

test("every place links to its paired results and each missing point has a reason", () => {
  const index = JSON.parse(content("../../test/dataset/索引.json")).地点 as {
    编号: string;
    目录: string;
  }[];
  const body = content("README.md");
  const byId = new Map<string, string[]>();
  for (const line of body.split("\n")) {
    const id = line.match(/<a id="zz-(\d{3})"><\/a>/)?.[1];
    if (!id) continue;
    expect(byId.has(id)).toBe(false);
    byId.set(
      id,
      line
        .split("|")
        .slice(1, -1)
        .map((s) => s.trim()),
    );
  }
  expect(byId.size).toBe(138);
  const reports = new Map<string, { markdown: string; marks: Map<string, string> }>();
  const get = (cell: string, id: string) => {
    const match = cell.match(/^\[(\d+)\]\(([a-f0-9]{12}(?:-v[.\d]+)?)\/README\.md#zz-(\d{3})\)$/);
    if (!match || match[3] !== id) throw Error(cell);
    const version = match[2]!;
    if (!reports.has(version)) {
      const marks = new Map<string, string>();
      for (const row of content(version, "复核.tsv").trimEnd().split("\n")) {
        const [key, fixed, actions] = row.split("\t");
        marks.set(key!, fixed! + actions!);
      }
      reports.set(version, { markdown: content(version, "README.md"), marks });
    }
    const { markdown, marks } = reports.get(version)!;
    expect(markdown.includes('<a id="zz-' + id + '"></a>')).toBe(true);
    const values = marks.get(id)!;
    expect(values).toMatch(/^[+x?-]{10}$/);
    const count = (mark: string) => values.split(mark).length - 1;
    expect(Number(match[1])).toBe(count("+"));
    return [count("+"), count("x"), count("?"), count("-")] as const;
  };
  for (const { 编号: id, 目录: folder } of index) {
    const path = posix.join("../../test/dataset", folder, "README.md");
    expect(content(path).includes("现实复核/README.md#zz-" + id + ")")).toBe(true);
    const cells = byId.get(id)!;
    expect(cells[0]).toContain("[" + folder + "](" + path + ")");
    const [past] = get(cells[1]!, id);
    const [current, ...missing] = get(cells[2]!, id);
    expect(cells.slice(3).map(Number)).toEqual([current - past, ...missing]);
  }
  expect(reports.size).toBe(2);
});
