import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from "three";
import { distantShapes } from "../detail-shapes";
import { artsBox } from "./finish";
import { base, north, west, type Site } from "./frame";
import { chairRows, footWidth, seatOffset } from "./chair-plan";
import { cushionPose } from "./chair-cushion";

export { aisleOffset, course, houseCentre, rakeEnd, rakeStart } from "./chair-plan";

// The raised seat, pressed veneer shell and pad all have rounded corners,
// a small bevel round the rim, a crowned face and a smooth centre seam.
// Reuse one indexed mould. Its opposite rings also appear in Blender.
function mould() {
  const vertices: number[] = [],
    faces: number[] = [];
  const segments = 3,
    size = 4 * segments;
  const bands = [
    [-0.5, 0.84],
    [-0.36, 1],
    [0.32, 1],
    [0.5, 0.87],
  ] as const;
  for (const [z, k] of bands) {
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 2;
      const cx = Math.sign(Math.cos(a)) * 0.365,
        cy = Math.sign(Math.sin(a)) * 0.388;
      for (let j = 0; j < segments; j++) {
        const t = ((i + j / (segments - 1)) * Math.PI) / 2;
        vertices.push(k * (cx + Math.cos(t) * 0.135), k * (cy + Math.sin(t) * 0.112), z);
      }
    }
  }
  for (let j = 0; j < bands.length - 1; j++)
    for (let i = 0; i < size; i++) {
      const a = j * size + i,
        b = j * size + ((i + 1) % size);
      faces.push(a, b, b + size, a, b + size, a + size);
    }
  const end = (bands.length - 1) * size;
  const centre = vertices.length / 3;
  vertices.push(0, 0, -0.626, 0, 0, 0.545);
  for (let i = 0; i < size; i++) {
    const b = (i + 1) % size;
    faces.push(centre, b, i, centre + 1, i + end, b + end);
  }
  const form = new BufferGeometry();
  form.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  form.setIndex(faces);
  form.computeVertexNormals();
  form.userData.finish = artsBox.userData.finish;
  return form;
}
const padded = mould();

const folding = padded.clone();
folding.userData = { ...padded.userData, artsFoldingCushion: true };
const distantFold = new BoxGeometry();
distantFold.userData.artsFoldingCushion = true;
// The closed and open poses share one render batch. Leave room for the
// cushion to swing forwards even at the edge of a culled block.
for (const shape of [folding, distantFold]) {
  shape.computeBoundingBox();
  shape.boundingBox?.expandByScalar(0.8);
}
distantShapes.set(folding, distantFold);

function stalls(s: Site, row: (typeof chairRows)[number]) {
  const { axes, pitch, seats } = row;
  const width = seats.length * pitch;
  const y = row.y - base;
  const pose = cushionPose(false);
  // Folded cushions leave floor visible below and between the supports.
  // Back faces have a separate lacquered shell and small brass ticket plate.
  s.at(axes);
  s.block(0, 0.04, width, 0.414, y, y + 1.064);
  for (let i = 0; i <= seats.length; i++) {
    const x = i * pitch - width / 2;
    s.box(x, 0.043, footWidth, 0.23, y + 0.001, y + 0.039, "#353033");
    s.c.box(x, y + 0.325, 0.041, 0.038, 0.599, 0.056, "#ada8a1", 0, 0, 0.071);
    s.c.box(x, y + 0.588, -0.007, 0.059, 0.072, 0.408, "#51291f", 0, 0, -0.036);
  }
  for (const chair of seats) {
    s.at(chair);
    s.c.add(padded, 0, y + 0.718, 0.123 - seatOffset, 0.489, 0.662, 0.126, "#762638", 0, 0, 0.107);
    s.c.add(padded, 0, y + 0.664, 0.206 - seatOffset, 0.496, 0.694, 0.072, "#582922", 0, 0, 0.107);
    s.c.add(folding, 0, y + pose.y, pose.z, 0.472, 0.49, 0.139, "#72222f", 0, 0, pose.pitch);
    s.c.box(0, y + 0.899, 0.277 - seatOffset, 0.07, 0.036, 0.007, "#a48764", 0, 0, 0.107);
    s.c.box(0, y + 0.896, 0.281 - seatOffset, 0.039, 0.007, 0.004, "#644b36", 0, 0, 0.107);
  }
}

export function auditoriumSeats(s: Site, _y: number) {
  for (const row of chairRows) {
    if (row.seats[0]?.hall === "main") stalls(s, row);
  }
  s.at(west);
}

export function smallHallSeats(s: Site) {
  const pose = cushionPose(false);
  for (const row of chairRows) {
    if (row.seats[0]?.hall !== "small") continue;
    const y = row.y - base;
    s.at(row.axes);
    s.block(0, 0.28, row.seats.length * row.pitch - 0.1, 0.13, y + 0.1, y + 0.982);
    for (const chair of row.seats) {
      s.at(chair);
      const back = 0.266 - seatOffset;
      s.c.add(padded, 0, y + 0.66, back, 0.7, 0.647, 0.162, "#aa343e", 0, 0, 0.092);
      s.c.add(padded, 0, y + 0.644, back + 0.066, 0.675, 0.601, 0.075, "#9a3039", 0, 0, 0.092);
      s.c.add(folding, 0, y + pose.y, pose.z, 0.676, 0.543, 0.115, "#992a34", 0, 0, pose.pitch);
      for (const x of [-0.318, 0.318]) {
        s.box(x, 0.193, 0.054, 0.297, y, y + 0.027, "#413534");
        s.c.box(x, y + 0.244, 0.23, 0.047, 0.475, 0.086, "#4d4441", 0, 0, 0.17);
      }
    }
    // The aisle armrests are at the two outer ends of each row.
    s.at(row.axes);
    for (let i = 0; i <= row.seats.length; i++) {
      const x = (i - row.seats.length / 2) * row.pitch;
      s.box(x, 0.145, 0.053, 0.115, y, y + 0.607, "#614039");
      s.c.box(x, y + 0.611, 0.056, 0.065, 0.066, 0.458, "#51291f", 0, 0, -0.052);
    }
  }
  s.at(north);
}
