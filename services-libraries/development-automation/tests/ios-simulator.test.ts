import { expect, test } from "bun:test";
import {
  iosRuntime,
  safariXcrun,
  withTestPhone,
  xctestXcrun,
  type TestPhone,
} from "../src/ios-simulator";

// This file has no process runner. Each command is a record in memory.
const device = "4FFD6D0D-59CD-4396-81F9-02064286CF2F";
const name = "Example QA 100";
const kind = "com.apple.CoreSimulator.SimDeviceType.iPhone-17";
const prefix = "com.apple.CoreSimulator.SimRuntime.iOS-";
const runtime = prefix + "26-0";

test("runtime choice respects the service preference, list order and explicit override", async () => {
  const version = (v: string) => ({
    identifier: prefix + v.replace(".", "-"),
    version: v,
    isAvailable: true,
  });
  const installed = [
    version("25.4"),
    version("26.0"),
    version("27.0"),
    version("26.3"),
    { ...version("29.0"), isAvailable: false },
    { ...version("30.0"), identifier: "com.apple.CoreSimulator.SimRuntime.watchOS-30-0" },
  ];
  const list = async (args: string[], capture?: boolean) => {
    expect(args).toEqual(["simctl", "list", "runtimes", "-j"]);
    expect(capture).toBeTrue();
    return JSON.stringify({ runtimes: installed });
  };
  const base = { minimum: 26, preferred: "26.0" };
  expect(await iosRuntime(list, base)).toBe(runtime);
  expect(await iosRuntime(list, { minimum: 26 })).toBe(prefix + "26-3");
  expect(await iosRuntime(list, { ...base, preferred: "26.4" })).toBe(prefix + "26-3");
  expect(await iosRuntime(list, { ...base, override: prefix + "27-0" })).toBe(prefix + "27-0");
  for (const override of ["", prefix + "25-4", prefix + "29-0", installed.at(-1)!.identifier])
    await expect(iosRuntime(list, { ...base, override })).rejects.toThrow(
      "Install an iOS 26 or newer simulator runtime with Xcode.",
    );
  await expect(iosRuntime(list, { minimum: 31 })).rejects.toThrow("iOS 31");
});

function exercise(fail: string[] = [], output = device) {
  const trace: string[][] = [];
  const run = async (args: string[], capture = false) => {
    trace.push(args);
    const operation = args[0] === "xcodebuild" ? "test" : args[1]!;
    if (fail.includes(operation)) throw Error(operation);
    if (operation === "create") {
      expect(capture).toBeTrue();
      return output;
    }
    expect(capture).toBeFalse();
    return "";
  };
  const stop = async () => {
    trace.push(["stop"]);
    if (fail.includes("stop")) throw Error("stop");
  };
  const execute = () =>
    withTestPhone(run, async ({ boot, test, onCleanup }) => {
      onCleanup(stop);
      if (fail.includes("prepare")) throw Error("prepare");
      const id = await boot(name, runtime);
      expect(id).toBe(device);
      if (fail.includes("visit")) throw Error("visit");
      await test("ExampleUITests");
      if (fail.includes("assertion")) throw Error("assertion");
    });
  return { execute, trace };
}
const create = ["simctl", "create", name, kind, runtime];
const boot = ["simctl", "bootstatus", device, "-b"];
const close = [["stop"], ["simctl", "shutdown", device], ["simctl", "delete", device]];
const build = [
  "xcodebuild",
  "-scheme",
  "ExampleUITests",
  "-project",
  "QA.xcodeproj",
  "-derivedDataPath",
  "derived",
  "-destination",
  "platform=iOS Simulator,id=" + device,
  "-parallel-testing-enabled",
  "NO",
  "-resultBundlePath",
  "Safari.xcresult",
  "test",
];

test("XCTest has one explicit destination and the server stops before device cleanup", async () => {
  const { execute, trace } = exercise();
  await execute();
  expect(trace).toEqual([create, boot, build, ...close]);
});

test("preparation and creation failures leave every device untouched", async () => {
  for (const failure of ["prepare", "create"]) {
    const { execute, trace } = exercise([failure]);
    await expect(execute()).rejects.toThrow(failure);
    expect(trace).toEqual(failure === "create" ? [create, ["stop"]] : [["stop"]]);
  }
});

test("empty output, selectors, names and multiple identifiers cannot become destinations", async () => {
  for (const invalid of [
    "",
    "booted",
    "all",
    "iPhone 17",
    device + "\n" + device,
    device + " text",
  ]) {
    const { execute, trace } = exercise([], invalid);
    await expect(execute()).rejects.toThrow("UDID");
    expect(trace).toEqual([create, ["stop"]]);
  }
});

test("boot, navigation, test, assertion and teardown errors clean up the created phone", async () => {
  for (const failure of ["bootstatus", "visit", "test", "assertion", "stop", "delete"]) {
    const { execute, trace } = exercise([failure]);
    await expect(execute()).rejects.toThrow(failure);
    expect(trace).toEqual(
      ["bootstatus", "visit"].includes(failure)
        ? [create, boot, ...close]
        : [create, boot, build, ...close],
    );
  }
});

