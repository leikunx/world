import { expect, test } from "bun:test";
import { dragonBoat, murals } from "../src/pages/home/mural-catalog";
import { tunnelStoryFor } from "../src/pages/home/tunnel-stories";

const archive = new URL("../../../test/dataset/287-芙蓉隧道（西口与内部）/", import.meta.url);

test("four current catalog works have wall stories", () => {
  expect(murals.filter(({ number }) => tunnelStoryFor(number)).map(({ number }) => number)).toEqual(
    [1, 5, 34, 69],
  );
  expect(tunnelStoryFor(dragonBoat.number)?.description).toContain("我们在一起");
  expect(tunnelStoryFor(dragonBoat.number)?.description).toContain("全力以赴");
  expect(tunnelStoryFor(1)?.description).toContain("1924–2024");
  expect(tunnelStoryFor(34)?.description).toContain("廈門大學法學社");
  for (const number of [1, 34, 69]) {
    expect(tunnelStoryFor(number)).toMatchObject({ creationYear: null, author: null });
  }
  expect(tunnelStoryFor(0)).toBeUndefined();
});

test("the university account establishes the creation and authorship of the farewell mural", () => {
  const story = tunnelStoryFor(5)!;
  expect(story).toMatchObject({
    title: "我爱你，再见",
    documentedYear: 2017,
    creationYear: 2010,
    author: "伍静与三位同学",
  });
  expect(story.description).toContain("广告传播实验");
  expect(story.sources[0]).toMatchObject({
    kind: "文献",
    url: "https://archt.xmu.edu.cn/info/1161/12533.htm",
    publishedOn: "2024-06-18",
  });
});

test("sources match the archived photos and record unverified republication permissions", async () => {
  const [albums, catalog]: [
    { 来源: string; 发布日?: string; 图像?: { 编号: string }[] }[],
    { 清单: { 作品: number; 首图: string; 其他机位: string[] }[] },
  ] = await Promise.all([
    Bun.file(new URL("01-真实资料/百幅墙绘补充资料.json", archive)).json(),
    Bun.file(new URL("03-建筑结构/百幅墙绘.json", archive)).json(),
  ]);

  for (const [number, year] of [
    [69, 2017],
    [1, 2026],
    [5, 2017],
    [34, 2026],
  ] as const) {
    const story = tunnelStoryFor(number)!;
    const work = catalog.清单.find((entry) => entry.作品 === number)!;
    expect(story).toMatchObject({
      muralNumber: number,
      title: murals.find((mural) => mural.number === number)?.title,
      documentedYear: year,
      muralPermission: "未核实",
      photoPermission: "未核实",
    });
    const photos = story.sources.filter((source) => source.kind === "照片");
    expect(photos.map(({ photoId }) => photoId).sort()).toEqual(
      [work.首图, ...work.其他机位].sort(),
    );
    for (const source of photos) {
      const album = albums.find((entry) => entry.图像?.some(({ 编号 }) => 编号 === source.photoId));
      if (!album?.发布日) throw new Error(`照片 ${source.photoId} 缺少原页发表日期`);
      expect(source.url).toBe(album.来源);
      expect(source.publishedOn).toBe(album.发布日);
    }
    expect(story.documentedYear).toBe(
      Math.min(...story.sources.map(({ publishedOn }) => Number(publishedOn.slice(0, 4)))),
    );
  }
});
