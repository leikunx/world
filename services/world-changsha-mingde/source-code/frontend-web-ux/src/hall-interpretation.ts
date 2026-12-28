import { edition, revisedGround } from "./edition";

export const sizhenDoorFact =
  "实景资料中，四箴堂北门的方格玻璃上方，从左到右是「四」「箴」「堂」三块绿字牌。";
export const clockPlaqueFact = revisedGround
  ? "实景资料中，乐诚堂钟楼东向主拱内，从右向左读「明德樹人」四块金字方牌。檐下有前后两排圆灯，每排五盏，中间的横带上有四块浅色面板。"
  : "实景资料中，乐诚堂钟楼东向主拱内，从右向左读「明德樹人」四块金字方牌，下面挂四盏方灯。";
export const sizhenExhibitNote =
  "四箴堂一层侧墙有木刻。现状复原场景模拟红褐拼板和青绿竖字，展墙位置待核。";
export const sizhenDoorNote = edition
  ? "此对照版的四箴堂北门保留四块金字方牌，从右向左读「明德樹人」。"
  : sizhenDoorFact;
export const sizhenDisplayNote = edition
  ? "此对照版沿用旧展柜陈列，展厅布置为游戏模拟。"
  : sizhenExhibitNote;
