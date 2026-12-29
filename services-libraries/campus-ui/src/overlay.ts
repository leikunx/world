export const byId = <T extends Element = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as unknown as T;
export function write(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

export const modal = () => byId<HTMLDialogElement>("sheet").open;

export function add<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  text = "",
  cls = "",
) {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  parent.append(el);
  return el;
}
export function button(parent: HTMLElement, text: string, fn: () => void, cls = "") {
  const b = add(parent, "button", text, cls);
  b.onclick = fn;
  return b;
}

export function download(url: string, name: string) {
  const a = document.createElement("a");
  a.download = name + ".jpg";
  a.href = url;
  a.click();
}

export function keyTarget(e: KeyboardEvent) {
  return (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.isComposing ||
    modal() ||
    (e.target instanceof HTMLElement && e.target.matches("input,textarea,select,[contenteditable]"))
  );
}

/** One instance per page. Importing the module does not query the document. */
export function createOverlay({
  icon,
  pause,
  resume,
}: {
  icon: (element: HTMLElement, name: string) => void;
  pause: string;
  resume: string;
}) {
  function initUI() {
    for (const item of document.querySelectorAll<HTMLElement>("[data-icon]")) {
      icon(item, item.dataset.icon!);
      if (item.title) item.setAttribute("aria-label", item.title);
    }
    const sheet = byId<HTMLDialogElement>("sheet");
    byId("close").onclick = closeSheet;
    sheet.addEventListener("click", (e) => {
      if (
        e.target === sheet &&
        !(
          e.clientX >= sheet.offsetLeft &&
          e.clientX <= sheet.offsetLeft + sheet.offsetWidth &&
          e.clientY >= sheet.offsetTop &&
          e.clientY <= sheet.offsetTop + sheet.offsetHeight
        )
      )
        closeSheet();
    });
    sheet.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeSheet();
    });
  }
  function closeSheet() {
    const dialog = byId<HTMLDialogElement>("sheet");
    if (dialog.open) {
      dialog.close();
      window.dispatchEvent(new Event(resume));
    }
  }
  function openSheet(title: string) {
    const el = byId<HTMLDialogElement>("sheet");
    write(byId("sheetTitle"), title);
    const body = byId("content");
    body.replaceChildren();
    if (!el.open) {
      document.exitPointerLock?.();
      window.dispatchEvent(new Event(pause));
      el.showModal();
    }
    el.scrollTop = 0;
    return body;
  }
  let timer = 0;
  function toast(text: string, duration = 2500) {
    const el = byId("toast");
    write(el, text);
    el.hidden = false;
    clearTimeout(timer);
    timer = window.setTimeout(() => (el.hidden = true), duration);
  }

  function copyLink(url: string, title: string, copied: string) {
    const show = () => {
      const body = openSheet(title);
      const input = add(body, "input");
      input.value = url;
      input.readOnly = true;
      input.select();
    };
    if (!navigator.clipboard?.writeText) return show();
    navigator.clipboard.writeText(url).then(() => toast(copied), show);
  }

  return { initUI, closeSheet, openSheet, toast, copyLink };
}
