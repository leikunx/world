import { campuses, destination, type Campus, type View } from "./destinations";
import "./button.css";

type Options = {
  // The actual toggle state can change without rewriting the URL.
  sandbox?: () => boolean;
  onToggle?: (open: boolean) => void;
};

export function addCampusSwitch(
  host: Element,
  current: Campus,
  { sandbox, onToggle }: Options = {},
) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "xmu-switch";
  button.dataset.xmuSwitch = sandbox ? "map" : "walk";
  button.id = "xmu-switch-" + button.dataset.xmuSwitch;
  button.title = "切换校区 · 当前为" + campuses[current].name;
  button.setAttribute("aria-label", "切换校区");
  button.setAttribute("aria-haspopup", "dialog");
  button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 8h17l-4-4M21 16H4l4 4"/></svg><span>切换</span>校区`;
  // Keep game shortcuts from taking ownership of button activation.
  button.onkeydown = (e) => {
    if (e.key === " " || e.key === "Enter") {
      e.stopPropagation();
      if (e.repeat) e.preventDefault();
    }
  };
  button.onclick = () => {
    if (document.querySelector("dialog[open]")) return;
    const view: View = !sandbox ? "walk" : sandbox() ? "sandbox" : "whitebox";
    const picker = document.createElement("dialog");
    picker.id = "xmu-picker";
    picker.setAttribute("aria-labelledby", "xmu-picker-title");
    picker.innerHTML = `<div class="xmu-sheet">
      <div class="xmu-heading"><div><p>厦门大学 · ${{ walk: "校园漫游", whitebox: "建筑白模", sandbox: "全景沙盘" }[view]}</p><h2 id="xmu-picker-title">切换校区</h2></div>
      <button type="button" aria-label="关闭校区选择" autofocus>×</button></div>
      <div class="xmu-options"></div></div>`;
    const choices = picker.querySelector(".xmu-options")!;
    for (const key of Object.keys(campuses) as Campus[]) {
      const { name, place } = campuses[key];
      const row = document.createElement(key === current ? "div" : "a");
      row.dataset.campus = key;
      if (row instanceof HTMLAnchorElement) {
        row.href = destination(key, view);
        row.referrerPolicy = "no-referrer";
        row.setAttribute("aria-label", name);
      } else row.setAttribute("aria-current", "location");
      row.innerHTML =
        `<div><strong>${name}</strong><p>${place}</p></div>` +
        (key === current
          ? "<b>当前</b>"
          : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>');
      choices.append(row);
    }
    const dismiss = () => picker.close();
    picker.querySelector("button")!.onclick = dismiss;
    picker.onclick = (e) => {
      if (e.target === picker) dismiss();
    };
    picker.onkeydown = (e) => {
      e.stopPropagation();
      if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
    };
    // Close before a back/forward-cache restore, without interrupting link activation.
    window.addEventListener("pagehide", dismiss, { once: true });
    picker.onclose = () => {
      window.removeEventListener("pagehide", dismiss);
      picker.remove();
      onToggle?.(false);
      if (button.isConnected && !button.closest("[hidden]")) button.focus({ preventScroll: true });
    };
    document.body.append(picker);
    button.focus({ preventScroll: true });
    picker.showModal();
    onToggle?.(true);
    // The links work immediately, even if the optional artwork fails to load.
    void import("./illustrations")
      .then(({ illustrate }) => {
        if (picker.open) illustrate(choices);
      })
      .catch(() => {});
  };
  host.prepend(button);
}
