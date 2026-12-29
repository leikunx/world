// The service owns the executor, environment, timeouts and Safari readiness checks.
type Xcrun = (args: string[], capture?: boolean) => Promise<string>;

interface Runtime {
  identifier: string;
  isAvailable: boolean;
  version: string;
}

export async function iosRuntime(
  run: Xcrun,
  { minimum, preferred, override }: { minimum: number; preferred?: string; override?: string },
) {
  const { runtimes }: { runtimes: Runtime[] } = JSON.parse(
    await run(["simctl", "list", "runtimes", "-j"], true),
  );
  const installed = runtimes.filter(
    (r) => r.isAvailable && r.identifier.includes(".iOS-") && parseInt(r.version) >= minimum,
  );
  // Preserve simctl's order, including the fallback when the preferred version is absent.
  const runtime =
    override ??
    installed.find((r) => r.version === preferred)?.identifier ??
    installed.at(-1)?.identifier;
  if (!runtime || !installed.some((r) => r.identifier === runtime))
    throw Error("Install an iOS " + minimum + " or newer simulator runtime with Xcode.");
  return runtime;
}

type Stop = () => void | Promise<void>;

export interface TestPhone {
  onCleanup(stop: Stop): void;
  boot(name: string, runtime: string): Promise<string>;
  test(scheme: string): Promise<void>;
}

// Register each stop immediately after its service starts. A later startup error
// still unwinds earlier services. Only this invocation's new UDID may be removed.
export async function withTestPhone(run: Xcrun, scenario: (phone: TestPhone) => Promise<void>) {
  const stops: Stop[] = [];
  const pending: Promise<void>[] = [];
  let state: "new" | "starting" | "ready" = "new";
  let closed = false;
  let device = "";

  // Keep the first thrown value, even if later cleanup also fails.
  let failure: { error: unknown } | undefined;
  async function attempt(action: () => unknown) {
    try {
      await action();
    } catch (error) {
      failure ??= { error };
    }
  }

  function track<T>(task: Promise<T>) {
    pending.push(attempt(() => task));
    return task;
  }

  async function create(name: string, runtime: string) {
    const id = await run(
      ["simctl", "create", name, "com.apple.CoreSimulator.SimDeviceType.iPhone-17", runtime],
      true,
    );
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
      throw Error("Expected one new simulator UDID from simctl create.");
    device = id;
    if (closed) return device;
    console.log("Disposable iPhone", device, runtime);
    await run(["simctl", "bootstatus", device, "-b"]);
    state = "ready";
    return device;
  }
  async function xctest(scheme: string) {
    await run([
      "xcodebuild",
      "-scheme",
      scheme,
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
    ]);
  }

  const phone: TestPhone = {
    onCleanup(stop) {
      if (closed) throw Error("The test phone session is closed.");
      stops.push(stop);
    },
    boot(name, runtime) {
      if (closed || state !== "new")
        return Promise.reject(Error("A test phone can only be created once."));
      state = "starting";
      return track(create(name, runtime));
    },
    test(scheme) {
      if (closed || state !== "ready")
        return Promise.reject(Error("The test phone must finish booting before XCTest."));
      return track(xctest(scheme));
    },
  };

  await attempt(() => scenario(phone));
  closed = true;
  // An early return during creation can leave a UDID in flight.
  await Promise.all(pending);
  for (const stop of stops.reverse()) await attempt(stop);
  if (device) {
    try {
      await run(["simctl", "shutdown", device]);
    } catch {
      // Already shut down or never booted. Still delete our disposable phone.
    }
    await attempt(() => run(["simctl", "delete", device]));
  }
  if (failure) throw failure.error;
}

type Output = "pipe" | "inherit";
type XcrunChild = {
  readonly stdout: ReadableStream<Uint8Array> | undefined;
  readonly stderr: ReadableStream<Uint8Array> | undefined;
  readonly exited: Promise<number>;
};

