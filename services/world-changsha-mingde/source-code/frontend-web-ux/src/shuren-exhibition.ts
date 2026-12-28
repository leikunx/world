import * as T from "three";
import { type Builder, type Material, pi } from "./kit";
import { revisedGround } from "./edition";
import { paint, decal } from "./materials";
import { seeded } from "./site";
import { caseFront, ceiling, hallLevel as floor, hallX, relief } from "./shuren-plan";
import { shadeTabletWall } from "./shuren-light";
import { flatTablet } from "./shuren-tablet-plan";

export type Script = { lines: readonly string[] };
const oak = 0x763c2d,
  lip = 0x4d2821;
function wood(tablet: Script, wide: boolean, low: boolean) {
  const w = wide ? (low ? 1024 : 2048) : 256;
  const n = wide ? 47 : 5;
  const rnd = seeded(n * 813);
  return decal(
    paint(w, low ? 384 : 512, (p, w, h) => {
      // Carved half-round battens, with text on the ridge and dark grooves.
      const spacing = w / n;
      for (let i = 0; i < n; i++) {
        const x = i * spacing;
        const grad = p.createLinearGradient(x, 0, x + spacing, 0);
        grad.addColorStop(0, "#180d0b");
        grad.addColorStop(0.21, i % 3 ? "#221d1b" : "#292824");
        grad.addColorStop(0.36, "#5b4136");
        grad.addColorStop(0.428, "#5d4335");
        grad.addColorStop(0.66, "#241917");
        grad.addColorStop(1, "#210f0c");
        p.fillStyle = grad;
        p.fillRect(Math.floor(x), 0, Math.ceil(spacing) + 1, h);
        for (let j = 0; j < 28; j++) {
          p.fillStyle = rnd() > 0.5 ? "#c29a6f26" : "#0f03012f";
          p.fillRect(x + rnd() * spacing, 0, 1, h);
        }
      }
      p.textAlign = "center";
      p.textBaseline = "middle";
      // Excerpts only. No transcription of illegible or hidden passages.

      const columns = tablet.lines.length;
      const size = wide ? h * 0.072 : Math.min(h * 0.104, spacing * 0.84);
      const maxWidth = spacing * (wide ? 0.81 : 0.84);
      p.font = "600 " + size + "px STKaiti,'Kaiti SC',KaiTi,serif";
      for (let j = 0; j < columns; j++) {
        const line = Array.from(tablet.lines[j]!);
        const x = w - (Math.floor(((j + 0.5) * n) / columns) + 0.5) * spacing;
        // The paper shows a lower-left signature. Its exact position on
        // the ribbed wall beside the statue remains an estimate.
        const body = wide && j < columns - 3;
        const start = body ? 0.093 : wide && j === columns - 1 ? 0.55 : 0.137;
        const pitch = body ? 0.089 : 0.118;
        for (const [k, glyph] of line.entries()) {
          const y = h * (start + k * pitch);
          p.fillStyle = "#190905";
          p.fillText(glyph, x + 1, y + h * 0.003, maxWidth);
          p.fillStyle = "#af8958";
          p.fillText(glyph, x, y, maxWidth);
        }
      }
    }),
  );
}

