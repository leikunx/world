// Isolated geometry review only. This render does not enter grid scoring.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fitPoolFacade, natatorium, isPoolGlass, poolGlassMaterial, poolGlazing } from "../../frontend-web-ux/natatorium";
import { poolBrickMap, poolBrickUV } from "../../frontend-web-ux/pool-brick";
export async function review(
  source: string,
  pose: { eye: number; fov: number; pitch: number; yaw: number },
) {
  const scene = new T.Scene();
  const brick = new T.MeshStandardMaterial({ map: poolBrickMap(), roughness: 0.92 });
  const glazing = poolGlassMaterial();
  natatorium(0, 0, (g, c) => {
    if(isPoolGlass(c)){
      scene.add(new T.Mesh(poolGlazing(g,c),glazing));
      return;
    }
    const masonry = c === "ad5746" || c === "8e4137";
    scene.add(
      new T.Mesh(
        masonry ? poolBrickUV(g) : g,
        masonry ? brick : new T.MeshStandardMaterial({ color: "#" + c }),
      ),
    );
  });
  const { scene: part } = await new GLTFLoader().parseAsync(
    Uint8Array.from(atob(source), (ch) => ch.charCodeAt(0)).buffer,
    "",
  );
  fitPoolFacade(part);
  scene.add(part, new T.HemisphereLight(0xe9f3ff, 0xe2d7c7, 1.7));
  const sun = new T.DirectionalLight(0xfff5e0, 2);
  sun.position.set(-12, 18, 9);
  scene.add(sun);
  const camera = new T.PerspectiveCamera(pose.fov, 16 / 9, 0.1, 500);
  camera.position.set(0, pose.eye, 110);
  camera.lookAt(Math.sin(pose.yaw), pose.eye + Math.tan(pose.pitch), 110 - Math.cos(pose.yaw));
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setSize(480, 270);
  renderer.setClearColor(0xc2dcf4);
  const png = [];
  for (let y = 0; y < 1080; y += 270)
    for (let x = 0; x < 1920; x += 480) {
      camera.setViewOffset(1920, 1080, x, y, 480, 270);
      renderer.render(scene, camera);
      png.push({ left: x, top: y, url: renderer.domElement.toDataURL() });
    }
  renderer.dispose();
  return png;
}
