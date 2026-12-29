import type { Transit } from "./transit";
import type { Bus } from "./transit-fleet";
import {
  directions,
  findDeparture,
  stoppedAt,
  upcoming,
  waitingRadius,
  type DepartureIssue,
  type Leg,
} from "./ride-journey";
import type { Point } from "./game";
import { platforms, type PlatformId } from "./transit-stops";

const artwork = `<svg aria-hidden="true" viewBox="0 0 160 80">
  <path d="M0 64Q29 38 55 53T123 43L160 29V80H0Z" fill="#9bd6c7"/>
  <path d="M96 49V20l12-12-2 39m4 2 4-30 12 7-3 20" fill="#539d98"/>
  <circle cx="65" cy="19" r="11" fill="#efb55c"/>
  <path d="M0 58Q42 70 95 53T160 49V80H0" fill="#308b89"/>
  <path d="M4 58C58 75 120 24 163 40" stroke="#224953" stroke-width="3"/>
  <path d="M90 48V77M130 38V65" stroke="#224953" stroke-width="4"/>
  <g transform="translate(15 26) rotate(-7 27 14)">
    <rect width="64" height="32" rx="6" fill="#173f4c"/>
    <rect x="3" y="3" width="58" height="24" rx="3" fill="#fefce9"/>
    <path d="M3 18H61V24H3Z" fill="#349986"/>
    <path d="M7 6h38v9H7zm41 0h11v9H48z" fill="#1f5661"/>
    <path d="M15 5v11m10-11v11m10-11v11" stroke="#fcf9e7" stroke-width="2"/>
    <circle cx="13" cy="31" r="6" fill="#173f4c"/><circle cx="52" cy="31" r="6" fill="#173f4c"/>
  </g></svg>`;

const failureMessages: Record<DepartureIssue, string> = {
  "no-coach": "这条线路暂时没有可用车辆。",
  queue: "公交车还在排队通行。",
  "parked-car": "有停放的车辆挡住公交车道。",
  player: "请先离开公交车道，到站牌旁候车。",
  pedestrian: "有行人经过上车处。",
};

