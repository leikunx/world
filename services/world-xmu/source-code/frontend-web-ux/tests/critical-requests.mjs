import assert from "node:assert/strict";

export const avatarModel =
  /^\/assets\/(?:egret|hero|changfeng|ironman|(?:lanyu|qingxian|linling|lingchuan|tingxue|yanfei|qitang|chenzhou|yelan|linyu|zhiqing)(?:-lite)?)(?:-[a-f0-9]{16})?\.(?:bin|glb)$/;

// Resource Timing reports a request only after its response is available.
// Include starts from the browser's monotonic clock so a stalled optional
// transfer cannot slip through the critical-path check.
export async function watchStartup(cdp, tier) {
  await cdp.send("Performance.enable");
  const requests = [];
  cdp.on("Network.requestWillBeSent", ({ request, timestamp }) => {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/assets/")) requests.push({ pathname, timestamp });
  });
  return async (page) => {
    const campus = tier === "campus";
    const mark = campus ? "xmu-campus-interactive" : "xmu-playable";
    const time = await page.evaluate(
      (name) => performance.getEntriesByName(name)[0].startTime,
      mark,
    );
    const { metrics } = await cdp.send("Performance.getMetrics");
    const navigation = metrics.find((item) => item.name === "NavigationStart").value;
    // Account for the browser's rounding of DOMHighResTimeStamp.
    const early = requests
      .filter((r) => (r.timestamp - navigation) * 1000 < time - 0.1)
      .map((r) => r.pathname);
    const parts = early.filter((file) => /\.(bin|glb)$/.test(file));
    assert.equal(new Set(parts).size, parts.length, "Duplicate model request before " + mark);
    const models = parts.map((file) => file.replace(/^\/assets\/(.+)-[a-f0-9]{16}\.bin$/, "$1"));
    assert.deepEqual(
      [...new Set(models)].sort(),
      campus ? ["campus-overview"] : ["lanyu-lite", "siming-gate"],
      "Initial models before " + mark,
    );
    const optional =
      /\/(?:wardrobe-preview|wardrobe-camera|roster-portraits|roster-flight|campus-life|campus-panel|campus-chat|stamp-locations|postcards|live-actors|feedback|issues|issue-types|district-shaders|site-transfer|model-worker|ground|terrain\d+|siming-detail|scenery|building-access|seafront|gardens|reservoir-bank|colleges|east|haibin-residences|kindergarten|danan-kindergarten|jiannan-seating|slope-map|scene-guide|viewpoints|bird-view|aerial-forest|transit|watersports|monuments|luxun|chen-jiageng|moto|surf|flight-kit|egret|images|campus-site|campus-white)-|\/materials\/|\.part$/;
    assert.deepEqual(
      early.filter((file) => optional.test(file)),
      [],
      "Extra download before " + mark,
    );
    assert.ok(!early.some((file) => file.includes("/album-")), "Album loaded before " + mark);
    assert.ok(
      !early.some((file) => file.includes("/chat-feed-")),
      "Incoming notifications loaded before " + mark,
    );
    assert.ok(
      !early.some((file) => file.includes("/walking-route-")),
      "Route loaded before " + mark,
    );
    if (campus)
      assert.ok(
        !early.some((file) =>
          /\/(App|actors|egret|changfeng|hero|gates|siming-gate|desktop|save|outfits|gt3|car-parts|electric-coupe)-/.test(
            file,
          ),
        ),
      );
    else {
      assert.deepEqual(
        early.filter((file) => /\/(field-grades|hall-shell)-/.test(file)),
        [],
        "District elevations and hall meshes requested before play",
      );
      assert.ok(!early.some((file) => /\/(campus|reference-views)-/.test(file)));
      assert.ok(!early.some((file) => /\/(?:changfeng|ironman|showroom)-.*\.js$/.test(file)));
      // These timing profiles start with a confirmed nickname. No need to
      // race the first complete scene with optional controls and crowds.
      assert.deepEqual(
        early.filter((file) => /\/(switcher|pedestrians)-/.test(file)),
        [],
        "Returning visitor requested optional modules before play",
      );
      const cars = early.filter((file) => /\/(gt3|car-parts|electric-coupe)-/.test(file));
      assert.equal(cars.length, 2, "Only one car and its common parts on the opening frame");
      assert.ok(cars.some((file) => file.includes("/gt3-")));
      assert.ok(cars.some((file) => file.includes("/car-parts-")));
      assert.equal(
        early.some((file) => /\/desktop-/.test(file)),
        tier === "desktop",
      );
    }
  };
}
