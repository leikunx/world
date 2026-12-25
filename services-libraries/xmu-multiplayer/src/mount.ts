import type { CampusOptions, connect, pose } from "./online";

// Map-only visits must not start a session or download the online HUD.
// A map switch during the import can cancel the mount, without starting a
// second socket on the next walk. Capture invitations before a game cleans
// its URL after movement.
export function mountCampus(
  options: (sample: typeof pose) => CampusOptions,
  notice: (text: string) => void,
) {
  const meet = new URL(location.href).searchParams.get("meet");
  let online: ReturnType<typeof connect> | undefined;
  let loading = false;
  let visible = false;
  function show(value: boolean) {
    visible = value;
    if (online) return online.show(value);
    if (!value || loading) return;
    loading = true;
    requestAnimationFrame(async () => {
      try {
        if (!visible) return;
        const { connect, pose } = await import("./online");
        if (visible) online = connect(options(pose), meet);
      } catch {
        notice("联机暂不可用，仍可单人漫游");
        if (!navigator.onLine)
          window.addEventListener("online", () => show(visible), { once: true });
      } finally {
        loading = false;
      }
    });
  }
  return {
    show,
    frame(now: number, hide = false) {
      return online?.frame(now, hide) ?? false;
    },
  };
}
