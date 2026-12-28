import type { MuralOffset } from "./mural-tour";
import type { TunnelStory } from "./tunnel-stories";
import "./mural-view-controls.css";

const positions = [
  [-1, "左侧"],
  [0, "正面"],
  [1, "右侧"],
] as const;

export function muralViewControls(panel: HTMLElement, change: (offset: MuralOffset) => void) {
  const row = document.createElement("div");
  row.id = "muralViewControls";
  row.hidden = true;
  const group = document.createElement("div");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "对侧取景位置");
  const buttons = positions.map(([offset, label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.dataset.muralPosition = String(offset);
    button.onclick = () => {
      indicate(offset);
      change(offset);
    };
    return button;
  });
  group.append(...buttons);
  const storyButton = document.createElement("button");
  storyButton.type = "button";
  storyButton.id = "muralStoryOpen";
  storyButton.textContent = "画作来历";
  storyButton.setAttribute("aria-haspopup", "dialog");
  row.append(group, storyButton);
  panel.append(row);

  let dialog: HTMLDialogElement | undefined;
  let story: TunnelStory | undefined;
  storyButton.onclick = () => {
    if (!story || dialog?.open) return;
    const open = storyDialog(story);
    dialog = open;
    open.addEventListener(
      "close",
      () => {
        open.remove();
        if (dialog !== open) return;
        dialog = undefined;
        if (!row.hidden && !storyButton.hidden) storyButton.focus({ preventScroll: true });
      },
      { once: true },
    );
    document.body.append(open);
    open.showModal();
  };

  function indicate(selected: MuralOffset) {
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(positions[i]![0] === selected)),
    );
  }
  function hide() {
    row.hidden = true;
    dialog?.close();
  }
  function show(nextStory: TunnelStory | undefined, offset: MuralOffset) {
    if (story !== nextStory) dialog?.close();
    row.hidden = false;
    story = nextStory;
    storyButton.hidden = !story;
    indicate(offset);
  }
  return { show, hide, indicate, storyOpen: () => dialog?.open === true };
}

function storyDialog(story: TunnelStory) {
  const dialog = document.createElement("dialog");
  dialog.id = "muralStory";
  dialog.setAttribute("aria-labelledby", "muralStoryTitle");
  const header = document.createElement("h2");
  header.id = "muralStoryTitle";
  header.textContent = story.title;
  const description = document.createElement("p");
  description.textContent = story.description;

  const details = document.createElement("dl");
  for (const [label, value] of [
    ["最早可查记录", `${story.documentedYear} 年`],
    ["创作年份", story.creationYear === null ? "待核" : `${story.creationYear} 年`],
    ["作者", story.author ?? "待核"],
    ["墙绘转载许可", story.muralPermission],
    ["资料照片转载许可", story.photoPermission],
  ] as const) {
    const term = document.createElement("dt");
    term.textContent = label;
    const definition = document.createElement("dd");
    definition.textContent = value;
    details.append(term, definition);
  }

  const sourceHeader = document.createElement("h3");
  sourceHeader.textContent = "资料来源";
  const sources = document.createElement("ul");
  for (const source of story.sources) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = source.kind + " · " + source.label;
    const date = document.createElement("time");
    date.dateTime = date.textContent = source.publishedOn;
    item.append(link, date);
    sources.append(item);
  }

  const footer = document.createElement("form");
  footer.method = "dialog";
  const close = document.createElement("button");
  close.autofocus = true;
  close.textContent = "返回取景";
  footer.append(close);
  dialog.append(header, description, details, sourceHeader, sources, footer);
  return dialog;
}
