// Data only. The coordinates describe an observation, never a walking result.
import { Matrix4, Euler, MathUtils } from "three";

export function savedView(c) {
  const [x, z] = c.站位XZ米;
  return {
    v: 1,
    x,
    z,
    yaw: MathUtils.degToRad(c.朝向度),
    pitch: MathUtils.degToRad(c.俯仰度),
    altitude: c.飞行高度米,
    rise: c.楼层偏移米,
    flying: c.飞行高度米 > 0,
    dusk: false,
    visited: [],
  };
}

// Executed once in each dedicated Playwright context, before the app starts.
// Observe the matrices sent to GL, including camera adjustments by the game.
// Leave the submitted numbers, step clock, assets and render state untouched.
export function observeMatrices() {
  const gl = WebGL2RenderingContext.prototype;
  const { getUniformLocation, uniformMatrix4fv } = gl,
    names = new WeakMap();
  gl.getUniformLocation = function (program, name) {
    const id = getUniformLocation.call(this, program, name);
    if (id && (name === "viewMatrix" || name === "projectionMatrix") && this.canvas?.id === "world")
      names.set(id, name);
    return id;
  };
  const log = { offscreen: 0 };
  const { bindFramebuffer } = gl,
    targets = new WeakMap();
  gl.bindFramebuffer = function (target, framebuffer) {
    const result = bindFramebuffer.call(this, target, framebuffer);
    if (target === this.FRAMEBUFFER || target === this.DRAW_FRAMEBUFFER)
      targets.set(this, framebuffer);
    return result;
  };
  globalThis.mingdeReview = log;
  gl.uniformMatrix4fv = function (location, transpose, values, ...args) {
    const res = uniformMatrix4fv.call(this, location, transpose, values, ...args);
    const name = names.get(location);
    if (name && !transpose) {
      // Lake reflections use a second, inverted perspective camera with
      // an oblique clipping plane. It never draws into the visible buffer.
      if (targets.get(this)) {
        log.offscreen++;
        return res;
      }
      const offset = args[0] || 0;
      const value = values.slice(offset, offset + 16);
      if (value.length === 16) {
        if (name === "projectionMatrix") {
          // Ignore the directional light's orthographic shadow pass.
          log.perspective = value[11] === -1 && value[15] === 0;
          if (log.perspective) log.projection = Array.from(value);
        } else if (log.perspective) log.view = Array.from(value);
      }
    }
    return res;
  };
}

export function checkCamera(c, sample, policy) {
  const { data, view, projection: p, width, height } = sample,
    expected = savedView(c);
  const failures = [];
  if (!view || !p || !data) return { failures: ["未取得 WebGL 透视矩阵或画布状态"] };
  const world = new Matrix4().fromArray(view).invert();
  const { elements: q } = world;
  const rotation = new Euler().setFromRotationMatrix(world, "YXZ");
  const angle = (a, b) =>
    Math.abs(MathUtils.radToDeg(Math.atan2(Math.sin(a - b), Math.cos(a - b))));
  const [x, z, alt] = data.position.split(",").map(Number);
  const t = policy.复核误差,
    normal = policy.眼高米;
  const eyeY =
    normal + (expected.flying ? 0.12 + expected.altitude : Number(data.surface) + expected.rise);
  const fov = 2 * MathUtils.radToDeg(Math.atan(1 / p[5]));
  const near = p[14] / (p[10] - 1),
    far = p[14] / (p[10] + 1);
  if (data.mode !== (expected.flying ? "flight" : "walk") || data.time !== "day")
    failures.push("状态");
  if (Math.abs(p[8]) + Math.abs(p[9]) > 1e-5 || Math.abs(p[5] / p[0] - width / height) > 1e-5)
    failures.push("成像平面");
  if (Math.abs(world.determinant() - 1) > 0.0001) failures.push("相机基向量");
  const test = (item, error, max) => {
    if (!Number.isFinite(error) || error > max) failures.push(item);
  };
  test("玩家位置", Math.hypot(x - expected.x, z - expected.z, alt - expected.altitude), t.站位米);
  test("所在楼层", Math.abs(Number(data.rise) - expected.rise), t.标高度米);
  test("相机位置", Math.hypot(q[12] - expected.x, q[14] - expected.z), t.站位米);
  test("眼高", Math.abs(q[13] - eyeY), t.标高度米);
  test("方向", angle(rotation.y, -expected.yaw), t.角度度);
  test("仰角", angle(rotation.x, expected.pitch), t.角度度);
  test("横滚", angle(rotation.z, 0), t.角度度);
  test("视场", Math.abs(fov - policy.垂直视野度), t.视场度);
  test("近裁面", Math.abs(near - policy.裁面米[0]), t.近裁面米);
  test("远裁面", Math.abs(far - policy.裁面米[1]), t.远裁面米);
  return {
    failures,
    matrixWorld: q,
    angles: [-MathUtils.radToDeg(rotation.y), MathUtils.radToDeg(rotation.x)],
    eyeY,
    fov,
    near,
    far,
  };
}
