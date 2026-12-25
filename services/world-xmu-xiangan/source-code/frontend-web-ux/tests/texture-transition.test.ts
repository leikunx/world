import { expect, test } from "bun:test";

test("switching layers reuses an in-flight granite image and drops stale draws", async () => {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  function install(key: string, value: unknown) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  const requests: string[] = [];
  let release!: () => void;
  const loading = new Promise<void>(resolve => { release = resolve; });
  class ImageStub {
    src = "";
    async decode() {
      requests.push(this.src);
      if (this.src === "full") await loading;
    }
  }
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    body: { dataset: { detail: "" } },
    createElement: () => ({ getContext: () => ({ fillRect() {} }) }),
  });
  try {
    install("document", doc);
    install("window", new EventTarget());
    install("location", { search: "" });
    install("navigator", { onLine: true });
    install("Image", ImageStub);
    install("HTMLImageElement", ImageStub);
    install("XA_ASSETS", {
      "preview/granite_tile_diff.webp": ["preview"],
      "granite_tile_diff.webp": ["full"],
    });
    const url = new URL("../resources.ts?transition-test", import.meta.url);
    const { campusTextures } = await import(url.href);
    const textures = campusTextures(false);
    const texture = await textures.loader.loadAsync("/materials/granite_tile_diff_1k.jpg");
    let uploads = 0;
    texture.addEventListener("dispose", () => uploads++);
    const draws: string[] = [];
    const stale = textures.detail(() => draws.push("old"));
    textures.pause();
    const active = textures.detail(() => draws.push("new"));
    release();
    await Promise.all([stale, active]);
    expect(requests).toEqual(["preview", "full"]);
    expect(draws).toEqual(["new"]);
    expect(uploads).toBe(1);
    expect(texture.image.src).toBe("full");
    expect(doc.body.dataset.detail).toBe("ready");
  } finally {
    release();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