test("shutdown errors cannot prevent deletion or hide a test failure", async () => {
  const ok = exercise(["shutdown"]);
  await ok.execute();
  expect(ok.trace).toEqual([create, boot, build, ...close]);
  const failed = exercise(["test", "shutdown"]);
  await expect(failed.execute()).rejects.toThrow("test");
  expect(failed.trace).toEqual(ok.trace);
});

test("a session cannot run XCTest before boot or acquire another phone", async () => {
  const commands: string[][] = [];
  const run = async (args: string[]) => {
    commands.push(args);
    return device;
  };
  await withTestPhone(run, async ({ boot, test }) => {
    await expect(test("ExampleUITests")).rejects.toThrow("boot");
    await boot(name, runtime);
    await expect(boot("another", runtime)).rejects.toThrow("once");
  });
  expect(commands).toEqual([create, boot, ...close.slice(1)]);
});

test("a short session closes exactly the servers already started", async () => {
  const run = async () => {
    throw Error("Unexpected device command");
  };
  for (const count of [0, 1, 2]) {
    const stops: number[] = [];
    await withTestPhone(run, async ({ onCleanup }) => {
      for (let n = 0; n < count; n++)
        onCleanup(() => {
          stops.push(n);
        });
      return;
    });
    expect(stops).toEqual(count === 2 ? [1, 0] : count === 1 ? [0] : []);
  }
});

test("an early return during create waits for the UDID and never starts XCTest", async () => {
  const trace: string[][] = [];
  const creating = Promise.withResolvers<string>();
  const run = async (args: string[]) => {
    trace.push(args);
    if (args[1] === "create") return creating.promise;
    return "";
  };
  const session = withTestPhone(run, async ({ boot, onCleanup }) => {
    onCleanup(() => {
      trace.push(["stop"]);
    });
    void boot(name, runtime);
  });
  await new Promise<void>((done) => setImmediate(done));
  expect(trace).toEqual([create]);
  creating.resolve(device);
  await session;
  expect(trace).toEqual([create, ...close]);
});

test("the first thrown value survives synchronous and asynchronous cleanup failures", async () => {
  for (const original of [Error("test"), null, undefined, "failure", 0]) {
    const events: string[] = [];
    const rejected = await withTestPhone(
      async (args) => {
        events.push(args[1]!);
        if (args[1] === "delete") throw Error("delete");
        return device;
      },
      async ({ boot, onCleanup }) => {
        onCleanup(async () => {
          events.push("site");
          throw Error("site");
        });
        onCleanup(() => {
          events.push("probe");
          throw Error("probe");
        });
        await boot(name, runtime);
        throw original;
      },
    ).then(
      () => "succeeded",
      (error: unknown) => error,
    );
    expect(rejected).toBe(original);
    expect(events).toEqual(["create", "bootstatus", "probe", "site", "shutdown", "delete"]);
  }
});

test("a rejected create that settled before an early return stays ahead of stop failures", async () => {
  const first = Error("create");
  const execute = withTestPhone(
    async () => {
      throw first;
    },
    async ({ boot, onCleanup }) => {
      onCleanup(() => {
        throw Error("stop");
      });
      void boot(name, runtime);
      await new Promise<void>((done) => setImmediate(done));
    },
  );
  await expect(execute).rejects.toBe(first);
});

test("a broken output pipe waits for exit before cleanup and preserves the stream error", async () => {
  for (const channel of ["stdout", "stderr"]) {
    const events: string[] = [];
    const pipe = Error("broken pipe");
    const exit = Promise.withResolvers<number>();
    const failed = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.error(pipe);
      },
    });
    const command = channel === "stdout" ? "create" : "bootstatus";
    const spawn = (args: string[]) => {
      const op = args[1]!;
      events.push(op);
      const blocked = op === command;
      return {
        stdout: blocked && channel === "stdout" ? failed : new Response(device).body!,
        stderr: blocked && channel === "stderr" ? failed : undefined,
        signalCode: null,
        exited: blocked ? exit.promise : Promise.resolve(0),
      };
    };
    const run = channel === "stdout" ? xctestXcrun(spawn) : safariXcrun(spawn);
    const outcome = withTestPhone(run, async ({ boot, onCleanup }) => {
      onCleanup(() => {
        events.push("stop");
        throw Error("stop");
      });
      await boot(name, runtime);
    }).catch((error: unknown) => error);
    await new Promise<void>((done) => setImmediate(done));
    const beforeExit = events.slice();
    exit.reject(Error("late exit"));
    expect(await outcome).toBe(pipe);
    const boot = channel === "stderr";
    expect(beforeExit).toEqual(boot ? ["create", "bootstatus"] : ["create"]);
    expect(events).toEqual(
      boot ? ["create", "bootstatus", "stop", "shutdown", "delete"] : ["create", "stop"],
    );
  }
});

test("an escaped handle cannot open a new phone or register cleanup after return", async () => {
  const commands: string[][] = [];
  const capture: TestPhone[] = [];
  await withTestPhone(
    async (args) => {
      commands.push(args);
      return device;
    },
    async (phone) => {
      capture.push(phone);
    },
  );
  const session = capture[0]!;
  await expect(session.boot(name, runtime)).rejects.toThrow();
  await expect(session.test("ExampleUITests")).rejects.toThrow();
  expect(() => session.onCleanup(() => {})).toThrow("closed");
  expect(commands).toEqual([]);
});