export function chooseRide(
  panel: HTMLDialogElement,
  transit: Transit,
  station: PlatformId,
  preferred: string | undefined,
  take: (b: Bus, l: Leg) => void,
  guide: (point: Point & { waitingRadius: number }, id: PlatformId) => void,
  walkingChallenge: boolean,
) {
  const { routes, fleet } = transit;
  const options = directions(routes, station);
  if (!options.length) {
    panel.innerHTML =
      '<form method="dialog" class="buttons">本站为区间终点<button>返回</button></form>';
    return;
  }
  panel.innerHTML = `<div class="ticketHead">
    <div>厦大漫游　/　公交车票</div>
    <h2></h2>
    ${artwork}
    <button id="rideCancel" aria-label="关闭车票">×</button>
    </div>
    <div class="ticketBody">
      <select id="rideRoute" aria-label="乘坐线路"></select>
      <div class="rideLine"><div><small>上车</small><b></b></div>
        <span><i></i><small id="rideMeters"></small></span>
        <div><small>下一站</small><b></b></div>
      </div>
      <p id="rideItinerary"></p>
      <p id="rideMessage" role="status"></p>
      <div class="rideButtons"><button id="rideBack">返回</button><button id="rideRecovery" hidden></button><button id="rideStart"></button></div>
    </div>`;
  const get = (id: string) => panel.querySelector<HTMLElement>("#" + id)!;
  const selector = get("rideRoute") as HTMLSelectElement;
  const go = get("rideStart") as HTMLButtonElement;
  const recovery = get("rideRecovery") as HTMLButtonElement;
  const msg = get("rideMessage");
  const warning = walkingChallenge ? "上车会结束本次 202 步行挑战。返回可继续步行。" : "";
  const stop = platforms[station][0];
  const [from, next] = panel.querySelectorAll(".rideLine b");
  from!.textContent = stop;
  panel.querySelector("h2")!.textContent = stop;
  for (const [i, o] of options.entries()) {
    const line = o.route.line;
    selector.add(new Option(line.number + "　往" + o.from.to, String(i)));
  }
  // A coach seen entering the terminal may have no playable onward leg.
  const arrivals = new Set<string>();
  if (station === "south") {
    for (const route of routes) {
      if (route.line.service !== "限行绕行" && route.calls.some((call) => call.id === station))
        arrivals.add(route.line.number);
    }
    for (const option of options) arrivals.delete(option.route.line.number);
  }
  const dropOff = arrivals.size ? "本站仅下客　" + [...arrivals].join("、") : "";
  const present =
    options.find((o) => o.route.line.number === preferred) ??
    options.find((o) => stoppedAt(o, fleet.buses)) ??
    options[0]!;
  selector.selectedIndex = options.indexOf(present);
  let selected = present;
  function show() {
    recovery.hidden = true;
    go.hidden = false;
    selected = options[selector.selectedIndex]!;
    const { route, from: origin, next: to, distance } = selected;
    next!.textContent = platforms[to.id][0];
    get("rideMeters").textContent = Math.round(distance) + " m";
    const start = route.calls.indexOf(origin);
    const calls = upcoming(route, start + 1);
    get("rideItinerary").textContent =
      (route.loop ? "环线" : "沿途") + "　" + calls.map((c) => platforms[c.id][0]).join(" › ");
    if (dropOff) get("rideItinerary").append(document.createElement("br"), dropOff);
    const now = stoppedAt(selected, fleet.buses);
    go.textContent = now ? "上车" : "乘坐下一班";
    msg.textContent =
      (now ? "车辆已到站。" : "跳过候车时间。") +
      warning +
      "按铃在下站下车，也可点站名选目的地。汽车留在原地。";
  }
  selector.onchange = show;
  show();
  get("rideBack").onclick = get("rideCancel").onclick = () => panel.close();
  function waitingPlace(id: PlatformId) {
    const legs = id === station ? options : directions(routes, id);
    for (const point of transit.waitingPlaces(id)) {
      const radius = waitingRadius(point, legs, fleet.buses);
      if (radius > 0) return { ...point, waitingRadius: radius };
    }
  }
  function recover(issue: DepartureIssue) {
    go.disabled = selector.disabled = false;
    msg.textContent = failureMessages[issue] + warning;
    go.textContent = "重新候车";
    const local = issue === "player";
    const { route, from } = selected;
    const id = local
      ? station
      : upcoming(route, route.calls.indexOf(from) + 1).find(
          ({ id }) =>
            id !== station &&
            directions(routes, id).some((leg) => leg.route === route) &&
            waitingPlace(id),
        )?.id;
    if (!id || !waitingPlace(id)) return;
    recovery.textContent = local ? "去候车区" : "步行去" + platforms[id][0];
    recovery.hidden = false;
    go.hidden = local;
    recovery.onclick = () => {
      const point = waitingPlace(id);
      if (!point) {
        msg.textContent = "候车区暂时无法通行。";
        return;
      }
      panel.close();
      guide(point, id);
    };
    if (local) recovery.focus({ preventScroll: true });
  }
  go.onclick = async () => {
    if (go.disabled) return;
    go.disabled = selector.disabled = true;
    recovery.hidden = true;
    go.textContent = "候车中…";
    let issue: DepartureIssue = "queue";
    const search = findDeparture(
      selected,
      fleet.buses,
      transit.skipWait((reason) => {
        issue = reason;
      }),
    );
    // Show the ticket being accepted and allow a pending Back to cancel.
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      // Time advances only for traffic. The player can cancel every frame.
      while (panel.open) {
        const end = performance.now() + 10;
        let result = search.next();
        while (!result.done && performance.now() < end) result = search.next();
        if (result.done) {
          if (!result.value) {
            recover(issue);
            return;
          }
          take(result.value, selected);
          panel.close();
          return;
        }
        const seconds = Math.floor(result.value);
        msg.textContent =
          "已跳过 " + Math.floor(seconds / 60) + " 分 " + (seconds % 60) + " 秒 · 可以随时返回";
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    } finally {
      search.return(undefined);
    }
  };
  go.focus({ preventScroll: true });
}
