// Call only after the public view has rendered. The shared Analytics client
// owns visitor identity and tracks pathname changes without query or fragment.
export function startTelemetry(service: string, paths: readonly string[]) {
  if (
    location.origin !== "https://" + service + ".leikunx.com" ||
    !paths.includes(location.pathname) ||
    navigator.doNotTrack === "1" ||
    document.querySelector("script[data-lx-telemetry]")
  )
    return;
  const script = document.createElement("script");
  script.src = "/_telemetry/client.js";
  script.async = true;
  script.fetchPriority = "low";
  script.referrerPolicy = "no-referrer";
  script.dataset.lxTelemetry = "true";
  document.head.append(script);
}
