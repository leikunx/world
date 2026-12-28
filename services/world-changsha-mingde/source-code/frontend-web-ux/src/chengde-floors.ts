const notice2024 = {
  label: "2024 年湖南省考",
  href: "https://hn.offcn.com/html/2024/03/322339.html",
};
const notice2026 = {
  label: "2026 年度国考（湖南考区）",
  href: "https://hn.offcn.com/html/2025/11/343233.html",
};
const reserveRooms = ["C602", "C603"];
const access = "游戏内两翼各开放五层漫游。";
const evidence =
  "的明德中学考室分布表均列成德楼六楼备用考室 " +
  reserveRooms.join("、") +
  "。六楼所属楼翼、房间位置和到达路线待核。";

export const chengdeFloorNote = access + notice2024.label + "与 " + notice2026.label + evidence;

export function isChengdeReserveSearch(query: string) {
  const term = query
    .normalize("NFKC")
    .trim()
    .replace(/^成德楼\s*/, "");
  if (term === "备用考室" || term === "六楼备用考室") return true;
  return term
    .toUpperCase()
    .split(/[\s、,\/]+/)
    .every((room) => reserveRooms.includes(room));
}

export function appendChengdeFloorNote(target: HTMLElement) {
  const source = ({ label, href }: typeof notice2024) => {
    const link = target.ownerDocument.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = label;
    link.setAttribute("aria-label", label + "明德中学考室分布表");
    return link;
  };
  target.append(access, source(notice2024), "与 ", source(notice2026), evidence);
}
