import * as T from "three";
import { carEditions, type CarEdition } from "../../../../backend-service/save";
import { contact } from "./details";
import { designFor, type Design } from "./garage-design";
import { bodyPanels, sides } from "./garage-panels";
import { section, shell, sideTrim } from "./garage-shell";
import { greenhouse } from "./garage-cabin";
import { trim } from "./garage-trim";
import { runningGear } from "./garage-wheels";

function plates(body: T.Group, d: Design) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 96;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#0c131e";
  c.fillRect(0, 0, 320, 96);
  c.fillStyle = d.electric ? "#8cdfaf" : "#1c52a8";
  c.fillRect(7, 7, 306, 82);
  c.fillStyle = c.strokeStyle = d.electric ? "#0d1f20" : "#f7fbff";
  c.lineWidth = 2;
  c.strokeRect(12, 12, 296, 72);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "bold 52px sans-serif";
  const label = "闽D·XM" + (101 + carEditions.indexOf(d.model));
  c.fillText(label, 160, 52, 262);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  const f = section(d),
    nose = f.plateSeat(-1),
    tail = f.plateSeat(1);
  const plate = new T.InstancedMesh(
    new T.PlaneGeometry(nose.width, nose.height),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
    2,
  );
  plate.name = label;
  plate.setMatrixAt(0, new T.Matrix4().makeRotationY(Math.PI).setPosition(0, nose.y, nose.z));
  plate.setMatrixAt(1, new T.Matrix4().makeTranslation(0, tail.y, tail.z));
  body.add(plate);
}

// No document or texture access while generating panels. The same meshes
// are used for catalogue inspection, driving, network visitors and tests.
export function chassis(model: CarEdition) {
  const d = designFor(model);
  const f = section(d);
  const car = new T.Group(),
    body = new T.Group();
  car.name = d.label;
  car.userData.carModel = model;
  body.name = "Sprung chassis";
  car.add(body);
  const panels = bodyPanels();
  shell(f, panels);
  greenhouse(f, panels);
  sideTrim(f, panels);
  trim(f, panels);
  const stopLights = panels.finish(body);
  const turnWheels = runningGear(d, car);
  return { car, body, turnWheels, stopLights };
}

export function buildEdition(model: CarEdition) {
  const d = designFor(model);
  const result = chassis(model);
  plates(result.body, d);
  contact(result.car, d.width + 2, d.length + 2, (ctx) => {
    for (const axle of [d.front, d.rear]) {
      for (const side of sides) {
        const x = side * (d.width / 2 - 0.16),
          z = (axle - 0.5) * d.length;
        const patch = ctx.createRadialGradient(x, z, 0.076, x, z, 0.317);
        patch.addColorStop(0, "#0a0f19cf");
        patch.addColorStop(1, "#0a0f1900");
        ctx.fillStyle = patch;
        ctx.fillRect(x - 0.32, z - 0.32, 0.64, 0.64);
      }
    }
  });
  return result;
}
