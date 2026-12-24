import type { Room } from "./desk-plan";
import { explainDiagram, lessonFor, lessonCanvas } from "./class-lessons";
import { icon } from "./icons";
import { openReading } from "./reading-dialog";
import "./lesson-reader.css";

export function readBoard(room: Room, onClose: () => void) {
  const sheet = document.createElement("dialog");
  const lesson = lessonFor(room);
  sheet.id = "lesson-reader";
  sheet.setAttribute("aria-labelledby", "lesson-title");
  sheet.innerHTML = `<header><div><small></small><h2 id="lesson-title"></h2></div><button aria-label="返回教室">${icon("close")}</button></header>
 <div class="board-tabs" role="group" aria-label="查看板书"></div>
 <div class="course-image" aria-live="polite"></div><p class="course-line"></p>
 <details><summary>文字版与小结</summary><div class="course-notes"></div></details>`;
  sheet.querySelector("small")!.textContent = "课堂笔记　/　" + lesson.subject;
  sheet.querySelector("h2")!.textContent = lesson.title;
  const tabs = sheet.querySelector(".board-tabs")!,
    canvas = sheet.querySelector(".course-image")!;
  const order = ["all", "left", "screen", "right"] as const;
  let current = matchMedia("(max-width:800px)").matches ? 2 : 0;
  const buttons = order.map((_, i) => {
    const button = document.createElement("button");
    button.textContent = ["整板", "左板", "课件", "右板"][i]!;
    button.onclick = () => show(i);
    tabs.append(button);
    return button;
  });
  function show(index: number) {
    current = index;
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(index === i)));
    canvas.replaceChildren(lessonCanvas(room, order[index]));
  }
  sheet.querySelector(".course-line")!.textContent = lesson.question;
  for (const section of [
    ["读图", explainDiagram(lesson)],
    lesson.left,
    lesson.right,
    ["小结", lesson.summary],
  ]) {
    const box = document.createElement("article");
    section.forEach((line, i) => {
      const p = document.createElement(i ? "p" : "h3");
      p.textContent = line;
      box.append(p);
    });
    sheet.querySelector(".course-notes")!.append(box);
  }
  sheet.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      show((current + (e.key === "ArrowLeft" ? 3 : 1)) % 4);
      buttons[current]!.focus();
    }
  };
  show(current);
  openReading(sheet, onClose);
}
