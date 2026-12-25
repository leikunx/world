// South face of 031, from the public 56.5–57 s approach, not the separate
// inscription on A3. Pen contours are in local 100-unit squares, Y down.
// The face of each casting is followed by any open counters. The upper
// stroke of 厦 is kept separate, as it appears from the street.
import * as T from "three";
import { common, type Light } from "./light";
import { nameStone, rise } from "./survey";
import basin from "./gate-basin.json" with { type: "json" };

export const castName = "厦門大學 馬來西亞分校";

const strokes = [
  // 厦
  [
    ["31,9 50,7 72,3 78,4 81,9 77,13 46,16 31,15 28,13"],
    [
      "29,18 36,22 53,22 73,18 78,19 80,24 68,25 63,31 74,32 72,51 69,58 61,59 57,62 68,63 74,68 66,78 81,87 98,91 88,97 78,97 59,85 47,91 34,94 46,85 50,81 46,76 35,84 32,82 46,63 39,63 44,56 47,37 54,31 57,26 44,28 40,35 33,58 25,76 9,96 3,96 14,75 23,49 28,31",
      "53,37 53,41 65,39 64,36",
      "52,46 52,49 64,47 64,44",
      "51,54 51,57 63,55 63,52",
      "54,69 51,71 58,76 64,69 61,67",
    ],
  ],
  // 門
  [
    [
      "10,15 15,12 23,14 40,10 48,14 45,50 24,52 22,90 18,94 12,91 11,57",
      "23,20 24,30 35,28 36,18",
      "24,36 24,45 35,43 35,34",
    ],
    [
      "52,17 58,15 69,15 79,9 88,10 90,16 88,79 85,96 77,94 66,82 79,85 78,50 54,48 51,43",
      "61,21 62,30 76,28 77,17",
      "61,36 62,42 77,43 77,34",
    ],
  ],
  // 大
  [
    [
      "10,40 39,35 39,16 36,11 43,5 54,6 55,32 71,30 80,35 77,40 57,43 56,48 78,72 99,84 85,93 77,92 48,56 36,71 19,85 1,90 20,71 33,53 34,48 14,51 9,47",
    ],
  ],
  // 學
  [
    [
      "6,42 15,41 17,17 25,6 33,7 26,17 35,18 34,23 26,25 25,29 35,29 34,34 25,35 24,40 61,36 64,32 57,32 58,27 66,26 67,22 60,21 61,17 68,16 68,12 61,13 62,9 74,5 81,10 73,37 84,37 89,45 75,48 69,42 40,44 16,48 9,55 4,50",
    ],
    ["37,10 41,6 47,10 53,3 58,7 52,14 56,18 52,21 47,17 40,21 36,18 42,14"],
    ["39,25 44,23 48,26 53,22 57,26 53,30 55,34 50,35 47,32 40,37 38,34 43,29"],
    [
      "25,52 44,48 55,49 56,53 48,60 51,64 69,62 76,66 76,70 52,71 51,82 46,95 39,99 28,89 39,91 44,81 43,72 23,75 16,72 15,68 40,66 34,60 42,60 45,55 30,57",
    ],
  ],
  // 馬
  [
    [
      "17,11 24,16 70,9 76,14 73,16 49,19 49,28 69,26 74,30 49,33 49,42 71,40 75,44 49,47 49,56 73,53 80,49 85,54 80,74 70,97 57,83 68,87 76,58 21,64 16,60",
      "24,21 24,31 43,29 43,19",
      "24,36 24,45 43,43 43,34",
      "24,50 24,58 43,56 43,48",
    ],
    ["14,64 13,81 8,90 4,86"],
    ["26,66 30,66 37,80 34,85 31,83"],
    ["39,64 44,64 53,79 49,82"],
    ["52,63 58,63 67,75 64,79"],
  ],
  // 來
  [
    [
      "42,5 51,10 50,27 74,23 82,28 80,30 51,33 51,54 65,69 83,79 98,82 81,88 69,80 51,60 51,93 47,98 44,92 45,61 27,78 3,91 0,90 22,74 42,52 44,34 11,36 4,31 44,28",
    ],
    ["25,37 30,41 28,48 39,55 36,60 26,52 13,66 10,65 20,51"],
    ["67,33 73,37 65,46 78,51 81,57 65,50 56,58 54,56 63,43"],
  ],
  // 西
  [
    [
      "5,17 76,11 88,8 93,14 60,18 59,34 78,31 84,35 80,87 76,95 72,88 22,91 19,96 16,92 13,35 20,39 35,36 36,19 12,21",
      "42,19 42,36 53,35 53,18",
      "20,44 22,84 73,81 76,39 59,40 60,62 68,62 72,58 72,68 60,69 54,65 53,40 42,41 40,56 34,69 24,78 22,76 30,65 35,49 35,42",
    ],
  ],
  // 亞
  [
    [
      "8,15 72,10 80,7 87,13 58,16 57,35 79,33 84,37 80,59 84,64 59,64 58,84 85,82 92,87 12,93 4,89 36,86 37,65 20,67 15,69 13,35 21,39 36,37 35,18 15,20",
      "42,18 43,41 21,44 22,61 42,58 44,61 43,85 52,84 52,62 55,58 75,59 76,39 51,41 52,17",
    ],
  ],
  // 分
  [
    ["33,12 39,21 32,32 21,45 2,59 0,57 16,39 27,24"],
    ["45,7 50,5 62,22 77,39 98,50 92,54 78,54 64,37"],
    [
      "23,50 60,45 65,41 71,48 62,82 55,96 41,80 54,85 63,50 47,52 41,68 32,80 18,90 4,96 18,85 31,72 39,53 28,55",
    ],
  ],
  // 校
  [
    [
      "25,6 31,13 30,34 39,30 44,35 30,40 30,45 40,50 42,56 38,57 30,49 30,94 26,97 24,89 25,52 15,66 2,75 12,61 23,41 11,43 5,39 25,36",
    ],
    ["47,6 54,9 62,20 57,24 51,18"],
    ["41,32 78,26 84,31 45,37"],
    ["55,36 59,41 43,54 38,54"],
    ["65,36 79,41 85,49 83,52"],
    ["52,50 61,62 70,43 76,48 65,66 81,82 98,90 78,92 62,71 49,85 31,95 35,89 49,78 59,66 48,54"],
  ],
];

