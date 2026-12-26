import { expect, spyOn, test } from "bun:test";
import { Scene } from "three";
import { Game } from "../src/pages/home/game";
import { startCourse, line } from "../src/pages/home/trial-courses";
import { StoryRun, stories } from "../src/pages/home/trial-story";
import { makeStoryEffects } from "../src/pages/home/trial-story-effects";
import { Trials } from "../src/pages/home/trials";
import type { Input } from "../src/pages/home/hud";

const dt = 1 / 60;

function step(run: StoryRun, game: Game) {
  run.step(dt, game.subject, game.height, game.underground);
}

test("演武试剑 can wait indefinitely and recover a missed wind gate without skipping it", () => {
  const run = new StoryRun(stories.sword);
  const { origin, gates, width } = run.course;
  const first = gates[0]!;
  const n = line(run.course, 0);
  run.step(250, origin, origin.altitude!, false);
  expect(run.index).toBe(0);
  const beyond = { x: first.x + n.x * 4, z: first.z + n.z * 4 };
  run.step(
    1,
    { x: beyond.x - n.z * width * 3, z: beyond.z + n.x * width * 3 },
    first.altitude! + 35,
    false,
  );
  expect(run.missed).toBe(true);
  expect(run.target).toBe(first);
  run.step(1, beyond, first.altitude!, false);
  expect(run.index).toBe(0);
  run.step(1, { x: first.x - n.x * 2, z: first.z - n.z * 2 }, first.altitude!, false);
  expect(run.index).toBe(1);
  expect(run.missed).toBe(false);
});

test("the real flight physics can reach all seven wind gates and keep speed and altitude at the sword handoff", () => {
  const game = new Game();
  game.interact();
  game.visited.add(2);
  const home = game.snapshot(),
    resume = game.suspendTrip();
  const run = new StoryRun(stories.sword);
  const scene = new Scene();
  const effects = makeStoryEffects(scene, run.story.id);
  expect(startCourse(game, run.course)).toBe(true);
  effects.draw(run, game);
  expect(scene.children[0]?.visible).toBe(false);

  let joined = 0;
  for (let i = 0; i < 3900 && !run.finished; i++) {
    const target = run.target!;
    const normal = line(run.course, run.index);
    const p = game.subject;
    game.view = Math.atan2(target.x + normal.x * 4 - p.x, p.z - target.z - normal.z * 4);
    const dh = target.altitude! - game.height;
    game.tick(dt, 0, 1, false, false, Math.abs(dh) > 0.2 ? Math.sign(dh) : 0);
    step(run, game);
    if (run.joinedAt !== undefined && !joined) {
      expect(run.index).toBe(6);
      expect(game.biking).toBe(true);
      const speed = game.speed,
        height = game.height;
      game.toggleBike();
      expect(game.flying).toBe(true);
      expect(game.biking).toBe(false);
      expect(game.speed).toBe(speed);
      expect(game.height).toBe(height);
      effects.draw(run, game);
      expect(scene.children[0]?.visible).toBe(true);
      joined++;
    }
  }
  expect(joined).toBe(1);
  expect(run.index).toBe(7);
  expect(run.finished).toBe(true);
  effects.dispose();
  expect(scene.children).toHaveLength(0);
  resume();
  expect(game.snapshot()).toEqual(home);
});

