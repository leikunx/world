import { decal, paint } from "./materials";
import { libraryFloors, seeded } from "./site";
import type { Material } from "./kit";

const sections = [
  ["B", "哲学  心理学  宗教", "中国哲学", "伦理学", "美学"],
  ["I", "文学", "古典诗歌", "中国散文", "外国文学"],
  ["K", "历史  地理", "中国史", "世界史", "地理"],
  ["O", "数理科学和化学", "数学", "物理学", "化学"],
] as const;
const colours = [
  "#239191",
  "#547496",
  "#edf0e6",
  "#7c3932",
  "#e2c389",
  "#b96c48",
  "#354457",
  "#f7f3df",
  "#a4543d",
  "#c6d5e4",
  "#e2e1dd",
  "#7996ae",
  "#dcd7e1",
  "#efe6d8",
];

// Sample titles for a high school, not a catalogue of the school's holdings.
const titles = [
  ["论语", "孟子", "墨子", "荀子", "庄子", "老子", "韩非子", "周易"],
  ["楚辞", "离骚", "诗经", "九歌", "唐诗", "宋词", "古文", "汉赋"],
  ["史记", "汉书", "后汉书", "三国志", "通鉴", "唐书", "晋书", "通典"],
  ["几何", "代数", "力学", "光学", "化学", "数论", "算经", "微积分"],
];
function spines(id: number, low: boolean) {
  const rnd = seeded(17747 + id);
  // One short run of books fits between two uprights. Bindings in a
  // series share colours and a baseline, but not the neighbouring set.
  return decal(
    paint(low ? 288 : 720, low ? 84 : 210, (ctx, w, h) => {
      ctx.scale(w / 640, h / 192);
      ctx.fillStyle = "#3b302c";
      ctx.fillRect(0, 0, 640, 192);
      const names = titles[Math.floor(id / 2)]!;
      let volume = id % 2 ? 4 : 0;
      let left = 0;
      while (left < 640) {
        const colour = Math.floor(rnd() * colours.length);
        const width = Math.round(20 + rnd() * 12);
        const ink = [2, 4, 7, 9, 10, 11, 12, 13].includes(colour) ? "#2d3641" : "#fff5d6";
        const count = Math.floor(2 + rnd() * 5);
        const title = names[volume++ % names.length]!;
        const band = 92 + Math.floor(rnd() * 21);
        for (let j = 0; j < count && left < 640; j++, left += width) {
          ctx.fillStyle = colours[colour]!;
          ctx.fillRect(left, 0, width - 1, 192);
          ctx.fillStyle = "#fff7d647";
          ctx.fillRect(left + 1, 0, 2, 192);
          ctx.fillStyle = "#201a1a46";
          ctx.fillRect(left + width - 3, 0, 2, 192);
          ctx.fillStyle = ink;
          ctx.fillRect(left + 2, band, width - 5, 3);
          ctx.fillRect(left + 3, 17, width - 7, 2);
          ctx.font = "bold 11px serif";
          ctx.textAlign = "center";
          ctx.fillText(String(j + 1), left + width / 2, band - 5);
          ctx.font = "bold 16px STSong, serif";
          for (const [k, glyph] of [...title].entries())
            ctx.fillText(glyph, left + width / 2, 39 + k * 18, width - 4);
          ctx.fillStyle = "#fff3db";
          ctx.fillRect(left + 1, 133, width - 3, 42);
          ctx.strokeStyle = "#aa4f3b";
          ctx.lineWidth = 1.6;
          ctx.strokeRect(left + 2, 136, width - 5, 35);
          ctx.fillStyle = "#56443c";
          for (const offset of [146, 151, 157, 162]) ctx.fillRect(left + 4, offset, width - 9, 1.5);
        }
      }
    }),
  );
}

function endCard(section: (typeof sections)[number], low: boolean) {
  return decal(
    paint(low ? 112 : 256, low ? 133 : 304, (ctx, w, h) => {
      ctx.scale(w / 256, h / 304);
      ctx.fillStyle = "#ffe6ab";
      ctx.fillRect(0, 0, 256, 304);
      ctx.fillStyle = "#412f25";
      ctx.font = "bold 54px serif";
      ctx.fillText(section[0], 18, 62);
      ctx.font = "bold 24px system-ui";
      ctx.fillText(section[1], 18, 100, 222);
      ctx.fillRect(18, 118, 220, 2);
      ctx.font = "24px system-ui";
      for (const [i, category] of section.slice(2).entries())
        ctx.fillText(category, 18, 164 + 42 * i);
      ctx.fillStyle = "#914828";
      ctx.font = "18px system-ui";
      ctx.fillText("黄兴图书馆", 18, 289);
    }),
  );
}