export async function readXcrun(child: XcrunChild) {
  const exited = child.exited;
  async function read(channel: "stdout" | "stderr") {
    const stream = child[channel];
    return stream ? new Response(stream).text() : "";
  }
  try {
    const [text, issue, status] = await Promise.all([read("stdout"), read("stderr"), exited]);
    return { text, issue, status };
  } catch (error) {
    // A pipe can fail while simctl is still using the server or device.
    // Finish waiting for the process without replacing the first failure.
    await exited.catch(() => {});
    throw error;
  }
}

type SpawnXcrun = (
  args: string[],
  options: { stdout: Output; stderr: Output; timeout: number | undefined },
) => XcrunChild & { readonly signalCode: string | null };

// simctl can finish successfully while reporting a failed migration.
// Check each stream on its own as well as messages split across both streams.
export function simulatorMigrationFailed(text: string, issue = "") {
  const failure = /Status=3,\s*isTerminal=YES\b|\bData Migration Failed\b/i;
  return failure.test(text) || failure.test(issue) || failure.test(text + issue);
}

export function safariStartupTimeout(issue: string, signal: string | null) {
  return signal === "SIGTERM" || /NSPOSIXErrorDomain, code=60\b/.test(issue);
}

// Use only for suites with the same migration checks and Safari timeout policy.
// The caller owns the process, environment and evidence that Safari actually visited.
export function safariXcrun(spawn: SpawnXcrun): Xcrun {
  return async (args, capture = false) => {
    const opening = args[0] === "simctl" && args[1] === "openurl";
    const booting = args[0] === "simctl" && args[1] === "bootstatus";
    const launching = args[0] === "simctl" && args[1] === "launch";
    const child = spawn(args, {
      stdout: capture || booting ? "pipe" : "inherit",
      stderr: opening || launching || booting ? "pipe" : "inherit",
      // A stuck boot or launch must still reach the device cleanup in finally.
      timeout: booting
        ? 600_000
        : opening || launching
          ? 90_000
          : args[0] === "xcodebuild"
            ? 600_000
            : undefined,
    });
    const { text, issue, status } = await readXcrun(child);
    if (booting) {
      console.log(text.trim());
      if (issue) console.error(issue.trim());
      if (simulatorMigrationFailed(text, issue)) throw Error("Simulator migration failed");
    }
    // Bun terminates a child at its time limit. A timed-out Safari command
    // can still have delivered the URL. Never treat it as a successful visit.
    if ((opening || launching) && safariStartupTimeout(issue, child.signalCode)) {
      console.warn("Cold Safari timeout", args[1], child.signalCode ?? issue.trim());
      return "";
    }
    if (status || child.signalCode)
      throw Error(
        "Failed to run xcrun " + args[0] + " " + args[1] + " " + (child.signalCode ?? issue.trim()),
      );
    return text.trim();
  };
}

// A timed-out open can land while Safari is relaunching. Opening again
// could be mistaken for a reload after the player has moved.
export async function openSafariPreview(
  run: Xcrun,
  device: string,
  url: string,
  reached: () => boolean,
  wait?: (ms: number) => Promise<void>,
) {
  for (let attempt = 1; attempt <= 3 && !reached(); attempt++) {
    if (attempt > 1) {
      await run(["simctl", "launch", device, "com.apple.mobilesafari"]);
      if (reached()) return;
    }
    await run(["simctl", "openurl", device, url]);
    if (!wait) return;
    await wait(10_000 * attempt);
  }
}

// For XCTest suites that let the test target open the page and inherit diagnostics.
export function xctestXcrun(
  spawn: (
    args: string[],
    options: { stdout: Output; stderr: "inherit" },
  ) => Pick<XcrunChild, "stdout" | "exited">,
): Xcrun {
  return async (args, capture = false) => {
    const child = spawn(args, { stdout: capture ? "pipe" : "inherit", stderr: "inherit" });
    const { text, status } = await readXcrun({
      stdout: child.stdout,
      stderr: undefined,
      exited: child.exited,
    });
    if (status) throw Error("Failed to run xcrun " + args[0] + " " + args[1]);
    return text.trim();
  };
}
