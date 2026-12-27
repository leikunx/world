// Directions use features visible on the existing game façades and paths.
// A directory label identifies the destination. It does not describe a plaque
// installed at the doorstep or an independently verified interior entrance.
const hints: Readonly<Partial<Record<string, string>>> = {
  b382487: "认红砖柱廊和白色长灯。从尖头黑栏的开口上短阶，沿柱廊可到另一端花园。宿舍正门关闭。",
  b393337: "红砖长楼朝草地一侧，沿高花池到挑檐下的宽阶。游戏内仅到这一处楼门外，1–3 分区入口待核。",
  b393342: "坡侧长花池旁，浅色墙面上的窄红檐下是玻璃双门和短阶。游戏内仅到楼外。",
  b393344: "下坡找红砖窗墙，浅色挑檐下的玻璃双门前有短阶。游戏内仅到楼外，物业办公室入口待核。",
  b393347: "树荫下的坡边找浅色墙、窄红檐和短阶。游戏内仅到楼外。",
  b393362: "球场绿网和柳树在对面。穿过门前铺地，找红檐下的玻璃双门。游戏内仅到楼外。",
  b393364: "沿红砖长楼西侧的高花池找短阶和玻璃双门。游戏内仅到楼外，安防岗亭入口待核。",
  b393366: "上坡后沿墙根花池看浅色墙面，窄红檐下有短阶和玻璃双门。游戏内仅到楼外。",
  b393368: "树荫下沿坡找花池之间的短阶和窄红檐。游戏内仅到楼外。",
  b393383: "自行车在青绿栏杆外，住宅门在栏内的浅挑檐和短阶之间。游戏内仅到楼外。",
  b393385: "在坡路转弯处看红砖转角，转向路边面前的红檐和宽阶。游戏内仅到楼外。",
};

export function residencePorch(key?: string) {
  const hint = key && hints[key];
  if (hint) return { label: key === "b382487" ? "可走连廊" : "住宅 · 楼外", hint };
}