const journals = ["湖畔", "星图", "博物", "诗选", "远山", "建筑"];
function periodical(i: number, low: boolean) {
  return decal(
    paint(low ? 56 : 160, low ? 80 : 226, (ctx, w, h) => {
      ctx.scale(w / 160, h / 226);
      ctx.fillStyle = ["#277978", "#242e53", "#b96435", "#a44737", "#406258", "#ddbb78"][i]!;
      ctx.fillRect(0, 0, 160, 226);
      ctx.fillStyle = i === 5 ? "#363438" : "#fff1ca";
      ctx.font = "bold 38px STSong, serif";
      ctx.fillText(journals[i]!, 14, 48);
      ctx.font = "16px serif";
      ctx.fillText("0" + (i + 1), 122, 28);
      ctx.fillRect(15, 60, 130, 2);
      if (i === 1) {
        const rnd = seeded(1903);
        for (let n = 0; n < 46; n++)
          ctx.fillRect(12 + rnd() * 134, 71 + rnd() * 130, 1 + rnd() * 3, 2);
        for (let n = 0; n < 3; n++) {
          ctx.beginPath();
          ctx.ellipse(80, 133, 66, 21 + n * 16, -0.94, 0, Math.PI * 2);
          ctx.strokeStyle = "#cadced";
          ctx.stroke();
        }
      } else if (i === 5) {
        for (let n = 0; n < 3; n++) {
          ctx.fillRect(16 + n * 44, 98, 39, 96);
          ctx.beginPath();
          ctx.arc(35 + n * 44, 99, 19.5, Math.PI, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.arc(103 - i * 11, 96 + i * 9, 21, 0, Math.PI * 2);
        ctx.fill();
        for (let j = 0; j < 4; j++) {
          ctx.fillStyle = ["#80b9a5", "#fcdda6", "#d08f64", "#334956"][j]!;
          ctx.beginPath();
          ctx.moveTo(0, 167 + j * 9);
          ctx.quadraticCurveTo(50, 106 + 18 * j, 160, 133 + 17 * j);
          ctx.lineTo(160, 226);
          ctx.lineTo(0, 226);
          ctx.fill();
        }
      }
      ctx.fillStyle = "#e9d1b4";
      ctx.fillRect(1, 0, 4, 226);
    }),
  );
}

function readingSign(low: boolean) {
  return decal(
    paint(low ? 448 : 1024, low ? 140 : 320, (ctx, w, h) => {
      ctx.scale(w / 1024, h / 320);
      ctx.fillStyle = "#f6ebcf";
      ctx.fillRect(0, 0, 1024, 320);
      ctx.fillStyle = "#235249";
      ctx.fillRect(0, 0, 426, 320);
      ctx.fillStyle = "#ffefcc";
      ctx.font = "bold 62px STSong, serif";
      ctx.fillText("黄兴图书馆", 55, 141);
      ctx.font = "34px system-ui";
      ctx.fillText("游戏楼层导览", 62, 212);
      ctx.font = "bold 40px system-ui";
      for (const [i, [floor, , rooms]] of libraryFloors.entries()) {
        const y = 83 + i * 94;
        ctx.fillStyle = "#98442d";
        ctx.fillText(floor + "F", 464, y);
        ctx.fillStyle = "#273e3d";
        ctx.fillText(rooms, 550, y, 438);
      }
    }),
  );
}

export type PrintSet = {
  spines: Material[];
  cards: Material[];
  journals: Material[];
  sign: Material;
};
export function libraryPrint(low: boolean): PrintSet {
  return {
    spines: sections.flatMap((_, i) => [spines(2 * i, low), spines(2 * i + 1, low)]),
    cards: sections.map((s) => endCard(s, low)),
    journals: journals.map((_, i) => periodical(i, low)),
    sign: readingSign(low),
  };
}

function southJournalSpines(id: number, low: boolean) {
  const rnd = seeded(3317 + id);
  const paper = ["#e0dbc9", "#bbb6a2", "#a9a99e", "#d8d2c6", "#a6aeb2", "#dedddd", "#75898e"];
  const jackets = ["#54755b", "#845649", "#a7844d", "#5d6a8f", "#654a61"];
  return decal(
    paint(low ? 128 : 320, low ? 48 : 120, (ctx, w, h) => {
      ctx.fillStyle = "#373833";
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; ) {
        const thickness = w * (0.01 + rnd() * 0.035);
        const top = h * (0.025 + rnd() * 0.16);
        const palette = rnd() < 0.75 ? paper : jackets;
        ctx.fillStyle = palette[Math.floor(rnd() * palette.length)]!;
        ctx.fillRect(x, top, Math.max(1, thickness - w / 360), h - top);
        ctx.fillStyle = "#fff9e038";
        ctx.fillRect(x, top + 1, thickness / 4, h - top - 1);
        ctx.fillStyle = "#554b4782";
        ctx.fillRect(x + thickness * 0.24, top + 0.14 * h, thickness * 0.48, 0.014 * h);
        ctx.fillRect(x + thickness * 0.22, h * 0.82, thickness * 0.5, 0.023 * h);
        x += thickness;
      }
    }),
  );
}

export function southReadingPrint(low: boolean) {
  const terrazzo = decal(
    paint(low ? 256 : 480, low ? 100 : 188, (ctx, w, h) => {
      const rnd = seeded(4541);
      const colors = ["#b5b8a8", "#b9b3a8", "#c4ada5", "#c4c1b1"];
      ctx.fillStyle = "#928e81";
      ctx.fillRect(0, 0, w, h);
      const width = w / 18;
      const depth = h / 7;
      for (let col = 0; col < 18; col++) {
        for (let row = 0; row < 7; row++) {
          const x = col * width;
          const y = row * depth;
          ctx.fillStyle = colors[(row + col + (col % 3)) % colors.length]!;
          ctx.fillRect(x, y, width - 0.57, depth - 0.57);
          for (let j = 0; j < (low ? 5 : 22); j++) {
            ctx.fillStyle = ["#5a554355", "#f3e9d47a", "#66685a71"][j % 3]!;
            const size = 0.62 + rnd() * 0.55;
            ctx.fillRect(x + 1 + rnd() * (width - 3), y + 1 + rnd() * (depth - 3), size, size);
          }
        }
      }
    }),
  );
  const grille = decal(
    paint(32, 32, (ctx, w, h) => {
      ctx.fillStyle = "#c4c3b7";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#383d3b";
      for (let row = 0; row < 5; row++)
        for (let col = 0; col < 5; col++) ctx.fillRect(5 + col * 4.6, 5 + row * 4.6, 3.2, 3.2);
    }),
  );
  return { terrazzo, grille, spines: [0, 1, 2, 3].map((id) => southJournalSpines(id, low)) };
}
