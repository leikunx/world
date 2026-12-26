import { cleanName } from "@libraries/xmu-multiplayer/protocol";

// The normal online profile is owned by CampusLink. Keep an unsynced choice
// separately so a slow/offline first visit never creates a fake player ID.
const pending = "siming.nickname.v1";

export function savedNickname() {
  try {
    return (
      cleanName(localStorage.getItem(pending)) ??
      cleanName(JSON.parse(localStorage.getItem("siming.campus.v1") ?? "{}")?.me?.name)
    );
  } catch {
    return undefined;
  }
}

export function chooseNickname(name: string) {
  try {
    localStorage.setItem(pending, name);
  } catch {
    // The welcome screen also passes the name directly to this game.
  }
}

export function syncedNickname(name: string) {
  try {
    // Another tab may have made a newer choice while we were connecting.
    if (localStorage.getItem(pending) === name) localStorage.removeItem(pending);
  } catch {
    // Private browsing can disable storage.
  }
}