test("芙蓉隧道 needs all eight gates and the safe exit before its finale", () => {
  const game = new Game();
  game.toggleBike();
  game.toggleFlight();
  game.daylight = 2;
  game.visited.add(3);
  const home = game.snapshot(),
    resume = game.suspendTrip();
  const run = new StoryRun(stories.night);
  const scene = new Scene();
  const effects = makeStoryEffects(scene, run.story.id);
  expect(startCourse(game, run.course)).toBe(true);
  effects.draw(run, game);
  expect(scene.getObjectByName("壁画黑羽")?.visible).toBe(true);
  for (let i = 0; i < 4600 && !run.leavingTunnel; i++) {
    // The origin points down the tunnel centreline, which is inside every flag.
    game.tick(dt, 0, 1, true, false);
    step(run, game);
  }
  expect(run.index).toBe(8);
  expect(game.underground).toBe(true);
  expect(run.target?.x).toBeGreaterThan(805.4);
  expect(run.finished).toBe(false);
  for (let i = 0; i < 4600 && !run.finished; i++) {
    game.tick(dt, 0, 1, true, false);
    step(run, game);
  }
  expect(run.finished).toBe(true);
  expect(game.underground).toBe(false);
  expect(game.subject.x).toBeGreaterThan(807.4);
  effects.draw(run, game);
  expect(scene.getObjectByName("壁画黑羽")?.visible).toBe(false);
  effects.dispose();
  expect(scene.children).toHaveLength(0);
  resume();
  expect(game.snapshot()).toEqual(home);
});

// The fixture delegates game movement to Game. Only the dialog and HUD need a DOM substitute.
class TrialNode extends EventTarget {
  dataset: Record<string, string> = {};
  open = false;
  hidden = false;
  id = "";
  innerHTML = "";
  classList = { toggle() {} };
  closest() {
    return this;
  }
  append() {}
  querySelector() {
    return null;
  }
  setAttribute() {}
  showModal() {
    this.open = true;
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event("close"));
  }
  button(id: string) {
    const button = new TrialNode();
    button.id = id;
    const click = new Event("click");
    Object.defineProperty(click, "target", { value: button });
    this.dispatchEvent(click);
  }
}

function stubActivity(game: Game, prepare: () => Promise<void>) {
  const panel = new TrialNode();
  const scene = new Scene();
  const body = new TrialNode();
  const nodes = new Map<string, TrialNode>();
  const records: string[] = [];
  const environment = {
    Element: TrialNode,
    document: {
      body,
      createElement: () => new TrialNode(),
      getElementById: (id: string) => {
        if (!nodes.has(id)) nodes.set(id, new TrialNode());
        return nodes.get(id)!;
      },
    },
    localStorage: {
      getItem(key: string) {
        records.push(key);
        return null;
      },
      setItem(key: string) {
        records.push(key);
      },
    },
  };
  const original = Object.keys(environment).map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );
  for (const [key, value] of Object.entries(environment))
    Object.defineProperty(globalThis, key, { configurable: true, value });
  const input = {
    g: game,
    mobile: true,
    menu: new TrialNode(),
    releaseMouse() {},
    clearInput() {},
    refresh() {},
  };
  const trials = new Trials(
    panel as unknown as HTMLDialogElement,
    input as unknown as Input,
    scene,
    prepare,
    () => {},
  );
  return {
    trials,
    panel,
    body,
    scene,
    records,
    nodes,
    cleanup() {
      for (const [key, descriptor] of original) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
    },
  };
}

const settle = () => Bun.sleep(1);

test("closing a story during preparation cannot start a late run or unlock it", async () => {
  const game = new Game();
  game.interact();
  const home = game.snapshot(),
    loading = Promise.withResolvers<void>();
  const ctx = stubActivity(game, () => loading.promise);
  const outcomes: boolean[] = [];
  try {
    ctx.trials.story("sword", (success) => {
      expect(ctx.panel.open).toBe(false);
      expect(game.snapshot()).toEqual(home);
      outcomes.push(success);
    });
    ctx.panel.button("trialStart");
    expect(ctx.panel.dataset.phase).toBe("loading");
    ctx.panel.button("trialCancel");
    loading.resolve();
    await settle();
    expect(ctx.trials.active).toBe(false);
    expect(ctx.scene.children).toHaveLength(0);
    expect(outcomes).toEqual([false]);
    expect(ctx.records).toHaveLength(0);
  } finally {
    ctx.cleanup();
  }
});