export function castCharacters(atlas?: CanvasRenderingContext2D) {
  const xyz: number[] = [];
  // Slightly wider pitch after 學, and a lighter cut on the last six.
  const centres = [-1.941, -1.5, -1.059, -0.618, -0.061, 0.375, 0.811, 1.247, 1.683, 2.119];
  function tri(a: T.Vector2, b: T.Vector2, c: T.Vector2, h: number, j = h, k = h) {
    // Three collinear corners on the right of 厦 otherwise round to a
    // backwards sliver when the triangle is packed into a float buffer.
    if (
      h === j &&
      j === k &&
      Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) < 1e-12
    )
      return;
    xyz.push(a.x, a.y, h, b.x, b.y, j, c.x, c.y, k);
  }
  for (const [i, glyph] of strokes.entries()) {
    const scale = i < 4 ? 0.00405 : 0.00368,
      back = -0.006,
      tip = i < 4 ? 0.051 : 0.037;
    for (const piece of glyph) {
      const rings = piece.map((data, hole) => {
        const loop = data.split(" ").map((pair) => {
          const [x, y] = pair.split(",").map(Number);
          return new T.Vector2(centres[i]! - 0.085 + (x! - 50) * scale, (50 - y!) * scale);
        });
        if (T.ShapeUtils.isClockWise(loop) !== hole > 0) loop.reverse();
        return loop;
      });
      if (atlas) {
        // Copy only our own outline into the slab mask for its reflection.
        atlas.beginPath();
        for (const ring of rings) {
          for (const [j, p] of ring.entries()) {
            const x = 512 + (p.x * 1024) / basin.width;
            const y = ((basin.height - 0.701 - p.y) * 256) / (basin.height - basin.water);
            if (j === 0) atlas.moveTo(x, y);
            else atlas.lineTo(x, y);
          }
          atlas.closePath();
        }
        atlas.fill("evenodd");
      }
      const base = rings.flat();
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(rings[0]!, rings.slice(1))) {
        tri(base[a!]!, base[b!]!, base[c!]!, tip);
      }
      for (const loop of rings)
        for (const [j, a] of loop.entries()) {
          const b = loop[(j + 1) % loop.length]!;
          tri(a, b, b, back, back, tip);
          tri(a, b, a, back, tip, tip);
        }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function gateLetters(light: Light, mask: CanvasRenderingContext2D) {
  const mesh = new T.Mesh(
    castCharacters(mask),
    new T.ShaderMaterial({
      uniforms: light.uniforms,
      vertexShader: `
      varying vec3 n,p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader:
        common +
        `
      varying vec3 n,p;
      void main(){
        if(uDepthOnly>.5){ gl_FragColor=vec4(1.); return; }
        vec3 metal=vec3(.979,.821,.541);
        vec3 r=reflect(normalize(p-cameraPosition),n);
        float face=.47+.53*max(0.,n.z);
        vec3 color=finishLight(metal,p,n,face,shadow(p,n),.7,.07);
        if(uLayer==0||uLayer==7){
          vec3 sky=skyColor(r);
          color+=metal*face*(1.-uNight)*(.027+.132*sky*smoothstep(-.2,.38,r.y));
          vec3 lamp=vec3(abs(p.x)-2.14,p.y+${rise}-.4,p.z-${nameStone.z + 1.35});
          vec3 warm=vec3(1.,.58,.26)*(.66*uNight/(.54+dot(lamp,lamp)));
          color=sqrt(color*color+warm*face*metal);
        }
        gl_FragColor=vec4(color,1.);
      }`,
    }),
  );
  mesh.position.set(0, 0.701 - rise, nameStone.z + basin.depth / 2);
  mesh.name = "031 " + castName;
  return mesh;
}
