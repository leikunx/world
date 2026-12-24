// Native close events are queued. Resume walking as soon as the reader disappears
// so a key held from this frame is not dropped while the scene is still paused.
export function openReading(sheet: HTMLDialogElement, onClose: () => void) {
  function finish() {
    sheet.onclose = null;
    if (sheet.open) sheet.close();
    sheet.remove();
    onClose();
  }
  sheet.querySelector("header button")!.addEventListener("click", finish);
  sheet.addEventListener("keydown", (event) => {
    if (event.code !== "KeyJ" || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) finish();
  });
  sheet.oncancel = (event) => {
    event.preventDefault();
    finish();
  };
  sheet.onclose = finish;
  document.body.append(sheet);
  sheet.showModal();
}