// The photograph shows open folders and glazed cases. The headlines,
// dates and body copy cannot be read. Use illustrated layouts and the
// public-domain tablet headings already available in the reader.
function casePaper(tablets: readonly Script[], low: boolean) {
  const size = low ? 288 : 512;
  const tone = seeded(2018034);
  const surface = exhibit(
    decal(
      paint(4 * size, size, (p) => {
        p.scale(size / 512, size / 512);
        for (let j = 0; j < 8; j++) {
          p.save();
          p.translate((j % 4) * 512, Math.floor(j / 4) * 256);
          p.fillStyle = "#6e4931";
          p.fillRect(0, 0, 512, 256);
          p.fillStyle = "#839485";
          p.fillRect(7, 5, 498, 246);
          for (const i of [0, 1]) {
            const x = i * 247 + 11;
            p.save();
            p.translate(x + 123, 128);
            p.rotate((tone() - 0.5) * 0.023);
            p.translate(-123, -118);
            const page = p.createLinearGradient(0, 0, 240, 0);
            page.addColorStop(0, i ? "#a99681" : "#e9e1cc");
            page.addColorStop(0.09, "#efe8da");
            page.addColorStop(0.8, i ? "#fcf9e9" : "#f4eddd");
            page.addColorStop(1, i ? "#e3d9ca" : "#b5aa98");
            p.fillStyle = page;
            p.fillRect(0, 0, 244, 236);
            p.strokeStyle = "#b89d7c";
            p.strokeRect(10, 8, 224, 219);
            p.textAlign = "center";
            p.font = "bold 15px STKaiti,'Kaiti SC',serif";
            p.fillStyle = "#684432";
            const notes = tablets[j < 2 ? 0 : j < 6 ? 1 : 2]!.lines;
            p.fillText(notes[((j % 2) * 2 + i) % notes.length]!, 122, 29);
            p.fillRect(22, 36, 200, 1);
            const wide = (j * 2 + i) % 5 === 0;
            for (let col = 0; col < 2; col++) {
              const left = 20 + 104 * col;
              const photo = wide || (i + col * 2 + j * 3) % 3 === 0;
              const photoH = wide ? 79 : 66;
              if (photo && (!wide || !col)) {
                p.save();
                p.translate(left, 44);
                const width = wide ? 201 : 97;
                // Small architectural illustrations, drawn here rather than
                // reprinting a clipping, person, or private record.
                p.fillStyle = j === 7 ? "#93b1af" : "#aea597";
                p.fillRect(0, 0, width, photoH);
                p.fillStyle = "#78695a";
                p.fillRect(0, photoH - 11, width, 11);
                p.fillStyle = "#725749";
                p.fillRect(11, photoH - 45, width - 22, 36);
                p.fillStyle = "#e1cfb2";
                p.fillRect(6, photoH - 47, width - 12, 4);
                for (let n = 14; n < width - 14; n += 10)
                  for (let f = 0; f < 3; f++) {
                    p.fillStyle = "#503f37";
                    p.fillRect(n, photoH - 39 + f * 11, 6, 7);
                    p.fillStyle = "#b3a083";
                    p.fillRect(n, photoH - 31 + f * 11, 6, 1);
                  }
                for (const pos of [8, width * 0.28, width * 0.76, width - 7]) {
                  p.fillStyle = j === 7 ? "#456d4a" : "#625f50";
                  p.beginPath();
                  p.arc(pos, photoH - 22, 8 + tone() * 4, 0, 2 * pi);
                  p.fill();
                  p.fillRect(pos - 1, photoH - 22, 2, 16);
                }
                p.restore();
              }
              const lines = photo ? (wide ? 13 : 15) : 28;
              for (let n = 0; n < lines; n++) {
                p.fillStyle = n % 11 === 0 ? "#815241" : "#786d62";
                const start = left + (n % 7 === 0 ? 8 : 0);
                const y = 215 - (lines - n) * 5.76;
                for (let k = start; k < left + 94; k += 5)
                  if (tone() > 0.11) p.fillRect(k, y, 3.5, 2.8);
              }
            }
            p.restore();
          }
          p.restore();
        }
      }),
    ),
    0.54,
  );
  surface.customProgramCacheKey = () => "gallery-folios";
  surface.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      // Cases are emitted left to right, in one batch. Use the same
      // spread for both channels as the eye adapts to the exhibition.
      float col=float(gl_InstanceID);
      vMapUv=(vMapUv+vec2(mod(col,4.),1.-floor(col/4.)))/vec2(4.,2.);
      #ifdef USE_EMISSIVEMAP
        vEmissiveMapUv=vMapUv;
      #endif
    `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float wash=smoothstep(.65,.99,r.y);
      float glint=pow(max(0.,dot(r,normalize(vec3(-.62,.67,-.39)))),36.);
      outgoingLight+=vec3(.79,.91,1.)*(.054*wash+.214*glint)*sqrt(outgoingLight.g);
      #include <opaque_fragment>
    `,
    );
  };
  return surface;
}

function cabinet() {
  const texture = paint(512, 128, (p, w, h) => {
    const random = seeded(1027);
    p.fillStyle = "#934e33";
    p.fillRect(0, 0, w, h);
    for (let i = 0; i < 1550; i++) {
      const x = random() * w;
      p.strokeStyle = random() > 0.5 ? "#ffcc9326" : "#41170c27";
      p.lineWidth = random() * 1.6;
      p.beginPath();
      p.moveTo(x, 0);
      p.bezierCurveTo(x + 3 * Math.cos(i), 40, x + random() * 5 - 2, 80, x + Math.sin(i), h);
      p.stroke();
    }
    const shade = p.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "#220906af");
    shade.addColorStop(0.16, "#260f0304");
    shade.addColorStop(0.87, "#20070006");
    shade.addColorStop(1, "#22090667");
    p.fillStyle = shade;
    p.fillRect(0, 0, w, h);
  });
  return exhibit(decal(texture), 0.61);
}

