import { paintVisible } from "./materials";
import { flightPath, type AirPose } from "./flight-transition";
import { traveler } from "./traveler";
import { turnRide } from "./footing";
import * as T from "three";
import { floorNumber, interior } from "./school-walk";
import { courtFloor, gameCenter, gym } from "./gym-plan";
import { lighting } from "./light";
import { campus } from "./campus";
import { type Place, needed, east } from "./site";
import { onSite } from "./district/extent";
import { type State, explore, landOrFly, jump, surface } from "./navigation";
import { progress } from "./progress";
import { control } from "./controls";
import { hud, el } from "./hud";
import { groundHeight } from "./terrain";
import { bySouth, southDoor } from "./south-door";

// Both the open east gate and the gap beyond the north pond look
// straight out onto Shuxiang Road. Looking west keeps the smaller scene.
function facesStreet({ x, z, yaw }: State) {
  return (
    (x > 150 && Math.sin(yaw) > 0.16) ||
    (x >= 122 && x <= 150 && z >= -132 && z <= -96 && Math.cos(yaw) > 0.58)
  );
}

export async function startWalk(
  st: State,
  requested: boolean,
  walkTo?: Place,
  arrival?: { place: Place; area: string },
  notice?: string,
) {
  const params = new URLSearchParams(location.search);
  const overview = params.get("view") === "bird";
  const canvas = el("world") as HTMLCanvasElement;
  const low = matchMedia("(pointer:coarse)").matches;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: low ? "low-power" : "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(57, 1, 0.12, 1070);
  const light = lighting(scene, low);
  const ui = hud(st, arrival, groundHeight);
  let dirty = true,
    shadows = true,
    paused = false,
    showBird = false;
  const reduce = matchMedia("(prefers-reduced-motion:reduce)");
  const act = document.createElement("button");
  act.id = "activity";
  act.hidden = true;
  el("overlay").append(act);
  let ambient: number | undefined,
    teams = false,
    courtPlaying = false;
  let lastCourt: boolean | undefined,
    lastMakes = 0;
  let visitors: ReturnType<typeof import("./walkers").schoolDay> | undefined;
  let loadingWalkers = false,
    passers = 0,
    walkUntil = 0;
  function rest() {
    clearTimeout(ambient);
    ambient = undefined;
  }
  function scheduleScene() {
    rest();
    if (showBird || document.hidden || suspended || lost || paused || pending) return;
    // Only the visible, powered rig needs a low-rate idle animation.
    // Keep the existing shared timer and let real input wake the next frame.
    const hover = avatar.hovering;
    const walking = passers && performance.now() < walkUntil;
    if (!courtPlaying && (reduce.matches || !(hover || teams || site.roomMotion() || walking)))
      return;
    ambient = window.setTimeout(
      () => invalidate(),
      teams || hover ? (low ? 56 : 40) : low ? 100 : 82,
    );
  }
  reduce.addEventListener("change", () => invalidate());
  let lastTick = 0,
    due = 0,
    lastZone = "",
    failedAt = -Infinity;
  let pending: ((message?: string) => void) | undefined;
  let auto: ReturnType<typeof import("./guided").guided>;
  let held: typeof auto;
  let fullRatio = 1,
    movingRatio = 1,
    gesture: number | undefined;
  let ready = false,
    suspended = false,
    lost = false,
    scheduled: number | undefined;
  function wake() {
    if (
      !ready ||
      pending ||
      paused ||
      lost ||
      suspended ||
      document.hidden ||
      scheduled !== undefined
    )
      return;
    scheduled = requestAnimationFrame(frame);
  }
  function invalidate(refreshShadows = false) {
    dirty = true;
    shadows ||= refreshShadows;
    wake();
  }
  function cancelFrame() {
    if (scheduled !== undefined) cancelAnimationFrame(scheduled);
    scheduled = undefined;
    rest();
    lastTick = due = 0;
  }
  let launchLink =
    !!notice || ["place", "gate", "time", "land", "fly", "route"].some((key) => params.has(key));
  let flight: ReturnType<typeof flightPath> | undefined;
  let airPose: AirPose | undefined;
  let onLanding: (() => void) | undefined;
  const journal = progress(
    st,
    requested,
    params.has("time"),
    () => {
      invalidate();
    },
    () => flight?.target,
  );
  let bird: ReturnType<typeof import("./aerial").aerial> | undefined;
  let dialogs: ReturnType<typeof import("./panels").panels> | undefined;
  const site = campus(scene, renderer, camera, low, () => {
    invalidate(true);
  });
  const avatar = traveler(scene, camera, st, invalidate, ui.toast, params);
  let easing = false;
  let race: ReturnType<typeof import("./challenge").challenge> | undefined;
  function updateRace() {
    race?.update(
      !showBird && !auto && !st.flying && !avatar.ride,
      !(paused || pending || lost || suspended || document.hidden),
    );
  }
  function startRace() {
    void change(async () => {
      const { challenge } = await import("./challenge");
      await site.required(east.x, east.z, false);
      return () => {
        stop();
        const atGate = () => {
          input.reset();
          if (showBird) {
            showBird = false;
            setRoute();
          }
          clearFlight();
          jump(st, east);
          ui.arrive(east);
          avatar.walk();
          moved();
          invalidate(true);
        };
        race ??= challenge(st, ui.toast, atGate);
        race.open();
      };
    });
  }
  const input = control(canvas, st, {
    ride: () => avatar.ride,
    canRide: () => avatar.keyboardBike,
    challenge: startRace,
    bird: () => (showBird ? bird?.look : undefined),
    paused: () => paused || !!pending || suspended || lost,
    wake,
    takeOver: () => {
      ui.dismiss();
      stop();
    },
    change: () => {
      if (movingRatio < fullRatio) {
        clearTimeout(gesture);
        gesture = window.setTimeout(() => {
          gesture = undefined;
          invalidate();
        }, 160);
      }
      invalidate();
      if (!showBird) moved();
    },
  });
  function resize() {
    if (!innerWidth || !innerHeight) return;
    fullRatio = Math.min(devicePixelRatio, low ? 1.42 : 1.68);
    // Only cap the moving buffer. Keep the CSS viewport, camera aspect,
    // pointer coordinates, motionless detail and photo size unchanged.
    movingRatio = Math.min(
      fullRatio,
      Math.sqrt((low ? 1_450_000 : 2_250_000) / (innerWidth * innerHeight)),
    );
    renderer.setPixelRatio(fullRatio);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.84 ? 78 : 57;
    camera.updateProjectionMatrix();
    invalidate();
  }
  function moved() {
    journal.move();
    walkUntil = performance.now() + 6500;
    if (launchLink) setRoute();
  }
  function setRoute() {
    launchLink = false;
    const url = new URL(location.href);
    url.pathname = "/";
    for (const k of [
      "place",
      "spot",
      "floor",
      "route",
      "reverse",
      "wing",
      "room",
      "gate",
      "angle",
      "time",
      "view",
      "sheet",
      "land",
      "fly",
    ])
      url.searchParams.delete(k);
    if (showBird) url.searchParams.set("view", "bird");
    else if (avatar.linkedView) url.searchParams.set("view", avatar.linkedView);
    history.replaceState(null, "", url);
  }
  function stop() {
    if (auto || held) {
      held = auto = undefined;
      invalidate();
      ui.sync(showBird);
    }
  }
  function lightingMode() {
    site.dusk(st.dusk);
    light.set(st.dusk);
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute("content", st.dusk ? "#825347" : "#4c85af");
    invalidate(true);
  }
  let gateHint: (() => void) | undefined;
  let gateJob: Promise<void> | undefined;
  let gateShadow = 0;
  // The aerial and sports views see the model but never need a wall switch.
  function gateControls() {
    return (gateJob ??= import("./south-door-control")
      .then(({ southControl }) => {
        gateHint = southControl(
          canvas,
          camera,
          st,
          () => site.present.has("west") && !showBird && !paused && !pending,
          () => {
            stop();
            ui.dismiss();
            invalidate();
          },
          ui.toast,
        );
        invalidate();
      })
      .catch((error) => {
        gateJob = undefined;
        failedAt = performance.now();
        issue(error);
      }));
  }
  function paint(
    now: number,
    ratio = fullRatio,
    photo = false,
    step?: number,
    launchClimb?: AirPose["launchClimb"],
  ) {
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    gateHint?.();

    shadows = site.rooms(st.x, st.z, st.rise, !showBird && !st.flying, st.dusk) || shadows;
    easing = avatar.compose(
      now,
      showBird,
      photo ? "photo" : "live",
      airPose,
      (auto ?? held)?.fieldOfView,
      st.flying ? input.axes(!!airPose) : undefined,
      step,
      launchClimb,
    );
    const view = showBird && bird ? bird.update() : camera;
    site.overview(showBird);
    if (light.shadows(st.x, st.z, showBird || st.altitude > 39, shadows, showBird))
      renderer.shadowMap.needsUpdate = true;
    const inside = st.altitude < 12 && st.z >= gym.back && courtFloor(st.x, st.z) !== undefined;
    teams = site.tick(now / 1000, st.dusk, view, inside);
    const activeCourt =
      site.practiceVisible() &&
      !showBird &&
      !st.flying &&
      (inside
        ? Math.hypot(st.x - gameCenter.x + 9, st.z - gameCenter.z) < 16
        : Math.hypot(st.x + 25.5, st.z + 54) < 18);
    const score = site.score();
    const room = site.activeRoom();
    passers = 0;
    if (visitors) {
      const visible = !showBird && !room && st.altitude < 26;
      visitors.root.visible = visible;
      if (visible) passers = visitors.update(now / 1000, st, camera);
    }
    courtPlaying = activeCourt && site.practicePending();
    if (!activeCourt) lastCourt = undefined;
    const tablets = !showBird && !st.flying && site.byTablets(st.x, st.z);
    act.hidden = !activeCourt && !room && !tablets;
    if (room || tablets) {
      const label = room ? "查看板书" : "读木刻";
      if (act.textContent !== label) act.textContent = label;
      act.removeAttribute("aria-description");
      act.title = label + "  J";
      act.setAttribute("aria-label", label);
    } else if (activeCourt && score) {
      const waiting = site.practiceWaiting();
      const label = (waiting ? "接球就投" : "投篮") + "　" + score.makes + " / " + score.attempts;
      const result = score.attempts + " 投 " + score.makes + " 中";
      if (act.textContent !== label) {
        act.textContent = label;
        act.setAttribute("aria-description", (waiting ? "接球就投，" : "") + result);
      }
      if (lastCourt === inside && score.makes > lastMakes) ui.toast("命中！" + result);
      lastCourt = inside;
      lastMakes = score.makes;
      act.title = "投篮  J";
      act.setAttribute("aria-label", "投篮");
    }
    renderer.render(scene, view);
    dirty = shadows = false;
    const data = canvas.dataset;
    const set = (key: string, value: string) => {
      if (data[key] !== value) data[key] = value;
    };
    set("surface", surface(st.x, st.z).toFixed(3));
    set("teams", String(teams));
    set("shootable", String(activeCourt && site.readyToShoot()));
    set("walkers", String(passers));
    set("pupils", String(site.roomMotion()));
    set("district", site.hasDistrict() ? "ready" : "off");
    set("position", [st.x.toFixed(2), st.z.toFixed(2), st.altitude.toFixed(2)].join(","));
    set("heading", st.yaw.toFixed(3));
    set("level", String(floorNumber(st.rise)));
    set("rise", st.rise.toFixed(3));
    set("room", interior(st)?.id ?? "");
    set("classrooms", String(site.roomCount()));
    const location = ui.here().id;
    set("location", location);
    set("place", held?.destination().id ?? location);
    set("mode", showBird ? "bird" : st.flying ? "flight" : auto ? "guided" : "walk");
    set("time", st.dusk ? "dusk" : "day");
    set("zones", [...site.present].join(","));
  }
  function snap() {
    paint(performance.now(), fullRatio, true);
    const photo = document.createElement("canvas");
    photo.width = canvas.width;
    photo.height = canvas.height;
    const pen = photo.getContext("2d")!;
    pen.drawImage(canvas, 0, 0);
    const cap = Math.max(14, Math.round(Math.min(photo.width, photo.height) / 39));
    const name = showBird ? "校园鸟瞰" : ui.here().name;
    const title = "长沙市明德中学　·　" + name;
    pen.fillStyle = showBird ? "#263e35" : "#fffaf0";
    pen.textBaseline = "bottom";
    pen.font = "bold " + cap + "px STSong, serif";
    pen.shadowColor = showBird ? "#fffaf0" : "#271610";
    pen.shadowBlur = 5;
    pen.fillText(title, cap, photo.height - cap * 1.63);
    pen.font = Math.round(cap * 0.63) + "px system-ui";
    pen.fillText("© OpenStreetMap contributors · ODbL", cap, photo.height - 0.68 * cap);
    return { url: photo.toDataURL("image/jpeg", 0.95), name };
  }
  function issue(error: unknown) {
    console.error(error);
    ui.toast("资源暂时不可用，请重试");
  }
  // Zone loads can be shared with a background request. Cancelling releases
  // the controls immediately and discards only the pending player action.
  // A late response can fill the cache, never move the camera or open a dialog.
  const wait = el("waiting");
  const cancel = el("cancel-change");
  cancel.onclick = () => pending?.("已取消");
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && pending) {
      event.preventDefault();
      pending("已取消");
    }
  });
  async function change(prepare: () => Promise<() => void>) {
    if (pending || paused) return;
    input.reset();
    ui.dismiss();
    function finish(message?: string) {
      if (pending !== finish) return;
      pending = undefined;
      updateRace();
      clearTimeout(timer);
      clearTimeout(timeout);
      wait.hidden = true;
      if (message) ui.toast(message);
      invalidate();
    }
    pending = finish;
    updateRace();
    cancelFrame();
    journal.flush(performance.now());
    const timer = window.setTimeout(() => {
      wait.hidden = false;
      cancel.focus({ preventScroll: true });
    }, 450);
    const timeout = window.setTimeout(() => finish("等待超时，请重试"), 20000);
    try {
      const commit = await prepare();
      if (pending !== finish) return;
      commit();
      // The next frame lays out the map pins. Keep them out of the hit
      // area until that frame, including when re-entering after a resize.
      if (!showBird)
        ui.sync(false, auto?.destination(), held?.destination(), (auto ?? held)?.waypoint());
    } catch (e) {
      if (pending === finish) issue(e);
    } finally {
      finish();
    }
  }
  async function prepareWalk(p?: Place) {
    const mod = await import("./guided");
    return () => {
      const guide = () => {
        held = undefined;
        avatar.walk();
        auto = mod.guided(st, p, ui.toast, ui.arrive);
        if (auto && !p?.looks?.has(0))
          ui.toast("前往" + auto.destination().name + " · 手动移动可退出");
      };
      const next = { ...st };
      if (st.flying && !landOrFly(next)) return ui.toast("请先飞到空旷处降落");
      showBird = false;
      setRoute();
      if (st.flying) beginFlight(next, guide);
      else {
        clearFlight();
        guide();
      }
    };
  }
  function travel(p: Place, walk = false) {
    void change(async () => {
      if (walk) return prepareWalk(p);
      // The activity belongs to the last painted room until the destination renders.
      act.hidden = true;
      await site.required(p.x, p.z, false, 0, T.MathUtils.degToRad(p.heading));
      return () => {
        showBird = false;
        stop();
        race?.update(false, false);
        clearFlight();
        jump(st, p);
        ui.arrive(p);
        avatar.walk();
        setRoute();
        journal.move();
        shadows = true;
        ui.toast(p.name + " · " + p.note.split("。")[0]);
      };
    });
  }
  async function prepareBird() {
    const [mod] = await Promise.all([import("./aerial"), site.all()]);
    return () => {
      stop();
      bird ??= mod.aerial(travel);
      showBird = true;
      ui.hint(true);
      shadows = true;
      setRoute();
    };
  }
  function showPanel(id: "map" | "photo" | "help" | "pause") {
    void change(async () => {
      const mod = await import("./panels");
      return () => {
        dialogs ??= mod.panels(st, {
          route: walkTo?.trail ? params.get("route") : null,
          snap,
          challenge: startRace,
          exit: (p, walk) => {
            paused = false;
            invalidate();
            input.reset();
            if (p) travel(p, walk);
          },
        });
        dialogs[id]();
        paused = true;
      };
    });
  }
  el("bird").onclick = el("back").onclick = () =>
    void change(async () => {
      if (!showBird) return prepareBird();
      return () => {
        showBird = false;
        void avatar.prepareActor();
        setRoute();
      };
    });
  el("guide").onclick = () => {
    if (pending || paused) return;
    if (!onSite(st.x, st.z)) return travel(east);
    if (auto || held) {
      [auto, held] = [held, auto];
      invalidate();
      ui.toast(auto ? "继续前往" + auto.destination().name : "已暂停 · 再次点击继续");
      return;
    }
    void change(() => prepareWalk());
  };
  function clearFlight() {
    flight = airPose = onLanding = undefined;
  }
  function beginFlight(next: State, then?: () => void) {
    flight = flightPath(st, next, airPose, avatar.isChangfeng);
    onLanding = then;
    airPose = flight.advance(0);
    avatar.depart();
    stop();
    moved();
    ui.toast(next.flying ? (low ? "点击箭头升降" : "E 上升 · Q 下降 · F 降落") : "正在降落");
  }
  el("flight").onclick = () => {
    if (showBird || (flight && !flight.up && st.flying)) return;
    void change(async () => {
      const next = { ...st };
      if (!landOrFly(next)) return () => ui.toast("上方或脚下有遮挡，请移到空旷处");
      if (next.flying) await Promise.all([site.all(), site.surroundings()]);
      else await avatar.prepareLanding();
      return () => beginFlight(next);
    });
  };
  for (const mode of ["bike", "car"] as const)
    el(mode).onclick = () => {
      if (showBird || paused || pending || flight) return;
      stop();
      void change(() => avatar.board(mode));
    };
  el("viewpoint").onclick = () => {
    if (!showBird && !paused && !pending) avatar.switchView();
  };
  el("costume").onclick = () => {
    if (!showBird && !paused && !pending) avatar.costume();
  };
  el("skin").onclick = () => {
    if (!showBird && !paused && !pending) avatar.skin();
  };
  el("leap").onclick = () => {
    if (!showBird && !paused && !pending && !auto && !flight) avatar.jump();
  };
  act.onclick = () => {
    if (act.hidden || pending || paused || showBird) return;
    // Reading or taking a shot keeps the current leg. Resume only on G or a tap.
    if (auto) {
      held = auto;
      auto = undefined;
      invalidate();
    }
    const room = site.activeRoom();
    if (room || (!st.flying && site.byTablets(st.x, st.z))) {
      void change(async () => {
        const resume = () => {
          paused = false;
          input.reset();
          invalidate();
        };
        let open: () => void;
        if (room) {
          const { readBoard } = await import("./lesson-reader");
          open = () => readBoard(room, resume);
        } else {
          const { readInscriptions } = await import("./inscription-reader");
          open = () => readInscriptions(resume);
        }
        return () => {
          open();
          paused = true;
        };
      });
      return;
    }
    if (site.shoot()) ui.toast(site.practiceWaiting() ? "接球后自动投篮" : "出手！");
    invalidate();
  };
  el("map").onclick = el("where").onclick = () => showPanel("map");
  el("help").onclick = () => showPanel("help");
  el("pause").onclick = () => showPanel("pause");
  el("center").onclick = () => {
    if (pending || paused) return;
    input.reset();
    if (showBird) bird?.look.home();
    else {
      stop();
      const here = ui.here();
      turnRide(st, (here.heading * Math.PI) / 180, avatar.ride);
      st.pitch = st.flying ? -0.22 : (here.pitch * Math.PI) / 180;
      moved();
    }
    invalidate();
  };
  el("photo").onclick = () => showPanel("photo");
  el("sky").onclick = () => {
    if (paused || pending) return;
    st.dusk = !st.dusk;
    journal.sky();
    if (launchLink) setRoute();
    lightingMode();
    ui.toast(st.dusk ? "暮色 · 晚霞" : "日光 · 晴");
  };
  let loadingSchool = false;
  let loadingDining = false;
  let loadingStreet = false;
  function streaming(now: number) {
    if (st.altitude < 6 && site.nearHall(st.x, st.z, st.yaw) && now - failedAt > 2500)
      void site.ensureHall(st.x, st.z, st.yaw).catch((error) => {
        failedAt = performance.now();
        issue(error);
      });
    if (
      !visitors &&
      !loadingWalkers &&
      !st.rise &&
      st.altitude < 26 &&
      onSite(st.x, st.z) &&
      !interior(st) &&
      now - failedAt > 2500
    ) {
      loadingWalkers = true;
      void import("./walkers")
        .then(({ schoolDay }) => {
          visitors = schoolDay(low);
          scene.add(visitors.root);
          // A new arrival is briefly alive, then the unobstructed map can
          // sleep. Explicit movement wakes nearby pedestrians immediately.
          if ((!params.has("place") || params.get("place") === "gate") && st.x > 150)
            walkUntil = performance.now() + 7500;
          invalidate();
        })
        .catch((error) => {
          failedAt = performance.now();
          issue(error);
        })
        .finally(() => {
          loadingWalkers = false;
        });
    }
    if (st.altitude < 13 && site.nearCourt(st.x, st.z) && now - failedAt > 2500)
      void site.practice().catch((error) => {
        failedAt = performance.now();
        issue(error);
      });
    if (!loadingSchool && !st.flying && site.nearSchool(st.x, st.z) && now - failedAt > 2500) {
      loadingSchool = true;
      void site
        .fitSchool()
        .catch((error) => {
          failedAt = performance.now();
          issue(error);
        })
        .finally(() => {
          loadingSchool = false;
        });
    }
    if (!gateJob && !st.flying && bySouth(st.x, st.z) && now - failedAt > 2500) void gateControls();
    if (!loadingDining && st.altitude < 6 && site.nearDining(st.x, st.z) && now - failedAt > 2500) {
      loadingDining = true;
      void site
        .furnish()
        .catch((error) => {
          failedAt = performance.now();
          issue(error);
        })
        .finally(() => {
          loadingDining = false;
        });
    }
    if (
      !loadingStreet &&
      !site.hasDistrict() &&
      now - failedAt > 2500 &&
      (st.x < -127 ||
        (st.x < -90 && st.z > 20) ||
        st.x > 174 ||
        bySouth(st.x, st.z) ||
        facesStreet(st))
    ) {
      loadingStreet = true;
      void site
        .surroundings(() => new Promise<number>((done) => requestAnimationFrame(done)))
        .catch((error) => {
          failedAt = performance.now();
          issue(error);
        })
        .finally(() => {
          loadingStreet = false;
        });
    }
    if (!onSite(st.x, st.z) && (Math.abs(st.x) > 240 || Math.abs(st.z) > 248)) return;
    const zone = needed(st.x, st.z);
    if (zone && zone !== lastZone && !site.present.has(zone) && now - failedAt > 2500) {
      lastZone = zone;
      void site.load(zone).catch((e) => {
        lastZone = "";
        failedAt = performance.now();
        issue(e);
      });
    }
  }
  function frame(now: number) {
    scheduled = undefined;
    if (paused || pending || lost || suspended || document.hidden) return;
    if (now + 1 < due) return wake();
    const interval = 1000 / 60;
    due = (due && now - due < interval ? due : now) + interval;
    const dt = lastTick ? Math.max(0, Math.min(0.1, (now - lastTick) * 0.001)) : 1 / 60;
    lastTick = now;
    let moving = false;
    let launchClimb: AirPose["launchClimb"];
    if (flight && !showBird) {
      let climb = 0;
      input.frame(dt, (v) => {
        climb = v;
      });
      const airborne = st.flying;
      airPose = flight.advance(dt, climb);
      moving = dirty = true;
      if (airborne && !st.flying) ui.toast("已回到地面");
      if (flight.done) {
        // The last launch step may still move before reaching hover.
        launchClimb = airPose.launchClimb;
        const then = onLanding;
        clearFlight();
        then?.();
      }
      moved();
    } else if (auto) {
      if (bySouth(st.x, st.z)) southDoor.open();
      if (!auto.frame(dt)) stop();
      dirty = true;
      moved();
    } else if (input.frame(dt)) {
      moving = dirty = true;
      if (!showBird) moved();
    }
    if (!showBird && southDoor.active && southDoor.advance(dt, st)) {
      dirty = true;
      if (!southDoor.active || now - gateShadow > 150) {
        shadows = true;
        gateShadow = now;
      }
    }
    if (dirty) {
      if (!showBird) {
        const stamp = explore(st);
        if (stamp) {
          ui.toast("已到访 · " + stamp.name);
          journal.stamp();
        }
        streaming(now);
      }
      ui.sync(showBird, auto?.destination(), held?.destination(), (auto ?? held)?.waypoint());
    }
    // Water animates with the scene, but it cannot keep a still view awake.
    const active = moving || !!auto || (!showBird && southDoor.active);
    const ratio = active || gesture !== undefined ? movingRatio : fullRatio;
    if (dirty || easing || renderer.getPixelRatio() !== ratio)
      paint(now, ratio, false, dt, launchClimb);
    updateRace();
    journal.flush(now);
    if (active || easing) {
      rest();
      wake();
    } else {
      lastTick = 0;
      scheduleScene();
    }
  }
  function suspend() {
    suspended = true;
    updateRace();
    clearTimeout(gesture);
    gesture = undefined;
    input.reset();
    cancelFrame();
    journal.flush(performance.now(), true);
  }
  function resume() {
    if (document.hidden || !suspended) return;
    suspended = false;
    resize();
  }
  window.addEventListener("resize", resize);
  window.addEventListener("pagehide", suspend);
  window.addEventListener("pageshow", resume);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else resume();
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    updateRace();
    input.reset();
    cancelFrame();
    journal.flush(performance.now(), true);
    ui.toast("正在恢复图形显示…");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    renderer.shadowMap.autoUpdate = false;
    invalidate(true);
  });
  resize();
  const base = site.base();
  if (overview) {
    await base;
    (await prepareBird())();
  } else {
    await Promise.all([
      avatar.prepareActor(),
      base.then(() =>
        Promise.all([
          site.required(st.x, st.z, st.flying, st.altitude, st.yaw),
          !st.flying && facesStreet(st) ? site.surroundings() : undefined,
        ]),
      ),
      !st.flying && bySouth(st.x, st.z) ? gateControls() : undefined,
    ]);
    ui.hint(false);
  }
  if (params.has("clean")) document.body.classList.add("clean");
  lightingMode();
  site.rooms(st.x, st.z, st.rise, !showBird && !st.flying, st.dusk);
  // Let the first view rasterise while WebGL links its shaders. Compose
  // again at presentation time for the current pose and viewport.
  const compiled = renderer.compileAsync(scene, camera);
  if (!showBird) {
    avatar.compose(performance.now(), false, "prepare");
    paintVisible(scene, camera);
  }
  await compiled;
  ui.sync(showBird);
  if (!showBird && explore(st)) journal.stamp();
  const first = performance.now();
  paint(first);
  el("boot").remove();
  performance.mark("mingde-interactive");
  ready = true;
  journal.flush(first);
  if (!showBird) streaming(first);
  wake();
  if (notice) ui.toast(notice);
  if (walkTo) travel(walkTo, true);
  else if (!showBird && onSite(st.x, st.z)) site.warm(st.x, st.z);
}
