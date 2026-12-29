import { simulatorMigrationFailed } from "@libraries/development-automation/ios-simulator";

export function checkBoot(log: string, issue = "") {
  if (simulatorMigrationFailed(log, issue)) {
    throw Error("iOS Simulator data migration failed before Safari could start");
  }
}

// SpringBoard may accept an openURL before either simctl command
// finishes. The first request to our private server is the readiness
// signal. Check for it after a slow launch as well as after openURL.
export async function openCampus(
  send: (operation: "openurl" | "launch") => Promise<unknown>,
  visited: (milliseconds: number) => Promise<boolean>,
) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await send("openurl");
    if (await visited(8000 * attempt)) return;
    if (attempt === 3) break;
    await send("launch");
    if (await visited(2000)) return;
  }
  throw Error("Safari never reached the test service");
}

export { safariStartupTimeout as startupTimeout } from "@libraries/development-automation/ios-simulator";
