export const campuses = {
  siming: { site: "world-xmu", name: "思明校区", place: "厦门 · 芙蓉湖与颂恩楼" },
  xiangan: { site: "world-xmu-xiangan", name: "翔安校区", place: "厦门 · 德旺图书馆与湖心桥" },
  zhangzhou: { site: "world-xmu-zhangzhou", name: "漳州校区", place: "漳州 · 正大门与湖畔荷塘" },
  malaysia: { site: "world-xmu-malaysia", name: "马来西亚分校", place: "雪兰莪 · 双湖与音乐岛" },
};
export type Campus = keyof typeof campuses;
export type View = "walk" | "whitebox" | "sandbox";

// A camera, player position and selected place only make sense in their own
// world. Use fresh, canonical addresses, including Xiang'an's published aliases.
export function destination(campus: Campus, view: View): string {
  const url = new URL("https://" + campuses[campus].site + ".leikunx.com/");
  if (view !== "walk") {
    const xiangan = campus === "xiangan";
    url.pathname = xiangan ? "/sky_view" : "/sky-view";
    if (view === "sandbox") url.searchParams.set("mode", xiangan ? "sandsandbox" : "sandbox");
  }
  return url.href;
}
