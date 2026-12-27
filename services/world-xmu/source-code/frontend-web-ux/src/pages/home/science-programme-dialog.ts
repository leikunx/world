import type { ScienceEntrance } from "./science-programme";
import { works } from "./recital-works";
import "./science-programme.css";

export function openScienceProgramme(entrance: ScienceEntrance, opener: HTMLButtonElement) {
  const dialog = document.createElement("dialog");
  dialog.id = "scienceProgramme";
  dialog.setAttribute("aria-labelledby", "scienceProgrammeTitle");
  dialog.setAttribute("aria-describedby", "scienceProgrammeAccess");
  dialog.innerHTML = `
    <p class="science-entrance">${entrance.place}</p>
    <h2 id="scienceProgrammeTitle">科艺中心活动告示</h2>
    <p id="scienceProgrammeAccess">${entrance.access}游戏内科艺中心剧场未开放。</p>
    <h3>虚拟节目单</h3>
    <p>曲目来自游戏内的音乐厅。现实活动请以学校公告为准。</p>
    <ul>
      ${works.map(({ composer, title, movement }) => `<li><b>${composer} · ${title}</b><span>${movement}</span></li>`).join("")}
    </ul>
    <p>前往艺术学院的李成义·张治华音乐厅，可入座选曲聆听。</p>
    <form method="dialog">
      <button type="submit" autofocus>返回门廊</button>
    </form>`;
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (!opener.hidden) opener.focus({ preventScroll: true });
  });
  document.body.append(dialog);
  dialog.showModal();
}
