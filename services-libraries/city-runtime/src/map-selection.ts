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

export function observeMap(
  atlas: HTMLDialogElement,
  field: HTMLElement,
  cancel: () => void,
  resize: (width: number, height: number) => void,
) {
  let active = true;
  const observer = new ResizeObserver(() => {
    if (!active || !atlas.open || !atlas.contains(field)) return;
    const { clientWidth, clientHeight } = field;
    if (clientWidth && clientHeight) resize(clientWidth, clientHeight);
  });
  function stop() {
    if (!active) return;
    active = false;
    try {
      cancel();
    } finally {
      observer.disconnect();
      atlas.removeEventListener("close", closed);
    }
  }
  function closed() {
    // An earlier close event can arrive after this field has been mounted.
    if (!atlas.open || !atlas.contains(field)) stop();
  }
  observer.observe(field);
  atlas.addEventListener("close", closed);
  return stop;
}
