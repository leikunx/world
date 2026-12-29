import "./route-recovery.css";
import { haiyunVisit } from "./haiyun-visit";
import { physicsVisit } from "./physics-visit";
import { updateChemistryFoliage } from "./chemistry-foliage";
import {
  type Monument,
  dockBehind,
  dockRange,
  needsDeck,
  monumentRange,
  monumentSites,
  landmarkVisits,
  nearby,
} from "./nearby";
import { canWarm, onWarmChange, prepareModules } from "../../shared/warm";
import { groupPrompt } from "./group-prompt";
import { startTelemetry as connectTelemetry } from "../../shared/telemetry";
import { needsDockModel, directView, MissingTransfer, modelBytes } from "./model-transfer";
import { dockOrigin } from "./training-dock";
import { protagonist } from "./hero";
import { characterForSave, outfitForSave } from "./outfits";
import { seriesOf } from "../../../../backend-service/characters";
import { setLight, sunVector } from "./light-study";
import { streamFinishes } from "./daylight";
import { loadWaterTraining } from "./blender-buildings";
import { resolution, graphics } from "./quality";
import { contextOptions, detectTier, type Tier } from "../../shared/quality";
import { selectedQuality, qualityKey, type Choice } from "../../shared/game-quality";
import { lakeFlight } from "./lake-flight";
import { terrainHeight, tunnelZ, tunnelFloor, lakeLevel } from "./relief";
import { subjectOf } from "./opening-route";
import { audio } from "./sound";
import { chaseState, follow } from "./follow-camera";
import { drifting } from "./details";
import { atmosphere } from "./atmosphere";
import { connectSaves, type localSave, type SaveAccess } from "./persistence";
import * as T from "three";
import { Game, type Point } from "./game";
import { streamCampus } from "./stream-campus";
import { actors, sportsCar } from "./actors";
import { nearbyCar } from "./cars";
import { controls } from "./hud";
import { playFrames } from "./frame-loop";
import { standby } from "./standby";
import { canReadInscription } from "./chen-plaza";
import { museumApproach } from "./museum-approach";

let canvas: HTMLCanvasElement;
let status: HTMLElement;

function lighting(scene: T.Scene) {
  scene.background = new T.Color("#70c1f1");
  scene.fog = new T.FogExp2("#b0cfe4", 0.00142);
  const sun = new T.DirectionalLight(0xffebcd, 3.46);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -21,
    right: 21,
    top: 21,
    bottom: -21,
    near: 1,
    far: 115,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.04;
  sun.shadow.bias = -0.00032;
  scene.add(new T.HemisphereLight(0xd7e7ff, 0xc2b3a9, 1.29), sun, sun.target);
  return sun;
}
const lightOffset = new T.Vector3(14, 43, 49);
function offerRefresh(target: HTMLElement, reason: string) {
  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.textContent = "刷新";
  refresh.onclick = () => location.reload();
  target.replaceChildren(reason, refresh);
}

