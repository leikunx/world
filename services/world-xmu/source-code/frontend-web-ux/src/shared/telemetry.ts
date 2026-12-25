import { siteOrigin } from "./site";

export type SkyMode = "whitebox" | "sandbox";
export type PlaySnapshot = {
  session: string;
  seconds: number;
  state: "start" | "playing" | "paused" | "idle" | "hidden";
  time: number;
};
type Send = (event: SkyMode | PlaySnapshot) => void;

// The same-origin collector owns the visitor, configuration and transport.
// Opt in on this script only. Never pass a URL, a game object or an input event.
export function startTelemetry(mode?: SkyMode) {
  if (
    location.origin !== siteOrigin ||
    !["/", "/campus", "/sky-view"].includes(location.pathname) ||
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
  const sky = location.pathname === "/sky-view";
  let send: Send | undefined;
  const pending: Parameters<Send>[0][] = [];
  if (sky) pending.push(mode ?? "whitebox");
  Object.assign(script, {
    lxSubscribe(consume: Send) {
      send = consume;
      for (const event of pending.splice(0)) consume(event);
    },
  });
  document.head.append(script);
  return (event: Parameters<Send>[0]) => {
    if (send) send(event);
    // Keep the first and latest cumulative snapshot if configuration is slow.
    // Mode changes are discrete views, so preserve their order.
    else if (pending.length < (sky ? 16 : 2)) pending.push(event);
    else pending[pending.length - 1] = event;
  };
}
