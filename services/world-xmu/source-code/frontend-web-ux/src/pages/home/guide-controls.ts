import "./guide-controls.css";

export function guideControls(viewfinder: HTMLElement, tools: HTMLElement) {
  const button = document.createElement("button");
  button.id = "guideControls";
  button.type = "button";
  button.hidden = true;
  button.setAttribute("aria-keyshortcuts", "H");
  button.setAttribute(
    "aria-controls",
    "sceneGuide lenses caption backView nextView visitSite endView",
  );
  tools.append(button);

  function setHidden(hidden: boolean) {
    viewfinder.toggleAttribute("data-controls-hidden", hidden);
    button.setAttribute("aria-expanded", String(!hidden));
    button.textContent = hidden ? "显示界面" : "隐藏界面";
    button.title = button.textContent + " (H)";
  }

  function toggle() {
    if (button.hidden || viewfinder.hidden) return;
    setHidden(!viewfinder.hasAttribute("data-controls-hidden"));
    button.focus({ preventScroll: true });
  }

  button.onclick = toggle;
  setHidden(false);
  return {
    toggle,
    available(enabled: boolean) {
      button.hidden = !enabled;
      if (!enabled) setHidden(false);
    },
  };
}
