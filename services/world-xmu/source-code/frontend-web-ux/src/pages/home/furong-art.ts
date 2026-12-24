import { tunnelFittings } from "./tunnel-fittings";
import * as T from "three";
import { murals, type Mural } from "./mural-catalog";
import { boreLength, boreStation, muralY, ribHeight, wallPoint } from "./mural-space";
import { muralCache, type Demand } from "./mural-loader";
import { noise } from "./noise";

export function muralSurface(art: Mural) {
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const bottom = muralY - art.height / 2;
  const top = bottom + art.height;
  const rows = [bottom];
  for (let i = 0; ribHeight(i) < top; i++) {
    if (ribHeight(i) > bottom) rows.push(ribHeight(i));
  }
  rows.push(top);
  for (const y of rows) {
    const n = positions.length / 3;
    for (const u of [0, 1]) {
      positions.push(...wallPoint(art, u, y));
      uvs.push(u, (y - bottom) / art.height);
    }
    if (n) indices.push(n - 2, n - 1, n + 1, n - 2, n + 1, n);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  return geometry;
}

function plane(art: Mural) {
  const material = new T.ShaderMaterial({
    uniforms: {
      pigment: { value: null as T.Texture | null },
      grain: { value: noise },
      band: { value: new T.Vector3(art.station, -art.side * art.width, boreLength / 186) },
    },
    vertexShader: `
      varying vec2 st;
      varying vec3 world;
      void main() {
        st = uv;
        world = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D pigment;
      uniform sampler2D grain;
      uniform vec3 band;
      varying vec2 st;
      varying vec3 world;
      void main() {
        float x = band.x + (st.x - .5) * band.y;
        float light = .5 - .5 * cos(6.2831853 * x / band.z);
        vec2 q = vec2(x,world.y+world.z);
        float sand = texture2D(grain, q * .53).r - .5;
        float patina = texture2D(grain, q * .018).r - .5;
        float wash = smoothstep(.0,.21,st.y+patina*.08);
        float wear = .019 + .018*sand + .014*patina;
        vec3 ink = texture2D(pigment,st).rgb;
        vec3 lime = vec3(.65,.628,.572)*(.80+.14*light+.13*sand+.085*patina);
        float exposed = smoothstep(.53,.86,min(ink.r,min(ink.g,ink.b)));
        vec3 paint = mix(ink,vec3(.60,.55,.47),wear);
        paint *= (.82 + .13*light + .12*sand + .08*patina) * (.69+.31*wash);
        // Plaster shows through unpainted regions. Vary the worn edge with
        // the same pigment noise, leaving even fine black calligraphy intact.
        vec2 edge = min(st,1.-st);
        float border = smoothstep(.0,.009,min(edge.x+patina*.003,edge.y+sand*.009));
        paint = mix(lime*(.72+.28*wash),paint,(1.-exposed*.89)*border);
        float d = distance(world,cameraPosition);
        vec3 farWall = vec3(.57,.55,.48) * (.76 + .135*light);
        paint = mix(paint,farWall,smoothstep(34.,58.,d));
        gl_FragColor=vec4(paint,1.);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const mesh = new T.Mesh(muralSurface(art), material);
  mesh.name = "芙蓉隧道 · " + art.title;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  return mesh;
}

export function muralGallery(scene: T.Scene, canvas: HTMLCanvasElement) {
  const panels = new Map<number, ReturnType<typeof plane>>();
  const group = new T.Group();
  group.name = "芙蓉隧道墙绘";
  group.add(tunnelFittings());
  scene.add(group);
  const frustum = new T.Frustum();
  const matrix = new T.Matrix4();
  let dirty = true;
  const cache = muralCache(
    (image) => {
      const map = new T.Texture(image);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      map.needsUpdate = true;
      return map;
    },
    (map) => map.dispose(),
    () => {
      dirty = true;
    },
  );
  let lastTarget = -1,
    stillSince = 0;
  function hide() {
    if (!group.visible) return;
    group.visible = false;
    cache.schedule([]);
    delete canvas.dataset.murals;
    delete canvas.dataset.muralNumber;
  }
  function draw(camera: T.PerspectiveCamera, photo: boolean, now: number) {
    const position = camera.position;
    const at = boreStation(position.x, position.z);
    group.visible = true;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const target = photo ? Number(canvas.dataset.selectedMural ?? 0) : 0;
    if (lastTarget !== target) {
      stillSince = now;
      lastTarget = target;
    }
    const focus: Demand[] = [];
    for (const panel of panels.values()) {
      if (panel.visible) panel.material.uniforms.pigment!.value = null;
      panel.visible = false;
    }
    let neighbour: Demand | undefined;
    let near = Infinity;
    for (const art of murals) {
      const number = art.number;
      const gap = Math.abs(art.station - at);
      if (gap > 57) continue;
      const selected = number === target;
      let panel = panels.get(number);
      if (!panel) {
        panel = plane(art);
        panels.set(number, panel);
        group.add(panel);
      }
      const point = panel.geometry.boundingBox!;
      const visible = selected || frustum.intersectsBox(point);
      const request = { number, full: selected || (!target && gap < 6.5) };
      if (visible) {
        const map = cache.get({ number, full: true }) ?? cache.get({ number, full: false });
        if (map) {
          panel.material.uniforms.pigment!.value = map;
          panel.visible = true;
        }
        if (selected) focus.unshift(request);
        else if (!map || request.full) focus.push(request);
      } else if (!photo && gap < near && gap < 13 && !cache.get(request)) {
        near = gap;
        neighbour = request;
      }
    }
    if (target) {
      const next = murals[target];
      if (next && Math.abs(at - next.station) < 20) neighbour = { number: next.number, full: true };
    }
    const state = cache.schedule(focus, now - stillSince > 450 ? neighbour : undefined);
    if (canvas.dataset.murals !== state) canvas.dataset.murals = state;
    if (target && state === "ready") {
      if (canvas.dataset.muralNumber !== String(target))
        canvas.dataset.muralNumber = String(target);
    } else delete canvas.dataset.muralNumber;
    const redraw = dirty;
    dirty = false;
    return redraw;
  }
  return { draw, hide };
}
