import { tunnelFittings } from "./tunnel-fittings";
import * as T from "three";
import { wallBands } from "./mural-bands";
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
      crop: { value: new T.Vector4(0, 0, 1, 1) },
      axis: { value: new T.Vector3(-198.4, -116.9, boreLength) },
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
      uniform vec4 crop;
      uniform vec3 axis;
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
        vec3 ink=texture2D(pigment,st*crop.zw+crop.xy).rgb;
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
        // Keep the distance cues in step with the plaster of the
        // surrounding vault, including the transition at each mouth.
        float along = dot(cameraPosition.xz-axis.xy,vec2(1003.8,-69.4))/axis.z;
        float exterior = smoothstep(-2.,5.,max(-along,along-axis.z));
        float end = min(x,axis.z-x);
        paint *= .98+.54*(1.-smoothstep(0.,8.,end));
        paint=mix(paint,vec3(.14,.155,.16),smoothstep(36.,180.,d)*.68);
        paint=mix(paint,vec3(.25,.25,.23),smoothstep(78.,114.,d));
        paint *= (1.-.88*exterior*smoothstep(-1.,6.,end))*(1.-.47*exterior);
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
    const detail: Demand[] = [];
    const distance = new Map<number, number>();
    for (const { art, strip, offset } of wallBands) {
      const number = art.number;
      const gap = Math.abs(art.station - at);
      if (gap > 116 + art.width * 0.5) continue;
      const selected = number === target;
      let panel = panels.get(number);
      if (!panel) {
        panel = plane(art);
        panels.set(number, panel);
        group.add(panel);
      }
      const close = { number, full: true };
      if (!selected && !frustum.intersectsBox(panel.geometry.boundingBox!)) {
        if (!photo && gap < near && gap < 10 && !cache.get(close)) {
          near = gap;
          neighbour = close;
        }
        continue;
      }
      // On a direct jump use the tiny standalone thumbnails for the
      // neighbouring gallery frames. Do not request the rest of that road.
      const thumb = { number, full: false };
      const single = target !== 0 && number <= murals.length;
      const high = selected || (!target && gap < 6.5);
      const large = cache.get(close);
      const small = large || (single ? cache.get(thumb) : undefined);
      const pixels = small || cache.get({ strip });
      if (pixels) {
        const uniforms = panel.material.uniforms;
        uniforms.pigment!.value = pixels;
        const crop = uniforms.crop!.value as T.Vector4;
        if (small) crop.set(0, 0, 1, 1);
        else crop.set(...offset);
        panel.visible = true;
      }
      if (selected) focus.unshift(close);
      else if (high) detail.push(close);
      else if (!large && single && !pixels) focus.push(thumb);
      else if (!large && !single)
        distance.set(strip, Math.min(gap, distance.get(strip) ?? Infinity));
    }
    // Required detail first, then visible pages in order of proximity.
    // Bound the number of decoded pages even on the full kilometre view.
    focus.push(...detail);
    for (const [strip] of Array.from(distance).sort((a, b) => a[1] - b[1])) focus.push({ strip });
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