// The bright courtyard dominates exposure from the steps. Once under
// cover, let the writing and paper come up gently to indoor exposure.
function exhibit(surface: T.MeshBasicMaterial | T.MeshLambertMaterial, gain: number) {
  if (surface instanceof T.MeshLambertMaterial) {
    surface.emissiveMap = surface.map;
    surface.emissive.setHex(0xfff3e6);
    surface.onBeforeRender = (_r, scene, camera) => {
      const { x, y, z } = camera.position;
      const distance = Math.hypot(x - hallX, y - floor - 1.7, z - 10);
      const inside = 1 - T.MathUtils.smoothstep(distance, 4.1, 15.2);
      surface.emissiveIntensity = gain * (scene.userData.dusk ? 0.25 : 1) * inside;
    };
  }
  return surface;
}

function exhibitionWall(b: Builder, lining: T.MeshLambertMaterial) {
  const { x, z, width } = relief;
  b.box(0xffffff, x, floor, z + 0.08, width + 0.254, ceiling - floor, 0.2, 0, lining);
  b.box(0x797872, x, floor, z - 0.031, width + 0.254, 0.192, 0.05);
  b.box(0xafa69d, x, floor + 0.182, z - 0.047, width + 0.254, 0.043, 0.052);
}

function flatWood(tablet: Script, low: boolean) {
  // 箴21, 9f840044f7c6. Fine joints and short grain on flat, muted red-brown boards.
  // The published excerpts retain their column order; letterforms are approximations.
  const colors = ["#774744", "#80504b", "#794943", "#83524d", "#764546"];
  const ink = ["#7e9e86", "#86a48d", "#76977f"];
  const planks = 24;
  const random = seeded(2021034);
  return decal(
    paint(low ? 1024 : 1536, low ? 340 : 512, (p, w, h) => {
      const spacing = w / planks;
      for (let i = 0; i < planks; i++) {
        const x = i * spacing;
        p.fillStyle = colors[Math.floor(random() * colors.length)]!;
        p.fillRect(x, 0, spacing + 1, h);
        for (let j = 0; j < 24; j++) {
          const length = h * (0.18 + random() * 0.55);
          const start = random() * (h - length);
          const grainX = x + 2 + random() * (spacing - 4);
          const sway = (random() - 0.5) * w * 0.0018;
          const width = 0.55 + random() * 0.45;
          p.fillStyle = j % 3 ? "#32171415" : "#cfaca71a";
          p.globalAlpha = 0.6;
          p.fillRect(grainX, start, width, length * 0.23);
          p.globalAlpha = 1;
          p.fillRect(grainX + sway * 0.4, start + length * 0.23, width, length * 0.5);
          p.globalAlpha = 0.54;
          p.fillRect(grainX + sway, start + length * 0.73, width * 0.7, length * 0.27);
        }
        p.globalAlpha = 1;
        p.fillStyle = "#47231e";
        p.fillRect(x, 0, w * 0.00065, h);
        p.fillStyle = "#b68a8350";
        p.fillRect(x + w * 0.00065, 0, w * 0.00068, h);
      }
      p.fillStyle = "#43251f70";
      p.fillRect(0, 0, w, h * 0.006);
      p.fillRect(0, h * 0.994, w, h * 0.006);
      p.textAlign = "center";
      p.textBaseline = "middle";
      // Visible coverage in 箴21, from right to left. The lower right is
      // partly hidden in the photo, so the limits only bound the faint wear.
      const visibleInk = [
        0.37, 0.37, 0.37, 0.39, 0.39, 0.39, 0.4, 0.4, 0.47, 0.47, 0.48, 0.49, 0.59, 0.63, 0.64,
        0.69, 0.69, 0.69, 0.69, 0.77, 0.83, 0.83, 0.83, 0.9, 0.91, 0.91, 0.91, 0.89,
      ];
      const columns = tablet.lines.length;
      const bands = Math.max(visibleInk.length, columns);
      const columnX = (i: number) => w * (0.959 - (0.9 * i) / (bands - 1));
      const excerptBands = tablet.lines.map((_, i) =>
        Math.round((i * (bands - 1)) / Math.max(1, columns - 1)),
      );
      // The date and signature occupy the same column. Leave the other
      // column as worn traces without guessing extra characters.
      const sharedColumn =
        revisedGround && tablet.lines.at(-2) === "三月十五日" && tablet.lines.at(-1) === "蔡元培";
      const excerptSet = new Set(excerptBands);
      if (sharedColumn) excerptSet.delete(excerptBands[columns - 2]!);
      const wear = seeded(34021);
      p.fillStyle = "#83a68d68";
      for (const [i, end] of visibleInk.entries()) {
        if (excerptSet.has(i)) continue;
        const x = columnX(i);
        for (let y = 0.064 + wear() * 0.019; y < end - 0.012; ) {
          // Keep the wear near the wood tone so the existing excerpts lead.
          const length = Math.min(0.03 + wear() * 0.045, end - y);
          const width = w * (0.0024 + wear() * 0.006);
          const offset = (wear() - 0.5) * w * 0.01;
          const drift = (wear() - 0.5) * w * 0.019;
          const bend = (wear() - 0.5) * w * 0.013;
          const strength = 0.23 + wear() * 0.23;
          const wornSpot = 0.25 + wear() * 0.55;
          const strips = Math.ceil(length / 0.0035);
          const step = (length * h) / strips;
          for (let j = 0; j < strips; j++) {
            const t = (j + 0.5) / strips;
            const pressure = (0.1 + 0.9 * Math.sin(pi * t)) * (0.72 + wear() * 0.28);
            const center = x + offset + drift * (t - 0.5) + bend * (4 * t * (1 - t) - 0.5);
            const span = Math.max(0.65, width * pressure);
            const faded = Math.abs(t - wornSpot) < 0.055;
            p.globalAlpha = strength * (0.72 + wear() * 0.28) * (faded ? 0.24 : 1);
            p.fillRect(center - span / 2, y * h + j * step, span, step);
          }
          y += length + 0.007 + wear() * 0.035;
        }
      }
      p.globalAlpha = 1;
      const signatureIndex = columns - 1;
      const signatureStart = 0.57;
      const closingPitch = 0.092;
      for (const [i, line] of tablet.lines.entries()) {
        const signature = i === signatureIndex;
        const date = sharedColumn && i === signatureIndex - 1;
        const body = i < columns - 3;
        const x = columnX(excerptBands[date ? signatureIndex : i]!);
        const glyphs = Array.from(line);
        const start = signature ? signatureStart : body ? 0.09 : 0.42;
        const top = date ? signatureStart - glyphs.length * closingPitch : start;
        const pitch = body ? Math.min(0.125, 0.65 / Math.max(1, glyphs.length - 1)) : closingPitch;
        const glyphWidth = w * (body ? 0.03 : 0.025);
        p.font = "600 " + h * (body ? 0.082 : 0.069) + "px STKaiti,'Kaiti SC',KaiTi,STSong,serif";
        for (const [j, glyph] of glyphs.entries()) {
          const y = h * (top + j * pitch);
          p.fillStyle = "#352923";
          p.fillText(glyph, x + w * 0.0007, y + h * 0.002, glyphWidth);
          p.fillStyle = ink[(i + j) % ink.length]!;
          p.fillText(glyph, x, y, glyphWidth);
        }
        if (signature) {
          const size = h * 0.049;
          // The source resolves the red seal's location, while its marks are indistinct.
          const y = h * (top + glyphs.length * pitch);
          p.fillStyle = "#963e3b";
          p.fillRect(x - size / 2, y, size, size);
        }
      }
    }),
  );
}

