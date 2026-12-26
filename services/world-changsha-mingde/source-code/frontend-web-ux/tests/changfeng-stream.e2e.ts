import { expect, test } from "@playwright/test";

// Deliberately span the old 18 s deadline, keeping each idle interval below it.
// Use the real second part of the production mesh, with no substitute rig.
test("a progressing opening transfer keeps Changfeng and third person on a slow connection", async ({
  page,
}) => {
  test.setTimeout(43000);
  const part = /\/changfeng-1-[\w-]{8}\.bin$/;
  const requests: string[] = [];
  page.on("request", (r) => {
    if (part.test(r.url())) requests.push(r.url());
  });
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    const partFetch = async (url: RequestInfo | URL, init?: RequestInit) => {
      const response = await original(url, init);
      if (!/\/changfeng-1-[\w-]{8}\.bin$/.test(String(url))) return response;
      const data = new Uint8Array(await response.arrayBuffer());
      let offset = 0;
      return new Response(
        new ReadableStream<Uint8Array>({
          async pull(controller) {
            await new Promise((resolve) => setTimeout(resolve, 6500));
            init?.signal?.throwIfAborted();
            const end = Math.min(data.length, offset + Math.ceil(data.length / 3));
            controller.enqueue(data.subarray(offset, end));
            offset = end;
            if (offset === data.length) controller.close();
          },
        }),
      );
    };
    Object.defineProperty(window, "fetch", { value: partFetch });
  });
  await page.goto("/?prefetch=0&view=third", { waitUntil: "commit" });
  const w = page.locator("#world");
  await expect(w).toHaveAttribute("data-mode", "walk", { timeout: 33000 });
  await expect(w).toHaveAttribute("data-actor", "changfeng");
  await expect(w).toHaveAttribute("data-view", "third");
  await expect(w).toHaveAttribute("data-detail", "full");
  expect(requests).toHaveLength(1);
  await page.keyboard.press("f");
  await expect(w).toHaveAttribute("data-animation", "Hover");
  expect(await page.pageErrors()).toEqual([]);
});
