type Destination<Place> = { place: Place; pin: HTMLElement; button: HTMLElement };
type Selection<Place> = {
  status: HTMLElement;
  describe: (place?: Place) => void;
  travel: (place: Place, signal: AbortSignal) => Promise<void>;
  loading: (place: Place) => string;
  failure: (place: Place) => string;
  abortOnFailure: boolean;
};

export function mapSelection<Place>(
  atlas: HTMLDialogElement,
  entries: readonly Destination<Place>[],
  { status, describe, travel, loading, failure, abortOnFailure }: Selection<Place>,
) {
  let pending: AbortController | undefined;
  function cancel() {
    pending?.abort();
    pending = undefined;
    status.textContent = "";
  }
  function close() {
    cancel();
    atlas.close();
  }
  async function choose(place: Place) {
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    status.textContent = loading(place);
    try {
      await travel(place, controller.signal);
      if (pending === controller) status.textContent = "";
    } catch {
      // Some trips still have outstanding requests after their first failure.
      if (abortOnFailure) controller.abort();
      if (pending === controller && atlas.open) status.textContent = failure(place);
    } finally {
      if (pending === controller) pending = undefined;
    }
  }
  for (const { place, pin, button } of entries) {
    for (const control of [pin, button]) {
      control.onclick = () => void choose(place);
      control.onpointerenter = control.onfocus = () => describe(place);
      control.onpointerleave = control.onblur = () => describe();
    }
  }
  return { cancel, close };
}
