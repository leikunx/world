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
