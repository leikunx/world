import { InstancedMesh, type Group } from "three";
import { alignLibrary } from "../pages/home/library-facade";
import { placeInstances } from "../pages/home/place-instances";
import binding from "../../../../data/survey/terrain/buildings.json" with { type: "json" };

// Both the original asset (development) and its split derivative (release)
// contain the same groups. Apply just the housing schedule, without the
// game's different elevations or support extensions. Remove the same old
// apartment wings and both halves of East 25 as the walking view.
const source = import.meta.env?.PROD ? undefined : binding;

export function alignHousing(model: Group, partial = !!import.meta.env?.PROD) {
  let group = 0,
    moved = 0;
  model.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh)) return;
    const index = group++;
    const housing: number[] | undefined = partial
      ? mesh.userData.housing
      : (source?.housing as Record<number, number[]> | undefined)?.[index];
    const redrawn: number[] | undefined = partial
      ? mesh.userData.redrawn
      : (source?.redrawn as Record<number, number[]> | undefined)?.[index];
    const library = alignLibrary(mesh);
    if (!housing && !redrawn && !library) return;
    const runs: number[] | undefined = partial
      ? mesh.userData.placements
      : (source?.placements as Record<number, number[]> | undefined)?.[index];
    if (housing && !runs) throw Error("海韵建筑缺少平面位置");
    const active: number[] = [];
    // The flat east side of the historic sandbox has no terrain offset.
    // Remove only the source elevation of lots relocated from a slope.
    const seats: Record<number, number> | undefined = partial
      ? mesh.userData.seats
      : (source?.seats as Record<number, Record<number, number>> | undefined)?.[index];
    if (housing && runs)
      for (const offset of housing) {
        if (offset < 0 || offset % 6 || offset + 6 > runs.length)
          throw Error("住宅与模型分组不一致");
        active.push(...runs.slice(offset, offset + 6));
        const lift = seats?.[offset];
        if (lift) {
          const matrix = mesh.instanceMatrix.array;
          const start = runs[offset]!,
            end = start + runs[offset + 1]!;
          for (let i = start; i < end; i++) matrix[i * 16 + 13] = matrix[i * 16 + 13]! + lift;
        }
        moved += runs[offset + 1]!;
      }
    placeInstances(mesh.instanceMatrix.array, mesh.count, active);
    if (redrawn) {
      // Offsets refer to Blender order. Move the retained instances before
      // compacting position and colour attributes in lockstep.
      const color = mesh.instanceColor;
      const matrix = mesh.instanceMatrix;
      let read = 0,
        write = 0;
      const keep = (end: number) => {
        if (write < read && end > read) {
          matrix.array.copyWithin(write * 16, read * 16, end * 16);
          color?.array.copyWithin(write * 3, read * 3, end * 3);
        }
        write += end - read;
      };
      for (let i = 0; i < redrawn.length; i += 2) {
        const start = redrawn[i]!,
          end = start + redrawn[i + 1]!;
        if (
          !Number.isInteger(start) ||
          !Number.isInteger(end) ||
          start < read ||
          end <= start ||
          end > mesh.count
        )
          throw Error("海韵重绘组与模型不一致");
        keep(start);
        read = end;
      }
      keep(mesh.count);
      mesh.count = write;
      if (color) color.needsUpdate = true;
    }
    mesh.boundingBox = mesh.boundingSphere = null;
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (!moved) throw Error("沙盘缺少海韵楼体");
  return moved;
}
