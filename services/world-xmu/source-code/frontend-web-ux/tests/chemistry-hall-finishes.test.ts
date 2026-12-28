import { expect, test } from "bun:test";
import {
  Color,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Scene,
  ShaderLib,
  Vector3,
  type WebGLRenderer,
} from "three";
import { Campus } from "../src/pages/home/campus";
import { buildChemistryHall } from "../src/pages/home/chemistry-hall";
import { hallGlazing, hallPlaster } from "../src/pages/home/chemistry-hall-finishes";
import { hallFrame, hallLocal } from "../src/pages/home/chemistry-plan";
import { Game } from "../src/pages/home/game";

function facade(high = false, survey = false) {
  const scene = new Scene();
  scene.userData.localSurvey = survey;
  const campus = new Campus(scene, new Game(), high);
  const signs: Parameters<Campus["sign"]>[] = [];
  campus.sign = (...args) => {
    signs.push(args);
  };
  campus.place(hallFrame.x, hallFrame.z, hallFrame.yaw);
  buildChemistryHall(campus, hallFrame);
  return { campus, scene, signs };
}

for (const high of [false, true]) {
  test(`entrance glass stays within the existing facade frames, high=${high}`, () => {
    const { campus, scene } = facade(high);
    const panes = campus.bins.get(hallGlazing)!;
    const stock = campus.bins.get(campus.block)!;
    expect(panes).toHaveLength(34);

    for (const { matrix, color } of panes) {
      const { x, y, z } = new Vector3().setFromMatrixPosition(matrix);
      const { u, v } = hallLocal(x, z);
      const scale = new Vector3().setFromMatrixScale(matrix);
      const backing = stock.find((item) => {
        if (!item.color.equals(color)) return false;
        const center = new Vector3().setFromMatrixPosition(item.matrix);
        return (
          Math.abs(center.y - y) < 1e-8 && Math.abs(hallLocal(center.x, center.z).u - u) < 1e-8
        );
      });
      expect(backing).toBeDefined();
      const center = new Vector3().setFromMatrixPosition(backing!.matrix);
      const backingScale = new Vector3().setFromMatrixScale(backing!.matrix);
      expect(v - hallLocal(center.x, center.z).v - backingScale.z / 2).toBeCloseTo(0.003, 6);
      expect(scale.x).toBeLessThan(backingScale.x);
      expect(scale.y).toBeLessThan(backingScale.y);
    }

    campus.flush();
    const panesInScene = scene.children.filter(
      (mesh): mesh is InstancedMesh =>
        mesh instanceof InstancedMesh && mesh.geometry === hallGlazing,
    );
    expect(panesInScene.reduce((sum, mesh) => sum + mesh.count, 0)).toBe(panes.length);
    // The frontage spans a boundary between the Campus culling cells.
    expect(panesInScene).toHaveLength(2);
    expect(hallGlazing.userData.finish.transparent).toBe(false);
  });
}

test("the header lettering sits in front of its dark screen, inside the housing outline", () => {
  const { campus, signs } = facade();
  const [text, u, y, v, width, height, bg] = signs[0]!;
  expect(signs).toHaveLength(1);
  expect([text, u, bg]).toEqual(["化学报告厅", 0, "transparent"]);
  expect(y).toBeCloseTo(hallFrame.top + 3.57, 5);

  const stock = campus.bins.get(campus.block)!;
  const transform = (tint: string) => {
    const { matrix } = stock.find(({ color }) => color.equals(new Color(tint)))!;
    const point = new Vector3().setFromMatrixPosition(matrix);
    return { point, size: new Vector3().setFromMatrixScale(matrix) };
  };
  const screen = transform("#421b1b");
  const housing = transform("#70352f");
  expect(screen.point.y).toBeCloseTo(y, 5);
  expect(screen.size.x).toBeGreaterThan(width);
  expect(screen.size.y).toBeGreaterThan(height);
  expect(housing.size.x).toBeGreaterThan(screen.size.x);
  expect(housing.size.y).toBeGreaterThan(screen.size.y);
  expect(v).toBeGreaterThan(hallLocal(screen.point.x, screen.point.z).v + screen.size.z / 2);
});

test("the hall's sign keeps its lazy lettering and adds distance-filtered diodes", () => {
  const scene = new Scene();
  const campus = new Campus(scene, new Game());
  campus.place(hallFrame.x, hallFrame.z, hallFrame.yaw);
  buildChemistryHall(campus, hallFrame);
  const sign = scene.getObjectByName("b387933-led");
  expect(sign).toBeInstanceOf(Mesh);
  const material = (sign as Mesh).material as MeshBasicMaterial;
  expect(material).toBeInstanceOf(MeshBasicMaterial);
  expect(material.map).toBeDefined();
  expect(material.alphaTest).toBeGreaterThan(0);
  const shader = { ...ShaderLib.basic } as Parameters<MeshBasicMaterial["onBeforeCompile"]>[0];
  material.onBeforeCompile(shader, {} as WebGLRenderer);
  expect(shader.vertexShader).toContain("ledUv = uv;");
  expect(shader.fragmentShader).toContain("vec2 pixel = fwidth(grid);");
  expect(shader.fragmentShader).toContain("diffuseColor.a *= mix(1., diode, detail);");
});

test("the opening survey keeps stock geometry for the canopy, piers and screen", () => {
  const { campus } = facade();
  const survey = facade(false, true).campus;
  const plaster = campus.bins.get(hallPlaster)!;
  const stock = survey.bins.get(survey.block)!;
  expect(plaster).toHaveLength(9);
  expect(survey.bins.has(hallPlaster)).toBe(false);
  expect(survey.bins.has(hallGlazing)).toBe(false);
  for (const { matrix, color } of plaster)
    expect(stock.some((part) => part.matrix.equals(matrix) && part.color.equals(color))).toBe(true);
  expect(survey.game.obstacles).toEqual(campus.game.obstacles);
  expect(stock.some(({ color }) => color.equals(new Color("#421b1b")))).toBe(true);
});
