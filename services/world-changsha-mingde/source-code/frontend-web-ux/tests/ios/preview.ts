import type { TestPhone } from "@libraries/development-automation/ios-simulator";

type Handler = (request: Request) => Response | Promise<Response>;
type Preview = { readonly url: URL; stop(force: boolean): void | Promise<void> };

export function openPreviews(
  onCleanup: TestPhone["onCleanup"],
  serve: (handle: Handler) => Preview,
  app: Handler,
) {
  const service = serve(app);
  onCleanup(() => service.stop(true));
  // The OS boot notification can arrive long before Safari can navigate.
  // A separate origin lets XCTest check each new WebKit process without
  // priming the campus cache, scripts, graphics context or local storage.
  const probe = serve((request) => {
    const path = new URL(request.url).pathname;
    if (request.method !== "GET" || !/^\/[a-f0-9-]{36}$/i.test(path))
      return new Response(null, { status: 404 });
    console.log("Safari probe requested", new Date().toISOString());
    return new Response(
      `<!doctype html><meta name="viewport" content="width=device-width">
        <title>Browser check</title><p></p>
        <a href="${service.url.origin}/?route=R12&amp;view=first&amp;prefetch=0">木刻与南院</a>
        <script>requestAnimationFrame(() => requestAnimationFrame(() =>
          document.querySelector("p").textContent = "Ready ${path.slice(1)}"))</script>`,
      { headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-store" } },
    );
  });
  onCleanup(() => probe.stop(true));

  return { service, probe };
}
