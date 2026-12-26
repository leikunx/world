// Disposable browser profiles have no saved game. Use the normal remembered
// nickname so timing measures the opening frame independently of human typing.
export function returningPlayer(solo) {
  if (location.pathname !== "/" && location.pathname !== "/index.html") return;
  if (location.protocol === "https:" && location.hostname !== "world-xmu.leikunx.com") return;
  if (!localStorage.getItem("siming.campus.v1") && !localStorage.getItem("siming.nickname.v1")) {
    localStorage.setItem("siming.nickname.v1", "厦园同学");
    // Static benchmark servers have no API. Public checks must stay private.
    if (solo) localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  }
}
