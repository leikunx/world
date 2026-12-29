import { expect, test } from "bun:test";
import { mapSelection } from "../src/map-selection";

function fixture(abortOnFailure: boolean) {
  const log: string[] = [];
  const status = { textContent: "" } as HTMLElement;
  const dialog = {
    open: true,
    close() {
      log.push("close:" + status.textContent);
      dialog.open = false;
    },
  };
  const entries = ["a", "b"].map((id) => ({
    place: { id },
    pin: {} as HTMLElement,
    button: {} as HTMLElement,
  }));
  const trips: { signal: AbortSignal; finish: () => void; fail: () => void }[] = [];
  const selection = mapSelection(dialog as HTMLDialogElement, entries, {
    status,
    abortOnFailure,
    describe: (place) => log.push(place?.id ?? "reset"),
    loading: (place) => "to " + place.id,
    failure: (place) => "retry " + place.id,
    travel(place, signal) {
      expect(entries.some((e) => e.place === place)).toBe(true);
      const trip = Promise.withResolvers<void>();
      trips.push({ signal, finish: trip.resolve, fail: () => trip.reject(Error("trip")) });
      log.push("start:" + status.textContent);
      signal.addEventListener("abort", () => log.push("abort:" + place.id));
      return trip.promise;
    },
  });
  return { selection, dialog, entries, trips, status, log };
}

test("pins and list buttons describe the same destination on hover and focus", () => {
  const { entries, log, trips } = fixture(false);
  for (const entry of entries) {
    for (const item of [entry.pin, entry.button]) {
      item.onpointerenter!({} as PointerEvent);
      item.onpointerleave!({} as PointerEvent);
      item.onfocus!({} as FocusEvent);
      item.onblur!({} as FocusEvent);
      expect(log.splice(0)).toEqual([entry.place.id, "reset", entry.place.id, "reset"]);
    }
  }
  expect(trips).toHaveLength(0);
});

test("neither a late success nor a late failure clears the next trip", async () => {
  for (const stale of ["finish", "fail"] as const) {
    for (const next of [0, 1]) {
      const { entries, trips, log, status, selection } = fixture(true);
      entries[0]!.pin.onclick!({} as PointerEvent);
      entries[next]!.button.onclick!({} as PointerEvent);
      const destination = entries[next]!.place.id;
      expect(log).toEqual(["start:to a", "abort:a", "start:to " + destination]);
      expect(trips[0]!.signal.aborted).toBe(true);
      trips[0]![stale]();
      await Promise.resolve();
      expect(status.textContent).toBe("to " + destination);
      expect(trips[1]!.signal.aborted).toBe(false);
      selection.cancel();
      expect(trips[1]!.signal.aborted).toBe(true);
      expect(status.textContent).toBe("");
      trips[1]!.fail();
      await Promise.resolve();
      expect(status.textContent).toBe("");
    }
  }
});

test("only the selected failure policy can abort a rejected trip", async () => {
  for (const abort of [true, false]) {
    for (const open of [true, false]) {
      const { entries, trips, dialog, status, selection } = fixture(abort);
      entries[1]!.pin.onclick!({} as PointerEvent);
      dialog.open = open;
      trips[0]!.fail();
      await Promise.resolve();
      expect(trips[0]!.signal.aborted).toBe(abort);
      expect(status.textContent).toBe(open ? "retry b" : "to b");
      dialog.open = true;
      entries[1]!.button.onclick!({} as PointerEvent);
      expect(trips[0]!.signal.aborted).toBe(abort);
      trips[1]!.finish();
      await Promise.resolve();
      expect(status.textContent).toBe("");
      selection.close();
      expect(trips[1]!.signal.aborted).toBe(false);
    }
  }
});

test("closing aborts before hiding the dialog and leaves a second map alone", async () => {
  const left = fixture(false);
  const right = fixture(true);
  for (const map of [left, right]) map.entries[0]!.button.onclick!({} as PointerEvent);
  left.selection.close();
  expect(left.log).toEqual(["start:to a", "abort:a", "close:"]);
  expect(left.dialog.open).toBe(false);
  expect(right.status.textContent).toBe("to a");
  expect(right.trips[0]!.signal.aborted).toBe(false);
  left.dialog.open = true;
  left.trips[0]!.fail();
  right.trips[0]!.finish();
  await Promise.resolve();
  expect(left.status.textContent).toBe("");
  expect(right.status.textContent).toBe("");
});
