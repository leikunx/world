import { interiors, type RoomInfo } from "./catalogue";
import { panelStyles } from "../hud";
import css from "./visits.css?inline";
panelStyles(css);

export function visits(root: HTMLDialogElement, initial = "") {
  const page = document.createElement("div");
  page.className = "room-index";
  page.innerHTML = `<div class="room-browse"><input type="search" placeholder="地点名、楼层、房号或编号" aria-label="搜索可漫游地点" autocomplete="off" /><p>共 ${interiors.length} 个入口，位置与比例按校方全景和照片估算。图书馆可绕中庭走，凌云一号楼可从卧室走到厨房。室内外尚未连通。</p></div>
  <div class="room-results"></div><div role="status" hidden></div>`;
  const list = page.querySelector<HTMLElement>(".room-results")!;
  const message = page.querySelector<HTMLElement>("[role=status]")!;
  const input = page.querySelector("input")!;
  const matches = (q: string) => {
    const fold = (name: string) =>
      name
        .normalize("NFKC")
        .replaceAll(/[\s·—-]/g, "")
        .toLowerCase();
    const term = fold(q);
    return interiors.filter((i) => [i.name, i.id, i.section].some((s) => fold(s).includes(term)));
  };
  // A later address can arrive while an earlier room is still downloading.
  // Only the current request may open the dialog or change its status.
  let request = 0;
  let busy = false;
  async function launch(item: RoomInfo) {
    if (busy || !root.open || page.hidden) return;
    const current = ++request;
    busy = true;
    page.setAttribute("aria-busy", "true");
    input.blur();
    message.textContent = "正在载入" + item.name + "…";
    message.hidden = false;
    try {
      const [{ explore }, scene] = await Promise.all([import("./walk"), item.load(item.id)]);
      if (current !== request) return;
      if (root.open && !page.hidden && !document.getElementById("inside")) explore(item, scene);
      message.hidden = true;
    } catch {
      if (current !== request) return;
      message.textContent = "室内场景未能打开，请点地点重试。";
    } finally {
      if (current === request) {
        page.removeAttribute("aria-busy");
        busy = false;
      }
    }
  }
  function show() {
    const visible = matches(input.value);
    list.replaceChildren();
    list.scrollTop = 0;
    if (!busy) message.hidden = true;
    let group = "";
    if (!visible.length) list.textContent = "这里还没有可漫游的室内空间。试试其他地点。";
    for (const item of visible) {
      if (group !== item.section) {
        const head = document.createElement("h3");
        group = head.textContent = item.section;
        list.append(head);
      }
      const button = document.createElement("button");
      button.dataset.room = item.id;
      button.type = "button";
      button.setAttribute("aria-label", "进入" + item.name);
      button.innerHTML = `<span><b>${item.name}</b><small>${item.note}</small></span>
      <span aria-hidden="true">进入　›</span>`;
      button.onclick = () => void launch(item);
      list.append(button);
    }
  }
  root.append(page);
  input.value = matches(initial).length ? initial : "";
  input.oninput = show;
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      list.querySelector("button")?.click();
    }
  };
  show();
  function follow(id?: string) {
    const current = ++request;
    message.hidden = true;
    busy = false;
    page.removeAttribute("aria-busy");
    const room = document.querySelector<HTMLDialogElement>("#inside");
    if (room) {
      if (room.open && room.dataset.room === id) return;
      // Wait for the old WebGL view to save its pose and release its canvas.
      room.addEventListener(
        "close",
        () => {
          if (current === request && root.open) follow(id);
        },
        { once: true },
      );
      room.close();
      return;
    }
    if (!id) return;
    const item = interiors.find((i) => i.id === id);
    if (item) void launch(item);
    else {
      message.hidden = false;
      message.textContent = "此地点暂未开放室内漫游。";
    }
  }
  return { page, follow };
}
