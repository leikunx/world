// Y13-05, 528–542 s. The relief subjects and their order are illustrative.
// Never turn the small, incomplete inscriptions into invented biographies.
import { paint } from "./materials";
import { seeded } from "./site";

type Pen = CanvasRenderingContext2D;

function stipple(c: Pen, amplitude: number, seed: number) {
  const r = seeded(seed);
  const field = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const pixels = field.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const delta = (r() - 0.5) * amplitude;
    for (let j = i; j < i + 3; j++) pixels[j] = pixels[j]! + delta;
  }
  c.putImageData(field, 0, 0);
}

// Short chisel marks stand in for the rhythm and line lengths of the
// illegible small print. Only the large four-character title is transcribed.
function cuts(c: Pen, n: number, rand: () => number) {
  for (let i = 0; i < n; i++) {
    const x = i * 12;
    for (let k = 0; k < 4; k++) {
      const a = x + rand() * 4;
      if (rand() < 0.2) continue;
      c.fillRect(a, 2.35 * k + rand(), 2.5 + rand() * 4.5, 1.1 + rand());
    }
    c.fillRect(x + 2 + rand() * 6, rand() * 3, 1.1, 3 + rand() * 5);
  }
}

export function titleStone(low: boolean) {
  const size = low ? 384 : 704;
  return paint(size, size, (c, w, h) => {
    const r = seeded(542);
    c.scale(w / 600, h / 600);
    c.fillStyle = "#f5efeb";
    c.fillRect(0, 0, 600, 600);
    for (let i = -15; i < 600; i++) {
      const band = Math.sin(i / 11) + Math.sin(i / 21) * 0.63 + Math.sin(i / 3.7) * 0.27;
      c.strokeStyle = band + r() > 0.65 ? "#78797b2b" : "#b16b5223";
      c.lineWidth = 1 + r() * 2;
      c.beginPath();
      c.moveTo(i, 0);
      c.bezierCurveTo(i + 8, 210, i + 3 + band, 320, i + 21, 600);
      c.stroke();
    }
    c.strokeStyle = "#795b473f";
    c.lineWidth = 5;
    c.stroke(new Path2D("M46 497 Q298 503 576 553"));
    c.fillStyle = "#245638";
    c.shadowColor = "#fff8ed";
    c.shadowOffsetY = 1;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = 'bold 48px "Kaiti SC", STKaiti, KaiTi, STSong, serif';
    for (const [i, glyph] of [..."院士摇篮"].entries()) c.fillText(glyph, 478, 218 + 47 * i);
    // Short signature on the right, narrower columns to its left.
    c.fillStyle = "#31513aec";
    for (let i = 0; i < 10; i++) {
      c.save();
      c.translate(431 - i * 29, i === 0 ? 274 : i > 7 ? 265 : 199 - 8 * (i % 3));
      c.rotate(Math.PI / 2);
      c.scale(1.15, 1.34);
      cuts(c, i === 0 ? 9 : i > 7 ? 12 : 17 - (i % 4), r);
      c.restore();
    }
    stipple(c, 23, 528);
  });
}

