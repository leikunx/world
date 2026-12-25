import { test } from "bun:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { poolFit, anchors } from "./pool-camera.mjs";
import { natatorium } from "../../frontend-web-ux/natatorium";
import { Mesh, MeshBasicMaterial, DoubleSide, Raycaster } from "three";

test("the pool gable leaves the photo's high window band exposed", () => {
  const { pitch, yaw, fov } = poolFit(2.24995);
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 4000);
  camera.position.set(0, 2.24995, 110);
  camera.lookAt(Math.sin(yaw), 2.24995 + Math.tan(pitch), 110 - Math.cos(yaw));
  camera.updateMatrixWorld();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const shell = [];
  natatorium(0, 0, (g, color) => {
    const mesh = new Mesh(g, material);
    mesh.name = color;
    shell.push(mesh);
  });
  const ray = new Raycaster();
  for (const x of [150, 220, 310]) {
    for (const y of [100, 104]) {
      ray.setFromCamera({ x: x / 240 - 1, y: 1 - y / 135 }, camera);
      assert.equal(ray.intersectObjects(shell, false)[0]?.object.name, "273d47");
    }
  }
});

test("central fascia calibration tracks the generated lip and fixed photo readings", () => {
  let checked = 0;
  const fit = poolFit(2.24995);
  natatorium(0, 0, (geometry, color) => {
    if (color !== "d4d6d5") return;
    for (const [index, vertex, pixel] of [[5, 416, 67], [6, 411, 80]]) {
      const p = new Vector3().fromBufferAttribute(geometry.attributes.position, vertex);
      assert.ok(p.distanceTo(new Vector3(...anchors[index].slice(1, 4))) < 0.00001);
      assert.deepEqual(anchors[index].slice(4), [234, pixel]);
      assert.ok(fit.residuals[index].error < 1);
      checked++;
    }
  });
  assert.equal(checked, 2);
});

test("pool eave follows the XQFG-6 sky boundary between the fitted endpoints", () => {
  const { pitch, yaw, fov } = poolFit(2.24995);
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 4000);
  camera.position.set(0, 2.24995, 110);
  camera.lookAt(Math.sin(yaw), 2.24995 + Math.tan(pitch), 110 - Math.cos(yaw));
  camera.updateMatrixWorld();
  const rim = [];
  natatorium(0, 0, (g, color) => {
    if (color !== "d4d6d5") return;
    for (let i = 6; i < g.attributes.position.count; i += 10) {
      const p = new Vector3().fromBufferAttribute(g.attributes.position, i).project(camera);
      rim.push([(1 + p.x) * 240, (1 - p.y) * 135]);
    }
  });
  // Strongest sky-to-metal blue drop over five columns of the 1920 px original.
  for (const [x, y] of [[80,68.25],[120,67.25],[160,67],[200,67],
      [280,67.75],[320,68.5],[360,69.75],[400,71.5]]) {
    const i = rim.findIndex(([u]) => u >= x);
    assert.ok(i > 0);
    const [a, b] = rim[i - 1], [c, d] = rim[i];
    const error = b + (x-a) * (d-b) / (c-a) - y;
    assert.ok(Math.abs(error) < 1, "column " + x + " error " + error);
  }
});

test("pool photo residuals agree with the live Three.js camera transform", () => {
  for (const [eye, distance] of [
    [2.24995, 110],
    [1.75, 114],
    [2.5, 107],
  ]) {
    const { pitch, yaw, fov, residuals } = poolFit(eye, distance);
    const c = new PerspectiveCamera(fov, 16 / 9, 0.1, 4000);
    c.position.set(0, eye, distance);
    c.lookAt(Math.sin(yaw), eye + Math.tan(pitch), distance - Math.cos(yaw));
    c.updateMatrixWorld();
    for (const [i, [label, x, y, z, u, v]] of anchors.entries()) {
      const point = new Vector3(x, y, z).project(c);
      assert.ok(Math.abs(point.z) < 1);
      assert.equal(residuals[i].label, label);
      assert.ok(Math.abs((point.x + 1) * 240 - u - residuals[i].dx) < 1e-7);
      assert.ok(Math.abs((1 - point.y) * 135 - v - residuals[i].dy) < 1e-7);
    }
  }
});

test("pool diagnostic tile projections reassemble at full resolution", () => {
  const c = new PerspectiveCamera(58.414, 16 / 9, 0.1, 500);
  c.position.set(0, 2.25, 110);
  c.lookAt(1, 9, 70);
  c.updateMatrixWorld();
  const tile = c.clone();
  for (let y = 0; y < 1080; y += 270)
    for (let x = 0; x < 1920; x += 480) {
      tile.setViewOffset(1920, 1080, x, y, 480, 270);
      for (const [u, v] of [
        [0, 0],
        [240, 135],
        [480, 270],
      ]) {
        const p = new Vector3(u / 240 - 1, 1 - v / 135, 0.8).unproject(tile).project(c);
        assert.ok(Math.abs((1 + p.x) * 960 - x - u) < 1e-7);
        assert.ok(Math.abs((1 - p.y) * 540 - y - v) < 1e-7);
      }
    }
});

test("four opening corners constrain both axes without using held-out landmarks", () => {
  const fit = poolFit(2.24995);
  const opening = fit.residuals.slice(0, 4);
  assert.ok(opening.every((r) => r.error < 3));
  assert.ok(Math.abs(opening.reduce((sum, r) => sum + r.dx, 0)) < 0.01);
  assert.equal(
    fit.cost,
    opening.reduce((sum, r) => sum + r.error ** 2, 0),
  );
});

// XQFG-6 at 960 x 540. These are facade observations, excluded from
// fitting the four opening corners. Check the first visible shell face.
test("pool glass slots and square west windows appear at the photo station", () => {
  const {pitch,yaw,fov}=poolFit(2.24995);
  const camera=new PerspectiveCamera(fov,16/9,.1,4000);
  camera.position.set(0,2.24995,110);
  camera.lookAt(Math.sin(yaw),2.24995+Math.tan(pitch),110-Math.cos(yaw));
  camera.updateMatrixWorld();
  const shell=[];
  const material=new MeshBasicMaterial();
  natatorium(0,0,(g,c)=>{
    const mesh=new Mesh(g,material);
    mesh.name=c;
    shell.push(mesh);
  });
  const ray=new Raycaster();
  for(const [x,y,face] of [[710,248,"334956"],[835,248,"334956"],
    [243,288,"87a5b8"],[269,288,"87a5b8"],[630,248,"ad5746"],[754,248,"ad5746"]]){
    ray.setFromCamera({x:x/480-1,y:1-y/270},camera);
    assert.equal(ray.intersectObjects(shell,false)[0]?.object.name,face,JSON.stringify({x,y}));
  }
});