test("a failed route download keeps the same story available to retry", async () => {
  const game = new Game();
  game.interact();
  const home = game.snapshot();
  const first = Promise.withResolvers<void>();
  const second = Promise.withResolvers<void>();
  const attempts = [first, second];
  const ctx = stubActivity(game, () => attempts.shift()!.promise);
  const warning = spyOn(console, "warn").mockImplementation(() => {});
  const outcomes: boolean[] = [];
  const outage = new Error("route download failed");
  try {
    ctx.trials.story("sword", (success) => {
      expect(game.snapshot()).toEqual(home);
      outcomes.push(success);
    });
    ctx.panel.button("trialStart");
    first.reject(outage);
    await settle();
    expect(warning).toHaveBeenCalledWith(outage);
    expect(ctx.panel.dataset.phase).toBe("result");
    expect(ctx.panel.innerHTML).toContain('role="alert"');
    expect(ctx.panel.dataset.story).toBe("sword");
    expect(ctx.trials.active).toBe(false);
    expect(ctx.trials.home).toBeUndefined();
    expect(game.snapshot()).toEqual(home);
    expect(ctx.scene.children).toHaveLength(0);
    expect(outcomes).toEqual([]);

    ctx.panel.button("trialRetry");
    expect(ctx.panel.dataset.phase).toBe("loading");
    expect(ctx.trials.active).toBe(false);
    second.resolve();
    for (let i = 0; i < 12 && !ctx.trials.active; i++) await settle();
    expect(ctx.trials.active).toBe(true);
    expect(ctx.panel.open).toBe(false);
    expect(ctx.body.dataset.trialStory).toBe("sword");
    expect(game.flying).toBe(true);
    ctx.trials.pause();
    ctx.panel.button("trialExit");
    expect(outcomes).toEqual([false]);
    expect(ctx.scene.children).toHaveLength(0);
  } finally {
    warning.mockRestore();
    ctx.cleanup();
  }
});

test("pause, Escape, retry and finish restore the saved traveller before the sole unlock callback", async () => {
  const game = new Game();
  game.interact();
  game.visited.add(4);
  const home = game.snapshot();
  const ctx = stubActivity(game, async () => {});
  const outcomes: boolean[] = [];
  try {
    ctx.trials.story("night", (success) => {
      expect(ctx.panel.open).toBe(false);
      expect(ctx.body.dataset.trialStory).toBeUndefined();
      expect(ctx.scene.children).toHaveLength(0);
      expect(ctx.trials.home).toBeUndefined();
      expect(game.snapshot()).toEqual(home);
      outcomes.push(success);
    });
    ctx.panel.button("trialStart");
    for (let i = 0; i < 12 && !ctx.trials.active; i++) await settle();
    expect(ctx.trials.active).toBe(true);
    expect(ctx.nodes.get("trialChrono")!.hidden).toBe(true);
    ctx.trials.pause();
    expect(ctx.panel.dataset.phase).toBe("paused");
    expect(ctx.trials.step(250)).toBe(true);
    ctx.panel.dispatchEvent(new Event("cancel", { cancelable: true }));
    expect(ctx.panel.open).toBe(false);
    game.toggleBike();
    expect(ctx.trials.step(dt)).toBe(true);
    expect(ctx.panel.dataset.phase).toBe("result");
    ctx.panel.button("trialRetry");
    expect(ctx.panel.open).toBe(false);
    expect(game.biking).toBe(true);
    expect(ctx.trials.home).toEqual(home);
    let tookOff = false;
    for (let i = 0; i < 6500 && ctx.trials.active; i++) {
      game.tick(dt, 0, 1, true, false);
      ctx.trials.step(dt);
      tookOff ||= game.flying;
    }
    expect(tookOff).toBe(true);
    expect(outcomes).toEqual([true]);
    expect(ctx.records).toHaveLength(0);
  } finally {
    ctx.cleanup();
  }
});