function scenery(c: Pen, n: number) {
  const r = seeded(536 + 197 * n);
  const incise = (line: string, size: number) => {
    const path = new Path2D(line);
    c.strokeStyle = "#3c3832";
    c.lineWidth = size + 2;
    c.stroke(path);
    c.save();
    c.translate(-0.9, -1.8);
    c.lineWidth = size;
    c.strokeStyle = "#ffe8bd";
    c.stroke(path);
    c.restore();
  };
  c.lineCap = c.lineJoin = "round";
  const shine = c.createLinearGradient(0, 0, 260, 260);
  shine.addColorStop(0, "#a09990");
  shine.addColorStop(0.4, "#706c67");
  shine.addColorStop(1, "#504c46");
  c.fillStyle = shine;
  c.fillRect(0, 0, 300, 480);
  // Raised mountain contours extend around the sides of the shoulders.
  for (let j = 0; j < 5; j++) {
    let edge = "M0 " + (j * 79 + 23);
    for (let i = 0; i < 27; i++) {
      const x = i * 12;
      edge += "L" + x + " " + (j * 79 + 40 + 26 * Math.cos(n + x / 26) + 21 * r());
    }
    incise(edge, j % 2 ? 1 : 2.6);
  }
  if (n % 2) {
    c.translate(300, 0);
    c.scale(-1, 1);
  }
  // The lower 40 cm remain visible below the projecting coat.
  c.save();
  c.translate(7, 150);
  c.scale(0.94, 0.625);
  if (n % 3 === 0) {
    incise(
      "M30 329L236 329M52 322H220M60 319V280H207V320M85 321V280M182 321V280M111 321V297Q134 270 156 297V321",
      5,
    );
    incise("M28 276Q82 270 103 246L153 246Q174 263 240 276L218 281H45Z", 4);
    for (let k = 0; k < 8; k++)
      incise("M" + (42 - 3 * k) + " " + (338 + k * 7) + "h" + (158 + k * 6), 2);
  } else if (n % 3 === 1) {
    incise(
      "M68 257Q130 290 202 250L235 335Q155 372 89 341Z M68 257Q50 260 58 274L83 346L96 350M202 250L198 239L211 232L246 336L235 338",
      5,
    );
    for (let j = 0; j < 7; j++)
      incise("M" + (87 + 15 * j) + " " + (278 + 6 * Math.sin(j * 0.7)) + "l16 51", 2);
    incise("M43 367Q130 389 206 344Q277 291 269 346Q265 379 229 385", 4);
  } else {
    incise(
      "M29 350Q128 388 214 328M51 337L62 307L98 285L146 307L170 289L205 298L235 262M55 348L48 297M55 348L174 315",
      3,
    );
    for (const [x, y] of [
      [52, 340],
      [101, 284],
      [172, 290],
      [236, 262],
      [203, 298],
    ] as const)
      incise("M" + x + " " + y + "m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0", 3);
  }
  c.restore();
  incise("M294 398Q251 359 258 267Q268 161 297 126", 4);
  for (let j = 0; j < 9; j++) {
    c.save();
    c.translate(256 + 12 * Math.sin(j), 394 - j * 26);
    c.rotate((j % 2 ? -1 : 1) * (0.48 + r()));
    const petals = n % 3 === 1 && j % 3 === 0 ? 5 : 1;
    for (let k = 0; k < petals; k++) {
      c.rotate((2 * Math.PI) / petals);
      incise("M0 0Q-13 -12 0 -25Q12 -9 0 0M0 0V-16", 2.2);
    }
    c.restore();
  }
  // Individual plaques use the same atlas, below the cast's bottom edge.
  c.fillStyle = "#9b9b9b";
  c.fillRect(0, 404, 300, 76);
  c.fillStyle = "#ffe7b9";
  c.save();
  c.translate(125, 409);
  c.scale(1.42, 1.49);
  cuts(c, 3, r);
  c.restore();
  c.fillStyle = "#fff0db";
  for (let row = 0; row < 3; row++) {
    c.save();
    c.translate(row ? 19 : 37, 430 + row * 15);
    c.scale(0.84, 0.86);
    cuts(c, row === 0 ? 24 : row === 1 ? 26 : 19 - n, r);
    c.restore();
  }
}

export function panelAtlas(low: boolean) {
  const unit = low ? 140 : 260;
  return paint(unit * 6, unit * 1.6, (c, w, h) => {
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate(i * unit, 0);
      c.scale(w / 1800, h / 480);
      c.beginPath();
      c.rect(0, 0, 300, 480);
      c.clip();
      scenery(c, i);
      c.restore();
    }
    stipple(c, 54, 541);
  });
}
