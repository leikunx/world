import { post, round, ridge, type Campus } from "./campus";
import { awnings } from "./street-furniture";
import { crossings, stalls, type Stall } from "./street-plan";
import { lettering, type StreetArt } from "./street-art";
import { terrainHeight } from "./relief";
import type { StreetLights } from "./street-lights";

const silver = "#a7a69c",
  dark = "#293c43",
  sesame = "#df9f4b";
function cook(c: Campus, st: Stall) {
  const head = c.high ? ridge : round;
  const x = 0.22 * Math.sin(st.index * 3.4);
  const skin = ["#d79d7b", "#f2c19a", "#c88a69"][st.index % 3]!;
  const apron = awnings[(st.index + 3) % awnings.length]!;
  c.add(head, x, 1.33, -0.43, 0.245, 0.42, 0.176, "#eee4cc");
  c.box(x, 1.257, -0.275, 0.343, 0.48, 0.052, apron);
  c.box(x, 1.08, -0.242, 0.23, 0.12, 0.02, dark);
  c.add(post, x, 1.627, -0.4, 0.069, 0.2, 0.069, skin);
  c.add(head, x, 1.785, -0.394, 0.156, 0.206, 0.17, skin);
  c.add(head, x, 1.854, -0.467, 0.166, 0.177, 0.156, "#302d2c");
  c.add(head, x, 1.944, -0.4, 0.18, 0.083, 0.19, apron);
  c.add(head, x, 1.92, -0.272, 0.162, 0.018, 0.156, apron);
  for (const d of [-1, 1]) {
    c.add(round, x + d * 0.06, 1.817, -0.231, 0.014, 0.014, 0.007, "#433532");
    c.add(head, x + d * 0.16, 1.781, -0.391, 0.038, 0.056, 0.036, skin);
    c.add(post, x + 0.124 * d, 1.54, -0.302, 0.014, 0.205, 0.014, apron, 0, d * 0.29, -0.51);
    c.add(post, x + 0.247 * d, 1.435, -0.333, 0.083, 0.36, 0.084, "#e9dfca", 0, d * 0.23, -0.47);
    c.add(post, x + 0.242 * d, 1.226, -0.115, 0.054, 0.347, 0.06, skin, 0, -0.3 * d, -0.95);
    c.add(head, x + 0.187 * d, 1.116, 0.04, 0.069, 0.048, 0.072, skin);
  }
  c.add(round, x, 1.765, -0.226, 0.02, 0.024, 0.027, skin);
  c.add(head, x, 1.706, -0.24, 0.047, 0.008, 0.013, "#985850");
}
function food(c: Campus, st: Stall) {
  const dish = st.menu[0],
    fruit = dish === "水果捞";
  for (let t = 0; t < 3; t++) {
    const x = -0.91 + 0.91 * t;
    c.box(x, 1.004, 0.59, 0.864, 0.05, 0.671, silver);
    c.box(x, 1.037, 0.59, 0.809, 0.029, 0.622, fruit ? "#8f5639" : dark);
    for (const d of [-1, 1]) c.box(x + 0.42 * d, 1.062, 0.59, 0.03, 0.081, 0.65, silver);
    if (fruit) {
      for (let k = 0; k < (c.high ? 23 : 12); k++) {
        const f = k % 12;
        c.add(
          round,
          x + ((f % 4) - 1.5) * 0.18 + 0.02 * Math.sin(k),
          1.127 + 0.11 * Math.floor(k / 12),
          0.59 + (Math.floor(f / 4) - 1) * 0.18,
          0.092,
          0.087,
          0.094,
          ["#eba72f", "#b7cc63", "#e05440"][t]!,
        );
      }
    } else if (dish === "米粉") {
      for (const side of [-1, 1]) {
        const u = x + 0.2 * side;
        c.add(post, u, 1.132, 0.59, 0.155, 0.16, 0.155, "#f3e6c7", 0, 0, Math.PI);
        c.add(post, u, 1.212, 0.59, 0.134, 0.012, 0.134, "#ae612e");
        for (let i = 0; i < (c.high ? 9 : 4); i++)
          c.add(
            round,
            u + 0.062 * Math.cos(i),
            1.225 + 0.002 * i,
            0.59 + 0.053 * Math.sin(i),
            0.056,
            0.009,
            0.017,
            i % 4 ? "#ffe7af" : "#66a339",
            i,
          );
        for (const k of [-1, 1])
          c.add(
            post,
            u + 0.046 + k * 0.016,
            1.352,
            0.67,
            0.005,
            0.363,
            0.005,
            "#bc6f36",
            0,
            -0.35,
            0.12,
          );
      }
    } else if (dish === "烤贝") {
      for (let j = 0; j < 6; j++) {
        const u = x + ((j % 3) - 1) * 0.26,
          v = j < 3 ? 0.43 : 0.73;
        c.add(round, u, 1.088, v, 0.116, 0.047, 0.12, "#d28a62");
        c.add(round, u, 1.119, v, 0.111, 0.024, 0.117, "#ffe6bd");
        c.add(round, u, 1.138, v, 0.075, 0.028, 0.064, "#df9f45");
        for (let k = 0; k < 3; k++)
          c.box(
            u + Math.cos(k * 2) * 0.046,
            1.162,
            v + Math.sin(k * 2) * 0.045,
            0.025,
            0.012,
            0.022,
            t === 2 ? "#4e963c" : "#f9ca79",
            k,
          );
      }
    } else if (dish === "香煎土豆" || dish === "烤冷面") {
      const rolls = dish === "烤冷面";
      for (let k = 0; k < (rolls ? 6 : 12); k++) {
        const u = x + (rolls ? (k % 3) - 1 : (k % 4) - 1.5) * (rolls ? 0.259 : 0.19);
        const v = 0.59 + (rolls ? (k < 3 ? -0.15 : 0.15) : (Math.floor(k / 4) - 1) * 0.194);
        if (rolls)
          c.add(
            post,
            u,
            1.135,
            v,
            0.079,
            0.25,
            0.079,
            t === 2 ? "#c1803c" : "#e3a24d",
            0,
            0,
            Math.PI / 2,
          );
        else
          c.box(u, 1.129, v, 0.145, 0.122, 0.15, k % 3 ? "#edb13c" : "#b7712d", 0.41 * Math.sin(k));
        if (c.high)
          for (let j = 0; j < 3; j++)
            c.box(
              u + (j - 1) * 0.034,
              rolls ? 1.212 : 1.194,
              v + 0.034 * Math.cos(j + k),
              0.026,
              0.008,
              0.011,
              j === 0 ? "#498440" : "#a24622",
              k,
            );
      }
    } else if (dish === "手抓饼") {
      for (let k = 0; k < 3; k++) {
        const ox = x + (k === 0 ? 0 : k === 1 ? 0.2 : -0.2),
          z = k === 0 ? 0.404 : 0.744;
        c.add(post, ox, 1.085, z, 0.175, 0.071, 0.175, t === 0 ? "#bb793e" : "#efbe73");
        if (t === 1) {
          c.add(round, ox, 1.123, z, 0.1, 0.011, 0.088, "#fef4ce");
          c.add(round, ox, 1.139, z, 0.053, 0.022, 0.052, "#f1a734");
        }
        if (c.high)
          for (let i = 0; i < 6; i++)
            c.add(
              round,
              ox + Math.sin(i) * 0.102,
              1.133,
              z + Math.cos(i) * 0.1,
              0.026,
              0.014,
              0.04,
              i % 2 ? "#a84821" : "#648452",
            );
      }
    } else {
      const squid = dish === "铁板鱿鱼";
      for (let k = 0; k < (c.high ? 8 : 5); k++) {
        const ox = x + (k - (c.high ? 3.5 : 2)) * (c.high ? 0.096 : 0.146);
        c.box(ox, 1.089, 0.593, 0.014, 0.014, 0.76, "#ffdc93");
        if (squid) {
          c.add(round, ox, 1.112, 0.529, 0.052, 0.031, 0.18, t === 1 ? "#efad76" : "#d77b49");
          for (const m of [-1, 0, 1])
            c.add(
              post,
              ox + 0.022 * m,
              1.108,
              0.746,
              0.011,
              0.164,
              0.011,
              t === 1 ? "#f8c292" : "#d98957",
              0,
              0,
              Math.PI / 2,
            );
        } else
          for (let j = 0; j < 4; j++)
            c.add(
              round,
              ox,
              1.09,
              0.36 + j * 0.112,
              0.052,
              0.047,
              0.079,
              j === 2 && t === 1 ? "#769542" : j % 2 ? "#b55229" : sesame,
            );
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    c.add(
      post,
      -1.4 + i * 0.182,
      1.104,
      -0.057,
      0.062,
      0.26,
      0.062,
      ["#b33826", "#ebbc50", "#8c4024"][i]!,
    );
    c.add(post, -1.4 + i * 0.182, 1.267, -0.057, 0.023, 0.092, 0.023, "#fff3ca");
  }
}
export function marketStalls(c: Campus, art: StreetArt, { bulb, pool }: StreetLights) {
  for (const f of stalls) {
    const {
        index: i,
        menu: [foodName, a, b],
      } = f,
      color = awnings[i % awnings.length]!;
    c.place(f.x, f.z, f.yaw);
    c.base = terrainHeight(f.x, f.z);
    cook(c, f);
    food(c, f);
    pool(0, 1.38, 5.2, 4.25);
    art.add(
      "title" + foodName,
      (p) => {
        p.fillStyle = color;
        p.fillRect(0, 0, 512, 256);
        p.strokeStyle = "#ffda88";
        p.lineWidth = 3;
        p.strokeRect(7, 16, 498, 224);
        p.scale(0.35, 1);
        lettering(p, foodName, 731, 134, 166, "#fff3cb", 812);
        for (const side of [-1, 1]) {
          const x = 731 + side * 524;
          p.fillStyle = "#ffc66c";
          p.fillRect(x - 103, 115, 206, 4);
          p.fillRect(x - 103, 187, 206, 4);
          lettering(p, side < 0 ? "学生公寓" : "小吃街", x, 152, 46, "#ffda9c", 220);
        }
      },
      0,
      2.77,
      1.335,
      3.57,
      0.62,
    );
    art.add(
      "menu" + foodName,
      (p) => {
        p.fillStyle = "#ffe098";
        p.fillRect(0, 0, 512, 256);
        p.fillStyle = color;
        p.fillRect(0, 0, 512, 82);
        lettering(p, foodName, 256, 44, 65, "white");
        lettering(p, a + "   /   " + b, 256, 169, 55, "#451f13");
      },
      0,
      0.496,
      0.937,
      2.74,
      0.568,
    );
    for (const d of [-1, 1]) {
      art.add(
        "vertical" + foodName,
        (p) => {
          p.fillStyle = "#fce4af";
          p.fillRect(0, 0, 512, 256);
          p.scale(3.9, 1);
          const dy = 216 / foodName.length;
          for (const [k, s] of [...foodName].entries())
            lettering(p, s, 256 / 3.9, 20 + (k + 0.5) * dy, dy * 0.84, color, 105);
        },
        d * 1.727,
        1.79,
        -0.553,
        0.64,
        1.24,
        (d * Math.PI) / 2,
      );
      c.box(1.475 * d, 1.78, -0.803, 0.301, 0.94, 0.07, "#fed381");
      for (let k = 0; k < 5; k++)
        c.box(1.475 * d, 2.1 - k * 0.135, -0.761, 0.213 - (k % 2) * 0.065, 0.031, 0.014, color);
      c.box(1.61 * d, 1.516, 0.4, 0.052, 1.049, 0.053, silver);
      c.box(0.915 * d, 2.041, 0.417, 1.407, 0.079, 0.084, "#fff1b2");
      c.box(1.5 * d, 0.498, 0.945, 0.05, 0.78, 0.021, "#d7ccb0");
    }
    for (let k = 0; k < 13; k++) {
      const px = (k - 6) * 0.295;
      c.box(px, 2.321, 1.299, 0.295, 0.18, 0.07, k % 2 ? "#ffdf9c" : color);
      if (k % 2 === 0) {
        c.add(post, px, 2.202, 1.245, 0.014, 0.17, 0.014, dark);
        bulb(px, 2.088, 1.245, 0.049, 0.069);
      }
    }
    c.box(0, 1.4, 0.968, 3.42, 0.025, 0.039, silver);
    for (const u of [-1.673, -0.823, 0.823, 1.673])
      c.box(u, 1.189, 0.96, 0.023, 0.43, 0.023, silver);
  }
  // Small street signs flank the one observed crossing near the bend.
  for (const f of crossings) {
    c.place(f.x, f.z, f.yaw);
    c.base = terrainHeight(f.x, f.z);
    c.add(post, 0, 1.5, 0, 0.034, 3.01, 0.034, steelColor);
    c.box(0, 2.61, 0, 0.79, 0.79, 0.05, "#385c78", Math.PI / 2);
    art.add(
      "cross",
      (p) => {
        p.fillStyle = "#2568aa";
        p.fillRect(0, 0, 512, 256);
        p.beginPath();
        p.moveTo(256, 17);
        p.lineTo(44, 232);
        p.lineTo(472, 232);
        p.fillStyle = "#fff";
        p.fill();
        p.fillStyle = "#153653";
        for (let k = 0; k < 5; k++) p.fillRect(122 + 54 * k, 199, 38, 11);
        p.beginPath();
        p.arc(268, 93, 13, 0, 2 * Math.PI);
        p.fill();
        p.beginPath();
        p.moveTo(257, 108);
        p.lineTo(233, 154);
        p.lineTo(191, 188);
        p.moveTo(233, 154);
        p.lineTo(295, 189);
        p.moveTo(206, 126);
        p.lineTo(252, 118);
        p.lineTo(290, 145);
        p.strokeStyle = "#153653";
        p.lineWidth = 16;
        p.stroke();
      },
      0.031,
      2.61,
      0,
      0.773,
      0.773,
      Math.PI / 2,
    );
  }
}
const steelColor = "#646760";
