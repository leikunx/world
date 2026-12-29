type Stop = () => void | Promise<void>;
type Server = {
  listen(): Promise<unknown>;
  printUrls(): void;
  waitForRequestsIdle(): Promise<void>;
  close(): Promise<void>;
};
type Signals = {
  once(signal: "SIGINT" | "SIGTERM", handle: () => Promise<void>): unknown;
};

async function cleanup(stops: Stop[], failure?: { error: unknown }) {
  for (const stop of stops) {
    try {
      await stop();
    } catch (error) {
      failure ??= { error };
    }
  }
  if (failure) throw failure.error;
}

/** The service starts its API and owns Vite's config and shutdown flags. */
export async function serveDevelopment(
  createServer: () => Promise<Server>,
  stopApi: Stop,
  signals: Signals = process,
) {
  const stops = [stopApi];
  let server: Server;
  try {
    server = await createServer();
    stops.push(() => server.close());
    await server.listen();
    server.printUrls();
  } catch (error) {
    return cleanup(stops, { error });
  }

  // Let Vite finish the first static imports before Ctrl+C closes the transformer.
  // SIGTERM already closes Vite, which cancels the idle notification.
  const terminate = Promise.withResolvers<void>();
  const idle = () => Promise.race([server.waitForRequestsIdle(), terminate.promise]);
  const shutdown = stops.reverse();
  let closing: Promise<void> | undefined;
  const close = (steps: Stop[]) => (closing ??= Promise.resolve().then(() => cleanup(steps)));
  signals.once("SIGINT", () => close([idle, ...shutdown]));
  signals.once("SIGTERM", () => {
    terminate.resolve();
    return close(shutdown);
  });
}

/** Share one listener across all directories writing to the same preview. */
export function rebuildOnChange(
  build: () => Promise<unknown>,
  report: (error: unknown) => void = console.error,
) {
  let running = false;
  let pending = false;
  return async () => {
    pending = true;
    if (running) return;
    running = true;
    try {
      while (pending) {
        // Changes during this build request one more pass over the latest files.
        pending = false;
        try {
          await build();
        } catch (error) {
          report(error);
        }
      }
    } finally {
      running = false;
    }
  };
}