export function flatCarving(b: Builder, tablet: Script) {
  const { x, base, width, height, face } = flatTablet;
  const lining = new T.MeshLambertMaterial({ color: 0xddd8ce });
  lining.name = "decal";
  exhibit(lining, 0.52);
  lining.emissive.multiply(lining.color);
  shadeTabletWall(lining);
  exhibitionWall(b, lining);
  b.box(0x979695, relief.x, 5.76, relief.z - 0.058, relief.width + 0.31, 0.17, 0.34);
  const hasCanvas = typeof document !== "undefined";
  const finish: Material = hasCanvas ? exhibit(flatWood(tablet, b.low), 0.68) : "plain";
  const depth = 0.032;
  b.box(
    hasCanvas ? 0xffffff : 0x75413b,
    x,
    base,
    face + depth / 2,
    width,
    height,
    depth,
    pi,
    finish,
  );
}

export function exhibition(b: Builder, tablets: readonly Script[]) {
  const { x, z, width } = relief;
  const labels = typeof document !== "undefined";
  const lining = new T.MeshLambertMaterial({ color: 0xa0a5a8 });
  lining.name = "decal";
  exhibit(lining, 1.2);
  lining.emissive.multiply(lining.color);
  const body: Material = labels ? cabinet() : "lacquer";
  exhibitionWall(b, lining);
  for (let i = 1; i <= 5; i++)
    b.box(0x938f88, x, floor + i * 0.782, z - 0.022, width + 0.254, 0.008, 0.009);
  for (let i = -4; i <= 4; i++)
    b.box(0x938f88, x + 1.46 * i, floor, z - 0.022, 0.009, ceiling - floor, 0.009);
  b.box(0x979695, x, 5.76, z - 0.058, width + 0.31, 0.17, 0.34);
  for (let i = -3; i <= 3; i++) {
    b.add("column", 0x493c36, x + i * 1.84, ceiling - 0.027, z - 2.56, 0.122, 0.028, 0.122);
    b.add(
      "column",
      0xd8c4a9,
      x + i * 1.84,
      ceiling - 0.029,
      z - 2.56,
      0.082,
      0.016,
      0.082,
      0,
      "lantern",
    );
  }
  for (const [i, tablet] of tablets.entries()) {
    const wide = i === 1,
      px = x + 0.117 + (1 - i) * 5.195;
    const w = wide ? 8.646 : 0.86,
      h = 1.943;
    b.box(0x2e211d, px, 3.575, z - 0.091, w + 0.058, h + 0.055, 0.141);
    const ink: Material = labels ? exhibit(wood(tablet, wide, b.low), 1.46) : "plain";
    b.box(labels ? 0xabaac2 : 0x43261f, px, 3.6, z - 0.164, w, h, 0.028, pi, ink);
    const n = wide ? 47 : 5;
    for (let j = 0; j <= n; j++) {
      const rib = px + (j / n - 0.5) * w;
      b.add("column", 0x1b1512, rib, 3.586, z - 0.17, 0.038, h + 0.03, 0.038, 0, "lacquer");
    }
  }
  const page: Material = labels ? casePaper(tablets, b.low) : "plain";
  // The display surface leans back into the cabinet. The slabs and glass
  // rotate around their midpoints. The feet share the collision outline.
  // Four paired cabinets inferred from the spacing in the 2018 view.
  // The closer, later photo shows three paired cabinets beside the statue.
  // Use the newer view for the finish, not for the period's cabinet count.
  const slope = 0.465;
  for (let i = 0; i < 4; i++) {
    const px = x + ((1.5 - i) * width) / 4;
    b.box(lip, px, floor, 14.79, 2.64, 0.118, 0.51);
    b.box(0x77462c, px, floor + 0.115, 14.79, 2.5, 0.047, 0.49);
    b.box(labels ? 0xc2b9bb : oak, px, floor + 0.157, 14.83, 2.12, 0.922, 0.37, pi, body);
    b.box(0x7d402d, px, floor + 0.186, 14.634, 2.127, 0.018, 0.04);
    b.box(0x231d1a, px, floor + 0.023, 14.533, 2.64, 0.069, 0.037);
    for (const side of [-1, 1]) {
      b.box(0x8d4c32, px + side * 1.045, floor + 0.16, 14.62, 0.074, 0.91, 0.072);
      b.box(0x613c2b, px + side * 0.982, floor + 0.16, 14.637, 0.014, 0.91, 0.024);
    }
    b.box(0x381f1d, px, floor + 1.038, 14.744, width / 4 - 0.018, 0.128, 0.483);
    for (const sign of [1, -1]) {
      const u = px + (sign * width) / 16;
      b.add(
        "block",
        0x482726,
        u,
        2.436,
        14.793,
        width / 8 - 0.023,
        1.055,
        0.079,
        pi,
        "lacquer",
        -slope,
      );
      b.add(
        "block",
        labels ? 0x8a9195 : 0xcbbdaa,
        u,
        2.504,
        14.744,
        width / 8 - 0.21,
        0.945,
        0.016,
        pi,
        page,
        -slope,
      );
      b.box(0x643829, u, 2.519, caseFront + 0.022, width / 8 - 0.027, 0.025, 0.044);
      b.box(0x85573e, u, 2.544, caseFront + 0.019, width / 8 - 0.058, 0.015, 0.029);
    }
  }
}
