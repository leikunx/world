import { icon } from "./icons";
import { openReading } from "./reading-dialog";
import { tablets } from "./sizhen";
import { sizhenDisplayNote } from "./hall-interpretation";
import "./inscription-reader.css";

export function readInscriptions(onClose: () => void) {
  const sheet = document.createElement("dialog");
  sheet.id = "inscriptions";
  sheet.setAttribute("aria-labelledby", "inscription-heading");
  sheet.innerHTML =
    '<header><h2 id="inscription-heading">四箴堂木刻</h2><button aria-label="返回展廊">' +
    icon("close") +
    '</button></header><div role="group" aria-label="选择木刻"></div>' +
    '<article aria-live="polite" aria-atomic="true"><h3></h3><p></p><p></p></article>' +
    "<footer>简体释文 · 木刻依公开资料节选重排。" +
    sizhenDisplayNote +
    "</footer>";
  let current = 1;
  const buttons = tablets.map((tablet, i) => {
    const button = document.createElement("button");
    button.textContent = tablet.name;
    button.type = "button";
    button.onclick = () => show(i);
    sheet.querySelector('[role="group"]')!.append(button);
    return button;
  });
  function show(i: number) {
    current = i;
    const t = tablets[i]!;
    buttons.forEach((button, n) => button.setAttribute("aria-pressed", String(i === n)));
    sheet.querySelector("h3")!.textContent = t.heading;
    sheet.querySelector("p")!.textContent = t.text;
    sheet.querySelector("p + p")!.textContent = t.note;
    sheet.scrollTop = 0;
  }
  show(current);
  sheet.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      show((current + buttons.length + (e.key === "ArrowRight" ? 1 : -1)) % buttons.length);
      buttons[current]!.focus({ preventScroll: true });
    }
  };
  openReading(sheet, onClose);
}