function contextEvents(
  renderer: T.WebGLRenderer,
  frame: Parameters<typeof playFrames>[0],
  filming: () => boolean,
  moving: () => boolean,
  pause: () => void,
  waitingForName: () => boolean,
) {
  const gl = renderer.getContext();
  let away = false;
  let running = false;
  let runningSince = 0;
  let invite: ReturnType<typeof groupPrompt> | undefined;
  let wasMoving = false;
  let clock: ReturnType<typeof import("./playtime").playtime> | undefined;
  function wake(event: Event) {
    if (event.isTrusted) clock?.input();
    loop.wake();
  }
  const loop = playFrames((...args) => {
    if (document.hidden || gl.isContextLost()) {
      play(false);
      return false;
    }
    try {
      const active = frame(...args);
      // Automatic travel can start or end without a key event. Reset the
      // inactivity deadline only on that transition, never on each frame.
      if (clock && moving() !== wasMoving) {
        wasMoving = !wasMoving;
        clock.input();
      }
      return active;
    } catch (error) {
      // WebKit can lose the context mid-draw before dispatching the event.
      // createShader then returns null. Surface genuine rendering errors.
      if (!gl.isContextLost()) {
        window.simingStartup?.fail();
        throw error;
      }
      return false;
    }
  });
  function play(enabled: boolean) {
    if (enabled && !running) runningSince = performance.now();
    running = enabled;
    loop.play(enabled);
    clock?.sync(enabled, away || document.hidden);
    invite?.(enabled);
  }
  function sync() {
    const paused = !!document.querySelector("dialog[open]") && !filming();
    play(!away && !document.hidden && !gl.isContextLost() && !paused && !waitingForName());
    if (paused) pause();
  }
  // All dialogs pause the game except the album's live camera. Its
  // asynchronous transitions happen inside a single open dialog.
  new MutationObserver(sync).observe(document.body, {
    attributes: true,
    subtree: true,
    attributeFilter: ["open", "data-page"],
  });
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => {
    away = true;
    play(false);
  });
  window.addEventListener("pageshow", () => {
    away = false;
    sync();
  });
  for (const type of [
    "keydown",
    "keyup",
    "click",
    "input",
    "change",
    "wheel",
    "pointerdown",
    "pointerup",
    "pointercancel",
  ])
    window.addEventListener(type, wake, { capture: true, passive: true });
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.buttons || document.pointerLockElement === canvas) wake(event);
    },
    true,
  );
  // Writing a canvas dimension clears the buffer, even at the same size.
  // Ignore redundant status writes from the frame we just rendered.
  new MutationObserver((records) => {
    for (const record of records) {
      const name = record.attributeName!;
      if (name === "width" || name === "height" || canvas.getAttribute(name) !== record.oldValue) {
        loop.invalidate();
        break;
      }
    }
  }).observe(canvas, { attributes: true, attributeOldValue: true });
  canvas.addEventListener("textureloaded", loop.invalidate);
  canvas.addEventListener("webglcontextlost", () => {
    play(false);
    status.hidden = false;
    if (!status.querySelector("button")) status.textContent = "正在恢复画面…";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    status.hidden = !status.querySelector("button");
    sync();
  });
  sync();
  function startTelemetry() {
    const report = connectTelemetry();
    if (!report) return;
    const playableAt = performance.now();
    void import("./playtime")
      .then(({ playtime }) => {
        clock = playtime(report, moving, Math.max(playableAt, runningSince));
        clock.sync(running, away || document.hidden);
      })
      .catch(() => {});
  }
  return {
    sync,
    startTelemetry,
    startInvites(onPlay: ReturnType<typeof groupPrompt>) {
      invite = onPlay;
      invite(running);
    },
    invalidate: loop.invalidate,
  };
}
async function start(
  context: WebGL2RenderingContext,
  tier: Tier,
  record: ReturnType<typeof localSave>,
) {
  const game = new Game();
  const renderer = createRenderer(context);
  const chase = chaseState(matchMedia("(prefers-reduced-motion: reduce)"));
  const camera = new T.PerspectiveCamera(60, 1, 0.19, 2400);
  const scene = new T.Scene();
  const campus = streamCampus(scene, game, tier === "high", canvas);
  let waterTraining: Promise<void> | undefined;
  let retryDock = 0;
  const loadDock = () => {
    if (!waterTraining) {
      canvas.dataset.watersports = "loading";
      waterTraining = loadWaterTraining(scene, campus.buildings())
        .then(() => {
          canvas.dataset.watersports = "ready";
        })
        .catch((error) => {
          canvas.dataset.watersports = "error";
          waterTraining = undefined;
          retryDock = error instanceof MissingTransfer ? Infinity : performance.now() + 15000;
          throw error;
        });
    }
    return waterTraining;
  };
  // A direct visit must never offer a walk on a missing deck. Send a
  // retired or unavailable model through the same recovery UI as the gate.
  const initialDock = needsDockModel() ? loadDock() : undefined;
  const tourLink = directView();
  const car = sportsCar(scene, canvas, tourLink ? undefined : nearbyCar(record.state));
  let trials: import("./trials").Trials | undefined;
  let rider: import("./passenger").Passenger | undefined;
  const playerModel = protagonist(
    scene,
    characterForSave(record.state),
    outfitForSave(record.state),
  );
  const saveAccess: SaveAccess = {};
  const saves = connectSaves(
    game,
    async (state) => {
      const { x, z } = state.approachPoint ?? subjectOf(state);
      // Only the initial save is hidden behind a tour. A later import
      // always needs the saved surface before it replaces the player.
      const hidden = tourLink && state === record.state;
      const selection = state !== record.state && nearbyCar(state);
      await Promise.all([
        state === record.state ? campus.surface : campus.ready(),
        (!hidden || state.rooftop) && needsDeck(x, z, 5) && loadDock(),
        selection && car.prepare(selection),
        state !== record.state &&
          playerModel.then((player) =>
            player.prepareCharacter(characterForSave(state), outfitForSave(state)),
          ),
      ]);
    },
    record,
    () => rider?.home ?? trials?.home ?? game.snapshot(),
    saveAccess,
  );
  // Tours hide the player. A slow equipment chunk must not delay a photo.
  if (!tourLink) {
    if (record.state?.biking) prepareModules("moto", "low");
    if (record.state?.boating) {
      // The social HUD starts later. Restore the choice before the first ride.
      const { StampBook } = await import("./stamp-book");
      game.waterPass = new StampBook();
      if (!game.waterPass.paddle) prepareModules("surf", "low");
    }
    if (record.state?.flightY !== undefined && seriesOf[characterForSave(record.state)] === "jet")
      prepareModules("flight", "low");
  }
  const sky = atmosphere(scene, tier);
  const sun = lighting(scene);
  if (tier === "mobile") sun.shadow.mapSize.set(768, 768);
  const adapt = resolution(renderer, camera, tier);
  const [, student, autosave] = await Promise.all([
    campus.surface,
    playerModel,
    saves,
    initialDock,
  ]);
  if (record.state && !tourLink) await student.prepare(game, "resume");
  const updateActors = actors(scene, student, car.update, renderer, camera);
  let skyMode = -1;
  const petals = drifting(scene);
  let walk: ReturnType<typeof import("./pedestrians").pedestrians> | undefined;
  let people: Promise<void> | undefined;
  function startPeople() {
    return (people ??= import("./pedestrians")
      .then(({ pedestrians }) => {
        walk = pedestrians(scene, game, tier !== "high");
        canvas.dataset.pedestrians = "ready";
      })
      .catch((error) => {
        canvas.dataset.pedestrians = "error";
        console.warn("Pedestrians unavailable", error);
      }));
  }
  await campus.showEntrance();

  const draw = await graphics(scene, camera, sun, renderer, tier);
  const guideModules = () => Promise.all([import("./viewpoints"), import("./scene-guide")]);
  const initialGuide = tourLink || import.meta.env.DEV ? await guideModules() : undefined;
  if (import.meta.env.DEV) Object.assign(window, { game, walkCamera: camera });
  let waiting = false;
  let retryAfter = 0;
  const hint = document.getElementById("mapHint")!;
  const menu = document.querySelector<HTMLDialogElement>("#menu")!;
  // The dialog close event runs on a later frame. A guide opened after
  // Resume already belongs to the next visit, even in the same input task.
  let generation = 0;
  const observeClose = (changes: MutationRecord[]) => {
    if (changes.some((change) => change.oldValue !== null)) generation++;
  };
  const visibility = new MutationObserver(observeClose);
  visibility.observe(menu, { attributeFilter: ["open"], attributeOldValue: true });
  function menuGeneration() {
    observeClose(visibility.takeRecords());
    return generation;
  }
  const { input, advance, arrived, bindGuide, followPoint } = controls(
      game,
      prepareArrival,
      () => campus.ready(),
      car,
    ),
    sound = audio((message) => input.notify(message));
  input.browseCars = async (panel, current) => {
    // Closing the loading dialog must also unlock quick change, even
    // when the network has stalled before the showroom module arrived.
    const closed = new Promise<undefined>((resolve) =>
      panel.addEventListener("close", () => resolve(undefined), { once: true }),
    );
    const showroom = await Promise.race([import("./garage"), closed]);
    if (showroom && panel.open) return showroom.browse(panel, current, car.prepare, renderer);
  };
  input.captureClassroomWindow = () =>
    import("./classroom-window").then(({ captureClassroomWindow }) =>
      captureClassroomWindow(scene, renderer),
    );
  document.getElementById("lakeFlight")!.onclick = () => {
    game.restore(lakeFlight(game.snapshot(), camera.aspect));
    arrived("芙蓉湖 · 日落  ｜  滑动环顾，松手悬停");
  };
  // Context attributes and shadow resources are fixed at startup. Only
  // rebuild after the normal revision-checked save really succeeded.
  const qualityStatus = document.getElementById("qualityStatus")!;
  function bindQuality(id: string, choice: Choice) {
    const button = document.getElementById(id)!;
    const active = canvas.dataset.quality === (choice === "high" ? "high" : "mobile");
    button.setAttribute("aria-pressed", String(active));
    button.onclick = () => {
      if (active) return;
      if (!autosave(performance.now() / 1000, true, true)) {
        qualityStatus.textContent = "进度未保存，暂未切换";
        return;
      }
      try {
        localStorage.setItem(qualityKey, choice);
      } catch {
        qualityStatus.textContent = "无法保存画质，请检查存储权限";
        return;
      }
      location.reload();
    };
  }
  bindQuality("qualityLow", "low");
  bindQuality("qualityHigh", "high");
  // Load the dining controls only in the vicinity of the covered gallery.
  let retryNanguang = 0;
  function visitNanguang(now: number) {
    const available = !trials?.active && !rider?.active && !social?.posingTogether;
    if (input.nanguangMeal) {
      input.nanguangMeal.refresh(available);
      return;
    }
    const { x, z } = game.player;
    if (
      !available ||
      now < retryNanguang ||
      !game.walkingOnGround ||
      x < -562 ||
      x > -509 ||
      z < -94 ||
      z > -57
    )
      return;
    if (campus.local()) {
      if (deferred) startDistrict();
      return;
    }
    retryNanguang = Infinity;
    void import("./nanguang-meal")
      .then(({ createNanguangMeal }) => {
        input.nanguangMeal = createNanguangMeal(game, {
          scene,
          pause: () => {
            input.pauseVisit();
            if (input.navigation) input.navigation.following = false;
          },
          wake: invalidate,
        });
        invalidate();
      })
      .catch(() => {
        retryNanguang = performance.now() + 5000;
        input.notify("餐厅互动暂时不可用，请稍后再试");
      });
  }
  let retrySupper = 0;
  let retryWater = 0;
  let retryBench = 0;
  let bottle: ReturnType<typeof import("./furong6-water-bottle").waterBottle> | undefined;
  let updateWindow:
    | typeof import("./furong-supper-visual-state").updateFurongSupperWindow
    | undefined;
  const pauseEncounter = () => {
    input.pauseVisit();
    if (input.navigation) input.navigation.following = false;
  };
  function visitFurong(now: number, seconds: number) {
    const available = !trials?.active && !rider?.active && !social?.posingTogether;
    input.furongSupper?.refresh(available, now);
    input.furongWater?.refresh(available, seconds);
    if (!available || !game.walkingOnGround) return;
    const { x, z } = game.player;
    if (now >= retryBench && x > -225 && x < -141 && Math.abs(z - tunnelZ(x)) < 16) {
      retryBench = Infinity;
      void import("./furong-water-bench")
        .then(({ furongWaterBenchVisual }) => {
          scene.add(furongWaterBenchVisual());
          invalidate();
        })
        .catch(() => {
          retryBench = performance.now() + 5000;
        });
    }
    if (game.underground) return;
    const nearSupper = now >= retrySupper && x > -310 && x < -254 && z > -186 && z < -127;
    const nearWater = now >= retryWater && Math.hypot(x + 319.34, z + 80.17) < 16;
    if (!nearWater && !nearSupper) return;
    if (campus.local()) {
      if (deferred) startDistrict();
      return;
    }
    if (nearWater) {
      retryWater = Infinity;
      void Promise.all([import("./furong-water-hud"), import("./furong6-water-bottle")])
        .then(([{ createFurongWaterHud }, { waterBottle }]) => {
          bottle = waterBottle();
          bottle.visible = false;
          scene.add(bottle);
          input.furongWater = createFurongWaterHud(game, {
            clearInput: pauseEncounter,
            wake: invalidate,
          });
          invalidate();
        })
        .catch(() => {
          retryWater = performance.now() + 5000;
          input.notify("超市互动暂时不可用，请稍后再试");
        });
    }
    if (nearSupper) {
      retrySupper = Infinity;
      void Promise.all([
        import("./furong-supper"),
        import("./framing"),
        import("./furong-supper-visual-state"),
      ])
        .then(([{ createFurongSupper }, { downloadFrame }, { updateFurongSupperWindow }]) => {
          updateWindow = updateFurongSupperWindow;
          input.furongSupper = createFurongSupper(game, {
            scene,
            pause: pauseEncounter,
            wake: invalidate,
            takePhoto: () => {
              gallerySnapshot = () => {
                if (input.furongSupper?.active)
                  downloadFrame(canvas, "芙蓉餐厅 · 一楼夜宵", (blob) => {
                    if (!blob) input.notify("照片未能保存，请重试");
                  });
              };
              invalidate();
            },
          });
          invalidate();
        })
        .catch(() => {
          retrySupper = performance.now() + 5000;
          input.notify("夜宵互动暂时不可用，请稍后再试");
        });
    }
  }
  const updateHaiyun = haiyunVisit(input, scene, renderer, () => invalidate());
  let retryStreet = 0;
  function visitStreet(now: number, active: boolean) {
    const { x, z } = camera.position;
    const district =
      x > 1020 && x < 1350 && z > -475 && z < -62
        ? "market"
        : x < -1060 && x > -1510 && z > -762 && z < -335
          ? "cats"
          : undefined;
    if (input.street) input.street.update(district, active);
    else if (district && now >= retryStreet) {
      retryStreet = Infinity;
      void import("./street-visit")
        .then(({ startStreetVisit }) => {
          input.street = startStreetVisit(scene, input, tier === "high", () => invalidate());
          invalidate();
        })
        .catch((error) => {
          retryStreet = performance.now() + 6000;
          console.warn("街角互动暂未载入", error);
        });
    }
  }
  const updatePhysics = physicsVisit(input, scene, () => invalidate());
  let retryQinye = 0;
  let gallerySnapshot: (() => void) | undefined;
  function visitGallery(now: number) {
    const available = !trials?.active && !rider?.active && !social?.posingTogether;
    if (input.qinyeSeat) {
      input.qinyeSeat.refresh(available);
      return;
    }
    const { x, z } = game.player;
    if (
      !available ||
      now < retryQinye ||
      !game.walkingOnGround ||
      x < -495 ||
      x > -445 ||
      z < -425 ||
      z > -374
    )
      return;
    if (campus.local()) {
      if (deferred) startDistrict();
      return;
    }
    retryQinye = Infinity;
    void Promise.all([
      import("./qinye-seat-hud"),
      import("./qinye-gallery-plan"),
      import("./framing"),
    ])
      .then(([{ createQinyeSeatHud }, { qinyeChairs }, { downloadFrame }]) => {
        input.qinyeSeat = createQinyeSeatHud(game, {
          chairs: qinyeChairs,
          clearInput: () => {
            input.releaseMouse();
            input.clearInput();
            if (input.navigation) input.navigation.following = false;
          },
          takePhoto: () => {
            gallerySnapshot = () => {
              if (input.qinyeSeat?.canPhotograph)
                downloadFrame(canvas, "勤业餐厅 · 弧廊座席", (blob) => {
                  if (!blob) input.notify("照片未能保存，请重试");
                });
            };
            invalidate();
          },
          wake: invalidate,
        });
        invalidate();
      })
      .catch(() => {
        retryQinye = performance.now() + 5000;
        input.notify("弧廊座席暂时不可用，请稍后再试");
      });
  }
  let nextRecital = 0;
  function visitHall(now: number) {
    if (input.recital) {
      input.recital.refresh();
      return;
    }
    const { x, z } = game.player;
    if (
      now < nextRecital ||
      !game.walkingOnGround ||
      x < 475 ||
      x > 522 ||
      z < 346 ||
      z > 424 ||
      game.height < 22 ||
      game.height > 30.5
    )
      return;
    // The local aisle already supports walking. Seat selection needs
    // the actual rows, risers and stage in the streamed hall.
    if (campus.local()) {
      if (deferred) startDistrict();
      return;
    }
    nextRecital = Infinity;
    void import("./arts/recital")
      .then(({ recital }) => {
        input.recital = recital(input, scene, sound);
      })
      .catch(() => {
        nextRecital = performance.now() + 5000;
        input.notify("选座暂时不可用，稍后重试");
      });
  }
  const panel = document.querySelector<HTMLDialogElement>("#trialPanel")!;
  type Story = { id: "sword" | "night"; end: (success: boolean, error?: string) => void };
  async function openTrials(link?: string, story?: Story) {
    if (
      waiting ||
      panel.open ||
      trials?.active ||
      rider?.active ||
      !document.getElementById("viewfinder")!.hidden ||
      document.querySelector("dialog[open]:not(#menu)")
    )
      return;
    input.releaseMouse();
    input.clearInput();
    document.getElementById("compact")!.hidden = true;
    panel.showModal();
    try {
      const { Trials } = await import("./trials");
      if (!panel.open) return;
      trials ??= new Trials(
        panel,
        input,
        scene,
        async (course) => {
          await Promise.all([
            campus.ready(),
            student.prepare(
              {
                biking: course === "flight" || course === "tunnel",
                boating: false,
                flying: course === "flight",
              },
              "trial",
            ),
          ]);
        },
        sound.cue,
      );
      input.trials = trials;
      if (story) trials.story(story.id, story.end);
      else trials.choose(link);
    } catch (error) {
      console.warn(error);
      panel.close();
      if (story) story.end(false, "挑战加载失败，请重试");
      else input.notify("挑战暂时无法打开，请检查网络后重试");
    }
  }
  document.getElementById("trialOpen")!.onclick = () => void openTrials();
  let journey: import("./wardrobe-flow").View | undefined;
  const wardrobeOpen = document.getElementById("wardrobeOpen") as HTMLButtonElement;
  async function dress(reward = false) {
    if (
      waiting ||
      journey ||
      trials?.active ||
      rider?.active ||
      document.querySelector("dialog[open]:not(#menu)")
    )
      return;
    if (!menu.open) input.openMap();
    const ticket = menuGeneration();
    wardrobeOpen.disabled = true;
    try {
      const { wardrobeFlow } = await import("./wardrobe-flow");
      if (
        !menu.open ||
        ticket !== menuGeneration() ||
        document.querySelector("dialog[open]:not(#menu)")
      )
        return;
      wardrobeFlow(
        {
          input,
          scene,
          camera,
          prepare: student.prepareCharacter,
          ready: () => campus.ready(),
          view: (next) => {
            journey = next;
            skyMode = -1;
          },
          campus: () => social,
          story: (id, end) => void openTrials(undefined, { id, end }),
          save: () => autosave(performance.now() / 1000, true),
        },
        reward,
      );
    } catch (error) {
      console.warn("Wardrobe unavailable", error);
      if (menu.open) hint.textContent = "角色装扮加载失败，请联网重试";
      else input.notify("角色装扮加载失败，请重试");
    } finally {
      wardrobeOpen.disabled = false;
    }
  }
  input.openReward = () => void dress(true);
  wardrobeOpen.onclick = () => void dress();
  const journal = document.querySelector<HTMLDialogElement>("#album")!;
  let album: import("./album").Album | undefined;
  async function openAlbum() {
    if (
      waiting ||
      rider?.active ||
      trials?.active ||
      !document.getElementById("viewfinder")!.hidden ||
      document.querySelector("dialog[open]:not(#menu)")
    )
      return;
    input.releaseMouse();
    input.clearInput();
    menu.close();
    document.getElementById("compact")!.hidden = true;
    journal.showModal();
    try {
      const { Album } = await import("./album");
      if (!journal.open) return;
      album ??= new Album(journal, camera, scene, sun, canvas, campus.ready, sound.cue);
      album.open();
    } catch (error) {
      console.warn(error);
      journal.close();
      input.notify("相册暂时无法打开，请检查网络后重试");
    }
  }
  document.getElementById("albumOpen")!.onclick = () => void openAlbum();
  let buses: import("./transit").Transit | undefined;
  let loading: Promise<void> | undefined;
  let retryBuses = 0;
  function requestStations() {
    if (!buses && !loading && performance.now() >= retryBuses) void loadBuses().catch(console.warn);
  }
  let photograph: ReturnType<typeof import("./viewpoints").viewpoints> | undefined;
  let tour: Promise<void> | undefined;
  let muralAngle: typeof import("./scene-guide").nearbyMuralAngle | undefined;
  function guides() {
    return (tour ??= campus
      .ready()
      .then(() => initialGuide ?? guideModules())
      .then(([{ viewpoints }, entries]) => {
        bindGuide(entries);
        muralAngle = entries.nearbyMuralAngle;
        photograph = viewpoints(
          camera,
          sun,
          scene,
          game,
          followPoint,
          requestStations,
          prepareArrival,
        );
        return photograph.initial;
      })
      .catch((error) => {
        tour = undefined;
        throw error;
      }));
  }
  function openOnSiteGuide(available: () => boolean, open: () => void) {
    const visit = menuGeneration();
    const location = game.relocations;
    const here = () =>
      !waiting &&
      visit === menuGeneration() &&
      location === game.relocations &&
      !trials?.active &&
      !rider?.active &&
      !document.querySelector("dialog[open]") &&
      !document.getElementById("hud")!.hidden &&
      available();
    if (!here()) return;
    input.pauseVisit();
    if (photograph) return open();
    prepareModules("guide", "auto");
    waitFor(guides(), () => {
      if (!here()) return;
      input.pauseVisit();
      open();
    });
  }
  const muralVisit = document.getElementById("muralVisit")!;
  input.openMural = () =>
    openOnSiteGuide(
      () => !muralVisit.hidden && game.underground && game.walkingOnGround && !game.seated,
      () => {
        const angle = muralAngle?.(game.player.x, game.player.z, game.view);
        if (angle === undefined) input.notify("靠近画墙，面向想看的作品再取景");
        else photograph?.openMural(angle);
      },
    );
  muralVisit.onclick = input.openMural;
  input.readInscription = () =>
    openOnSiteGuide(
      () =>
        canReadInscription(game) &&
        document.getElementById("target")!.dataset.route === "inscription",
      () => photograph?.readInscription(),
    );
  input.openMuseum = (site) =>
    openOnSiteGuide(
      () => {
        const target = document.getElementById("target")!.dataset;
        const { x, z } = game.player;
        return (
          target.route === "museum" &&
          target.site === site &&
          game.walkingOnGround &&
          !game.underground &&
          !game.footSupport?.floor &&
          museumApproach(x, z) === site
        );
      },
      () => photograph?.openMuseum(site),
    );
  if (initialGuide) await guides();
  // Unknown photo links fall through to the restored game.
  if (tourLink && record.state && document.getElementById("viewfinder")!.hidden)
    await student.prepare(game, "resume");
  function waitFor(job: Promise<unknown>, action = () => {}) {
    if (waiting) return;
    waiting = true;
    status.textContent = "正在载入目的地…";
    status.hidden = false;
    job
      .then(() => {
        status.hidden = true;
        if (hint.textContent === status.textContent) hint.textContent = "点击地图传送到选中位置";
        waiting = false;
        retryAfter = 0;
        action();
      })
      .catch((error) => {
        console.warn(error);
        waiting = false;
        // An unknown photo link can fall back to a saved walker on the
        // pontoon before the first frame. The in-game HUD is still inert.
        if (window.simingStartup) {
          retryAfter = Infinity;
          window.simingStartup.fail();
          return;
        }
        if (error instanceof MissingTransfer) {
          retryAfter = Infinity;
          offerRefresh(status, "校园已更新，请刷新页面");
          if (menu.open) offerRefresh(hint, "校园已更新，请刷新页面 ");
          return;
        }
        retryAfter = performance.now() + 5000;
        status.textContent = "目的地载入失败，请重试";
        if (menu.open) offerRefresh(hint, "目的地载入失败，请重试或");
        setTimeout(() => {
          if (!waiting && !status.querySelector("button")) status.hidden = true;
        }, 2500);
      });
  }
  function prepareArrival(target: Point & { yaw: number }, arrive: () => void) {
    if (waiting) return;
    const missingDock = canvas.dataset.watersports !== "ready";
    const dock = missingDock && needsDeck(target.x, target.z, 10);
    // A blocked pin can move up to 80 m onto the floating arm, which
    // extends another 12 m from shore. Cars cannot land on the deck.
    const checkLanding =
      missingDock && !dock && !game.driving && needsDeck(target.x, target.z, 100);
    const district = canvas.dataset.buildings !== "ready";
    if (!district && !dock && !checkLanding) return arrive();
    if (district && game.loadedAt?.(target)) {
      const landing = game.teleportLanding(target, target.yaw);
      if (landing && game.loadedAt(landing)) return arrive();
    }
    // Claim any nearby pieces now. A slow district should never serialize
    // the dock download or put the player onto an invisible deck.
    const visit = menuGeneration();
    if (menu.open) hint.textContent = "正在载入目的地…";
    async function ready() {
      if (dock) return Promise.all([campus.ready(), loadDock()]);
      if (district) await campus.ready();
      // Resolve an indirect arrival against the complete collision map.
      if (checkLanding && visit === menuGeneration()) {
        const landing = game.teleportLanding(target, target.yaw);
        if (landing && needsDeck(landing.x, landing.z, 0)) await loadDock();
      }
    }
    waitFor(ready(), () => {
      if (visit === menuGeneration()) arrive();
    });
  }
  let social: import("./campus-life").CampusLife | undefined;
  let playable = false;
  let deferred = campus.staged;
  // On a constrained connection leave a stationary player at the gate.
  // Start early enough for a moving player, even with data saving enabled.
  function startDistrict() {
    deferred = false;
    void campus.ready().catch(console.warn);
  }
  function background(event?: Event) {
    if (event?.type === "online" && canvas.dataset.buildings === "error") deferred = true;
    // While an idle transfer is running, movement or a navigation may
    // still claim it. A visibility or connection change resumes parked parts.
    if (playable && deferred && canWarm())
      void campus.warm().catch((error) => {
        deferred = false;
        console.warn(error);
      });
  }
  if (campus.staged) {
    const controller = new AbortController();
    onWarmChange(background, controller.signal);
    if (campus.local())
      game.requestRoofs = () => {
        if (!waiting) waitFor(campus.ready(), () => document.getElementById("flight")!.click());
        return true;
      };
    game.canTravel = (point) => {
      if (game.loadedAt?.(point)) return true;
      if (!waiting && performance.now() >= retryAfter) waitFor(campus.ready());
      return false;
    };
    canvas.addEventListener(
      "districtready",
      () => {
        game.canTravel = undefined;
        game.requestRoofs = undefined;
        deferred = false;
        controller.abort();
      },
      { once: true },
    );
  }
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const trigger = target.closest<HTMLElement>(
        "#reset,#lakeFlight,#birdOpen,#photos,#collegeTour,#sceneTour,#sportsTour,#slopeOpen,#busOpen,#lingyun,#law",
      );
      if (!trigger || (trigger.id === "reset" && !campus.local())) return;
      const view = trigger.matches("#birdOpen,#photos,#collegeTour,#sceneTour,#sportsTour");
      if (canvas.dataset.buildings === "ready" && (!view || photograph)) return;
      e.stopImmediatePropagation();
      if (waiting) return;
      // This is an explicit navigation, even on a metered connection.
      // Download in parallel but wait for the district before evaluating.
      if (view) prepareModules("guide", "auto");
      if (trigger.id === "birdOpen" || trigger.id === "sportsTour") prepareModules("bird", "auto");
      if (trigger.id === "slopeOpen") prepareModules("slopes", "auto");
      if (trigger.id === "busOpen") prepareModules("transit", "auto");
      const visit = menuGeneration();
      hint.textContent = "正在载入目的地…";
      waitFor(view ? guides() : campus.ready(), () => {
        if (visit === menuGeneration() && menu.open)
          trigger.dispatchEvent(new MouseEvent("click", e));
      });
    },
    true,
  );
  let forest: Awaited<ReturnType<typeof import("./aerial-forest").aerialForest>>;
  function needsForest() {
    if (document.hidden || canvas.dataset.buildings !== "ready") return false;
    const eye = camera.position;
    if (eye.y > 30 && eye.y - terrainHeight(eye.x, eye.z) > 25) return true;
    // A street-level return should have the same skyline as a landing here.
    // Keep the full planting pass off the gate and the first playable frame.
    const { x, z } = game.subject;
    return playable && !game.underground && x > 1060 && x < 1480 && z > 273 && z < 760;
  }
  let preparing = false;
  function loadBuses(background = false) {
    if (loading) return loading;
    canvas.dataset.transit = "loading";
    // Direct tickets can open on the gate tile. Import the code immediately,
    // but sample route heights and attach shelters only once the full survey
    // and its collision list have replaced the temporary district.
    return (loading = Promise.all([import("./transit"), campus.ready(), startPeople()])
      .then(([m]) => m.transit(scene, game, tier === "high", background, tickets))
      .then((t) => {
        buses = t;
        canvas.dataset.transit = "ready";
      })
      .catch((e) => {
        loading = undefined;
        retryBuses = e instanceof MissingTransfer ? Infinity : performance.now() + 30000;
        canvas.dataset.transit = "error";
        throw e;
      }));
  }
  const tickets: import("./ride-stops").ShowTickets = async (id, line) => {
    if (
      rider?.active ||
      trials?.active ||
      document.getElementById("rideTicket") ||
      !document.getElementById("viewfinder")!.hidden
    )
      return;
    input.releaseMouse();
    input.clearInput();
    const ticket = document.createElement("dialog");
    ticket.id = "rideTicket";
    ticket.setAttribute("aria-label", "公交乘车");
    ticket.innerHTML =
      '<form method="dialog" class="buttons"><span role="status">正在查询班次…</span><button>取消</button></form>';
    ticket.onclose = () => ticket.remove();
    document.body.append(ticket);
    ticket.showModal();
    try {
      const [mod] = await Promise.all([import("./passenger"), loadBuses()]);
      if (!ticket.open || !buses) return;
      rider ??= new mod.Passenger(input, buses, scene, sound.cue);
      input.ride = rider;
      rider.choose(ticket, id, line);
    } catch (error) {
      console.warn(error);
      if (!ticket.open) return;
      ticket.querySelector("span")!.textContent = "班次加载失败，请稍后再试";
    }
  };
  document.getElementById("busOpen")!.onclick = () => {
    if (waiting || !menu.open) return;
    const request = menuGeneration();
    const panel = import("./transit-map");
    waitFor(
      Promise.all([loadBuses(), panel]).then(([, m]) => {
        if (request === menuGeneration() && menu.open && buses)
          m.openTransit(game, buses, arrived, tickets, (point) => input.followPoint(point, false));
      }),
    );
  };
  let retryForest = 0;
  let gallery: ReturnType<typeof import("./furong-art").muralGallery> | undefined;
  let retryGallery = 0;
  let liningReady = false,
    liningChanged = false,
    retryLining = 0;
  function visitLingyun(now: number) {
    const { x, y, z } = camera.position;
    if (
      !liningReady &&
      now >= retryLining &&
      y > 28 &&
      y < 120 &&
      (x - 190) ** 2 + (z - Math.max(-165.5, Math.min(-58, z))) ** 2 < 85 ** 2 &&
      navigator.onLine &&
      canvas.dataset.buildings === "ready"
    ) {
      retryLining = Infinity;
      canvas.dataset.lingyunLining = "loading";
      void import("./lingyun-finish")
        .then(({ finishLining }) => {
          finishLining(scene);
          liningReady = liningChanged = true;
          canvas.dataset.lingyunLining = "ready";
        })
        .catch(() => {
          canvas.dataset.lingyunLining = "fallback";
          retryLining = performance.now() + 10000;
        });
    }
    const changed = liningChanged;
    liningChanged = false;
    return changed;
  }
  function showMurals(photo: boolean, now: number) {
    const { x, y, z } = camera.position;
    if (
      x < -228 ||
      x > 835 ||
      y > tunnelFloor + 4.75 ||
      y < tunnelFloor ||
      Math.abs(z - tunnelZ(x)) > 4.15 ||
      canvas.dataset.buildings !== "ready"
    ) {
      gallery?.hide();
      return false;
    }
    if (gallery) return gallery.draw(camera, photo, now);
    if (now >= retryGallery) {
      retryGallery = Infinity;
      canvas.dataset.murals = "loading";
      void import("./furong-art")
        .then(({ muralGallery }) => {
          gallery = muralGallery(scene, canvas);
        })
        .catch(() => {
          canvas.dataset.murals = "error";
          retryGallery = performance.now() + 5000;
        });
    }
    return false;
  }
  const sites = monumentSites();
  const visitLandmarks = landmarkVisits(scene, canvas, camera);
  const journeyFocus = new T.Vector3(),
    projection = new T.Vector3();
  function journeyInFrame(x: number, y: number, z: number) {
    projection.set(x, y, z).project(camera);
    return (
      Math.abs(projection.x) < 1.15 &&
      Math.abs(projection.y) < 1.15 &&
      projection.z < 1 &&
      projection.z > 0
    );
  }
  const { warm, pause } = nearby(sites);
  function monumentStatus(site: Monument, state: "loading" | "ready" | "error") {
    canvas.setAttribute("data-" + site.name, state);
    const has = (value: string) =>
      sites.some((s) => canvas.getAttribute("data-" + s.name) === value);
    canvas.dataset.monuments = has("loading") ? "loading" : has("error") ? "error" : "ready";
  }
  let elapsed = 0,
    first = true;
  let returningFromTour = tourLink && !!record.state;
  let photo = false;
  const canRest = standby(camera, game, tier === "high");
  const traveling = () => !!(rider?.active && !rider.waiting) || input.steering || game.inMotion;
  let practice: ReturnType<typeof import("./shootaround").createShootaround> | undefined;
  let tennis: ReturnType<typeof import("./dongyuan-tennis").createDongyuanTennis> | undefined;
  let retryTennis = 0;
  let retryCourt = 0;
  function updateCourt(now: number, delta: number) {
    const available =
      !photo &&
      !trials?.active &&
      !rider?.active &&
      !game.seated &&
      !social?.posingTogether &&
      game.walkingOnGround &&
      canvas.dataset.buildings === "ready";
    const { x, z } = game.player;
    const byNet = available && Math.abs(x + 389.48) < 18 && Math.abs(z + 231.2) < 21;
    if (tennis) {
      tennis.update(delta, byNet);
    } else if (byNet && now >= retryTennis) {
      retryTennis = Infinity;
      void Promise.all([import("./dongyuan-tennis"), import("./dongyuan-pair")])
        .then(([{ createDongyuanTennis }, { createDongyuanPair }]) => {
          const pair = createDongyuanPair({
            position: () => ({ x: game.player.x, z: game.player.z }),
            wake: invalidate,
          });
          tennis = createDongyuanTennis(scene, game, { pair, wake: invalidate });
          invalidate();
        })
        .catch((error) => {
          retryTennis = performance.now() + 15000;
          console.warn("网球场加载失败", error);
        });
    }
    const byHoop =
      available && Math.abs(game.player.x + 1088.7) < 30 && Math.abs(game.player.z + 162.17) < 30;
    if (practice) {
      practice.update(delta, byHoop);
    } else if (byHoop && now >= retryCourt) {
      retryCourt = Infinity;
      void import("./shootaround")
        .then(({ createShootaround }) => {
          practice = createShootaround(scene, camera, game, { wake: invalidate });
          invalidate();
        })
        .catch((error) => {
          retryCourt = performance.now() + 15000;
          console.warn("投篮练习加载失败", error);
        });
    }
  }
  const liveJourney = () => (journey?.active === false ? undefined : journey);
  const active = () =>
    (game.character === "ironman" && game.armor.changing && !photo) ||
    !!input.lap?.active ||
    !!input.haiyunDining?.animated ||
    !!input.physics?.animated ||
    input.furongWater?.drinkProgress !== undefined ||
    input.furongSupper?.phase === "eating" ||
    !!practice?.animated ||
    !!tennis?.animated ||
    !!liveJourney() ||
    !!album?.shooting ||
    (!photo && !!(trials?.timing || traveling() || input.navigation?.state === "planning"));
  function frame(now: number, dt: number, settled: boolean, inputDt: number, refresh: boolean) {
    const t = now / 1000;
    const filming = album?.shooting;
    const lens = liveJourney();
    photo = !!lens || filming || (photograph?.update() ?? false);
    // Closing a tour (or opening an unknown link) can reveal a saved
    // walker on the pontoon. A tour jump may have moved them elsewhere.
    if (!photo && returningFromTour) {
      const { x, z } = game.subject;
      if (needsDeck(x, z, 5) && canvas.dataset.watersports !== "ready") {
        if (!waiting && now >= retryAfter) waitFor(loadDock());
        return;
      }
      returningFromTour = false;
    }
    const seconds = Math.min(dt / 1000, 0.12);
    const playTime = Math.min(inputDt / 1000, seconds);
    if (!photo && !rider?.active && seconds > playTime) {
      // Advance pedestrians through the idle part of the interval, before
      // the first movement input. The traffic solver gets the full interval.
      for (let rest = seconds - playTime; rest > 1e-8; rest -= 1 / 60)
        game.crowd?.step(Math.min(rest, 1 / 60), game);
    }
    const playing = !photo && advance(playTime, t);
    if (playing || photo) {
      const available = playing && !trials?.active && !rider?.active && !social?.posingTogether;
      updatePhysics(seconds, available);
      updateHaiyun(seconds, available);
    }
    if (playing) {
      visitHall(now);
      visitGallery(now);
      visitNanguang(now);
      visitFurong(now, seconds);
    } else if (photo) {
      input.class202?.leave();
      input.recital?.leave();
      input.nanguangMeal?.reset();
      input.furongSupper?.reset();
      input.furongWater?.leave();
      input.furongWater?.refresh(false);
      input.qinyeSeat?.leave();
      input.qinyeSeat?.refresh(false);
      gallerySnapshot = undefined;
    }
    autosave(t);
    sound(game, !playing || game.seated);
    if (!playing && !photo) return;
    adapt(t, settled ? 0 : inputDt);
    input.navigation?.project(scene, !photo && !game.seated && !rider?.active && !trials?.active);
    const delta = seconds * (filming ? album!.rate : 1);
    elapsed += delta;
    if (filming) album!.compose(elapsed, delta);
    if (lens) {
      lens.compose(elapsed, delta);
      if (skyMode !== lens.light) {
        skyMode = lens.light;
        setLight(scene, sun, skyMode);
        lightOffset.copy(sunVector).multiplyScalar(67);
      }
      camera.getWorldDirection(sun.target.position).multiplyScalar(12).add(camera.position);
      sun.position.copy(sun.target.position).add(lightOffset);
    } else if (!photo) {
      if (skyMode !== game.daylight) {
        skyMode = game.daylight;
        setLight(scene, sun, skyMode);
        lightOffset.copy(sunVector).multiplyScalar(67);
      }
      if (rider?.active) rider.view.compose(camera);
      else
        follow(
          game,
          camera,
          chase,
          seconds,
          input.diningChair,
          input.physics?.occupied || input.class202?.occupied,
          input.reading?.fov(camera.aspect),
        );
      const { x, z } = game.subject;
      sun.target.position.set(Math.round(x), Math.round(game.height), Math.round(z));
      sun.position.copy(sun.target.position).add(lightOffset);
      trials?.draw(t);
    } else skyMode = -1;
    visitStreet(now, playing && !trials?.active && !rider?.active && !social?.posingTogether);
    updateChemistryFoliage(
      camera,
      !photo &&
        !lens &&
        !rider?.active &&
        !game.roomView &&
        game.walkingOnGround &&
        !game.underground
        ? { x: game.player.x, y: game.height, z: game.player.z }
        : undefined,
    );
    // Update avatar visibility with this frame's chase clearance.
    const friendsChanged = social?.frame(
      now,
      !!(photo || game.seated || trials?.active || rider?.active),
    );
    updateCourt(now, seconds);
    const supper = input.furongSupper;
    const water = input.furongWater;
    updateWindow?.(scene, camera.position, t, supper?.phase === "ordered");
    const hide = photo || !!social?.posingTogether || !!tennis?.localAthlete;
    const heldTray = supper?.heldTray ?? input.haiyunDining?.heldTray;
    const tableTray = supper?.tableTray ?? input.haiyunDining?.tableTray;
    if (bottle) bottle.visible = !!water?.held && !hide && !heldTray && !tableTray;
    const action =
      !hide && (heldTray || tableTray || bottle?.visible)
        ? {
            heldTray,
            tableTray,
            eating: supper?.eating,
            bottle: bottle?.visible ? bottle : undefined,
            drinkProgress: water?.drinkProgress,
          }
        : undefined;
    updateActors(game, elapsed, hide, input.diningChair, action);
    if (buses && !rider?.active && !filming && delta > 0) buses.move(delta);
    const liningChange = visitLingyun(now);
    const muralChange = showMurals(photo, now);
    const still =
      !lens &&
      !friendsChanged &&
      !liningChange &&
      !muralChange &&
      !refresh &&
      (canRest(settled && !active(), photo, canvas.height) || (settled && rider?.waiting));
    // Pick pedestrian detail from this frame’s camera, including immediately after a jump.
    if (!still) {
      petals(elapsed, game);
      walk?.(
        elapsed,
        photo,
        camera,
        canvas.height,
        photo && Number(canvas.dataset.selectedMural) > 0,
        filming || !!lens,
      );
    }
    if (forest) {
      if (!still) forest.update(camera);
    } else if (!preparing && now > retryForest && needsForest()) {
      preparing = true;
      const view = photo ? document.getElementById("viewfinder") : null;
      void import("./aerial-forest")
        .then(({ aerialForest }) =>
          aerialForest(scene, game, tier === "high", () => !view?.hidden && needsForest()),
        )
        .then((result) => {
          preparing = false;
          forest = result;
          if (forest) {
            forest.update(camera);
            canvas.dataset.grove = String(forest.count);
            invalidate();
          }
        })
        .catch((e) => {
          console.warn(e);
          preparing = false;
          retryForest = performance.now() + 30000;
        });
    }
    // Station collisions belong to the district. Keep explicit bus map
    // visits available even when the connection cannot spare background work.
    if (buses) {
      if (!still) buses.update(camera, rider?.hiddenBus, photo && !filming);
    } else if (
      playable &&
      !loading &&
      !document.hidden &&
      navigator.onLine &&
      game.walkingOnGround &&
      canvas.dataset.buildings === "ready" &&
      (Math.hypot(game.player.x - 974.503, game.player.z - 460.526) < 6.4 ||
        Math.hypot(game.player.x - 964.017, game.player.z - 470.792) < 6.4)
    ) {
      // Restoring or walking onto the station platform is an explicit local
      // need for tickets and collisions, even when prefetch is switched off.
      requestStations();
    } else if (
      playable &&
      !loading &&
      elapsed > 5 &&
      now > retryBuses &&
      canvas.dataset.buildings === "ready" &&
      (canvas.dataset.quality !== "high" || canvas.dataset.materials) &&
      canWarm()
    )
      void loadBuses(true).catch(console.warn);
    if (!still) {
      scene.userData.fullSigns = photo;
      // Desktop already updates window and canopy geometry together.
      if (canvas.dataset.quality !== "high") campus.updateDetail(camera, canvas.height, photo);
      draw(() => sky(elapsed, camera, renderer));
      if (gallerySnapshot) {
        gallerySnapshot();
        gallerySnapshot = undefined;
      }
      if (lens) lens.capture();
      else if (filming) album!.capture();
      else if (photo) photograph?.capture();
      else social?.capture(renderer);
    }
    if (first) {
      first = false;
      requestAnimationFrame(() => {
        // Park the renderer on the first complete frame if the player is
        // still typing. Do not run the game clock, tours or social presence.
        sync();
        window.simingStartup!.ready((nickname) => {
          performance.mark("xmu-playable");
          // Do not write on behalf of a second online player before the
          // social module loads and confirms the role in this window.
          if (navigator.onLine) saveAccess.pause?.(false);
          playable = true;
          void startPeople();
          sync();
          background();
          streamFinishes();
          startTelemetry();
          startInvites(
            groupPrompt(
              () => input.pauseVisit(),
              (message) => input.notify(message),
            ),
          );
          void import("./campus-life")
            .then(({ CampusLife }) => {
              social = new CampusLife(input, scene, camera, sound, nickname, saveAccess);
            })
            .catch(() => {
              // Loading a module is not a successful join. Leave the
              // active player's save untouched while this page can explore.
              saveAccess.unavailable?.();
              input.notify("联机与打卡模块暂不可用，仍可漫游");
            });
          const params = new URLSearchParams(location.search);
          const requested = params.get("challenge");
          if (params.get("feedback") === "1") document.getElementById("reportIssue")!.click();
          else if (!tourLink && !document.querySelector("dialog[open]")) {
            if (requested) void openTrials(requested);
            else if (params.get("story") === "graduation") void openAlbum();
            else if (params.get("ride") === "coast") tickets("huliBack", "2");
            else if (params.get("ride") === "campus") tickets("village", "思明校区环线");
          }
        });
      });
    }
    if (!playable) return;
    if (deferred && (game.speed !== 0 || game.flying)) startDistrict();
    // An aerial camera can be hundreds of metres from its focus. A broad
    // overview has no local destination to prepare.
    if (photo) pause();
    if (lens) {
      if (journey === lens) {
        const destination = camera
          .getWorldDirection(journeyFocus)
          .multiplyScalar(camera.position.y > 20 ? 225 : 12)
          .add(camera.position);
        visitLandmarks(destination.x, destination.z, journeyInFrame);
      }
      return;
    }
    if (filming) return;
    const focus = photo && photograph ? photograph.focus() : camera.position;
    if (!focus) return;
    const walking =
      !rider?.active && !game.driving && !game.boating && !game.biking && !game.flying;
    const landmark =
      canvas.dataset.buildings === "ready"
        ? visitLandmarks(focus.x, focus.z, photo ? photograph?.inFrame : undefined)
        : undefined;
    const dockDistance =
      !waterTraining && now >= retryDock
        ? Math.hypot(focus.x - dockOrigin.x, focus.z - dockOrigin.z)
        : Infinity;
    const behind =
      !photo &&
      dockDistance < dockRange &&
      dockDistance > 500 &&
      walking &&
      !game.onRoof &&
      game.speed === 0 &&
      dockBehind(camera, tier === "high");
    if (
      import.meta.env.PROD &&
      !photo &&
      canvas.dataset.buildings === "ready" &&
      (canvas.dataset.quality !== "high" || canvas.dataset.materials)
    ) {
      warm(
        now,
        focus.x,
        focus.z,
        !waterTraining && !retryDock && (behind ? "behind" : true),
        game.relocations,
        walking && !game.waterPass?.paddle,
        landmark,
      );
    }
    // Load the independent Blender collection when approaching Siyuan Valley.
    if (
      dockDistance < dockRange &&
      !behind &&
      (!photo || photograph!.inFrame(dockOrigin.x, lakeLevel, dockOrigin.z, 70))
    ) {
      void loadDock().catch((error) => {
        if (error instanceof MissingTransfer) {
          status.hidden = false;
          offerRefresh(status, "水上训练基地已更新，请刷新页面");
        } else console.warn(error);
      });
    }
    // Each plaza claims only its own transfer. A late response or failure
    // cannot start a neighbour's model, or prevent a visit to that plaza.
    for (const site of sites) {
      if (
        now < site.retryAt ||
        Math.hypot(focus.x - site.x, focus.z - site.z) >= monumentRange ||
        (photo && !photograph!.inFrame(site.x, terrainHeight(site.x, site.z), site.z, 18))
      )
        continue;
      site.retryAt = Infinity;
      monumentStatus(site, "loading");
      void Promise.all([import("./monuments"), modelBytes(site.name + ".glb")])
        .then(([{ loadMonument }, bytes]) => loadMonument(scene, site, bytes))
        .then(() => monumentStatus(site, "ready"))
        .catch((error) => {
          monumentStatus(site, "error");
          site.retryAt = error instanceof MissingTransfer ? Infinity : performance.now() + 15000;
          console.warn(error);
        });
    }
  }
  const { sync, startTelemetry, startInvites, invalidate } = contextEvents(
    renderer,
    (...args) => {
      frame(...args);
      return active();
    },
    () => !document.getElementById("playElsewhere") && (!!liveJourney() || !!album?.shooting),
    traveling,
    () => {
      sound(game, true);
      input.recital?.pause();
      practice?.leave();
      tennis?.leave();
      autosave(performance.now() / 1000, true);
    },
    () => !first && !playable,
  );
}

export function boot(record: ReturnType<typeof localSave>) {
  canvas = document.querySelector<HTMLCanvasElement>("#world")!;
  status = document.querySelector<HTMLElement>("#status")!;
  const tier = selectedQuality();
  const options = contextOptions(tier);
  if (detectTier() === "mobile") options.antialias = false;
  const gl = canvas.getContext("webgl2", options);
  if (gl)
    void start(gl, tier, record).catch((error) => {
      window.simingStartup?.fail();
      console.error(error);
    });
  else window.simingStartup?.fail("需要 WebGL 2 支持，请启用浏览器硬件加速。");
}

function createRenderer(context: WebGL2RenderingContext) {
  const renderer = new T.WebGLRenderer({ canvas, context });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  return renderer;
}
